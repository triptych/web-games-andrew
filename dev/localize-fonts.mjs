#!/usr/bin/env node
/**
 * localize-fonts.mjs: self-host Google Fonts.
 *
 * Finds every Google Fonts reference left in the repo (a <link> to
 * fonts.googleapis.com/css2 in an HTML file, or an @import of it in a CSS
 * file), downloads the font files it names, and points the page at a local
 * copy instead. Safe to re-run: once a page is converted there is nothing
 * left to find, so a new game that pastes in a Google Fonts <link> is converted
 * by running this again.
 *
 *   lib/fonts/<family>.css            one stylesheet per family (all its @font-face rules)
 *   lib/fonts/files/<family>-*.woff2  the font files those rules point at
 *
 * A page then needs one <link rel="stylesheet" href="../lib/fonts/<family>.css">
 * per family. Browsers fetch only the faces (and unicode-range slices) a page
 * actually uses, so a family stylesheet can safely hold more weights than one
 * game needs.
 *
 * Usage:
 *   node dev/localize-fonts.mjs            download fonts, write lib/fonts, rewrite pages
 *   node dev/localize-fonts.mjs --dry      only report what it would do (still downloads CSS, not fonts)
 *   node dev/localize-fonts.mjs --all-subsets   keep every unicode-range slice (default: latin + latin-ext,
 *                                               plus every slice of a family that has no latin slice, e.g. Japanese)
 *
 * Needs network access to fonts.googleapis.com and fonts.gstatic.com (node 22+;
 * behind a proxy run with NODE_USE_ENV_PROXY=1).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FONT_DIR = path.join(ROOT, 'lib', 'fonts');
const FILE_DIR = path.join(FONT_DIR, 'files');
const DRY = process.argv.includes('--dry');
const ALL_SUBSETS = process.argv.includes('--all-subsets');
// A modern desktop UA makes Google serve woff2 with unicode-range slices.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const SKIP_DIRS = new Set(['node_modules', '.git', 'dev', 'dist', 'fonts']);
const SCAN_EXT = new Set(['.html', '.css']);

const GF_URL = String.raw`https:\/\/fonts\.googleapis\.com\/css2?\?[^"'\s)>]*`;
const LINK_RE = new RegExp(String.raw`<link\b[^>]*href=["'](${GF_URL})["'][^>]*>`, 'g');
const IMPORT_RE = new RegExp(String.raw`@import\s+(?:url\(\s*)?["']?(${GF_URL})["']?\s*\)?\s*;`, 'g');
const PRECONNECT_RE = /^[ \t]*<link\b[^>]*rel=["']preconnect["'][^>]*https:\/\/fonts\.(?:googleapis|gstatic)\.com[^>]*>[ \t]*\r?\n?/gm;

const slug = (family) => family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function* walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (ent.isDirectory()) {
            if (!SKIP_DIRS.has(ent.name) && !ent.name.startsWith('.')) yield* walk(path.join(dir, ent.name));
        } else if (SCAN_EXT.has(path.extname(ent.name))) yield path.join(dir, ent.name);
    }
}

const decode = (u) => u.replace(/&amp;/g, '&');

async function get(url, binary) {
    for (let attempt = 1; ; attempt++) {
        try {
            const res = await fetch(url, { headers: { 'User-Agent': UA } });
            if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
            return binary ? Buffer.from(await res.arrayBuffer()) : await res.text();
        } catch (e) {
            if (attempt >= 4) throw new Error(`${url}: ${e.message}`);
            await new Promise((r) => setTimeout(r, 500 * attempt));
        }
    }
}

// "/* latin */ @font-face { ... }" blocks -> [{ family, style, weight, subset, src, range }]
function parseFaces(css) {
    const faces = [];
    const re = /\/\*\s*([^*]*?)\s*\*\/\s*@font-face\s*\{([^}]*)\}/g;
    let m;
    while ((m = re.exec(css))) {
        const body = m[2];
        const prop = (n) => (body.match(new RegExp(`${n}\\s*:\\s*([^;]+);`)) || [])[1]?.trim();
        const src = (prop('src') || '').match(/url\(([^)]+)\)/)?.[1].replace(/["']/g, '');
        faces.push({
            family: prop('font-family').replace(/["']/g, ''),
            style: prop('font-style') || 'normal',
            weight: prop('font-weight') || '400',
            subset: m[1] || 'default',
            src,
            range: prop('unicode-range'),
        });
    }
    return faces;
}

// 1. find every reference
const pages = [];                     // { file, kind, url, families }
const urls = new Set();
for (const file of walk(ROOT)) {
    const text = fs.readFileSync(file, 'utf8');
    const kinds = file.endsWith('.css') ? [['import', IMPORT_RE]] : [['link', LINK_RE], ['import', IMPORT_RE]];
    for (const [kind, re] of kinds) {
        for (const m of text.matchAll(re)) {
            const url = decode(m[1]);
            const families = [...new URL(url).searchParams.getAll('family')].map((f) => f.split(':')[0]);
            urls.add(url);
            pages.push({ file, kind, url, families });
        }
    }
}
console.log(`${pages.length} reference(s) in ${new Set(pages.map((p) => p.file)).size} file(s), ${urls.size} distinct URL(s)`);
if (!pages.length) process.exit(0);

// 2. fetch the CSS for each URL, group faces by family
const byFamily = new Map();           // family -> Map(key -> face)
const conflicts = [];
for (const url of urls) {
    const css = await get(url);
    const faces = parseFaces(css);
    if (!faces.length) throw new Error(`no @font-face rules in the response for ${url}`);
    for (const f of faces) {
        if (!byFamily.has(f.family)) byFamily.set(f.family, new Map());
        const key = `${f.style}|${f.weight}|${f.subset}`;
        const have = byFamily.get(f.family).get(key);
        if (have && have.src !== f.src) conflicts.push(`${f.family} ${key}: ${have.src} vs ${f.src}`);
        else if (!have) byFamily.get(f.family).set(key, f);
    }
}

// 3. keep latin + latin-ext (unless the family has no latin slice, or --all-subsets)
const KEEP = new Set(['latin', 'latin-ext']);
let dropped = 0;
for (const [family, faces] of byFamily) {
    const hasLatin = [...faces.values()].some((f) => f.subset === 'latin');
    if (ALL_SUBSETS || !hasLatin) continue;
    for (const [key, f] of faces) if (!KEEP.has(f.subset)) { faces.delete(key); dropped++; }
}

// 4. download files and write the per-family stylesheets
const localName = new Map();          // gstatic url -> file name
let downloaded = 0, bytes = 0;
if (!DRY) fs.mkdirSync(FILE_DIR, { recursive: true });
for (const [family, faces] of [...byFamily].sort((a, b) => a[0].localeCompare(b[0]))) {
    let out = `/* ${family}: self-hosted copy of the Google Fonts files (see dev/localize-fonts.mjs) */\n`;
    const sorted = [...faces.values()].sort((a, b) =>
        a.style.localeCompare(b.style) || parseFloat(a.weight) - parseFloat(b.weight) || a.subset.localeCompare(b.subset));
    for (const f of sorted) {
        let name = localName.get(f.src);
        if (!name) {
            name = `${slug(family)}-${f.style}-${f.weight.replace(/\s+/g, '-')}-${slug(f.subset)}.woff2`;
            localName.set(f.src, name);
            if (!DRY) {
                const buf = await get(f.src, true);
                fs.writeFileSync(path.join(FILE_DIR, name), buf);
                bytes += buf.length;
            }
            downloaded++;
        }
        out += `\n/* ${f.subset} */\n@font-face {\n  font-family: '${family}';\n  font-style: ${f.style};\n  font-weight: ${f.weight};\n  font-display: swap;\n  src: url(files/${name}) format('woff2');\n${f.range ? `  unicode-range: ${f.range};\n` : ''}}\n`;
    }
    if (!DRY) fs.writeFileSync(path.join(FONT_DIR, `${slug(family)}.css`), out);
}
console.log(`${byFamily.size} families, ${downloaded} font files${DRY ? ' (not downloaded)' : ` (${(bytes / 1048576).toFixed(1)} MB)`}, ${dropped} extra subset slices skipped`);
if (conflicts.length) console.log(`${conflicts.length} faces were served from two different Google URLs (static vs variable file of the same face); the first one is kept`);
if (DRY) process.exit(0);

// 5. rewrite the pages
const rel = (from, to) => {
    const r = path.relative(path.dirname(from), to).split(path.sep).join('/');
    return r.startsWith('.') ? r : `./${r}`;
};
const cssFor = (file, family) => rel(file, path.join(FONT_DIR, `${slug(family)}.css`));
const touched = new Set();
for (const file of new Set(pages.map((p) => p.file))) {
    let text = fs.readFileSync(file, 'utf8');
    const isCss = file.endsWith('.css');
    text = text.replace(LINK_RE, (tag, url, off) => {
        const families = new URL(decode(url)).searchParams.getAll('family').map((f) => f.split(':')[0]);
        // keep the indentation of the line the tag was on
        const indent = text.slice(text.lastIndexOf('\n', off) + 1, off).match(/^[ \t]*$/) ? text.slice(text.lastIndexOf('\n', off) + 1, off) : '';
        return families.map((f) => `<link rel="stylesheet" href="${cssFor(file, f)}">`).join(`\n${indent}`);
    });
    text = text.replace(IMPORT_RE, (_, url) => {
        const families = new URL(decode(url)).searchParams.getAll('family').map((f) => f.split(':')[0]);
        return families.map((f) => `@import url('${cssFor(file, f)}');`).join('\n');
    });
    if (!isCss) text = text.replace(PRECONNECT_RE, '');
    fs.writeFileSync(file, text);
    touched.add(path.relative(ROOT, file));
}
console.log(`rewrote ${touched.size} file(s)`);
