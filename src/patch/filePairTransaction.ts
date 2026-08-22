import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

import { sha256Base64NoPad } from './checksum';

export interface FileChange {
  filePath: string;
  content: string;
}

export interface FilePairTransactionOptions {
  journalPath: string;
  expectedFilePaths: readonly string[];
  requestElevation: ((message: string) => Promise<boolean>) | undefined;
  writeElevated?: (changes: FileChange[]) => Promise<void>;
  removeElevated?: (filePaths: string[]) => Promise<void>;
  verify?: () => Promise<boolean>;
}

const MISSING_FILE_HASH = '<missing>';

interface JournalEntry {
  filePath: string;
  oldFile: string | undefined;
  newFile: string;
  oldHash: string;
  newHash: string;
}

interface TransactionJournal {
  version: 1;
  entries: JournalEntry[];
}

export async function recoverFilePairTransaction(
  options: FilePairTransactionOptions
): Promise<void> {
  const journal = await readJournal(options.journalPath);
  if (!journal) {
    return;
  }

  validateJournal(journal, options);
  const oldState = await matchesState(journal.entries, 'oldHash');
  const newState = await matchesState(journal.entries, 'newHash');

  if (oldState) {
    await cleanupJournal(options.journalPath, journal.entries);
    return;
  }

  let verifiedNewState = newState;
  if (newState && options.verify) {
    try {
      verifiedNewState = await options.verify();
    } catch {
      verifiedNewState = false;
    }
  }

  if (verifiedNewState) {
    await cleanupJournal(options.journalPath, journal.entries);
    return;
  }

  const mixedState = await matchesKnownState(journal.entries);
  if (!mixedState) {
    throw new Error(
      'The previous editor file transaction has an unknown state; refusing to overwrite it.'
    );
  }

  if (!(await restoreOldState(journal.entries, options))) {
    throw new Error(
      'The previous editor file transaction could not be recovered safely.'
    );
  }

  await cleanupJournal(options.journalPath, journal.entries);
}

export async function commitFilePair(
  changes: FileChange[],
  options: FilePairTransactionOptions
): Promise<boolean> {
  if (changes.length < 2 || changes.length !== options.expectedFilePaths.length) {
    throw new Error('A file transaction received an unexpected number of files.');
  }
  const expectedPaths = options.expectedFilePaths.map(filePath => path.resolve(filePath)).sort();
  const actualPaths = changes.map(change => path.resolve(change.filePath)).sort();
  if (expectedPaths.some((filePath, index) => filePath !== actualPaths[index])) {
    throw new Error('A file transaction received unexpected target paths.');
  }

  await recoverFilePairTransaction(options);

  const originals = await Promise.all(
    changes.map(async change => ({
      ...change,
      original: await readOptionalFile(change.filePath)
    }))
  );
  await fs.promises.mkdir(path.dirname(options.journalPath), { recursive: true });
  const stageDirectory = await fs.promises.mkdtemp(
    path.join(path.dirname(options.journalPath), `transaction-${randomUUID()}-`)
  );
  const entries: JournalEntry[] = [];

  try {
    for (const [index, original] of originals.entries()) {
      const oldFile = path.join(stageDirectory, `old-${index}`);
      const newFile = path.join(stageDirectory, `new-${index}`);
      if (original.original !== undefined) {
        await fs.promises.writeFile(oldFile, original.original, 'utf8');
      }
      await fs.promises.writeFile(newFile, original.content, 'utf8');
      entries.push({
        filePath: path.resolve(original.filePath),
        oldFile: original.original === undefined ? undefined : oldFile,
        newFile,
        oldHash:
          original.original === undefined
            ? MISSING_FILE_HASH
            : sha256Base64NoPad(original.original),
        newHash: sha256Base64NoPad(original.content)
      });
    }

    const journal: TransactionJournal = { version: 1, entries };
    await writeJournal(options.journalPath, journal);

    try {
      const stagedChanges = await Promise.all(
        entries.map(async entry => ({
          filePath: entry.filePath,
          content: await fs.promises.readFile(entry.newFile, 'utf8')
        }))
      );
      await copyChanges(stagedChanges);
    } catch (error) {
      if (!(await restoreOldState(entries, options))) {
        throw error;
      }

      if (
        !options.requestElevation ||
        !(await options.requestElevation(
          `Could not update editor files: ${errorMessage(error)}`
        ))
      ) {
        await cleanupJournal(options.journalPath, entries);
        return false;
      }

      if (!options.writeElevated) {
        throw new Error('Elevated file writing is unavailable.');
      }

      try {
        await options.writeElevated(
          originals.map(({ filePath, content }) => ({ filePath, content }))
        );
      } catch (elevatedError) {
        await restoreOldState(entries, options);
        throw elevatedError;
      }
    }

    if (!(await isVerifiedNewState(entries, options.verify))) {
      const restored = await restoreOldState(entries, options);
      if (restored) {
        await cleanupJournal(options.journalPath, entries);
      }
      throw new Error('The editor file transaction could not be verified.');
    }

    await cleanupJournal(options.journalPath, entries);
    return true;
  } catch (error) {
    if (await matchesState(entries, 'oldHash')) {
      await cleanupJournal(options.journalPath, entries);
    }
    throw error;
  }
}

async function readJournal(journalPath: string): Promise<TransactionJournal | undefined> {
  try {
    const content = await fs.promises.readFile(journalPath, 'utf8');
    return JSON.parse(content) as TransactionJournal;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return undefined;
    }
    throw error;
  }
}

async function writeJournal(
  journalPath: string,
  journal: TransactionJournal
): Promise<void> {
  await fs.promises.mkdir(path.dirname(journalPath), { recursive: true });
  const temporaryPath = `${journalPath}.${randomUUID()}.tmp`;
  try {
    await fs.promises.writeFile(temporaryPath, JSON.stringify(journal), 'utf8');
    await fs.promises.rename(temporaryPath, journalPath);
  } finally {
    await fs.promises.rm(temporaryPath, { force: true });
  }
}

function validateJournal(
  journal: TransactionJournal,
  options: FilePairTransactionOptions
): void {
  if (
    journal.version !== 1 ||
    !Array.isArray(journal.entries) ||
    journal.entries.length !== options.expectedFilePaths.length
  ) {
    throw new Error('The editor file transaction journal is invalid.');
  }

  const expected = options.expectedFilePaths.map(filePath => path.resolve(filePath)).sort();
  const actual = journal.entries.map(entry => path.resolve(entry.filePath)).sort();
  if (expected.some((filePath, index) => filePath !== actual[index])) {
    throw new Error('The editor file transaction journal targets unexpected files.');
  }

  const journalDirectory = path.resolve(path.dirname(options.journalPath));
  for (const entry of journal.entries) {
    if (
      !entry ||
      typeof entry.filePath !== 'string' ||
      typeof entry.newFile !== 'string' ||
      typeof entry.oldHash !== 'string' ||
      !isStagedFile(journalDirectory, entry.newFile) ||
      (entry.oldHash !== MISSING_FILE_HASH &&
        (typeof entry.oldFile !== 'string' ||
          !isStagedFile(journalDirectory, entry.oldFile))) ||
      !entry.oldHash ||
      typeof entry.newHash !== 'string' ||
      !entry.newHash
    ) {
      throw new Error('The editor file transaction journal contains invalid staging files.');
    }
  }
}

async function matchesState(
  entries: JournalEntry[],
  hashKey: 'oldHash' | 'newHash'
): Promise<boolean> {
  const results = await Promise.all(
    entries.map(async entry => {
      const hash = await fileHash(entry.filePath);
      return hashKey === 'oldHash' && entry.oldHash === MISSING_FILE_HASH
        ? hash === undefined
        : hash === entry[hashKey];
    })
  );
  return results.every(Boolean);
}

async function matchesKnownState(entries: JournalEntry[]): Promise<boolean> {
  const results = await Promise.all(
    entries.map(async entry => {
      const hash = await fileHash(entry.filePath);
      return (
        (entry.oldHash === MISSING_FILE_HASH && hash === undefined) ||
        hash === entry.oldHash ||
        hash === entry.newHash
      );
    })
  );
  return results.every(Boolean);
}

async function isVerifiedNewState(
  entries: JournalEntry[],
  verify: (() => Promise<boolean>) | undefined
): Promise<boolean> {
  try {
    return (await matchesState(entries, 'newHash')) && (!verify || (await verify()));
  } catch {
    return false;
  }
}

async function restoreOldState(
  entries: JournalEntry[],
  options: FilePairTransactionOptions
): Promise<boolean> {
  const changes = await Promise.all(
    entries
      .filter(entry => entry.oldFile)
      .map(async entry => ({
        filePath: entry.filePath,
        content: await fs.promises.readFile(entry.oldFile as string, 'utf8')
      }))
  );
  const removals = entries
    .filter(entry => entry.oldHash === MISSING_FILE_HASH)
    .map(entry => entry.filePath);

  try {
    await copyChanges(changes);
    await removeFiles(removals);
  } catch (error) {
    if (
      (!options.writeElevated && !options.removeElevated) ||
      (options.requestElevation &&
        !(await options.requestElevation(
          `Could not restore editor files: ${errorMessage(error)}`
        )))
    ) {
      return false;
    }

    try {
      if (options.writeElevated) {
        await options.writeElevated(changes);
      }
      if (removals.length > 0) {
        if (!options.removeElevated) {
          return false;
        }
        await options.removeElevated(removals);
      }
    } catch {
      return false;
    }
  }

  return matchesState(entries, 'oldHash');
}

async function copyChanges(changes: FileChange[]): Promise<void> {
  for (const change of changes) {
    await fs.promises.writeFile(change.filePath, change.content, 'utf8');
  }
}

async function removeFiles(filePaths: string[]): Promise<void> {
  await Promise.all(
    filePaths.map(filePath => fs.promises.rm(filePath, { force: true }))
  );
}

async function readOptionalFile(filePath: string): Promise<string | undefined> {
  try {
    return await fs.promises.readFile(filePath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return undefined;
    }
    throw error;
  }
}

async function fileHash(filePath: string): Promise<string | undefined> {
  try {
    return sha256Base64NoPad(await fs.promises.readFile(filePath, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return undefined;
    }
    throw error;
  }
}

async function cleanupJournal(
  journalPath: string,
  entries: JournalEntry[]
): Promise<void> {
  const stageDirectories = new Set(
    entries
      .map(entry => path.dirname(entry.newFile))
  );
  await Promise.all([
    fs.promises.rm(journalPath, { force: true }),
    ...[...stageDirectories].map(directory =>
      fs.promises.rm(directory, { recursive: true, force: true })
    )
  ]);
}

function isStagedFile(directory: string, candidate: string): boolean {
  const relative = path.relative(directory, path.resolve(candidate));
  const parts = relative.split(path.sep);
  return (
    parts.length === 2 &&
    parts[0]?.startsWith('transaction-') === true &&
    parts[1] !== '' &&
    !relative.startsWith('..') &&
    !path.isAbsolute(relative)
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
