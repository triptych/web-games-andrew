// After the roof: whom you choose, and where you go. The text of an ending is a scene; the card under it is assembled
// from the partner, the grade and whether the five of you stayed together.

import { scenes } from './script.js';

export const ENDINGS_STORY = scenes({
    'confess:mari': ['Mari', `
        @bg dawn
        @music tender
        @show mari c
        mari: I should go. It's nearly four. I mean, it's nearly five. I've got the ovens.
        you: Mari. I know it's early. It's always early. I'd like to be there for it.
        mari.shy: What, for the *ovens*?
        you: For all of it. I want to be who you sit down with.
        mari.shy: ...
        mari.happy: You're holding a cake fork. You're saying that to me with a *cake fork*. Come here!
        @cg end-mari
        n: She smells of sugar and smoke. She is still laughing when she kisses you, so that you get mostly laugh.
        n: FENWICK & CO. hangs a brass moon in the window that spring. There are two sets of keys, and a small licensed salamander with opinions about sourdough.
        n: You are home by six every evening. She sleeps in on Sundays, and then on Mondays, and one day, astonishingly, on a Wednesday.
        n: You always get the heel of the loaf. You always give half of it back.
    `],
    'confess:isolde': ['Isolde', `
        @bg dawn
        @music tender
        @show isolde c
        isolde: The Athenaeum has written again. They saw my mark. They have found, on reflection, that they were hasty.
        you: Will you go?
        isolde: I have ruled a line through it.
        you: Isolde. I've got item three. I wrote it down, so I'd get it right, and then I lost the card. I love you. That's all that was on it.
        isolde.shy: That is... concise.
        isolde.shy: I had eleven drafts. Yours is better. I should like it entered in the record that yours is *better*.
        @cg end-isolde
        n: She takes off both gloves first. She is very thorough.
        n: VANE & PARTNER, RUNEWRIGHTS, has a view, and a desk with two chairs, neither of which matches. She teaches on Mondays now: girls of seventeen, who draw things that they are not ready for, and are allowed to.
        n: On the shelf, where the diploma used to be, there are three volumes of social history. He marries the governess. He says so on page *nine*.
        n: She had written to the author.
    `],
    'confess:tam': ['Tam', `
        @bg dawn
        @music tender
        @show tam c
        tam.happy: Licensed! Me! I can sing in the *bath*! I can sing in the magistrate's bath!
        you: What'll you do?
        tam: Dunno. Go somewhere. I always go somewhere. That's the... that's the thing I do.
        you: Can I ask you something first? You can say no. You can say stop, any time.
        tam.shy: ...You're doing it Oddlot's way.
        you: Would you like me to come with you?
        tam.shy: Yeah. *Yeah.* I would, actually. I'd really, really like that.
        @cg end-tam
        n: She jumps on you. There is a lute in it somewhere. It makes a chord.
        n: You see eleven cities that year from the wings, holding the hat. She asks every crowd before she starts: *can I sing to you?* And they roar it back, every night, and every night she looks round at you as if she can't believe it.
        n: You come home in the winter, to a flat with a front door. She uses it. Mostly.
        n: The one about string goes down very well. It does rhyme with ring. It always did.
    `],
    'confess:odette': ['Odette', `
        @bg dawn
        @music tender
        @show odette c
        odette: I must go in. It is ten to six.
        n: She has the page in her hand. They let her copy it out an hour ago: the daylight ward, in her lovely old writing. Her fingers are shaking too much to begin.
        odette.sad: Suppose that it isn't how I remember? I've been so fond of it.
        you: Then we'll look at it together, and be fond of the new one. I'd like to do that, Odette. Every one there is.
        odette.shy: You do know what you're asking? I'm not at all a *temporary* person.
        you: Ask, pay, thank. I'm asking.
        odette.shy: Then... yes. Oh, yes. Quickly, take my hand. Mind the corners.
        @cg end-odette
        n: The ward goes up round the two of you like the inside of a bell. She has left a door in it. And then the sun comes over the edge of the city, all the way, for the first time in a hundred and eighty-five years.
        n: Neither of you says anything for a long while. The birds go before it, just as she told you.
        odette.happy: It's *Tuesday*.
        n: The glasshouse has breakfast in it these days. There is electric toast. There is a very great deal of knitting.
        n: And there is time, whatever you have got of it, and she is paying attention to every bit.
    `],
    'confess:friends': ['The Night Shift', `
        @bg dawn
        @music bright
        n: You look at the four of them along the wall, arguing about whether it counts as breakfast.
        n: And what you find you want to say is not to one of them. It is to all of them, and it is only: *don't let this be the end of it.*
        tam: Oi! What are you doing over there, being *poetic*? There's one slice left, and the duchess is looking at it.
        isolde: I am *assessing* it.
        @cg friends
        mari.happy: Come here, you! Budge up, everyone! Hold on to somebody!
        n: So you do.
        n: Every Monday after that, at the same table in the night market, there are five stools. People who come late to magic hear about it, and turn up, shy, with parcel labels for notebooks. There is always a bun.
        n: Your heart is quite unenchanted, and your own. It is in no hurry. It is extremely well looked after.
    `],
    'confess:held': ['Next Term', `
        @bg exam
        pell: ...I am sorry. I find that I am. Not yet.
        n: You had thought it would feel like falling. But there are four people holding on to you, so it doesn't, much.
        @bg class
        @music class
        n: Pell does turn off the lamps. That is on Friday. By Monday, Mari has brought candles, Tam has opened the window from the outside, Odette has invited everybody in, and Isolde has found the regulation that says he can't.
        oddlot.happy: Ah! There you all are. Four assistants, and... yes. Your old desk's free. Shall we go again?
        n: Somebody puts a bun in front of you. Somebody straightens your pen. Somebody has their boots on your chair, saving it.
        n: *Ask. Pay. Thank.* You know it by heart now. It is only the rest that wants a little work.
    `],
});

export const JOB_LINES = {
    pass: ['The Lamplighters\' Guild', 'You take the Lamplighters\' offer: a good wage, a warm coat, and the whole city to keep lit. Mrs Grubb puts your certificate up in the hall and charges people to look at it.'],
    merit: ['The Argent Quill', 'You take the Argent Quill\'s offer: a brass nameplate, a corner office, and a desk that parcels are delivered *to*. The first one hisses at you. You ask it how it has been.'],
    distinction: ['The Aurelian Spire', 'You take the Aurelian Spire\'s offer, the most powerful guild there is, at a wage that you had to read twice. You buy Mrs Grubb a roof. You keep the saucepan.'],
    guild: ['The Night Shift, Guild of Five', 'You turn all three guilds down. That autumn a new brass plate goes up beside the bakery: THE NIGHT SHIFT. SORCERY, AFTER HOURS. Five partners, one salamander, and rates that ordinary people can pay. Within the year, the Spire is asking *you* for help.'],
    held: ['Wickmere Municipal College', 'You are still at the depot, for now. But the parcels have started to tell each other about you, and the hissing one has asked for you by name.'],
};

export const ENDING_LIST = [
    { id: 'mari', name: 'The Heel of the Loaf', cg: 'end-mari' }, { id: 'isolde', name: 'Two Chairs', cg: 'end-isolde' },
    { id: 'tam', name: 'Holding the Hat', cg: 'end-tam' }, { id: 'odette', name: 'All the Way Up', cg: 'end-odette' },
    { id: 'friends', name: 'Five Stools', cg: 'friends' }, { id: 'guild', name: 'The Night Shift', cg: 'group' }, { id: 'held', name: 'Next Term', cg: null },
];
