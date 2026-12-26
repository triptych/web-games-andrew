// The five phases (wuxing). Each FEEDS the next (Wood, Fire, Earth, Metal, Water, Wood) and OVERCOMES the one after it.
// "ink" is outside the wheel: it holds the Flow without moving it, and is strong and weak against nothing.
export const WHEEL = ['wood', 'fire', 'earth', 'metal', 'water'];
export const EL = {
    wood: { name: 'Wood', glyph: '木', color: '#3f7d5c', ink: '#24523b' },
    fire: { name: 'Fire', glyph: '火', color: '#c8402a', ink: '#8e2415' },
    earth: { name: 'Earth', glyph: '土', color: '#b17a24', ink: '#7a5010' },
    metal: { name: 'Metal', glyph: '金', color: '#6f6a5e', ink: '#3f3b33' },
    water: { name: 'Water', glyph: '水', color: '#33548c', ink: '#1f3560' },
    ink: { name: 'Ink', glyph: '墨', color: '#2a2622', ink: '#111' },
};
export const feeds = (e) => WHEEL[(WHEEL.indexOf(e) + 1) % 5];            // the element e feeds
export const fedBy = (e) => WHEEL[(WHEEL.indexOf(e) + 4) % 5];            // the element that feeds e
export const overcomes = (e) => WHEEL[(WHEEL.indexOf(e) + 2) % 5];        // the element e overcomes
export const overcomeBy = (e) => WHEEL[(WHEEL.indexOf(e) + 3) % 5];       // what beats e

// Finish a Flow of five and you write one of these, named by the stroke that finished it.
export const CHARACTERS = {
    wood: { glyph: '生', name: 'Life', desc: 'heals the whole party' },
    fire: { glyph: '炎', name: 'Blaze', desc: 'burns every foe' },
    earth: { glyph: '岳', name: 'Peak', desc: 'shields the whole party' },
    metal: { glyph: '断', name: 'Sever', desc: 'cuts two strings from every foe' },
    water: { glyph: '泉', name: 'Spring', desc: 'gives 4 Qi, cleanses the party and weakens foes' },
};
