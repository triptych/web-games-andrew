#!/usr/bin/env node
/**
 * Writes navigator/files.json: the file index that navigator.html (the
 * developer's resource explorer) reads. A static page cannot list folders, so
 * this lists every file git tracks, with its size, the pixel size of each
 * picture and the first heading of each Markdown file.
 *
 *   node dev/make-navigator.mjs           write navigator/files.json
 *   node dev/make-navigator.mjs --check   print a summary, write nothing
 *
 * The Pages deploy runs it on every push to main (see .github/workflows/static.yml),
 * so the committed copy only matters for local servers. Plain Node, no packages.
 * Without git (an unzipped copy) it walks the folder instead.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, statSync, openSync, readSync, closeSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname, extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'navigator', 'files.json');
const CHECK = process.argv.includes('--check');

// Vendored trees that would swamp the index: listed as one summary line each.
const COLLAPSE = ['lib/phaser/phaser-4.0.0/'];
// Never listed: the index itself, and repo plumbing.
const SKIP = [/^navigator\/files\.json$/, /^\.git\//, /(^|\/)\.DS_Store$/];

const IMAGE = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);

function listFiles() {
    try {
        const out = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 });
        return out.toString('utf8').split('\0').filter(Boolean);
    } catch {
        const files = [];
        const walk = (rel) => {
            for (const d of readdirSync(join(ROOT, rel), { withFileTypes: true })) {
                if (d.name === '.git' || d.name === 'node_modules') continue;
                const p = rel ? `${rel}/${d.name}` : d.name;
                if (d.isDirectory()) walk(p); else if (d.isFile()) files.push(p);
            }
        };
        walk('');
        return files;
    }
}

function git(args) {
    try { return execFileSync('git', args, { cwd: ROOT }).toString().trim(); } catch { return ''; }
}

function readHead(path, bytes) {
    const fd = openSync(path, 'r');
    try {
        const buf = Buffer.alloc(bytes);
        const n = readSync(fd, buf, 0, bytes, 0);
        return buf.subarray(0, n);
    } finally { closeSync(fd); }
}

/** Width and height of a PNG, JPEG, WebP or GIF from its header (sniffed, not
 *  trusted from the extension: some .png files are JPEGs), or null. */
function imageSize(path, size) {
    try {
        let b = readHead(path, 64);
        if (b.length >= 24 && b.toString('ascii', 12, 16) === 'IHDR') {
            return [b.readUInt32BE(16), b.readUInt32BE(20)];
        }
        if (b.toString('ascii', 0, 3) === 'GIF' && b.length >= 10) return [b.readUInt16LE(6), b.readUInt16LE(8)];
        if (b.length >= 30 && b.toString('ascii', 8, 12) === 'WEBP') {
            const chunk = b.toString('ascii', 12, 16);
            if (chunk === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
            if (chunk === 'VP8L') {
                const v = b.readUInt32LE(21);
                return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1];
            }
            if (chunk === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
        }
        if (b[0] === 0xff && b[1] === 0xd8) {
            b = readHead(path, Math.min(size, 512 * 1024));
            let i = 2;
            while (i + 9 < b.length) {
                if (b[i] !== 0xff) { i++; continue; }
                const m = b[i + 1];
                if (m === 0xff) { i++; continue; }
                if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
                if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
                    return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
                }
                i += 2 + b.readUInt16BE(i + 2);
            }
        }
    } catch { /* unreadable: no size */ }
    return null;
}

/** First Markdown heading (or first non-empty line) of a .md file, trimmed. */
function mdTitle(path) {
    try {
        const text = readHead(path, 4096).toString('utf8');
        const lines = text.split(/\r?\n/);
        const h = lines.find((l) => /^#{1,3}\s+\S/.test(l));
        const t = (h || lines.find((l) => l.trim()) || '').replace(/^#+\s*/, '').trim();
        return t.replace(/[*_`]/g, '').slice(0, 140);
    } catch { return ''; }
}

const files = listFiles().sort();
const dirs = new Map();
const collapsed = new Map(COLLAPSE.map((p) => [p, { path: p.replace(/\/$/, ''), files: 0, bytes: 0 }]));
let count = 0;
let bytes = 0;

for (const rel of files) {
    if (SKIP.some((re) => re.test(rel))) continue;
    const abs = join(ROOT, rel);
    let size;
    try { size = statSync(abs).size; } catch { continue; } // deleted but still in the index
    const vendor = COLLAPSE.find((p) => rel.startsWith(p));
    if (vendor) {
        const c = collapsed.get(vendor);
        c.files++; c.bytes += size;
        continue;
    }
    const ext = extname(rel).toLowerCase();
    const entry = [basename(rel), size];
    if (IMAGE.has(ext)) {
        const wh = imageSize(abs, size);
        if (wh) entry.push(`${wh[0]}x${wh[1]}`);
    } else if (ext === '.md') {
        const t = mdTitle(abs);
        if (t) entry.push(t);
    }
    const dir = dirname(rel) === '.' ? '' : dirname(rel);
    if (!dirs.has(dir)) dirs.set(dir, []);
    dirs.get(dir).push(entry);
    count++;
    bytes += size;
}

const index = {
    generated: new Date().toISOString(),
    repo: 'triptych/web-games-andrew',
    branch: 'main',
    commit: git(['rev-parse', 'HEAD']),
    files: count,
    bytes,
    collapsed: [...collapsed.values()].filter((c) => c.files),
    // [folder, [[name, bytes, "WxH" for pictures | title for Markdown], ...]]
    dirs: [...dirs.entries()],
};

const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
console.log(`navigator: ${count} files in ${dirs.size} folders, ${mb(bytes)}` +
    index.collapsed.map((c) => `; ${c.path} collapsed (${c.files} files)`).join(''));

if (!CHECK) {
    mkdirSync(dirname(OUT), { recursive: true });
    const json = JSON.stringify(index);
    writeFileSync(OUT, json + '\n');
    console.log(`wrote ${OUT.slice(ROOT.length + 1)} (${mb(json.length)})`);
}
