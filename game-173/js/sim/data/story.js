// Words. Every line a customer says over the counter, the quests they bring, and the story scenes that play in the
// evening as friendships grow. Pure data, read by js/sim/game.js.
//
// A scene line is a string: 'who: text', 'who.happy: text' (a portrait expression), or '> text' for narration.
// {name} is the player's name. A choice is { choice: [{ text, reply, pts, flag }] }: the reply is said by the
// scene's `with` character, pts are added to their friendship, and a flag is remembered so a later chapter can pick
// up the thread ('?flag line' plays only if it is set, '?!flag line' only if not). arcs.js has the rest of the
// storylines (third chapters, the newcomers, evenings out) and is merged in at the bottom of this file.
//
// Counter templates: {item} is "3 Tulips", {price} a coin total, {each} a price a unit.

import { MORE_BANKS, MORE_QUESTS, MORE_SCENES, HANGOUTS, STAY_IN, MORE_CHEER } from './arcs.js';

export { HANGOUTS, STAY_IN, MORE_CHEER };

export const BANKS = {
    bramble: {
        greet: ['Special delivery! Well, not for you. I mean, hi!', 'Phew! Third lap of the village and it\'s not even teatime.', 'Morning— afternoon? Afternoon! Hello!'],
        ask: ['Can I grab {item}? Folks keep asking me to deliver flowers with their letters!', 'Quick quick, I need {item} for a parcel to the mill. Have you got them?'],
        thanks: ['You\'re the best! Off I go!', 'Perfect! They\'ll still be fresh when I get there, promise.'],
        discount: ['A discount?! You\'re going on my favourite-people route.', 'Aww! I\'ll deliver your post first for a week!'],
        sorry: ['No worries! I\'ll zip back tomorrow.', 'Ah, rats. I\'ll tell them it\'s coming!'],
        chat: ['Did you know the bridge troll collects pressed flowers? He\'s got a whole album.', 'My tail got caught in the mail chute today. Don\'t tell anyone.', 'Somebody keeps sending Mayor Oakhart anonymous acorns. It\'s me. He loves them.'],
    },
    cinnabar: {
        greet: ['Hmph. Shop\'s looking tidier than it used to.', 'Afternoon, little sprout.', 'Mind the tail. I\'ve knocked over three flowerpots this week.'],
        ask: ['I\'ll take {item}. Don\'t wrap them fussily.', 'Got {item}? The forge could do with some colour.'],
        thanks: ['Good stems. Marigold taught you well. Or the cat did.', 'Hm. These\'ll do nicely.'],
        discount: ['You don\'t have to do that. ...Thank you, sprout.', 'Hah! Generous. Don\'t go broke on my account.'],
        sorry: ['Hmph. Next time, then.', 'Not to worry. I\'ve waited longer for less.'],
        offerAsk: ['I\'ve swept up the good ember ash from the forge. {item}, {each} coins apiece. Fire lilies drink it up.'],
        offerYes: ['Mind your fingers, it stays warm for days.'],
        offerNo: ['Suit yourself. It keeps.'],
        chat: ['My Ferro grew roses outside the forge. Said they liked the heat. Stubborn things, like him.', 'Fire\'s not so different from a garden, sprout. Feed it, mind it, don\'t rush it.', 'The young ones think dragonkin hoard gold. I hoard teacups. Forty-one of them.'],
    },
    thessaly: {
        greet: ['Good afternoon. I hope I\'m not intruding.', 'Ah. Hello. The library is closed for... reshelving.', 'I came for the smell of the lavender, mostly.'],
        ask: ['Might I have {item}? Pressed flowers make the best bookmarks.', 'I\'m looking for {item}, if it isn\'t too much trouble.'],
        thanks: ['Thank you. I\'ll catalogue them under "delightful".', 'They\'re lovely. Precisely what I hoped for.'],
        discount: ['Oh— that\'s very kind. I\'ll lend you any book you like.', 'You needn\'t, truly. ...But thank you.'],
        sorry: ['That\'s quite all right. Another day.', 'No matter. Patience is a librarian\'s first virtue.'],
        offerAsk: ['I collected moonwater from the old well at the full moon. {item}, {each} coins each? It keeps a bed damp for days.'],
        offerYes: ['Keep it out of the sun. It sulks.'],
        offerNo: ['Of course. Perhaps another full moon.'],
        chat: ['The library has a book on every flower in Thimbledown. Three are about weeds. They\'re quite passionate.', 'I\'ve been translating an old elven seed almanac. It\'s mostly about patience.', 'Someone keeps returning books with bear fur in them. I don\'t mind. I\'m only curious.'],
    },
    pip: {
        greet: ['Hiya hiya hiya!', 'Don\'t mind me, I\'m just sniffing everything!', 'Boo! Ha! You jumped!'],
        ask: ['I want {item}! For a hat! Don\'t ask how!', 'Gimme gimme {item}, pretty please with nectar on top!'],
        thanks: ['Yay yay! You\'re my favourite big person!', 'Wheee! They\'re taller than me!'],
        discount: ['A DISCOUNT? You\'re getting a fairy blessing. It\'s mostly sparkles. Still counts!', 'Ooooh, generous! Fairy ring\'s gonna hear about you!'],
        sorry: ['Hmph! Fine! I\'ll sulk on your windowsill.', 'Okay! I\'ll be back! I\'m always back!'],
        offerAsk: ['Psst. Want some fairy dust? {item}, {each} coins each. Sprinkle it on a bed and POOF, more flowers!'],
        offerYes: ['Pleasure doin\' business! Don\'t sneeze near it.'],
        offerNo: ['Your loss! More sparkles for me!'],
        chat: ['Fairies don\'t sleep, we nap aggressively.', 'I bit a bee once. Long story. We\'re friends now.', 'The dance at the fairy ring is the best night of the year. If you see mushrooms in a circle, don\'t step in!'],
    },
    hollis: {
        greet: ['Er— hello. Just doing my rounds.', 'Afternoon. Everything safe in here? Good. Good.', 'Oh! Sorry, I didn\'t mean to loom.'],
        ask: ['Could I— er— get {item}? They\'re not for anyone. I just like them.', 'I\'d like {item}, please. For the guardhouse. To make it... nicer.'],
        thanks: ['Thank you kindly. They smell nice.', 'Right. Good. Thank you. Very official.'],
        discount: ['You didn\'t have to... thank you. Really.', 'That\'s... that\'s really nice of you.'],
        sorry: ['No, no, it\'s fine! I\'ll come back.', 'That\'s all right. I should be patrolling anyway.'],
        chat: ['A goose stole my helmet this morning. Don\'t write that in the town log.', 'I read a book this week. A whole one. The librarian recommended it.', 'Nothing ever happens in Thimbledown. It\'s the best part of the job.'],
    },
    puffcap: {
        greet: ['Mmmm... good afternoon, little gardener.', 'Ah... the shop smells of damp earth today. Lovely.', 'Hello, hello... slowly, slowly...'],
        ask: ['Mmm... I\'d like {item}, if you please.', 'Have you {item}...? No hurry. There\'s never a hurry.'],
        thanks: ['Mmm... thank you. Things grow when they\'re ready.', 'Lovely... lovely...'],
        discount: ['Oh... how kind. Kindness is the best compost.', 'Mmm. You have a gardener\'s heart.'],
        sorry: ['Mmm... tomorrow, then. Tomorrow is a fine day.', 'No matter... I\'ll nap and come back.'],
        offerAsk: ['I\'ve brought compost... the good stuff, very old leaves. {item}, {each} coins each.'],
        offerYes: ['Mmm... your beds will thank you.'],
        offerNo: ['Mmm... the leaves will wait.'],
        chat: ['Mmm... everything becomes soil in the end. And soil becomes everything. It\'s quite comforting.', 'I\'m four hundred years old. Or forty. I lose track in the damp seasons.', 'The secret to a good garden... is sitting in it. Mmm.'],
    },
    juniper: {
        greet: ['Hi! I saved up!', 'Hello! Mum says I\'m allowed one thing.', 'I counted my coins three times! It\'s still the same!'],
        ask: ['Can I have {item}? I\'ve got exactly enough. I think.', 'Um, um, {item} please! It\'s a surprise!'],
        thanks: ['Thank you thank you! I\'m gonna run all the way home!', 'They\'re so pretty! Bye!'],
        discount: ['Really?! I can buy a sweet bun too!', 'You\'re the nicest grown-up in the whole village!'],
        sorry: ['Oh... okay. Maybe tomorrow!', 'That\'s okay! I\'ll keep saving!'],
        chat: ['My ears get cold in winter so Mum knitted ear-socks. They\'re yellow.', 'When I grow up I want a shop like yours. Or to be a dragon.', 'I found a snail called Gerald. He lives in my boot now.'],
    },
    oakhart: {
        greet: ['Gooood afternoon... young florist.', 'Ah... the scent of growing things. Splendid.', 'Hmmm. I walked here. It took... most of the morning.'],
        ask: ['The town hall would be honoured... by {item}.', 'I require... {item}. For civic... cheerfulness.'],
        thanks: ['Splendid... splendid. Thimbledown thanks you.', 'Hmmm. Very fine. Very fine indeed.'],
        discount: ['Generous... the town shall remember this.', 'Ho-hum... kindness, in a merchant. Rare as a blue acorn.'],
        sorry: ['Hmmm. In time... all things in time.', 'No matter. Trees are very patient.'],
        chat: ['I have been mayor... for two hundred years. Nobody else will stand. I believe they are... being polite.', 'Someone leaves acorns on my doorstep. I suspect... the courier.', 'Spring is a slow season... for a tree. And a fast one... for everyone else.'],
    },
};

// Quests: a character brings one on `day` (or the first day after it that `needs` is unlocked). The items are
// handed over when they next visit with them in stock; late is fine, on time earns `onTime` extra friendship.
export const QUESTS = {
    post: {
        who: 'bramble', day: 2, item: 'daisy', n: 4, days: 4,
        reward: { coins: 30, unlock: 'sunflower', pts: 4, rep: 3 },
        offer: ['bramble: Okay okay okay. Big favour. The miller\'s whole family has the sniffles.', 'bramble: I want to bring them something cheerful on my route. Could you grow me four Sunny Daisies?', 'bramble.happy: If you do, I\'ll trade you something I got from a traveller: a pouch of Lionsmane Sunflower seeds!'],
        done: ['bramble.happy: Daisies! Four! You\'re a hero!', 'bramble: Here, the sunflower seeds, as promised. They grow big. Like, BIG.', '> Lionsmane Sunflower seeds can now be ordered from the wholesaler.'],
    },
    nap: {
        who: 'puffcap', day: 3, item: 'lavender', n: 3, days: 5,
        reward: { coins: 20, give: { compost: 4 }, pts: 4, rep: 2 },
        offer: ['puffcap: Mmm... I have a little favour to ask. A slow favour.', 'puffcap: My nap corner smells of old boots. Three bundles of lavender would fix it.', 'puffcap.happy: I\'ll pay you in compost. The very best compost. Mmm.'],
        done: ['puffcap.happy: Ahhh... lavender. My naps will be legendary.', 'puffcap: Here. Four sacks of my oldest compost. Put it on a bed... one more stem at harvest.'],
    },
    mum: {
        who: 'juniper', day: 5, item: 'tulip', n: 2, days: 3,
        reward: { coins: 0, pts: 5, rep: 5, flag: 'drawing' },
        offer: ['juniper: Um. My mum\'s been poorly and she can\'t do the bakery this week.', 'juniper: Her favourite flowers are tulips. Could you grow two? I\'ve only got these coins...', '> She holds out four copper coins and a button.', 'biscuit: (Just say yes. Look at her ears.)'],
        done: ['juniper.happy: Tulips! Mum\'s gonna be so happy!', 'juniper: I can\'t pay much, so I drew you a picture. It\'s you! And Biscuit! That\'s a sunflower, not a monster.', '> Juniper\'s drawing goes up on the wall behind the counter. Word gets round that you were kind.'],
    },
    ferro: {
        who: 'cinnabar', day: 6, item: 'rose', n: 3, days: 6,
        reward: { coins: 40, unlock: 'firelily', give: { ember: 3 }, pts: 5, rep: 3 },
        offer: ['cinnabar: Sprout. I\'ll ask you something once, and you won\'t make a fuss about it.', 'cinnabar: My Ferro\'s been gone eleven years next week. He grew Briar Roses by the forge.', 'cinnabar: Three roses. For his stone. That\'s all.', 'cinnabar.happy: I\'d pay you in coin, but I\'ll do better. Old Ferro kept fire lily bulbs. They want ember ash. I have plenty.'],
        done: ['cinnabar: ...These are good roses. He\'d have liked them.', 'cinnabar.happy: Here. Fire lily seeds, and three jars of ash. Put the ash on the bed before you sow, or they won\'t grow at all.', '> Fire Lily seeds can now be ordered. They need Ember Ash on their bed.'],
    },
    secret: {
        who: 'hollis', day: 8, item: 'bouquet', n: 1, days: 5,
        reward: { coins: 50, pts: 5, rep: 2, flag: 'hollisBouquet' },
        offer: ['hollis: Er. Can I ask... a professional question?', 'hollis: If someone wanted to give someone a bouquet. Hypothetically. Without signing it.', 'hollis: Could you make one? Three different flowers. Something that says... "I like how you hum when you shelve books."', '> Arrange a bouquet at the counter from three different flowers.'],
        done: ['hollis.happy: It\'s perfect. It says all of it. Without me having to.', 'hollis: I\'ll leave it on the library step at dawn. Don\'t tell anyone. Especially not... anyone.'],
    },
    pyre: {
        who: 'thessaly', day: 10, needs: 'firelily', item: 'firelily', n: 2, days: 7,
        reward: { coins: 60, unlock: 'moonbell', give: { moonwater: 2 }, pts: 5, rep: 3 },
        offer: ['thessaly: I have a slightly unusual request.', 'thessaly: The library\'s oldest almanac describes a Fire Lily so precisely I must see one. Two, ideally, for pressing.', 'thessaly.happy: In return... the same almanac has Moonbell seeds tucked in its spine. They\'ve waited a hundred years for a gardener.'],
        done: ['thessaly.happy: They\'re exactly as described. More, even. Thank you.', 'thessaly: The Moonbell seeds, and two bottles of moonwater. Moonbells won\'t grow without it on their bed.', '> Moonbell seeds can now be ordered. They need Moonwater on their bed.'],
    },
    hall: {
        who: 'oakhart', day: 12, needs: 'sunflower', item: 'sunflower', n: 4, days: 6,
        reward: { coins: 140, pts: 5, rep: 10 },
        offer: ['oakhart: Hmmm. The town hall... is looking rather brown.', 'oakhart: I am a tree. I know brown. It is... too much brown.', 'oakhart.happy: Four Lionsmane Sunflowers would set it right. The council will pay handsomely.'],
        done: ['oakhart.happy: Magnificent... the hall shall glow like a summer field.', 'oakhart: One hundred and forty coins, as agreed. And Thimbledown\'s gratitude.'],
    },
    ring: {
        who: 'pip', day: 15, needs: 'moonbell', item: 'moonbell', n: 2, days: 8,
        reward: { coins: 50, unlock: 'starbloom', give: { dust: 2 }, upgrade: 'sprinkler', pts: 6, rep: 3 },
        offer: ['pip: Okay so. SO. The fairy ring dance is coming up and I\'m in charge of decorations.', 'pip: Which is a big deal! I usually get put in charge of "not touching anything"!', 'pip: I need two Moonbells! They glow! Everyone will be SO impressed!', 'pip.happy: Do it and I\'ll give you a star seed! And a sprinkler charm! It waters EVERYTHING!'],
        done: ['pip.happy: MOONBELLS! You did it! The ring\'s gonna be the prettiest EVER!', 'pip: Starbloom seeds, fairy dust, and the charm! Hang it on the garden wall and every bed gets watered at dawn!', '> Starbloom seeds can now be ordered. They need Fairy Dust on their bed. Every bed is watered at dawn.'],
    },
    festival: {
        who: 'oakhart', day: 20, item: null, n: 0, days: 0,
        reward: { pts: 2 },
        offer: ['oakhart: Hmmm. Young florist. A proclamation.', 'oakhart.happy: On the twenty-eighth day of spring... the Thimbledown Bloom Festival.', 'oakhart: Every grower brings their finest bouquet. The judges are myself... and whoever is awake.', '> Arrange your best bouquet before day 28. Rarer flowers and good friends both help.'],
        done: [],
    },
};

// Storylines: chapters <who>-1, -2, -3 play in order, each once the customer reaches its `hearts` (see arcs.js).
export const SCENES = {
    intro: [
        '> The bell over the door rings for the first time in a month. Dust drifts through the afternoon light.',
        'biscuit: Ah. You must be {name}. The new owner. Marigold said you\'d be taller.',
        'biscuit.happy: I\'m Biscuit. I come with the shop. Like the till, but with opinions.',
        'biscuit: Your great-aunt left you Moss & Marigold, the back garden, a box of seeds and me. Mostly me.',
        'biscuit: Here\'s how it goes. Mornings, we grow. Sow seeds in the beds out back, water them every day, and they bloom in a few days.',
        'biscuit: Afternoons, we open the shop. Half the village will wander in. Elves, dragonkin, fairies, a tree. Sell them what they ask for.',
        'biscuit: Some of them will bring you things to buy, or favours to ask. Say yes to the favours. That\'s how Marigold got the good seeds.',
        'biscuit.happy: And in four weeks it\'s the Bloom Festival. Marigold won it nine times. No pressure.',
        'biscuit: I\'ve sown nothing, by the way. Paws. Off you go to the garden.',
    ],
    'bramble-1': {
        with: 'bramble', hearts: 2, lines: [
            '> As you lock up, there\'s a frantic tapping at the window.',
            'bramble: Sorry sorry! I know you\'re closed! I just finished my route and I wanted to say thanks.',
            'bramble: Everybody I deliver to has been asking where the flowers come from. I tell them: the new florist! The nice one!',
            { choice: [
                { text: 'Want to stay for tea?', reply: 'bramble.happy: Tea?! Yes! I\'ve been running since six. My legs are just noise now.', pts: 2, flag: 'brambleTea' },
                { text: 'You should rest more.', reply: 'bramble: Rest? Ha! Foxes rest when the post is done. The post is never done. ...But maybe one sit.', pts: 1 },
            ] },
            '> She curls up on the stool by the counter, tail wrapped round her feet, and talks for an hour about every dog on her route.',
        ],
    },
    'bramble-2': {
        with: 'bramble', hearts: 5, lines: [
            'bramble: Hey {name}. Can I tell you something embarrassing?',
            'bramble: I\'ve never actually left Thimbledown. I deliver letters to the whole world and I\'ve never been past the mill.',
            'bramble: Sometimes I read the return addresses and imagine the places. Seaside towns. Sky cities.',
            { choice: [
                { text: 'You make this place feel connected.', reply: 'bramble.happy: ...Yeah? Huh. I guess every letter goes through my paws. That\'s kind of the whole world, right?', pts: 2, flag: 'brambleStays' },
                { text: 'Go one day. We\'ll be here.', reply: 'bramble.happy: Maybe I will! I\'ll send you a postcard. I\'ll deliver it myself! Wait.', pts: 2, flag: 'brambleTravels' },
            ] },
            'biscuit: (She\'s been leaving you the best route gossip for weeks. That\'s fox for "friend".)',
        ],
    },
    'cinnabar-1': {
        with: 'cinnabar', hearts: 2, lines: [
            '> Cinnabar stops at the door after closing, a covered basket in her claws.',
            'cinnabar: Hmph. I baked too many scones. Forge was hot. It happens.',
            'cinnabar: Marigold and I used to argue over these on Sundays. She said I burned the bottoms.',
            { choice: [
                { text: 'They\'re perfect.', reply: 'cinnabar.happy: Hah! Liar. A kind liar. Have another.', pts: 2, flag: 'cinnabarFlatter' },
                { text: 'The bottoms are a bit burnt.', reply: 'cinnabar.happy: HAH! You\'re her blood, all right. Fine. Next batch, lower fire.', pts: 2, flag: 'cinnabarHonest' },
            ] },
            'cinnabar: Don\'t let the cat have any. He knows what he did.',
        ],
    },
    'cinnabar-2': {
        with: 'cinnabar', hearts: 5, lines: [
            'cinnabar: Sprout. Sit down a moment.',
            'cinnabar: When Ferro passed, Marigold came to the forge every morning for a month. Never said a word. Just brought a flower and left it on the anvil.',
            'cinnabar: I\'d forgotten what colour was, by then. She reminded me.',
            'cinnabar.happy: You\'ve got her knack. Not the flowers. The coming back every day.',
            { choice: [
                { text: 'I\'ll keep coming back.', reply: 'cinnabar.happy: I know you will. That\'s why I\'m telling you.', pts: 2 },
                { text: 'Tell me about Ferro?', reply: 'cinnabar.happy: Hah. Pull up a stool. He once tried to temper a sword with rose water...', pts: 2 },
            ] },
        ],
    },
    'thessaly-1': {
        with: 'thessaly', hearts: 2, lines: [
            '> Thessaly is waiting outside when you close up, holding a slim green book.',
            'thessaly: I hope this isn\'t forward. I found this in the archive. It\'s your great-aunt\'s.',
            'thessaly: Her garden journal. Forty years of notes. Which beds flood, which flowers sulk, which customers prefer pink.',
            { choice: [
                { text: 'You should keep it in the library.', reply: 'thessaly.happy: That\'s... a very librarian thing to say. I\'ll make you a copy, then. By hand. I\'d enjoy it.', pts: 2, flag: 'journalCopy' },
                { text: 'Thank you. Truly.', reply: 'thessaly.happy: It belongs here. Books should live where they\'re useful.', pts: 2 },
            ] },
        ],
    },
    'thessaly-2': {
        with: 'thessaly', hearts: 5, lines: [
            'thessaly: May I ask you something in confidence?',
            'thessaly: Someone left a bouquet on the library step. No note. Three flowers, beautifully chosen.',
            '?hollisBouquet thessaly: There was bear fur on the ribbon. Only a little. I... think I know who.',
            '?hollisBouquet thessaly.happy: I\'ve decided to recommend him another book. A longer one. So he has to come back more often.',
            '?!hollisBouquet thessaly: I\'ve no idea who would do such a thing. I\'ve been wondering for days. Most unscholarly.',
            { choice: [
                { text: 'Maybe someone admires you.', reply: 'thessaly.happy: ...Perhaps. It\'s a pleasant hypothesis. I\'ll keep testing it.', pts: 2 },
                { text: 'My lips are sealed.', reply: 'thessaly.happy: So you DO know. Very well. I shan\'t press. ...Much.', pts: 2 },
            ] },
        ],
    },
    'pip-1': {
        with: 'pip', hearts: 2, lines: [
            '> Something tiny is tapping on a jar of seeds. It\'s Pip, upside down.',
            'pip: Psst! You\'re closed, right? Good! The shop at night is the BEST. All the flowers whisper!',
            'pip: Okay they don\'t really. But they would if they could!',
            { choice: [
                { text: 'What would they say?', reply: 'pip.happy: "More water!" "Less cat!" "That rose is showing off!" Plants are VERY dramatic.', pts: 2 },
                { text: 'Shouldn\'t you be asleep?', reply: 'pip: Fairies don\'t SLEEP. We\'re NOCTURNALLY ENTHUSIASTIC.', pts: 1 },
            ] },
            '> She falls asleep in a teacup ten minutes later.',
        ],
    },
    'pip-2': {
        with: 'pip', hearts: 5, lines: [
            'pip: Can I tell you a secret? A real one? Not a fairy one?',
            'pip: I\'m the smallest fairy in the whole ring. Even the baby ones are bigger.',
            'pip: Everyone thinks I\'m loud because I\'m silly. I\'m loud so they don\'t forget I\'m there.',
            { choice: [
                { text: 'Nobody could forget you, Pip.', reply: 'pip.happy: ...Yeah? You\'d remember? Even if I was quiet?', pts: 2, flag: 'pipQuiet' },
                { text: 'You\'re the biggest personality here.', reply: 'pip.happy: HA! I AM! Bigger than Oakhart! In personality!', pts: 2, flag: 'pipLoud' },
            ] },
            'pip: Okay that\'s enough feelings. I\'m gonna go bite a bee. Bye!',
        ],
    },
    'hollis-1': {
        with: 'hollis', hearts: 2, lines: [
            '> Hollis is standing very still outside the shop, as if guarding it.',
            'hollis: Oh! Er. Evening. Just... patrolling. This bit of the lane. Specifically.',
            'hollis: Can I ask you something? Do you think a guard who reads books is... strange?',
            { choice: [
                { text: 'I think it\'s wonderful.', reply: 'hollis.happy: Really? ...The librarian said that too. Not that I asked her. She volunteered it.', pts: 2 },
                { text: 'What are you reading?', reply: 'hollis.happy: A book about lighthouses! There\'s no sea for a hundred miles. I just like lighthouses.', pts: 2, flag: 'hollisLighthouse' },
            ] },
        ],
    },
    'hollis-2': {
        with: 'hollis', hearts: 5, lines: [
            'hollis: I wanted to say thank you. For not laughing. Ever.',
            'hollis: I\'m big. People expect me to be loud and brave. I\'m mostly just... careful.',
            'hollis: Careful\'s good for a guard, though. Nothing gets broken on my watch. Not even flowerpots.',
            { choice: [
                { text: 'Gentle is a kind of brave.', reply: 'hollis.happy: ...I\'m going to remember you said that. Forever, probably.', pts: 2 },
                { text: 'Thimbledown is lucky to have you.', reply: 'hollis.happy: Heh. I\'ll tell the goose. It still has my helmet.', pts: 2 },
            ] },
        ],
    },
    'puffcap-1': {
        with: 'puffcap', hearts: 2, lines: [
            '> Old Puffcap is sitting in the back garden in the dusk, very still. A snail is climbing his cap.',
            'puffcap: Mmm... hello. I came to listen to your beds. They\'re very contented.',
            'puffcap: Marigold used to sit here too. Watching things grow is slow. That\'s the good part.',
            { choice: [
                { text: 'Sit with him a while.', reply: 'puffcap.happy: Mmm... yes. Just like that. You\'re getting it.', pts: 2 },
                { text: 'Isn\'t it boring?', reply: 'puffcap: Mmm... boring is just peaceful that hasn\'t been introduced yet.', pts: 1 },
            ] },
        ],
    },
    'puffcap-2': {
        with: 'puffcap', hearts: 5, lines: [
            'puffcap: Mmm... I have something for you. From before you were born.',
            '> He holds out a small clay pot. In it, a single green shoot.',
            'puffcap: Marigold planted this the day she opened the shop. It has never flowered. Fifty years.',
            'puffcap.happy: It doesn\'t need to. It\'s just... alive. That\'s enough. Keep it by the till.',
            { choice: [
                { text: 'I\'ll take good care of it.', reply: 'puffcap.happy: I know. That\'s why it\'s yours now.', pts: 2 },
                { text: 'Why did she never tell anyone?', reply: 'puffcap: Mmm... some things you only tell a mushroom. We\'re very discreet.', pts: 2 },
            ] },
        ],
    },
    'juniper-1': {
        with: 'juniper', hearts: 2, lines: [
            '> Juniper presses her nose against the window after closing. Her ears are flat with worry.',
            'juniper: Um. I lost Gerald. He\'s a snail. He was in my boot and now he\'s not.',
            '> You find him on the lavender in the back garden, looking pleased with himself.',
            { choice: [
                { text: 'Gerald has excellent taste.', reply: 'juniper.happy: He DOES! He likes the purple ones best! Same as me!', pts: 2 },
                { text: 'Let\'s get you home.', reply: 'juniper.happy: Okay! Gerald says thank you. He says it very slowly.', pts: 2 },
            ] },
        ],
    },
    'juniper-2': {
        with: 'juniper', hearts: 5, lines: [
            'juniper: Mum\'s all better! She\'s back at the bakery!',
            'juniper.happy: She made you a cinnamon bun the size of my head. It\'s in the basket. I only licked one bit.',
            'juniper: When I grow up, can I work here? I\'ll water things! I\'ll count the coins! I\'m very good at counting now!',
            { choice: [
                { text: 'You\'re hired. Starting when you\'re taller.', reply: 'juniper.happy: I\'ll eat SO many carrots!', pts: 2 },
                { text: 'You can help on Saturdays.', reply: 'juniper.happy: SATURDAYS! I\'m telling Gerald!', pts: 2, flag: 'juniperSaturdays' },
            ] },
        ],
    },
    'oakhart-1': {
        with: 'oakhart', hearts: 2, lines: [
            '> Mayor Oakhart has been walking past the shop since lunchtime. He arrives as you close.',
            'oakhart: Hmmm... a word, young florist. A slow one.',
            'oakhart: When I was a sapling... Marigold\'s grandmother planted the first rose in this lane. I was there.',
            'oakhart.happy: Things grow here because people tend them. Even mayors. Even... old trees.',
            { choice: [
                { text: 'I\'ll tend it well.', reply: 'oakhart.happy: I believe you will. You have... good roots.', pts: 2 },
                { text: 'How old are you?', reply: 'oakhart: Old enough... to stop counting. Young enough... to keep growing.', pts: 2 },
            ] },
        ],
    },
    'oakhart-2': {
        with: 'oakhart', hearts: 5, lines: [
            'oakhart: Hmmm. I have been thinking. Which, for a tree, takes some time.',
            'oakhart: Thimbledown has felt... greener. Since you came. The courier sings. The smith bakes. The guard reads.',
            'oakhart.happy: A shop is not just a shop. It is... where a village meets itself.',
            { choice: [
                { text: 'It\'s Marigold\'s doing.', reply: 'oakhart.happy: She planted it. You are... watering it. Both matter.', pts: 2 },
                { text: 'They make it easy.', reply: 'oakhart.happy: Hmmm. Modest. Like moss. Moss is... underrated.', pts: 2 },
            ] },
        ],
    },
};

/** Biscuit's evening tips, one a night, while they last. */
export const TIPS = [
    'Water every bed every morning. A bed that misses no water gives one extra stem.',
    'Sowing waters the bed too, so a fresh bed needs nothing more today.',
    'Out of what a customer wants? Offer something they like instead. They\'re more flexible than they look.',
    'Too many flowers? Bramble ships surplus to the city from the ledger, at half price.',
    'Every bouquet needs three different flowers. Rarer flowers make a finer one.',
    'Friends come back more. And they pay better attention to your best stock.',
    'A Copper Watering Can waters a whole row of beds at once. My paws approve.',
    'The festival judges look at your finest bouquet. And at who turns up to cheer for you.',
];

Object.assign(BANKS, MORE_BANKS);
Object.assign(QUESTS, MORE_QUESTS);
Object.assign(SCENES, MORE_SCENES);
