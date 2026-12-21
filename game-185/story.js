// Evening talks at the Frothy Mug, one scene per visit and in order.
// lines: [speaker, text], where the speaker is the hero's id or 'you'.
// choices: [what you say, affinity (3 is what they hoped for), their reply].
export const talks = {
  arin: [
    {lines:[['arin','You always take the chair facing the door. So do I.'],['arin','My father kept the gate at Lanternwood. He said a warden never turns his back on the dark.'],['you','Is that why you came with me?'],['arin','Someone has to close the gates he couldn\'t.']],
      choices:[['"Then we close them together."',3,'He nods once, very seriously, and then grins like a boy. "Together. Yes."'],['"Your father would be proud."',2,'"I hope so. I never got to ask him."'],['"The dark is mostly moss slimes, honestly."',1,'"Moss slimes ate my left boot," he says, gravely. "Respect the moss."']]},
    {lines:[['arin','I polished my sword three times today. It\'s not even dirty.'],['you','Nervous?'],['arin','The Hollow Gate is still out there. Every realm we clear brings it closer.'],['arin','What if I freeze when it matters?']],
      choices:[['"You didn\'t freeze at the Briar Basin. I watched."',3,'He sits up straighter. "...You did, didn\'t you. Thank you. I\'ll remember that."'],['"Then I\'ll be there to unfreeze you."',2,'"With a potion to the face, probably." He laughs anyway.'],['"Everyone freezes. Just freeze bravely."',1,'"That\'s... not how freezing works." He looks a little less worried, though.']]},
    {lines:[['arin','I wrote to my mother. First letter in a year.'],['arin','I told her about the town. The inn, the market, the bell. I told her it feels like home.'],['arin','Then I told her about you. I hope that\'s all right.']],
      choices:[['"I\'d like to meet her someday."',3,'"She\'ll make you eat four helpings of stew. Consider yourself warned." He is beaming.'],['"What did you say about me?"',2,'"That you collect spoons like they\'re crown jewels." A pause. "And that you\'re my friend."'],['"As long as you said I\'m the handsome one."',1,'"I said you were... present." He hides his grin in his mug.']]}
  ],
  lyra: [
    {lines:[['lyra','Found a quartz mole den today in Crystal Hollow. Seven babies. Seven!'],['lyra','I didn\'t tell the others. Brakka would want to wrestle them.'],['you','Your secret is safe.'],['lyra','Good. You\'re my official mole-secret keeper now.']],
      choices:[['"I\'ll guard it with my life."',3,'"With your life! For moles!" She laughs so loudly the cat wakes up.'],['"Can I see them?"',2,'"Tomorrow, if you\'re quiet. And you\'re never quiet."'],['"Moles? Not dragons?"',1,'"Moles are better than dragons," she says, offended on their behalf.']]},
    {lines:[['lyra','Can I tell you something silly?'],['lyra','When I draw my bow, I count to three. Every time. My grandmother taught me.'],['lyra','She said the third count is for the forest. So you only take what you need.']],
      choices:[['"That isn\'t silly. It\'s why you never miss."',3,'She goes quiet, then smiles at the fire. "No one\'s ever said that. Thank you."'],['"What were the first two for?"',2,'"One for you, one for the creature. Then the forest." She shrugs. "Grandmother math."'],['"I count to three before getting out of bed."',1,'"That explains a lot about your mornings."']]},
    {lines:[['lyra','I carved you something.'],['lyra','It\'s a fox. Well, it\'s meant to be a fox. Pip says it looks like a loaf of bread with ears.'],['lyra','Foxes always find their way home. I thought... you might need one.']],
      choices:[['"I\'ll keep it with me always."',3,'"Not in your boot, though. Mira says you keep everything in your boot." She\'s blushing.'],['"It\'s the best bread-fox I\'ve ever seen."',2,'"Bread-fox. Fine. Its name is Crumb now. You did this."'],['"Can you carve me a dragon next?"',1,'"After the moles get dragons." She tucks the fox into your hand anyway.']]}
  ],
  pip: [
    {lines:[['pip','I\'m writing a song about the treasures! It rhymes everything with "relic."'],['pip','Listen: "Oh, the relic, so angelic, it was hidden in a..."'],['pip','...I don\'t have the third line yet.']],
      choices:[['"...cellar, rather hellish?"',3,'"CELLAR, RATHER HELLISH!" Pip leaps onto the table. "You\'re a genius! You\'re in the chorus now!"'],['"Maybe rhyme with treasure instead?"',2,'"Treasure, pleasure, measure... oh, that\'s much easier. You\'re very practical."'],['"Maybe no song?"',1,'Pip gasps and covers the lute\'s ears.']]},
    {lines:[['pip','People think halflings are always cheerful.'],['pip','I mostly am! But sometimes I sing so nobody hears how quiet it gets on the road.'],['pip','Don\'t tell anyone. It\'d ruin my reputation.']],
      choices:[['"Then I\'ll sit with you when it\'s quiet."',3,'Pip doesn\'t sing for a long while. It\'s nice. Then he hums a little, softly, just for you.'],['"Your songs help all of us, you know."',2,'"Even the one about Brakka\'s feet?" "...Especially that one."'],['"Your secret\'s safe. Sing louder."',1,'"Louder! Yes. That\'s always my plan." He seems a bit lost in thought, though.']]},
    {lines:[['pip','I finished it! The Ballad of the Wayfinder! It\'s about you.'],['pip','Forty-two verses. The town crier wants to perform it at the fountain.'],['pip','Verse thirty is just you eating soup. It\'s my favourite.']],
      choices:[['"Will you sing it to me first?"',3,'Pip sings all forty-two verses. The whole inn joins in on "and the soup was very hot." Your heart is full.'],['"Forty-two is a lot of verses."',2,'"Forty-THREE if you keep complaining. There\'s plenty about your snoring."'],['"Could you cut the soup verse?"',1,'"NEVER. The soup verse is the heart of the ballad."']]}
  ],
  brakka: [
    {lines:[['brakka','Arm wrestle. Now. Loser buys the next round.'],['you','I just sat down.'],['brakka','Good. Your arm\'s rested.']],
      choices:[['Roll up your sleeve.',3,'You lose in under a second. Brakka roars with laughter and buys the round anyway. "Brave! Stupid, but brave!"'],['"Best two out of three?"',2,'"Two out of three? You\'re planning to lose twice? Ha! Fine."'],['"I\'d rather not lose an arm."',1,'"Hmph. Soft." She pushes a mug toward you all the same.']]},
    {lines:[['brakka','You don\'t ask about my clan. Everyone asks.'],['you','You\'ll tell me when you want to.'],['brakka','...Huh. Strange human.'],['brakka','They said I was too loud for the clan. So I got louder somewhere else.']],
      choices:[['"Loud suits you. This party needs it."',3,'Brakka stares at you, then thumps your shoulder so hard you nearly fall off the bench. "Ha! Yes!"'],['"Their loss. Our gain."',2,'"Our gain," she repeats, like she\'s tasting the words. "I like that."'],['"Could you be quieter at breakfast, though?"',1,'"NO," says Brakka, at breakfast volume.']]},
    {lines:[['brakka','You took a hit for me today. Why?'],['you','You\'d have done the same.'],['brakka','I would. That\'s not the point. Nobody does it for me.'],['brakka','I don\'t know what to do with that.']],
      choices:[['"You don\'t have to do anything. Just let it happen."',3,'She looks at the fire for a long time. "...Fine. But next time, I take the hit. That\'s how this works now."'],['"Buy me a drink and we\'re square."',2,'"A drink? For my life? Cheap. I\'ll buy two."'],['"It was mostly an accident."',1,'"Liar." But she\'s smiling.']]}
  ],
  mira: [
    {lines:[['mira','You always save the last potion for someone else. I\'ve noticed.'],['mira','A healer notices these things.'],['mira','Who saves the last potion for you?']],
      choices:[['"You do. You always have."',3,'Mira\'s eyes shine. "Then I\'ll keep doing it. Always."'],['"I\'ll be fine. I\'m tough."',2,'"Mm-hm. Tough people need bandages too."'],['"Grimble makes extras. They mostly explode."',1,'"That\'s... exactly what worries me."']]},
    {lines:[['mira','I lit a candle at the Temple tonight. For every creature we befriended.'],['mira','They were so scared, at first. Then they just... came with us.'],['mira','I wonder if they know they\'re safe now.']],
      choices:[['"They know. They follow you around all day."',3,'"The flytrap follows me because I feed it," she laughs. But her smile is soft for the rest of the night.'],['"Kindness is a language everyone speaks."',2,'"Even the hellhound?" "Especially the hellhound."'],['"I hope they know that slime is not edible."',1,'"Who ate the slime?" she asks. "...Who ate the slime?"']]},
    {lines:[['mira','When this is over, I want to open a little clinic. Here, in Hearthstead.'],['mira','With a garden, and a cat, and too many teacups.'],['mira','Is that a silly dream?']],
      choices:[['"I\'ll help build it, brick by brick."',3,'"You\'d be terrible at bricks." She takes your hand. "Yes. Please."'],['"Not silly. Just very cosy."',2,'"Cosy is the whole point." She sketches teacups on a napkin.'],['"Can the cat be the head healer?"',1,'"The cat would be terrible at healing." She thinks. "...Assistant healer."']]}
  ],
  grimble: [
    {lines:[['grimble','Don\'t touch that. Or that. Or especially that.'],['grimble','I\'m distilling morning dew from the Garden into a gold-finding tonic!'],['grimble','Or a bomb. Hard to tell at this stage.']],
      choices:[['"Can I help stir?"',3,'"An apprentice! Finally!" He hands you goggles. They are too big. You are delighted.'],['"How do you tell the difference?"',2,'"If it goes boom, it\'s a bomb. Science!"'],['"I\'ll be... over there."',1,'"Coward!" he calls, cheerfully. Something hisses.']]},
    {lines:[['grimble','My eyebrows are growing back. Look. Look!'],['grimble','First time in eleven years.'],['grimble','I\'ve been careful lately. Mira says it\'s because I have friends now. Ridiculous.']],
      choices:[['"Not ridiculous. We\'d miss your eyebrows."',3,'"Sentimental nonsense," he mutters, polishing his goggles for a very long time.'],['"Mira\'s usually right."',2,'"Don\'t tell her that. She\'ll be unbearable."'],['"They looked better singed."',1,'"Finally, someone with taste!" He sets one on fire. Oops.']]},
    {lines:[['grimble','Here. Take it. Before I change my mind.'],['grimble','A compass. Brass, my own make. It doesn\'t point north.'],['grimble','It points to whoever made it. So you can always find the old dwarf. If you wanted to.']],
      choices:[['"I\'ll always want to."',3,'Grimble coughs, very loudly, and has something in his eye. Both eyes. "Dust," he insists.'],['"Does it work underground?"',2,'"Of course it does. I\'m a professional." It spins wildly. "...Mostly."'],['"Could it point to treasure instead?"',1,'"It points to the greatest treasure in the realms." He taps his chest. "Me."']]}
  ],
  nyx: [
    {lines:[['nyx','You\'re staring at the horns. Everyone does.'],['you','I was staring at the chains, actually.'],['nyx','...Huh. Most people pick the horns.'],['nyx','The chains are a pact. Old magic. Very boring. Lots of paperwork.']],
      choices:[['"Boring things can still be heavy."',3,'Nyx goes still. "...Yes," she says quietly. "They can." She pours you the good tea.'],['"I love paperwork. Show me."',2,'"You\'re a strange creature." She looks pleased anyway.'],['"The horns are nice too."',1,'"I know they are." She files one with a little nail file.']]},
    {lines:[['nyx','In the Hollow Gate I heard my name. My real one. Nobody\'s said it in years.'],['nyx','It frightened me. I don\'t like being frightened.'],['nyx','Forget I said anything.']],
      choices:[['"I won\'t forget. But I won\'t ask, either."',3,'She studies you with those golden eyes, then leans against your shoulder. "...Thank you."'],['"Do you want to tell me your name?"',2,'"Not yet." A smile. "Maybe someday, if you\'re lucky."'],['"Frightened? You? Never."',1,'"Flattery," she says. "Keep going." But she still looks pale.']]},
    {lines:[['nyx','I\'ve been rewriting my pact. Every night, one clause at a time.'],['nyx','Tonight I added one that says I keep the people I choose.'],['nyx','I chose you. Try not to make it weird.']],
      choices:[['"I choose you too."',3,'"That\'s the weird part," she says, and laughs for real, for the first time you can remember.'],['"Is there a clause about snacks?"',2,'"Clause nine. Very binding." She hands you a biscuit.'],['"Can I read the contract first?"',1,'"It\'s forty pages of fire runes." She rolls her eyes, fondly.']]}
  ],
  thorne: [
    {lines:[['thorne','I\'ve catalogued every treasure in your collection. Alphabetically. By weight. By smell.'],['thorne','Don\'t ask about the smell list.'],['thorne','You\'re missing an entire shelf of gems, by the way. It\'s distracting.']],
      choices:[['"Will you help me find them?"',3,'"Obviously. I\'ve already drawn up a map." He produces it, smugly. It is excellent.'],['"Which one smells best?"',2,'"The cinnamon roll. Obviously. Even though it\'s not a cinnamon roll."'],['"I like it a bit messy."',1,'Thorne makes a sound like a kettle.']]},
    {lines:[['thorne','I was thrown out of the Academy at sixteen.'],['thorne','For setting the Lost Archive on fire. Partly on fire. A modest fire.'],['thorne','Nobody\'s ever asked if it was on purpose.']],
      choices:[['"Was it?"',3,'"No. I was trying to light a star." He smiles, the real kind. "Nobody asks. Thank you."'],['"Their loss."',2,'"Precisely what I keep telling them. By letter. Weekly."'],['"Remind me not to lend you books."',1,'"I would never burn a borrowed book." He sniffs. "Only my own."']]},
    {lines:[['thorne','I calculated the odds of us all surviving this. They were terrible.'],['thorne','Then I did the maths again, counting you. They were much better.'],['thorne','It\'s not scientific. I checked three times.']],
      choices:[['"Maybe some things aren\'t maths."',3,'"Absurd," Thorne says, and then, softer: "...but perhaps." He doesn\'t let go of your sleeve.'],['"What were the new odds?"',2,'"Good enough." He pushes up his spectacles. "Good enough for me."'],['"Did you count Brakka twice?"',1,'"Brakka counts as two. That\'s just mathematics."']]}
  ],
  sylas: [
    {lines:[['sylas','I\'ve been robbed! My purse is gone!'],['you','It\'s on your belt.'],['sylas','Ah, so it is. Force of habit. I check whether anyone is better than me.'],['sylas','Nobody ever is. It\'s lonely at the top.']],
      choices:[['Hand back the ring you lifted from him earlier.',3,'Sylas stares at the ring, then at you, then laughs until he cries. "Oh, I LIKE you."'],['"Must be exhausting, being so good."',2,'"You have no idea." He sighs, theatrically.'],['"I could try to rob you."',1,'"You could try," he agrees, smugly.']]},
    {lines:[['sylas','Elves live a long time. Long enough to watch everyone you like get old.'],['sylas','So I stopped liking people. Much simpler.'],['you','How\'s that going?'],['sylas','Terribly. You\'re all very annoying about it.']],
      choices:[['"Then we\'ll be annoying for as long as we can."',3,'"Promise?" He says it lightly. He doesn\'t mean it lightly.'],['"You could write us down. Remember us."',2,'"Pip will handle that. In forty verses." But he looks thoughtful.'],['"Maybe like fewer people?"',1,'"I\'m trying! You keep making it hard."']]},
    {lines:[['sylas','I bought something today. With money. Legally.'],['sylas','It\'s a house. In Hearthstead. Small. Blue door.'],['sylas','First time in two hundred years I\'ve wanted a key that I didn\'t steal.']],
      choices:[['"Will you give me a spare?"',3,'He already has one, on a ribbon. "I was hoping you\'d ask," he admits. "Don\'t tell anyone I hoped."'],['"Blue suits you."',2,'"Everything suits me. But thank you for noticing."'],['"Did the owner know they sold it?"',1,'"...Mostly," says Sylas.']]}
  ]
};

// Once a hero's talks run out, evenings are quieter but still worth a little affinity.
export const quiet = {
  arin:['Arin teaches you a knot his father taught him. It\'s a very good knot.','Arin falls asleep mid-sentence, sword across his knees. You put a blanket over him.'],
  lyra:['Lyra names every star she can see, then makes up names for the rest.','Lyra feeds the inn cat bits of her supper when she thinks no one is looking.'],
  pip:['Pip teaches the whole inn a song with very rude hand gestures.','Pip falls asleep on the bar with his lute as a pillow.'],
  brakka:['Brakka arm wrestles the innkeeper, the blacksmith and a very surprised horse.','Brakka tells a story about a bear. The ending is mostly yelling. It\'s great.'],
  mira:['Mira braids your hair while telling stories about the Temple\'s grumpiest priest.','Mira and you share a pot of tea and watch the snow fall.'],
  grimble:['Grimble shows you how to make sparks dance in a bottle. Nothing explodes. Much.','Grimble wins at cards, loses at cards, then accuses the cat of cheating.'],
  nyx:['Nyx reads your fortune in the tea leaves. It says you\'ll find more spoons.','Nyx lets you try on her chains. They\'re heavier than they look.'],
  thorne:['Thorne explains constellations until the fire burns down to embers.','Thorne reorganises the inn\'s bookshelf. The innkeeper pretends to be annoyed.'],
  sylas:['Sylas teaches you to palm a coin. You drop it four times. He\'s delighted.','Sylas sings an elvish song, very quietly, so only you can hear it.']
};
