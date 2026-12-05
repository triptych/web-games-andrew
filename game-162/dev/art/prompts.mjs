// SAGEBOUND — every art prompt, built from the game's own data tables (js/sim/data/*.js).
// `node game-162/dev/art/prompts.mjs` prints them as JSON: { name: { prompt, aspect, res } }.
import { MONSTERS, SHEETS } from '../../js/sim/data/monsters.js';

export const STYLE = '16-bit SNES-era fantasy JRPG pixel art, crisp hard-edged pixels, a limited vibrant palette, clean dark outlines and dithered shading, in the style of a classic Super Nintendo role-playing game.';
export const CLEAN = 'No text, letters, numbers, logos, watermarks, borders, frames, grid lines or user-interface elements anywhere.';
const SHEET = (subjects, bg = 'magenta (#ff00ff)') => `${STYLE} A sprite sheet of nine separate battle sprites arranged in an even 3 by 3 grid on one plain flat solid ${bg} background with no grid lines. Each figure is centred in its own cell with wide empty ${bg.split(' ')[0]} space around it, full body, shown from the side and turned to face the RIGHT, as enemies in a turn-based battle. Ordinary creatures, no shadows on the ground. In reading order: ${subjects.map((s, i) => `${i + 1}. ${s}`).join('; ')}. ${CLEAN}`;

export function prompts() {
    const out = {};
    for (const sh of SHEETS) {
        const list = Object.values(MONSTERS).filter((m) => m.sheet === sh).sort((a, b) => a.cell - b.cell);
        out['mon-' + sh] = { prompt: SHEET(list.map((m) => m.art + (m.boss ? ' (a huge boss, filling its cell)' : ''))), aspect: '1:1', res: '2K' };
    }
    return out;
}
if (import.meta.url === `file://${process.argv[1]}`) console.log(JSON.stringify(prompts(), null, 1));

// ------------------------------------------------------------------ everything that isn't a monster sheet
const HERO = (who) => `${who}, turned to face the LEFT`;
export const HERO_SHEETS = {
    'heroes-a': ['fighter m', 'fighter f', 'knight m', 'knight f', 'thief m', 'thief f', 'ranger m', 'ranger f', 'monk m'],
    'heroes-b': ['monk f', 'mage m', 'mage f', 'cleric m', 'cleric f', 'druid m', 'druid f', 'spellblade m', 'spellblade f'],
    'heroes-c': ['paladin m', 'paladin f', 'shadow m', 'shadow f', 'warden m', 'warden f', 'sagecaller m', 'sagecaller f', 'merchant'],
};
export const HERO_ART = {
    fighter: 'a sell-sword fighter in a red tunic and steel pauldrons with a broadsword',
    knight: 'a knight in blue-steel plate armour with a kite shield and a lance',
    thief: 'a nimble thief in a green hood and leather vest with twin daggers',
    ranger: 'a ranger in an olive cloak and leather bracers holding a longbow',
    monk: 'a monk in orange martial-arts robes and wrapped fists, in a fighting stance',
    mage: 'a mage in a pointed violet hat and starry robe holding a crystal staff',
    cleric: 'a cleric in white and gold vestments holding a mace and a holy symbol',
    druid: 'a druid in a leaf-green mantle with antler ornaments and a gnarled wooden staff',
    spellblade: 'a spellblade in a crimson coat and half-armour holding a sword wreathed in blue runes',
    paladin: 'a paladin in shining golden plate with a white tabard and a holy sword',
    shadow: 'a shadow assassin in black and violet wraps with a mask and curved blades',
    warden: 'a warden in bark-like armour with a stag-antler helm and a thorned bow',
    sagecaller: 'a sagecaller in flowing white robes embroidered with six coloured runes and a staff of light',
};
export function heroSubject(code) {
    if (code === 'merchant') return 'a cheerful travelling merchant with a huge backpack of wares';
    const [cls, sex] = code.split(' ');
    return `${HERO_ART[cls].replace(/^an? /, sex === 'f' ? 'a young woman, ' : 'a young man, ')}`;
}
export const OTHER = {
    'heroes-a': null, 'heroes-b': null, 'heroes-c': null,
    portraits: { aspect: '16:9', res: '2K', prompt: `${STYLE} Nine separate head-and-shoulders character portraits arranged in an even 3 by 3 grid, each on its own plain softly coloured backdrop, facing the viewer, expressive faces. In reading order: 1. Sylvara the forest sage, a serene elf woman with green skin-tinged freckles, hair of leaves and blossoms and a crown of antlers; 2. Maelis the tidal sage, an elderly mermaid woman with sea-green hair, pearl jewellery and gentle eyes; 3. Ignar the ember sage, a burly dwarf smith with a braided beard glowing like embers and soot on his cheeks; 4. Aeris the sky sage, a youthful androgynous sage with white feathered wings and wind-tossed silver hair; 5. Quillon the scholar sage, an old owlish man with round spectacles, a long white beard and ink-stained fingers; 6. Sahra the desert sage, a dignified woman with dark skin, gold jewellery, a blue headscarf and an hourglass pendant; 7. Vesper the seventh sage, a handsome sorrowful man with silver hair, violet eyes and a grey high collar; 8. Elder Maribel, a kind old village woman with a grey bun, a shawl and a lantern; 9. Jory the tinker, a cheerful young inventor with goggles on her head and a wrench. ${CLEAN}` },
    'shops-a': { aspect: '16:9', res: '2K', prompt: `${STYLE} Six separate interior scenes of village shops arranged in an even 3 by 2 grid, each a cosy room seen from the front with its shopkeeper standing behind a counter facing the viewer. In reading order: 1. an inn common room with a fireplace and a smiling innkeeper woman in an apron; 2. an adventurers guild hall with a notice board, banners and a grizzled one-eyed guildmaster; 3. a blacksmith forge with an anvil, glowing coals and racks of swords and a muscular woman smith; 4. an arcanum magic shop with floating books, glowing runes and crystals and a young bespectacled wizard; 5. an apothecary with shelves of coloured potion bottles, dried herbs and an old witchy herbalist; 6. a trading post with crates, sacks, scales and a plump merchant counting coins. ${CLEAN}` },
    'shops-b': { aspect: '16:9', res: '2K', prompt: `${STYLE} Six separate scenes arranged in an even 3 by 2 grid, each seen from the front with its keeper facing the viewer. In reading order: 1. a tavern kitchen with copper pots, a hearth and a round cheerful halfling cook; 2. a tinker workshop with gears, tools and workbenches and a young inventor woman in goggles; 3. a wooden fishing dock on a pond at sunset with nets and an old fisherman in a straw hat; 4. a farm with tilled vegetable plots, a barn and a farmer woman holding a watering can; 5. a busy harbour market stall by the sea with fish and pearls and a sailor merchant; 6. a desert bazaar stall under striped awnings with spices and lamps and a veiled merchant. ${CLEAN}` },
    backgrounds: { aspect: '16:9', res: '2K', prompt: `${STYLE} Nine separate wide battle backgrounds arranged in an even 3 by 3 grid, empty landscapes with no characters or creatures, each with a flat open ground in its lower third for a battle. In reading order: 1. sunny green meadow road with distant hills; 2. deep enchanted forest with mossy roots and shafts of light; 3. a sunken underwater temple with coral, columns and light rays; 4. a volcanic forge cavern with lava rivers and giant anvils; 5. floating sky islands among clouds with ruined pillars; 6. a vast library hall with towering bookshelves and floating books; 7. a desert tomb of golden sand and glass pyramids under a blazing sky; 8. a grey colourless void tower interior with broken stairs and torn banners; 9. a starry cosmic crater with constellations and glowing crystals. ${CLEAN}` },
    worldmap: { aspect: '16:9', res: '2K', prompt: `${STYLE} A fantasy continent overworld map seen straight from above, like a classic 16-bit RPG world map, framed by ocean. South-west: green meadows with a small village. North-west: a dense dark green forest. South coast: a port town with a harbour, and in the bay offshore the ruins of a temple half under the waves. North-east: dark volcanic mountains with a mining town and a smoking volcano. Upper centre: mountains with a cliff-top harbour and floating sky islands above them. East: a great blue lake with a scholar city and a very tall library tower. South-east: a golden desert with a palm oasis bazaar and glass pyramids. Exact centre: a dead grey wasteland with a thin black-grey spire. Far north-east corner: a crater full of stars. Winding dirt roads link every place. ${CLEAN}` },
    outposts: { aspect: '16:9', res: '2K', prompt: `${STYLE} Six separate town scenes arranged in an even 3 by 2 grid, each a lively street view with no people in the foreground. In reading order: 1. a seaside port town with a lighthouse, gulls and ships; 2. a mining town of stone and iron at the foot of a volcano, lit by forges; 3. a cliff-top harbour where small airships dock among the clouds; 4. a scholar city of white towers and bridges on a lake; 5. a desert oasis bazaar of palms, tents and lanterns; 6. a cosy village square with a fountain, flower boxes and a cracked bell tower. ${CLEAN}` },
    'icons-a': { aspect: '1:1', res: '1K', prompt: `${STYLE} Sixteen separate item icons arranged in an even 4 by 4 grid on one plain flat solid magenta (#ff00ff) background, each centred in its cell with empty magenta space around it, ordinary objects with no faces. In reading order: a steel sword; a battle axe; a spear; a dagger; a wooden longbow; a wizard staff with a crystal; a short magic wand; a flanged mace; a pair of spiked knuckle gauntlets; a steel breastplate; a leather jerkin; a folded wizard robe; a gold ring with a gem; a red potion bottle; a blue potion bottle; a glowing golden elixir flask. ${CLEAN}` },
    'icons-b': { aspect: '1:1', res: '1K', prompt: `${STYLE} Sixteen separate item icons arranged in an even 4 by 4 grid on one plain flat solid magenta (#ff00ff) background, each centred in its cell with empty magenta space around it, ordinary objects with no faces. In reading order: a red phoenix feather; a round black bomb with a lit fuse; a small camping tent; a white feather wing charm; a burning torch; an old iron key; a cut blue gemstone; a glowing magic rune stone; a small seed pouch; a woven basket of vegetables; a silver fish; a raw meat steak on the bone; a steaming bowl of stew; a leather pouch of crafting materials; a wooden trade crate; a pile of gold coins. ${CLEAN}` },
    ending: { aspect: '16:9', res: '2K', prompt: `${STYLE} A joyful celebration in a village square at golden sunset: a party of adventurers raising their weapons beside a restored bronze bell ringing in its tower, six sages around them (an elf woman with antlers, an old mermaid in a fountain, a dwarf smith, a winged youth, an old scholar with spectacles, a desert woman with an hourglass), villagers cheering, colour flowing back into the world as ribbons of light, fireworks. ${CLEAN}` },
};
