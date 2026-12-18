/**
 * Everything the Navigator knows, loaded once:
 *   js/gamedata.js       the games (title, icon, version, genre, tags, blurb)
 *   navigator/files.json every tracked file (dev/make-navigator.mjs writes it);
 *                        without it, GitHub's tree API stands in
 *   js/updates.json      when each game was added and last updated
 *   status.md            the completion audit table
 *   CHANGELOG.md         the release notes, split into one entry per bullet
 * and the classifiers that sort files into art, audio, models, docs and so on.
 */
import games from '../../js/gamedata.js';

export const ROOT = new URL('../../', import.meta.url);
export const REPO = 'triptych/web-games-andrew';
export const BRANCH = 'main';
export const ON_PAGES = /\.github\.io$/.test(location.hostname);

const enc = (path) => path.split('/').map(encodeURIComponent).join('/');

/** True if the Pages deploy ships this file (see the rsync excludes in .github/workflows/static.yml). */
export function deployed(path) {
    return !/(^|\/)(dev|test|tests|image_prompts)\//.test(path) && !path.startsWith('.github/');
}

/** The URL to load a file from: this server, or raw GitHub for files the deploy leaves out. */
export function fileUrl(path) {
    if (ON_PAGES && !deployed(path)) return `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${enc(path)}`;
    return new URL(enc(path), ROOT).href;
}
export const githubUrl = (path, dir = false) => `https://github.com/${REPO}/${dir ? 'tree' : 'blob'}/${BRANCH}/${enc(path)}`;

/* ── classification ─────────────────────────────────────── */

const KIND_BY_EXT = {
    png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', gif: 'image', svg: 'image', ico: 'image',
    mp3: 'audio', ogg: 'audio', wav: 'audio', m4a: 'audio', flac: 'audio',
    glb: 'model', gltf: 'model', obj: 'model', fbx: 'model',
    md: 'doc',
    zip: 'build',
    woff2: 'font', woff: 'font', otf: 'font', ttf: 'font',
    js: 'code', mjs: 'code', cjs: 'code', ts: 'code', css: 'code', html: 'code', htm: 'code',
    glsl: 'code', frag: 'code', vert: 'code', py: 'code', sh: 'code', sql: 'code',
    json: 'data', webmanifest: 'data', yml: 'data', yaml: 'data', tsv: 'data', csv: 'data', txt: 'data',
    cff: 'data', map: 'data', xml: 'data',
};

export const KINDS = {
    image: { label: 'Art', one: 'picture', many: 'pictures' },
    audio: { label: 'Audio', one: 'sound', many: 'sounds' },
    model: { label: '3D Models', one: 'model', many: 'models' },
    doc: { label: 'Docs', one: 'doc', many: 'docs' },
    code: { label: 'Code', one: 'source file', many: 'source files' },
    data: { label: 'Data', one: 'data file', many: 'data files' },
    build: { label: 'Builds', one: 'build', many: 'builds' },
    font: { label: 'Fonts', one: 'font', many: 'fonts' },
    other: { label: 'Other', one: 'file', many: 'files' },
};

/** Who a file belongs to: a game id, or a part of the site. */
function ownerOf(path) {
    const top = path.split('/')[0];
    if (/^game-\d{3}$/.test(top)) return top;
    if (!path.includes('/')) return 'repo';
    return top;
}

export const OWNERS = {
    repo: 'Repo root', garden: 'The Garden (launcher)', console: 'Pocket Garden', lib: 'Shared lib',
    docs: 'Docs', dev: 'Repo dev harness', blog: 'Blog', howto: 'How-to', js: 'Launcher data', css: 'Classic launcher CSS',
    navigator: 'Navigator', dist: 'Builds', reference: 'Reference', '.github': 'GitHub workflows', '.claude': 'Claude settings', '.vscode': 'VS Code',
};

function docTag(path, name) {
    const lower = name.toLowerCase();
    if (/^readme/.test(lower)) return 'readme';
    if (/changelog|phase\d*-complete/.test(lower)) return 'changelog';
    if (/plan/.test(lower)) return 'plan';
    if (/^blog\//.test(path)) return 'blog';
    if (/^(docs|howto)\//.test(path) || /guide|howto|learnings|api/.test(lower)) return 'guide';
    if (/prompt/.test(lower) || /(^|\/)image_prompts\//.test(path)) return 'prompts';
    return 'notes';
}
export const DOC_TAGS = { readme: 'READMEs', plan: 'Design plans', guide: 'Guides & API', changelog: 'Changelogs', blog: 'Blog', prompts: 'Prompts', notes: 'Notes' };

function imageTag(path, name) {
    if (/^garden\/img\/games\//.test(path)) return 'screenshot';
    if (/(^|\/)icons\//.test(path) || /^(icon|favicon)[-_.]/i.test(name)) return 'icon';
    if (/(^|\/)avatar\//.test(path)) return 'avatar';
    if (/(^|\/)gifts?\//.test(path)) return 'gift';
    if (/(^|\/)(dev|test|tests|image_prompts)\//.test(path)) return 'dev';
    if (/sprite|sheet|atlas|tiles?[-_/.]|tileset/i.test(path)) return 'sprite';
    if (/(^|\/)tex(tures?)?\//i.test(path) || /texture/i.test(name)) return 'texture';
    if (/portrait|face|char/i.test(path)) return 'portrait';
    return 'art';
}
export const IMAGE_TAGS = { art: 'Art', portrait: 'Portraits', sprite: 'Sprites & sheets', texture: 'Textures', icon: 'Icons', avatar: 'Avatars', gift: 'Gifts', screenshot: 'Screenshots', dev: 'Dev & source' };

function audioTag(path) {
    const p = path.toLowerCase();
    if (/(^|[/_-])(vo|voice|voices|speech|lines?|dialog(ue)?)([/_-]|\.|$)/.test(p)) return 'voice';
    if (/music|theme|bgm|track|song|score|ambien|loop/.test(p)) return 'music';
    if (/(^|\/)(dev|test|tests)\//.test(p)) return 'dev';
    return 'sfx';
}
export const AUDIO_TAGS = { music: 'Music', sfx: 'Effects', voice: 'Voice', dev: 'Dev & source' };

function codeTag(ext) {
    if (['js', 'mjs', 'cjs', 'ts'].includes(ext)) return 'js';
    if (['html', 'htm'].includes(ext)) return 'html';
    if (ext === 'css') return 'css';
    if (['glsl', 'frag', 'vert'].includes(ext)) return 'shader';
    if (ext === 'py' || ext === 'sh') return 'script';
    return 'other';
}
export const CODE_TAGS = { js: 'JavaScript', html: 'HTML', css: 'CSS', shader: 'Shaders', script: 'Python & shell', other: 'Other' };

function makeFile(dir, name, size, meta) {
    const path = dir ? `${dir}/${name}` : name;
    const dot = name.lastIndexOf('.');
    const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
    const kind = KIND_BY_EXT[ext] || 'other';
    const f = { path, dir, name, ext, size, kind, owner: ownerOf(path), tag: '' };
    if (kind === 'image') {
        f.tag = imageTag(path, name);
        if (typeof meta === 'string' && /^\d+x\d+$/.test(meta)) [f.w, f.h] = meta.split('x').map(Number);
    } else if (kind === 'audio') f.tag = audioTag(path);
    else if (kind === 'doc') { f.tag = docTag(path, name); f.title = typeof meta === 'string' ? meta : ''; }
    else if (kind === 'code') f.tag = codeTag(ext);
    else if (kind === 'data') f.tag = 'data';
    f.lower = path.toLowerCase() + (f.title ? ` ${f.title.toLowerCase()}` : '');
    return f;
}

/* ── loading ────────────────────────────────────────────── */

async function fetchText(path) {
    const r = await fetch(new URL(path, ROOT), { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
    return r.text();
}

async function loadIndex() {
    try {
        const r = await fetch(new URL('navigator/files.json', ROOT), { cache: 'no-cache' });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return { ...(await r.json()), source: 'index' };
    } catch (err) {
        // No index on this server: ask GitHub for the tree of main (one request, sizes included).
        console.warn('navigator/files.json missing, using the GitHub tree API', err);
        const r = await fetch(`https://api.github.com/repos/${REPO}/git/trees/${BRANCH}?recursive=1`);
        if (!r.ok) throw new Error(`No file index (run node dev/make-navigator.mjs) and GitHub said HTTP ${r.status}`);
        const tree = await r.json();
        const dirs = new Map();
        let bytes = 0;
        let count = 0;
        const vendor = { path: 'lib/phaser/phaser-4.0.0', files: 0, bytes: 0 };
        for (const t of tree.tree) {
            if (t.type !== 'blob') continue;
            if (t.path.startsWith(vendor.path + '/')) { vendor.files++; vendor.bytes += t.size; continue; }
            const cut = t.path.lastIndexOf('/');
            const dir = cut < 0 ? '' : t.path.slice(0, cut);
            if (!dirs.has(dir)) dirs.set(dir, []);
            dirs.get(dir).push([t.path.slice(cut + 1), t.size]);
            bytes += t.size; count++;
        }
        return { generated: null, commit: tree.sha, files: count, bytes, collapsed: vendor.files ? [vendor] : [], dirs: [...dirs], source: 'github', truncated: tree.truncated };
    }
}

function parseStatus(md) {
    const map = new Map();
    for (const line of md.split('\n')) {
        const m = line.match(/^\|\s*\[(game-\d{3})\][^|]*\|\s*([^|]*)\|\s*([^|]*)\|\s*(.*)\|\s*$/);
        if (!m) continue;
        const rating = m[3].replace(/\*/g, '').trim();
        map.set(m[1], { rating, notes: m[4].trim() });
    }
    return map;
}

export function ratingClass(rating = '') {
    const r = rating.toLowerCase();
    if (r.startsWith('complete')) return 'r-complete';
    if (r.startsWith('near')) return 'r-near';
    if (r.startsWith('solid')) return 'r-solid';
    if (r) return 'r-partial';
    return '';
}

/** One entry per top-level bullet of CHANGELOG.md, newest first (file order). */
export function parseChangelog(md, titles) {
    const entries = [];
    let release = '';
    let date = '';
    let type = '';
    let cur = null;
    const done = () => {
        if (!cur) return;
        cur.md = cur.lines.join('\n').replace(/\s+$/, '');
        delete cur.lines;
        const text = cur.md;
        const ids = new Set(text.match(/game-\d{3}/g) || []);
        const bold = text.match(/^\s*-\s+\*\*\[?([^\]*]+)\]?(?:\([^)]*\))?\*\*/);
        cur.title = bold ? bold[1].trim() : text.replace(/^\s*-\s+/, '').split(/[.:\n]/)[0].slice(0, 90);
        if (!ids.size && bold && titles.has(bold[1].trim().toLowerCase())) ids.add(titles.get(bold[1].trim().toLowerCase()));
        if (!ids.size && /pocket garden/i.test(cur.title)) cur.area = 'console';
        else if (!ids.size && /garden|launcher/i.test(cur.title)) cur.area = 'garden';
        cur.games = [...ids];
        const v = text.slice(0, 400).match(/\bv(\d+\.\d+(?:\.\d+)?)\b/);
        cur.version = v ? v[1] : '';
        cur.lower = text.toLowerCase();
        entries.push(cur);
        cur = null;
    };
    for (const line of md.split('\n')) {
        let m;
        if ((m = line.match(/^##\s+\[?([^\]\s]+)\]?(?:\s*-\s*(\S+))?/))) { done(); release = m[1]; date = m[2] || ''; type = ''; continue; }
        if ((m = line.match(/^###\s+(.*)/))) { done(); type = m[1].trim().toLowerCase(); continue; }
        if (/^- /.test(line)) { done(); cur = { release, date, type, lines: [line], n: entries.length }; continue; }
        if (cur && (/^\s/.test(line) || (line.trim() && !/^#/.test(line)))) { cur.lines.push(line); continue; }
        if (cur && !line.trim()) cur.lines.push('');
    }
    done();
    return entries;
}

export async function loadAll() {
    const [index, updates, status] = await Promise.all([
        loadIndex(),
        fetchText('js/updates.json').then(JSON.parse).catch(() => ({ games: {} })),
        fetchText('status.md').then(parseStatus).catch(() => new Map()),
    ]);

    const files = [];
    for (const [dir, list] of index.dirs) for (const [name, size, meta] of list) files.push(makeFile(dir, name, size, meta));
    const byPath = new Map(files.map((f) => [f.path, f]));
    const dirSet = new Set();
    for (const f of files) {
        let d = f.dir;
        while (d && !dirSet.has(d)) { dirSet.add(d); d = d.includes('/') ? d.slice(0, d.lastIndexOf('/')) : ''; }
    }
    for (const c of index.collapsed || []) dirSet.add(c.path);

    const gameList = games.map((g, i) => {
        const u = updates.games?.[g.id] || {};
        const s = status.get(g.id) || {};
        return {
            ...g, n: i, num: parseInt(g.id.slice(5), 10),
            added: u.added || '', updated: u.updated || '',
            rating: s.rating || '', notes: s.notes || '',
            files: 0, bytes: 0, counts: {}, bytesBy: {},
        };
    });
    const gameById = new Map(gameList.map((g) => [g.id, g]));
    const owners = new Map();
    for (const f of files) {
        const g = gameById.get(f.owner);
        const o = g || owners.get(f.owner) || { id: f.owner, files: 0, bytes: 0, counts: {}, bytesBy: {} };
        o.files++; o.bytes += f.size;
        o.counts[f.kind] = (o.counts[f.kind] || 0) + 1;
        o.bytesBy[f.kind] = (o.bytesBy[f.kind] || 0) + f.size;
        if (!g) owners.set(f.owner, o);
    }
    const titles = new Map(gameList.map((g) => [g.title.toLowerCase(), g.id]));

    return {
        index, files, byPath, dirSet, games: gameList, gameById, owners, titles,
        changelog: null,
    };
}

/** CHANGELOG.md is large; it is read the first time something needs it. */
export async function loadChangelog(db) {
    if (!db.changelog) {
        db.changelog = fetchText('CHANGELOG.md').then((md) => parseChangelog(md, db.titles)).catch((err) => {
            console.warn(err);
            return [];
        });
    }
    return db.changelog;
}

export async function fetchFileText(path) {
    const r = await fetch(fileUrl(path));
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.text();
}
