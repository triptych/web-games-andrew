// Perks: after every wave the player drafts one of three. `max` caps how often one can be taken.

export const PERKS = {
    dmg:      { name: 'Overclock', text: 'All towers hit 15% harder.', max: 6, icon: '⚡' },
    rate:     { name: 'Quick Draw', text: 'Your ship fires 20% faster.', max: 5, icon: '»' },
    greed:    { name: 'Bounty Hunter', text: '+25% gold from every kill.', max: 4, icon: '$' },
    bomb:     { name: 'Bomb Bay', text: '+1 smart bomb, now.', max: 9, icon: '✸' },
    shield:   { name: 'Aegis', text: 'A shield that absorbs one hit. It comes back every wave.', max: 3, icon: '◈' },
    life:     { name: 'Spare Ship', text: '+1 life.', max: 9, icon: '♥' },
    range:    { name: 'Scopes', text: 'Towers reach one cell further.', max: 3, icon: '◎' },
    combo:    { name: 'Hot Streak', text: 'The combo timer lasts 1 second longer.', max: 3, icon: '✦' },
    discount: { name: 'Fire Sale', text: 'Towers and upgrades cost 15% less.', max: 3, icon: '%' },
};
export const PERK_IDS = Object.keys(PERKS);
