// The people Topside, what Dolly says on the way down, and the logs left on the decks.

export const PEOPLE = {
    dolly: { name: 'Dolly', role: 'Loader mech, unit 6', color: '#ffb24a' },
    oda: { name: 'Oda Finch', role: 'Quartermaster', color: '#ff9d5c' },
    quill: { name: 'Mr. Quill', role: 'Salvage broker', color: '#c79bff' },
    rivet: { name: 'Rivet', role: 'Engineer', color: '#ffd35c' },
    varga: { name: 'Dr. Varga', role: 'Xenobiologist', color: '#6fe6d2' },
};

export const INTRO = [
    ['oda', 'Carrow Station. Twelve decks, eleven hundred people, one lift. Nine days ago the lower decks stopped answering.'],
    ['oda', 'Forty-one of us made it up here before the bulkheads came down. We have air for a month. The reactor is at the bottom, under whatever is down there.'],
    ['rivet', 'The good news is I got a loader running. She’s built to move crates, so I bolted a cannon on. Meet Dolly.'],
    ['dolly', 'Hello, pilot. I have carried eleven thousand crates and dropped two. I would like to help.'],
    ['oda', 'Clear a deck and the lift will take you on, or bring you back up here to sell what you found. Nobody expects you to do it in one go.'],
];
export const ENDING = [
    ['dolly', 'She has stopped moving. The reactor is reading green. Pilot, I think we did the thing.'],
    ['varga', 'She was here first, you know. Four thousand years. I’ll want samples. And a drink.'],
    ['quill', 'My dear pilot, I shall be honest for once. I had money on the queen. I have never been so pleased to lose.'],
    ['rivet', 'Lights are coming back! Deck by deck! Look at it. Bring my girl home, I’ve got a paint job planned.'],
    ['oda', 'Eleven hundred names on the wall, and forty-one people who get to go on reading them. Come up, pilot. Dinner’s peaches.'],
    ['dolly', 'I found something else, though. There is a hatch under the reactor. It goes further down.'],
];

/** One line over the radio when a deck opens. */
export const ARRIVE = {
    1: ['dolly', 'Deck 1. Two generators to restart before the lift will move. Something is chewing on the insulation.'],
    2: ['rivet', 'See the red pulsing thing on your map? That’s a hive heart. Burn every one of them or the lift stays shut.'],
    3: ['oda', 'We lost a repair crew at the bottom of this lift shaft. Whatever took them is still sitting on it.'],
    4: ['dolly', 'Foundry decks. It is warm. Everything down here was built to melt something, and it has not been told to stop.'],
    5: ['varga', 'If you see one spinning thread, kill it first. The others will be as hard as the hull until you do.'],
    6: ['rivet', 'The big smelter never shut down. Something climbed in. It climbed in and it LIKED it.'],
    7: ['varga', 'My old lab. If you find anything with my handwriting on it, please do not read it. Fine. Read it.'],
    8: ['dolly', 'I keep seeing the floor move where there is nobody. I do not have a word for that. I have a cannon.'],
    9: ['varga', 'Subject Seven sang. The other two learned to answer. Shoot the one that is lit.'],
    10: ['oda', 'We have no maps past this point. The walls don’t match the drawings. Good luck, pilot.'],
    11: ['dolly', 'I can hear the reactor. I can hear something else as well, much slower.'],
    12: ['dolly', 'This is the bottom. She knows we are here. I am not scared. I have checked, and that is what this is called.'],
};
/** Said after the arrival line on decks with these jobs. */
export const JOB_LINES = {
    hunt: ['varga', 'There are alphas on this deck and the rest take their orders from them. They run when they are losing. I have put them on your map.'],
    hold: ['rivet', 'The lift’s lost its pressure. Start the pump and stay by it till it’s up. It’s loud. Sorry. It’s really loud.'],
    haul: ['rivet', 'Lift’s dry. There are fuel cells about, and Dolly’s got arms. She was BUILT for this one!'],
    rescue: ['dolly', 'I can hear heartbeats in the cold lockers, pilot. Let us go and get them.'],
    data: ['varga', 'The archive drives on this deck are mine. Were mine. Bring them up, would you?'],
};
export const ARRIVE_DEEP = [['dolly', 'This deck is not on the drawings either.'], ['rivet', 'I don’t know what’s holding the ceiling up down there. Don’t shoot it.'], ['varga', 'Older. Everything here is older. Fascinating. Do be careful.']];

/** Dolly's barks: said now and then when the thing happens. */
export const BARKS = {
    lowhull: ['Hull at a quarter. I am not complaining. I am reporting.', 'Pilot, I can see daylight through myself.'],
    lowbat: ['Battery low. No dashing until I have had a rest.'],
    dry: ['Ammo gone. Using reserve slugs. They are more of a suggestion.'],
    key: ['A keycard! Somebody’s photograph is on it. We will take care of it.'],
    nest: ['The heart has stopped. Good. I did not like the rhythm.'],
    boss: ['That was the big one. I would like to sit down. I do not know how.'],
    elite: ['That one is a special one. I can tell by the running.'],
    done: ['That is everything this deck needs. The lift is live.'],
    pack: ['Movement in the vents. They are coming to us.'],
    secret: ['This wall is only pretending. An explosion would settle it.'],
    full: ['The hold is full. Use something, or let something go.'],
    vault: ['A gold card. That opens the vault. Somebody important was worried about this vault.'],
};

export const LOGS = [
    { sector: 0, who: 'Laundry rota', text: 'WEEK 31: whoever keeps leaving slime in dryer four, it is not funny and it does not come out of wool.' },
    { sector: 0, who: 'P. Adeyemi, galley', text: 'Forty tins of peaches gone from cold store. The lock was not forced. The lock was eaten.' },
    { sector: 0, who: 'Child’s drawing, scanned', text: 'A big dog with six legs under a bed. The caption says HE IS CALLED MISTER BITES AND HE LIVES IN THE WALL.' },
    { sector: 0, who: 'Lift maintenance', text: 'Car stuck at 3. Heard it breathing. Lifts do not breathe. Have asked for a second opinion.' },
    { sector: 0, who: 'O. Finch, stores', text: 'If you are reading this I have gone up. Take what you need. Sign for it anyway. I will know.' },
    { sector: 1, who: 'Shift lead Marrow', text: 'Smelter two is running eleven degrees cool. Something in there is drinking the heat.' },
    { sector: 1, who: 'Safety board', text: 'DAYS SINCE LAST INCIDENT: the number has been scratched off, and so has the board.' },
    { sector: 1, who: 'Union minutes', text: 'Motion to stop digging below Twelve. Carried, 212 to 1. The 1 was management. We dug.' },
    { sector: 1, who: 'Rivet, voice note', text: 'Dolly, if you ever hear this: I hid the good hydraulic fluid behind the press. It’s yours. Happy birthday.' },
    { sector: 1, who: 'Welder’s glove, inside', text: 'They do not like the sentry guns. Then they learned to live inside the sentry guns.' },
    { sector: 2, who: 'I. Varga, day 4', text: 'Subject One responds to music. Subject One prefers the cello. I have asked for a cello.' },
    { sector: 2, who: 'I. Varga, day 19', text: 'The subjects do not have a queen. They have a mother. It took me far too long to see the difference.' },
    { sector: 2, who: 'Security, night desk', text: 'Tank six is empty. Tank six has been signed out. The signature is a bite.' },
    { sector: 2, who: 'Director’s office', text: 'NOTHING TO REPORT. NOTHING TO REPORT. NOTHING TO REPORT. Please stop asking.' },
    { sector: 2, who: 'Unsent letter', text: 'Mum, it is very pretty here. They say it is only a small breach.' },
    { sector: 3, who: 'Survey crew, first year', text: 'Cavity below Twelve is warm and symmetrical. Recommend we build the reactor on it. Saves on heating.' },
    { sector: 3, who: 'Scratched in resin', text: 'IT IS NOT A NEST. IT IS A CRADLE.' },
    { sector: 3, who: 'Reactor log, last entry', text: 'She turned over in her sleep and every light on the station went out. Then she turned back, and they came on.' },
    { sector: 3, who: 'Unit 5, loader mech', text: 'This is Dolly’s sister. I held the door as long as I could. Tell her I only dropped one.' },
];
