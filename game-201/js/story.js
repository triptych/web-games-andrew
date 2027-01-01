// The words between the battles. Each line is [who, mood, text]; moods: 0 happy, 1 worried, 2 cross, 3 sly.
// A scene plays once, at dusk or at dawn, when its condition first holds. The game never waits for one: a tap moves on, Skip ends it.

import { GIRLS } from './sim/data.js';
import { bondRank } from './sim/troupe.js';

const CAMP = [
    { id: 'd1', at: 'night', when: (G) => G.day === 1, lines: [
        ['bella', 0, 'There! One road, clear of slimes. Did you see their faces?'], ['sylvie', 3, 'They are ALL face, Bella.'],
        ['bella', 0, 'And now the best part. Tents up, lamps lit. Tonight the Twilight Midway opens again!'], ['sylvie', 1, 'With two performers and a wheel nobody can spin.'], ['bella', 3, 'With two performers SO FAR.']] },
    { id: 'd2', at: 'night', when: (G) => G.day === 2, lines: [
        ['bella', 1, 'My grandmother ran this carnival for forty years. Do you know how many nights she closed it?'], ['sylvie', 0, 'Tell me.'], ['bella', 0, 'One. It was snowing sideways. She sold the snow.']] },
    { id: 'd3', at: 'night', when: (G) => G.day === 3, lines: [
        ['sylvie', 2, 'Somebody paid at my booth with a button.'], ['bella', 3, 'Was it a nice button?'], ['sylvie', 1, '... It has a little anchor on it.'], ['bella', 0, 'Then we are rich.']] },
    { id: 's5', at: 'day', when: (G) => G.stage === 5, lines: [
        ['bella', 1, 'King Jelly is up ahead. He has eaten every picnic between here and the forest.'], ['sylvie', 3, 'He is mostly custard. Wait until he winds up, then hit him all together.'], ['bella', 0, 'Save your Encores, everyone. We go on when HE does.']] },
    { id: 's6', at: 'night', when: (G) => G.best >= 5, lines: [
        ['bella', 0, 'We did it! He split in two and we STILL did it!'], ['sylvie', 0, 'There is a girl at the gate with goggles and a very large cannon. She says it only fires sugar.'], ['bella', 3, 'I like her already. Tell the Recruit Tent.']] },
    { id: 's8', at: 'night', when: (G) => G.stage >= 8, lines: [
        ['bella', 1, 'The forest is so quiet at night. Even the owls are listening to us.'], ['sylvie', 3, 'They are waiting for the fireworks. One of them has bought a ticket.']] },
    { id: 's10', at: 'day', when: (G) => G.stage === 10, lines: [
        ['sylvie', 1, 'Old Man Toadstool was here before the trees were. He does not like noise.'], ['bella', 1, 'We are a CARNIVAL.'], ['sylvie', 3, 'And he bluffs. When he means it, his lantern burns. When he is only joking it goes out: keep your Encore.'], ['sylvie', 2, 'When he plants his mushrooms, pull them up first. They mend him.']] },
    { id: 's11', at: 'night', when: (G) => G.best >= 10, lines: [
        ['bella', 0, 'He said we could keep the lamps on until ten. TEN! That is practically an invitation.'], ['sylvie', 0, 'He is sitting at the back of the Tarot tent, pretending to be a stool.']] },
    { id: 'mei0', at: 'night', when: (G) => G.best >= 10 && !G.girls.mei, lines: [
        ['sylvie', 1, 'There are lanterns coming down the forest road. Forty of them. And only one pair of feet.'], ['bella', 0, 'Mark out another plot, quick! Somebody put the kettle on!']] },
    { id: 'anaya0', at: 'night', when: (G) => G.best >= 15 && !G.girls.anaya, lines: [
        ['sylvie', 3, 'A very small prince is standing at the gate. He says we have kept him waiting.'], ['bella', 1, 'How small?'], ['sylvie', 0, 'He fits in a violin case. There is a girl with him, trying not to laugh.']] },
    { id: 's13', at: 'night', when: (G) => G.stage >= 13, lines: [
        ['bella', 1, 'All this clockwork, and nobody left to wind it. Somebody loved this place once.'], ['sylvie', 0, 'Somebody is winding it now. Listen: the golems are humming our waltz.']] },
    { id: 's15', at: 'day', when: (G) => G.stage === 15, lines: [
        ['bella', 1, 'Grandfather Clockwork. His guard only opens as the hand passes twelve. Listen for the bell.'], ['bella', 1, 'And if he finishes his ten-second count, we all stop.'], ['sylvie', 3, 'Then he had better not finish.']] },
    { id: 's16', at: 'night', when: (G) => G.best >= 15, lines: [
        ['bella', 0, 'It is snowing sugar! Everybody out! Tongues ready!'], ['sylvie', 1, 'Bella, there is a poster. "By order of Duke Gobstopper, there shall be ONE carnival." It has his face on it. Eleven times.'], ['bella', 2, 'Then he is going to need a bigger poster.']] },
    { id: 's18', at: 'night', when: (G) => G.stage >= 18, lines: [
        ['sylvie', 1, 'You are not asleep.'], ['bella', 1, 'What if the Duke is right? What if one carnival is enough, and it is not ours?'], ['sylvie', 0, 'I was going to stay one night. That was weeks ago. Go to sleep, Bella.']] },
    { id: 's20', at: 'day', when: (G) => G.stage === 20, lines: [
        ['bella', 0, 'This is it. The Duke, his lollipop, and the last hill before the Grand Gala.'], ['sylvie', 3, 'He wants whoever has the fullest bar. Play HER first, and he is left grabbing at air.'], ['bella', 0, 'Ladies. Places, please.']] },
    { id: 's21', at: 'day', when: (G) => G.stage >= 21, lines: [
        ['bella', 0, 'The same road, but look: it is evening all the way now. They have hung lanterns for us.'], ['sylvie', 3, 'The slimes have been practising, too.']] },
];

const JOIN = {
    mimi: [['mimi', 0, 'G\'day! This is Biscuit. He is a very fierce lion and he would like his tummy rubbed.'], ['bella', 0, 'He is hired. You can come too.']],
    pip: [['pip', 0, 'I can juggle, tumble, and fit eleven pies in this hat!'], ['sylvie', 1, 'Why is the hat dripping?'], ['pip', 3, 'Ten pies.']],
    luna: [['luna', 3, 'You are about to say: have we met?'], ['bella', 1, 'Have we m... oh, that is GOOD.'], ['luna', 0, 'The cards said there would be cocoa.']],
    roxy: [['roxy', 3, 'I have been thrown out of nine casinos for winning.'], ['bella', 1, 'And the tenth?'], ['roxy', 0, 'I bought the tenth. It was boring. Deal me in.']],
    mei: [['mei', 0, 'Good evening! My family has made lanterns for nine generations. I am the first one who added gunpowder.'], ['sylvie', 1, 'On purpose?'], ['mei', 3, 'The second time, yes.']],
    anaya: [['anaya', 0, 'This is the Prince. He has toured every palace in Rajasthan, and he would like a room with a view.'], ['bella', 0, 'And for you?'], ['anaya', 3, 'Oh, I go where he goes. He holds the strings, really.']],
    choco: [['choco', 0, 'Hello! I make candy floss with science! It hardly ever goes bang now.'], ['sylvie', 1, 'Hardly ever?'], ['choco', 3, 'Stand over there. No. Further.']],
};

/** Friendship scenes for ranks 2 to 5. */
const BOND = {
    bella: [
        [['bella', 1, 'Can I tell you something? I practise my big voice in the wardrobe tent. The coats are a wonderful audience.'], ['bella', 0, 'They never clap, though. You always clap.']],
        [['bella', 0, 'This whistle was my grandmother\'s. She said it calls anybody who needs a carnival.'], ['bella', 3, 'I blew it the night before you came. I was not going to mention that.']],
        [['bella', 1, 'I am frightened every single time, you know. Right before the curtain.'], ['bella', 0, 'Then somebody laughs in the third row, and I remember what it is for.']],
        [['bella', 0, 'I have decided. When I am old, and this hat is somebody else\'s, I am going to sit in the third row.'], ['bella', 0, 'And I will laugh so loudly. Save me the seat next to yours?']]],
    sylvie: [
        [['sylvie', 3, 'You keep looking at my targets. The secret is that I aim at the balloon behind the balloon.'], ['sylvie', 0, '... There is no secret. I just practised a great deal. Don\'t tell Pip.']],
        [['sylvie', 1, 'I used to win tournaments. You shoot, they write down a number, everyone goes home.'], ['sylvie', 0, 'Here they win a stuffed owl and SCREAM. I prefer the owl.']],
        [['sylvie', 2, 'Bella put my name on the poster. In gold. Without asking.'], ['sylvie', 1, 'I have been standing in front of it for an hour, so nobody can see that I am crying.']],
        [['sylvie', 0, 'I told her I would stay a while. That was a trick shot, you see.'], ['sylvie', 3, 'I never said how long a while is.']]],
    mimi: [
        [['mimi', 0, 'Biscuit likes you! He only sits on people he likes.'], ['mimi', 3, 'You may be there some time.']],
        [['mimi', 1, 'He was the smallest one. Nobody wanted a lion that is scared of whistles.'], ['mimi', 0, 'So I wore the mane and roared along with him. Now neither of us is scared.']],
        [['mimi', 2, 'A man said a real tamer needs a whip. I showed him the hoop.'], ['mimi', 0, 'You do not make a lion jump, mate. You make something worth jumping for.']],
        [['mimi', 0, 'Look! His mane is coming in. One whole curl!'], ['mimi', 1, 'He is going to be enormous. We will need a bigger hoop. And a bigger bed. He is NOT giving up my bed.']]],
    pip: [
        [['pip', 0, 'Knock knock!'], ['pip', 3, 'You are supposed to say who is there. No, don\'t. It is pie. It is always pie.']],
        [['pip', 1, 'People think clowns are never sad. That is silly. We just know where to put it.'], ['pip', 0, 'I put mine in the trousers. That is why they are so baggy.']],
        [['pip', 0, 'I made a list of everybody who laughed tonight. It is a very long list.'], ['pip', 1, 'You did a snort. I put a star next to it.']],
        [['pip', 1, 'If I fell off the tightrope, would you still laugh?'], ['pip', 0, 'You would CATCH me? Well now I have to put that on the list too, and there is no more room on the page.']]],
    luna: [
        [['luna', 3, 'You want to ask if it is real.'], ['luna', 0, 'I look at people very carefully and say something kind. It comes true surprisingly often.']],
        [['luna', 1, 'I drew the Moon card eleven nights running. It means: you are in the dark, keep walking.'], ['luna', 0, 'On the twelfth night I saw your string lights from the hill.']],
        [['luna', 0, 'A girl asked if her cat would come home. I said: leave the window open and sing.'], ['luna', 3, 'I had seen the cat. It was asleep in Bella\'s hat box.']],
        [['luna', 1, 'I have never read my own cards. I was afraid of an empty table.'], ['luna', 0, 'I did it last night. There was a chair for everybody, and somebody was late with the cocoa. I think that was you.']]],
    roxy: [
        [['roxy', 3, 'Pick a hand. Left? Wrong. Right? Also wrong. It was behind your ear the whole time.'], ['roxy', 0, 'Keep the coin. Consider it an investment.']],
        [['roxy', 1, 'Want to know why I got so good at cards? Rainy town, no friends, one deck.'], ['roxy', 3, 'You would be amazed how many people sit down if you shuffle well.']],
        [['roxy', 2, 'I let that kid win the big bear. The odds were four hundred to one. Do NOT tell the others.'], ['roxy', 0, 'Did you see him carry it, though? It was carrying him.']],
        [['roxy', 0, 'I have worked it out. Every table I ever left, I left ahead.'], ['roxy', 1, 'This is the first one where I would rather stay and lose. ... Don\'t look at me like that. All in.']]],
    mei: [
        [['mei', 0, 'You fold the paper, you glue the ribs, and then you write the wish on the inside, where nobody sees it.'], ['mei', 3, 'I always peek. It is nearly always about a cat.']],
        [['mei', 1, 'My grandfather says a lantern that goes bang is a broken lantern.'], ['mei', 0, 'I sent him one that goes bang in the shape of a peony. He has hung the scorch mark on his wall.']],
        [['mei', 1, 'At home, on the last night of the festival, we light one for everybody who is far away.'], ['mei', 0, 'I lit mine tonight. Then I counted, and there was hardly anyone left to light it for. You are all HERE.']],
        [['mei', 0, 'This one is for you. No, do not open it. It only works if you wonder.'], ['mei', 3, '... It says the same as mine.']]],
    anaya: [
        [['anaya', 3, 'The Prince wishes to know if you practised that heroic face in a mirror.'], ['anaya', 0, 'Forgive him. He has only the one face, so he notices other people\'s.']],
        [['anaya', 1, 'My grandmother carved him from mango wood. She said: give him your voice until you find your own.'], ['anaya', 0, 'So for a whole year only he spoke. He was very rude. People loved it.']],
        [['anaya', 2, 'A man offered me a fortune for him. For a glass case!'], ['anaya', 0, 'A puppet in a case is only wood. He has to be tired at the end of the evening, like the rest of us.']],
        [['anaya', 1, 'May I tell you something without him?'], ['anaya', 0, 'I came for one season. I have hung up his little hammock. You do not hang a hammock in a place you mean to leave.']]],
    choco: [
        [['choco', 0, 'Try this one! It tastes of the colour blue!'], ['choco', 1, 'Is your tongue supposed to do that? Hold still, I need to write this down.']],
        [['choco', 1, 'At the academy they said sugar is not a serious science.'], ['choco', 0, 'So I made it snow in the examination hall. Strawberry. I got a very low mark and a standing ovation.']],
        [['choco', 0, 'I have named the cannon. She is called Doris.'], ['choco', 3, 'You have to say good night to her or she jams. I don\'t make the rules. Doris does.']],
        [['choco', 1, 'I finally worked out the recipe. The one that tastes like being happy. I tested it ninety times.'], ['choco', 0, 'It only works when everyone is at the table. So I wrote that down, under "ingredients".']]],
};

/** A word in the middle of a fight: on an Encore of her own, a foe beaten, somebody falling, a boss arriving. */
export const BARKS = {
    bella: { ko: ['Mind the exit!', 'Thank you, next!', 'Off the stage, please!'], fall: ['We will finish this for you!', 'Close ranks! Smile!', 'Somebody fetch her a chair!'], boss: ['Eyes on me, big fellow!', 'And now, the main attraction!', 'Do you have a ticket, sir?'], win: ['And... curtain!', 'Take a bow, everyone!', 'That is how we do it!'] },
    sylvie: { ko: ['Next.', 'Bullseye. Obviously.', 'You stood still.'], fall: ['That was a mistake. Theirs.', 'I saw who did that.', 'Rest. I have this.'], boss: ['A larger target. Good.', 'I count one weak spot. No, two.', 'He is loud. Loud is easy.'], win: ['As expected.', 'I need my arrows back.', 'Tidy.'] },
    mimi: { ko: ['Good boy, Biscuit!', 'Who is a fierce little man?', 'Down! Stay down!'], fall: ['Hey! Pick on someone furry!', 'Biscuit, guard her!', 'Oh, you will be SORRY!'], boss: ['Crikey, look at the size of him!', 'Nobody make sudden moves!', 'Biscuit is not scared. I checked.'], win: ['Tummy rubs all round!', 'Treats! Everyone gets treats!', 'Biscuit did most of it!'] },
    pip: { ko: ['Honk honk!', 'Splat! Classic.', 'You have cream on your everything!'], fall: ['Not funny! NOT funny!', 'Wait, was that a bit?', 'I will do my angry face!'], boss: ['I am going to need more pie.', 'Who ordered the extra large?', 'Does he do parties?'], win: ['Ta-daaa!', 'And I only fell over twice!', 'Again! Again!'] },
    luna: { ko: ['It was written.', 'The Tower. Sorry.', 'You drew badly.'], fall: ['Hold on. This is not the end.', 'I should have seen that.', 'She wakes. I looked.'], boss: ['I drew this card this morning.', 'His future is... short.', 'He dreams of being smaller.'], win: ['Just as I dreamed it.', 'The stars are clapping.', 'I knew. I still like it.'] },
    roxy: { ko: ['Cash me out.', 'House wins.', 'Fold.'], fall: ['Now it is personal.', 'You will pay for that. With interest.', 'Nobody touches my table.'], boss: ['High stakes. Finally.', 'I raise.', 'Big pot. I like it.'], win: ['Read them and weep.', 'Pleasure doing business.', 'Never in doubt. Mostly.'] },
    mei: { ko: ['Up you go!', 'And... lights out!', 'That one had a wish in it!'], fall: ['Hold on, I have a light!', 'Nobody dims my friends!', 'I will write her name on the next one!'], boss: ['He is going to need a bigger fuse.', 'Oh, he will look lovely from underneath!', 'Nine generations, and nobody tried THIS.'], win: ['Make a wish, everyone!', 'Did you see the gold ones?', 'Grandfather would faint!'] },
    anaya: { ko: ['Take a bow!', 'The Prince is not impressed.', 'And he folds like paper!'], fall: ['Who cut my string?', 'The Prince demands an apology!', 'Stay down, love. We have this.'], boss: ['Oh good, a villain. The Prince was bored.', 'Such a big puppet! Who holds HIS strings?', 'Once upon a time, somebody was very rude...'], win: ['And they all went home singing!', 'The Prince accepts your applause.', 'The end! Until tomorrow.'] },
    choco: { ko: ['For science!', 'Dissolved nicely!', 'Noted. Sticky.'], fall: ['I have a snack for that!', 'Medic! Oh wait, me!', 'That was NOT in the recipe!'], boss: ['He is going to need SO much sugar.', 'May I take a sample?', 'Hypothesis: he pops.'], win: ['Results: delicious!', 'I am writing this down!', 'Nothing caught fire! Nearly!'] },
};

/** At the Gala each girl takes a bow. */
export const BOWS = {
    sylvie: 'One night became a season. I seem to have missed the way out.', pip: 'I laughed so much that my nose fell off. It is fine. I have nine.',
    roxy: 'Best hand I was ever dealt. Nothing but queens.', mei: 'Nine generations of lanterns, and I have never seen so many faces lit up.', anaya: 'The Prince has nothing to say. For once. Write that down.', luna: 'I knew it would end like this. I cried anyway.',
    mimi: 'Biscuit wants to say something. ... He says roar.', choco: 'Nothing exploded! Well. Nothing important.', bella: 'Grandmother, look. Every single seat.',
};
export const TITLES = { bella: 'Heart of the Midway', sylvie: 'Never Missed a Night', mimi: 'Friend of Lions', pip: 'Star of the Third Row', luna: 'Reader of Kind Futures', roxy: 'All In', mei: 'Keeper of Wishes', anaya: 'Voice of the Prince', choco: 'Doctor of Sugar' };

/** The next thing somebody wants to say right now, or null: { id, lines, title? } */
export function nextScene(G) {
    const at = G.phase === 'day' ? 'day' : G.phase === 'night' ? 'night' : null;
    if (!at || G.draft) return null;
    const c = CAMP.find((q) => q.at === at && !G.seen.includes(q.id) && q.when(G));
    if (c) return c;
    if (at !== 'night') return null;
    for (const g in JOIN) if (G.girls[g] && !G.seen.includes('join-' + g)) return { id: 'join-' + g, lines: JOIN[g] };
    if (G.opened) for (const g in BOND) for (let r = 2; r <= bondRank(G.girls[g]); r++) if (!G.seen.includes(`bond-${g}-${r}`)) return { id: `bond-${g}-${r}`, title: `${GIRLS[g].name}: friendship ${r}`, rank: r, girl: g, lines: BOND[g][r - 2] };
    return null;
}
export const allScenes = () => [...CAMP, ...Object.entries(JOIN).map(([g, lines]) => ({ id: 'join-' + g, lines })), ...Object.entries(BOND).flatMap(([g, L]) => L.map((lines, i) => ({ id: `bond-${g}-${i + 2}`, lines })))];
