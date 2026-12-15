// MIDWAY MORTIS — every spoken line. Pure data: the sim picks lines by id, the UI shows the text, the audio
// plays audio/vo/<vo>.mp3. dev/audio/voices.mjs builds the ElevenLabs takes from this file.
//
// who: 'bleak' (Ringmaster Silas Bleak, the ghost who runs the machine) or 'zola' (Madame Zola, a lost soul).

const L = (vo, who, text, mood) => ({ vo, who, text, mood });

/** The opening, before the first show. */
export const INTRO = [
    L('z_intro1', 'zola', 'Psst. Over here, little light. Yes, you, with the lantern.'),
    L('z_intro2', 'zola', 'This was the Moonlit Midway once. Then Silas Bleak bought it, and nobody who rode his rides ever went home.'),
    L('z_intro3', 'zola', 'He keeps our souls in that machine of his. Every prize, every ticket, is one of us.'),
    L('z_intro4', 'zola', 'Stand your ground below the pusher. Break what falls, gather the tickets, and I will teach you a trick or two between shows.'),
    L('b_intro', 'bleak', 'Ladies and gentlemen, children of all ages! A fresh volunteer! Step right up... and stay forever!', 'grand'),
];

/** Bleak opens each show (index = wave number - 1). */
export const WAVE_INTRO = [
    L('b_w1', 'bleak', 'Opening night! Let us see how long the little lantern lasts.'),
    L('b_w2', 'bleak', 'Quack, quack! Hook a duck, win a funeral!'),
    L('b_w3', 'bleak', 'Send in the clowns! They are simply dying to meet you.'),
    L('b_w4', 'bleak', 'Pop goes your hope! Popcorn, balloons, the works!'),
    L('b_w5', 'bleak', 'Meet Big Top Teddy! He gives the warmest hugs. Crushing ones.', 'grand'),
    L('b_w6', 'bleak', 'Round and round the carousel goes. Where you stop, nobody knows!'),
    L('b_w7', 'bleak', 'All around the cobbler\'s bench... POP goes the jack!'),
    L('b_w8', 'bleak', 'Bumper cars! No brakes, no insurance, no survivors!'),
    L('b_w9', 'bleak', 'I see your future, child. It is very, very short.'),
    L('b_w10', 'bleak', 'Enough! The Ringmaster will perform the finale himself!', 'angry'),
];

/** Mid-show heckling, picked at random. */
export const TAUNTS = [
    L('b_t1', 'bleak', 'Step right up! Step right off!'),
    L('b_t2', 'bleak', 'Every ticket you hold is mine, you know.'),
    L('b_t3', 'bleak', 'Is that all? My grandmother pushed harder, and she is a ghost!'),
    L('b_t4', 'bleak', 'Win a prize! Lose your soul!'),
    L('b_t5', 'bleak', 'Keep running. The crowd adores a chase.'),
    L('b_t6', 'bleak', 'Tickets, tickets! You cannot take them with you!'),
    L('b_t7', 'bleak', 'Another coin in the slot... another fool on the floor.'),
    L('b_t8', 'bleak', 'Hurry, hurry! The show never ends!'),
];

/** Situational heckles. */
export const BARBS = {
    hurt: L('b_hurt', 'bleak', 'Ooh! That will leave a mark!'),
    low: L('b_low', 'bleak', 'Getting tired, lantern? Flicker, flicker...'),
    jackpot: L('b_jackpot', 'bleak', 'No, no, NO! That is MY jackpot!', 'angry'),
    death: L('b_death', 'bleak', 'And the crowd goes... silent. Again!', 'laugh'),
    clear1: L('b_clear1', 'bleak', 'Bah! Beginner\'s luck. The next show is worse.'),
    clear2: L('b_clear2', 'bleak', 'Intermission! Enjoy it while it lasts.'),
    clear3: L('b_clear3', 'bleak', 'Hmph. Somebody fetch me a bigger crank.'),
    bossTeddy: L('b_teddy_down', 'bleak', 'My Teddy! You popped my Teddy!', 'angry'),
    phase2: L('b_phase2', 'bleak', 'You dare heckle the Ringmaster?!', 'angry'),
    phase3: L('b_phase3', 'bleak', 'Then let us crank it to eleven! EVERYTHING MUST GO!', 'angry'),
    defeat: L('b_defeat', 'bleak', 'No... the show... must... go... on...', 'defeat'),
};

/** Madame Zola between shows (index = the wave just cleared - 1). */
export const ZOLA_SHOP = [
    L('z_s1', 'zola', 'You lived! Spend those tickets, dear. Every one I trade back sets a soul a little freer.'),
    L('z_s2', 'zola', 'Ducks, then. He always did love the duck pond. Try the juggling pins, they keep the little ones off you.'),
    L('z_s3', 'zola', 'Clowns. I never liked them either, even when I was alive.'),
    L('z_s4', 'zola', 'Something big is stirring in the machine. Something stuffed. Be ready.'),
    L('z_s5', 'zola', 'Teddy\'s stuffing is everywhere! Dozens of souls just slipped free. I heard them laugh.'),
    L('z_s6', 'zola', 'The carousel horses were real horses once. Be gentle. Well... be quick.'),
    L('z_s7', 'zola', 'He is getting nervous. When Silas gets nervous, he cheats.'),
    L('z_s8', 'zola', 'One more show, and then he will have to face you himself.'),
    L('z_s9', 'zola', 'This is it, little light. Whatever happens tonight... thank you.'),
];

export const ZOLA = {
    retry: L('z_retry', 'zola', 'Up you get. The show is not over until we say it is.'),
    shopTip: L('z_tip', 'zola', 'Tap a glowing charm to learn it. Each one leads to the next.'),
};

/** The ending, after Bleak falls. */
export const ENDING = [
    L('z_end1', 'zola', 'You did it. Listen... the music is stopping. And the gates are open.'),
    L('z_end2', 'zola', 'Look at them all, going home at last. Me too, I think.'),
    L('z_end3', 'zola', 'Go home, little light. And someday, come back when the rides are running. We will save you a seat.'),
];

export function allLines() {
    return [...INTRO, ...WAVE_INTRO, ...TAUNTS, ...Object.values(BARBS), ...ZOLA_SHOP, ...Object.values(ZOLA), ...ENDING];
}

export const SPEAKER = {
    bleak: { name: 'Ringmaster Bleak', color: '#b7ff6a', portrait: 'art/bleak.webp' },
    zola: { name: 'Madame Zola', color: '#ffc46b', portrait: 'art/zola.webp' },
};
