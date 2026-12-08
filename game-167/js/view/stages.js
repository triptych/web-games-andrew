// The twelve stages, each painted after games in the collection. floor is where the fighters' feet
// stand, as a fraction of the image's height; sky fills behind the image while it loads.
export const STAGES = {
    neon: { name: 'Neon Overdrive Strip', floor: 0.86, sky: '#1a0830', from: 'Trackrunner, N2 Overdrive, Synthwave Breakout' },
    hangar: { name: 'Hangar Bay Zero', floor: 0.82, sky: '#0c1420', from: 'Space Shooter, Neon Vanguard, SHARDFRAME' },
    deepwood: { name: 'The Lantern Deepwood', floor: 0.90, sky: '#0a1a14', from: 'Lanterns of the Deepwood, Lanternwake, Glimmerglen' },
    crypt: { name: 'Crypt of the Forgotten', floor: 0.85, sky: '#100c18', from: 'Crypt Crawler, PixelCrypt, Dungeon Crawler FPS' },
    castle: { name: 'Ember Crown Keep', floor: 0.85, sky: '#1a0c0c', from: 'Chronicles of the Ember Crown, Doom & Doilies, The First Dragon Prince' },
    arcade: { name: 'Megapede Arcade', floor: 0.90, sky: '#120a20', from: 'NEON MEGAPEDE \'84, PINBREAK \'86, CUE VICE' },
    harbor: { name: 'Hard Hat Harbor', floor: 0.85, sky: '#0c1a26', from: 'Hard Hat Harbor, Kraken\'s Gambit, Homeward Hop' },
    candy: { name: 'Sugarplum Rooftops', floor: 0.87, sky: '#2a1020', from: 'Sugarplum Drop, JINGLE POP, Doom & Doilies: The Sugar' },
    village: { name: 'Glimmerglen Green', floor: 0.87, sky: '#10200c', from: 'Glimmerglen, Hearthwick, Tiny Town' },
    library: { name: 'The Index of Everything', floor: 0.88, sky: '#1a1208', from: 'Tomebound, Folio & Fable, LEXEUM' },
    roost: { name: 'Wyrmbond Roost', floor: 0.90, sky: '#0c1428', from: 'Wyrmbond, Emberbrood, Dragonroll' },
    void: { name: 'The Untitled Void', floor: 0.87, sky: '#06060c', from: 'game-000' },
};
export const STAGE_KEYS = Object.keys(STAGES);
