import { HtmlPatcher } from './patch/htmlPatcher';

async function uninstall(): Promise<void> {
  const patcher = new HtmlPatcher();
  await patcher.restore();
}

uninstall().catch(() => {
  process.exitCode = 1;
});
