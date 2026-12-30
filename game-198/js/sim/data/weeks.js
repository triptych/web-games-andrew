// The main story: the prologue, eight Monday classes, the exam, the roof, and the staff room in between.

import { scenes } from './script.js';

export const WEEKS_STORY = scenes({
    prologue: ['Undeliverable', `
        @bg depot
        @music day
        n: Every parcel in the city that cannot be delivered comes to this counter. So, five years ago, did you.
        n: A box hisses. You stamp it RETURN TO SENDER. It hisses in a hurt way.
        you: Sorry. I just work here.
        n: You have the knack. Everyone says so. You can hear what is in a parcel by holding it, and once you talked a cursed clock into stopping.
        n: But a knack is not a licence. Without a Mage's Certificate you may not cast for money, and the guilds pay a certified sorcerer more in a week than you see in a season.
        @bg bedsit
        @sfx knock
        grubb: Rent.
        you: It's Sunday tomorrow, Mrs Grubb.
        grubb: I like to give people something to look forward to.
        n: The cat under her arm looks at your saucepan, which is catching the roof, and then at you.
        grubb: That came for you. It's been opened, because I opened it.
        n: WICKMERE MUNICIPAL COLLEGE. EVENING CLASSES. *Sorcery, Certificate Level. Mondays, eight till late. Tea provided.*
        grubb: Eight weeks and an exam. My sister's boy did pottery there. He's got a kiln now.
        ? "I can't afford to fail."
        > grubb: Then don't. You'd be amazed how many people never think of that.
        ? "Do you think I could do it?"
        > grubb.happy: You talked my boiler round last winter. I'm not saying it's genius. I'm saying it's a boiler.
        @bg gate
        @music night
        n: So on Monday you come off shift with string burns on your fingers, eat something out of paper, and walk up the hill in the dark.
        n: Other people's windows are being turned down for the night. These ones are being lit.
    `],
    wk1: ['Week One: Five Chairs', `
        @bg class
        @music class
        n: Forty desks. Five people. Somebody has put out biscuits for forty.
        oddlot: Come in, come in, sit anywhere, there is a great deal of anywhere. I'm Professor Oddlot. I teach the day children too, so if I fall asleep, do carry on.
        mari.happy: Sorry! Sorry I'm late, the dough wouldn't... oh, there's hardly anyone here! I'm Marigold. Mari. Has everybody eaten?
        n: You find that you are holding a bun.
        isolde: It is four minutes past eight. Isolde Vane. I shall be sitting at the front, where the draught is.
        tam: Tam. I'm here because a judge told me to be. Is that window for show, or does it open?
        @sfx window
        n: The window opens from the outside.
        @hide tam
        odette: Good evening. Forgive the entrance. One must be *invited* in, and there was nobody at the door.
        oddlot: Miss Nightingale. Consider yourself invited for the term.
        odette.shy: How very kind. I have brought my own cup.
        @hide all
        oddlot: Now. Magic. It is not a force, whatever the day school says. It is a neighbour. So: three courtesies, and you will write them down.
        oddlot: You *ask*. You *pay*. You *thank*. Every accident I have ever swept up was somebody who left one out.
        n: Ask, pay, thank. You write it on your hand, because your notebook is a parcel label.
        oddlot.happy: Splendid. Runes tonight. Find a neighbour.
    `],
    wk2: ['Week Two: Something in the Urn', `
        @bg class
        @music class
        n: The tea urn is making a noise like a cat in a drainpipe. Mari has her sleeves up and her arm in it.
        mari: It's only cross. Somebody's been stirring it *backwards*. Who stirs backwards?
        tam: Is that bad?
        mari.cross: Is that BAD?
        oddlot: Miss Fenwick has just given my lecture, and with more feeling. Never stir against the clock after midnight. You will undo whatever you are making, and then you will begin on yourself.
        isolde: That is folklore.
        oddlot: That is my left eyebrow, Miss Vane. It took a year to come back.
        n: Against the clock, after midnight: never. You underline it.
        odette: I once knew a man who stirred his soup that way every night for a wager.
        tam.happy: What happened to him?
        odette: He became very young, and then there was a crib.
        n: Nobody is quite sure she is joking. She takes a biscuit and does not eat it, out of politeness.
        oddlot: Cauldrons, please. Two to a bench.
    `],
    wk3: ['Week Three: Permission', `
        @bg class
        @music class
        n: Tam is late. When she comes in, she sits on the back row with her hood up and does not make a joke.
        oddlot: Charms. The oldest school. A voice, a tune, and somebody on the other end of it. And that is the difficulty.
        oddlot: A charm without consent is a crime. Not a mistake; a crime. You may sing a door open. You may not sing a *person* open. Not for money, not for love, not for their own good.
        tam.cross: And if you didn't know you were doing it?
        n: It is very quiet. The lamp over her desk has started to sway in time with something.
        oddlot: Then you learn to know. That is what the class is for, Miss Rook. It is not a punishment. I would like you to consider that it might be a door.
        tam: ...Right.
        mari: Bun?
        tam: I'm not a...
        tam.shy: Yeah. All right. Thanks.
        n: Consent. You write it large, and find you have pressed hard enough to go through the label.
        oddlot.happy: Now then. Scales! Loudly! We are nowhere near a residential street.
    `],
    wk4: ['Week Four: The Man with the Hourglass', `
        @bg class
        @music class
        oddlot: A ward is a wall made of attention. And what does every wall need?
        isolde: A foundation.
        odette: A door.
        oddlot.happy: A door! Always leave a door. A ward with no way out is not protection. It is a prison with good intentions.
        n: A ward needs a door. Odette is looking at her hands.
        @sfx knock
        @hide all
        @music tense
        pell: Professor. I am sorry to interrupt. No, I am not. Pell, Board of Certification.
        pell: Five students. The Board heats this building, lights it, and pays you to be awake in it, for *five* students. At the day college we should call that a corridor.
        oddlot: They have jobs, Pell. That's what it's for.
        pell: Then let us be fair. Five candidates sit the Certificate in four weeks. If five pass, evening classes continue. If one fails, I turn off the lamps.
        pell: Good evening. Your urn is making a noise.
        @hide all
        @sfx door
        mari.cross: He can't do that! He can't, can he?
        isolde: He can. I know precisely what the Board can do.
        tam: So nobody fails. Easy. We've got one cook, one genius, one criminal, one dead lady and...
        n: They all turn and look at you.
        ? "...and me. Study group. Starting now." >> mari+2 isolde+2 tam+2 odette+2
        > odette.happy: Oh, a *society*! Shall there be minutes?
        ? "...and somebody who can get us free string." >> tam+3 mari+2 odette+2
        > tam.happy: There it is. That's the missing piece. I feel safe now.
        @bg market
        @cg group
        @music night
        n: You hold the first meeting in the night market, because it is warm there and nobody can afford two rooms.
        n: Isolde writes a timetable. Mari feeds it. Tam sets it to music. Odette takes minutes in a hand nobody has used for a century.
        n: It is past one when you get home, and for the first time in years you are sorry that the day is over.
    `],
    wk5: ['Week Five: Crossings Out', `
        @bg class
        @music class
        n: Isolde's desk is empty at eight. It is empty at four minutes past. Mari has started to look at the door instead of the board.
        @sfx door
        isolde.sad: I beg your pardon. There was... a letter. It is of no consequence.
        oddlot: Sit down, Miss Vane. You are just in time for mistakes.
        oddlot: You will all draw a bad rune. When you do, you will want to rub it out. Never. A rubbed rune is a wound with nobody's name on it. You put *one clean line* through it, and you beg its pardon.
        isolde: One line. So that anybody may still read what was there.
        oddlot: Just so. Good mages are not the ones with clean paper.
        n: She looks at him for a moment as if he had handed her something heavy, and then very carefully picks up her pen.
        tam: Mine's got nine lines through it.
        odette: Mine has a tea stain. I begged its pardon also.
        isolde.happy: ...Give it here. Both of you. Honestly.
    `],
    wk6: ['Week Six: Warm Hands', `
        @bg class
        @music class
        n: It has turned bitter. There is ice on the inside of the glass, and the Board has stopped sending coal.
        mari.sad: I'm fine. I'm just resting my eyes on the desk.
        oddlot: Miss Fenwick, when did you last eat something you hadn't sold?
        mari.shy: What day is it?
        oddlot: Then this is for you, and for everybody. Magic is paid for in *warmth*. Yours. Every spell comes out of your own fire. Never cast cold, and never cast hungry.
        oddlot: I have buried cleverer people than you who thought they could skip supper.
        n: Paid for in warmth. You write it, and then you put your coat round Mari, because it seems silly to write that down and not.
        @hide all
        odette.shy: I am afraid I am no use at that. I have not been warm since my own funeral. But I do have a great many shawls.
        tam.happy: Budge up, then. All of you. Oi, Vane, that means you.
        isolde.shy: This is not in the timetable.
        n: You do the whole practical in a heap round the stove, sharing one coat, one shawl and eleven buns.
    `],
    wk7: ['Week Seven: Three in the Morning', `
        @bg class
        @music class
        oddlot: Every tide has a turn. The sea has two a day. Magic has one. Does anybody know when?
        odette: Three in the morning.
        oddlot: And how do you know that, Miss Nightingale?
        odette: I have been awake for all of them.
        oddlot.happy: Three in the morning. What you begin before it, ebbs. What you begin after it, *grows*. So plant your spells late, and your arguments early.
        n: The tide turns at three. You have been up for a few of those yourself, lately. You had thought that it was just tiredness.
        @hide all
        tam: Two weeks.
        mari: Don't.
        tam: I'm only saying. Two weeks, then it's the big room and the hourglass man. And after that, no more Mondays.
        n: Nobody had said that part aloud.
        isolde: There is always the possibility of... correspondence.
        odette.sad: I have had a great many friends by correspondence. They write less and less, and then it is their grandchildren.
        ? "Then we'd better not stop." >> mari+2 isolde+2 tam+2 odette+2
        > mari.happy: Same table at the market. Every Monday. Certificate or not. *Promise.*
        ? "Let's pass first, and cry afterwards." >> isolde+3 tam+3 mari+1 odette+1
        > isolde.happy: That is the first sensible thing anybody has said this evening.
    `],
    wk8: ['Week Eight: The One Thing', `
        @bg class
        @music class
        n: The last Monday. Somebody has put out biscuits for five.
        oddlot: You will get questions on Friday about what a mage may do. So I shall finish with what a mage may not.
        oddlot: You may enchant a door, a kettle, a river. You may, with paperwork, enchant a king. The one thing you may never enchant is a *heart*. Not another's, and not your own.
        tam: What if yours is broken?
        oddlot: Then you have it honestly, and it will mend honestly. I've tried it the other way. I was twenty. I didn't feel a thing for six years, and I missed my sister's wedding, and I didn't mind.
        n: Nobody says anything. The lamps lean in.
        oddlot.happy: Well! That's the syllabus. You are the worst-slept class I have ever taught, and I would not swap you for the whole Royal Athenaeum.
        mari.shy: He's crying.
        oddlot: It is *chalk*. Wards, please. One last time.
    `],

    // ------------------------------------------------------------------ the exam
    exam: ['The Certificate', `
        @bg exam
        @music tense
        n: The Guildhall has a ceiling with the whole sky on it, and forty desks, and it has only lit five candles.
        n: You did a full shift today. You can still feel the stamp in your hand.
        pell: Candidates. One paper of theory. Four practicals. You may not confer. You may not weep on the parchment, as it affects the ink.
        @show mari.sad l
        @show tam c
        @show isolde r
        mari.sad: I can't remember anything. I can't remember what an *egg* is.
        isolde: You feed forty families before breakfast. This is one room.
        tam.happy: See you on the other side, night shift.
        odette: The night has always been kind to me. I have asked it to be kind to you.
        @hide all
        pell: You may turn over your papers.
    `],
    examend: ['Pens Down', `
        @bg exam
        @music tense
        @sfx bell
        pell: Pens down. Wands down. Miss Nightingale, *please* come down.
        n: He takes your papers without looking at you. He reads them standing up. The sand in the big glass runs, and runs, and stops.
    `],
    'result-pass': ['The Result', `
        @bg exam
        pell: Passed.
        n: Just that. It takes a moment to find out that he is talking to you.
        pell: A narrow door, but it is a door. Fenwick, passed. Vane, passed. Rook, passed, to the relief of the magistrate. Nightingale, passed, in a remarkable hand.
    `],
    'result-merit': ['The Result', `
        @bg exam
        pell: Passed. With merit.
        n: He turns your paper round so that you can see it. There is a small gold moon in the corner.
        pell: Fenwick, passed. Vane, passed. Rook, passed, to the relief of the magistrate. Nightingale, passed, in a remarkable hand.
    `],
    'result-distinction': ['The Result', `
        @bg exam
        pell: I have marked this paper twice, because I did not believe it the first time.
        pell.happy: Passed. With distinction. I have given four of those in twenty years. The other three had tutors.
        you: So did I. I had four.
        pell: Fenwick, passed. Vane, passed. Rook, passed, to the relief of the magistrate. Nightingale, passed, in a remarkable hand.
    `],
    saved: ['Five of Five', `
        @bg exam
        @cg certificate
        @music bright
        n: The seal is still warm. It has your name on it, spelled properly.
        pell: Five of five. It appears that I shall have to go on heating that building.
        @cg
        pell.happy: I did my own certificate at night, you know. I was a coalman. One tends not to mention it.
        @hide all
        mari.happy: WE DID IT!
        tam.happy: We DID it! Somebody hold my lute, I'm going to hug a duchess!
        isolde.shy: I am not a duch... oh, *very* well.
        odette.happy: Oh, I do wish I could faint. It used to be so easy.
    `],
    fail: ['The Result', `
        @bg exam
        pell: Not yet.
        n: You read it three times. It goes on saying it.
        pell: The other four have passed. I said that if one failed, I would turn off the lamps.
        @music tender
        mari.cross: Then un-pass me.
        isolde: And me. My paper was adequate. I should prefer to improve it.
        tam: I'm told I'm a repeat offender anyway.
        odette: I have waited two hundred years. I can certainly wait a week.
        @hide all
        n: He looks at the four of them for a long time. He turns the hourglass over.
        pell: There is a provision for one resit. Seven days. I have never been asked for it by four people who did not need it.
        pell: Do not waste them.
    `],
    resit: ['One More Week', `
        @bg class
        @music class
        oddlot: No lecture tonight. You know it all. What you want is practice, and supper.
        n: The other four have pushed the desks together. There is a timetable. It has your name at the top of every hour of it.
        isolde: You are not permitted to thank us. It is not on the schedule.
        mari: Soup first!
    `],

    // ------------------------------------------------------------------ the roof
    roof: ['Before Dawn', `
        @bg dawn
        @music bright
        n: The college has one key to the roof, and Professor Oddlot has accidentally left it in the door, with a cake.
        oddlot.happy: To the night shift! Long may they yawn!
        n: There is tea in the good cups. Below you the whole city is asleep, and for once you do not envy it.
        pell: I am here about the, ah. Offers. Three guilds telegraphed. They read the results as they came out.
        n: He gives you an envelope. The number inside is a wage. You count the noughts, and then you think of Mrs Grubb's face, and then of the counter at the depot, and a box that hissed.
        n: You will never have to stamp anything again.
        @hide all
        n: One by one the others drift to the wall to watch the edge of the sky. The stars are going out slowly, like windows.
        n: There is something you have been meaning to say. You have been meaning to say it for weeks.
    `],

    // ------------------------------------------------------------------ small things at home
    rentshort: ['Short', `
        @bg bedsit
        @music tense
        @sfx knock
        grubb: This is short.
        you: I know. I can...
        grubb: You can do my gutters, is what you can. Tonight. And you can eat this while you do it. It's soup. Don't look at me like that, it's *yesterday's*.
        n: You do the gutters. It is raining. The cat supervises.
    `],
});

// ------------------------------------------------------------------ the theory paper: everything Oddlot told you to write down
export const THEORY = [
    { week: 1, q: 'Name the three courtesies of magic.', a: ['Ask, pay, thank', 'Bow, speak, burn', 'Circle, candle, chalk'] },
    { week: 2, q: 'What must you never do to a brew after midnight?', a: ['Stir it against the clock', 'Add salt', 'Taste it standing up'] },
    { week: 3, q: 'What makes the difference between a charm and a crime?', a: ['Consent', 'The key it is sung in', 'Whether anybody paid'] },
    { week: 4, q: 'What must every ward be given?', a: ['A door', 'A name', 'A drop of blood'] },
    { week: 5, q: 'You have drawn a bad rune. What do you do?', a: ['Put one clean line through it and beg its pardon', 'Rub it out at once', 'Burn the page and start again'] },
    { week: 6, q: 'What is magic paid for with?', a: ['Your own warmth', 'Silver', 'Years off your life'] },
    { week: 7, q: 'When does the tide of magic turn?', a: ['Three in the morning', 'Midnight', 'The moment the sun rises'] },
    { week: 8, q: 'What may a mage never enchant?', a: ['A heart', 'A river', 'A king'] },
];

// what each girl does for you before her own paper, if you are close enough
export const BOONS = {
    runes: 'There is a line of violet ink on your cuff that was not there this morning. *One stroke at a time. I. V.*',
    brew: 'There is a bun in your pocket. It is still warm. Your hands stop shaking.',
    charm: 'From somewhere outside, on a roof, somebody is whistling the first four notes for you.',
    ward: 'Your scarf is grey, lumpy and hand-knitted, and nothing cold can get past it.',
};
