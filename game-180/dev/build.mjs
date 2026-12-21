// Hearthbloom: build the single-file game.
//   node game-180/dev/build.mjs
// Reads dev/src/ (the shell, the stylesheet, the scripts) and dev/media/ (the ElevenLabs art and audio),
// and writes game-180/index.html with everything inside it: the shared lib scripts, the CSS, the code,
// and every picture and sound as a data: URL. The art is embedded at its original size, byte for byte.
//
// dev/media/ is not in git: the built index.html already holds every file, so keeping both would store
// 9 MB twice. On a fresh checkout the build (or `node game-180/dev/build.mjs --extract`) first writes
// dev/media/ back out of index.html, byte for byte, then builds as usual.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.dirname(HERE);
const ROOT = path.dirname(GAME);
const SRC = path.join(HERE, 'src');
const MEDIA = path.join(HERE, 'media');
const read = (p) => fs.readFileSync(p, 'utf8');

const JS_ORDER = ['data.js', 'sim.js', 'art.js', 'audio.js', 'view.js', 'app.js'];
const LIBS = ['page-audio.js', 'ios-audio.js', 'a11y.js'];
const MIME = { '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg' };

const EXT = Object.fromEntries(Object.entries(MIME).map(([e, m]) => [m, e]));
if (process.argv.includes('--extract') || !fs.existsSync(MEDIA)) {
    const old = read(path.join(GAME, 'index.html'));
    const m = old.match(/<script id="media" type="application\/json">([\s\S]*?)<\/script>/);
    if (!m) throw new Error('no media block in index.html to extract');
    const data = JSON.parse(m[1].replace(/<\\\/script/gi, '</script'));
    fs.mkdirSync(MEDIA, { recursive: true });
    for (const [name, url] of Object.entries(data)) {
        const [, mime, b64] = url.match(/^data:([^;]+);base64,(.*)$/);
        fs.writeFileSync(path.join(MEDIA, name + EXT[mime]), Buffer.from(b64, 'base64'));
    }
    console.log(`extracted ${Object.keys(data).length} media files into ${path.relative(ROOT, MEDIA)}`);
}

const media = {};
for (const f of fs.readdirSync(MEDIA).sort()) {
    const ext = path.extname(f);
    if (!MIME[ext]) continue;
    media[path.basename(f, ext)] = `data:${MIME[ext]};base64,` + fs.readFileSync(path.join(MEDIA, f)).toString('base64');
}

// a stray "</script" inside a string would end the script early
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
const js = '(() => {\n\'use strict\';\n' + JS_ORDER.map((f) => `// ---- ${f}\n` + read(path.join(SRC, f))).join('\n') + '\n})();';
const libs = LIBS.map((f) => `    <script>/* ../lib/${f}, inlined */\n${safe(read(path.join(ROOT, 'lib', f)))}\n    </script>`).join('\n');

let html = read(path.join(SRC, 'shell.html'));
const put = (marker, text) => {
    if (!html.includes(marker)) throw new Error('missing ' + marker);
    html = html.split(marker).join(text);
};
// ☁️ Cloud Save: lib/core/cloud.js and cloud-ui.js, inlined as one module (their imports and exports dropped, which is
// safe: the two share no top-level names), then the game's setup from dev/src/cloud.js. A module runs after the
// classic game script, which leaves window.hbCloud (flush, version) for it and reads back .ui and .available.
const cloudLib = ['cloud.js', 'cloud-ui.js'].map((f) => `// ---- ../lib/core/${f}, inlined\n` + read(path.join(ROOT, 'lib', 'core', f))
    .replace(/^import [^;]+;\n/gm, '').replace(/^export /gm, '')).join('\n');
const cloudJs = `    <script type="module">\n${safe(cloudLib + '\n// ---- cloud.js\n' + read(path.join(SRC, 'cloud.js')))}\n    </script>`;
put('<!--@LIBS-->', libs);
put('<!--@CLOUD-->', cloudJs);
put('/*@CSS*/', read(path.join(SRC, 'style.css')));
put('/*@MEDIA*/', safe(JSON.stringify(media)));
put('/*@JS*/', safe(js));

// keep the head blocks the repo's tools add (share meta, PWA) when rebuilding. The share block goes
// right after <title>, where dev/add-meta.mjs writes it, so neither tool moves the other's block.
const out = path.join(GAME, 'index.html');
if (fs.existsSync(out)) {
    const old = read(out);
    for (const [a, b] of [['<!-- share-meta:start', '<!-- share-meta:end -->'], ['<!-- pwa:start', '<!-- pwa:end -->']]) {
        const i = old.indexOf(a), j = old.indexOf(b);
        if (i < 0 || j < i || html.includes(a)) continue;
        const block = old.slice(i, j + b.length);
        const title = a.includes('share-meta') && html.match(/([ \t]*)<title>[\s\S]*?<\/title>[ \t]*\r?\n/i);
        if (title) html = html.replace(title[0], () => title[0] + title[1] + block + '\n');
        else html = html.replace('</head>', () => block + '\n</head>');
    }
}
fs.writeFileSync(out, html);
const kb = (n) => (n / 1024).toFixed(0) + ' KB';
console.log(`wrote ${path.relative(ROOT, out)}: ${kb(html.length)} (media ${kb(Object.values(media).reduce((a, b) => a + b.length, 0))}, ${Object.keys(media).length} files)`);
