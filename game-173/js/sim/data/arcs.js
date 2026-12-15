// 1.2.0: more people, storylines that remember what you said, and evenings spent with friends. Pure data, merged
// into story.js's BANKS, QUESTS and SCENES.
//
// Scenes (story.js explains lines, '?flag' and '?!flag' lines and choices) gain:
//   a choice's `flag`: set when it is picked, so a later chapter can say '?flag ...' and pick up the thread
//   a choice's `reply` may be several lines (an array)
//   `reward`: given when the scene ends: { unlock, give: { item: n }, coins, rep, flag }, or a list of those, each
//             with an optional `if: 'flag'` or `if: '!flag'` (so what you chose earlier decides what you get)
//   `req`: a flag ('flag', '!flag') or 'quest:<id>' (a favour done) the chapter waits for; `hint` says what, in the
//          Friends sheet
//   `bg`: the backdrop ('lane' for an evening out; the shop after hours otherwise)
// A storyline is a character's chapters <who>-1, <who>-2, <who>-3, played in order, each once their hearts reach the
// chapter's `hearts` and at least two days after the last one. One can drop by after closing (one a night), or you
// can go and find it: spending the evening with a friend plays their next chapter if it is ready, and otherwise one
// of their HANGOUTS.

// ------------------------------------------------------------------ counter lines for the four newcomers
export const MORE_BANKS = {
    corvin: {
        greet: ['Afternoon, florist. The cart\'s parked by the well, if anyone asks. Nobody ever asks.', 'Ah! The shop that smells of rain. I\'d know it blindfolded.', 'Caw— ahem. Pardon me. Long road. Hello.'],
        ask: ['I\'ll take {item}, if you can spare them. They travel well in a coat pocket.', 'Have you {item}? A buyer in the next valley pays in silver for them.'],
        thanks: ['Splendid stems. I\'ll tell the next valley where they came from.', 'Tucked away safe. Pleasure, as always.'],
        discount: ['A discount? From a shopkeeper? I shall write that in my ledger in red ink.', 'You\'re making a terrible merchant of yourself. I approve.'],
        sorry: ['No matter. The road teaches patience, or tries to.', 'Then I\'ll circle back. Crows always do.'],
        offerAsk: ['Psst. Fresh from the cart: {item}, {each} coins apiece. You won\'t find them at the wholesaler. Not yet.'],
        offerYes: ['Sow them somewhere sunny and say something kind to them. It helps. Probably.'],
        offerNo: ['Suit yourself. They\'ll keep, and so will I.'],
        chat: ['Every village has one shop that\'s the heart of it. I can always tell which, by how many people linger at the door.', 'I\'ve walked to the edge of the map twice. Both times it was just more meadow.', 'Your great-aunt once sold me a single seed for a song. A real song. I had to sing it. Badly.'],
    },
    sorrel: {
        greet: ['Ahoy! Well, not ahoy, it\'s a river. Ahoy-ish!', 'Tied up the ferry, came straight here. Smell that? That\'s river. Sorry.', 'Afternoon! Water\'s high today. Good for paddling, bad for my hair.'],
        ask: ['I\'m after {item}. The ferry looks bare without something blooming on the bow.', 'Could I get {item}? My passengers like a bit of colour on the crossing.'],
        thanks: ['Lovely! They\'ll ride up front like little captains.', 'Perfect. The ducks\'ll be jealous.'],
        discount: ['A discount?! Free crossings for you all week, no arguments.', 'Aww. You\'re a proper friend of the river, you are.'],
        sorry: ['Never mind! Tide comes in, tide goes out. Well, river. Same idea.', 'No bother. I\'ll paddle by tomorrow.'],
        chat: ['There\'s a pike under the bridge older than the mayor. I call him Admiral.', 'Otters hold hands when they sleep so they don\'t drift apart. Don\'t tell anyone I told you that. It\'s embarrassing.', 'I\'ve rowed that river ten thousand times and it\'s never been the same river twice.'],
    },
    lumi: {
        greet: ['Oh— hello. Sorry. Your window is very... bright.', 'Good afternoon. I\'m early. For the lamps, I mean. Not for you. Um.', 'Hello. Is it all right if I stand near the lantern? Just for a moment?'],
        ask: ['Could I have {item}, please? They make the lamp oil smell less like... lamp oil.', 'I\'d like {item}, if that\'s no trouble. If it is, that\'s fine. Completely fine.'],
        thanks: ['Thank you. They\'re lovely. They glow a little, don\'t they? Or is that me?', 'Oh. Thank you. That was... easier than I thought.'],
        discount: ['You didn\'t have to— oh. Thank you. I\'ll light your lamp first tonight.', 'That\'s very kind. I don\'t know what to say. So I\'ll just... say thank you.'],
        sorry: ['That\'s all right. I\'ll come back after the lamps.', 'Oh, no matter. Another evening.'],
        chat: ['There are forty-two lamps in Thimbledown. I\'ve named all of them. The one by the bridge is called Gerald. Juniper insisted.', 'Moths don\'t really eat clothes, you know. Well. Most of us.', 'At dusk the whole village goes gold, one lamp at a time. I like to think I\'m tucking it in.'],
    },
    pebble: {
        greet: ['Hello. Pebble. Is here.', '...Hello. Shop smells green. Good.', 'Pebble walked. Slowly. Arrived.'],
        ask: ['Pebble would like... {item}. Please.', '{item}. For Pebble. Please. Thank you.'],
        thanks: ['Thank you. Pebble will hold them. Gently.', 'Pretty. Pebble is happy. Pebble\'s face cannot show. But it is.'],
        discount: ['Kind. Pebble will remember. Stones remember everything.', 'Oh. Thank you. Pebble\'s moss is warm now.'],
        sorry: ['That is all right. Pebble can wait. Pebble is good at waiting.', 'Tomorrow, then. Pebble will be here. Or near here.'],
        chat: ['Pebble was a wall, once. Then Puffcap asked Pebble to be a friend. Pebble said yes.', 'Rain is nice. It makes Pebble shiny.', 'Pebble has three clovers. One is lucky. Pebble does not know which.'],
    },
};

// ------------------------------------------------------------------ their favours
export const MORE_QUESTS = {
    sprouts: {
        who: 'pebble', day: 4, item: 'daisy', n: 3, days: 4,
        reward: { coins: 15, unlock: 'snapdragon', give: { 'seed:snapdragon': 2 }, pts: 4, rep: 2 },
        offer: ['pebble: Pebble has... a question. A big one. For Pebble.', 'pebble: Puffcap says flowers make a place a home. Pebble\'s corner of the wall has no flowers.', 'pebble: Three Sunny Daisies. For Pebble\'s corner. Pebble will trade... these.', '> Pebble opens a stone hand. In it are two tiny seeds, warm from being held.'],
        done: ['pebble: Daisies. For Pebble\'s corner. Pebble\'s corner is a home now.', 'pebble: The seeds. They are Snapdragon. Pebble found them in a crack in the old wall. They wanted to be found.', '> Snapdragon seeds can now be ordered from the wholesaler.'],
    },
    regatta: {
        who: 'sorrel', day: 7, item: 'tulip', n: 4, days: 5,
        reward: { coins: 35, unlock: 'waterlily', give: { moonwater: 2 }, pts: 5, rep: 3 },
        offer: ['sorrel: Right, so. The river regatta\'s coming up and the ferry looks like a floating boot.', 'sorrel: Four Tulips for the bow and I\'ll be the prettiest boat on the water. Well, the only boat. But still!', 'sorrel: I\'ll pay you back in something special. There\'s a pond upriver where the water lilies grow.'],
        done: ['sorrel: Look at that! The ferry\'s never looked so posh!', 'sorrel: Here: water lily seeds, and two bottles of moonwater from the thinking pond. Lilies won\'t grow without their feet wet. Moonwater does that for them.', '> Water Lily seeds can now be ordered. They need Moonwater on their bed.'],
    },
    lamps: {
        who: 'lumi', day: 9, item: 'lavender', n: 3, days: 5,
        reward: { coins: 30, unlock: 'jasmine', pts: 5, rep: 3 },
        offer: ['lumi: Um. Could I ask a favour? A small one. It\'s fine if not.', 'lumi: The lamp oil smells of old fish. People are too polite to say. I can tell.', 'lumi: If I steeped three bundles of lavender in it... I could pay you in seeds. Night jasmine. It only opens after dark.'],
        done: ['lumi: Oh, it smells wonderful already. Thank you. The whole lane will smell like your shop.', 'lumi: The jasmine seeds. They glow, a little, when they flower. Like they\'re keeping someone company.', '> Nightglow Jasmine seeds can now be ordered.'],
    },
    trade: {
        who: 'corvin', day: 11, needs: 'snapdragon', item: 'snapdragon', n: 3, days: 6,
        reward: { coins: 60, unlock: 'peony', give: { 'seed:peony': 2 }, pts: 5, rep: 3 },
        offer: ['corvin: Business proposal. Don\'t look at me like that, it\'s a good one.', 'corvin: There\'s a duchess two valleys over who collects snapdragons. Collects. Like stamps.', 'corvin: Three of yours, and I\'ll pay in coin and in something rarer: Blush Peony seeds, straight off my cart.'],
        done: ['corvin: Magnificent. The duchess will weep. She does that.', 'corvin: Your coin, and your peonies. Plant them where you\'ll see them in the morning. They\'re showoffs.', '> Blush Peony seeds can now be ordered.'],
    },
};

// ------------------------------------------------------------------ storylines
// Third chapters for the first eight (their first two are in story.js; choices there now set flags), and three
// chapters each for the newcomers.
export const MORE_SCENES = {
    // ---- Bramble: the courier who has never left Thimbledown
    'bramble-3': {
        with: 'bramble', hearts: 7, lines: [
            '?brambleTravels > Bramble bursts in at closing, sunburnt and sandy, with a whole bag of seashells.',
            '?brambleTravels bramble.happy: I WENT! You said go, so I went! One whole day off and I followed the river all the way to the sea!',
            '?brambleTravels bramble: It\'s SO big. It just keeps going. I sent you a postcard. Then I got back before it did, so I\'m delivering it myself.',
            '?!brambleTravels > Bramble arrives at closing with a corkboard under one arm and a fistful of pins.',
            '?!brambleTravels bramble.happy: You said I make this place feel connected. So I\'m making it official! A letter wall, right here by your door!',
            '?!brambleTravels bramble: Letters from everywhere, pinned up for everyone. A sailor in Saltmere already wrote back. He sent seeds!',
            '?brambleTea bramble: Oh, and I brought my own tea this time. You still make it too weak.',
            '> She presses a paper twist of seeds into your hand: little pink pom-poms on the packet. Sea Thrift.',
            { choice: [
                { text: 'Pin the postcard behind the counter.', reply: 'bramble.happy: Next to the festival ribbons? Ohhh, that\'s the best spot. Everyone will see it!', pts: 2 },
                { text: 'Tell me everything.', reply: ['bramble.happy: EVERYTHING? Okay. Okay okay okay. So first there were seagulls—', '> It takes her an hour. Biscuit falls asleep twice.'], pts: 3 },
            ] },
        ],
        reward: { unlock: 'seathrift', give: { 'seed:seathrift': 3 }, rep: 3 },
    },
    // ---- Cinnabar: Ferro's roses, and what an honest answer is worth
    'cinnabar-3': {
        with: 'cinnabar', hearts: 7, lines: [
            '> Cinnabar comes in after closing with something wrapped in sacking over her shoulder, and a tin under her arm.',
            '?cinnabarHonest cinnabar: You told me my scones were burnt, first time we sat down. Nobody\'s been that honest with me since Ferro.',
            '?cinnabarHonest cinnabar.happy: So I fixed the oven. These ones aren\'t. Try one. Tell me the truth.',
            '?!cinnabarHonest cinnabar: You told me my scones were perfect, first time we sat down. Bald-faced lie. I liked you for it.',
            '?!cinnabarHonest cinnabar.happy: So I baked another batch, every bit as burnt, out of respect.',
            'cinnabar: And this. Ferro\'s seed tin. I\'ve not opened it in eleven years.',
            '> Inside: dry red petals, a pencil stub, and a twist of black seeds. A label, in square smith\'s capitals: EMBER POPPY.',
            'cinnabar: He grew them in the cinders by the forge. Said they were the only flower tough enough for my temper.',
            { choice: [
                { text: 'I\'ll grow them by the window, where you\'ll see them.', reply: 'cinnabar.happy: ...Hmph. Smoke in my eyes. Forge does that.', pts: 3 },
                { text: 'Should you keep them?', reply: 'cinnabar.happy: I\'ve kept them eleven years, sprout. Seeds want soil, not a tin. So do people.', pts: 3 },
            ] },
        ],
        reward: { unlock: 'poppy', give: { 'seed:poppy': 3, ember: 2 } },
    },
    // ---- Thessaly: Marigold's journal, and the page that wasn't meant to be found
    'thessaly-3': {
        with: 'thessaly', hearts: 7, lines: [
            '?journalCopy > Thessaly brings a second green journal, every page copied out in her small careful hand.',
            '?journalCopy thessaly: The copy, as promised. It took a month. I enjoyed every evening of it.',
            '?!journalCopy > Thessaly arrives with Marigold\'s journal under her arm, a ribbon marking one page.',
            'thessaly: I found something while I was reading. A page stuck to the back cover with old honey.',
            'thessaly: Marigold was trying to breed a flower of her own. Gold, with a moss-green heart. She called it the Moss Marigold.',
            'thessaly: The last entry says: "Gave the final seeds to the travelling crow, in case I never manage it. He\'ll know when."',
            '?hollisBouquet thessaly.happy: Hollis helped me unstick the page. He has very steady paws. We\'re reading the same book now. Separately. Together.',
            { choice: [
                { text: 'The travelling crow... Corvin?', reply: 'thessaly.happy: The seed merchant with the monocle? Oh. Oh, that would fit beautifully.', pts: 2, flag: 'askedCorvin' },
                { text: 'Some things want to stay a mystery.', reply: 'thessaly.happy: Spoken like someone who has never been a librarian. Nothing wants to stay a mystery. It wants a good index.', pts: 2 },
            ] },
        ],
        reward: { flag: 'marigoldPage', give: { compost: 2 } },
    },
    // ---- Pip: the smallest fairy at the fairy ring
    'pip-3': {
        with: 'pip', hearts: 7, bg: 'lane', lines: [
            '> Pip drags you by one finger down to the river, where a ring of toadstools is glowing in the grass.',
            '?pipQuiet pip: So I tried being quiet. A whole day! Nobody heard a peep. And then everyone came looking for me. EVERYONE.',
            '?pipQuiet pip.happy: Turns out they notice when I\'m gone. They just didn\'t know how to say it till I was.',
            '?!pipQuiet pip.happy: So I gave a speech at the fairy ring. A LOUD one. About being small. And they made me Head of Sparkles!',
            '?!pipQuiet pip: It\'s not a real job. I made it up. But they voted! Unanimously! I counted twice!',
            'pip: Anyway, you\'re the first big person ever invited to the ring. Don\'t step on anyone.',
            { choice: [
                { text: 'Dance.', reply: ['> You dance, very carefully, in the middle of a hundred tiny lights.', 'pip.happy: You\'re TERRIBLE at it! It\'s PERFECT!'], pts: 3 },
                { text: 'Sit and watch with Pip.', reply: 'pip.happy: Good choice. Big people dancing is how the last toadstool got squashed. RIP Gary.', pts: 3 },
            ] },
        ],
        reward: { give: { dust: 3 }, rep: 2 },
    },
    // ---- Hollis: a gentle guard, a lighthouse, a librarian
    'hollis-3': {
        with: 'hollis', hearts: 7, lines: [
            '?hollisLighthouse > Hollis shuffles in after closing holding a little wooden lighthouse, painted red and white, a candle inside.',
            '?hollisLighthouse hollis: I made it. For your window. There\'s no sea, but... people still need to find their way home. Er. To the shop.',
            '?!hollisLighthouse > Hollis shuffles in after closing, turning his helmet round and round in his paws.',
            '?hollisBouquet hollis: Can I tell you something? The librarian and I walk along the river on Sundays now. Just walking. And talking. About books.',
            '?hollisBouquet hollis: She said someone once left her a bouquet with bear fur on the ribbon. She looked right at me. I nearly fell in the river.',
            '?!hollisBouquet hollis: I\'ve been trying to say something to someone at the library for a whole year. I keep borrowing books instead.',
            '?!hollisBouquet hollis: I\'ve read forty-one books. I still haven\'t said it.',
            { choice: [
                { text: 'Tell her how you feel.', reply: 'hollis.happy: ...Right. Yes. Right. Tomorrow. Or the day after. Definitely by the festival.', pts: 2, flag: 'hollisBrave' },
                { text: 'Bring her a flower. Sign it this time.', reply: 'hollis.happy: Sign it. With my NAME. ...That\'s terrifying. I\'m going to do it.', pts: 2, flag: 'hollisBrave' },
            ] },
        ],
        reward: { rep: 4 },
    },
    // ---- Old Puffcap: the pot that never flowered
    'puffcap-3': {
        with: 'puffcap', hearts: 7, lines: [
            '> Old Puffcap is by the till when you close, peering at Marigold\'s little clay pot. He is, for once, wide awake.',
            'puffcap: Mmm... look. Look closely.',
            '> In the green shoot, after fifty years, there is a bud. A tiny, tight, golden bud.',
            '?marigoldPage puffcap.happy: The librarian told me about the page. The Moss Marigold. Mmm... I think it was always this. It was waiting for the shop to wake up.',
            '?!marigoldPage puffcap.happy: Fifty years. I think it was waiting for the shop to wake up. Mmm. Shops are slow to wake. Like mushrooms.',
            { choice: [
                { text: 'It was waiting for all of us.', reply: 'puffcap.happy: Mmm... yes. That\'s a gardener\'s answer. You\'ll do.', pts: 3 },
                { text: 'Will it open?', reply: 'puffcap: When it\'s ready. Not a day sooner. That\'s the whole secret, really. Of everything.', pts: 3 },
            ] },
        ],
        reward: { give: { compost: 6 }, flag: 'marigoldBud' },
    },
    // ---- Juniper: a job at the shop
    'juniper-3': {
        with: 'juniper', hearts: 7, lines: [
            '?juniperSaturdays > Juniper arrives in her yellow raincoat with a watering can almost as big as she is.',
            '?juniperSaturdays juniper.happy: It\'s Saturday tomorrow! You said I could help on Saturdays! I\'ve been practising on Mum\'s geraniums!',
            '?juniperSaturdays juniper: They\'re very wet now. Mum says that\'s enough practice.',
            '?!juniperSaturdays > Juniper arrives with a pencil and makes you stand still while she marks the door frame.',
            '?!juniperSaturdays juniper.happy: I grew! Two whole lines! You said I could work here when I\'m taller, and I\'m TALLER!',
            '?!juniperSaturdays juniper: So can I help on Saturdays? Just watering? I\'ll be SO careful.',
            { choice: [
                { text: 'Saturdays are yours. Water everything.', reply: 'juniper.happy: EVERYTHING! Gerald, we got the job!', pts: 3 },
                { text: 'Only if you bring Gerald.', reply: 'juniper.happy: He\'ll be the foreman! He\'s very slow but he\'s very thorough!', pts: 3 },
            ] },
            '> From now on, every Saturday morning, the beds are already watered when you come out.',
        ],
        reward: { flag: 'juniperHelps' },
    },
    // ---- Mayor Oakhart: naming the lane
    'oakhart-3': {
        with: 'oakhart', hearts: 7, bg: 'lane', lines: [
            '> Mayor Oakhart walks you slowly down the lane at dusk, past the lamps, to the old blank signpost by the bridge.',
            'oakhart: Hmmm. This lane... has never had a name. Nobody could agree. For a hundred and twelve years.',
            'oakhart.happy: The council has decided... you should choose. You are... the newest root here. Fresh eyes.',
            '?brambleStays oakhart: Also... the courier confessed. About the acorns. I have... forgiven her. I have kept every one.',
            { choice: [
                { text: 'Marigold Lane.', reply: 'oakhart.happy: Hmmm... yes. For her. And for the flower. Both deserve it.', pts: 3, flag: 'laneMarigold' },
                { text: 'Lamplight Lane.', reply: 'oakhart.happy: Hmmm... the lamplighter will cry. Happily. I shall tell her myself.', pts: 3, flag: 'laneLamplight' },
                { text: 'Gerald Lane.', reply: 'oakhart: ...The snail. Hmmm. The child will be... beside herself. Very well. Democracy... is strange.', pts: 3, flag: 'laneGerald' },
            ] },
            '> The next morning there is a freshly painted sign by the bridge, and a crowd admiring it.',
        ],
        reward: { rep: 8, coins: 60 },
    },

    // ---- Corvin: the travelling crow and the lost flower
    'corvin-1': {
        with: 'corvin', hearts: 2, lines: [
            '> Corvin is leaning on his cart outside when you close, polishing his monocle on his sleeve.',
            'corvin: I\'ll be honest with you, florist. I don\'t come to Thimbledown for the trade. The trade here is terrible.',
            'corvin: I come because of this shop. Your great-aunt was the only person in nine valleys who ever out-bargained me.',
            { choice: [
                { text: 'Tell me about her.', reply: ['corvin.happy: She sang. Every haggle, she sang. You can\'t argue prices with someone who\'s singing. It\'s unsporting.', 'corvin: I lost every time. Best losses of my life.'], pts: 2, flag: 'corvinStory' },
                { text: 'Are you here to sell or to chat?', reply: 'corvin.happy: Ha! Both, always. She\'d have liked you. She\'d have charged you double, but she\'d have liked you.', pts: 2 },
            ] },
        ],
    },
    'corvin-2': {
        with: 'corvin', hearts: 4, bg: 'lane', lines: [
            '> Corvin walks you out to his cart by the river. Under the seed packets is a small locked box.',
            'corvin: I\'ve a confession. I\'m not only a merchant. I\'m looking for something. Have been for twenty years.',
            '?corvinStory corvin: You asked about Marigold, that first night. This is the rest of it.',
            'corvin: Marigold was breeding a flower. Her own. She gave me a seed to carry, in case. And I lost it, in a river, the very first week.',
            'corvin: I\'ve walked every road since, looking for another. I\'ve never told anyone that.',
            { choice: [
                { text: 'Then we\'ll look together.', reply: 'corvin.happy: ...Together. Hm. I\'ve been on my own so long I forgot that was a direction.', pts: 3, flag: 'corvinSearch' },
                { text: 'Maybe it found its own way.', reply: 'corvin: A seed in a river... goes somewhere, doesn\'t it. Hm. I\'d never thought of it like that.', pts: 3 },
            ] },
        ],
    },
    'corvin-3': {
        with: 'corvin', hearts: 6, req: 'marigoldPage', hint: 'Thessaly may find something in Marigold\'s journal', lines: [
            '> Corvin arrives breathless, his hat crooked, Marigold\'s journal page in one hand and an old seed packet in the other.',
            'corvin: The librarian found it. Marigold\'s page. "The travelling crow. He\'ll know when."',
            'corvin: She never gave me just one seed. She sewed the rest into the lining of the coat she gave me for my journey. I\'ve been wearing them for twenty years.',
            '> He turns out a pocket. A handful of golden seeds with green hearts spill onto the counter.',
            '?corvinSearch corvin.happy: You said we\'d look together. We did. You found the page and I found the coat. Some partnership.',
            '?!corvinSearch corvin.happy: You said it might find its own way. It did. Twenty years in my pocket, laughing at me.',
            '?marigoldBud > Behind the till, in Marigold\'s clay pot, a small golden flower has opened.',
            { choice: [
                { text: 'Let\'s plant them here. Where she meant them to grow.', reply: 'corvin.happy: Here. Yes. Where else? ...I think I\'ll stay a while. See them bloom.', pts: 3, flag: 'corvinStays' },
                { text: 'Take some on the road. Let them grow everywhere.', reply: 'corvin.happy: A Moss Marigold in every valley. She\'d like that. She always thought too small.', pts: 3 },
            ] },
            '> Moss Marigold seeds can now be ordered. They need Fairy Dust on their bed.',
        ],
        reward: { unlock: 'mossmarigold', give: { 'seed:mossmarigold': 2, dust: 2 }, rep: 5 },
    },

    // ---- Sorrel: the ferry, the bridge, and what the river is for
    'sorrel-1': {
        with: 'sorrel', hearts: 2, bg: 'lane', lines: [
            '> Sorrel rows you across the river at dusk in her little ferry, the Duckling. The water is gold and lavender.',
            'sorrel: Best job in the village, this. Everyone has to come to me eventually. Even the mayor. ESPECIALLY the mayor, he sinks.',
            { choice: [
                { text: 'Can I row?', reply: ['> You row. The Duckling turns three full circles and nearly tips.', 'sorrel.happy: HA! You\'re worse than the mayor! I love it! Again!'], pts: 2, flag: 'sorrelRow' },
                { text: 'Tell me about the river.', reply: 'sorrel.happy: It\'s a slowcoach. Takes its time. Goes everywhere eventually. Bit like a good friend, really.', pts: 2 },
            ] },
        ],
    },
    'sorrel-2': {
        with: 'sorrel', hearts: 4, lines: [
            '> Sorrel comes in after closing and sits on the step without saying hello, which is not like her at all.',
            'sorrel: The council wants to build a bridge. A proper stone one. Nobody\'d need the ferry then.',
            'sorrel: And it\'s sensible! It is! Old Puffcap can\'t get in a boat, the bakery carts can\'t either. I\'m not daft.',
            'sorrel: I just... I don\'t know what an otter does without a river job.',
            { choice: [
                { text: 'The village needs you, bridge or not.', reply: 'sorrel.happy: ...You think? Huh. Maybe I\'ll say that at the council meeting. Louder, though.', pts: 3, flag: 'sorrelStay' },
                { text: 'Maybe it\'s a chance for something new.', reply: 'sorrel: Something new. On the river. ...Hang on. HANG ON. I need to go and look at my boat.', pts: 3, flag: 'sorrelChange' },
            ] },
        ],
    },
    'sorrel-3': {
        with: 'sorrel', hearts: 6, bg: 'lane', lines: [
            '?sorrelChange > The Duckling is moored at the jetty with a new coat of paint and its deck lined with flower buckets.',
            '?sorrelChange sorrel.happy: Ta-da! The Duckling, floating flower barge! Bridge or no bridge, the river still goes to every village downstream.',
            '?sorrelChange sorrel: I\'ll carry your spare stems down to the markets myself. Better price than the city post, too. Bramble\'s furious. Pretend you didn\'t hear that.',
            '?!sorrelChange > The whole council is at the jetty, Mayor Oakhart at the front, holding a little brass badge.',
            '?!sorrelChange oakhart: Hmmm... the bridge shall be built. And the ferry... shall stay. As the village... harbour.',
            '?!sorrelChange sorrel.happy: Harbourmistress! That\'s me! I don\'t even know what it means! I LOVE it!',
            '?sorrelRow sorrel: And you still owe me a rowing lesson. You were truly dreadful.',
            { choice: [
                { text: 'Raise a cheer for the Duckling.', reply: 'sorrel.happy: HIP HIP! ...Admiral the pike just jumped. He agrees.', pts: 3 },
                { text: 'Hug her.', reply: 'sorrel.happy: Oof! Careful, I\'m damp! ...Don\'t let go yet.', pts: 3 },
            ] },
        ],
        reward: [
            { if: 'sorrelChange', flag: 'barge' },
            { if: '!sorrelChange', coins: 80, rep: 4 },
        ],
    },

    // ---- Lumi: a lamplighter who is afraid of the dark
    'lumi-1': {
        with: 'lumi', hearts: 2, bg: 'lane', lines: [
            '> Lumi is lighting the lamp outside the shop as you close. She hovers by your window much longer than the lamp needs.',
            'lumi: Sorry. I know. A moth at a lit window. It\'s a terrible cliché. I can\'t help it, it\'s so warm in there.',
            { choice: [
                { text: 'Come in any time. It\'s warmer inside.', reply: 'lumi.happy: Inside? I— yes. Yes, all right. Just for a minute. Or several.', pts: 2, flag: 'lumiWelcome' },
                { text: 'I\'ll leave the lamp in the window on for you.', reply: 'lumi.happy: You would? ...Then I\'ll always know where I am on my round.', pts: 2, flag: 'lumiLamp' },
            ] },
        ],
    },
    'lumi-2': {
        with: 'lumi', hearts: 4, bg: 'lane', lines: [
            '> Lumi stops at the end of the lane where the lamps run out, her pole shaking a little.',
            'lumi: Can I tell you a silly thing? I\'m afraid of the dark. A lamplighter. Afraid of the dark.',
            'lumi: I took the job so the dark would always have an end. Forty-two lamps. Forty-two ends.',
            { choice: [
                { text: 'That\'s exactly why you\'re good at it.', reply: 'lumi.happy: ...Because I know what it\'s like to want a light. Oh. I never thought of it as a skill.', pts: 3 },
                { text: 'Let me walk the round with you.', reply: 'lumi.happy: All forty-two? It takes two hours. ...You\'d really? All right. Hold the ladder.', pts: 3, flag: 'lumiWalk' },
            ] },
        ],
    },
    'lumi-3': {
        with: 'lumi', hearts: 6, bg: 'lane', req: 'quest:lamps', hint: 'after her favour with the lamp oil', lines: [
            '> On Lumi\'s round, the night jasmine you grew has been planted at the foot of every lamp. It glows softly in the dark between them.',
            '?lumiWalk lumi: You walked the round with me, every time I asked. So I wanted the dark between the lamps to have something in it too.',
            '?lumiLamp lumi: You always leave your window lamp on. So I wanted to leave something on for everyone else.',
            '?lumiWelcome lumi: You told me to come in where it\'s warm. So I brought a little of the warm out here.',
            'lumi.happy: The village wants a Lantern Night, now. Everyone walking the round together. I said I\'d only do it if you came.',
            { choice: [
                { text: 'I\'ll be at the front.', reply: 'lumi.happy: The very front. With me. ...Look at me, asking for things.', pts: 3 },
                { text: 'I\'ll bring jasmine for every lamp.', reply: 'lumi.happy: Forty-two sprigs? You\'re going to make me cry in public, and I don\'t mind at all.', pts: 3 },
            ] },
        ],
        reward: { rep: 6, coins: 40, give: { moonwater: 2 } },
    },

    // ---- Pebble: a stone that wants to grow something
    'pebble-1': {
        with: 'pebble', hearts: 2, lines: [
            '> Pebble is standing in your back garden at dusk, very still, in an empty bed.',
            'pebble: Pebble is... trying. To grow. Like a flower. Pebble has been here two hours.',
            'pebble: Nothing has happened. Pebble is still Pebble.',
            { choice: [
                { text: 'Maybe start with clover. You\'ve got three already.', reply: 'pebble.happy: Clover. Yes. Clover is a beginner flower. Pebble is a beginner.', pts: 2, flag: 'pebbleClover' },
                { text: 'A daisy would suit you.', reply: 'pebble.happy: A daisy. On Pebble\'s head. Pebble would be... the prettiest wall.', pts: 2, flag: 'pebbleDaisy' },
            ] },
        ],
    },
    'pebble-2': {
        with: 'pebble', hearts: 4, lines: [
            '> Pebble comes in after closing holding a seed in its open hand. It has not sprouted.',
            'pebble: Pebble tried. For a week. Pebble\'s head is too hard. Stone cannot grow things.',
            'puffcap: Mmm... (Old Puffcap, half asleep by the stove.) Moss grows on stone. Stone just has to be patient. And a little damp.',
            { choice: [
                { text: 'You\'re already growing moss. You ARE a garden.', reply: 'pebble.happy: Pebble... is a garden. Pebble did not know. Pebble has been a garden this whole time.', pts: 3, flag: 'pebbleMoss' },
                { text: 'Let\'s build something together instead.', reply: ['pebble.happy: Build. Pebble is good at build. Pebble was a wall.', '> Over the next hour Pebble builds a little glass-lidded cold frame out of old window panes and river stones.'], pts: 3, flag: 'pebbleBuild' },
            ] },
            '> Pebble shows you how to put a cold frame over a bed: seeds sown under the glass start a day ahead. You can order Cold Frame kits now.',
        ],
        reward: [
            { flag: 'frames' },
            { if: 'pebbleBuild', give: { frame: 1 } },
        ],
    },
    'pebble-3': {
        with: 'pebble', hearts: 6, lines: [
            '?pebbleDaisy > Pebble walks in very carefully. On top of its head, between the clovers, a single Sunny Daisy is blooming.',
            '?pebbleClover > Pebble walks in very carefully. On top of its head, the three clovers have flowered: little white pom-poms.',
            'pebble.happy: Look. Pebble grew. It took a long time. Pebble is good at long times.',
            '?pebbleMoss pebble: You said Pebble was a garden. So Pebble watered itself. Every day. In the rain.',
            'pebble: Pebble carried river stones for you. To say thank you. Pebble built them into two raised beds. They are by the door.',
            { choice: [
                { text: 'You\'re the best gardener in Thimbledown.', reply: 'pebble.happy: Second best. You are first. Puffcap is... asleep, so he does not count.', pts: 3 },
                { text: 'Can I water you?', reply: 'pebble.happy: Yes. Please. Gently. ...Ahh. Shiny.', pts: 3 },
            ] },
        ],
        reward: { give: { raised: 2 }, rep: 3 },
    },
};

// ------------------------------------------------------------------ evenings out
// When no chapter is ready, spending the evening with a friend plays one of these, in turn. Every one is worth a
// little friendship (HANGOUT_PTS in game.js) on top of what the choice gives.
export const HANGOUTS = {
    bramble: [
        { bg: 'lane', lines: ['> You help Bramble finish the last of her round. She runs; you walk; you arrive at the same time, somehow.', { choice: [
            { text: 'Race her back to the shop.', reply: 'bramble.happy: You\'re ON! ...You\'re SO slow! I love it! Rematch tomorrow!', pts: 2 },
            { text: 'Carry the parcels.', reply: 'bramble.happy: A porter! I have a porter! I\'m basically royalty now.', pts: 1 },
        ] }] },
        { lines: ['> Bramble sorts tomorrow\'s letters on your counter and reads you all the return addresses in silly voices.', { choice: [
            { text: 'Guess what\'s in the parcels.', reply: 'bramble.happy: That one\'s definitely socks. Everyone sends socks. Thimbledown runs on socks.', pts: 2 },
            { text: 'Make her tea.', reply: 'bramble.happy: Too weak! Perfect. Don\'t change.', pts: 1 },
        ] }] },
    ],
    cinnabar: [
        { bg: 'lane', lines: ['> You sit with Cinnabar outside the forge while the coals cool, the warm air shimmering.', { choice: [
            { text: 'Ask her to teach you to hammer a nail.', reply: 'cinnabar.happy: Hah! Like that— no. Like THAT. ...You\'ve bent it into a question mark. Fitting.', pts: 2 },
            { text: 'Just sit in the warmth.', reply: 'cinnabar.happy: Hmph. Good company doesn\'t need talking. Ferro knew that.', pts: 1 },
        ] }] },
        { lines: ['> Cinnabar brings her teacup collection, one cup at a time, and tells you where each one came from.', { choice: [
            { text: 'Pick a favourite.', reply: 'cinnabar.happy: That chipped one? Marigold threw it at Ferro. Missed. He laughed for a week.', pts: 2 },
            { text: 'Offer to mend the chipped one.', reply: 'cinnabar: Mend it? Never. The chip\'s the best bit.', pts: 1 },
        ] }] },
    ],
    thessaly: [
        { lines: ['> You read with Thessaly by lamplight in the closed library, the only sound the turning of pages.', { choice: [
            { text: 'Read her your favourite line.', reply: 'thessaly.happy: Oh. I\'m going to steal that for the noticeboard. With full citation, of course.', pts: 2 },
            { text: 'Fall asleep on a pile of atlases.', reply: 'thessaly.happy: I\'ll leave you there. You look very scholarly. And you\'re drooling on Upper Fernwick.', pts: 1 },
        ] }] },
        { lines: ['> Thessaly is pressing flowers from your shop between the pages of an enormous dictionary.', { choice: [
            { text: 'Help her label them.', reply: 'thessaly.happy: "Daisy, gift of the florist, very cheerful." Perfect. Precise and warm.', pts: 2 },
            { text: 'Ask which word she pressed them under.', reply: 'thessaly.happy: "Gratitude." Page four hundred and twelve. I chose it on purpose.', pts: 2 },
        ] }] },
    ],
    pip: [
        { bg: 'lane', lines: ['> Pip insists you go firefly-spotting. She keeps count. She also keeps cheating.', { choice: [
            { text: 'Let her win.', reply: 'pip.happy: A THOUSAND AND FOUR! I win! ...You let me win. I KNOW. Thank you.', pts: 2 },
            { text: 'Win fair and square.', reply: 'pip: HOW?! You\'re so BIG and SLOW! ...Rematch. Forever.', pts: 1 },
        ] }] },
        { lines: ['> Pip builds a tiny fort out of your seed packets on the counter and makes you the guard.', { choice: [
            { text: 'Guard it with your life.', reply: 'pip.happy: A TRUE KNIGHT! I dub thee Sir Watering Can!', pts: 2 },
            { text: 'Knock it down like a giant.', reply: 'pip.happy: NOOO! THE GIANT! ...Again! Do it again!', pts: 2 },
        ] }] },
    ],
    hollis: [
        { bg: 'lane', lines: ['> You walk the night patrol with Hollis. It is mostly checking that geese are asleep.', { choice: [
            { text: 'Look for his helmet.', reply: 'hollis.happy: There it is. In the goose\'s nest. ...We\'ll leave it. She seems happy.', pts: 2 },
            { text: 'Ask about the lighthouse book.', reply: 'hollis.happy: Chapter nine, the keeper rescues a whole fishing fleet in a storm. I read it three times.', pts: 2 },
        ] }] },
        { lines: ['> Hollis helps you move the heavy flower buckets. He carries four at once and apologises to each of them.', { choice: [
            { text: 'Thank him with a rose.', reply: 'hollis.happy: For me? Nobody\'s ever— I\'ll put it in my helmet. Wait, the goose has my helmet.', pts: 2 },
            { text: 'Share a pot of tea.', reply: 'hollis.happy: Tea. With honey. You remembered. ...Bears like honey. It\'s not a stereotype if it\'s true.', pts: 1 },
        ] }] },
    ],
    puffcap: [
        { lines: ['> You and Old Puffcap sit in the back garden doing nothing at all. It is surprisingly hard.', { choice: [
            { text: 'Keep doing nothing.', reply: 'puffcap.happy: Mmm... now you\'re gardening.', pts: 2 },
            { text: 'Count the snails.', reply: 'puffcap: Seven. No, eight. That one\'s Gerald. He visits.', pts: 1 },
        ] }] },
        { lines: ['> Puffcap shows you how to turn a compost heap. Very slowly. Explaining each leaf.', { choice: [
            { text: 'Listen to every word.', reply: 'puffcap.happy: Mmm... that\'s a fine heap. You\'ve a good fork arm.', pts: 2 },
            { text: 'Ask how old the oldest leaf is.', reply: 'puffcap: Mmm... older than the shop. It\'s from the tree Oakhart was before he was Oakhart. Don\'t tell him.', pts: 2 },
        ] }] },
    ],
    juniper: [
        { lines: ['> Juniper teaches you a skipping game with a long ribbon. The rules change every turn.', { choice: [
            { text: 'Play by her rules.', reply: 'juniper.happy: You\'re out! No, you\'re in! You\'re in-out! That\'s a new rule!', pts: 2 },
            { text: 'Make up your own rule.', reply: 'juniper.happy: Rule seven: everyone gets a sweet bun! That\'s the BEST rule!', pts: 2 },
        ] }] },
        { bg: 'lane', lines: ['> You walk Juniper home to the bakery. She tells Gerald about everything you pass.', { choice: [
            { text: 'Say goodnight to Gerald too.', reply: 'juniper.happy: He says goodnight back! Slowly! He\'s still saying it!', pts: 2 },
            { text: 'Buy her mum a flower.', reply: 'juniper.happy: She\'ll be SO happy! You\'re practically family now!', pts: 1 },
        ] }] },
    ],
    oakhart: [
        { bg: 'lane', lines: ['> You sit with Mayor Oakhart under the willow while he tells you a story. It takes him most of the evening to reach the first sentence.', { choice: [
            { text: 'Wait patiently.', reply: 'oakhart.happy: Hmmm... the end. A fine story. The squirrel... learned nothing. As squirrels do.', pts: 2 },
            { text: 'Doze off.', reply: 'oakhart: Hmmm... a nap. The highest compliment... a story can receive.', pts: 1 },
        ] }] },
        { lines: ['> The mayor asks your advice on council business. Today: whether geese should pay taxes.', { choice: [
            { text: 'Absolutely not.', reply: 'oakhart.happy: Hmmm. The geese thank you. I suspect... they voted for me.', pts: 2 },
            { text: 'Only the one with Hollis\'s helmet.', reply: 'oakhart.happy: Hmmm... justice. Swift... for a tree.', pts: 2 },
        ] }] },
    ],
    corvin: [
        { bg: 'lane', lines: ['> Corvin lays out a map on his cart and shows you every road he has walked, in coloured ink.', { choice: [
            { text: 'Ask which road was the best.', reply: 'corvin.happy: The one into Thimbledown. Every time. Don\'t tell the other valleys.', pts: 2 },
            { text: 'Draw a new road on it.', reply: 'corvin.happy: To... your back garden? Ha! The most important road on the map.', pts: 2 },
        ] }] },
        { lines: ['> Corvin teaches you to haggle, using a single sunflower seed and a great deal of drama.', { choice: [
            { text: 'Sing, like Marigold did.', reply: 'corvin.happy: NO! Not the singing! ...Fine. Take it. Take the seed. She trained you from beyond.', pts: 2 },
            { text: 'Haggle him down to nothing.', reply: 'corvin: Free?! You\'ve robbed me blind. I\'m so proud.', pts: 1 },
        ] }] },
    ],
    sorrel: [
        { bg: 'lane', lines: ['> You go night-fishing with Sorrel. Neither of you catches anything. Admiral the pike watches, smug.', { choice: [
            { text: 'Name the stars instead.', reply: 'sorrel.happy: That one\'s Pole. That one\'s Oar. That one\'s Duckling. I name everything after boats.', pts: 2 },
            { text: 'Challenge Admiral.', reply: 'sorrel.happy: He\'s winked at you! That\'s a duel! You\'ll never win! Nobody wins against the Admiral!', pts: 1 },
        ] }] },
        { lines: ['> Sorrel comes in soaked and you dry her coat by the shop stove. It steams for an hour.', { choice: [
            { text: 'Make cocoa.', reply: 'sorrel.happy: Cocoa! Proper cocoa! You\'re a treasure. A dry treasure.', pts: 2 },
            { text: 'Lend her a scarf.', reply: 'sorrel.happy: It smells of lavender. I\'m never giving it back. You understand.', pts: 2 },
        ] }] },
    ],
    lumi: [
        { bg: 'lane', lines: ['> You hold the ladder for Lumi on her lamp round. Each lamp she lights, she whispers its name.', { choice: [
            { text: 'Ask the next lamp\'s name.', reply: 'lumi.happy: That\'s Bartholomew. He flickers when he\'s happy. He\'s flickering now.', pts: 2 },
            { text: 'Light one yourself.', reply: 'lumi.happy: You did it! First try! ...Second try. Nobody saw the first one.', pts: 2 },
        ] }] },
        { lines: ['> Lumi sits in your shop window after closing, watching the moths outside watch her.', { choice: [
            { text: 'Wave at the moths.', reply: 'lumi.happy: They waved back! Well, they flapped. That counts.', pts: 2 },
            { text: 'Light another candle for her.', reply: 'lumi.happy: Two lights. Twice as warm. ...You\'re spoiling me.', pts: 2 },
        ] }] },
    ],
    pebble: [
        { lines: ['> Pebble helps you sort seeds by size. Pebble is very good at it. Pebble is very proud.', { choice: [
            { text: 'Tell Pebble it\'s the best sorter ever.', reply: 'pebble.happy: Pebble... knows. But it is nice to hear.', pts: 2 },
            { text: 'Sort them by colour instead.', reply: 'pebble.happy: Colour. Pebble did not think of colour. Pebble is learning so much.', pts: 2 },
        ] }] },
        { bg: 'lane', lines: ['> You and Pebble skip stones on the river. Pebble does not throw any. They are its cousins.', { choice: [
            { text: 'Skip one for Pebble.', reply: 'pebble.happy: Seven bounces! Cousin Gravel is having the best day.', pts: 2 },
            { text: 'Sit quietly by the water.', reply: 'pebble: Quiet. Good. The river talks enough for both.', pts: 1 },
        ] }] },
    ],
};

// Staying in instead: Biscuit's evenings. A good night's sleep is worth two energy in the morning.
export const STAY_IN = [
    { lines: ['> You stay in. Biscuit takes the warm side of the cushion and purrs like a little engine.', 'biscuit: Early night. Wise. The beds will still be there tomorrow. So will I. Mostly on you.'] },
    { lines: ['> You stay in with a pot of tea and Marigold\'s old seed catalogue. Biscuit reads along over your shoulder.', 'biscuit: She circled everything. Every single flower. That woman had no restraint. I respect it.'] },
    { lines: ['> You stay in. Rain on the window, the till ticking, Biscuit asleep in the flower basket.', 'biscuit: (Snoring, mostly. A little purring. One very small snore.)'] },
];

export const MORE_CHEER = {
    corvin: 'Bravo! I\'ve seen nine valleys\' fairs and that\'s the finest bouquet in all of them!',
    sorrel: 'WOOO! Three cheers from the river! Admiral the pike is also cheering, probably!',
    lumi: 'That\'s— that\'s my friend! Oh, I said it out loud. I\'m glad I said it out loud.',
    pebble: 'Pebble is clapping. It is loud. Pebble\'s hands are stone. Sorry. Hooray.',
};
