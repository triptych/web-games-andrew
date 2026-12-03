/**
 * pipeline.mjs — run every model in prompts.json through Meshy: text-to-3d preview → refine (texture) → download.
 * Resumable: task ids live in tasks.json; finished GLBs and previews land in raw/. The plan allows 10 queued tasks,
 * so a 429 just waits for the next round. Run from anywhere:
 *
 *   node game-159/dev/meshy/pipeline.mjs
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
process.chdir(HERE);
const RAW = path.join(HERE, 'raw');
fs.mkdirSync(RAW, { recursive: true });
const prompts = JSON.parse(fs.readFileSync('prompts.json', 'utf8'));
const TASKS = 'tasks.json';
const tasks = fs.existsSync(TASKS) ? JSON.parse(fs.readFileSync(TASKS, 'utf8')) : {};
const saveTasks = () => fs.writeFileSync(TASKS, JSON.stringify(tasks, null, 1));

const STYLE = 'Stylized 1980s retro-futuristic arcade game piece, glossy neon plastic and polished chrome, bold simple readable silhouette, single object, no base, no ground, no text.';
const TEXTURE = 'glossy neon plastic and polished chrome, hot magenta, electric cyan and yellow accents, 1980s retro sci-fi arcade cabinet paint job, clean bright flat colours, glowing lens details';

function meshy(args) {
    try {
        const out = execFileSync('npm', ['exec', '--yes', '--package=meshy-cli@0.4.0', '--', 'meshy', ...args, '--output-schema', 'v1', '--format', 'json', '--no-update-check'],
            { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 24 });
        return JSON.parse(out);
    } catch (e) {
        try { return JSON.parse(e.stdout); } catch { return { ok: false, error: { code: 'exec', message: String(e.message).slice(0, 200) } }; }
    }
}
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

function submitPreview(k) {
    const r = meshy(['text-to-3d', 'create', '--mode', 'preview', '--prompt', `${prompts[k]}. ${STYLE}`, '--target-formats', 'glb', '--async']);
    if (r.ok) { tasks[k] = { preview: r.result.submission.task_id }; saveTasks(); log(k, 'preview submitted', tasks[k].preview); return true; }
    if (r.error?.code !== 'rate_limit') log(k, 'preview submit failed', r.error?.message?.slice(0, 160));
    return false;
}
function submitRefine(k) {
    const r = meshy(['text-to-3d', 'create', '--mode', 'refine', '--preview-task-id', tasks[k].preview, '--enable-pbr', 'false',
        '--texture-resolution', '2k', '--texture-prompt', TEXTURE, '--target-formats', 'glb', '--async']);
    if (r.ok) { tasks[k].refine = r.result.submission.task_id; saveTasks(); log(k, 'refine submitted', tasks[k].refine); return true; }
    if (r.error?.code !== 'rate_limit') log(k, 'refine submit failed', r.error?.message?.slice(0, 160));
    return false;
}
function status(id) {
    const r = meshy(['text-to-3d', 'get', id]);
    return r.ok ? r.result.task : null;
}
function download(k, id) {
    const json = path.join(RAW, `task_${id}.json`);
    if (!fs.existsSync(json)) meshy(['text-to-3d', 'get', id, '--save-json', json, '--workspace', RAW]);
    const glb = meshy(['download', '--task-json', json, '--asset', 'model.glb', '--output', path.join(RAW, `${k}.glb`), '--workspace', RAW, '--overwrite']);
    meshy(['download', '--task-json', json, '--asset', 'thumbnail.primary', '--output', path.join(RAW, `${k}.png`), '--workspace', RAW, '--overwrite']);
    return glb.ok;
}

let credits = 0;
for (let round = 0; round < 400; round++) {
    let pending = 0;
    for (const k of Object.keys(prompts)) {
        const t = tasks[k];
        if (t?.done || t?.failed) continue;
        pending++;
        if (!t) { submitPreview(k); continue; }
        if (!t.refine) {
            const s = status(t.preview);
            if (!s) continue;
            if (s.status === 'SUCCEEDED') { if (!t.previewCredits) { t.previewCredits = s.consumed_credits || 0; credits += t.previewCredits; } submitRefine(k); }
            else if (s.status === 'FAILED' || s.status === 'CANCELED') { log(k, 'preview', s.status, s.task_error?.message || ''); t.failed = 'preview'; saveTasks(); }
            continue;
        }
        const s = status(t.refine);
        if (!s) continue;
        if (s.status === 'SUCCEEDED') {
            if (download(k, t.refine)) { t.done = true; t.refineCredits = s.consumed_credits || 0; credits += t.refineCredits; saveTasks(); log(k, 'DONE', `${(fs.statSync(path.join(RAW, k + '.glb')).size / 1e6).toFixed(1)} MB`); }
        } else if (s.status === 'FAILED' || s.status === 'CANCELED') {
            log(k, 'refine', s.status, s.task_error?.message || '', '— retrying once');
            if (!t.retried) { t.retried = true; delete t.refine; saveTasks(); } else { t.failed = 'refine'; saveTasks(); }
        }
    }
    if (!pending) break;
    await new Promise((r) => setTimeout(r, 15000));
}
const done = Object.keys(prompts).filter((k) => tasks[k]?.done);
const failed = Object.keys(prompts).filter((k) => tasks[k]?.failed);
log(`finished: ${done.length} done, ${failed.length} failed (${failed.join(', ')}); credits this run ≈ ${credits}`);
