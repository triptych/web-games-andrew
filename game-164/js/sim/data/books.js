// StoryCrafter — the books on the library shelf. Pure data.
//
// The kingdom's book comes first. Its last tale opens the three genre books; finishing all three opens the
// Multiverse, where stickers from every book mix. Each book's places open as that book's own sparks return, and a
// book is finished when its `win` quest is done.
export const BOOKS = [
    {
        id: 'kingdom', title: 'The Kingdom of Fablemere', short: 'Fablemere', genre: 'Fairy tales', needs: [], win: 'finale',
        blurb: 'Princes, witches, wolves and wishes. The tiny book where it all began.',
        colour: '#a8303a', map: 'map', music: 'village',
    },
    {
        id: 'stars', title: 'The Starlight Voyages', short: 'Starlight', genre: 'Science fiction', needs: ['kingdom'], win: 'st-finale',
        blurb: 'Rockets, robots and friendly aliens, out where the old star at the heart of the galaxy is going dark.',
        colour: '#2c4f8c', map: 'map-stars', music: 'stars',
        art: 'a cozy retro storybook solar system: a little moonbase with round windows, a rusty red planet, a glowing pink and teal nebula lagoon and a huge dim golden star at the centre, dotted trails between them',
    },
    {
        id: 'monsters', title: 'Moonlit Monsters', short: 'Monsters', genre: 'Monsters', needs: ['kingdom'], win: 'mo-finale',
        blurb: 'Friendly ghouls, a vampire who hates the dark and a graveyard party that needs a moon.',
        colour: '#5b3a7a', map: 'map-monsters', music: 'monsters',
        art: 'a charming spooky storybook map at twilight: a crooked little town of pumpkin-lit houses, a tall manor on a misty hill, a bubbling marsh of glowing reeds and a graveyard hill under a missing moon, dotted paths between them',
    },
    {
        id: 'pirates', title: 'Pirate Tides', short: 'Pirates', genre: 'Pirate adventures', needs: ['kingdom'], win: 'pi-finale',
        blurb: 'Parrots, sea shanties, sunken gold and a whirlpool at the edge of the map.',
        colour: '#1f6f78', map: 'map-pirates', music: 'pirates',
        art: 'a warm hand-painted pirate treasure map of a turquoise sea: a bustling harbour town, a ring of coral reefs, a skull-shaped island with palm trees and a great swirling whirlpool at the edge, dotted sailing routes and a little compass rose',
    },
    {
        id: 'multiverse', title: 'The Multiverse', short: 'Multiverse', genre: 'Every story at once', needs: ['stars', 'monsters', 'pirates'], win: 'mv-finale',
        blurb: 'Where every book\'s pages blow open: robots at royal balls, pirates in space, vampires on the high seas.',
        colour: '#8a4fbf', map: 'map-multiverse', music: 'multiverse',
        art: 'a dreamy storybook map of floating worlds joined by glowing doorways: a crossroads of signposts, a mirror-bright world reflected upside down, a patchwork jumble world of castles, rockets and pirate ships, and a shining nexus of open books at the centre',
    },
];

export const BOOK_BY_ID = Object.fromEntries(BOOKS.map((b) => [b.id, b]));
