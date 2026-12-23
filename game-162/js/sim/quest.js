// The current quest: what the story asks of the party next, and where to go, worked out from the game alone (pure).
//
//   quest(G) → { id, title, text, steps: [{ text, done }] }, or null before the first hero exists.
//
// It is never stored: act() notes the id in G.quest and emits 'newquest' when it changes, so the screen can announce it.

import { SAGES, FLOORS, NODES } from './data/regions.js';
import { count, hasFlag } from './core.js';

const BOSS = FLOORS + 1;
const DUN_NODE = Object.fromEntries(Object.entries(NODES).filter(([, n]) => n.dungeon).map(([k, n]) => [n.dungeon, k]));
const where = (d) => NODES[DUN_NODE[d]];
/** The deepest checkpoint crystal touched in a dungeon (1 if none). */
export const deepest = (G, d) => Math.max(1, ...(G.checkpoints?.[d] || [1]));
const progress = (G, d) => (deepest(G, d) > 1 ? ` · you can start from floor ${deepest(G, d)}` : '');

/** Travel there, then go down to the guardian on the last floor. */
function dive(G, d, travel, goal) {
    const N = where(d);
    return [
        { text: `${travel} (${N.name}, around level ${N.lv})`, done: (G.runs?.[d] || 0) > 0 },
        { text: `${goal} on floor ${BOSS}${progress(G, d)}`, done: hasFlag(G, `clear_${d}`) },
    ];
}
/** One step for a sage you can free in any order. */
function sageStep(G, d, how) {
    const S = SAGES[d], N = where(d);
    return { text: `Free ${S.name}, ${S.title}, in ${N.name} (level ${N.lv}): ${how}${G.sages[d] ? '' : progress(G, d)}`, done: !!G.sages[d] };
}

/** Where a new player should go next in Hearthmere: the Guild, then the World Gate, then nowhere (they know the way). */
export function guide(G) {
    if (!G.heroes?.length || G.sages?.forest) return null;
    if (G.recruits < 3 && G.heroes.length < 4) return { door: 'G', label: 'Guild' };
    return G.runs?.forest ? null : { door: 'E', label: 'World Gate' };
}

export function quest(G) {
    if (!G.heroes?.length) return null;
    const s = G.sages || {};
    if (!s.forest) {
        const hired = Math.min(3, G.heroes.length - 1);
        return {
            id: 'forest', title: 'The Green Sage',
            text: 'The Hush has reached the Thornwood, and Sylvara, Sage of the Green, is sealed in her sanctum at the bottom of it. Free her, and she will teach you what she knows.',
            steps: [
                { text: `Hire companions at the Guild hall: the first three join for free (${hired}/3)`, done: hired >= 3 },
                ...dive(G, 'forest', 'Leave by the World Gate at the south of the village and take the road north-east', 'Find the stairs, floor by floor, to the guardian'),
                { text: 'Free Sylvara', done: false },
            ],
        };
    }
    if (!(s.tide && s.ember)) {
        return {
            id: 'east', title: 'Two Sages in the East',
            text: 'With Sylvara free, the roads east are open. Maelis is sealed beneath the waves by Saltreach, and Ignar in the burning mountain past Emberfall. Free them in either order.',
            steps: [
                sageStep(G, 'tide', 'south-east along the coast road to Saltreach'),
                sageStep(G, 'ember', 'north-east through Greywater Crossing to Emberfall'),
            ],
        };
    }
    if (!hasFlag(G, 'skylark')) {
        const has = (id, n) => ({ n: Math.min(n, count(G, id)), need: n });
        const core = has('forge_core', 1), shard = has('choir_bell_shard', 1), silk = has('spider_silk', 4);
        return {
            id: 'skylark', title: 'The Sky-Skiff',
            text: 'Gale Spire floats where no road can reach. Jory the tinker has drawn up plans for a skiff that rides the wind, if you can bring her the parts.',
            steps: [
                { text: `A Forge Core, from Cinderheart Forge's guardian (${core.n}/1)`, done: core.n >= 1 },
                { text: `A Choir Bell Shard, from the Sunken Choir's guardian (${shard.n}/1)`, done: shard.n >= 1 },
                { text: `Spider Silk, dropped (or stolen) by the Rootweaver Spiders of the Thornwood (${silk.n}/4)`, done: silk.n >= 4 },
                { text: 'Build the Skylark at Jory\'s Workshop in Hearthmere', done: false },
            ],
        };
    }
    if (!s.sky) {
        return {
            id: 'sky', title: 'The High Wind',
            text: 'The Skylark is ready. Sail her from Skyharbor up to Gale Spire, where Aeris, Sage of the High Wind, is caged with the wind itself.',
            steps: [...dive(G, 'sky', 'Travel to Skyharbor and sail up to Gale Spire', 'Climb to the guardian'), { text: 'Free Aeris', done: false }],
        };
    }
    if (!(s.academy && s.desert)) {
        return {
            id: 'west', title: 'The Word and the Sand',
            text: 'Quillhaven\'s books are emptying themselves, and in Sunscar the sand runs upward. Two sages are left to free.',
            steps: [
                sageStep(G, 'academy', 'by Quillhaven, south-east of Emberfall'),
                sageStep(G, 'desert', 'by Sunscar, along the south coast from Saltreach'),
            ],
        };
    }
    if (!hasFlag(G, 'ending')) {
        return {
            id: 'hush', title: 'Hushspire',
            text: 'All six sages are singing again, and the road to Hushspire has opened at Greywater Crossing. Vesper, the silent seventh sage, waits at the top.',
            steps: [...dive(G, 'hush', 'Take the road from Greywater Crossing to Hushspire', 'Climb to Vesper'), { text: 'Make Vesper listen', done: false }],
        };
    }
    if (!hasFlag(G, 'starwell_clear')) {
        return {
            id: 'starwell', title: 'The Starwell',
            text: 'When the bell rang out, something old opened its eyes beneath the Starwell crater. The road from Emberfall is open.',
            steps: [...dive(G, 'starwell', 'Take the road from Emberfall to the Starwell', 'Go down to what waits below'), { text: 'Put the Starwell to rest', done: false }],
        };
    }
    const best = Math.max(0, ...Object.values(G.records?.endless || {}));
    return {
        id: 'free', title: 'A Song Without End',
        text: 'Elyndra is whole. The Echo Depths beneath every sanctum go on for ever, and the towns have plenty to cook, fish, farm, forge and trade.',
        steps: [{ text: `Dive the Echo Depths from a sage's sanctum${best ? ` (deepest so far: floor ${best})` : ''}`, done: false }],
    };
}
