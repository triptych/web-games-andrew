export const MONSTERS = {
  ignis: {
    id: 'ignis', name: 'Ignis Cub', element: 'fire',
    baseHp: 130, baseAtk: 16,
    skill: { name: 'Flame Burst', manaType: 'fire', cost: 10, desc: 'Heavy Fire nuke + burn' },
    color: '#ff5a36'
  },
  tidecaller: {
    id: 'tidecaller', name: 'Tidecaller Sprite', element: 'water',
    baseHp: 145, baseAtk: 14,
    skill: { name: 'Healing Tide', manaType: 'water', cost: 10, desc: 'Heal 35% HP & Water bolt' },
    color: '#38bdf8'
  },
  briarstag: {
    id: 'briarstag', name: 'Briarstag', element: 'nature',
    baseHp: 160, baseAtk: 15,
    skill: { name: 'Thorn Snare', manaType: 'nature', cost: 10, desc: 'Nature blast & stall enemy' },
    color: '#34d399'
  },
  voltling: {
    id: 'voltling', name: 'Voltling', element: 'lightning',
    baseHp: 120, baseAtk: 19,
    skill: { name: 'Chain Zap', manaType: 'arcane', cost: 10, desc: 'High-crit Lightning strike' },
    color: '#facc15'
  },
  umbra: {
    id: 'umbra', name: 'Umbra Moth', element: 'shadow',
    baseHp: 128, baseAtk: 18,
    skill: { name: 'Shadow Drain', manaType: 'arcane', cost: 10, desc: 'Deal Shadow DMG & heal' },
    color: '#a855f7'
  },
  solareon: {
    id: 'solareon', name: 'Solareon', element: 'light',
    baseHp: 140, baseAtk: 20,
    skill: { name: 'Solar Nova', manaType: 'fire', cost: 10, desc: 'Radiant burst + Essence' },
    color: '#fef08a'
  }
};

export const MONSTER_KEYS = Object.keys(MONSTERS);

export const GEM_TYPES = ['fire', 'water', 'nature', 'arcane', 'gold', 'skull'];
export const GEM_COLORS = {
  fire: '#ff5a36', water: '#38bdf8', nature: '#34d399',
  arcane: '#a855f7', gold: '#eab308', skull: '#f1f5f9'
};
