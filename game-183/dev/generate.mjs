// Node only. Run from the repo root with node --env-file=.env game-183/dev/generate.mjs <names...>
import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { FAMILIES } from '../js/sim/data.js';

if (!process.env.ELEVENLABS_API_KEY) throw Error('Missing ElevenLabs credentials');
const client = new ElevenLabsClient();
process.chdir(import.meta.dirname);
mkdirSync('raw', { recursive: true });
const style = 'Hand-painted storybook game art, playful spooky Halloween, tactile gouache texture, chunky dark plum ink contours, golden rim light, saturated candy colors, charming whimsical shapes. No writing, borders, UI or watermarks. ';
const scenes = {
    lab: 'Cozy mad science lab with crooked plum stone walls, arched window on a huge moon with bats, glowing eyeball jars, coiled copper pipes, bubbling emerald flasks and fairy lights on shelves at the edges. Open purple checkerboard floor. No tables.',
    patch: 'Pumpkin patch, crooked wooden fence, distant winding hills, jack-o-lanterns at the edges, orange to violet sunset, soft dirt path.',
    woods: 'Blue moonbeams streaming through tall twisted trees, magical fireflies, mushrooms and moss, night forest clearing.',
    yard: 'Misty moonlit cemetery, quirky leaning gravestones on either side, little distant chapel, iron fence and pale moon.',
    pier: 'A broad damp wooden pier at night, teal sea, distant lighthouse, rope and barrels at the edges, stars.',
    crypt: 'Crumbling underground crypt hall, carved stone pillars with golden torches and ornate sarcophagi at the sides, warm amber light.',
    castle: 'Vampire castle courtyard with pink-lit gothic towers, bats and a giant magenta moon, open cobblestone floor.',
};
const faces = {
    ivy: JSON.parse(readFileSync('../avatar/avatar.json')).portrait.subject,
    doc: 'Goofy elderly scientist with wild white hair, brass goggles on forehead, big curly white mustache, white lab coat and crooked pink bow tie',
};
const music = {
    waltz: [60, 'Cozy spooky Halloween laboratory waltz in A minor, 3/4 at 100 bpm. Celesta music box melody, pizzicato strings, gentle pump organ, little theremin answers. Playful, warm and curious.'],
    battle: [60, 'Bouncy goofy monster march in A minor, 4/4 at 132 bpm. Tuba and bassoon bassline, bright xylophone and kazoo melody, snappy snare, comedic and energetic.'],
    victory: [6, 'Triumphant silly cartoon victory fanfare, bright brass and glockenspiel, ending on a big ringing major chord.'],
};

async function flow(path, body) {
    const r = await fetch('https://api.elevenlabs.io/v1/flows/image' + path, {
        headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
        ...(body && { method: 'POST', body: JSON.stringify(body) }),
    });
    if (!r.ok) throw Error('Image API: ' + r.status + ' ' + (await r.json()).detail?.message);
    return r.json();
}

async function generate(name) {
    if (Object.hasOwn(music, name)) {
        const file = 'raw/' + name + '.mp3';
        if (existsSync(file)) return;
        const [seconds, theme] = music[name];
        const audio = await client.music.compose({
            modelId: 'music_v2_5', musicLengthMs: seconds * 1000, forceInstrumental: true,
            prompt: theme + (seconds > 10 ? ' Loopable video game underscore. Steady tempo throughout, no intro, no fade.' : ''),
        }, { timeoutInSeconds: 240, maxRetries: 0 });
        writeFileSync(file, Buffer.from(await new Response(audio).arrayBuffer()));
        return;
    }
    let prompt, aspect_ratio;
    if (Object.hasOwn(scenes, name)) {
        aspect_ratio = '16:9';
        prompt = scenes[name] + ' Wide side-view stage backdrop. Empty of characters. Keep bottom 45% quiet and clear for gameplay, low contrast floor. Rich detail above and at sides.';
    } else if (Object.hasOwn(faces, name)) {
        aspect_ratio = '1:1';
        prompt = faces[name] + '. Four equal square head-and-shoulders portraits of the SAME character, centered in a precise 2x2 grid, no gutters. Solid deep violet background. Top left happy grin, top right thoughtful, bottom left shocked, bottom right sad.';
    } else if (Object.hasOwn(FAMILIES, name)) {
        aspect_ratio = '3:2';
        const key = ['bat','squid'].includes(name) ? 'green #00ff00' : 'magenta #ff00ff';
        prompt = 'Sprite sheet for ' + FAMILIES[name].art + '. Exactly six isolated chunky cartoon parts in a precise 3 column 2 row grid on pure flat ' + key + ', wide blank margins around each, no shadows or grid lines. Top row left to right: expressive googly-eyed HEAD only facing slightly right; chubby round TORSO only, no face or limbs; single ARM hanging down, shoulder at top and fist at bottom right. Bottom row: single LEG pointing foot right; one WING spreading up right from bottom left; curling TAIL with thick root at right and tip at left. No complete characters.';
    } else throw Error('Unknown asset ' + name);
    const base = 'raw/' + name;
    if (existsSync(base + '.png')) return;
    const ticket = base + '.id';
    if (!existsSync(ticket)) {
        const job = await flow('', { prompt: style + prompt, model_id: 'gemini-3.1-flash-image', aspect_ratio, resolution: '1K' });
        writeFileSync(ticket, job.id);
    }
    const id = readFileSync(ticket, 'utf8');
    for (let i = 0; i < 120; i++) {
        const job = await flow('/' + id);
        if (job.status === 'failed') throw Error('Image generation failed: ' + id);
        if (job.status === 'completed') {
            const r = await fetch(job.content_url);
            if (!r.ok) throw Error('Download: ' + r.status);
            writeFileSync(base + '.png', Buffer.from(await r.arrayBuffer()));
            return;
        }
        await wait(4000);
    }
    throw Error('Still pending: ' + id);
}

for (const name of process.argv.slice(2)) {
    try { await generate(name); console.log(name, 'ready'); }
    catch (e) { console.error(name, e.statusCode || e.message, e.body?.detail?.message || e.cause?.code || ''); process.exitCode = 1; }
}
