// Who is who, and what they like. Everyone here is an adult: it is an evening college for people with jobs.

export const GIRLS = ['mari', 'isolde', 'tam', 'odette'];

export const CAST = {
    mari: {
        name: 'Marigold Fenwick', short: 'Mari', age: '24', job: 'Baker, up at four', color: '#ff9d5c', skill: 'brew', home: 'bakery',
        why: 'Needs a certificate to work the family oven, which has a salamander in it.',
        about: 'Mothers everyone. Falls asleep in odd places. Cannot see a thin person without producing a bun.',
        loved: ['saffron'], liked: ['sweets', 'socks', 'tea'],
    },
    isolde: {
        name: 'Isolde Vane', short: 'Isolde', age: '26', job: 'Copies ledgers for a stationer', color: '#b7a6ff', skill: 'runes', home: 'study',
        why: 'Expelled from the Royal Athenaeum. Will not say why. Is always right about everything else.',
        about: 'Corrects menus. Owns one chair. Has never knowingly been late.',
        loved: ['novel'], liked: ['ink', 'tea'],
    },
    tam: {
        name: 'Tamsin Rook', short: 'Tam', age: '23', job: 'Street musician', color: '#4fd6c8', skill: 'charm', home: 'roof',
        why: 'Here by order of the magistrate: certify, or never sing in public again.',
        about: 'Takes the roofs because the pavement is for people with plans. Jokes when it matters.',
        loved: ['strings'], liked: ['sweets', 'socks'],
    },
    odette: {
        name: 'Odette Nightingale', short: 'Odette', age: '212, and 27', job: 'Mends lace by post', color: '#ff7f9c', skill: 'ward', home: 'glass',
        why: 'A vampire. Night school is the only sort she can get to.',
        about: 'Beautiful manners, terrible knitting. Has not seen a sunrise since the year of the comet.',
        loved: ['wool'], liked: ['ink', 'tea'],
    },
    oddlot: { name: 'Professor Oddlot', short: 'Oddlot', color: '#c9b3e6' },
    grubb: { name: 'Mrs Grubb', short: 'Mrs Grubb', color: '#f3a7bb' },
    pell: { name: 'Examiner Pell', short: 'Pell', color: '#e6c56a' },
    n: { name: '' },
    you: { name: '' },
};

export const EXPRS = {
    mari: ['neutral', 'happy', 'shy', 'sad', 'cross'], isolde: ['neutral', 'happy', 'shy', 'sad', 'cross'],
    tam: ['neutral', 'happy', 'shy', 'sad', 'cross'], odette: ['neutral', 'happy', 'shy', 'sad', 'cross'],
    oddlot: ['neutral', 'happy'], grubb: ['neutral', 'happy'], pell: ['neutral', 'happy'],
};

// Presents, from the night market. icon is the cell in art/ic/icons.webp.
export const GIFTS = {
    saffron: { name: 'A pinch of saffron', cost: 18, icon: 4, note: 'Worth more than the tin it comes in.' },
    novel: { name: 'The Duke of Thornmere, vol. III', cost: 18, icon: 5, note: 'A romance. There is a duke on the cover, mostly in a shirt.' },
    strings: { name: 'Silver lute strings', cost: 18, icon: 6, note: 'They hum if you look at them.' },
    wool: { name: 'Moon-dyed wool', cost: 18, icon: 7, note: 'Three balls, slightly luminous.' },
    sweets: { name: 'Paper bag of toffees', cost: 8, icon: 8, note: 'Will weld a jaw shut for an hour.' },
    ink: { name: 'Violet ink', cost: 10, icon: 9, note: 'For letters you mean.' },
    tea: { name: 'Tin of smoky tea', cost: 10, icon: 10, note: 'Smells like a good library.' },
    socks: { name: 'Thick wool socks', cost: 8, icon: 11, note: 'For people who stand up all day.' },
};
export const GIFT_IDS = Object.keys(GIFTS);
