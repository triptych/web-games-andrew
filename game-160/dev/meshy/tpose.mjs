/**
 * tpose.mjs — remake characters that the auto-rig distorted: a new text-to-3d preview in a T-pose (arms out, hands
 * empty, nothing long held or hung off a limb), painted from the character's fal portrait (retexture with an image
 * style), shrunk to game size, then rigged again with an idle (rig.mjs) and packed (pack-rigged.sh).
 * Resumable through raw/tpose/state.json. The old model is kept as raw/<name>-old.glb.
 *
 *   node game-160/dev/meshy/tpose.mjs                  # every entry in TPOSE
 *   ONLY=orrin node game-160/dev/meshy/tpose.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.join(HERE, '../..');
const RAW = path.join(HERE, 'raw');
const TP = path.join(RAW, 'tpose');
const ART = path.join(HERE, '..', 'art', 'raw');
fs.mkdirSync(TP, { recursive: true });
const T_POSE = 'standing in a T-pose with both arms held straight out to the sides, hands open and empty, legs slightly apart';
const STYLE = 'Hand-painted cozy storybook fantasy figurine, soft rounded stylized proportions, cottagecore, clean readable silhouette, single subject, full body, no base, no ground.';
// What changed from prompts.json: the pose, and anything that hung off an arm or swept the ground
export const TPOSE = {
    apprentice: { preview: '01a23d85-ff80-73ec-9a07-4904df792948', prompt: `A young apprentice wizard, friendly face, ${T_POSE}. Knee-length moss-green hooded tunic with a rope belt over brown trousers and brown boots, a floppy pointed brown hat with a sprig of leaves, a leather satchel on a strap across the body, a small wooden wand tucked into the belt` },
    orrin: { prompt: `An old kindly wizard master, long white beard, round spectacles, ${T_POSE}. Ankle-length fitted deep blue robe speckled with silver stars with narrow sleeves and a rope belt, brown boots showing, tall crooked pointed hat, a gnarled wooden staff strapped diagonally across his back` },
    grubnik: { prompt: `A small friendly goblin merchant, green skin, big floppy ears, grinning, ${T_POSE}. Short patchwork coat and trousers, a small compact backpack worn high and tight on his back, a little brass lantern hanging from his belt, sturdy boots` },
    // remesh: her leaves came back at 2.5M triangles, and simplifying to 0.5% crushed the face; Meshy's remesh to
    // 12k keeps the shape and bakes the leaf detail into a normal map
    elowen: { remesh: true, prompt: `A gentle dryad woman, smooth bark-textured skin, ${T_POSE}. Shoulder-length hair made of green leaves with white blossoms kept close to the head, a fitted knee-length dress of moss and ivy hugging the body, bare feet` },
};
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const STATE = path.join(TP, 'state.json');
const st = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
const save = () => fs.writeFileSync(STATE, JSON.stringify(st, null, 1));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
function meshy(args) {
    let out;
    try { out = execFileSync('npm', ['exec', '--yes', '--package=meshy-cli@0.4.0', '--', 'meshy', ...args, '--output-schema', 'v1', '--format', 'json', '--no-update-check'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20, cwd: TP }); }
    catch (e) { out = e.stdout || ''; }
    try { return JSON.parse(out); } catch { return { ok: false, error: { code: 'bad_json', message: out.slice(0, 200) } }; }
}
/** Submit once (kept in state), wait until done; returns the saved task JSON path or null. */
function stage(k, name, kind, args) {
    const s = st[k] ||= {};
    const file = path.join(TP, `${k}-${name}.json`);
    if (s[name + 'Done'] && fs.existsSync(file)) return file;
    if (s[name + 'Failed']) return null;
    if (!s[name]) {
        const r = meshy([kind, 'create', ...args, '--async', '--operation-id', `hz160-tpose-${k}-${name}-1`]);
        const id = r.result?.submission?.task_id;
        if (!id) { log(k, name, 'submit failed', JSON.stringify(r.error).slice(0, 200)); s[name + 'Failed'] = true; save(); return null; }
        s[name] = id; save(); log(k, name, 'submitted', id);
    }
    for (;;) {
        const r = meshy([kind, 'wait', s[name], '--timeout', '900', '--save-json', file]);
        const t = r.result?.task;
        if (t?.status === 'SUCCEEDED') { s[name + 'Done'] = true; s[name + 'Credits'] = t.consumed_credits; save(); log(k, name, 'done', t.consumed_credits ?? '?', 'credits'); return file; }
        if (t && ['FAILED', 'CANCELED', 'EXPIRED'].includes(t.status)) { s[name + 'Failed'] = true; save(); log(k, name, t.status, JSON.stringify(t.task_error || '').slice(0, 200)); return null; }
        if (fs.existsSync(file)) fs.unlinkSync(file);
    }
}
const dl = (json, asset, out) => meshy(['download', '--task-json', json, '--asset', asset, '--output', out, '--workspace', TP, '--overwrite']).ok;

for (const [k, spec] of Object.entries(TPOSE)) {
    if (ONLY.length && !ONLY.includes(k)) continue;
    (st[k] ||= {});
    if (spec.preview && !st[k].preview) { st[k].preview = spec.preview; save(); }
    const pv = stage(k, 'preview', 'text-to-3d', ['--mode', 'preview', '--prompt', `${spec.prompt}. ${STYLE}`, '--pose-mode', 't-pose', '--target-formats', 'glb']);
    if (!pv) continue;
    dl(pv, 'thumbnail.primary', path.join(TP, `${k}-preview.png`));
    const portrait = path.join(ART, `portrait-${k}.png`);
    const rt = stage(k, 'paint', 'retexture', ['--input-task-id', st[k].preview, '--image-style-url', portrait, '--enable-original-uv', 'true', '--enable-pbr', 'false', '--texture-resolution', '2k', '--target-formats', 'glb']);
    if (!rt) continue;
    const rm = spec.remesh ? stage(k, 'remesh', 'remesh', ['--input-task-id', st[k].paint, '--topology', 'triangle', '--target-polycount', '12000', '--target-formats', 'glb']) : null;
    if (spec.remesh && !rm) continue;
    if (!st[k].installed) {
        const glb = path.join(TP, `${k}.glb`);
        if (!dl(rm || rt, 'model.glb', glb)) { log(k, 'download failed'); continue; }
        dl(rt, 'thumbnail.primary', path.join(TP, `${k}.png`));
        const old = path.join(RAW, `${k}-old.glb`);
        if (!fs.existsSync(old) && fs.existsSync(path.join(RAW, `${k}.glb`))) fs.renameSync(path.join(RAW, `${k}.glb`), old);
        fs.copyFileSync(glb, path.join(RAW, `${k}.glb`));
        log(execFileSync('bash', [path.join(HERE, 'shrink.sh'), k], { encoding: 'utf8' }).trim());
        // forget the old rig so rig.mjs starts from the new model
        const rs = path.join(RAW, 'rig-state.json');
        if (fs.existsSync(rs)) { const r = JSON.parse(fs.readFileSync(rs, 'utf8')); for (const key of Object.keys(r)) if (key.endsWith(`-${k}`) || key.includes(`-${k}-`)) delete r[key]; fs.writeFileSync(rs, JSON.stringify(r, null, 1)); }
        for (const f of fs.readdirSync(path.join(RAW, 'rig'))) if (f === `${k}.glb` || f.startsWith(`${k}-`) || f.startsWith(`rig-${k}.`) || f.startsWith(`anim-${k}-`)) fs.unlinkSync(path.join(RAW, 'rig', f));
        for (const c of ['idle', 'walk', 'run']) fs.rmSync(path.join(GAME, 'assets/models', `${k}-${c}.glb`), { force: true });
        st[k].installed = true; save();
    }
    if (!st[k].rigged) {
        execFileSync('node', [path.join(HERE, 'rig.mjs')], { stdio: 'inherit', env: { ...process.env, ONLY: k, TAG: 'tpose' } });
        log(execFileSync('bash', [path.join(HERE, 'pack-rigged.sh'), k], { encoding: 'utf8' }).trim());
        if (spec.remesh) log(execFileSync('python3', [path.join(HERE, 'jpeg-textures.py'), path.join(GAME, 'assets/models', `${k}.glb`)], { encoding: 'utf8' }).trim());
        if (fs.existsSync(path.join(GAME, 'assets/models', `${k}-idle.glb`))) { st[k].rigged = true; save(); }
    }
}
const total = Object.values(st).reduce((s, v) => s + (v.previewCredits || 0) + (v.paintCredits || 0) + (v.remeshCredits || 0), 0);
log('preview + paint credits:', total, '(rigging is logged by rig.mjs)');
