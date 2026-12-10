// Broadside Bay — chart events. Each has two choices; `fx` is a list of effects resolved by js/sim/run.js:
//   ['gold', n] ['hoard', n] ['trinket'] ['recruit', id|null] ['xp', n] ['level', 'random'] ['gamble', p, win, lose]
// `art` is the fal prompt for the illustration.

export const EVENTS = {
    bottle: {
        title: 'A Message in a Bottle',
        text: 'A green bottle bobs against the hull. There\'s a rolled-up note inside, and the cork smells of rum.',
        choices: [
            { label: 'Read it', result: 'Directions to a buried stash! You dig up 70 doubloons.', fx: [['gold', 70]] },
            { label: 'Toss it back for luck', result: 'The sea gods are pleased. The hoard feels a little safer (+4 hoard).', fx: [['hoard', 4]] },
        ],
        art: 'a green glass bottle with a rolled paper note inside bobbing on bright cartoon ocean waves at sunset, a pirate ship hull nearby',
    },
    bargain: {
        title: "The Mermaid's Bargain",
        text: 'A mermaid with kind eyes surfaces by the bow. "Not all of us want you sunk," she says. "A trinket for a taste of your gold?"',
        choices: [
            { label: 'Accept (−6 hoard)', result: 'She swims off with a handful of coins and leaves a trinket on the deck.', fx: [['hoard', -6], ['trinket']] },
            { label: 'Politely decline', result: 'She shrugs, flicks her tail and is gone.', fx: [] },
        ],
        art: 'a friendly smiling mermaid with long golden hair leaning on the side of a wooden pirate ship, holding out a glittering trinket, cartoon ocean',
    },
    gamble: {
        title: 'The Ghostly Gamble',
        text: 'On a fog-bound rock a ghost in a tricorn rattles a cup of dice. "Double or nothing, matey?"',
        choices: [
            { label: 'Roll the bones', result: '', fx: [['gamble', 0.5, 160, -70]] },
            { label: 'Walk away', result: 'The ghost sighs, very dramatically, and fades into the fog.', fx: [] },
        ],
        art: 'a cheeky glowing green ghost pirate in a tricorn hat sitting on a foggy rock shaking a cup of dice, spooky but funny cartoon',
    },
    castaway: {
        title: 'The Castaway',
        text: 'A sunburnt sailor waves frantically from a tiny island with one palm tree. "Take me with you! I can shoot!"',
        choices: [
            { label: 'Take her aboard', result: 'She grabs a musket and joins the crew.', fx: [['recruit', 'gunner']] },
            { label: 'Share your rations', result: 'She tells tales of old battles. Every crew member gains 40 experience.', fx: [['xp', 40]] },
        ],
        art: 'a sunburnt shipwrecked sailor woman waving both arms on a tiny round desert island with a single palm tree, cartoon ocean all around',
    },
    wreck: {
        title: 'The Sunken Wreck',
        text: 'Below the clear water lie the bones of a treasure galleon. Something big is moving down there, too.',
        choices: [
            { label: 'Dive for treasure', result: '', fx: [['gamble', 0.6, 120, 0, -5]] },
            { label: 'Sail on', result: 'Better safe than sorry.', fx: [] },
        ],
        art: 'a sunken treasure galleon on the sea floor seen through clear turquoise water, gold coins spilling from chests, a large shadowy shape lurking nearby, cartoon',
    },
    brawl: {
        title: 'The Tavern Brawl',
        text: 'Shore leave at the Salty Dog. Somebody threw a chair. Then everybody threw a chair.',
        choices: [
            { label: 'Join the brawl', result: 'Your toughest sailor comes out with a black eye and a lot more confidence.', fx: [['level', 'random']] },
            { label: 'Buy a round (40)', result: 'A grateful brawler signs on as a harpooner.', fx: [['gold', -40], ['recruit', 'harpoon']] },
        ],
        art: 'a rowdy cartoon pirate tavern brawl, chairs and mugs flying, pirates tumbling over tables, a parrot squawking, warm lantern light',
    },
};
export const EVENT_IDS = Object.keys(EVENTS);
