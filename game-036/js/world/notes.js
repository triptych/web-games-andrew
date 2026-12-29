/**
 * notes.js — things to read. Each belongs to a place and is read by standing near it. They were all
 * written by people who left, and they don't quite agree with each other.
 *
 * Entries that share a `slot` are alternatives: an island gets one of them, chosen by its seed, so
 * a second island has different things to say. `near` is where you stand, in the place's own frame.
 */
const at = (slot, site, near, more = {}) => (title, ...texts) => texts.map((text) => ({ slot, site, near, title, text, ...more }));

export const NOTES = [
    ...at('desk', 'library', [-3.7, 1.7])('The lending book',
        'The last page is full. “Ten out, none back. I am not worried. People on this island return things in their own time.” The ink on the next line has dried without a word being written.',
        'A column of names and a column of dates, and a third headed “Why”. “Rain.” “To see how it ends.” “Rain.” “My sister said not to.” “Rain.”',
        '“Rules. One: bring them back. Two: if you cannot bring them back, read them aloud somewhere first. Three: there is no three, I only like lists of three.”'),
    ...at('cat', 'library', [3.3, 2.5])('A cat, asleep',
        'One ear turns toward you and turns back. There is a saucer by the chair, and it is not empty.',
        'It has the good chair. By the wear on the arms, it has always had the good chair.',
        'You are looked at, briefly, with one eye, and found to be acceptable.'),
    ...at('globe', 'library', [2.4, -1.3])('The globe',
        'All sea, but for one green thumbprint. Somebody has worn the varnish away around it with a finger.',
        'It turns without a sound and stops, every time, with the same empty stretch of ocean facing you.'),
    ...at('whale', 'museum', [0, 1.2])('“Our Whale”',
        'Not a real whale. The label says it was carved over nine winters by a man who saw one once, for about four seconds, and wished to be sure.',
        '“Please do not ask if it is to scale,” says the label. “It is to memory.”',
        'The label gives its length, its weight, and its name, which is Margaret.'),
    ...at('visitors', 'museum', [-4.9, 3.6])('The visitors’ book',
        '“Very fine.” “Came for the whale, stayed for the rain.” “Is anyone here?” And under that, in the same hand, a week later: “Never mind. It is nice.”',
        '“I have been to bigger ones.” Below it, in eleven different hands: “No you haven’t.”',
        'Somebody has signed it every spring for thirty years, and each time given a different place they came from. The handwriting is always yours, or very like it.'),
    ...at('door', 'cottage', [0, 2.9])('A note on the keeper’s door',
        '“Gone to look at the sea. Lamp will see to itself. If you need me, wave.”',
        '“Back at four.” Four has been crossed out, and five, and all the others round to four again.',
        '“Key is under the stone. Which stone is a longer conversation.”'),
    ...at('rail', 'lighthouse', [0, 3.3], { up: 15.5 })('Scratched into the gallery rail',
        'Eleven sets of initials and one very careful drawing of a gull.',
        '“Counted the steps up: seventy-eight. Counted them down: seventy-seven.” And under that, in fresh brass: “Same.”',
        'Two names, a heart, and a date. The date is a good way off yet.'),
    ...at('ashes', 'camp', [0, 1.6])('Someone’s camp',
        'The ashes are warm. They have been warm every time anyone has written about them.',
        'Three logs, and one of them is a little closer to the fire than the others, the way you would leave it for a friend who feels the cold.',
        'There is a pan, and a spoon, and a second spoon still in its paper.'),
    ...at('ring', 'stones', [0, 0])('The gap in the ring',
        'Eleven places and ten stones. The grass in the gap grows a little shorter, as though something stands there on other days.',
        'If you stand in the gap, every other stone leans in by about the width of a hand. If you step out again they are only stones.'),
    ...at('arch', 'ruins', [-2, 9])('Cut into the arch',
        'Only the end is left: “…and so we moved the whole of it down to the sea, a stone at a time, and were happier.”',
        '“This way to the great hall.” The arrow points at the sky, where, to be fair, it now is.',
        'A mason’s tally, in fives, that goes on for the whole height of the pillar and stops at the top with the word “lunch”.'),
    ...at('small', 'cemetery', [-1.4, 0.8])('A smaller stone',
        '“She knew every path on the island and which of them was quickest, and never told.”',
        '“He said he would just go up and see what the weather was doing.”',
        '“Here lies a good dog. He is not sorry about the hat.”'),
    ...at('lip', 'garden', [0, 2.9])('Around the fountain’s lip',
        '“Planted for no useful reason.” The moss has been cleaned out of the letters recently.',
        '“Sit down. It will all still be growing when you get up.”'),
    ...at('plank', 'pier', [0, 15.6])('Names on the last plank',
        'Boats, in order of leaving: Patience, Second Patience, The Kettle, Small Hours. After Small Hours the wood is smooth.',
        '“Fish here before breakfast. After breakfast they have heard about you.”',
        'A line for every winter the pier has stood, and beside the longest one: “even the gulls went in.”'),
    ...at('bow', 'wreck', [2.9, 1.3])('A board from the bow',
        '…OND PATIEN… She did not get far. There is no sign that anybody minded.',
        '…E KETTL… Whoever painted it painted a small kettle too, steaming, with evident pride.'),
    ...at('hands', 'cave', [0, 0], { hands: true })('On the wall by the pool',
        'Hands, a great many of them, outlined in red. The lowest are very small. One is at your own height, and fits.',
        'Nobody signed it. Everybody signed it.'),
];

/** Curiosities: an island has three of these, set down beside its trails. Models in structures.js. */
export const CURIOS = {
    piano: ['A piano', 'It is out of tune in a way that suits the weather. Someone has weighted the lid with a stone, and left the stool pulled out.'],
    chess: ['A game, left halfway', 'White has the better of it. There is a third cup.'],
    hives: ['Three hives', 'A steady hum, like a thought just before you have it. A card is pinned to the middle one: “Tell them who you are. They like to know.”'],
    telescope: ['A telescope', 'It is pointed not at the stars or the sea but at the top of the next hill, and it is in focus.'],
    tent: ['A small tent', 'Pitched by someone who had read about tents. Inside, folded very square, is a blanket with the island’s outline sewn into the corner.'],
    door: ['A door', 'A door in its frame, and no house. It has been painted lately. It is polite to knock, and nobody ever says what happens if you do.'],
    snail: ['The stone snail', 'As high as your waist and worn to a shine on top, where every child who ever lived here must have sat.'],
    kite: ['A kite', 'It has come down so gently that the string is still in a neat coil, as if it meant to go up again when it had got its breath.'],
};
