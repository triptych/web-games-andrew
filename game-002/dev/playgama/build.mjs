import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const game = join(here, '..', '..');
const fonts = join(game, '..', 'lib', 'fonts');
const require = createRequire(import.meta.url);

function replace(source, pattern, replacement) {
  if (!pattern.test(source)) throw new Error(`Gemcore build: missing ${pattern}`);
  return source.replace(pattern, replacement);
}

export async function build(out) {
  const source = await readFile(join(game, 'index.html'), 'utf8');
  let html = replace(source, /  <!-- share-meta:start[^\n]*[\s\S]+?  <!-- share-meta:end -->\r?\n/, '');
  html = replace(html, /^  <(?:script src="\.\.\/lib\/|link rel="(?:manifest|icon|apple-touch-icon)")[^\n]+\r?\n/gm, '');
  html = replace(html, /  <link rel="stylesheet" href="style\.css">/, '  <script src="playgama-bridge.js"></script>');
  html = replace(html, /  <a id="back-link"[^\n]+\r?\n/, '  <template id="game-template">\n');
  html = replace(html, /  <script type="module" src="js\/main\.js"><\/script>/,
    '  </template>\n  <script type="module" src="start.js"></script>');
  const css = replace(await readFile(join(game, 'style.css'), 'utf8'), /@import url\('\.\.\/lib\/fonts\//g, "@import url('fonts/");
  const portalCSS = await readFile(join(here, 'portal.css'), 'utf8');

  await mkdir(join(out, 'fonts', 'files'), { recursive: true });
  await Promise.all(['dm-sans', 'outfit'].map(async (font) => {
    const sheet = await readFile(join(fonts, `${font}.css`), 'utf8');
    const files = [...new Set([...sheet.matchAll(/url\(files\/([\w-]+\.woff2)\)/g)].map(([, file]) => file))];
    if (!files.length) throw new Error(`Gemcore build: no files found for ${font}`);
    await Promise.all([
      writeFile(join(out, 'fonts', `${font}.css`), sheet),
      ...files.map((file) => cp(join(fonts, 'files', file), join(out, 'fonts', 'files', file))),
    ]);
  }));
  const sdk = dirname(require.resolve('@playgama/bridge'));
  await Promise.all([
    writeFile(join(out, 'index.html'), html),
    writeFile(join(out, 'style.css'), `${css}\n${portalCSS}`),
    ...['art', 'audio', 'js'].map((name) => cp(join(game, name), join(out, name), { recursive: true })),
    ...['start.js', 'playgama-bridge-config.json'].map((name) => cp(join(here, name), join(out, name))),
    cp(join(sdk, 'playgama-bridge.js'), join(out, 'playgama-bridge.js')),
    cp(join(sdk, '..', 'LICENSE'), join(out, 'LICENSE-playgama-bridge.txt')),
    cp(join(here, 'OFL-fonts.txt'), join(out, 'fonts', 'OFL.txt')),
  ]);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = await mkdtemp(join(tmpdir(), 'gemcore-playgama-'));
  await build(out);
  console.log(out);
}
