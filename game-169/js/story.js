// SUPERNOVA SQUADRON — the script. Every spoken line has a `vo` id; its clip is audio/vo/<vo>.mp3
// (dev/audio/voices.mjs builds the ElevenLabs takes from this file, so the words on screen and the
// words spoken can't drift apart).
//
// SCENES pause the game and play as a dialogue box with a big portrait (the story beats).
// COMMS are quick radio calls over the action: a small portrait, a line, no pause.

export const CAST = {
    pip: { name: 'PIP', full: 'Pip Pemberton', role: 'Mission Control, Starbase Sunny', color: '#38e0d0', por: { '': 'por-pip', worry: 'por-pip-worry', cheer: 'por-pip-cheer' } },
    vorgoth: { name: 'VORGOTH', full: 'Emperor Vorgoth the Unending', role: 'Tyrant of the Dread Moon', color: '#c94bff', por: { '': 'por-vorgoth' } },
    ann: { name: 'ANNOUNCER', color: '#ffd23f' },
};

const L = (who, vo, text, mood = '') => ({ who, vo, text, mood });

/** Story beats. Keys are looked up by main.js: intro, sector0..4, boss0..4, bossdown0..4, ending, gameover. */
export const SCENES = {
    intro: [
        L('pip', 'p_intro1', "Ace! Ace, can you hear me? It's Pip, down at Starbase Sunny mission control!"),
        L('vorgoth', 'v_intro1', 'Little sun. Little system. Little heroes. I am Vorgoth the Unending, and I will swallow your sun whole!'),
        L('pip', 'p_intro2', "His armada is heading straight for Big Sunny! If he eats our sun, the whole Sunshine System goes dark. You're the last fighter we've got. Let's light 'em up!", 'worry'),
    ],
    sector0: [L('pip', 'p_s1', 'Sector one, Sunny Orbit! Easy does it, Ace. Grab every power crystal you can!')],
    sector1: [L('pip', 'p_s2', 'Candy Nebula ahead! It looks yummy, but everything in there bites!')],
    sector2: [L('pip', 'p_s3', 'The Ice Rings of Glacius! Brr! Watch out for falling icicles!', 'worry')],
    sector3: [L('pip', 'p_s4', 'Scrapyard Belt. Junk, junk and more junk. And some of it shoots back!')],
    sector4: [
        L('pip', 'p_s5', 'This is it, Ace. The Dread Moon. Vorgoth\'s fortress. I believe in you!', 'worry'),
        L('vorgoth', 'v_lose4', 'So. You are stubborn. Then come to my moon, and meet your end.'),
    ],
    boss0: [L('vorgoth', 'v_b1', 'Crabbo! Pinch that pest out of my sky!')],
    boss1: [L('vorgoth', 'v_b2', 'Gobble! Eat him up. Leave no crumbs!')],
    boss2: [L('vorgoth', 'v_b3', 'Frost! Freeze that little ship solid!')],
    boss3: [L('vorgoth', 'v_b4', 'Junk-O-Tron! Crush him into scrap!')],
    boss4: [
        L('vorgoth', 'v_b5', 'Enough! I will deal with you myself!'),
        L('pip', 'p_boss2', 'Look at the size of that thing! Aim for the glowing bits!', 'worry'),
    ],
    bossdown0: [L('pip', 'p_bossdown1', 'Boss down! Boss DOWN! You\'re amazing, Ace!', 'cheer'), L('vorgoth', 'v_lose1', 'Bah! Crabbo was always soft in the middle.')],
    bossdown1: [L('pip', 'p_bossdown2', "Kaboom! That's how we do it in the Sunshine System!", 'cheer'), L('vorgoth', 'v_lose2', 'You will pay for that, pilot!')],
    bossdown2: [L('pip', 'p_bossdown3', 'Yes! Yes! YES! Mission control is going wild down here!', 'cheer'), L('vorgoth', 'v_lose3', 'Impossible! Nobody escapes the ice!')],
    bossdown3: [L('pip', 'p_halfway', 'One more sector, Ace. Just one more. You can do this!')],
    bossdown4: [L('vorgoth', 'v_defeat', 'Curse you, pilot! Curse your shiny little SUN! Noooo!'), L('pip', 'p_bossdown4', "He's going down! Vorgoth is going DOWN!", 'cheer')],
    ending: [
        L('pip', 'p_end1', "Ace... you did it. Big Sunny is safe. Everyone's cheering down here!", 'cheer'),
        L('pip', 'p_end2', "Come home, hero. There's a big party, and you're the guest of honor!", 'cheer'),
    ],
    gameover: [L('vorgoth', 'v_gameover', 'Ha ha ha! The sun is MINE!'), L('pip', 'p_gameover', "Ace... we're not done yet. Please, try again!", 'worry')],
};

/** Quick radio calls, keyed by what happened. One of the list is picked; each has a cooldown in main.js. */
export const COMMS = {
    boss: [L('pip', 'p_boss', 'Whoa, whoa, WHOA! Something HUGE is coming in!', 'worry')],
    powerup: [L('pip', 'p_powerup', 'Power up!')],
    maxpower: [L('pip', 'p_maxpower', 'Maximum power! Go go go!', 'cheer')],
    shield: [L('pip', 'p_shield', 'Shields restored!')],
    wingman: [L('pip', 'p_wingman', 'Wingman drone, online!')],
    magnet: [L('pip', 'p_magnet', "Magnet! Everything's coming to you!")],
    rapid: [L('pip', 'p_rapid', 'Rapid fire!')],
    hurt: [L('pip', 'p_hurt1', 'Ouch! Careful, Ace!', 'worry'), L('pip', 'p_hurt2', 'Your shields are taking a beating!', 'worry')],
    lowhp: [L('pip', 'p_lowhp', "Shields critical! One more hit and you're toast!", 'worry')],
    lifelost: [L('pip', 'p_lifelost', 'Ace! No! Okay, okay, launching a new ship!', 'worry')],
    combo: [L('pip', 'p_combo', 'What a combo!', 'cheer'), L('pip', 'p_combo2', "You're on fire!", 'cheer')],
    novaready: [L('pip', 'p_nova_ready', 'Supernova is charged! Hit it!')],
    nova: [L('pip', 'p_nova', "Supernova! Light 'em up!", 'cheer')],
    bomb: [L('pip', 'p_bomb', 'Bomb away!')],
    waveclear: [L('pip', 'p_wave_clear', 'Wave clear! Nice flying!', 'cheer')],
    perfect: [L('pip', 'p_wave_clear2', 'Perfect wave! Not a single one got away!', 'cheer')],
    '1up': [L('pip', 'p_1up', 'Extra ship! Woohoo!', 'cheer')],
    continue: [L('pip', 'p_continue', "That's the spirit! Back in the fight!", 'cheer')],
    elites: [L('pip', 'p_elite', "Crescent Aces! Vorgoth's best pilots! Stay sharp!", 'worry')],
    swarm: [L('pip', 'p_swarm', 'Uh oh, here comes a whole swarm!', 'worry')],
    phase: [L('vorgoth', 'v_final2', 'You dare to wound me? Feel the darkness!')],
    vhurt: [L('vorgoth', 'v_final_hurt', 'No! NO! This cannot be!')],
};

/** The announcer's call-outs: big words on screen and a voice. */
export const CALLS = {
    go: L('ann', 'a_go', 'Ready? Go!'),
    wave: L('ann', 'a_wave', 'Wave clear!'),
    perfect: L('ann', 'a_perfect', 'Perfect!'),
    warning: L('ann', 'a_warning', 'Warning! Boss approaching!'),
    nova: L('ann', 'a_nova', 'Supernova!'),
    stage: L('ann', 'a_stage', 'Stage clear!'),
    combo: L('ann', 'a_combo', 'Combo!'),
    maxpower: L('ann', 'a_maxpower', 'Maximum power!'),
    '1up': L('ann', 'a_1up', 'Extra ship!'),
    gameover: L('ann', 'a_gameover', 'Game over!'),
    victory: L('ann', 'a_victory', 'Mission complete!'),
    continue: L('ann', 'a_continue', 'Continue?'),
};

/** Every spoken line once, in script order (the voice takes and the tests use this). */
export function allLines() {
    const out = [], seen = new Set();
    const add = (l) => { if (!seen.has(l.vo)) { seen.add(l.vo); out.push(l); } };
    for (const s of Object.values(SCENES)) s.forEach(add);
    for (const c of Object.values(COMMS)) c.forEach(add);
    Object.values(CALLS).forEach(add);
    return out;
}
