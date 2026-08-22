export const PATCH_MARKER = 'custom-background-images';
export const PATCH_VERSION = '1.0.3';

export function stripWorkbenchPatches(content: string): string {
  content = content.replace(/(script-src) 'unsafe-inline'/, '$1');
  content = content.replace(
    new RegExp(`<!-- ${PATCH_MARKER}[^>]* -->[\\s\\S]*?<!-- /${PATCH_MARKER}[^>]* -->\\n?`, 'g'),
    ''
  );
  return content;
}
