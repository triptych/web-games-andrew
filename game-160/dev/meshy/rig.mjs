/**
 * rig.mjs — rig the humanoid cast with Meshy and give each an idle clip from Meshy's animation library.
 * Resumable (raw/rig-state.json). Adapted from game-147's rig.mjs.
 *
 *   node game-160/dev/meshy/rig.mjs              # all of RIGS below
 *   ONLY=pip,orrin node game-160/dev/meshy/rig.mjs
 *   TAG=v2 node …rig.mjs                         # a redo: new local operation ids
 *
 * Input is the game-size model already in assets/models/<name>.glb (about 12k triangles, 512 px texture), sent as a
 * local file, so the rig keeps the game's polycount. For each: a rigging task (it comes with walking and running clips),
 * then one animate task for the idle. Writes:
 *   raw/rig/<name>.glb                the rigged character (shrink.sh-sized already; copied to assets/models/)
 *   assets/models/<name>.glb          the rigged character (SkinnedMesh, Meshy's 24-bone skeleton)
 *   assets/models/<name>-walk.glb     armature + walk clip only (clip.py), likewise -run and -idle
 * Then dev/meshy/pack-rigged.sh packs the rigged models to about half their size. Needs a signed-in Meshy CLI 0.4.0.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.join(HERE, '../..');
const MODELS = path.join(GAME, 'assets/models');
const W = path.join(HERE, 'raw');
const RAW = path.join(W, 'rig');
fs.mkdirSync(RAW, { recursive: true });
// height (m) drives Meshy's bone proportions; clips: library action ids (`meshy animation-catalog list --search idle`)
export const RIGS = [
    { name: 'apprentice', height: 1.7, clips: { idle: 11 } },
    { name: 'orrin', height: 1.95, clips: { idle: 11 } },
    { name: 'elowen', height: 1.95, clips: { idle: 11 } },
    { name: 'pip', height: 0.95, clips: { idle: 11 } },
    { name: 'sylas', height: 1.9, clips: { idle: 11 } },
    { name: 'grubnik', height: 1.15, clips: { idle: 11 } },
    { name: 'nerissa', height: 1.75, clips: { idle: 11 } },
];
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const STATE = path.join(W, 'rig-state.json');
const st = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
const save = () => fs.writeFileSync(STATE, JSON.stringify(st, null, 1));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

function meshy(args) {
    let out;
    try { out = execFileSync('npm', ['exec', '--yes', '--package=meshy-cli@0.4.0', '--', 'meshy', ...args, '--output-schema', 'v1', '--format', 'json', '--no-update-check'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20, cwd: W }); }
    catch (e) { out = e.stdout || ''; }
    try { return JSON.parse(out); } catch { return { ok: false, error: { code: 'bad_json', message: out.slice(0, 200) } }; }
}
const pause = (s) => execFileSync('sleep', [String(s)]);

/** Submit once, then wait until terminal; returns the saved task JSON path or null. */
function run(kind, key, createArgs, opId) {
    const s = st[key] ||= {};
    if (s.failed) return null;
    const file = path.join(RAW, `${key}.json`);
    if (s.done && fs.existsSync(file)) return file;
    while (!s.task) {
        const r = meshy([kind, 'create', ...createArgs, '--async', '--operation-id', `${opId}${process.env.TAG ? '-' + process.env.TAG : ''}-${(s.tries || 0) + 1}`]);
        const id = r.result?.submission?.task_id;
        if (id) { s.task = id; save(); log('submitted', key, id); break; }
        s.tries = (s.tries || 0) + 1; save();
        if (r.error?.code !== 'rate_limit' || s.tries > 30) { log('submit failed', key, JSON.stringify(r.error).slice(0, 300)); s.failed = r.error?.code || 'submit'; save(); return null; }
        pause(20);
    }
    for (;;) {
        const r = meshy([kind, 'wait', s.task, '--timeout', '900', '--save-json', file]);
        const t = r.result?.task;
        if (t?.status === 'SUCCEEDED') { s.done = true; s.credits = t.consumed_credits; save(); log('done', key, t.consumed_credits ?? '?', 'credits'); return file; }
        if (t && ['FAILED', 'CANCELED', 'EXPIRED'].includes(t.status)) { s.failed = t.status; save(); log('FAILED', key, JSON.stringify(t.task_error || '').slice(0, 300)); return null; }
        if (fs.existsSync(file)) fs.unlinkSync(file);
    }
}

function dl(taskJson, asset, dest) {
    if (fs.existsSync(dest)) return true;
    const r = meshy(['download', '--task-json', taskJson, '--asset', asset, '--output', dest, '--workspace', path.dirname(dest)]);
    if (!r.ok) log('download failed', path.basename(dest), JSON.stringify(r.error).slice(0, 200));
    return r.ok;
}
const strip = (src, dest) => execFileSync('python3', ['-I', path.join(HERE, 'clip.py'), src, dest], { encoding: 'utf8' }).trim();

for (const j of RIGS) {
    if (ONLY.length && !ONLY.includes(j.name)) continue;
    // keep the un-rigged model the first time, so a redo always starts from the same input
    const input = path.join(RAW, `${j.name}-static.glb`);
    if (!fs.existsSync(input)) fs.copyFileSync(path.join(MODELS, `${j.name}.glb`), input);
    const rigFile = run('rigging', `rig-${j.name}`, ['--model-url', input, '--height-meters', String(j.height)], `hz160-rig-${j.name}`);
    if (!rigFile) continue;
    const rigId = st[`rig-${j.name}`].task;
    const rigged = path.join(RAW, `${j.name}.glb`);
    if (dl(rigFile, 'result.rigged_character_glb_url', rigged)) fs.copyFileSync(rigged, path.join(MODELS, `${j.name}.glb`));
    for (const [clip, asset] of [['walk', 'result.basic_animations.walking_armature_glb_url'], ['run', 'result.basic_animations.running_armature_glb_url']]) {
        const full = path.join(RAW, `${j.name}-${clip}-full.glb`);
        if (dl(rigFile, asset, full)) log(strip(full, path.join(MODELS, `${j.name}-${clip}.glb`)));
    }
    for (const [clip, action] of Object.entries(j.clips)) {
        const dest = path.join(MODELS, `${j.name}-${clip}.glb`);
        if (fs.existsSync(dest)) continue;
        const f = run('animate', `anim-${j.name}-${clip}`, ['--rig-task-id', rigId, '--action-id', String(action)], `hz160-anim-${j.name}-${clip}`);
        if (!f) continue;
        const full = path.join(RAW, `${j.name}-${clip}-full.glb`);
        if (dl(f, 'result.animation_glb_url', full)) log(strip(full, dest));
    }
}
const spent = Object.values(st).reduce((s, v) => s + (v.credits || 0), 0);
log('credits used so far:', spent, ' failed:', Object.entries(st).filter(([, v]) => v.failed).map(([k, v]) => `${k} (${v.failed})`).join(', ') || 'none');
