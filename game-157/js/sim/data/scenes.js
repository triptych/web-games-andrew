// The story. A scene is a list of steps:
//   ['who', 'text']                       a line (who: narrator, corwen, pell, marisol, ilo, kestrel, vaskhar,
//                                         echo, wennick, tam, gubb, nan, or any name shown as-is)
//   { choice: [{ label, bond: { id: n }, lines: [...] }] }   the player picks; lines play after
//   { join: 'pell' } { flag: 'name' } { give: 'trinket' } { cg: 'key' } { bg: 'key' } { music: 'key' } { voice: 'id' }
// Scenes are pure data; js/sim/game.js plays them one step per command so a save can land mid-scene.

export const SPEAKERS = {
    narrator: { name: '', color: '#d8cfb8' },
    corwen: { name: 'Corwen', color: '#9fb8ff' },
    pell: { name: 'Pell', color: '#e8b04a' },
    marisol: { name: 'Marisol', color: '#4fb6c9' },
    ilo: { name: 'Brother Ilo', color: '#d6c08a' },
    kestrel: { name: 'Kestrel', color: '#b48be6' },
    vaskhar: { name: 'Vaskhar', color: '#c9c3d6' },
    echo: { name: 'The Echo', color: '#c9c3d6' },
    wennick: { name: 'Wennick (remembered)', color: '#c8e0a0' },
    tam: { name: 'Tam', color: '#f0a080' },
    gubb: { name: 'Gubb', color: '#90b070' },
    nan: { name: 'Nan Petrie', color: '#f0c0a0' },
};

export const SCENES = {
    // ================================================================== PROLOGUE
    prologue: [
        { bg: 'citadel' }, { music: 'citadel' },
        { voice: 'n_open' },
        ['narrator', 'For forty years the Hollow King ate the colour out of the world.'],
        ['narrator', 'Villages went grey. Rivers went still. People forgot their own names and stood in the fields like scarecrows, waiting for nothing.'],
        ['narrator', 'And for forty years one wizard walked against him. Tonight, in the throne room of the Hollow Citadel, the wizard is the only one left standing.'],
        { voice: 'v_hello' },
        ['vaskhar', 'Corwen. Still you. Of course it is still you.'],
        ['corwen', 'Hello, Vask. You look terrible.'],
        ['vaskhar', 'I look like what I chose. You look like what you refused to choose. Old. Tired. Ninety-nine circles of power and nothing to show for it but a bad back.'],
        ['corwen', 'It\'s a very bad back. I came a long way.'],
        ['vaskhar', 'Then come the rest of it.'],
        ['narrator', 'This is the last battle of the war. Corwen is at the height of his power. Nothing here can stand against him for long.'],
    ],
    curse: [
        { bg: 'citadel' },
        ['narrator', 'The Hollow King falls to one knee. Grey dust pours off him like sand from a broken glass.'],
        ['vaskhar', 'Listen. Listen, Corwen. I have one thing left, and I have kept it for you.'],
        { voice: 'v_curse' },
        ['vaskhar', 'Everything you learned, you will unlearn. Every spell will leave you the way it came: one at a time, and you will remember each one as it goes.'],
        ['vaskhar', 'You will end as I began. Nothing. A man at level nothing. And then we\'ll see which of us was right.'],
        ['narrator', 'He touches Corwen\'s wrist. Cold goes into him like water into sand.'],
        ['corwen', 'Vask —'],
        ['narrator', 'But the Hollow King is only dust, and a crown, and a ring on the flagstones that is the only thing in the room with any colour.'],
        ['corwen', '...Level nothing. Well.'],
        { voice: 'c_hurry' },
        ['corwen', 'Then I suppose I had better hurry.'],
        ['narrator', 'He knows where he wants to go. He has known for fifty years, since a summer when he was ten, and his father took him to the sea at a town called Saltmere.'],
        ['narrator', 'He has never been back. He has been busy. He has been, for most of his life, extremely busy.'],
        ['corwen', 'South, then. All the way south. Somewhere with gulls.'],
    ],
    gate_before: [
        ['narrator', 'The Hollow King\'s last soldiers still guard the broken gate, grey and patient as stones.'],
        ['corwen', 'You can go home now. All of you. It\'s over.'],
        ['narrator', 'They do not hear him. They raise their spears. They will have to be reminded.'],
        ['narrator', 'Hollowed things have a Shell. Strike them with what they fear and the Shell cracks; break it all and, for a moment, they remember who they were.'],
    ],
    meet_pell: [
        ['narrator', 'Outside the gate a boy in a yellow tabard is digging through rubble with his bare hands.'],
        { voice: 'p_meet' },
        ['pell', 'Where is she? You\'re the wizard. She went in with you. Dame Orla Ashby. Where is she?'],
        ['corwen', '...You\'re her son.'],
        ['pell', 'I\'m her squire. ...I\'m her son. Where is she?'],
        ['narrator', 'Corwen tells him. It does not take long. Orla stepped in front of the Hollow King\'s first blow with her shield, and in front of the second with nothing.'],
        ['pell', 'And you just — kept going.'],
        ['corwen', 'Yes. That was what she wanted. She was very clear.'],
        ['pell', 'That\'s her shield. On your back.'],
        ['corwen', 'Yes.'],
        { choice: [
            { label: 'Offer him the shield now.', bond: { pell: 4 }, lines: [
                ['corwen', 'Take it. It\'s yours more than mine.'],
                ['pell', '...No. Not yet. I can\'t carry it yet. You carry it. And when I\'m — when I can — you give it back.'],
            ] },
            { label: 'Tell him she was the bravest knight you knew.', bond: { pell: 6 }, lines: [
                ['corwen', 'She was the bravest knight I ever knew, and I knew all of them.'],
                ['pell', 'I know that. I knew that before you. ...Thank you for saying it anyway.'],
            ] },
        ] },
        ['pell', 'Where are you going now?'],
        ['corwen', 'South. To the sea. I\'ve been cursed, and I\'m going to retire somewhere quiet before it finishes with me.'],
        ['pell', 'Then I\'m coming. She\'d skin me if I let her wizard walk off alone. And I want — I want to hear about her. All of it. On the way.'],
        { join: 'pell' },
    ],
    cairn: [
        { bg: 'camp' }, { music: 'camp' },
        ['narrator', 'They build a cairn for Orla Ashby on the hill outside the Citadel, where you can see a long way south.'],
        ['pell', 'She hated speeches.'],
        ['corwen', 'Then I won\'t make one.'],
        ['narrator', 'They sit by the fire. Corwen feels the curse moving in him, quiet and certain as a tide going out.'],
        ['narrator', 'Camps are where you rest. Spend time with your companions: talk, give a gift you found on the road, or use a spell you still know to do something kind. A spell you have lost cannot be spent this way.'],
    ],

    // ================================================================== CHAPTER I
    ch1_open: [
        { bg: 'marches' }, { music: 'road' },
        ['narrator', 'Chapter I. The Ashen Marches.'],
        ['narrator', 'South of the Citadel the farmland is grey for a hundred miles. Not burned: emptied. The wheat stands upright with nothing inside it.'],
        ['pell', 'Did you fight here?'],
        ['corwen', 'Twice. We lost both times.'],
        ['pell', 'Mum said you never lost.'],
        ['corwen', 'Your mother was very loyal and a terrible liar.'],
    ],
    emberwick: [
        { bg: 'marches' },
        ['narrator', 'Emberwick was a village of bakers. Now its people sit in their doorways with flour on their hands and nothing in their eyes.'],
        ['tam', 'Are you the wizard? The real one?'],
        ['corwen', 'I\'m a real one. I\'m not sure I\'m the one.'],
        ['tam', 'Old Clover\'s gone grey. Our ox. She was the biggest ox in the Marches. Now she just stands in the far pasture and if you go near she screams.'],
        ['pell', 'We\'ll get her back. Won\'t we?'],
        ['corwen', 'We\'ll try. And the village too, if they\'ll let us.'],
        ['narrator', 'Every Hollowed thing you restore leaves something behind: Gratitude. Spend it in villages to bring them back to life.'],
    ],
    scarecrows_after: [
        ['narrator', 'When the scarecrows fall, a farmer comes out of the hedge, looks at the field for a long time, and goes to fetch his scythe.'],
        ['pell', 'That one had a smile sewn on. Who sews a smile on a scarecrow?'],
        ['corwen', 'Someone who wanted the crows to feel welcome, I think. Just not too welcome.'],
        { give: 'feather' },
    ],
    clover_before: [
        ['narrator', 'In the far pasture an ox the size of a cottage stands with her head down. Ash steams off her back.'],
        ['tam', 'That\'s her! Don\'t hurt her! Please don\'t hurt her —'],
        ['corwen', 'We won\'t. We\'re going to remind her.'],
    ],
    clover_after: [
        ['tam', 'CLOVER!'],
        ['narrator', 'The girl runs across the pasture and throws her arms around one enormous leg. Old Clover lowers her head and breathes on her.'],
        ['pell', 'Huh. I didn\'t cry. I want that written down. I didn\'t.'],
        ['corwen', 'Noted.'],
        ['narrator', 'That night Corwen feels the curse take a long step. The Marches are behind them. So, already, is a part of him.'],
    ],

    // ================================================================== CHAPTER II
    lockford: [
        { bg: 'river' }, { music: 'road' },
        ['narrator', 'Chapter II. The Long River.'],
        ['narrator', 'The River Aldwater should run all the way to the sea. At Lockford it stops dead: a grey, glassy stillness behind the great lock, and boats stuck in it like flies in amber.'],
        ['marisol', 'If you\'re selling something, I\'ve no money. If you\'re buying, I\'ve a boat that doesn\'t go anywhere.'],
        ['corwen', 'Neither, I\'m afraid. We\'re walking south.'],
        ['marisol', 'Everyone was walking south three years ago. Then the lock froze and the river stopped and we all stopped with it.'],
        ['marisol', 'Marisol Quell. Saltmere born, Saltmere bound, apparently never arriving.'],
        ['corwen', 'Saltmere? You\'re from Saltmere?'],
        ['marisol', 'You say that like I said I was from the moon. ...Oh. Oh, you\'re the wizard. The Archmage. You look like my uncle after a wedding.'],
        ['pell', 'He IS the Archmage. He\'s just cursed.'],
        ['marisol', 'Aren\'t we all, love.'],
        { choice: [
            { label: '"We\'re going to Saltmere too. Walk with us."', bond: { marisol: 6 }, lines: [
                ['marisol', 'Straight to it. I like that. Fine. But I\'m not carrying anybody.'],
            ] },
            { label: '"Tell me about Saltmere. Is it as I remember?"', bond: { marisol: 8 }, lines: [
                ['marisol', 'Depends what you remember. Gulls? Fish stew? A lighthouse that leans a bit to the left?'],
                ['corwen', 'All three. And a girl who threw a crab at me.'],
                ['marisol', '...Could have been anyone. We all threw crabs. Come on, then. I\'ll show you if it\'s still there.'],
            ] },
        ] },
        { join: 'marisol' },
        ['marisol', 'First we have to get past Gubb. He\'s the troll who keeps the lock. Used to give children rides on his shoulders. Now he just stands in the gates and nothing moves.'],
    ],
    millpond_after: [
        ['narrator', 'The mill wheel creaks and, very slowly, turns.'],
        ['marisol', 'Look at that. Moving water. I\'d forgotten what it sounds like.'],
        { give: 'whetstone' },
    ],
    gubb_before: [
        ['narrator', 'Gubb stands in the great lock with the river held behind him, grey as a gravestone.'],
        ['gubb', 'No. ...No through. Nothing through. Nothing goes. Nothing goes away anymore.'],
        ['marisol', 'Gubb, it\'s me. It\'s Mari. You gave me a ride when I was six. You said I was the loudest child on the river.'],
        ['gubb', 'Nothing. Goes. AWAY.'],
    ],
    gubb_after: [
        { voice: 'g_gubb' },
        ['gubb', 'Oh. Oh, Mari. I was being awful, wasn\'t I.'],
        ['marisol', 'Dreadful, love. Open the gates.'],
        ['narrator', 'The lock gates swing. Three years of river let go at once, and the stuck boats lurch, and everybody on the quay cheers.'],
        ['narrator', 'They ride the current south on Marisol\'s old boat. Corwen sits in the bow with his hand in the water, and feels the curse ebbing out of him with the river.'],
    ],

    // ================================================================== CHAPTER III
    ch3_open: [
        { bg: 'fen' }, { music: 'fen' },
        ['narrator', 'Chapter III. Greyfen.'],
        ['narrator', 'The river spreads into marsh. In the war the Hollow King broke the Greyfen dam, and the water rose over the Abbey of St. Wend in a single night.'],
        ['corwen', 'I knew the brothers here. I borrowed something from them, once.'],
        ['marisol', 'And never gave it back, I\'ll bet. You\'ve the face of a man who never returns a pie dish.'],
    ],
    abbey: [
        { bg: 'fen' },
        ['narrator', 'The abbey stands knee-deep in black water. One monk is sweeping the steps, which is useless, and he is doing it very carefully.'],
        ['ilo', 'Visitors. Forgive me, the guest house is somewhat underwater. Can I offer you a dry step? This one\'s quite dry. I keep it that way.'],
        ['corwen', 'Brother... Ilo? Ilo Farrow? You were a novice. You carried the abbot\'s ledger.'],
        ['ilo', '...Corwen Hale. The archmage who borrowed our lantern.'],
        ['corwen', 'For the war.'],
        ['ilo', 'For thirty years.'],
        ['narrator', 'Ilo tells them. The dam broke at night. Twenty-three brothers. He was on the bell tower, ringing the alarm, and the water stopped two steps below him.'],
        ['ilo', 'I still say the hours. Every one. I just don\'t think anyone is listening.'],
        ['ilo', 'I don\'t say that to be sad. It\'s only true. I keep the hours because it would be rude to the brothers to stop.'],
        { choice: [
            { label: '"Then let us listen. We\'ll keep the hours with you."', bond: { ilo: 8 }, lines: [
                ['ilo', '...That\'s the kindest heresy I\'ve heard in years. Very well. Compline is at nine. Don\'t be late; God isn\'t, apparently.'],
            ] },
            { label: '"I\'m sorry about the lantern. I\'m sorry about all of it."', bond: { ilo: 6 }, lines: [
                ['ilo', 'The lantern wasn\'t what drowned them. You know that. ...But thank you. Apologies are like prayers. Somebody ought to hear them.'],
            ] },
        ] },
        ['ilo', 'The bell is wrong. The big bell. Since the flood it rings by itself, and when it rings you forget why you were ever happy. If you could... I would like to come with you, to the tower. I\'ve sat under that sound long enough.'],
        { join: 'ilo' },
    ],
    cloister_after: [
        ['narrator', 'Two young brothers, restored, kneel to Ilo in the flooded cloister and then are only light on the water.'],
        ['ilo', 'Brother Simeon. Brother Paul. They used to steal the communion bread and blame the cat.'],
        ['ilo', 'We didn\'t have a cat.'],
    ],
    bell_before: [
        ['narrator', 'The great bell of St. Wend hangs in the drowned tower, grey and humming. When it swings, the whole fen goes still.'],
        ['ilo', 'I rang this bell every morning for thirty years. I rang it the night of the flood. I want to ring it one more time and hear it right.'],
    ],
    bell_after: [
        ['narrator', 'The bell rings, clear and true, and every bird in Greyfen rises at once.'],
        ['ilo', 'Oh.'],
        { voice: 'i_bell' },
        ['ilo', 'That\'s it. That\'s the sound. I thought I\'d made it up.'],
        ['narrator', 'He stands in the tower with his hand on the bronze for a long time. Nobody hurries him.'],
    ],

    // ================================================================== CHAPTER IV
    ch4_open: [
        { bg: 'thornwood' }, { music: 'fen' },
        ['narrator', 'Chapter IV. The Thornwood.'],
        ['narrator', 'Corwen is not strong anymore. He can feel it now on the road: in his knees, in the cold, in how often he has to stop.'],
        ['narrator', 'And something is following them. It has been since the fen.'],
        ['pell', 'I saw her. A woman with a bow. In the trees, every day, keeping pace.'],
        ['corwen', 'Her name is Kestrel. She was the Hollow King\'s Hound. If he fell, she was sworn to kill me.'],
        ['marisol', 'And you\'re telling us NOW?'],
        ['corwen', 'I was hoping she\'d get bored.'],
    ],
    thornhollow: [
        { bg: 'thornwood' },
        ['narrator', 'Thornhollow is a woodcutters\' village swallowed by briars. The Hollow King\'s riders took its children, thirty years ago, to raise in his court.'],
        ['ilo', 'There are names painted on the doors. Under the thorns. Look.'],
        ['corwen', 'Leave them be for now. Someone may want to find their own.'],
    ],
    hound_before: [
        ['narrator', 'She is waiting for them in the clearing, an arrow already on the string. On her wrist, a brand glows violet through the skin.'],
        { voice: 'k_hound' },
        ['kestrel', 'Archmage. You\'re slower than you were. Much slower. I could have done this in Greyfen.'],
        ['corwen', 'Why didn\'t you?'],
        ['kestrel', '...The brand says I kill you. It burns every day I don\'t. I wanted to see what you\'d do. You just kept walking. You kept helping things.'],
        ['kestrel', 'It doesn\'t matter. Stand aside, children. This is between me and the old man.'],
        ['pell', 'Not a chance.'],
    ],
    hound_after: [
        ['kestrel', 'Finish it, then.'],
        ['corwen', 'No.'],
        ['kestrel', 'You have to. If you don\'t, I have to. Don\'t you understand? It doesn\'t STOP.'],
        ['corwen', 'Then walk with us until it does. I have something of his. A ring. It might be what unbinds you, or it might not, but I\'ll need to be weaker before I can let it go.'],
        ['kestrel', '...The brand says I kill you. It doesn\'t say when.'],
        ['marisol', 'That\'s the most romantic thing I\'ve ever heard and I\'m not even sure it\'s a joke.'],
        { join: 'kestrel' },
        ['narrator', 'While the ring is not hers, the brand burns her a little every turn in battle. Give her the Ring of Unbinding at an Ebb to set her free.'],
    ],
    hunters_camp: [
        { bg: 'camp' },
        ['narrator', 'Kestrel sits apart from the fire, knees drawn up, watching Corwen the way you watch weather.'],
        ['ilo', 'You can come closer. We don\'t bite. Pell bites, a little, but only food.'],
        ['kestrel', 'I\'m fine here.'],
        ['narrator', 'She is still there in the morning. She is a little closer.'],
    ],
    hollowoak_after: [
        ['narrator', 'The great oak at the forest\'s edge shakes off its thorns, and its leaves come out all at once, absurdly green.'],
        ['kestrel', 'I grew up eleven miles from here. I never knew. They told me I was born in the court.'],
        { give: 'carvedfox' },
    ],

    // ================================================================== CHAPTER V
    ch5_open: [
        { bg: 'snow' }, { music: 'snow' },
        ['narrator', 'Chapter V. Skyreach Pass.'],
        ['narrator', 'The only road south goes over the mountains. Halfway up is the observatory where a frightened boy once came to learn magic from a man called Wennick.'],
        ['corwen', 'I was fourteen. I wanted magic because I wanted to be useful. I thought if I were useful enough nobody would ever leave.'],
        ['ilo', 'Did it work?'],
        ['corwen', 'Not even slightly.'],
    ],
    observatory: [
        { bg: 'snow' },
        ['narrator', 'The observatory is cold and dark, the great lens fogged, the orrery stopped. Behind it, under a starwood tree, a grave.'],
        ['corwen', 'Wennick. I came back. I said I would.'],
        { voice: 'w_wennick' },
        ['wennick', 'Magic is heavy, lad. You carry it as long as you have to and then you put it down somewhere the sea can take it. That\'s all. That\'s the whole trick.'],
        ['corwen', 'He said that every winter. I thought he meant it as a metaphor.'],
        ['narrator', 'Two students came to Wennick that year. One was Corwen. The other was a clever, laughing boy named Vaskhar.'],
        ['pell', 'The Hollow King learned here? With you?'],
        ['corwen', 'We were best friends for nine years. When Wennick died, Vask couldn\'t bear that a man so great could just... stop. So he decided he never would. He took the colour out of the world to keep himself full.'],
        ['corwen', 'And I let him. For too long. Because he was my friend and I didn\'t want to be the one to stop him.'],
        { choice: [
            { label: 'Say nothing. Stand at the grave a while.', bond: { pell: 4, marisol: 4, ilo: 4, kestrel: 4 }, lines: [
                ['narrator', 'Nobody says anything. One by one they come and stand with him, and the snow comes down, and that is enough.'],
            ] },
            { label: '"Forgive me. Both of you."', bond: { ilo: 8, kestrel: 4 }, lines: [
                ['ilo', 'They would. You know they would. The question is whether you will.'],
            ] },
        ] },
    ],
    storm: [
        { bg: 'camp' },
        ['narrator', 'The storm comes over Skyreach at dusk. By midnight Corwen cannot feel his hands.'],
        ['narrator', 'He tries to call a fire and gets a spark. He tries again and gets nothing. He is too cold to be frightened, which frightens him.'],
        ['kestrel', 'Hey. Hey. Look at me. Stay awake, old man.'],
        ['marisol', 'Pell, the blankets. All of them. Ilo, get behind him. Everybody close.'],
        ['narrator', 'They pile around him like puppies, and Pell builds the fire with flint and swearing, the way his mother did, and Ilo prays out loud for the first time in years.'],
        ['narrator', 'In the morning Corwen is alive. He lies in the middle of them and understands something he should have learned at fourteen: he does not have to be useful to be kept.'],
    ],
    wyrm_before: [
        ['narrator', 'At the top of the pass a great white wyrm coils across the saddle, grey-eyed and freezing the air around it.'],
        ['corwen', 'Halvard. Wennick\'s wyrm. He used to eat apples out of our hands.'],
        ['pell', 'He doesn\'t look hungry for apples.'],
    ],
    wyrm_after: [
        ['narrator', 'Halvard puts his great head in Corwen\'s lap. He still smells of apples.'],
        { voice: 'c_wyrm' },
        ['corwen', 'Hello, old friend. I don\'t have any. I\'m sorry. I\'m not anything much, anymore.'],
        ['narrator', 'The wyrm doesn\'t seem to mind. Below them, beyond the mountains, a long blue line lies across the world.'],
        ['marisol', 'There. Look. There it is.'],
    ],

    // ================================================================== CHAPTER VI
    first_sea: [
        { bg: 'coast' }, { music: 'coast' },
        ['narrator', 'Chapter VI. The Lantern Coast.'],
        { voice: 'n_sea' },
        ['narrator', 'And there it is. The sea.'],
        ['narrator', 'It is grey, here, and too still. But it is the sea. Corwen sits down on the cliff road and cannot get up for a while.'],
        ['corwen', 'I was ten. I didn\'t think it would still be here.'],
        ['marisol', 'It\'s always here, love. That\'s the whole problem with it.'],
        ['narrator', 'She has not looked straight at it once. She is looking now.'],
    ],
    gullhaven: [
        { bg: 'coast' },
        ['narrator', 'Gullhaven\'s boats lie on the shingle, upside-down, grey with salt. Nobody has gone out in years. The ones who did never came back.'],
        ['marisol', 'Tobin sailed from here. My husband. Twelve years ago. The sea was still blue then; it just wanted him anyway.'],
        ['marisol', 'Since then I\'ve hated it. And I\'ve walked three hundred miles to live next to it. Make it make sense, wizard.'],
        { choice: [
            { label: '"You don\'t go home to the sea. You go home to the people beside it."', bond: { marisol: 10 }, lines: [
                ['marisol', '...Well. Look at you, saying the right thing. Don\'t make a habit of it.'],
            ] },
            { label: '"I can\'t. I\'m not sure love is supposed to make sense."', bond: { marisol: 8 }, lines: [
                ['marisol', 'No. No, it\'s not, is it. Bloody useless thing.'],
            ] },
        ] },
        ['marisol', 'There\'s something in the bay. The Grey Tide, they call it. Big as a church. It\'s why the sea is wrong.'],
    ],
    greytide_before: [
        ['narrator', 'The bay heaves. Something vast and grey rises out of it, and the water pours off its sides like ash.'],
        ['marisol', 'Twelve years I\'ve been afraid of you. That\'s long enough.'],
    ],
    greytide_after: [
        ['narrator', 'The leviathan rolls over in the bay, and the grey runs off her like rain, and the sea behind her is suddenly, impossibly blue.'],
        { voice: 'm_tide' },
        ['marisol', 'There you are. There you are, you old bastard. I missed you.'],
        ['narrator', 'She is not talking to the leviathan. She walks into the surf up to her knees and stands there, crying and laughing, and nobody goes after her because nobody needs to.'],
        ['narrator', 'Saltmere is one day down the coast.'],
    ],

    // ================================================================== CHAPTER VII
    saltmere: [
        { bg: 'saltmere' }, { music: 'coast' },
        ['narrator', 'Chapter VII. Saltmere.'],
        ['narrator', 'They come into Saltmere at dusk. The lighthouse leans a little to the left. The gulls are exactly as rude as he remembered.'],
        ['narrator', 'But the town is grey. Not ruined: waiting. The people stand at their windows and look out to sea, all of them, the same way.'],
        ['nan', 'Mari? Marisol Quell? Is that you or am I hollow and dreaming?'],
        ['marisol', 'Nan! Nan Petrie, you old crab —'],
        ['nan', 'Don\'t you "old crab" me. Something came three nights ago. Up in the lighthouse. Since then everyone\'s going grey. It asked for a wizard. By name.'],
        ['corwen', '...Of course it did.'],
    ],
    lastnight: [
        { bg: 'camp' }, { music: 'camp' },
        ['narrator', 'The last night. They make a fire on the cliff under the lighthouse, and nobody wants to sleep.'],
        ['corwen', 'Whatever is up there, it\'s the last of him. The curse, wearing his face. I won\'t have much left to fight it with.'],
        ['pell', 'Then we fight it. That\'s what we\'re for.'],
        ['kestrel', 'I\'ve been keeping count. You won\'t be able to do anything at all, soon. So stay behind me.'],
        ['ilo', 'I\'ll keep the hours tonight. All of them. Out loud. Somebody should.'],
        ['marisol', 'And tomorrow, when it\'s done, you\'ll eat the worst fish stew on the coast and you\'ll like it.'],
        ['narrator', 'Spend this last night with them. It is the last time Corwen will do anything with magic.'],
    ],
    echo_before: [
        { bg: 'lighthouse' }, { music: 'boss' },
        ['narrator', 'At the top of Saltmere Light, where the great lamp should be, the Echo waits. It wears Vaskhar\'s face. Not the King\'s: the boy\'s, from the observatory roof.'],
        { voice: 'e_echo' },
        ['echo', 'Corwen. You came. You always do. Look at you, though. Look how little is left.'],
        ['corwen', 'Enough to come up the stairs. Only just.'],
        ['echo', 'I\'m what\'s left of the curse. The last of him. When you hit nothing, I get to keep everything you dropped on the way. Every spell. Every memory. That was the bargain.'],
        ['echo', 'Unless you hold on. Hold on, Corwen. Keep something. Be like me, just a little, and I\'ll have to go away hungry.'],
        { voice: 'c_no' },
        ['corwen', 'No. I don\'t think I will.'],
        ['narrator', 'In this battle Corwen can Let Go: give up something he still holds, on purpose, to break the Echo\'s Shell. It is the only spell he has left that matters.'],
    ],
    finale: [
        { bg: 'lighthouse' }, { music: 'ending' },
        { voice: 'n_end' },
        ['narrator', 'The Echo is gone. The great lamp of Saltmere Light catches by itself, and turns, and lays a long gold road across the water.'],
        ['narrator', 'Down in the town, windows are opening. People are calling to each other in the street, the way people do after a storm.'],
        ['narrator', 'And Corwen Hale, who was the Archmage of the Ninth Circle, who held a city\'s children in light for eleven hours, who ended a war with a word —'],
        ['narrator', 'sits down on the lighthouse steps, at level nothing, and is just an old man who is very, very tired.'],
        ['corwen', 'Well. That\'s that, then.'],
        { voice: 'c_names' },
        ['corwen', 'It\'s funny. I thought there\'d be nothing left. But I still know all your names.'],
        { voice: 'n_claim' },
        ['narrator', 'The curse took what the magic gave him. It never had any claim on the rest.'],
    ],
};

/**
 * Bond scenes: one at each heart for each companion, played at camp on Talk when the heart is reached.
 * Index = heart number - 1.
 */
export const BOND_SCENES = {
    pell: [
        [
            ['pell', 'Can I ask how she — what she was like? In the war. Not the stories. Her.'],
            ['corwen', 'She sang when she was frightened. Badly. Always the same song, "The Miller\'s Daughter", and she only knew the first verse.'],
            ['pell', '...She sang it to me when I had fevers. Just the first verse. Over and over. I thought that was all there was.'],
            ['corwen', 'I\'ll teach you the second verse. It\'s quite rude.'],
        ],
        [
            ['pell', 'I hated you. At the gate. I want you to know I hated you a lot.'],
            ['corwen', 'I know. It was very sensible of you.'],
            ['pell', 'I don\'t anymore. I tried to keep it going and it just... went. Like your spells. Is that what it feels like for you?'],
            ['corwen', 'A bit. Except I don\'t mind losing the hate. It was very heavy, wasn\'t it.'],
        ],
        [
            ['pell', 'Show me how you hold a staff. In case. When you can\'t.'],
            ['narrator', 'Corwen shows him. Pell is hopeless at it and refuses to give up and is, by the end of the night, slightly less hopeless.'],
            ['pell', 'You\'re a good teacher. Mum said you were impossible to learn from.'],
            ['corwen', 'I was. I\'ve had to slow down.'],
        ],
        [
            ['pell', 'What\'s going to happen to me? After? I was a squire. There\'s no knight left to squire for.'],
            ['corwen', 'You could be the knight.'],
            ['pell', 'Knights need a lord. A cause.'],
            ['corwen', 'Saltmere hasn\'t got a knight. It\'s got a lot of gulls who need telling off. I\'d call that a cause.'],
            ['pell', '...You want me to stay. In Saltmere. Near you.'],
            ['corwen', 'Only if you wanted to. I\'d like it. That\'s all.'],
        ],
        [
            ['pell', 'I\'ve been thinking. She stepped in front of you. And I used to think — why him, why not me? Why didn\'t she stay home with me?'],
            ['pell', 'But I get it now. You\'d have done the same. You ARE doing the same. Every day you give something up so we can keep going.'],
            { voice: 'p_cause' },
            ['pell', 'So. I\'m going to step in front of you now. Whenever I need to. That\'s my cause. Don\'t argue.'],
            ['corwen', 'I wouldn\'t dare. You have her face when you say it.'],
        ],
    ],
    marisol: [
        [
            ['marisol', 'Tell me something true about you. Not the war, not the magic. Something small.'],
            ['corwen', 'I can\'t whistle. I tried for fifty years. I can call lightning but I cannot whistle.'],
            ['marisol', 'Oh, that\'s tragic. That\'s the saddest thing you\'ve told me. Purse your lips. No — not like a fish —'],
            ['narrator', 'He still can\'t whistle. She laughs until she has hiccups.'],
        ],
        [
            ['marisol', 'Tobin was a terrible singer and a worse sailor and the kindest man in Saltmere. I married him in a borrowed dress and we were happy for nineteen years.'],
            ['marisol', 'People say "I\'m sorry" when I tell them and I want to say: don\'t be. Nineteen years. Do you know how lucky that is?'],
            ['corwen', 'I do. I never had nineteen of anything except war.'],
            ['marisol', '...Well. You\'re not dead yet, are you.'],
        ],
        [
            ['marisol', 'Do you remember the girl? The one who threw the crab?'],
            ['corwen', 'Vaguely. A little thing with a black braid and a very good arm. I was ten. She must have been...'],
            ['marisol', 'Not me, sadly. I\'d have been minus seven. But I like that you remember her. I like that you\'ve been carrying around one silly afternoon in Saltmere for fifty years.'],
            ['corwen', 'It was the happiest day of my life.'],
            ['marisol', 'Then let\'s beat it. Shouldn\'t be hard. I\'ve got a lot of crabs.'],
        ],
        [
            ['marisol', 'When we get there. When it\'s done and you\'ve got nothing left. Where will you live?'],
            ['corwen', 'I hadn\'t thought. An inn. A room with a view of the water. I can pay, for a while.'],
            ['marisol', 'An inn. On your own. Being brought soup by Nan Petrie, who will talk your ear off till you die of it.'],
            ['marisol', '...My house has two rooms and a terrible roof. That\'s all I\'m saying. I\'m not saying anything.'],
        ],
        [
            ['marisol', 'I wasn\'t going to fall in love again. I had it all planned out. I was going to be a sharp old widow with a pipe.'],
            ['corwen', 'You still could. I\'d buy you the pipe.'],
            ['marisol', 'You absolute fool. Come here.'],
            ['narrator', 'She kisses him by the campfire, briefly, as if it\'s something she\'s been meaning to get round to, and then puts her head on his shoulder and goes to sleep.'],
        ],
    ],
    ilo: [
        [
            ['ilo', 'May I ask what it\'s like? Losing them. The spells.'],
            ['corwen', 'Like remembering a room you\'re walking out of. Every detail, very clearly, once. And then the door.'],
            ['ilo', 'That sounds like grief.'],
            ['corwen', 'It is grief. But it\'s kind grief. I get to say goodbye. Most people don\'t.'],
            ['ilo', '...Most people don\'t. No.'],
        ],
        [
            ['ilo', 'Brother Amos was my teacher. He was very old, and very funny, and he died with his hand on the bell rope next to mine. I didn\'t let go of the rope for a whole day.'],
            ['ilo', 'I keep thinking if God were listening, Amos would have been the one to live. He was worth ten of me.'],
            ['corwen', 'Did Amos think that?'],
            ['ilo', '...No. He\'d have hit me with a psalter for saying it.'],
        ],
        [
            ['ilo', 'I watch you give everything away and get lighter. I think I\'ve been doing it wrong. I\'ve been holding on to the drowning. Every night. Like a relic.'],
            ['corwen', 'You could put it down for an evening. It\'ll still be there.'],
            ['ilo', 'That\'s what I\'m afraid of. That it won\'t be. That I\'ll forget them.'],
            ['corwen', 'You won\'t. I\'m losing everything and I still remember everyone. You don\'t forget people by being happy, Ilo.'],
        ],
        [
            ['ilo', 'I prayed tonight. Not the hours. Just — talking. Like you\'d talk to someone at a fire.'],
            ['corwen', 'Did anyone answer?'],
            ['ilo', 'No. But I didn\'t mind. I think the talking was the point. I think it always was.'],
            ['ilo', 'And you were here. That was a kind of answer.'],
        ],
        [
            ['ilo', 'I have no idea what I\'m going to do with myself when this is over. The abbey is dry now. The brothers are at peace. I\'m fifty-four and I\'ve never had a life that was mine.'],
            ['corwen', 'Saltmere has bees. Or it will, if someone keeps them.'],
            ['ilo', '...Corwen Hale, are you asking a monk to come and keep bees with you by the sea?'],
            ['corwen', 'I might be. I can\'t do much else.'],
            ['ilo', 'Then yes. Yes. God help me, yes.'],
            ['narrator', 'Ilo takes his hand. They sit like that until the fire is only embers, which takes a very long time, and neither of them minds.'],
        ],
    ],
    kestrel: [
        [
            ['kestrel', 'You\'re staring.'],
            ['corwen', 'I was wondering how you take your tea.'],
            ['kestrel', '...What?'],
            ['corwen', 'Your tea. You\'ve had it four times now and you never put anything in it, but you always look at the honey.'],
            ['kestrel', 'In the court honey was for the King. ...Two spoons. Fine. Two spoons. Don\'t look at me while I drink it.'],
        ],
        [
            ['kestrel', 'He wasn\'t cruel to me, you know. Vaskhar. That\'s the worst of it. He was kind. He taught me to read. He made me into a knife and then he was kind to the knife.'],
            ['corwen', 'He was kind to me too. For nine years. That\'s why I didn\'t stop him sooner.'],
            ['kestrel', 'So we were both his.'],
            ['corwen', 'For a while. Not any more.'],
        ],
        [
            ['kestrel', 'Teach me something. Not a spell. Something useless.'],
            ['corwen', 'Cat\'s cradle?'],
            ['narrator', 'She is devastatingly good at cat\'s cradle by the second try, and furious about how much she enjoys it.'],
            ['kestrel', 'Again. Harder one. No, I\'ll do the hard bit, you\'re too slow.'],
        ],
        [
            ['kestrel', 'I found my door. In Thornhollow. VANE. There was a woman\'s name under it. Maren.'],
            ['kestrel', 'I don\'t remember her. Just flour on her hands. That\'s all I\'ve got. Flour.'],
            ['corwen', 'That\'s not nothing. I\'m holding a lot less than that, these days, and it\'s plenty.'],
            ['kestrel', '...You\'re very annoying when you\'re right.'],
        ],
        [
            ['kestrel', 'I followed you for two hundred miles to kill you. I want you to know I thought about it every single night.'],
            ['kestrel', 'And somewhere on the river I started thinking about it differently. Not how. Whether. And then not whether. Just — you. Every night.'],
            ['kestrel', 'I don\'t know how to do this. Nobody taught me. So I\'m just going to say it. I want to stay. Wherever you are. Not as a Hound. As me, if I can work out who that is.'],
            ['corwen', 'Then stay. We\'ll work it out together. Slowly. I\'m afraid I only do slowly now.'],
            ['kestrel', 'Good. I\'ve been fast my whole life.'],
        ],
    ],
};

/**
 * The ending. The partner is the companion Corwen grew closest to (Pell is family, not a partner).
 * `epilogues` are short closing cards for each companion.
 */
export const ENDINGS = {
    marisol: [
        { cg: 'end_marisol' },
        ['narrator', 'Spring. A cottage on the point, two rooms and a terrible roof.'],
        ['marisol', 'Up. Up, you lazy old man. The boats are in and the stew is on and you promised Nan you\'d hold her wool.'],
        ['corwen', 'I can\'t feel my legs.'],
        ['marisol', 'You can feel them fine, you\'re just comfortable. Here. Your tea. Two sugars. Your scarf. It\'s cold on the cliff.'],
        ['narrator', 'She walks him down to the harbour every evening, slowly, his arm through hers. He has learned to like gulls. He still cannot whistle.'],
        { voice: 'm_worth' },
        ['marisol', 'You know what, Corwen Hale? You were a lot of trouble to carry here.'],
        { voice: 'm_worth2' },
        ['marisol', 'Worth it.'],
    ],
    ilo: [
        { cg: 'end_ilo' },
        ['narrator', 'Summer. Behind the cottage on the point there are now eleven beehives and a very small chapel with no roof.'],
        ['ilo', 'Hold still. You have a bee on your nose. She likes you. They all like you. It\'s infuriating.'],
        ['corwen', 'I used to be able to tell them to go away.'],
        ['ilo', 'And now you have to ask nicely. Like the rest of us. Here — lean on me, the step is wet.'],
        ['narrator', 'In the evenings Ilo says the hours out loud on the cliff, and Corwen says them with him, and sometimes they forget halfway and just talk instead.'],
        { voice: 'i_end' },
        ['ilo', 'Do you know, I think somebody\'s listening after all.'],
        ['corwen', 'I am.'],
        ['ilo', 'Yes. That\'s rather what I meant.'],
    ],
    kestrel: [
        { cg: 'end_kestrel' },
        ['narrator', 'Autumn. The cottage on the point has a new door. Kestrel painted it herself. It says HALE · VANE, and under that, smaller, MAREN.'],
        ['kestrel', 'You\'re cold. Don\'t argue, your hands are like fish. Here.'],
        ['corwen', 'You know I\'m not going to break if I go out in the wind.'],
        { voice: 'k_end' },
        ['kestrel', 'I know. I just like making sure. I spent my whole life being sent to end things. Let me look after one.'],
        ['narrator', 'She teaches the Saltmere children archery and cat\'s cradle, in that order. In the evenings she makes his tea with two spoons of honey and drinks hers with two spoons, too.'],
        ['kestrel', 'Corwen. I worked out who I am.'],
        ['corwen', 'Oh?'],
        { voice: 'k_yours' },
        ['kestrel', 'Yours.'],
    ],
};

export const EPILOGUES = {
    pell: 'Pell Ashby became the first knight of Saltmere. His only order is a list of the gulls he has warned. He visits the cottage every day with something he has cooked, badly, and sings both verses of "The Miller\'s Daughter".',
    marisol: 'Marisol Quell went back out on the water in the spring, in Tobin\'s old boat, and sang every shanty wrong on purpose.',
    ilo: 'Brother Ilo Farrow kept bees on the cliffs of Saltmere and the hours of St. Wend, and wrote to the abbey every month to say that the lantern had finally been returned.',
    kestrel: 'Kestrel Vane went back to Thornhollow once, to paint her mother\'s name on the door again, and then came home.',
    corwen: 'Corwen Hale, level nothing, lived a long time by the sea. He never cast another spell. He never needed to.',
};
