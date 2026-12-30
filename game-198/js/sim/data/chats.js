// The small scenes: a word across the desk before a practical, and an evening spent on nothing in particular.

import { scenes } from './script.js';

const seat = (who, lines) => Object.fromEntries(lines.map((t, i) => [`seat:${who}:${i + 1}`, ['', `@bg class\n${t}`]]));

export const CHATS = scenes({
    ...seat('mari', [
        'mari.happy: Shove up, I\'ve got the good stool. Have you eaten? That wasn\'t a question, open your hand.',
        'mari: I\'ve put our names on the bench in icing. It\'ll come off. It might come off.',
        'mari.shy: You smell of string. It\'s nice! It\'s a *tidy* smell. I\'ll stop talking.',
        'mari: If I nod off, just tilt me the other way.',
    ]),
    ...seat('isolde', [
        'isolde: You may share the desk. The left half is yours. I have drawn a line.',
        'isolde: You have improved. I noticed, that is all. I notice everything; do not read into it.',
        'isolde.shy: I appear to have brought two pens. It is a coincidence.',
        'isolde.happy: The line seems to have been rubbed out. How careless of somebody.',
    ]),
    ...seat('tam', [
        'tam: Back row! Good choice. You can see everybody\'s mistakes from here.',
        'tam.happy: Bet you a toffee I can finish before the duchess. Bet you two I do it *wrong*.',
        'tam: I saved your seat. I put my boots on it. That\'s how you know it\'s serious.',
        'tam.shy: You always sit next to people. I mean. Just go on doing that.',
    ]),
    ...seat('odette', [
        'odette: How kind. People do so often take the desk by the radiator, and I am not one.',
        'odette.happy: I have sharpened you a pencil. I got rather interested, and it is now very short.',
        'odette: Do tell me if I hum. It will be something from an opera that has since burned down.',
        'odette.shy: I have been looking forward to this since last Monday. I have such a great deal of time to look forward *in*.',
    ]),

    'hang:mari:1': ['', `
        @bg bakery
        @music tender
        n: You find her icing a wedding cake at eleven at night, with her tongue between her teeth.
        mari: It's for the Hobbs girl. Third wedding. I do her a discount.
        ? "You'd like one yourself, one day?" >> mari+3
        > mari.shy: Cake or wedding? I'd want somebody else to do the cake.
        ? Hold the bag for her. >> mari+3
        > mari.happy: Squeeze! Not like that. It's icing, not a goose.
    `],
    'hang:mari:2': ['', `
        @bg market
        @music night
        n: Mari shops the way that other people box. The turnip man has already given up.
        mari.happy: Never pay the first price! It's *rude*. He'd worry about me.
        ? "Teach me how to do that." >> mari+3
        > mari: Rule one. Look at the carrot as if it's let you down.
        ? "I'd have just paid him." >> mari+2
        > mari: I know, love. That's why I'm carrying your purse.
    `],
    'hang:mari:3': ['', `
        @bg bakery
        @music tender
        n: Cinders has got into the raisins, and is asleep on top of the scales. She weighs, it turns out, exactly one scone.
        mari: I used to tell her everything, when I was small. She's dreadful at secrets. It all goes up the chimney.
        ? "What do you tell her now?" >> mari+4
        > mari.shy: Oh, you know. Prices. The weather. Mondays.
        ? Tell Cinders a secret of your own. >> mari+4
        > n: The salamander opens one eye, looks at you, looks at Mari, and turns pink.
    `],
    'hang:isolde:1': ['', `
        @bg library
        @music tender
        n: Isolde is correcting a library book. In pencil, in the margin, with references.
        isolde: He is *wrong* about the Third Dynasty. Somebody has to tell him.
        ? "What if he's dead?" >> isolde+3
        > isolde: Then he has no excuse. He has had plenty of time to think.
        ? Pass her the rubber. "You've missed a comma." >> isolde+4
        > isolde.shy: ...So I have. I believe that is the most attractive thing that anybody has said to me in a library.
        > isolde.shy: That is to say, *helpful*. The most helpful thing.
    `],
    'hang:isolde:2': ['', `
        @bg canal
        @music night
        n: She walks along the canal every night, at the same time, the same distance, and turns round at the same lamp post.
        isolde: It is exactly one mile. I find it settling.
        ? "What's past the lamp post?" >> isolde+4
        > n: She stops. She looks at the lamp post. She looks at the dark after it.
        > isolde.happy: Do you know, I have no idea.
        ? Walk with her, and say nothing at all. >> isolde+4
        > isolde.shy: You are very easy to be quiet with. It is not a small thing.
    `],
    'hang:isolde:3': ['', `
        @bg market
        @music night
        n: There is a man selling fried dough on a stick. Isolde regards it as she might regard a rival theory.
        isolde: There is no *plate*.
        ? "That's the point. Close your eyes." >> isolde+4
        > n: She has sugar on her spectacles. She has sugar on her *ribbon*. She buys another one, for purposes of comparison.
        ? "I'll fetch you a fork." >> isolde+3
        > isolde.shy: You would, too. You'd actually go and find one.
    `],
    'hang:tam:1': ['', `
        @bg roof
        @music tender
        tam.happy: Shh! Watch. Third window down. He's going to try the soufflé again.
        n: You watch. It rises. It rises! You are both holding on to each other's sleeves.
        @sfx fail
        tam: ...Every *Tuesday*.
        ? "He'll get there." >> tam+3
        > tam: Yeah. That's why I watch. One day he's going to, and somebody ought to be there to clap.
        ? Applaud anyway. >> tam+4
        > n: Three floors down, a man in an apron looks up, confused, and then takes a bow.
    `],
    'hang:tam:2': ['', `
        @bg gate
        @music night
        n: She is teaching you to get in through the classroom window. You are, so far, half in.
        tam: Lead with your knee! Your *other* knee!
        ? "Why don't you just use the door?" >> tam+3
        > tam: Doors have got people behind them, deciding. Windows just let you get on with it.
        ? Fall in, dragging her after you. >> tam+4
        > n: You land in a heap under the coats. It is some time before either of you can speak, and then it is only to say "radiator".
    `],
    'hang:tam:3': ['', `
        @bg market
        @music night
        n: A little kid has stopped to stare at the lute. Tam gets right down on the cobbles and hands it over.
        tam: Go on. Give it a wallop. That's how I started.
        n: The noise is unbelievable. Tam listens with her whole face, as if it were the best thing she has heard all year.
        ? "You'd make a good teacher." >> tam+4
        > tam.shy: Me? With a register? ...Would I, though?
        ? "I think it's out of tune now." >> tam+2
        > tam.happy: It was out of tune *before*. Now it's got character.
    `],
    'hang:odette:1': ['', `
        @bg glass
        @music tender
        n: Odette is teaching you to knit. That is, Odette is knitting, and you are tied to a chair.
        odette: I am so sorry. I cannot think how that happened. Do you see the end anywhere?
        ? "I'm quite comfortable, really." >> odette+4
        > odette.happy: You are very gallant. It suits you. It is rather the shape of a hat.
        ? Follow the wool back, one loop at a time. >> odette+3
        > n: It goes twice round the chaise, through the teapot, and ends in her hair. It takes most of the evening, and nobody hurries.
    `],
    'hang:odette:2': ['', `
        @bg canal
        @music night
        n: She is telling you who used to live in every house. She does it fondly, like somebody going through a box of buttons.
        odette: And there was a poet in that one. He wrote eleven odes to my neck. I thought it a little on the nose.
        ? "Were they any good?" >> odette+3
        > odette.happy: They were *appalling*. He rhymed "throat" with "goat". I have kept them all.
        ? "What will you say about me, one day?" >> odette+4
        > odette.sad: I'd rather not practise that one. If you don't mind.
        > n: She takes your arm, and holds it all the way home.
    `],
    'hang:odette:3': ['', `
        @bg library
        @music tender
        n: The history shelf has upset her. She has it open on her lap at a woodcut of a ball.
        odette.cross: They have said that nobody *laughed*! In my own century! We did nothing else! Prudence once laughed so hard that she put out a candle with her nose!
        ? "Write to them." >> odette+4
        > odette.happy: I shall write a *footnote*. I shall sign it "eyewitness".
        ? "Show me how you laughed." >> odette+4
        > n: She does. The librarian wakes up. It is very loud and there are fangs in it, and it is the best sound that has ever been in that room.
    `],
});
