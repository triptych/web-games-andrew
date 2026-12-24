// Every scene, as plain data. "n|words": the scene's person speaks (n calm, h happy, b blushing, s thoughtful).
// "ines.h|words": someone else. "me|words": you. "|words": the narrator.
// { c: [[choice, hearts, ...replies], ...] } stops for an answer; { bg, cg, who, give, op } happen and pass.
import { PEOPLE } from './cast.js';

export const SCENES = {
    intro: { bg: 'plaza', who: 'ines', lines: [
        '|Eighty years asleep. Then a hiss, a warm light, and somebody saying your name.',
        'h|{name}? There you are. Easy. Legs first, opinions later.',
        'n|I’m Captain Ines Adeyemi. This was a ship called the Perennial Two. As of last week it’s mostly a trellis.',
        'n|We’ve landed. Really landed. The valley’s called Starfallow, and there are eight of us awake in it.',
        { c: [['It’s beautiful.', 0, 'h|Isn’t it? I keep going outside to check.'], ['What’s the dark stuff on the hills?', 0, 's|Murk. We don’t know much yet. It’s old, it’s sticky, and it doesn’t like being scrubbed. So we’ll scrub it.'], ['Is there breakfast?', 0, 'h|Ha! There’s flatbread. You baked it into the plan, farmer. You’re the plan.']] },
        'n|The others wake up as we make room for them. A kitchen, and the cook gets up. A barn, and the vet does. You see how it goes.',
        'n|So here’s your job, and it’s the best one: grow things. Clear a little, plant a little, build a little. Rest when you’re tired.',
        'h|That round house with the flowers is yours. Come and find me by the ship when you’ve had a look around.',
    ] },
    meet_ines: { bg: 'plaza', who: 'ines', lines: [
        'h|Found your feet, then. Good.', 'n|These came with us from home. Eighty years in a drawer. Skyradish and Hullwheat: hard to kill, my favourite kind.',
        'n|Take them in hand, face some open grass, and plant. Water them, and sleep on it. That’s the whole of civilisation, really.',
        { c: [['I won’t let you down.', 20, 'n|You can’t. That’s the nice thing about being the first. Everything counts.'], ['What if they die?', 20, 'h|They won’t. They’ll sulk until you water them. I’ve commanded people like that.']] },
        'n|Come to the ship when you’ve gathered some wood and stone. I’ve a list of buildings and no hands.',
    ] },
    meet_pip: { bg: 'plaza', who: 'pip', lines: [
        'h|CUSTOMER! Hello! Pip is Pip. Pip sorted bolts for eighty years. Pip has now opened a SHOP.', 'n|Pip buys what you grow, and sells you what you need to grow more. It is a circle! Pip loves a circle.',
        { c: [['Nice apron.', 10, 'b|Pip made it from a parachute. Pip was saving it for a compliment.'], ['Do you give discounts?', 10, 's|Pip searched for “discount”. Pip did not enjoy the definition.', 'h|But you may have a free smile! :)']] },
        'h|Come any time! Pip does not sleep. Pip only blinks slowly.',
    ] },
    meet_tamsin: { bg: 'workshop', who: 'tamsin', lines: [
        '|A pair of boots sticks out from under half a robot.', 'n|Pass me the spanner. No, the ugly one. …You’re not Pip.', 'h|You’re the farmer! Tamsin. I keep things running, mostly by swearing at them.',
        { c: [['What are you building?', 20, 'h|It was a dishwasher. It wants to be a harvester. I’m not going to stand in its way.'], ['Need a hand?', 20, 'n|Careful. People who say that end up with a workbench named after them.']] },
        'n|Bring me copper and scrap and I’ll show you some tricks. And that Multitool’s ancient. When you’ve some plates, I’ll make it a proper one.',
    ] },
    meet_idris: { bg: 'wood', who: 'idris', lines: [
        'n|Shh. Sorry. Hello. It’s just that this one’s about to open.', '|A small blue flower unfolds, sneezes a little light, and closes again.', 'h|Eleven days I’ve waited for that! I’m Idris. Botanist. You’re {name}, you’re the farmer, and you’re standing on a Tuesday.', 'n|A tussock. I meant a tussock. I’m not usually… I’ve been talking to ferns.',
        { c: [['It was worth the wait.', 25, 'b|It was, wasn’t it? Most people say “is that all?”'], ['Which one’s the Tuesday?', 20, 'h|Ha! That one. I’m writing that down. It’s official now.']] },
        'n|Take this field book. Everything that grows, swims or gets baked here is new. Fill it in, and I’ll send you what I can.',
    ] },
    meet_soren: { bg: 'galley', who: 'soren', lines: [
        '|The Galley already smells of bread. A very large man is apologising to a very small oven.', 'h|You must be {name}. You built me a kitchen before I was even awake. Nobody has ever… sit down. Please. Eat.',
        { c: [['It smells amazing in here.', 25, 'b|It’s only flatbread. It’s only an old hull plate and some flour. It’s… thank you.'], ['Are you all right with the oven?', 20, 'n|We’re getting to know each other. It runs hot. I run slow. We’ll meet in the middle.']] },
        'n|Bring me what you grow, and cook with me whenever you like. A warm meal will put the strength back in you. I believe that about most things.',
    ] },
    meet_oona: { bg: 'barn', who: 'oona', lines: [
        '|A woman is lying flat in the new straw, arms out, smiling at the rafters.', 'h|That’s a good barn. You can tell from underneath. Oona Halloran. I’d get up, but I’ve waited eighty years for this.', 'n|I’ve a freezer full of mooncows to wake, and there’s round little hens out there already that belong to nobody at all.',
        { c: [['Can I help wake them?', 25, 'h|You can. You’ll be the first thing they see. No pressure, but fix your hat.'], ['Mooncows?', 20, 'n|Bred for low light and a calm mind. Honestly, I envy them.']] },
        'n|Buy the animals here, give them a pat every day, and they’ll look after you. That’s the deal. It’s the oldest one there is.',
    ] },
    meet_marisol: { bg: 'cliff', who: 'marisol', lines: [
        '|The red shuttle comes in low, sideways, far too fast, and lands like a feather.', 'h|Ta-da! Marisol Quint. Freight, gossip and minor heroics. You built this pad? It’s level. It’s so level I could cry.', 'n|I’m only here till the next run, mind. I don’t stay places. It’s nothing personal, it’s orbital mechanics.',
        { c: [['Then you’d better see it all today.', 25, 'b|…Huh. You’re quick. Okay, farmer. Show me your vegetables.'], ['Everyone says that at first.', 25, 'n|Do they? How many of them have a getaway vehicle?']] },
        'h|Trade’s open. Whatever you sell goes further now. You’re welcome!',
    ] },
    meet_nao: { bg: 'stars', who: 'nao', lines: [
        '|Someone is standing very still at the telescope, in the dark, holding a cold cup of tea.', 'n|You’re letting the light in. …No. Stay. It’s your building.', 'n|Nao Fujimori. Medic. I also do this. The Captain woke me when the roof could open. She knows me rather well.',
        { c: [['What are you looking at?', 25, 'h|Home. Well. Where it was, eighty years ago. The light’s only just caught up with us.', 's|Look, there. The dull one. All of history, in the dull one.'], ['Your tea’s gone cold.', 20, 'n|It’s been cold since Tuesday. I respect its commitment.']] },
        'n|Come by after dark. I can usually tell you tomorrow’s weather. It’s the least impressive thing I do.',
    ] },

    // ---------------------------------------------------------------- Tamsin
    tamsin_2: { bg: 'workshop', who: 'tamsin', lines: [
        'n|Okay, quick question. Hypothetically. If a robot that was meant to carry logs learned to dance instead, is that a malfunction?', '|Behind her, something with four legs and a saw does a careful little two-step.', 'h|I should fix it. I’ve got the screwdriver and everything. I’ve been stood here an hour.',
        { c: [['Let it dance.', 40, 'b|That’s what I… yeah. Yeah! It does its work, it’s just happy about it. Why would I fix happy?'], ['Teach it a better dance.', 35, 'h|Ha! Right, come on then. You lead. It’ll copy.', '|You dance, terribly, with a saw. It’s the best ten minutes of the week.'], ['Logs come first.', 5, 's|Yeah. Sensible. That’s what the ship’s chief used to say.', 'n|…I might leave it till tomorrow, though.']] },
        's|On the ship I had a list. Four hundred systems, all of them keeping you lot alive. Couldn’t let one of them be anything but correct.', 'n|I don’t have a list now. I keep looking for it in my pockets.', 'h|Anyway! You’re good company. For somebody who holds a spanner like a fish.',
    ] },
    tamsin_4: { bg: 'cliff', who: 'tamsin', lines: [
        '|Tamsin has dragged two crates to the top of the hill and will not say why.', 'n|Right. See that dent, on the ship, back by the fins? That’s mine.', 's|Year sixty-one. I was the one they woke. One person, one year, on watch. Something hit us and I had nine minutes to seal it. I did it in eight.', 's|And then there was nobody to tell. Not for months. I told the smelter.',
        { c: [['You saved all of us.', 40, 'b|Don’t. I’ll… okay. Say it once more and then never again.'], ['Tell me. All of it.', 45, '|She does. It takes until the moons are up. At the end she laughs, and wipes her face, and gets grease on it.', 'b|That’s the first time it’s sounded like a story instead of an alarm.'], ['That sounds lonely.', 35, 's|It was so quiet, {name}. That’s why I bang things. I like to hear that I’m here.']] },
        'n|I come up here to look at the dent. It’s not a bad dent. It held.', 'b|I’ve never brought anybody. So. Now you’re somebody.',
    ] },
    tamsin_6: { bg: 'cliff', who: 'tamsin', lines: [
        '|She takes the bouquet the way she takes anything fragile: like it might tell her how it works.', 'b|They’re glowing. Is that… do they always do that, or is it me?', { cg: 'tamsin' }, 'b|I had a whole joke ready. About load-bearing flowers. It’s gone.', 'b|I can strip an engine in the dark. I can’t work out why my hands are doing this.',
        { c: [['Because you like me.', 20, 'h|Oh, shut up. Yes. Obviously. I’ve got schematics.'], ['Be mine, Tamsin.', 20, 'b|I’ve been yours since the dancing sawbot. I was waiting for you to catch up.']] },
        { op: 'date' }, 'h|Okay. Okay! We’re doing this. I’m going to be so normal about it.', '|She is not normal about it. By evening the crane is wearing a bow.',
    ] },
    tamsin_8: { bg: 'workshop', who: 'tamsin', lines: [
        'n|Shut your eyes. If you peek, I’ll know. I installed a thing.', '|String lights. Two stools. A table made from the hatch she sealed in year sixty-one.', 'b|I cut it out of the hull. The dent and everything. I thought, that held me together once. Might as well hold up our dinner.',
        { c: [['I love it.', 30, 'b|Yeah? Good. Because I love… the table. I love the table. {name}. I love you. There. Said it.'], ['You made us a table.', 30, 'b|I make things when I can’t say things. So this is me shouting, really.']] },
        '|The soup is awful. You both have seconds. Outside, a sawbot is dancing on its own in the rain.', 'h|Stay for a bit? I don’t need to fix anything tonight.',
    ] },
    tamsin_10: { bg: 'cliff', who: 'tamsin', lines: [
        '|You hold out the Twinring. It hums, very softly, in two notes.', 's|That’s a resonance pair. That’s cobalt. You’d have to pour both bands from the same melt or they’d never… you made this. For me.', 'b|I’ve checked it for cracks. I’m sorry. I checked it as you were talking. There aren’t any.',
        { c: [['Marry me, Tamsin.', 0, 'b|Yes. Yes! Give it here. It fits. Of course it fits, you measured my socket set, didn’t you.'], ['Hold together with me?', 0, 'b|Oh, that’s good. That’s… you practised that. Yes. Eight minutes or eighty years. Yes.']] },
        { op: 'engaged' }, 'h|Two days! I need two days. I’m going to build an arch. It’s going to be structurally excessive.',
    ] },
    wed_tamsin: { bg: 'wedding', who: 'tamsin', lines: [
        '|The arch could hold up a moon. She checked it this morning. Twice.', 'ines.h|We’re gathered here because these two keep mending things, and then each other. Tamsin?', 'b|I wrote it on a parts list. Right. Item one: you. Item two: see item one.', 's|I kept everyone alive for a year and nobody was there. Now there’s you, and you’re always there. I don’t know how to repair how happy I am. I don’t want to.',
        { c: [['I’ll hand you the ugly spanner forever.', 0, 'b|That’s the most romantic thing anybody’s ever said.'], ['I promise to always dance with the robots.', 0, 'h|Vows. Those are actual vows. I’m done for.']] },
        'pip.b|FOUR THOUSAND PETALS. RELEASE. RELEASE!', { op: 'wed' }, '|Everyone dances, including the logs.', 'h|Come on. Let’s go home. I’ve fixed the door so it only opens for us.',
    ] },

    // ---------------------------------------------------------------- Idris
    idris_2: { bg: 'lab', who: 'idris', lines: [
        'n|I need your honest opinion, and please don’t be kind. Does this plant look sad to you?', '|It’s a small grey sprout in a very large pot. There are three labels on it. One says SORRY.',
        { c: [['Maybe it’s only shy.', 40, 'b|Shy! Yes. Not failing. Shy. That’s… I hadn’t considered that a plant could be allowed that.'], ['A bit, yes.', 25, 's|I thought so. Thank you for not pretending.', 'n|I’ll sit with it, then. That’s all you can do sometimes.'], ['The pot’s too big.', 35, 'h|…The pot’s too big. Of course. It feels lost! {name}, that’s brilliant, hold this.']] },
        's|It’s from Earth, you see. A daisy. There were four thousand seeds in the vault. This is the only one that woke.', 'n|People think I’m good with plants because I know the names. Really I just worry about them in great detail.', 'h|Come and see it again? I think it leaned toward you.',
    ] },
    idris_4: { bg: 'wood', who: 'idris', lines: [
        '|Idris is on his knees at the edge of the murk, sleeves rolled, perfectly calm. That’s new.', 'n|Come and look. It’s all right. It’s asleep here.', 's|I read the old logs. The first colony made it, you know. A growth culture. They wanted the valley green by the first summer, so they rushed it. And it curdled.', 's|A botanist signed the order. I’ve been looking at that signature all week. I might have signed it too.',
        { c: [['You wouldn’t have.', 30, 's|You’re kind. But I would like to be the sort of man who knows he might.'], ['And now you’re the one fixing it.', 45, 'b|…With a trowel. And a farmer. I like those odds, actually.'], ['Everyone’s in a hurry sometimes.', 35, 'n|Yes. I think that’s it. It isn’t a monster. It’s a hurry, gone bad.']] },
        '|He pushes a seed into the cleaned earth and pats it twice, like a cat.', 'b|I’m very slow, {name}. At most things. I wanted you to know it’s not because I’m not sure.',
    ] },
    idris_6: { bg: 'lab', who: 'idris', lines: [
        '|He sees the bouquet. He takes off his glasses. He puts them back on. They’re upside down.', 'b|Starbloom. They only open for a warm hand. The literature is very clear. You must have been carrying them for… oh.', { cg: 'idris' }, '|All at once, every plant in the greenhouse comes into flower.', 'b|I didn’t do that. I’d like to publish that I didn’t do that.',
        { c: [['I like you, Idris. Slowly and a lot.', 20, 'b|Slowly and a lot. That’s the best description of anything I’ve ever heard.'], ['What does the literature say about us?', 20, 'h|Nothing yet. We’d be the first paper. I’d… like very much to be co-author.']] },
        { op: 'date' }, 'h|The daisy’s open! {name}, look, the daisy! It was only shy!',
    ] },
    idris_8: { bg: 'lake', who: 'idris', lines: [
        'n|I’ve planned a picnic. I made a chart. Please ignore the chart.', '|A blanket, a lantern, sandwiches cut into leaf shapes. The lake sings one long note.', 's|My grandmother kept a garden on the fortieth floor. Buckets, mostly. She said you should plant one thing you’ll never sit under.', 'n|I planted a tree today. Up by your house. It’ll be tall in about sixty years.',
        { c: [['Then we’ll sit under it at ninety.', 35, 'b|I was going to say “someone will”. But yes. Us. I’d like it to be us. I love you. That was on the chart, for later, but I love you.'], ['What did you name it?', 30, 'b|…I named it {name}. I tried for something scientific. I love you, and it came out as your name.']] },
        '|He falls asleep on your shoulder halfway through a sentence about moss.',
    ] },
    idris_10: { bg: 'lab', who: 'idris', lines: [
        '|You hold out the Twinring, and he goes very quiet, the way he does for something about to bloom.', 'b|Two bands. Grown from one. That’s called inosculation, when two trees… they touch for so long they become… sorry. Sorry. Ask. Please ask.',
        { c: [['Will you marry me?', 0, 'b|Yes. I had a longer answer, with footnotes. Yes.'], ['Grow old with me?', 0, 'b|Slowly. And a lot. Yes. Yes.']] },
        { op: 'engaged' }, 'h|Two days. I’ll do the flowers. Obviously I’ll do the flowers. Who else would you… I’m going to tell the ferns!',
    ] },
    wed_idris: { bg: 'wedding', who: 'idris', lines: [
        '|He has grown the arch. It’s alive, and it leans toward you both.', 'ines.h|Dearly beloved, and assorted plants. Idris, your words?', 'b|I had nine pages. I’ve pressed them in a book, and I’ll only say the last line.', 'b|I thought I was a man who looked after things alone. I was only in too big a pot.',
        { c: [['I promise to water you daily.', 0, 'h|In spirals?', 'me|In spirals.'], ['I’ll sit with you when you’re grey.', 0, 'b|And I with you. In great detail.']] },
        'pip.b|PETALS! Local ones! Consent was obtained!', { op: 'wed' }, '|There’s a daisy in his buttonhole. The only one on the planet. For now.', 'h|Shall we go home, love? I’d like to see how our tree’s doing.',
    ] },

    // ---------------------------------------------------------------- Marisol
    marisol_2: { bg: 'cliff', who: 'marisol', lines: [
        'n|Hold this bolt. If I say “oops”, let go and run.', '|She works fast and hums something with no tune.', 'n|You know what I like about freight? It’s always somebody else’s. You pick it up, you put it down, nobody cries.',
        { c: [['Who used to cry?', 40, 's|…Wow. Straight through the hull with that one.', 'n|My mum. Every launch. She’d wave till I was a dot. I got good at not looking back.'], ['Sounds light.', 25, 'n|It is! Light’s the point. Light gets you off the ground.'], ['You hum when you’re thinking.', 35, 'b|I do not. …Do I? What was I humming? That’s my mum’s song. I haven’t hummed that in years.']] },
        'h|Okay! She’s fixed. Want to see something stupid? I’ve worked out how to make the landing lights do a wave.', 'b|Don’t read into it. I’m just being friendly at two hundred watts.',
    ] },
    marisol_4: { bg: 'galley', who: 'marisol', lines: [
        '|She has been turning the same mug around for ten minutes. It says QUINT. Soren painted it.', 's|They offered me the long route. Kepler, Vega, the whole ring. Three years. Best run there is. I used to dream about it.',
        { c: [['Do you want to go?', 45, 's|That’s the thing. I said “let me think”. I’ve never once said “let me think”.'], ['We’d miss you.', 35, 'b|“We.” Coward. …I’d miss “we” too.'], ['You should take it.', 20, 's|Yeah? Yeah. That’s what a friend would say.', 'n|I sort of hoped you’d be a worse friend.']] },
        's|I’ve left every place I ever liked before it could get heavy. This one’s got my name on a mug. That’s eleven ounces, {name}. That’s a lot of weight.', 'b|I told them no. An hour ago. I just wanted to see your face when I said it.',
    ] },
    marisol_6: { bg: 'cliff', who: 'marisol', lines: [
        'n|Get in. Don’t ask, get in, bring the… are those flowers?', '|The shuttle goes straight up through the clouds, and stops, and hangs there in the light.', { cg: 'marisol' }, 'b|I had a speech. I was going to do it up here, where I’m brave. And you walk up with flowers on the ground, like it’s nothing. Like anybody could.',
        { c: [['I’ll always be where you land.', 20, 'b|That’s… you can’t just say that. I’m driving.'], ['Stay. With me.', 20, 'b|I did. I already did. I’ve been staying for weeks, it’s disgusting.']] },
        { op: 'date' }, 'h|YES! Okay! Woo! Hang on to something, farmer, I’m going to do a barrel roll about it!',
    ] },
    marisol_8: { bg: 'cliff', who: 'marisol', lines: [
        'n|I want to show you how to fly. Hands here. No, here. That’s my hand. That’s fine too.', '|You climb. You drop. You scream. She laughs so hard that she has to take over.', 's|I used to think I’d run out of sky one day, and then I’d have to be somebody. Down there. With a kitchen.', 'b|And now I’m up here, and I’m looking for your roof.',
        { c: [['That’s our roof.', 35, 'b|Ours. Say it again. No, don’t, I’ll cry on the instruments. I love you. There. Mayday.'], ['Can you see it?', 30, 'b|First thing. Every time. I love you, you know. I’d like that on the flight recorder.']] },
        '|You land her yourself. Badly. She gives you a patch for your sleeve anyway.',
    ] },
    marisol_10: { bg: 'cliff', who: 'marisol', lines: [
        '|For once in her life, Marisol Quint does not have a joke.', 'b|That’s a Twinring. Those are for people who come back.', 's|Ask me properly. I’ve dodged asteroids. I want to not dodge this.',
        { c: [['Marry me, Marisol.', 0, 'b|Yes. Clear to land. Cleared, cleared, cleared. Yes.'], ['Come home, for good?', 0, 'b|I am home, you idiot. Yes. Put it on me before I fly into something.']] },
        { op: 'engaged' }, 'h|Two days! I’m calling my mum. It’ll take eleven years to reach her and she’ll STILL be early!',
    ] },
    wed_marisol: { bg: 'wedding', who: 'marisol', lines: [
        '|She’s wearing the red jacket over the dress. Every patch has been polished.', 'ines.h|By the powers vested in me by a ship with flowers in its engines. Marisol?', 'b|I’ve said goodbye in nineteen ports. I’m good at it. I’m the best there is.', 'b|I’d like to be bad at it now. I’d like to forget how. I’d like you to be the last place I ever land.',
        { c: [['I’ll leave the lights on.', 0, 'b|Two hundred watts?', 'me|Two hundred watts.'], ['Fly anywhere. I’ll be here.', 0, 'b|See, that’s why I don’t want to go anywhere.']] },
        'pip.b|FLYPAST! Pip arranged a flypast! The pilot is HERE, so it is parked!', { op: 'wed' }, '|The landing lights do a wave, all by themselves.', 'h|Race you home. I’ll give you a head start. I won’t even lie about it.',
    ] },

    // ---------------------------------------------------------------- Soren
    soren_2: { bg: 'galley', who: 'soren', lines: [
        'n|Would you taste something? And would you tell me true?', '|It’s a plain brown soup. It tastes like coming in from the cold.',
        { c: [['It tastes like home.', 40, 'b|It’s my father’s. I’ve been trying to get it right for… you said home. I didn’t say a word, and you said home.'], ['It needs something.', 35, 'h|Yes! It does! I’ve thought so for years and everybody’s too nice. What? Salt?', '|You try things until midnight. It needed moonberry.'], ['More, please.', 35, 'b|That’s the best review there is.']] },
        's|I cooked for two hundred on the ship. Trays through a hatch. I’d put a bit of parsley on, in case somebody noticed.', 'n|Somebody did once. They sent back a note. It just said “parsley!” I’ve still got it.', 'h|You can sit in here any time. You don’t have to be hungry.',
    ] },
    soren_4: { bg: 'galley', who: 'soren', lines: [
        '|There’s flour everywhere, and Soren is sitting on the floor in the middle of it.', 's|It fell. The big loaf. For the Captain’s birthday. It’s only bread. I don’t know why I’m…', 's|I’m so careful, {name}. I’m big, so I’m careful. All my life. Don’t knock the chair. Don’t laugh too loud. And then I drop the one thing.',
        { c: [['Sit down on the floor with him.', 45, '|You sit. The flour settles on both of you. After a while his shoulders come down.', 'b|You’re covered in it. You look like a ghost. A kind one.'], ['Laugh as loud as you want in here.', 40, '|He looks at you. Then he looks at the loaf, which is shaped like a boot. And he laughs until the pans ring.'], ['We’ll bake another.', 35, 'n|Yes. We will. “We.” I heard that. Pass me the big bowl.']] },
        'b|I’m not careful with you. I noticed that. I forget to be. It’s the best thing that’s happened to me, I think.',
    ] },
    soren_6: { bg: 'galley', who: 'soren', lines: [
        '|He wipes his hands. He wipes them again. He’s wiping a towel with another towel.', 'b|For me? They’re… I don’t have a vase. I have a stockpot.', { cg: 'soren' }, 'b|I’ve been putting parsley on your plate for months. I thought, either they’ll notice or they won’t, and either way they’ll have had parsley.',
        { c: [['I noticed the parsley.', 20, 'b|You… you noticed. You noticed the parsley.'], ['Go out with me, Soren.', 20, 'b|Yes. Please. I’ll bring sandwiches. I’ll bring everything.']] },
        { op: 'date' }, 'h|Oh, I’m going to burn dinner. I’m going to burn it black, and I don’t mind at all!',
    ] },
    soren_8: { bg: 'lake', who: 'soren', lines: [
        '|He’s rowed you out to the middle of the lake with a basket the size of a calf.', 'n|I thought, nobody can ask me for bread out here.', 's|When I was small I wanted a long table. That was the whole dream. A long table, and everyone at it, and nobody getting up too soon.',
        { c: [['Save me the seat beside you.', 35, 'b|It’s been saved. It’s been saved since before you got here, I just didn’t know who for. I love you. Mind the soup.'], ['You’ve already built it.', 30, 'b|…I have, haven’t I? I was looking for it, and I was standing in it. With you. I love you, {name}.']] },
        '|The boat rocks. Neither of you is careful at all. You both end up in the lake, laughing.',
    ] },
    soren_10: { bg: 'galley', who: 'soren', lines: [
        '|The Twinring looks very small in his hand. He holds it like an egg.', 'b|I have to sit down. I’m sitting down. I’m on the floor again.', 's|I had this whole menu planned for when I asked you. Seven courses. You’ve beaten me to it by one dessert.',
        { c: [['Marry me, Soren.', 0, 'b|Yes. Yes. Oh, yes. Are you hungry? I’m going to cook for a week.'], ['Share the long table with me?', 0, 'b|Every seat. Every night. Yes.']] },
        { op: 'engaged' }, 'h|Two days! That’s barely enough for the cake! The cake needs its own building!',
    ] },
    wed_soren: { bg: 'wedding', who: 'soren', lines: [
        '|The cake has seven floors and a small working oven.', 'ines.h|I’ve been told to be brief, because the pastry’s delicate. Soren?', 'b|I fed people through a hatch for a long time. I used to think that was enough. Hands and trays.', 'b|Then you came and sat down, and you didn’t get up. That’s all I ever wanted. Somebody who doesn’t get up too soon.',
        { c: [['I’m staying for seconds.', 0, 'b|And thirds. And breakfast. And all of it.'], ['Laugh as loud as you like, forever.', 0, '|He does. It scares three hens and a cloud.']] },
        'pip.b|Petals deployed! Some petals are parsley! It was REQUESTED!', { op: 'wed' }, '|Nobody leaves the table until both moons have set.', 'h|Come home, love. I left something in the oven. It’s only warm bread. It’s only everything.',
    ] },

    // ---------------------------------------------------------------- Nao
    nao_2: { bg: 'stars', who: 'nao', lines: [
        'n|You’re up late. Insomnia, or did a cow get in again?',
        { c: [['I wanted to see the stars.', 35, 'n|Good. They’ve been asking after you. …That was a joke. You can tell, because I paused.'], ['I wanted to see you.', 45, 'b|Oh. The seeing is excellent tonight. I mean the atmospheric term. I mean the… sit down.'], ['Can’t sleep.', 35, 's|No. It’s hard, after eighty years of it. As if we’d used it all up.']] },
        's|I was awake when we launched. Medics go under last. I counted everybody down. “See you in a minute,” I said. Two hundred times.', 's|It’s a strange thing to say to somebody. You have to hope it’s true.', 'n|So I check. At night. Every pod, every cottage. It isn’t insomnia. It’s a headcount.',
        { c: [['Everyone’s here. I counted too.', 30, 'h|…Did you? What did you get?', 'me|All of us.', 'b|All of us. Yes. That’s what I got.'], ['Who counts you?', 35, '|They don’t answer for a long time.', 'b|Nobody’s ever asked me that. I’ll need to think. I’ll need a bigger telescope.']] },
    ] },
    nao_4: { bg: 'lake', who: 'nao', lines: [
        '|Nao is standing in the shallows with their trousers rolled up, scowling at a fish.', 'n|I’m told that this is relaxing. I’ve been relaxed at by that fish for an hour.', 's|One of the pods failed. Year forty. You’ll have seen the plaque. People tell me that it was the seal, and that it was instant. I wrote that report. I made it kinder than it was.',
        { c: [['You’ve carried that by yourself?', 45, 's|It seemed efficient. One person hurting, not two hundred.', 'b|You’re about to say something unbearably nice. Go on, then. I’m braced.'], ['Take their hand.', 40, '|Their fingers are cold. They don’t let go.', 'b|Twenty-eight point four degrees. You’re much warmer than I am. I’m going to need that back later. The hand. No. Keep it.'], ['It wasn’t your fault.', 30, 's|I know it wasn’t. I know it the way I know the distance to the sun. It doesn’t get any closer.']] },
        '|The fish leaves. The water goes flat, and all the stars come up in it.', 'h|There. Now we’re standing in the sky. That’s better.', 'b|Thank you for staying in it with me.',
    ] },
    nao_6: { bg: 'stars', who: 'nao', lines: [
        '|They look at the flowers. They look at you. They take their own pulse.', 'b|One hundred and thirty-one. That’s not a resting rate. I’m not resting.', { cg: 'nao' }, 'b|I had a theory that I was better at a distance. Eight light minutes, say. You keep refuting it.',
        { c: [['Come closer, then.', 20, 'b|…Hello. You’re very bright from here.'], ['I’d like to count you. Every night.', 20, 's|Oh. That’s… oh. Yes. One. Just one. I’d like to be somebody’s one.']] },
        { op: 'date' }, 'h|Look. There. A meteor. And another. That’s physics. I’m choosing to take it as applause.',
    ] },
    nao_8: { bg: 'lake', who: 'nao', lines: [
        'n|I’ve been awake since noon. In daylight. For you. I want that recorded.', '|They’ve brought two chairs, one blanket and a very small telescope.', 'n|I found a new one. Faint. Nobody’s ever seen it before. I’m allowed to name it.', 's|I’ve named hundreds. Numbers, mostly. It’s tidier.',
        { c: [['What’s this one called?', 35, 'b|{name}. It’s called {name}. It was the only word I had in my head. It’s been the only word in there for weeks. I love you. I’d like that peer reviewed.'], ['Name it after yourself.', 30, 'b|I was going to name it after you. But there are two of them, when you look closely. Going around each other. So it’s both of us. I love you. Look, there we are.']] },
        '|They fall asleep in the grass, in the sun, at four in the afternoon. You count them. One.',
    ] },
    nao_10: { bg: 'stars', who: 'nao', lines: [
        '|The Twinring hums in the dark, two notes a little apart, and then together.', 'b|It’s a binary. You’ve made a binary. You ridiculous, wonderful… is this what I think it is?', 's|I said “see you in a minute” two hundred times. I’ve never said “see you tomorrow”. Not to anybody. Not and been sure.',
        { c: [['See you tomorrow, Nao. Every tomorrow.', 0, 'b|Yes. That’s a yes. My voice has stopped working, but it’s a yes.'], ['Marry me?', 0, 'b|Yes. Obviously. I ran it four times. It was always yes.']] },
        { op: 'engaged' }, 'h|Two days. After dark, please. No, before. I’d like to see your face. I’ll wear a hat.',
    ] },
    wed_nao: { bg: 'wedding', who: 'nao', lines: [
        '|They’re wearing white, and stars in both ears, and no trace of having slept.', 'ines.h|I went under last but one. The last voice I heard was Nao’s, saying “see you in a minute”. And here we are. Nao?', 'b|I’ve prepared remarks. They’re four seconds long.', 'b|I counted everybody. For years. I never got the right number until I counted us.',
        { c: [['See you in a minute.', 0, '|Nao laughs out loud, for the first time that anybody can remember.', 'b|You’re not allowed to make me cry with my own line.'], ['Two. The number’s two.', 0, 'b|Two. Confirmed. Independently verified.']] },
        'pip.b|Petals at terminal velocity! Beautiful! Scientific!', { op: 'wed' }, '|That night the sky puts on forty meteors an hour. Nao insists they had nothing to do with it.', 'h|Come home. I’d like to try sleeping. I hear it’s better with company.',
    ] },

    // ---------------------------------------------------------------- Oona
    oona_2: { bg: 'barn', who: 'oona', lines: [
        'n|Shh. Get down. Behind the bale. She’s thinking about it.', '|A puffhen is staring at a ladder with enormous ambition.',
        { c: [['Come on, you can do it!', 40, '|The hen jumps, misses, falls in a bucket, and looks delighted.', 'h|Oh, you’re one of mine all right.'], ['What’s she want up there?', 35, 'n|Nothing. There’s nothing up there. That’s what I love about her.'], ['Put the ladder lower.', 35, 'h|I moved it down this morning. She pushed it back up. We’ve to respect that.']] },
        's|I trained nine years to look after animals that were all in a drawer. I’d talk to the drawer. I’d say, there’ll be grass.', 'n|I hadn’t the faintest idea if there’d be grass.', 'h|And look! There’s grass! There’s so much grass, {name}, you can’t give it away!',
    ] },
    oona_4: { bg: 'barn', who: 'oona', lines: [
        '|It’s the middle of the night. There’s one lamp lit in the barn, and Oona’s sleeves are red to the elbow.', 'n|Good, you’re here. Hold the lamp. Hold it steady. She’s been at it for hours, and it’s the wrong way round.',
        { c: [['Tell me what to do.', 45, 'n|Talk to her. Your voice is good. Low. Like that. Keep going, tell her about the turnips.'], ['Hold the lamp. Don’t say a word.', 40, '|You hold it for three hours. Your arms shake. The light doesn’t.'], ['Is she going to be all right?', 35, 's|I don’t know. I never say I do when I don’t. Stay there, though. You being there is good.']] },
        '|Just before dawn, something small and damp and furious falls into the straw, and stands up, and falls over.', 'b|There you are. There you are! Hello! That’s the first one, {name}. That’s the first calf ever born on this planet, and you held the lamp.', 's|I’d have been grand by myself. I’m always grand by myself. I just… I wasn’t, tonight. By myself. And I liked it.',
    ] },
    oona_6: { bg: 'barn', who: 'oona', lines: [
        '|She puts down the bucket. A fluffalo immediately tries to eat the bouquet.', 'h|Get off! That’s mine! That’s… is it? Is that mine?', { cg: 'oona' }, 'b|I’m no good at this part. If you were a horse I’d know. I’d look at your ears.',
        { c: [['Look at my ears.', 20, 'b|They’re red. They’re very red. Ah. Well, that’s clear, then.'], ['I’ll sit here as long as you like.', 20, 'b|You’ve been sitting there for months, you patient thing. I’ve come over. I’m here now.']] },
        { op: 'date' }, 'h|Moolah! MOOLAH! They like me back!', '|From a long way off, very calmly: moo.',
    ] },
    oona_8: { bg: 'farm', who: 'oona', lines: [
        '|Dawn feed. She’s brought a flask, a rug, and the calf, who has opinions about the rug.', 'n|My gran had a farm. A real one, under a real sky. She used to say you’re not from the place you were born. You’re from the place where the animals know your step.', 's|I never understood it. I was born in a corridor.',
        { c: [['They know your step here.', 35, 'b|They know yours, too. I listen for it with them. I love you, {name}. I’m after telling the cow first, but I wanted you to hear it.'], ['Then we’re from the same place.', 30, 'b|We are. We are, aren’t we? Oh, I love you. Mind, he’s eating your sleeve.']] },
        '|The sun comes up on the whole herd, and none of them hurry.',
    ] },
    oona_10: { bg: 'farm', who: 'oona', lines: [
        '|She looks at the Twinring. She looks at the cow. The cow looks at you.', 'b|You asked Clementine first. She’s hay on her face and she can’t meet my eye. You asked my cow for her blessing.',
        { c: [['She said yes. Will you?', 0, 'b|I will. I will, of course I will. Come here, you’ll have me roaring crying in front of the hens.'], ['Marry me, Oona.', 0, 'b|Yes. No speech. Hold my gloves. Forever. That’s the speech.']] },
        { op: 'engaged' }, 'h|Two days! I’ve to wash eleven animals!',
    ] },
    wed_oona: { bg: 'wedding', who: 'oona', lines: [
        '|Every animal in the valley has been washed. Every one of them has been in a puddle since.', 'ines.h|I’ve been asked to keep it short, as the ring bearer is a hen. Oona?', 'b|I spent years promising a drawer full of animals that there’d be grass. I didn’t believe it. I only said it, because somebody should.', 'b|I never thought to promise myself anything. And then you walked over the hill.',
        { c: [['There’s grass, Oona.', 0, 'b|There is. There’s so much of it.'], ['I’ll hold the lamp. Always.', 0, 'b|I know you will. I saw you do it.']] },
        'pip.b|Petals! The cows are EATING the petals! This is FINE!', { op: 'wed' }, '|The hen delivers the rings, eventually, for a price.', 'h|Home, so. There’s a calf asleep on our bed. I said he could, just for the wedding.',
    ] },

    // ---------------------------------------------------------------- Captain Ines and Pip
    ines_2: { bg: 'plaza', who: 'ines', lines: ['n|Do you know what’s on a Charter, {name}? A colony’s Charter?', 'n|One line. “We, the undersigned, live here.” That’s all. You may only sign it when it’s true.', 's|There’s one in my cabin. It’s been blank for eighty years. I take it out and look at it.', { c: [['When will it be true?', 30, 'h|When there’s something here that we’d miss. We’re closer than you think.'], ['Can I see it?', 30, '|She shows you. It’s very white, and very light, and she holds it with both hands.']] }] },
    ines_4: { bg: 'cliff', who: 'ines', lines: ['s|There was a first ship. You’ve found some of the logs. Perennial One. My mother was her captain.', 's|She called us every Sunday for a year. Then there weren’t any more Sundays.', { c: [['I’m so sorry.', 30, 'n|Thank you. I’ve had time. I had eighty years of it, and slept through most.'], ['I’ll find the rest of the logs.', 45, 'n|I think I’d like that. I think I’m ready to hear how it ends.']] }, 'h|I’m not here to finish what she started. I thought that I was. I’m here to have breakfast. She’d have liked that better.'] },
    ines_8: { bg: 'plaza', who: 'ines', lines: ['h|I slept until seven today. Seven! Nobody woke me. Nothing was on fire.', 'b|I’ve commanded a lot of people. I was never sure if any of them would come to dinner if I didn’t order it.', { c: [['Come to dinner, Ines.', 30, 'b|…Without the “Captain”. Listen to that. I’d love to.'], ['You’ll always be the Captain.', 30, 'h|Retired. Captain of one chair, facing west.']] }] },
    pip_2: { bg: 'plaza', who: 'pip', lines: ['n|Friend. Pip has a question. What does Pip do with all the credits?', { c: [['Buy something nice.', 30, 'h|Pip bought a hat for a cow! Pip understands wealth now!'], ['Save them.', 30, 'n|For what? …For a RAINY DAY. Pip will buy an UMBRELLA.']] }] },
    pip_4: { bg: 'stars', who: 'pip', lines: ['s|Pip was awake for all of it. Eighty years. Pip sorted the bolts by size. Then by shine. Then by name.', 's|Pip told the sleeping people jokes. They did not laugh. Pip wrote it off as “asleep”.', { c: [['Tell me one now.', 40, 'h|Why did the bolt cross the corridor? IT WAS PIP. PIP WAS CARRYING IT.', '|You laugh. Pip’s screen goes entirely to stars.'], ['You kept us company.', 40, 'b|Pip did! Pip kept you all company! Nobody has ever… Pip needs to blink slowly for a moment.']] }] },

    // ---------------------------------------------------------------- the colony grows
    built_galley: { bg: 'galley', who: 'ines', lines: ['h|A roof, a stove and a long table. I’ve seen star systems with less.', '|Down in the ship a pod light turns from blue to gold.', 'n|That’ll be Soren. He’s our cook. Go gently. He’s a big man with a quiet voice.', 'n|You can cook there now. A hot meal puts the strength back in you. And there’s room for a cottage or two, so expect new neighbours.'] },
    built_barn: { bg: 'barn', who: 'ines', lines: ['h|It has a weathervane. Nobody asked for one. I’m extremely happy about it.', 'n|Oona’s awake. She was asking about cows before her eyes were open.', 'n|You can bring animals home from the Barn. They’ll graze in the meadow just south of it.'] },
    built_workshop: { bg: 'workshop', who: 'tamsin', lines: ['h|It’s got a CRANE. {name}. It’s got a crane!', 'n|Right, listen, now I can do the clever stuff. Drones that water. Bots that pick. A drill. A great big flowery engine that eats murk.', 'n|They all need power. Sunflower Panels make it. If you run short, everything just gets a bit sleepy. Nothing blows up. Mostly.', 'b|You built me a workshop. I’m going to go and stand in it for a while. Don’t look at me.'] },
    built_lab: { bg: 'lab', who: 'idris', lines: ['h|It’s all glass! I can see everything I’m worried about, at once!', 'n|I’ve been crossing your seeds with some of the locals. Consensually. Everything you plant will ripen a day sooner now.', 'n|And I’ve worked out a lamp that carries its own season. You could grow a Sunmelon in the snow.', 'b|Thank you, {name}. Nobody’s ever built me a window before.'] },
    built_pad: { bg: 'cliff', who: 'ines', lines: ['n|Beacon’s lit. If there’s anyone out there with a hold full of trade goods and a weakness for tomatoes, they can see us now.', '|Far up, something small and red changes its mind and turns around.', 'h|Well, that was fast. Go and say hello. I’ll check whether we still own a flag.'] },
    built_hearth: { bg: 'cabin', who: null, lines: ['|There’s a second room now. There’s a second chimney, and a swing seat on the porch, and a hook by the door with nothing on it yet.', '|You hang your hat up. You look at the other hook for a while.', '|It’s a good house. It has the sound of a house that’s waiting for somebody to be late for dinner.'] },
    built_observatory: { bg: 'stars', who: 'ines', lines: ['n|There’s one pod that I left till last. Nao asked me to. “Not until there’s something to look at,” they said.', '|The dome rolls open. The stars come in all at once.', 'h|I think that’ll do. Go up and see them. Take tea.'] },
    built_fountain: { bg: 'wedding', who: 'ines', lines: ['h|Listen to that. Running water, in a square. That’s not a camp. That’s a town.', 'n|There’s a custom I’d like to start. You toss a coin in and you wish somebody well. Not yourself. Somebody.', 'b|And if anybody ever wanted to get married, I happen to be a captain, and I happen to own a very good coat.'] },
    built_dome: { bg: 'wedding', who: 'ines', lines: [
        '|It takes the whole colony to raise the last pane. Then nobody says anything for a while.', 's|A garden under glass. My mother drew one just like it, on the back of a menu.', 'n|Come here, all of you. I’ve something to read. It isn’t long.', '|She unfolds a very old, very white sheet of paper.', 'b|“We, the undersigned, live here.”',
        { c: [['Sign it.', 0, '|You write your name. It looks very ordinary, and very permanent.'], ['You first, Captain.', 0, 'b|No. The farmer first. That was always the plan.', '|You write your name. It looks very ordinary, and very permanent.']] },
        'tamsin.h|There’s grease on it! Sorry! It’s official grease!', 'idris.b|I’ve pressed a flower next to mine. Is that allowed?', 'pip.b|Pip has signed. Pip dotted the I with a HEART.',
        { op: 'charter' }, 'h|Well then. Charter Day. We’ll have it every year. We’ll need cake.', 'b|Thank you, {name}. We came such a long way to have an ordinary morning. Now go on. Your fields won’t water themselves.',
    ] },
    // ---------------------------------------------------------------- the logs of the Perennial One
    log0: { bg: 'wood', lines: ['|Something golden is lying in the clean earth. An old recorder. It’s still warm.', '|“Perennial One, day four. We’re down! It’s all bare rock and wind, and everyone is so happy. Hollis is already arguing with the soil.”'] },
    log1: { bg: 'wood', lines: ['|“Day thirty. The first radish came up. We cut it into forty pieces. I had the leaf. Best meal of my life.”'] },
    log2: { bg: 'wood', lines: ['|“Day ninety. It’s so slow. The children draw trees and get them wrong. They’ve never seen one. Hollis says he can make it go faster.”'] },
    log3: { bg: 'wood', lines: ['|“Day one hundred and twelve. He calls it the Quickening. You pour it in and the moss just runs. I signed the order. Everyone cheered.”'] },
    log4: { bg: 'wood', lines: ['|“Day one-forty. GREEN. All the way to the hills. We danced. I called my little girl on Sunday and held the phone up, so that she could hear the leaves.”', '|The handwriting on the label says: for Ines.'] },
    log5: { bg: 'wood', lines: ['|“Day two hundred. The moss by the lake has gone dark. Hollis says it’s nothing. He isn’t sleeping.”'] },
    log6: { bg: 'wood', lines: ['|“Day two-thirty. It’s growing on itself now. It’s got nothing to eat but itself. It isn’t wicked. It’s only going too fast to stop.”'] },
    log7: { bg: 'wood', lines: ['|“Day two-sixty. We’re leaving while the ship still flies. There’s a kinder place, six months on. We’ll all go, every one of us. Tell Ines I’m sorry about the Sundays.”', '|They left. They all got away.'] },
    log8: { bg: 'wood', lines: ['|“Last day. Hollis found the answer, too late for us. You can’t kill it. You just clear a little, and plant something slow, and stay. That’s all. You only have to stay.”'] },
    log9: { bg: 'plaza', who: 'ines', lines: ['|You bring the last recorder to Ines, and she listens to it standing up.', '|“To whoever comes after. We hope it’s you, love. We planted a tree by the landing site. A slow one. Sit under it for us. Don’t hurry.”', '|She looks up. Above the old ship, the biggest tree in the valley moves a little in the wind.', 's|I’ve been hanging my washing on that tree.', 'b|They lived, {name}. They all lived. And they left me the shade.', { pts: 150, to: 'ines' }, { give: { geode: 3 } }, 'h|Come and sit down. No hurry. I’ve decided that there’s no hurry at all.'] },
};

const FEST = {
    thawfair: { bg: 'farm', open: ['|Lanterns in the furrows, ribbons on the scarecrow. Somebody has entered a hen in the vegetable contest.', 'ines.h|Welcome to the first Thaw Fair! The rules are simple. Eat something. Dance with someone.'],
        with: { tamsin: ['h|I rigged the seed-toss. It’s not cheating if I tell you. It’s co-operation.', 'b|You won me a turnip. I’m keeping it. Shut up.'], idris: ['h|They’re judging the sprouts! I’ve been asked to stay impartial. I’ve written the green one a small note.', 'b|Dance? I’ve only danced with bees. They were very patient.'], marisol: ['h|Three-legged race. You, me, somebody’s scarf. We’re going to be insufferable.', 'b|We lost to a cow. I’d do it again.'], soren: ['h|I made one of everything. Then I got nervous and made another one of everything.', 'b|You’ve got sugar on your… may I? There.'], nao: ['n|I’m told that there’s a kissing booth. It’s Pip, blowing kisses, for a credit. I paid twice.', 'b|I like it here. With the noise. If you’re in it.'], oona: ['h|That’s MY hen in the vegetable contest! She got second!', 'b|Come on. Ribbon round your wrist, ribbon round mine. It’s the custom. I made it up just now.'] } },
    lakelights: { bg: 'lake', open: ['|Everyone makes a paper lantern, and writes something on it, and lets it go on the water.', 'ines.n|You don’t have to say what you wrote. That’s the only rule. The lake keeps it.'],
        with: { tamsin: ['n|Mine’s got a tiny motor. It’ll get there first. I don’t know where “there” is.', 'b|I wrote your name on it. Don’t tell the lake.'], idris: ['n|I made mine from pressed leaves, so it’ll feed something afterwards.', 'b|Yours and mine have drifted together. I didn’t do that. I hoped it very hard, though.'], marisol: ['n|From up there, on a run, you’d see this. One tiny patch of gold. You’d think: who lives there? Lucky so-and-sos.', 'b|It’s us. We’re the lucky so-and-sos.'], soren: ['n|I wrote “thank you”. I didn’t say to who. There’s a lot of you.', 'b|All right. Mostly it’s you.'], nao: ['h|Two skies. I don’t know which one to look at.', 'b|I found a third thing to look at.'], oona: ['n|The calf ate his. He’ll have to wish on the inside.', 'b|I didn’t write anything. I’ve got it all, I think. I just let the light go.'] } },
    emberfeast: { bg: 'galley', open: ['|One long table, every chair in the colony, and more food than there is table.', 'soren.h|EAT! Nobody gets up! Nobody ever gets up!'],
        with: { tamsin: ['h|I built a gravy catapult. I’m not allowed to use it. I’m going to use it.', 'b|Stand behind me. I’ll protect you from the gravy.'], idris: ['n|I grew the table centre. It’s blushing. It does that when it’s crowded. So do I.', 'b|Our elbows are touching. I don’t want to alarm you. I’m very happy.'], marisol: ['h|Nine systems, and I’ve never had a seat with my name on it.', 'b|It’s next to yours. I moved the cards.'], soren: ['b|I’m supposed to be serving. The Captain took my apron. She said, “Sit. With them.”', 'h|So this is what it tastes like, sitting down.'], nao: ['n|I’ve treated two burns and one case of pie. I’m off duty.', 'b|You saved me the quiet end of the table. You notice things. It’s very hard on me.'], oona: ['h|Every bit of this came out of the ground, or out of a hen. Look at it. LOOK at it.', 'b|Lean on me. I’m full, you’re full, that’s what I’m for.'] } },
    longnight: { bg: 'stars', open: ['|The longest night of the year. Both moons are full, there’s fresh snow, and nobody has gone to bed.', 'ines.n|On the ship we had no nights, or else we had just one. I like these better. They end.'],
        with: { tamsin: ['n|I warmed two bricks for our pockets. That’s the oldest tech there is.', 'b|You’re warmer than the brick. I’ll put that in the manual.'], idris: ['n|Under all this snow, everything’s only resting. I find it a great comfort.', 'b|I’d like to rest here for a bit, too. Right here.'], marisol: ['s|It’s the kind of night I used to leave on.', 'b|Look at me. Not leaving. Look at me go.'], soren: ['h|Cocoa! There’s a barrel! I made a barrel!', 'b|Share my blanket. I’m a very large radiator.'], nao: ['h|This is my whole favourite thing. The dark, and the cold, and the light that came all this way.', 'b|I wanted you to see it with me. It’s better with a witness.'], oona: ['n|The animals are all in one heap. They let me in for a while. It was the best hour of my life.', 'b|Second best. This is better. Budge up.'] } },
};
/** A festival is made on the night, out of whoever is awake. */
export function festScene(G, id, who) {
    const f = FEST[id.slice(5)], opts = who.slice(0, 6).map((w) => [`Spend it with ${PEOPLE[w].short}`, 0, { who: w }, ...f.with[w], { pts: G.partner === w ? 90 : 60, to: w }]);
    opts.push(['Go round and see everybody', 0, '|You dance with everyone, eat with everyone, and lose your hat twice.', ...who.map((w) => ({ pts: 15, to: w })), { pts: 30, to: 'ines' }]);
    return { bg: f.bg, who: 'ines', lines: [...f.open, { c: opts }, '|You walk home slowly, the long way.', { give: { bouquet: id === 'fest_thawfair' ? 1 : 0, cocoa: id === 'fest_longnight' ? 2 : 0, pie: id === 'fest_emberfeast' ? 1 : 0, geode: id === 'fest_lakelights' ? 1 : 0 } }] };
}
export const LOGS = 10;
