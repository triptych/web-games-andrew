// Friday study dates: four for each girl, in order, then quieter ones that repeat. Each ends at her subject's mini-game.

import { scenes } from './script.js';

export const DATES = scenes({
    // ================================================================== Mari
    'date:mari:1': ['Flour', `
        @bg bakery
        @music tender
        n: The Fenwick bakery at ten at night is the warmest place in the city. Mari has cleared a corner of the table by moving the flour to every other corner.
        mari.happy: You came! Sit, sit. Not there, that's rising.
        mari: So. Brewing's just baking where you're allowed to swear. You get it hot, you put things in, you don't *panic*.
        n: Something in the oven coughs.
        mari.shy: That's Cinders. She's a salamander. Great-gran took her in. Three generations of bread off that one little fire.
        mari: Only the law's changed. Bound fire needs a certificate now, or the Guild comes and... collects.
        n: You hold your hand near the oven door, the way you would with a parcel. There is something very old in there, and it is not hissing. It is wheezing.
        ? "She sounds tired." >> mari+6
        > mari.sad: ...Most people say she sounds dangerous.
        > mari: You heard that through the *door*?
        ? "She sounds hungry." >> mari+4
        > mari.happy: Ha! She's a Fenwick, then.
        ? "Is it safe to sit here?" >> mari+1
        > mari: Safest seat in the house. She only ever burned one person and he was from the council.
        mari.happy: Right. Aprons. I'm going to teach you to pour.
    `],
    'date:mari:2': ['Four in the Morning', `
        @bg bakery
        @music tender
        n: You are half way through a recipe when you notice that Mari has stopped talking. This has never happened before.
        n: She is asleep standing up, with her cheek against a sack of rye.
        mari.shy: I'm awake! I was just listening to the flour.
        you: When do you sleep?
        mari: Oh, Sundays. A bit. Gran did it till she was seventy, and Mum till her hands went. It's only getting up at four. It's only every day.
        mari.sad: If I stop, it stops. That's all. People think it's lovely, a family shop. It's a lovely great *stone* and you're holding it up.
        ? Take the peel out of her hands. "Show me how. I'll do this batch." >> mari+6
        > n: You burn six and drop two. She laughs until she has to sit down, and then, sitting down, she sleeps, for forty whole minutes, while you guard the buns.
        > mari.shy: Nobody's ever done a batch for me before. They were *terrible*. Thank you.
        ? "You're allowed to be tired, you know." >> mari+5
        > mari.sad: Am I? Who do I ask?
        > n: But she leans on your shoulder while she says it, and does not move for quite a long time.
        ? "Have you thought about hiring someone?" >> mari+2
        > mari: With what, raisins?
        mari: Come on, then. Cauldron. Before I drift off and you have to explain me to the milkman.
    `],
    'date:mari:3': ['Cinders', `
        @bg bakery
        @music tense
        n: You know something is wrong from the street. There is frost on the bakery window.
        mari.sad: She went out. Just now, she just... I only turned round to get the salt. She's never gone *out*.
        n: The oven is dark. At the back there is a small grey shape, curled up like a dead leaf.
        mari.sad: I've put everything in. Coal, and brandy, and Gran's good chair. I don't know what else to give her.
        n: *You ask. You pay. You thank.* And it is paid for in warmth. You wrote it on your hand.
        ? "Not coal. Us. Give me your hands." >> mari+7
        > n: You reach in together, up to the elbows, into the cold ash. And you ask.
        ? "Has anybody ever thanked her?" >> mari+7
        > mari: ...A hundred years of bread. No. I don't think anyone ever *said*.
        > n: So she says it. She says all of it, with her sleeves in the ash, and you hold her other hand.
        @cg mari
        @music tender
        n: A long breath. A spark. And then the smallest, crossest, brightest thing you have ever seen climbs out into Mari's hands and sneezes.
        mari.happy: Oh, there you are. There you are, you *awful* old lady.
        n: She is crying and laughing and gold all down one side. She looks up at you, and she does not say anything, and Mari always says something.
        @cg
        mari.shy: You've got ash on your... no. I'll get it.
        n: It takes her much longer than ash usually takes.
    `],
    'date:mari:4': ['The Heel of the Loaf', `
        @bg canal
        @music tender
        n: For once Mari has shut the shop. She has put up a sign. It says SHUT, and under that, SORRY, and under that, BACK SOON, and under that, SORRY.
        mari: I thought we'd study outside. And then I thought we wouldn't, actually. Study.
        n: She has brought one loaf. She tears it, and gives you the heel, the end piece, all crust.
        mari.shy: In our family you give that to... it's the best bit. You don't give it to customers. Mum used to save it for Dad.
        mari.sad: I look after people. It's what I'm for. And I've been lying awake, when I should be asleep, thinking: when they're all fed, who'd I want to sit down with?
        ? "Me, I hope." >> mari+7
        > mari.shy: ...Yeah. You. You great *lump*.
        ? Give her back half of the crust. >> mari+7
        > mari.shy: You're not supposed to... nobody ever gives it *back*.
        > n: She eats it very slowly, looking at the water, with your coat round both of you.
        ? "You'll always have the shop." >> mari+1
        > mari: Yeah. There's always the shop.
        n: The snow comes down on the canal and goes out, flake by flake, like sparks the wrong way up.
        mari.happy: Right. One recipe. Just one! I brought the little cauldron. Of *course* I brought the little cauldron.
    `],
    'date:mari:again': ['A Warm Corner', `
        @bg bakery
        @music tender
        n: There is a stool by the oven that is yours now. It has a cushion on it, and nobody has said anything about the cushion.
        mari.happy: Cinders has been asking for you. She did a little smoke ring. It was mostly heart shaped.
        ? "What are we making?" >> mari+3
        > mari: A mess, and then supper.
        ? "Sit down. I'll put the kettle on." >> mari+5
        > mari.shy: You know where everything *is*. I like that you know where everything is.
    `],

    // ================================================================== Isolde
    'date:isolde:1': ['One Chair', `
        @bg study
        @music tender
        isolde: You are punctual. Good. You may have the chair.
        you: Where will you sit?
        isolde: I had not reached that part of the plan.
        n: She sits on a stack of ledgers with her back perfectly straight. Every wall is paper, and every paper is a rune, and every rune is better than anything on Oddlot's board.
        isolde: Runes are not drawings. They are *decisions*. You make the stroke or you do not. A hesitant line is a lie.
        n: Among the papers there is a pale square where something in a frame has been taken down.
        ? "You did all these by hand?" >> isolde+4
        > isolde.shy: It passes the time. One must do something with... evenings.
        ? "What used to hang there?" >> isolde+5
        > isolde: A diploma. I was told that it would be more accurate to take it down.
        > n: She straightens a pen that was already straight.
        ? "Do you ever draw anything for fun?" >> isolde+3
        > isolde: I do not follow the question.
        isolde: Attend. I shall show you a stroke, and you will show it back to me. And you will *not* apologise to the pen.
    `],
    'date:isolde:2': ['Volume Two', `
        @bg study
        @music tender
        n: You move a ledger to sit down, and something slides out from under it. There is a duke on the cover. The duke has mislaid most of his shirt.
        isolde.shy: That is a work of social history.
        n: *The Duke of Thornmere, Volume Two.* It falls open by itself at a page that has clearly been social-historied a great many times.
        isolde.cross: If you tell Rook, I shall have you transcribed.
        ? "Does he marry the governess?" >> isolde+6
        > isolde.shy: ...Not until the third volume. I have not been able to... it is eighteen coins. It's of no consequence.
        > isolde: He is very foolish. He could simply *say* it. Four hundred pages, and he stands about in the rain.
        ? Read it aloud, in the Duke's voice. >> isolde+7
        > n: You do the duke. You do the governess. You do the horse. Isolde Vane puts both hands over her face, and her shoulders shake, and it dawns on you that she is laughing.
        > isolde.happy: The horse has never had *lines* before.
        ? "I won't tell a soul." >> isolde+4
        > isolde: Thank you. It is a small thing. One becomes protective of small things, when they are what is left.
        isolde: At the Athenaeum I had a room with a view and nobody to speak to in it. This has the stationer's drains. And yet.
        isolde.shy: And yet. Runes!
    `],
    'date:isolde:3': ['What Happened at the Athenaeum', `
        @bg study
        @music tense
        n: The rain is coming in sideways. Isolde has a letter in her hand with a very good seal on it, and she is not reading it so hard that you can hear it.
        isolde.sad: They will have me back. The Royal Athenaeum. If I will sign that it was my error.
        you: Was it?
        isolde.sad: There was a girl in my year. Seventeen. She drew a summoning she wasn't ready for, and half the east wing went into the lake. She would never have worked again. I was the best they had. I thought they could *afford* to forgive me.
        isolde: So I said it was mine. And they could not afford it at all.
        n: It comes out quite level, like something that she has copied many times in a fair hand.
        ? "It was brave. It was also not fair. Both." >> isolde+7
        > isolde.sad: Nobody has ever said *both*.
        ? "One clean line through it. So anybody can read what was there." >> isolde+8
        > isolde.shy: ...That is Oddlot's. You wrote that *down*.
        > n: She takes the letter with the very good seal, and lays it on the desk, and rules one line across it from corner to corner.
        @sfx crash
        @cg isolde
        @music tender
        n: And then the window blows in, and forty weeks of perfect paper gets up and *flies*.
        n: She makes one grab, and upsets the ink. All of the ink. She sits down in the middle of it, and there is violet on her nose, and she starts to laugh and cannot stop.
        isolde.happy: They're all out of *order*! Oh, look at them! They're so much better!
        @cg
        n: It takes until two to pick them up. Neither of you is trying very hard.
        isolde.shy: You have a... there is ink on you. I believe that I have... it is my handprint. I do beg your pardon.
        n: You do not wash that shirt.
    `],
    'date:isolde:4': ['A Second Chair', `
        @bg study
        @music tender
        n: There is a second chair.
        n: It is a plain one, and does not match, and it has been placed at the desk with what you suspect was a ruler.
        isolde: It was on offer. It is a purely practical chair.
        isolde.shy: I have prepared some remarks.
        n: She has. There are cards.
        isolde.shy: "Item one. I have been, on the whole, alone, and I had come to think that I was good at it. Item two. I find that I listen for the stairs on Fridays. Item three."
        n: She looks at item three for a while. Then she puts the cards down.
        isolde.shy: The Duke stands in the rain for four hundred pages. I always thought him such an *idiot*.
        ? "Item three," you say. "Yes." >> isolde+8
        > isolde.shy: You haven't heard it.
        > you: Is it the same as mine?
        > isolde.shy: ...I imagine that it is, yes.
        ? Hold out your hand, across the desk. >> isolde+7
        > n: She looks at it as if it were a very difficult rune. Then she takes off her glove, finger by finger, and makes the stroke.
        ? "It's a nice chair." >> isolde+2
        > isolde: It is, isn't it. Yes. Well. It was on offer.
        isolde.happy: Now sit in it. We have work to do, and I should like, for once, to do it *badly*.
    `],
    'date:isolde:again': ['Two Chairs', `
        @bg study
        @music tender
        n: Your chair has acquired a cushion. There is a label on it, in a beautiful hand: *Cushion.*
        isolde.happy: You are four minutes early. I have been ready for eleven.
        ? "Read me the next chapter first." >> isolde+5
        > isolde.shy: I have been practising the horse.
        ? "Tell me I'm improving." >> isolde+3
        > isolde: Your left-hand strokes no longer make me want to lie down.
    `],

    // ================================================================== Tam
    'date:tam:1': ['The Way Up', `
        @bg roof
        @music tender
        tam.happy: You used the *stairs*? There's stairs?
        n: The hideout is a rug, six lanterns, somebody's washing and the entire city. Tam is sitting on the edge of it as if it were a kerb.
        tam: Best room in town. No rent, no neighbours, and if you don't like the company you can always leave quickly. In one direction.
        tam: So, singing. It's not about being good. It's about *meaning* it. People can smell a fib in a tune.
        n: She plays you three notes, and every lantern leans towards her. She stops at once and slaps her hand flat on the strings.
        tam.sad: See, that. That's what they had me up for. I didn't do anything. I just... sang. And then the whole of Tanner Street gave me their shoes.
        ? "Their *shoes*?" >> tam+4
        > tam.happy: Forty-one pairs! I gave them back. It took all *day*. There was a fella crying over a clog.
        ? "That must have been frightening." >> tam+6
        > tam: ...Nobody asks that. They ask how much I got for the shoes.
        ? "Do you think you could do it to me?" >> tam+1
        > tam.cross: Don't. Not even as a joke. I'd never know if you meant anything again.
        tam.happy: Anyway! Lesson one. Loosen your shoulders. No, that's your ears. *Shoulders.*
    `],
    'date:tam:2': ['Busking', `
        @bg market
        @music night
        tam: Field work. You're going to hold the hat.
        n: She is not allowed to sing in public, so she just plays, plain wood and wire, no magic in it at all. She is very, very good. Hardly anybody stops.
        tam.happy: Four coins and a button! It's a nice button.
        n: She says it lightly. She says everything lightly. A man goes past and says, not quietly, that he had thought that the magistrate had dealt with her.
        tam.cross: ...
        tam.happy: So! Pie?
        ? "You don't have to do the joke with me." >> tam+7
        > tam.sad: Then I've got nothing in my hands, have I?
        > n: You give her the hat to hold. It seems to help.
        ? Stand up on the fountain and sing, terribly. >> tam+7
        > n: You have a voice like a gate. You give them all six verses. People stop. People *throw* things, and some of them are money.
        > tam.happy: That was the worst thing I've ever heard, do it AGAIN.
        ? Go after the man. >> tam+2
        > tam: Leave it. Leave it! If I'm near a fight, it's *my* fight. You can go home after. I can't.
        tam.shy: Hey. Thanks for... hat duty. Come up the roof. I'll teach you a real one.
    `],
    'date:tam:3': ["The Song She Doesn't Do", `
        @bg roof
        @music tender
        n: No lanterns tonight. She is sitting in the dark with the lute across her knees, not playing it.
        tam.sad: Judge's man came round. If I fail, they take my voice. They've got a jar for it. It's quite a small jar.
        tam: I've been thinking, maybe that's all right. Maybe then I'd know. If somebody stayed, I'd know it wasn't *me doing it*.
        n: There it is. You had wondered what was under all the jokes, and it is that.
        ? "I liked you at the window. You hadn't sung a note." >> tam+8
        > tam.shy: You... I fell on the *radiator*.
        > you: I know. I was there.
        ? "Then ask me. Oddlot's way. Ask first." >> tam+8
        > tam: ...What, just ask?
        > tam.shy: Can I... would you like me to sing you something? You can say no. You can say stop. Any time.
        > you: Yes. I'd like that.
        tam.shy: Okay. Okay. Don't look at me, I'll go all funny.
        @cg tam
        n: It is a small song about somebody's mother's kitchen. There are no tricks in it. And one by one, all over the city, small lights lift off the windowsills and come up to listen.
        n: Nothing tugs at you. Nobody takes your shoes. You just stay where you are, because it is where you want to be.
        @cg
        tam.shy: ...You're still here.
        you: You didn't do anything.
        tam.happy: I *didn't*, did I? I didn't do a thing!
    `],
    'date:tam:4': ['Pavement', `
        @bg canal
        @music tender
        n: She is waiting for you on the bridge. On the actual ground. She looks as if she is not sure where people put their hands down here.
        tam: I walked. Along the road! People have *front doors*. Who knew?
        tam: I've got this rule, right? Pavement's for people with plans. If you've not got a plan, nobody can take it off you.
        tam.shy: Only I've gone and got one. It's really annoying. It's got you in it.
        ? "What do I do, in the plan?" >> tam+7
        > tam.shy: You hold the hat. And you're there after. That's, um. That's the whole plan. It's mostly *after*.
        ? Kiss her on the cheek. "Can I?" first. >> tam+8
        > tam.shy: You *asked*. Nobody ever... yeah. Yeah, you can.
        > n: For once in her life Tamsin Rook has nothing whatever to say. It lasts almost a minute.
        ? "I'm not much good at plans either." >> tam+3
        > tam: Yeah, but you turn up, don't you? Every time. That's worse. That's *better*.
        n: Under the bridge somebody on a narrowboat is playing a mouth organ, badly. She starts to tap it out on your sleeve.
        tam.happy: Come on, study buddy. Sing me the scale. The whole canal's asleep, and I want to wake up the *ducks*.
    `],
    'date:tam:again': ['Same Roof', `
        @bg roof
        @music tender
        n: There is a second cushion on the rug, and a sign on the skylight that says STAIRS THIS WAY, for you.
        tam.happy: Oi oi! I wrote you a tune. It's about string. Don't read into it.
        ? "Play it." >> tam+5
        > n: It is not about string.
        ? "Does it rhyme string with ring?" >> tam+4
        > tam.shy: It does NOT. It... give me that. Give me that, it's a first draft.
    `],

    // ================================================================== Odette
    'date:odette:1': ['Visiting Hours', `
        @bg glass
        @music tender
        n: The glasshouse is at the back of the old cemetery. There is a bell pull, a boot scraper, and a card: *Miss O. Nightingale. After Dusk.*
        odette.happy: You found it! Do come in. I so rarely get to be the one who says it.
        n: There is tea for one, and one empty cup, set out so exactly that you know that it has been set out before, on other evenings, for nobody.
        odette: I shall teach you wards. I am something of an authority. I have been on the wrong side of a great many.
        odette: People will tell you that a ward is a wall. I can tell you what it is like to stand outside one, in the snow, looking at a supper.
        ? "I'm glad you were invited in, at the college." >> odette+6
        > odette.shy: I had stood by that gate for three terms before I came through it. One gets out of the way of being expected.
        ? "Did you used to have a lot of visitors?" >> odette+4
        > odette: Oh, heaps. They get old, you know. It is nobody's fault.
        ? "Is that a scarf?" >> odette+3
        > odette.shy: It is a sock. It has rather got away from me.
        odette.happy: Now. The first thing is to find where the moon is getting in, and to be polite to it.
    `],
    'date:odette:2': ['The Modern World', `
        @bg market
        @music night
        n: Odette would like to see the modern world, and has made a list. It has things on it such as *electric toast* and *a zip*.
        odette.happy: It goes *up*! And then it goes *down*! Whoever thought of it must be so proud!
        n: She has done the zip on your coat eleven times. A small crowd is enjoying it nearly as much as she is.
        odette: In my day one had forty buttons and a maid called Prudence.
        n: At the edge of the square there is a stall that sells picture postcards. She stops. They are nearly all the same picture: the sea, with the sun coming up.
        odette.sad: They have got the colour wrong, I think. I think that it was pinker. I used to be quite sure.
        ? Buy her the postcard. "Tell me what's wrong with it." >> odette+7 coins-2
        > n: She tells you. It takes an hour. Pink underneath, and then a line like the edge of a peach, and the birds go *before* it, not after.
        > odette.shy: I have not said that aloud since the year of the comet. I was afraid that I should find it was gone.
        ? "How long has it been?" >> odette+5
        > odette: A hundred and eighty-five years. It was a Tuesday. If I had known, I should have paid more attention.
        ? "We could find you a better picture." >> odette+3
        > odette: You are kind. But it isn't really a thing that keeps in a picture.
        odette: That is why I came to night school, you know. There is a ward, in the old books. A *daylight* ward. One needs a certificate even to be shown the page.
        odette.happy: So! I have to pass. And therefore you do too, for I should hate to do it without you. Home, and candles!
    `],
    'date:odette:3': ['A Waltz, Somewhat Out of Date', `
        @bg glass
        @music tender
        n: The tea table has been pushed back. There is a gramophone. Odette is without her shawl, and is standing very upright, like somebody at the edge of cold water.
        odette.shy: I thought that perhaps... wards are all footwork, really. One keeps a distance, and one minds the corners. It is exactly like a waltz.
        odette.shy: That isn't true. I just wanted to ask you to dance, and I had two hundred years to think of an excuse, and that was the best one.
        ? "You didn't need one." >> odette+7
        > odette.shy: Oh.
        ? Bow, as low as you can. "Miss Nightingale." >> odette+8
        > odette.happy: Oh, that is *dreadful*. Your elbow! Prudence would have had you out of the house. Do it again.
        @cg odette
        n: She dances the way that other people remember. The candles come off their sticks and follow her. You count under your breath, and then you find that you have stopped counting.
        n: Her hands are as cold as the glass. After a while, they are not.
        odette.shy: You're warm. I had forgotten that it... comes off on one.
        @cg
        odette.sad: I ought to say this, it's only honest. They all go, you see. Everybody does, and I stay, and I mind the grave. I had decided not to do it any more. I had *decided*.
        ? "Always leave a door. You said that." >> odette+8
        > odette.sad: I did. I said that in front of *everyone*.
        > odette.shy: How very inconvenient of me.
        ? "Then dance now, and mind about it later." >> odette+6
        > odette.happy: That is precisely what Prudence would have said. She ran off with a balloonist.
    `],
    'date:odette:4': ['The Edge of the Morning', `
        @bg roof
        @music tender
        n: She asked you to bring her somewhere high. Tam has lent you the roof, and has been unusually quiet about it.
        odette: There is a moment. About ten to six. It's quite safe, if one is quick. The sky goes the colour of the inside of a shell, and then I have to go in.
        odette: I've watched ten minutes of every morning for a hundred and eighty-five years. I have never seen how it *ends*.
        n: The edge of the city goes pale. You can feel her counting.
        odette.shy: I used to think that it was the sun I missed. But I've been thinking about who I should like to be standing next to. And I find that I had it the wrong way about.
        ? "Next to you. Whatever the light's doing." >> odette+8
        > odette.shy: You must not say things like that at ten to six. I haven't *time* to faint.
        ? Hold up your coat, to give her one more minute. >> odette+8
        > n: You stand between her and the whole of the east with your arms out like washing. She looks over your shoulder, on tiptoe, for one minute that she has never had before.
        > odette.happy: It *is* pinker. I was right. Oh, I was right!
        ? "You'll see it. You're going to pass." >> odette+4
        > odette: Do you know, I believe that I am.
        n: Then you run, both of you, laughing, down four flights of stairs and across the grass, with your coat over her head and the morning right behind you.
        odette.happy: Safe! Shut the curtains! Now, since we're both so very awake... shall we work?
    `],
    'date:odette:again': ['After Dusk', `
        @bg glass
        @music tender
        n: There are two cups out. The second one has your name on the bottom in tiny gold letters. It must have taken her days.
        odette.happy: I have finished the sock! It is a blanket. I have decided to be pleased.
        ? "One waltz, and then wards." >> odette+5
        > odette.shy: You are *much* better at the elbow.
        ? "Tell me about Prudence and the balloonist." >> odette+4
        > odette.happy: Oh! Well! It began, as these things so often do, with a borrowed ham.
    `],
});
