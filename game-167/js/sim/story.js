// Story mode: "The Garden Wakes". Twelve chapters, each a scene, a fight and a short aftermath.
// The heroes of the collection stand as statues in the Garden. One night grey placeholder boxes crawl
// over them and they wake up wrong. Nova Vance (the very first game), Lyra (who can read the glitch)
// and Hikari (the newest pilot) are the only three left untouched.
//
// Each line is { who, text }: who is a fighter key, or '' for narration. Pure data.

export const HEROES = ['c001', 'c028', 'c137'];

export const PROLOGUE = [
    { who: '', text: 'Every game in the collection leaves one hero behind: a statue in the Garden, where the paths between the games meet.' },
    { who: '', text: 'One hundred and sixty-six of them. Tonight, all of them open their eyes.' },
    { who: 'c001', text: 'Okay. Statues do not usually wave at me. And they really do not usually have grey boxes for hands.' },
    { who: 'c028', text: 'It is a glitch. Placeholder geometry, crawling over them like frost. Someone is overwriting them.' },
    { who: 'c137', text: 'Then we knock it off them. Three of us still have our own art. That is a team.' },
    { who: '', text: 'Press T to swap fighters mid-fight. ↓T calls the next one in for a single move. A benched fighter heals the red part of their bar.' },
];

export const CHAPTERS = [
    {
        id: 1, title: 'The Statues Wake', stage: 'neon', foes: ['c014', 'c019', 'c045'], lvl: 2,
        pre: [
            { who: 'c014', text: 'Run. Run. Run. I can\'t stop. Why can\'t I stop running?' },
            { who: 'c019', text: 'The beat is gone. Somebody muted every track at once.' },
            { who: 'c001', text: 'Volt! DJ! It\'s us. Stand still a second and let us scrape that grey off.' },
            { who: 'c045', text: 'TILT. TILT. TILT.' },
        ],
        post: [
            { who: 'c014', text: 'Whoa. Okay. I am standing still. This is weird. Thanks.' },
            { who: 'c028', text: 'It came off them like wet paint. Whatever did this, it is not strong yet. It is just everywhere.' },
        ],
    },
    {
        id: 2, title: 'Hangar Bay Zero', stage: 'hangar', foes: ['c024', 'c055', 'c023'], lvl: 3,
        pre: [
            { who: 'c137', text: 'The hangar. Every ship in the collection parks here between games.' },
            { who: 'c024', text: 'Unknown pilot. Unknown frame. Unknown title. Engaging.' },
            { who: 'c001', text: 'Nyx, I flew the FIRST game here. You do know me.' },
            { who: 'c023', text: 'Grid compromised. Defending the grid.' },
        ],
        post: [
            { who: 'c055', text: 'My helmet\'s full of static. Something kept whispering "who are you" in it.' },
            { who: 'c137', text: 'Not "who are we". "Who are YOU." Like it\'s asking for itself.' },
        ],
    },
    {
        id: 3, title: 'Lanterns Out', stage: 'deepwood', foes: ['c037', 'c026', 'c166'], lvl: 3,
        pre: [
            { who: 'c028', text: 'The Deepwood is dark. The lantern-keepers never let it go dark.' },
            { who: 'c037', text: 'There is a lamp I never got to light. There was going to be a level after mine.' },
            { who: 'c026', text: 'No light needed. Grey is fine. Grey is finished enough.' },
            { who: 'c001', text: 'Lil, I have never heard you say "enough" about anything. Let\'s go.' },
        ],
        post: [
            { who: 'c166', text: 'I drew a map of where the grey came from. All the arrows point the same way: down.' },
            { who: 'c028', text: 'Down is where the oldest files are.' },
        ],
    },
    {
        id: 4, title: 'The Crypt Remembers', stage: 'crypt', foes: ['c025', 'c101', 'c006'], lvl: 4,
        pre: [
            { who: 'c006', text: 'Halt. Nobody passes. There\'s something sleeping down here that was never meant to wake.' },
            { who: 'c101', text: 'Older than the crypt. Older than the first dungeon. Grey all the way down.' },
            { who: 'c137', text: 'Then let us past, and we\'ll be the ones who deal with it.' },
            { who: 'c025', text: 'Valkyries do not let anyone past. It is in my job title.' },
        ],
        post: [
            { who: 'c006', text: 'Fine, you hit like you mean it. The thing down here calls itself UNTITLED.' },
            { who: 'c001', text: 'Untitled. As in game-zero-zero-zero?' },
            { who: 'c006', text: 'As in the first one anybody started. Before you. Nobody ever finished it.' },
        ],
    },
    {
        id: 5, title: 'The Ember Crown', stage: 'castle', foes: ['c009', 'c127', 'c110'], lvl: 4,
        pre: [
            { who: 'c110', text: 'Kneel! The new overlord has given me a NEW evil plan. It is grey. It is ALL grey.' },
            { who: 'c009', text: 'I cannot heal this. It is not a wound. It is an absence.' },
            { who: 'c127', text: 'My dragon half wants to fight. My prince half wants to apologise first. Sorry.' },
        ],
        post: [
            { who: 'c110', text: 'Ugh. I liked my old evil plan better. It had doilies.' },
            { who: 'c009', text: 'Take this. A spark of the Ember Crown. It will remind your bars to fill.' },
        ],
    },
    {
        id: 6, title: 'Harbor of Lost Saves', stage: 'harbor', foes: ['c064', 'c135', 'c096'], lvl: 5,
        pre: [
            { who: 'c135', text: 'The harbor\'s full of save files nobody came back for. They\'re all leaking grey.' },
            { who: 'c064', text: 'Arr. Unfinished business makes the best kraken bait.' },
            { who: 'c028', text: 'UNTITLED is pulling them in. Every abandoned save is a little bit of it.' },
        ],
        post: [
            { who: 'c096', text: 'I built a little boat out of the save files. It sinks, but it sinks bravely.' },
            { who: 'c137', text: 'Unfinished things. That\'s what it eats. That\'s what it IS.' },
        ],
    },
    {
        id: 7, title: 'Sugar Rush', stage: 'candy', foes: ['c143', 'c078', 'c146'], lvl: 5,
        pre: [
            { who: 'c143', text: 'I have been reformed ONCE already. I refuse to be re-reformed by a grey square.' },
            { who: 'c078', text: 'Candy jar\'s empty. Everything tastes like the colour grey.' },
            { who: 'c001', text: 'Grey has a taste now? Okay, we really have to hurry.' },
        ],
        post: [
            { who: 'c146', text: 'Here! An ornament I rescued. Hang it on your HUD. For luck!' },
            { who: 'c143', text: 'I am re-re-formed. Thank you. I will be baking an apology.' },
        ],
    },
    {
        id: 8, title: 'A Village of One', stage: 'village', foes: ['c043', 'c044', 'c033'], lvl: 5,
        pre: [
            { who: 'c044', text: 'Come in, come in. I\'ll tell you a story. It is about a game nobody finished.' },
            { who: 'c043', text: 'It used to live in our village. It was the only villager for a long time.' },
            { who: 'c028', text: 'Gran Tilly, you are glowing grey at the edges.' },
            { who: 'c033', text: 'We are all a little grey at the edges, dear. Some of us more than others.' },
        ],
        post: [
            { who: 'c044', text: 'The story goes: a game was started, given a folder, given grey boxes, and then left. It waited. It watched one hundred and sixty-six others get finished.' },
            { who: 'c137', text: 'Oh. It\'s not angry. It\'s lonely.' },
        ],
    },
    {
        id: 9, title: 'The Index of Everything', stage: 'library', foes: ['c050', 'c150', 'c087'], lvl: 6,
        pre: [
            { who: 'c050', text: 'The library holds a page for every game. UNTITLED has been tearing them out.' },
            { who: 'c150', text: 'It glues them to itself. Our art. Our moves. Our names.' },
            { who: 'c087', text: 'Prove you know your own stories, young ones, and I will show you where it hides.' },
        ],
        post: [
            { who: 'c087', text: 'Past the Roost, where the dragons sleep, the Garden runs out of paths. That is where it waits.' },
            { who: 'c001', text: 'Then we go where there are no paths.' },
        ],
    },
    {
        id: 10, title: 'The Roost', stage: 'roost', foes: ['c089', 'c038', 'c098'], lvl: 6,
        pre: [
            { who: 'c089', text: 'Mmf. Five more minutes. The grey thing said I could nap forever.' },
            { who: 'c038', text: 'Grandpa Pyrrhax won\'t wake up properly! He keeps breathing grey smoke!' },
            { who: 'c098', text: 'The Roost has to stay clear. Whatever you are, you go through me first.' },
        ],
        post: [
            { who: 'c089', text: 'Hrrm. Awake. Thank you. I dreamed I was a placeholder cube. Terrible dream.' },
            { who: 'c098', text: 'The sky past the Roost is torn. We\'ll fly you to the edge.' },
        ],
    },
    {
        id: 11, title: 'UNTITLED', stage: 'void', foes: ['untitled'], lvl: 7, boss: 1,
        pre: [
            { who: 'untitled', text: '.' },
            { who: 'untitled', text: '..' },
            { who: 'untitled', text: 'You all got titles. You all got art. You all got somebody to play you.' },
            { who: 'c001', text: 'And you got left in a folder. We know. Everybody in the Garden told us.' },
            { who: 'untitled', text: 'Then you know why I am taking it back.' },
        ],
        post: [
            { who: 'untitled', text: 'No. No no no. Not like this. Not unfinished AGAIN.' },
            { who: 'c028', text: 'It\'s pulling the pieces in. All of them. Every page it tore out.' },
        ],
    },
    {
        id: 12, title: 'Final Build', stage: 'void', foes: ['untitled2'], lvl: 8, boss: 2,
        pre: [
            { who: 'untitled2', text: 'Look at me. I have a sword. I have wings. I have a jetpack and a lantern and a crown.' },
            { who: 'untitled2', text: 'If I am everyone, nobody can ever leave me unfinished.' },
            { who: 'c137', text: 'You\'re not everyone. You\'re just carrying everyone. It\'s too heavy. Put it down.' },
            { who: 'c001', text: 'All right, UNTITLED. Let\'s finish this. Properly.' },
        ],
        post: [],
    },
];

export const EPILOGUE = [
    { who: '', text: 'The borrowed pieces fall away like leaves. What is left is small, grey, and very tired.' },
    { who: 'untitled', text: 'Go on, then. Close the folder. Everyone does.' },
    { who: 'c001', text: 'No. Here is the thing about being the first game: I was a grey box once too.' },
    { who: 'c028', text: 'A folder is a beginning. It just needs a number and somebody stubborn enough to finish it.' },
    { who: 'c137', text: 'Game one-six-seven is free. You could have it. You could be the one where everybody fights together.' },
    { who: 'untitled', text: 'A game made of all of you?' },
    { who: 'c001', text: 'A game made of all of US.' },
    { who: '', text: 'And that is how the collection got its one hundred and sixty-seventh game. You are playing it now.' },
    { who: '', text: 'WORLDBREAK: Champions of the Garden. Thank you for playing.' },
];

/** The fighters freed by the end of chapter n (they may join the story team from then on). */
export function freedBy(n) {
    const out = [];
    for (const c of CHAPTERS) if (c.id <= n && !c.boss) out.push(...c.foes);
    return out;
}
