// Builds dev/audio/takes.json: every voiced line in js/sim/data/story.js with the ElevenLabs voice cast for its speaker.
// The lines were generated with eleven_v4 (one take each), downloaded to audio/raw/vo-<key>.mp3 and
// processed by process.py into audio/vo-<key>.mp3.
import fs from 'node:fs';
import { SCENES, GREETINGS } from '../../js/sim/data/story.js';

export const CAST = {
    narrator: ['JBFqnCBsd6RMkjVDRZzb', 'George'], maribel: ['kkPJzQOWz2Oz9cUaEaQd', 'Beatrice'],
    sylvara: ['ksryVoNAGZT8GxWCTiVm', 'Elariel'], maelis: ['4BAlflaQyhIcCfHiEI7x', 'Tess'], ignar: ['lpJ712UnnFDmLdkFINx5', 'Angus'],
    aeris: ['3bMMFnv44fDwVPsFtKwZ', 'Elowen'], quillon: ['LvmvHEBEmMJBJw9UuhwO', 'Eldrin'], sahra: ['shxiT2u2pmW8clQB3bvD', 'Emily E'],
    vesper: ['N2lVS1w4EtoT3dr4eOWO', 'Callum'], jory: ['b8JMPeNuVrqqWExQc8e9', 'Ayla'], hollis: ['Nagtyt9MktF8AWSgjotJ', 'Devry'],
    brannoc: ['SOYHLrjzK2X1ezoPC6cr', 'Harry'], ysolde: ['bjoUrk7s2fY9cu2u67KF', 'Annie'], fennel: ['1riC9LCgsmhq4ZULTvAz', 'Alan Ace'],
    cobb: ['5hwrYfkFdtVsiDRs66iv', 'Cedric M'], bertha: ['EMYWJ6jws25NB7xJgDxG', 'Dusty Garner'], odo: ['S9V0fuqWOqX0i8Kb8ctu', 'Alden'],
    pell: ['fOnuiViYKLWxCkDlrxWH', 'Nick'],
};
const takes = [];
for (const ls of Object.values(SCENES)) for (const l of ls) if (l.vo) takes.push({ vo: l.vo, who: l.who, text: l.text });
for (const g of Object.values(GREETINGS)) if (g.vo) takes.push({ vo: g.vo, who: g.who, text: g.text });
for (const t of takes) { if (!CAST[t.who]) throw new Error('no voice for ' + t.who); t.voice = CAST[t.who][0]; }
fs.writeFileSync(new URL('./takes.json', import.meta.url), JSON.stringify(takes, null, 1));
console.log(takes.length, 'takes');
