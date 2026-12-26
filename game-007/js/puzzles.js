import { getItemName } from '../data/items.js';

const SANCTUM = 'inner_sanctum';
const CRYSTAL = 'crystal_of_light';
const SHARDS = ['moon_stone', 'fire_shard', 'crystal_shard'];
const ORDER = ['sun', 'moon', 'star', 'comet'];
const SYMBOLS = { sun: 'Sun', moon: 'Moon', star: 'Star', comet: 'Comet' };

const EPILOGUE = `The Crystal of Light is whole again.

Light runs down the stone channels, through the crypt and out across the garden. The cracked bell rings once. Below, Atem-Ra laughs. "All this time I thought I was guarding a weapon. I'd forgotten it was a lantern."

At the entrance the glow falls on little niches, each worn by generations of travelers setting down their packs. You remember now: you came up the old road at dusk, looking for shelter. The temple was never meant to keep people out. It was meant to guide them home.

You leave the crystal on its pedestal. From the road it will look like a lamp in a window.

THE END — You can still explore, SAVE, or read this again with EPILOGUE.`;

export class TemplePuzzle {
    constructor(world) {
        this.world = world;
        this.restore();
    }

    get restored() {
        return this.presses === ORDER.length;
    }

    restore(state) {
        this.shards = Array.isArray(state?.shards) ? SHARDS.filter(id => state.shards.includes(id)) : [];
        this.presses = this.shards.length === SHARDS.length && Number.isInteger(state?.presses)
            ? Math.min(ORDER.length, Math.max(0, state.presses))
            : 0;
        this.hints = new Map(Object.entries(state?.hints ?? {}).filter(
            ([, level]) => Number.isInteger(level) && level > 0
        ));
    }

    serialize() {
        return { shards: [...this.shards], presses: this.presses, hints: Object.fromEntries(this.hints) };
    }

    atPedestal() {
        return this.world.currentRoomId === SANCTUM;
    }

    isPedestal(term) {
        return ['pedestal', 'stone pedestal', 'crystal pedestal', 'crystal of light', 'crystal', CRYSTAL].includes(term);
    }

    accepts(itemId) {
        return itemId === CRYSTAL || SHARDS.includes(itemId);
    }

    pedestal() {
        if (this.restored) return 'The restored Crystal of Light shines steadily in its pedestal. Type EPILOGUE to read the ending again.';

        const core = this.world.isItemInRoom(CRYSTAL)
            ? 'The main crystal rests at the center.'
            : 'The central cradle is empty. It belongs to the Crystal of Light.';
        const sockets = `${this.shards.length}/3 shard sockets filled.`;
        const progress = this.presses
            ? ` Lit: ${ORDER.slice(0, this.presses).map(symbol => SYMBOLS[symbol]).join(', ')} (${this.presses}/4).`
            : '';
        return `The pedestal has a central cradle, three shard sockets, and four movable symbols: Sun, Moon, Star, and Comet. ${core} ${sockets}${progress}

USE a shard ON PEDESTAL to fit it. When the crystal is assembled, PRESS a symbol. An inscription reads: "Let the heavens speak in their proper order."`;
    }

    fit(itemId, inventory) {
        if (!this.atPedestal()) return 'The Crystal of Light belongs on the pedestal in the Inner Sanctum.';
        if (itemId === CRYSTAL) {
            inventory.removeItem(itemId);
            this.world.addItemToRoom(itemId);
            return 'You settle the Crystal of Light back in its cradle.';
        }
        if (!this.world.isItemInRoom(CRYSTAL)) return 'Return the Crystal of Light to its cradle before fitting the shards.';

        inventory.removeItem(itemId);
        this.shards.push(itemId);
        const name = getItemName(itemId);
        if (this.shards.length === SHARDS.length) {
            return `The ${name} fits the last socket. All three shards glow, and the four symbols rise within reach. PRESS a symbol to begin the celestial sequence.`;
        }
        return `The ${name} clicks into its socket. ${this.shards.length}/3 shards fitted.`;
    }

    press(symbol) {
        if (!ORDER.includes(symbol)) return 'Usage: PRESS SUN, PRESS MOON, PRESS STAR, or PRESS COMET.';
        if (!this.atPedestal()) return 'There are no movable celestial symbols here. Look for the pedestal in the Inner Sanctum.';
        if (this.restored) return 'The Crystal of Light is already whole. Type EPILOGUE to read the ending.';
        if (!this.world.isItemInRoom(CRYSTAL) || this.shards.length < SHARDS.length) {
            return 'The symbol will not move. The pedestal needs the main crystal and all three shards.';
        }

        if (symbol !== ORDER[this.presses]) {
            this.presses = 0;
            return 'The symbols go dark. The sequence resets, but the shards stay in place. Try again, or ask for a HINT.';
        }

        this.presses++;
        if (this.restored) return EPILOGUE;
        return `${SYMBOLS[symbol]} lights up (${this.presses}/4). The pedestal waits for the next symbol.`;
    }

    epilogue() {
        return this.restored ? EPILOGUE : 'Restore the Crystal of Light to unlock the epilogue.';
    }

    hint() {
        const [topic, levels] = this.hintTopic();
        const level = Math.min(this.hints.get(topic) ?? 0, levels.length - 1);
        this.hints.set(topic, level + 1);
        const more = level < levels.length - 1 ? ' (HINT again for more detail.)' : '';
        return `Hint ${level + 1}/${levels.length}: ${levels[level]}${more}`;
    }

    hintTopic() {
        const room = id => this.world.getRoom(id);
        const inventory = this.world.inventory;
        const holds = id => inventory.hasItem(id);
        const location = id => [...this.world.rooms.values()].find(r => r.items.includes(id));

        if (this.restored) return ['ending', ['You restored the Crystal of Light. EPILOGUE retells the ending.']];
        if (!room(SANCTUM).visited) {
            const locked = room('temple_entrance').locked;
            return ['entrance', [
                'Look for a way into the heart of the temple. Check exits with LOOK.',
                locked && !holds('iron_key')
                    ? 'Something in the dark alcove off the storeroom will open the northern door. Carry and equip a light.'
                    : 'The northern door at the Temple Entrance leads to the Inner Sanctum.',
                locked
                    ? `Take and equip the Old Torch if needed. Find the Iron Key in ${location('iron_key')?.name ?? 'the Dark Alcove'}, then USE IRON KEY at the Temple Entrance and go NORTH.`
                    : 'Go NORTH from the Temple Entrance to the Inner Sanctum.'
            ]];
        }

        const origins = {
            moon_stone: ['crypt', 'One shard was hidden in the depths.', 'The trapdoor in the Inner Sanctum leads to a dark crypt. Equip a light before descending.'],
            fire_shard: ['ritual_chamber', 'One shard was hidden where sacred fire burns.', 'The room east of the Inner Sanctum contains the altar.'],
            crystal_shard: ['upper_balcony', 'One shard was hidden above the place where the priests studied.', 'Look for a high window in the library. A climbing tool will get you through it.']
        };
        const missing = SHARDS.find(id => !this.shards.includes(id) && !holds(id));
        if (missing) {
            const [origin, broad, near] = origins[missing];
            const found = location(missing) ?? room(origin);
            if (found.id !== origin) {
                return [missing, [
                    'Not every missing shard is still where Atem-Ra hid it. Check where you have set things down.',
                    'Look for the shard among the items listed when you revisit a room.',
                    `You left the ${getItemName(missing)} in ${found.name}.`
                ]];
            }
            let direct = `In ${found.name}, type TAKE ${getItemName(missing).toUpperCase()}.`;
            if (missing === 'crystal_shard' && room('library').locked) {
                const steps = [];
                if (!holds('rope_and_hook')) {
                    if (!holds('rope')) steps.push(`Find the Coil of Rope in ${location('rope')?.name ?? 'the Underground Stream'}.`);
                    if (!holds('grappling_hook')) steps.push(`Find the Grappling Hook in ${location('grappling_hook')?.name ?? 'the Armory'}.`);
                    steps.push('COMBINE ROPE WITH GRAPPLING HOOK.');
                }
                if (!room('library').visited) steps.push('Reach the library via the Hidden Passage north of the Collapsed Tunnel, or USE BRONZE KEY in the Inner Sanctum and go WEST.');
                steps.push('USE ROPE WITH GRAPPLING HOOK in the Library, go NORTH, and TAKE CRYSTAL SHARD.');
                direct = steps.join(' ');
            }
            return [missing, [broad, near, direct.trim()]];
        }

        const crystalRoom = location(CRYSTAL);
        if (crystalRoom?.id !== SANCTUM) {
            return ['crystal', [
                'The pedestal cannot work without the main body of the crystal.',
                'The large Crystal of Light belongs in the center of the pedestal.',
                `${holds(CRYSTAL) ? '' : `Retrieve the Crystal of Light from ${crystalRoom?.name ?? 'where you left it'}. `}In the Inner Sanctum, USE CRYSTAL OF LIGHT ON PEDESTAL.`
            ]];
        }
        if (this.shards.length < SHARDS.length) {
            return ['assembly', [
                'Now that the fragments are accounted for, return to the place where they were once whole.',
                'Examine the pedestal in the Inner Sanctum. The sockets around its rim are for the shards.',
                'In the Inner Sanctum, USE each shard ON PEDESTAL. You can fit them in any order.'
            ]];
        }
        return ['sequence', [
            'The priests copied their celestial order into more than one work of art.',
            'Examine the ritual altar or the inlaid symbols in the crypt. The order matters when you press the symbols.',
            'At the pedestal, PRESS the symbols in this order: Sun, Moon, Star, Comet. Skip any that are already lit in that sequence.'
        ]];
    }
}
