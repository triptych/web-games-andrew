/**
 * retexture.mjs — repaint models whose first texture came back as a single clay colour. Heroes are painted from
 * their fal portrait (an image style reference) so the figurine matches the dialogue art; the rest from text.
 * Resumable via tasks.json (`retexture` id per model). Then run shrink.sh on the names it prints.
 *
 *   node game-160/dev/meshy/retexture.mjs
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

const PAINT = 'hand-painted storybook watercolour figurine, soft warm natural colours, clean painted details, ';
export const RETEXTURE = {
    elowen: { image: 'portrait-elowen.png', text: PAINT + 'dryad: warm light-brown bark-patterned skin, long hair of bright green oak leaves with white blossoms, mossy green ivy dress, soft green eyes' },
    sylas: { image: 'portrait-sylas.png', text: PAINT + 'wood elf ranger: long auburn hair, deep forest-green hooded cloak, brown leather jerkin and boots, honey-brown wooden longbow, fair skin' },
    nerissa: { image: 'portrait-nerissa.png', text: PAINT + 'selkie: wavy sea-blue hair, grey spotted sealskin cloak, sea-green dress, fair freckled skin' },
    grubnik: { image: 'portrait-grubnik.png', text: PAINT + 'goblin merchant: bright green skin, patchwork coat of red, orange, purple and green patches, brass goggles, brown backpack, glowing brass lantern' },
    apprentice: { image: 'portrait-apprentice.png', text: PAINT + 'young apprentice wizard: copper hair, moss-green hooded robe, brown floppy pointed hat with green leaves, brown leather satchel, wooden wand' },
    orrin: { image: 'portrait-orrin.png', text: PAINT + 'old wizard: deep blue robe with silver stars, tall blue pointed hat, long white beard, brass spectacles, gnarled brown wooden staff' },
    cauldron: { text: PAINT + 'black cast-iron cauldron with dark grey highlights, bubbling bright green potion inside, honey-brown wooden ladle' },
    alembic: { text: PAINT + 'clear pale blue glass flasks with amber liquid, polished copper tubes and fittings, dark oak wooden stand' },
    heron: { text: PAINT + 'grey heron: soft blue-grey feathers, white neck with a black stripe, yellow-orange beak, yellow legs' },
    rabbit: { text: PAINT + 'wild brown rabbit: warm brown and tan fur, white fluffy tail, pink inner ears, dark eyes' },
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
