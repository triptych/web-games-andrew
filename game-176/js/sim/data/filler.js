// DEAD AIR '89 — the rest of the band: stations that fill the dial between the story's.
// Each kind writes a script from the night's random generator, so every night sounds a little different.

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const MORSE = ['.-', '-...', '-.-.', '-..', '.', '..-.', '--.', '....', '..', '.---', '-.-', '.-..', '--', '-.', '---', '.--.', '--.-', '.-.', '...', '-', '..-', '...-', '.--', '-..-', '-.--', '--..'];

export const FILLER_KINDS = {
    wkts: {
        name: 'WKTS time signal', voice: 'numbers', power: 0.75, fixedF: 6000, always: true, chart: true,
        script: (r, night) => `At the tone, ${['five', 'six', 'seven', 'eight', 'nine'][night - 1]} hours ` +
            `${r.pick(['zero', 'ten', 'twenty', 'thirty'])} minutes coordinated universal time. Beep. Beep. Beep. ` +
            'This is radio station WKTS, Fort Kettle, Colorado. Beep. Beep. Beep.',
    },
    gospel: {
        name: 'The Gospel Hour', voice: 'preacher', power: 0.7, chart: true,
        script: (r) => [
            'Brothers and sisters, this is the Gospel Hour with Brother Amos Reed, coming to you from the Valley Tabernacle.',
            r.pick(['The night is long, but it is not forever.', 'Turn your dial to the light, friends.', 'He knows every sparrow, and He knows every station.']),
            r.pick(['Send a love offering to Box nine one nine, Kettle Falls.', 'Our choir will now sing Shall We Gather at the River.']),
            r.pick(['Somebody out there is listening who needs to hear this tonight.', 'Do not be afraid of the dark between the stations.']),
            'Amen. Amen.',
        ].join(' '),
    },
    numbers: {
        name: '(no call sign)', voice: 'numbers', power: 0.65,
        script: (r) => {
            const g = () => Array.from({ length: 5 }, () => NUM[r.int(0, 9)]).join(' ');
            return `Ready ready. ${g()}. ${g()}. ${g()}. Repeat. ${g()}. ${g()}. End of message.`;
        },
    },
    morse: {
        name: '(CW beacon)', voice: 'morse', power: 0.55,
        script: (r) => {
            const word = () => Array.from({ length: r.int(3, 5) }, () => MORSE[r.int(0, 25)]).join(' ');
            return `${word()} ${word()} ${word()} ${word()} ${word()} ${word()} ${word()} ${word()}`;
        },
    },
    news: {
        name: 'Radio Meridian', voice: 'announcer', power: 0.6, chart: true,
        script: (r) => [
            'This is Radio Meridian. The news, read by Martin Hale.',
            r.pick(['Crowds gathered again in Leipzig on Monday night.', 'Markets steadied today after Friday\'s fall in New York.', 'Talks continue in Geneva.']),
            r.pick(['Fishing boats are missing off Newfoundland after storms.', 'Scientists report an unusual aurora over the northern Rockies.', 'A satellite was lost on launch this morning.']),
            r.pick(['And in sport, the Series continues in California.', 'And the weather in the mountains: early snow.']),
            'Radio Meridian. The time is half past the hour.',
        ].join(' '),
    },
    callin: {
        name: 'Night Signals', voice: 'larry', power: 0.7, chart: true,
        script: (r) => [
            'You are listening to Night Signals. I am Larry Kordell. The lines are open.',
            r.pick(['Caller from Nevada, you are on the air.', 'We have Margaret in Spokane.', 'Go ahead, Idaho.']),
            r.pick(['I saw lights over the lake, Larry. Three of them, in a triangle.', 'My late husband calls me on the old phone every Thursday.', 'There is a road near my house that is not always there.']),
            r.pick(['Fascinating. Stay with us.', 'You are not alone, friend.', 'Write that down, folks.']),
            'Night Signals. Keep your dial in the dark.',
        ].join(' '),
    },
    music: {
        name: 'KXLR the Midnight Hour', voice: 'music', power: 0.65,
        script: (r) => Array.from({ length: 24 }, () => r.pick(['♪', '♫', '♪', '♩'])).join(' '),
    },
    fax: {
        name: 'Weather fax', voice: 'fax', power: 0.6,
        script: () => Array.from({ length: 18 }, () => '▤').join(' '),
    },
};

// The filler kinds a night gets, besides the time station. Frequencies are fixed per game seed (world.js).
export const FILLER_SET = ['gospel', 'numbers', 'morse', 'news', 'callin', 'music', 'fax'];
