// Builds js/sim/fighters.js from dev/art/roster-src.json plus the style table below.
// Each line: number archetype element motif. The motif is the word the move names are built on.
//   node dev/build-fighters.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const here = new URL('.', import.meta.url).pathname;
const src = JSON.parse(readFileSync(here + 'art/roster-src.json', 'utf8'));

const STYLE = `
1 shoto fire Rocket|2 zoner light Prism|3 summoner earth Bargain|4 zoner tech Turret|5 zoner fire Ember
6 heavy fire Torch|7 shoto light Jade|8 zoner tech Blaster|9 summoner light Crown|10 heavy earth Gavel
11 zoner tech Grid|12 speedster arcane Jester|13 summoner nature Petal|14 speedster volt Neon|15 beast light Mochi
16 grappler earth Crate|17 zoner arcane Pixel|18 shoto wind Wanderer|19 zoner volt Bass|20 heavy earth Veteran
21 beast water Slime|22 heavy tech Drill|23 zoner volt Laser|24 speedster shadow Vanguard|25 rushdown light Valkyrie
26 summoner light Lantern|27 zoner arcane Lattice|28 zoner arcane Starlight|29 speedster wind Wayfarer|30 summoner tech Cog
31 zoner fire Firebrand|32 shoto light Lance|33 summoner nature Herb|34 grappler earth Coin|35 speedster volt Overdrive
36 summoner nature Island|37 shoto light Wake|38 beast fire Cinder|39 zoner volt Polarity|40 shoto tech Cadet
41 grappler earth Burrow|42 zoner tech Popgun|43 heavy nature Acorn|44 summoner arcane Story|45 speedster volt Pinball
46 zoner wind Arrow|47 zoner shadow Ace|48 summoner tech Jackpot|49 zoner fire Lastlight|50 beast arcane Tome
51 shoto light Sigil|52 summoner shadow Nightline|53 grappler earth Tankard|54 zoner ice Pale|55 zoner wind Rotor
56 zoner fire Keepfire|57 rushdown ice Flare|58 speedster nature Buzz|59 rushdown volt Circuit|60 heavy tech Brick
61 summoner arcane Trade|62 heavy nature Melon|63 shoto wind Wedge|64 grappler water Kraken|65 summoner nature Root
66 rushdown tech Scrap|67 heavy tech Express|68 rushdown light Triage|69 rushdown fire Dirt|70 zoner light Phosphor
71 grappler fire Anvil|72 heavy ice Snowball|73 heavy earth Rune|74 shoto light Cinderwing|75 speedster light Square
76 zoner arcane Ink|77 rushdown shadow Vice|78 speedster ice Candy|79 rushdown fire Vendetta|80 beast fire Hearth
81 summoner nature Salve|82 beast arcane Bubble|83 beast nature Wyrm|84 zoner tech 8-Bit|85 grappler wind Caravan
86 zoner arcane Rainbow|87 summoner arcane Saga|88 speedster earth Curio|89 heavy fire Inferno|90 speedster nature Protocol
91 zoner light Fortune|92 speedster nature Jungle|93 shoto ice Dawnshard|94 zoner tech Helix|95 summoner shadow Sketch
96 grappler water Claw|97 speedster shadow Gambit|98 rushdown wind Wyrmbond|99 summoner tech Sticker|100 speedster light Disco
101 heavy earth Axe|102 heavy earth Meteor|103 rushdown light Tiara|104 summoner nature Hemlock|105 rushdown volt Solder
106 zoner tech Intruder|107 beast earth Kaiju|108 heavy earth Oathstone|109 zoner volt Starblazer|110 summoner shadow Doom
111 zoner arcane Hierarch|112 rushdown shadow Pike|113 heavy tech Brass|114 rushdown tech Colony|115 grappler nature Hearthwick
116 zoner arcane Brainwave|117 zoner ice Perihelion|118 grappler fire Harvest|119 summoner earth Merchant|120 heavy tech Hexapod
121 summoner arcane Omen|122 speedster water Rain|123 zoner water Atlas|124 shoto shadow Wrack|125 summoner nature Seedfall
126 shoto fire Emberspire|127 shoto fire Dragonblood|128 rushdown light Gemheart|129 grappler earth Hearthstone|130 zoner volt Starbase
131 speedster wind Spiral|132 beast earth Bronze|133 shoto earth Guild|134 zoner volt Saucer|135 heavy earth Harbor
136 grappler earth Clay|137 rushdown light Shard|138 beast arcane Dreamfire|139 speedster shadow Nightfall|140 summoner shadow Margin
141 zoner wind Clockwork|142 zoner fire Kaboom|143 heavy earth Gingerbread|144 zoner light Seraph|145 summoner shadow Static
146 speedster ice Jingle|147 rushdown light Pastry|148 summoner light Glimmer|149 speedster wind Gale|150 summoner arcane Folio
151 zoner tech Solitaire|152 speedster water Hayate|153 zoner tech Nano|154 rushdown nature Trinket|155 zoner wind Quillfeather
156 speedster fire Hotslice|157 zoner water Ebbtide|158 summoner volt Baud|159 rushdown volt Token|160 beast wind Talon
161 zoner wind Cloud|162 grappler fire Kettle|163 zoner arcane Page|164 summoner arcane Bookmark|165 beast shadow Whisker
166 speedster nature Deepwood`;

const style = {};
for (const part of STYLE.split(/[|\n]/)) {
    const m = part.trim().match(/^(\d+) (\w+) (\w+) (.+)$/);
    if (m) style[+m[1]] = { arch: m[2], el: m[3], motif: m[4].trim() };
}

const out = [];
for (const c of src) {
    const s = style[c.n];
    if (!s) throw new Error('no style for ' + c.n);
    out.push({
        key: 'c' + String(c.n).padStart(3, '0'), n: c.n, name: c.name, game: c.game, title: c.title, role: c.role,
        color: c.color, bio: c.bio, hello: c.hello, ...s,
    });
}
out.push({
    key: 'untitled', n: 0, name: 'UNTITLED', game: 'game-000', title: '(no title yet)', role: 'A scrapped prototype',
    color: '#9aa0a8', bio: 'The first game anyone started here, abandoned before it had a name. Grey placeholder boxes and a cursor that never stopped blinking.',
    hello: ['Every one of you got a name.', 'I was first. Nobody finished me.'], arch: 'boss', el: 'glitch', motif: 'Null', boss: 1,
});
out.push({
    key: 'untitled2', n: 0, name: 'UNTITLED, Final Build', game: 'game-000', title: '(no title yet)', role: 'Everything, all at once',
    color: '#d0d4ff', bio: 'UNTITLED, stitched from pieces of every statue in the Garden. It finally has art. None of it is its own.',
    hello: ['Look. I have art now.', 'If I am everyone, nobody can leave me unfinished.'], arch: 'boss', el: 'glitch', motif: 'Worldbreak', boss: 2,
});

const counts = {};
for (const f of out) counts[f.arch] = (counts[f.arch] || 0) + 1;
const js = `// Generated by dev/build-fighters.mjs from dev/art/roster-src.json: the roster, one entry per game.
// arch picks the moveset family, el the element (colour and sound), motif the word move names are built on.
// Archetypes: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}.
export const FIGHTERS = ${JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{')};
export const BY_KEY = Object.fromEntries(FIGHTERS.map((f) => [f.key, f]));
export const PLAYABLE = FIGHTERS.filter((f) => !f.boss).map((f) => f.key);
`;
writeFileSync(here + '../js/sim/fighters.js', js);
console.log('wrote', out.length, 'fighters', counts);
