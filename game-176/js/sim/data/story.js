// DEAD AIR '89 — the story: five nights, the broadcasts that matter, Walt's chart, the calls and the conversations.
// Pure data. Scripts use two marks:
//   «clue|words»  reversed: heard live as backward letters, readable when the tape plays backward
//   ⟦clue|WORDS⟧  a burst: one squeal live, words when the tape plays at half speed
// Windows are [from, to) in clock minutes after 23:00.

export const SCRIPTS = {
    khpw: 'This is KHPW, Hollow Pine, the voice of the Kettle River valley. Weather for Tuesday, October thirteenth, ' +
        'nineteen fifty-nine. Cold tonight, a low of nineteen. Snow expected after midnight, heavy at times. The pass ' +
        'road may close. Bring the cattle down and keep the lamps lit. Next report on the hour.',
    june: 'Hello? Is anyone there? This is June Albright in Hollow Pine. The lights went out at the school and Daddy ' +
        'says it is only the storm. «notsnow|but the snow is not snow» It does not melt on your hand. I am sending ' +
        'this on Mister Harlan\'s set. ⟦f6440|LISTEN SIX FOUR FOUR ZERO AFTER MIDNIGHT⟧ Please, somebody answer.',
    // A and B are the same broadcast from two Octobers. They must stay the same length: COMPARE diffs them by word.
    khpwA: 'This is KHPW, Hollow Pine. Weather for Tuesday, October thirteenth. Snow beginning near three twelve. ' +
        'Heavy at times. Stay indoors tonight. Keep the lamps lit.',
    khpwB: 'This is KHPW, Hollow Pine. Weather for Tuesday, October thirteenth. Snow beginning near three twelve. ' +
        'Everyone safe up at Pinecrest Lookout. Keep the lamps lit.',
    future: 'At the tone, zero eight hours... no. Listen. It is me. It is you. October nineteen eighty-nine, the last ' +
        'night. June comes up on her frequency at three. Aim the loop at the reservoir and key the mike. ' +
        '«future|do not tell her to stay inside tell her the lookout» Walt\'s name was Albright. She is his sister. ' +
        'Do not let it go to dead air.',
    khpw5: 'This is KHPW, Hollow Pine. Weather for Tuesday, October thirteenth. Snow beginning near three twelve. ' +
        'Heavy at... at...',
    june5: 'Hello? Hello? Is someone there? The snow has started. It glows. Mister Harlan says to stay in the church. ' +
        'Is anybody listening? Please.',
    dale: 'K7DPR, the Kettle Valley night net, all stations welcome. This is Dale in Sawyer, listening. Go ahead, ' +
        'anybody. Quiet night on the forty. K7DPR standing by.',
};

// The story's own stations, per night. Bearings to Hollow Pine and to Dale come from the map (world.js).
// at: 'hp' | 'dale' | 'omni'
export const NIGHTS = [
    {
        n: 1, date: 'Friday, October 13, 1989', title: "Walt's Chart", snow: false,
        intro: 'Uncle Walt\'s desk. A receiver older than you, a loop antenna on a broom handle, two cassette decks, ' +
            'a scope, the computer, a pencil map of the valley and a chart of frequencies in his hand. ' +
            'Dale, across the valley, still runs the night net. Start with the chart.',
        goals: [
            { id: 'chart', text: 'Tune in a station from Walt\'s chart, clearly' },
            { id: 'dale1', text: 'Key the mike on Dale\'s night net (7185 kHz) and say hello' },
            { id: 'recKhpw', text: 'Record the strange weather report cleanly' },
            { id: 'playback', text: 'Play the tape back' },
        ],
        stations: [
            { id: 'khpw', name: 'KHPW Hollow Pine', voice: 'announcer', f: 6234.6, drift: { a: 0.5, p: 47 }, power: 0.55, at: 'hp',
                windows: [[80, 105], [140, 165], [200, 225], [260, 285], [320, 345]] },
            { id: 'dale', name: 'K7DPR night net', voice: 'dale', f: 7185, power: 0.8, at: 'dale', windows: [[0, 240]], talk: 'dale1' },
        ],
        calls: [{ call: 'rosa1', at: 170 }],
    },
    {
        n: 2, date: 'Saturday, October 14, 1989', title: 'Bearings', snow: false,
        intro: 'Hollow Pine went under thirty years ago, Dale says. A town does not broadcast from under the snow. ' +
            'Take a bearing on it, get Dale to take his, and see where the lines cross on Walt\'s map.',
        goals: [
            { id: 'bearKhpw', text: 'Swing the loop onto Hollow Pine and log a BEARING' },
            { id: 'daleBear', text: 'Ask Dale for his bearing on it' },
            { id: 'pin', text: 'Pin the source on the map where the lines cross' },
        ],
        stations: [
            { id: 'khpw', name: 'KHPW Hollow Pine', voice: 'announcer', f: 6234.6, drift: { a: 0.6, p: 43 }, power: 0.5, at: 'hp',
                windows: [[80, 105], [140, 165], [200, 225], [260, 285], [320, 345]] },
            { id: 'dale', name: 'K7DPR night net', voice: 'dale', f: 7185, power: 0.8, at: 'dale', windows: [[0, 240]], talk: 'dale2' },
        ],
        // the Gospel Hour sits 2.2 kHz above Hollow Pine tonight
        interferer: { near: 'khpw', df: 2.2, kind: 'gospel', power: 0.9, windows: [[60, 300]] },
        calls: [{ call: 'rosa2', after: 'pin' }],
    },
    {
        n: 3, date: 'Sunday, October 15, 1989', title: 'Backward', snow: true,
        intro: 'Snow on the window, early this year. After the weather, someone else is on Hollow Pine\'s frequency. ' +
            'A girl. Part of what she says only makes sense on tape.',
        goals: [
            { id: 'recJune', text: 'Record the girl\'s message cleanly' },
            { id: 'clue:notsnow', text: 'Play it BACKWARD to hear what she hid' },
            { id: 'clue:f6440', text: 'Play the squeal at HALF speed' },
        ],
        stations: [
            { id: 'khpw', name: 'KHPW Hollow Pine', voice: 'announcer', f: 6234.6, drift: { a: 0.5, p: 47 }, power: 0.5, at: 'hp',
                windows: [[80, 105], [200, 225]] },
            { id: 'june', name: 'June Albright', voice: 'june', f: 6235.4, drift: { a: 0.5, p: 39 }, power: 0.55, at: 'hp',
                windows: [[108, 130], [168, 190], [228, 250], [288, 310]] },
            { id: 'dale', name: 'K7DPR night net', voice: 'dale', f: 7185, power: 0.8, at: 'dale', windows: [[0, 240]], talk: 'dale3' },
        ],
        calls: [{ call: 'rosa3', at: 120 }],
    },
    {
        n: 4, date: 'Monday, October 16, 1989', title: 'Two Octobers', snow: true,
        intro: 'June said 6440, after midnight. There is a second Hollow Pine tonight, and its weather is not the same. ' +
            'Get both on tape, one on each cassette, and let the computer compare them.',
        goals: [
            { id: 'recA', text: 'Record the snow forecast near 6235 kHz cleanly' },
            { id: 'recB', text: 'Record the other forecast near 6440 kHz cleanly' },
            { id: 'clue:lookout', text: 'COMPARE the two tapes on the computer' },
        ],
        stations: [
            { id: 'khpwA', name: 'KHPW Hollow Pine', voice: 'announcer', f: 6234.6, drift: { a: 0.5, p: 47 }, power: 0.55, at: 'hp',
                windows: [[80, 105], [140, 165], [200, 225], [260, 285], [320, 345]] },
            { id: 'khpwB', name: 'KHPW Hollow Pine (?)', voice: 'announcer', f: 6440.3, drift: { a: 0.4, p: 51 }, power: 0.5, at: 'hp',
                windows: [[108, 130], [168, 190], [228, 250], [288, 310]] },
            { id: 'dale', name: 'K7DPR night net', voice: 'dale', f: 7185, power: 0.8, at: 'dale', windows: [[0, 240]], talk: 'dale4' },
        ],
        interferer: { near: 'khpwB', df: 1.8, kind: 'numbers', power: 0.8, windows: [[100, 320]] },
        calls: [{ call: 'rosa4', after: 'clue:lookout' }],
    },
    {
        n: 5, date: 'Tuesday, October 17, 1989', title: 'Dead Air', snow: true,
        intro: 'The time station on 6000 has been wrong all evening. At half past, the pips stop and someone speaks. ' +
            'Then, at three, June. This is the night.',
        goals: [
            { id: 'recFuture', text: 'Record the voice on the time station cleanly' },
            { id: 'clue:future', text: 'Play it backward' },
            { id: 'warn', text: 'Reach June between 03:00 and 03:20 and tell her' },
        ],
        stations: [
            { id: 'future', name: '???', voice: 'future', f: 6000, power: 0.6, at: 'omni', replaces: 'wkts',
                windows: [[90, 118], [150, 178], [210, 238]] },
            { id: 'khpw5', name: 'KHPW Hollow Pine', voice: 'announcer', f: 6234.6, drift: { a: 0.5, p: 47 }, power: 0.5, at: 'hp',
                windows: [[120, 135]] },
            { id: 'june5', name: 'June Albright', voice: 'june', f: 6235.2, drift: { a: 0.4, p: 41 }, power: 0.55, at: 'hp',
                windows: [[240, 260]], talk: 'june5' },
            { id: 'dale', name: 'K7DPR night net', voice: 'dale', f: 7185, power: 0.8, at: 'dale', windows: [[0, 360]], talk: 'dale5' },
        ],
        calls: [{ call: 'rosa5', at: 10 }],
    },
];

// Which recording, clue or flag meets a goal is decided in game.js (goalMet). Recording goals name a station:
export const REC_GOALS = { recKhpw: 'khpw', recJune: 'june', recA: 'khpwA', recB: 'khpwB', recFuture: 'future' };

// Walt's chart. Entries appear from their night on; `when` is for people, `win` for the bot (both say the same).
export const CHART = [
    { night: 1, f: 6000, tol: 0, label: 'WKTS — time pips. Set the clock by it.', when: 'all night', win: null },
    { night: 1, f: 7185, tol: 0, label: 'Dale, K7DPR — the night net', when: '11 to 3', win: [[0, 240]] },
    { night: 1, f: 6235, tol: 6, label: '"HP" ??? weak, drifts. Swing the loop NW-ish. Don\'t tell Dale.', when: '20 past to 45 past, every hour from 00:20', win: [[80, 105], [140, 165], [200, 225], [260, 285], [320, 345]] },
    { night: 3, f: 6235, tol: 6, label: 'After the weather: a girl. June?', when: 'about 8 past to half past, from 00:48', win: [[108, 130], [168, 190], [228, 250], [288, 310]], clue: null },
    { night: 4, f: 6440, tol: 6, label: 'June said: six four four zero, after midnight', when: 'about 8 past to half past, from 00:48', win: [[108, 130], [168, 190], [228, 250], [288, 310]] },
    { night: 5, f: 6000, tol: 1, label: 'The time station is wrong. Half past: a voice.', when: '00:30 to 00:58, 01:30, 02:30', win: [[90, 118], [150, 178], [210, 238]] },
    { night: 5, f: 6235, tol: 6, label: 'JUNE. Three o\'clock. Aim at the reservoir. KEY.', when: '03:00 to 03:20', win: [[240, 260]] },
];

export const CLUES = {
    notsnow: { text: 'BUT THE SNOW IS NOT SNOW', note: 'June, played backward.' },
    f6440: { text: 'LISTEN SIX FOUR FOUR ZERO AFTER MIDNIGHT', note: 'The squeal, at half speed.' },
    lookout: { text: 'EVERYONE SAFE UP AT PINECREST LOOKOUT', note: 'What the second forecast says that the first does not.' },
    future: { text: 'DO NOT TELL HER TO STAY INSIDE — TELL HER THE LOOKOUT', note: 'Your own voice, backward.' },
};

// Conversations. A node: { who, text, choices: [{ text, next | end, set, need }] }. `need` is a clue or flag.
// {daleBearing} is filled in from the map.
export const TALKS = {
    dale1: {
        start: { who: 'Dale', text: 'K7DPR, go ahead... Well, I\'ll be. That\'s Walt\'s call sign. Who\'s this?',
            choices: [{ text: 'Walt\'s nephew. I have his desk now.', next: 'n2' }] },
        n2: { who: 'Dale', text: 'Sorry for your loss, kid. Walt and I ran this net twenty years. Hear anything good yet?',
            choices: [
                { text: 'A weather report. From somewhere called Hollow Pine.', next: 'hp' },
                { text: 'Just static and preachers.', next: 'quiet' },
            ] },
        hp: { who: 'Dale', text: 'Hollow Pine. There\'s no Hollow Pine, kid. Not since \'59. The snow came down and in the ' +
            'morning the town just wasn\'t there. They built the dam over it after. Walt never would talk about it. ' +
            'You\'re hearing a prank. But write it down if it comes back.',
            choices: [{ text: 'I will. 73, Dale.', end: true, set: ['dale1', 'toldDale'] }] },
        quiet: { who: 'Dale', text: 'Keep at it. Walt always said the band gets strange after one. 73.',
            choices: [{ text: '73, Dale.', end: true, set: ['dale1'] }] },
    },
    dale2: {
        start: { who: 'Dale', text: 'Evening, kid. That weather of yours come back?',
            choices: [
                { text: 'Every hour. Near 6235. Can you swing your beam on it?', next: 'bear' },
                { text: 'Not yet.', next: 'later' },
            ] },
        bear: { who: 'Dale', text: 'Already did. Couldn\'t sleep last night, so I listened. Heard it plain at twenty past one. ' +
            'My beam peaked at {daleBearing} degrees. Draw that on Walt\'s map from my place and see where it crosses yours.',
            choices: [{ text: 'Thanks, Dale.', end: true, set: ['daleBear'] }] },
        later: { who: 'Dale', text: 'It\'s on at twenty past, I\'d bet. I\'ll be here till three.',
            choices: [{ text: 'Talk soon.', end: true }] },
    },
    dale3: {
        start: { who: 'Dale', text: 'Kid. My receiver\'s been doing something. A little girl\'s voice, way down under the noise. ' +
            'I turned it off. ...Walt had a sister, you know. He never said her name.',
            choices: [
                { text: 'I think her name is June.', next: 'june' },
                { text: 'Get some sleep, Dale.', end: true, set: ['dale3'] },
            ] },
        june: { who: 'Dale', text: 'June. ...Yeah. Yeah, maybe it was.', choices: [{ text: '73.', end: true, set: ['dale3'] }] },
    },
    dale4: {
        start: { who: 'Dale', text: 'Every clock in my shack stopped at twelve after three last night. Electric ones and the ' +
            'wind-up. Tell me you\'ve got an explanation.',
            choices: [{ text: 'Not yet. But I think something happens at 3:12.', end: true, set: ['dale4'] }] },
    },
    dale5: {
        start: { who: 'Dale', text: 'Whatever you\'re going to do tonight, kid, I\'m with you. I\'ve got a linear amplifier out ' +
            'in the barn. Say the word and I\'ll run it into the same line, so whoever you talk to hears you.',
            choices: [
                { text: 'Do it, Dale. Three o\'clock.', end: true, set: ['dale5', 'boost'] },
                { text: 'I have to do this myself.', end: true, set: ['dale5'] },
            ] },
    },
    rosa1: {
        start: { who: 'Rosa', text: 'Oh. Sorry, hon, habit. This is Rosa, at the Night Owl. Walt used to call his order in about ' +
            'now. Pie and coffee. You\'re the nephew? Come down some night. Pie\'s on me.',
            choices: [{ text: 'I will. Thanks, Rosa.', end: true, set: ['rosa1'] }] },
    },
    rosa2: {
        start: { who: 'Rosa', text: 'Rosa again. Funny thing. The jukebox played a weather report between songs tonight. ' +
            'Something about Hollow Pine. Mama had a friend up there, before. Wrote her letters till \'59.',
            choices: [{ text: 'I heard it too. It comes from the reservoir.', end: true, set: ['rosa2'] }] },
    },
    rosa3: {
        start: { who: 'Rosa', text: 'There\'s a girl in the radio by the coffee machine. Asking if anyone\'s there. My regulars ' +
            'left. ...You\'re listening too, aren\'t you?',
            choices: [
                { text: 'I am. Her name is June.', next: 'june' },
                { text: 'Turn it off, Rosa.', end: true, set: ['rosa3'] },
            ] },
        june: { who: 'Rosa', text: 'June. That was Mama\'s friend. June Albright. Oh, hon.', choices: [{ text: 'I know.', end: true, set: ['rosa3'] }] },
    },
    rosa4: {
        start: { who: 'Rosa', text: 'Every clock in the diner stopped. Twelve after three. Tell me that means something.',
            choices: [{ text: 'It\'s when the snow came. And there\'s a way out.', end: true, set: ['rosa4'] }] },
    },
    rosa5: {
        start: { who: 'Rosa', text: 'I\'m keeping the diner open tonight. All the lights on. Just in case anybody comes down off ' +
            'that mountain hungry.',
            choices: [{ text: 'Keep the coffee on.', end: true, set: ['rosa5'] }] },
    },
    june5: {
        start: { who: 'June', text: 'Someone\'s there! I can hear you! Who is this?',
            choices: [
                { text: 'My name doesn\'t matter. June, listen to me.', next: 'listen' },
                { text: 'Who is this?', next: 'who' },
            ] },
        who: { who: 'June', text: 'It\'s June! June Albright! Please, it\'s so cold —', choices: [{ text: 'June. Listen to me.', next: 'listen' }] },
        listen: { who: 'June', text: 'How do you know my name? The snow\'s glowing and it doesn\'t melt. Mister Harlan says ' +
            'everybody should stay in the church till morning.',
            choices: [
                { text: 'Stay inside. Stay in the church till it\'s over.', next: 'wrong' },
                { text: 'Get everyone up to Pinecrest Lookout. Now. Before 3:12.', next: 'right', need: 'lookout' },
                { text: 'It\'s going to be all right.', next: 'unsure' },
            ] },
        unsure: { who: 'June', text: 'You don\'t sound sure.', choices: [{ text: '...', next: 'listen' }] },
        wrong: { who: 'June', text: 'Okay. We\'ll stay in. Thank you, mister. It\'s getting so loud —', choices: [{ text: '[static]', end: true, set: ['wrongAdvice'] }] },
        right: { who: 'June', text: 'The lookout? Up the fire road? ...Walt? Is that you? You sound like Walt. Only older.',
            choices: [
                { text: 'No. I\'m his nephew. He made it, June. Go. Now.', end: true, set: ['warned', 'nephew'] },
                { text: 'Yes. It\'s me. Go.', end: true, set: ['warned'] },
            ] },
    },
};

export const ENDING = {
    title: 'Clear Skies',
    text: 'At 03:12 the band goes quiet. Dead air, for a long minute. Then, faint, on 6235: "This is KHPW, Hollow Pine, ' +
        'broadcasting from Pinecrest Lookout. Everyone accounted for. Weather: clear skies. And a thank-you to the ' +
        'stranger on the radio." In the morning there is a letter in Walt\'s mailbox, postmarked thirty years ago, ' +
        'from a June Albright. And the photograph on the desk has two children in it now.',
};
