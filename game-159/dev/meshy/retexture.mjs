/**
 * retexture.mjs — repaint models whose first texture came back as a single clay colour. Heroes are painted from
 * their fal portrait (an image style reference) so the figurine matches the dialogue art; the rest from text.
 * Resumable via tasks.json (`retexture` id per model). Then run shrink.sh on the names it prints.
 *
 *   node game-159/dev/meshy/retexture.mjs
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
process.chdir(HERE);
const RAW = path.join(HERE, 'raw');
const ART = path.join(HERE, '..', 'art', 'raw');
const tasks = JSON.parse(fs.readFileSync('tasks.json', 'utf8'));
const save = () => fs.writeFileSync('tasks.json', JSON.stringify(tasks, null, 1));

const PAINT = 'hand-painted tabletop miniature, rich saturated storybook colours, clean painted details, ';
export const RETEXTURE = {
    corwen: { image: 'portrait-corwen.png', text: PAINT + 'old wizard: midnight-blue robe with silver stars, brown cloak, silver-white beard and hair, warm skin, pale wooden staff' },
    pell: { image: 'portrait-pell.png', text: PAINT + 'young squire: mustard-yellow tabard over polished steel breastplate, sandy blond hair, freckled skin, brown leather boots, steel sword' },
    marisol: { image: 'portrait-marisol.png', text: PAINT + 'fisherwoman: teal oiled sea coat, black and silver braid, sun-browned skin, dark trousers, iron harpoon with rope' },
    ilo: { image: 'portrait-ilo.png', text: PAINT + 'monk: oatmeal cream habit with a rope belt, dark brown skin, short grey beard, brown sandals, plain wooden staff' },
    hound: { text: PAINT + 'brindled brown and tan farm dog with a darker muzzle and a red collar' },
    toad: { text: PAINT + 'olive green and mossy brown toad with a pale yellow belly and golden eyes' },
    eel: { text: PAINT + 'silver-green river eel with a pale belly, dark spotted back and a little orange fin edge' },
    troll: { text: PAINT + 'mossy green-grey river troll skin with patches of real moss, brown leaf loincloth, yellowed nails' },
    moth: { text: PAINT + 'pale luna moth: soft mint green wings with lavender eyespots and cream fuzzy body' },
    golem: { text: PAINT + 'made entirely of translucent pale blue glacier ice and white snow, frosty highlights, glowing cyan eyes, no clothing, no red' },
    wyrm: { text: PAINT + 'snow-white dragon scales with pale blue shading, ice-blue wing membranes, golden eyes, pale horn' },
    crab: { text: PAINT + 'bright red-orange crab shell with cream underside and dark claw tips' },
    bell: { text: PAINT + 'old bronze bell with green verdigris patina on dark weathered oak beams with iron straps' },
    wisp: { text: PAINT + 'a glowing spirit of pale gold and mint green flame, translucent luminous skin, warm light' },
};

function meshy(args) {
    try {
        return JSON.parse(execFileSync('npm', ['exec', '--yes', '--package=meshy-cli@0.4.0', '--', 'meshy', ...args, '--output-schema', 'v1', '--format', 'json', '--no-update-check'],
            { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 24 }));
    } catch (e) { try { return JSON.parse(e.stdout); } catch { return { ok: false, error: { code: 'exec' } }; } }
}
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

for (let round = 0; round < 300; round++) {
    let pending = 0;
    for (const [k, spec] of Object.entries(RETEXTURE)) {
        const t = tasks[k];
        if (t.retextured || t.retextureFailed) continue;
        pending++;
        if (!t.retexture) {
            const style = spec.image && fs.existsSync(path.join(ART, spec.image)) ? ['--image-style-url', path.join(ART, spec.image)] : ['--text-style-prompt', spec.text];
            const r = meshy(['retexture', 'create', '--input-task-id', t.refine, ...style, '--enable-original-uv', 'true', '--enable-pbr', 'false', '--texture-resolution', '2k', '--target-formats', 'glb', '--async']);
            if (r.ok) { t.retexture = r.result.submission.task_id; save(); log(k, 'retexture submitted'); }
            else if (r.error?.code !== 'rate_limit') log(k, 'submit failed', r.error?.message?.slice(0, 160));
            continue;
        }
        const s = meshy(['retexture', 'get', t.retexture]);
        const st = s.result?.task?.status;
        if (st === 'SUCCEEDED') {
            const json = path.join(RAW, `task_${t.retexture}.json`);
            if (!fs.existsSync(json)) meshy(['retexture', 'get', t.retexture, '--save-json', json, '--workspace', RAW]);
            const d = meshy(['download', '--task-json', json, '--asset', 'model.glb', '--output', path.join(RAW, `${k}.glb`), '--workspace', RAW, '--overwrite']);
            meshy(['download', '--task-json', json, '--asset', 'thumbnail.primary', '--output', path.join(RAW, `${k}.png`), '--workspace', RAW, '--overwrite']);
            if (d.ok) { t.retextured = true; t.retextureCredits = s.result.task.consumed_credits; save(); log(k, 'DONE', t.retextureCredits, 'credits'); }
        } else if (st === 'FAILED' || st === 'CANCELED') { t.retextureFailed = true; save(); log(k, st, s.result.task.task_error?.message || ''); }
    }
    if (!pending) break;
    await new Promise((r) => setTimeout(r, 15000));
}
log('done:', Object.keys(RETEXTURE).filter((k) => tasks[k].retextured).join(' '));
