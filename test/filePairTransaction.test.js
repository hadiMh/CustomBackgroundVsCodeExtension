const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
  commitFilePair,
  recoverFilePairTransaction
} = require('../out/patch/filePairTransaction');
const { sha256Base64NoPad } = require('../out/patch/checksum');

async function createFixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'custom-background-test-'));
  const first = path.join(root, 'workbench.html');
  const second = path.join(root, 'product.json');
  const journalPath = path.join(root, 'transactions', 'pair.json');
  return { root, first, second, journalPath };
}

function transactionOptions(journalPath, expectedFilePaths, verify) {
  return {
    journalPath,
    expectedFilePaths,
    requestElevation: undefined,
    verify
  };
}

test('commits a new pair and removes the journal after verification', async () => {
  const fixture = await createFixture();
  try {
    await fs.writeFile(fixture.first, 'old html');
    await fs.writeFile(fixture.second, 'old product');

    const result = await commitFilePair(
      [
        { filePath: fixture.first, content: 'new html' },
        { filePath: fixture.second, content: 'new product' }
      ],
      transactionOptions(
        fixture.journalPath,
        [fixture.first, fixture.second],
        async () => true
      )
    );

    assert.equal(result, true);
    assert.equal(await fs.readFile(fixture.first, 'utf8'), 'new html');
    assert.equal(await fs.readFile(fixture.second, 'utf8'), 'new product');
    await assert.rejects(fs.access(fixture.journalPath), { code: 'ENOENT' });
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('restores the old pair when final verification fails', async () => {
  const fixture = await createFixture();
  try {
    await fs.writeFile(fixture.first, 'old html');
    await fs.writeFile(fixture.second, 'old product');

    await assert.rejects(
      commitFilePair(
        [
          { filePath: fixture.first, content: 'new html' },
          { filePath: fixture.second, content: 'new product' }
        ],
        transactionOptions(
          fixture.journalPath,
          [fixture.first, fixture.second],
          async () => false
        )
      ),
      /could not be verified/
    );

    assert.equal(await fs.readFile(fixture.first, 'utf8'), 'old html');
    assert.equal(await fs.readFile(fixture.second, 'utf8'), 'old product');
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('recovers a mixed pair from its journal without overwriting unknown files', async () => {
  const fixture = await createFixture();
  const stageDirectory = path.join(path.dirname(fixture.journalPath), 'transaction-recovery');
  try {
    await fs.mkdir(stageDirectory, { recursive: true });
    await fs.writeFile(fixture.first, 'new html');
    await fs.writeFile(fixture.second, 'old product');
    await fs.writeFile(path.join(stageDirectory, 'old-0'), 'old html');
    await fs.writeFile(path.join(stageDirectory, 'old-1'), 'old product');
    await fs.writeFile(path.join(stageDirectory, 'new-0'), 'new html');
    await fs.writeFile(path.join(stageDirectory, 'new-1'), 'new product');

    await fs.writeFile(
      fixture.journalPath,
      JSON.stringify({
        version: 1,
        entries: [
          {
            filePath: fixture.first,
            oldFile: path.join(stageDirectory, 'old-0'),
            newFile: path.join(stageDirectory, 'new-0'),
            oldHash: sha256Base64NoPad('old html'),
            newHash: sha256Base64NoPad('new html')
          },
          {
            filePath: fixture.second,
            oldFile: path.join(stageDirectory, 'old-1'),
            newFile: path.join(stageDirectory, 'new-1'),
            oldHash: sha256Base64NoPad('old product'),
            newHash: sha256Base64NoPad('new product')
          }
        ]
      })
    );

    await recoverFilePairTransaction(
      transactionOptions(fixture.journalPath, [fixture.first, fixture.second])
    );

    assert.equal(await fs.readFile(fixture.first, 'utf8'), 'old html');
    assert.equal(await fs.readFile(fixture.second, 'utf8'), 'old product');
    await assert.rejects(fs.access(fixture.journalPath), { code: 'ENOENT' });
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('refuses to recover when a target has an unknown hash', async () => {
  const fixture = await createFixture();
  const stageDirectory = path.join(path.dirname(fixture.journalPath), 'transaction-unknown');
  try {
    await fs.mkdir(stageDirectory, { recursive: true });
    await fs.writeFile(fixture.first, 'unknown content');
    await fs.writeFile(fixture.second, 'old product');
    await fs.writeFile(path.join(stageDirectory, 'old-0'), 'old html');
    await fs.writeFile(path.join(stageDirectory, 'old-1'), 'old product');
    await fs.writeFile(path.join(stageDirectory, 'new-0'), 'new html');
    await fs.writeFile(path.join(stageDirectory, 'new-1'), 'new product');

    await fs.writeFile(
      fixture.journalPath,
      JSON.stringify({
        version: 1,
        entries: [
          {
            filePath: fixture.first,
            oldFile: path.join(stageDirectory, 'old-0'),
            newFile: path.join(stageDirectory, 'new-0'),
            oldHash: sha256Base64NoPad('old html'),
            newHash: sha256Base64NoPad('new html')
          },
          {
            filePath: fixture.second,
            oldFile: path.join(stageDirectory, 'old-1'),
            newFile: path.join(stageDirectory, 'new-1'),
            oldHash: sha256Base64NoPad('old product'),
            newHash: sha256Base64NoPad('new product')
          }
        ]
      })
    );

    await assert.rejects(
      recoverFilePairTransaction(
        transactionOptions(fixture.journalPath, [fixture.first, fixture.second])
      ),
      /unknown state/
    );
    assert.equal(await fs.readFile(fixture.first, 'utf8'), 'unknown content');
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('supports creating a pair whose files do not exist yet', async () => {
  const fixture = await createFixture();
  try {
    const result = await commitFilePair(
      [
        { filePath: fixture.first, content: 'new html' },
        { filePath: fixture.second, content: 'new product' }
      ],
      transactionOptions(
        fixture.journalPath,
        [fixture.first, fixture.second]
      )
    );

    assert.equal(result, true);
    assert.equal(await fs.readFile(fixture.first, 'utf8'), 'new html');
    assert.equal(await fs.readFile(fixture.second, 'utf8'), 'new product');
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});
