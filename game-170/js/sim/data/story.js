// The story. Script format: see ../scene.js. Lines marked "*" after the speaker are recorded (dev/audio/lines.mjs
// collects them; js/audio.js plays audio/voice/<voiceKey(who, text)>.mp3). {name} is the apprentice's name; a voiced line
// never contains it.

import { CAST } from './cast.js';
import { TREASURES } from './world.js';
import { NIGHTS_A } from './nights-a.js';
import { NIGHTS_B } from './nights-b.js';

export const SCENES = {
    // ================================================================== prologue
    prologue: [
        '@music title',
        '@bg observatory',
        'n: Cold. Brass. The smell of old candles and older dust.',
        'n: You open your eyes under a dome of cracked glass. Through it, a sky with too few stars.',
        'n: You do not know where you are. You reach for your own name and, for a long, terrible moment, find nothing there.',
        'n: Then, like a coin at the bottom of a well: {name}. Your name is {name}. That is all you have.',
        'n: Someone has tucked a blanket around you. Someone has left a candle burning, and it has burned almost to nothing.',
        'n: On the floor beside the cot, a book bound in midnight-blue leather. Its first page says, in a looping hand: "A spellbook for my apprentice. Write down everything you solve."',
        { choice: [
            { t: 'Pick up the book.', fx: 'flag:book' },
            { t: 'Call out. Someone must be here.', fx: 'flag:called' },
        ] },
        '@if flag:called goto called',
        'n: The book is warm, as if someone has only just put it down. The pages are blank. They seem to be waiting.',
        '@goto door',
        '@label called',
        'n: "Hello?" Your voice goes up into the dome and does not come back. Somewhere far below, something that might be a bell answers, once, without ringing.',
        'n: You pick up the book. It is warm, as if someone has only just put it down.',
        '@label door',
        'n: The door of the little room is sealed with glowing sigils. Beyond it, the whole tower is silent. Not empty. Silent. As if it is holding its breath.',
        'n: Whoever left you here, they meant you to get out. You are fairly sure of that. You are less sure they meant it to be easy.',
    ],

    sleep: [
        'n: You curl up by the hearth with the spellbook under your head. The tower creaks and settles around you like an old dog.',
        'n: You sleep without dreaming.',
    ],

    // ================================================================== the guardians wake
    'free:cinder': [
        '@sfx fire',
        '@show cinder.angry c',
        'cinder.angry*: HAH! Finally! Do you have any idea how cold it is in a cold furnace? I\'m a hellhound. I\'m supposed to be on FIRE.',
        'cinder.neutral: ...Wait. You\'re not the moth.',
        'cinder.smug: You\'re the old man\'s little apprentice! Look at you, all grown up and covered in soot. You look like me.',
        'you: You know me?',
        'cinder.neutral: Know you? I taught you to swear in Infernal. Orrin was furious. Don\'t you remember?',
        'cinder.sad: ...You don\'t. Gods. She got into your head too, then.',
        { choice: [
            { t: '"Teach me again?"', fx: 'aff.cinder+1' },
            { t: '"Who is \'she\'?"' },
        ] },
        'cinder.angry: The Moth Duchess. Ysolde. Came to the door with a thousand moths and a smile like a knife. Bound every one of us guardians before we could bite.',
        'cinder.neutral: Here. You freed me, so you get a gift. Pit rules.',
        '@sfx power',
        'cinder.happy*: Ember Ward. Fire won\'t touch you now. Go on, walk through something stupid. It\'s fun.',
        'n: Warmth settles under your skin like a second heartbeat. You have the Ember Ward: you can walk through fire.',
        'cinder.smug: I\'ll be at the hearth on the top floor. Come find me tonight. I\'ve got four hundred years of complaining to do and you\'re the only one awake.',
    ],

    'free:vesper': [
        '@sfx bells',
        '@show vesper.neutral c',
        'vesper.neutral*: ...Mm. Is it dusk? It feels like dusk. Has someone been ringing my bells without asking?',
        'vesper.blush: Oh. Oh, it\'s you. You\'ve grown. I mean, you were always... that height. Forget I said anything.',
        'you: You know me too.',
        'vesper.neutral: You read in my library every night for four years. You fell asleep on the astronomy shelf. You dribbled on a first edition.',
        'vesper.happy: I forgave you. Eventually.',
        { choice: [
            { t: '"I\'m sorry about the first edition."', fx: 'aff.vesper+1' },
            { t: '"What did the moth do to you?"' },
        ] },
        'vesper.sad: She shut me in silence. Do you know what a cage of bells that cannot ring sounds like, from the inside? Neither did I. I would not recommend it.',
        '@sfx power',
        'vesper.neutral*: Here. My wings, for a while. They will carry you over any gap. Try not to look down. Or do. It is very pretty, down.',
        'n: Shadowy wings unfold at your shoulders, weightless as smoke. You have Night Wings: you can cross a chasm.',
        'vesper.blush: I will be at the hearth. Reading. If you wanted to... also be at the hearth. That would be acceptable.',
    ],

    'free:lenore': [
        '@sfx ghost',
        '@show lenore.happy c',
        'lenore.happy*: Darling! DARLING. A rescuer! A hero, in my hour of deepest, most tragic need! Hold that pose. No, don\'t. I\'m coming out.',
        'n: She steps out of the canvas as if it were a doorway, and the paint drips off her into mist.',
        'lenore.neutral: Oh, look at your face. You don\'t remember me. That\'s fine. That\'s FINE. Everybody forgets the banshee. Until the end.',
        'lenore.happy: That was a joke. Mostly. You used to laugh at it.',
        { choice: [
            { t: 'Laugh.', fx: 'aff.lenore+1' },
            { t: '"That\'s a little grim."' },
        ] },
        'lenore.sad: Ysolde painted me into my own portrait, you know. Three hundred years singing to empty rooms, and she makes me a PAINTING. The cruelty is in the irony, darling.',
        '@sfx power',
        'lenore.neutral*: Take my sight. You\'ll see the veils the dead hang between rooms, and you\'ll walk right through them. They hate that. It\'s delicious.',
        'n: The world goes faintly, beautifully transparent at the edges. You have Veil Sight: you can pass the spirit veils.',
        'lenore.happy: Come and find me tonight. I have SO much gossip, and you\'re the only one who hasn\'t heard any of it.',
    ],

    'free:nerys': [
        '@sfx ice',
        '@show nerys.neutral c',
        'nerys.neutral*: You took eleven minutes to solve that. The optimal route was seven moves. I counted from under the ice.',
        'nerys.neutral: ...Thank you, though.',
        'you: You know who I am?',
        'nerys.neutral: You are Orrin\'s apprentice. You beat me at chess once, by accident. I have been waiting for a rematch for three years.',
        'nerys.sad: I suppose that will have to wait until you remember the rules.',
        { choice: [
            { t: '"I\'ll take that rematch."', fx: 'aff.nerys+1' },
            { t: '"Why were you under the ice?"' },
        ] },
        'nerys.neutral: Ysolde froze the pool with me in it. Which is funny, if you think about it. I am a frost demon. She put me in my own element and still made it a prison.',
        'nerys.sad: She is very good at that. Making the thing you love into the cage.',
        '@sfx power',
        'nerys.neutral*: Tidecall. Water will freeze under your feet. Walk on it. Do not stop to admire your reflection; the ice is only polite for so long.',
        'n: Cold runs down your legs and out of your soles. You have Tidecall: you can walk across water.',
        'nerys.blush: I will be at the hearth. Not because I want company. Because it is the warmest place in the tower and I have been cold for a while.',
    ],

    'free:bryony': [
        '@sfx stone',
        '@show bryony.happy c',
        'bryony.happy*: Ohh, there you are, sweet pea. Look at you. You\'re all knees and nerve. Come here.',
        'n: The stone falls from her like a shell from a nut, and before you can say anything she has picked you up off the ground in a hug.',
        'bryony.neutral: You\'re thin. You haven\'t been eating. Have the others not been feeding you? I\'ll have WORDS with Cinder.',
        'you: You know me?',
        'bryony.sad: I helped raise you, petal. Orrin was hopeless with porridge.',
        { choice: [
            { t: 'Hug her back.', fx: 'aff.bryony+1' },
            { t: '"Could you put me down?"' },
        ] },
        'bryony.angry: That moth. She came into my garden and she trod on my seedlings. On purpose. I watched her do it, and then she turned me into a statue so I would have to watch them die.',
        'bryony.happy: But they didn\'t. Look. They\'re only sleeping. Everything comes back if you give it time and something to drink.',
        '@sfx power',
        'bryony.neutral*: Here, take my grip. You\'ll be able to shift those iron idols like sacks of flour. Lift with your knees.',
        'n: Strength pours into your hands, slow and deep as roots. You have Titan\'s Grip: you can move the heavy idols.',
        'bryony.happy: I\'ll be by the hearth tonight with something warm. Don\'t argue. You\'re having seconds.',
    ],

    // ================================================================== memories (one returns with each guardian)
    'mem:cinder': [
        '@cg mem-arrival',
        '@music memory',
        'n: Something comes loose in your head, like a stuck drawer finally sliding out.',
        'n: You are small. It is raining. A tall old man in a patched blue robe is holding an umbrella over you, outside an orphanage that is on fire.',
        'orrin*: You did that? No, no, I\'m not angry. I\'m impressed. Do you know what you are, little one? You hear the names of things. The true ones.',
        'orrin: How would you like to come and live in a tower?',
        'n: The memory goes out like a candle. But you keep the warmth of it.',
        '@cg',
    ],
    'mem:vesper': [
        '@cg mem-moths',
        '@music memory',
        'n: Another memory, like a page turning in the dark.',
        'n: The bells are ringing all at once, wrong, too fast. The windows are covered in moths, so many that the moonlight comes through brown.',
        'n: A woman\'s voice at the Great Door, sweet as honey on a knife: "Orrin, darling. You have something of mine. A book. The Lexicon of True Names."',
        'orrin*: There is no such book, Ysolde. There never was.',
        'n: And then she laughs, and every bell in the tower falls silent at once.',
        '@cg',
    ],
    'mem:lenore': [
        '@cg mem-lexicon',
        '@music memory',
        'n: This memory is quieter. A study, lamplight, rain on the window.',
        'n: Orrin is writing on your palm with a quill that has no ink. Each word glows, then sinks into your skin like warm water.',
        'orrin*: Every true name I ever learned. Every one. If they burn the library, they will still be safe. You are the safest place I know.',
        'n: You were the Lexicon. You are the Lexicon. That is what she wanted.',
        '@cg',
    ],
    'mem:nerys': [
        '@cg mem-observatory',
        '@music memory',
        'n: The memory is all running feet and cold stairs.',
        'n: Orrin is carrying you up to the Observatory, two steps at a time, an old man with your whole weight in his arms. Below, the guardians are fighting. You hear Cinder roar. You hear the bells stop.',
        'orrin*: I\'m sorry. I am going to take your memories and hide them where she cannot read them. You will forget me for a while. Only for a while. I promise.',
        'n: The last thing you see before the dark is his hand on your forehead, and that he is crying.',
        '@cg',
    ],
    'mem:bryony': [
        '@cg mem-door',
        '@music memory',
        'n: The last memory. You were not there for it. Somehow, you remember it anyway, the way you remember something you were told so often it became yours.',
        'n: Orrin stands at the Great Door, alone, in his patched robe. Ysolde waits on the other side with a thousand moths behind her.',
        'orrin*: Take me instead. I wrote the Lexicon. I can write it again, for you, in your court. Leave the child.',
        'n: She smiles. She takes his hand. The door seals behind them, and the moths go with them into the Greywood, toward the hollow moon.',
        'n: He did not go to her because he lost. He went so that you would not have to.',
        '@cg',
    ],

    letter: [
        '@cg letter',
        '@music memory',
        'n: The letter is three pages long. The handwriting gets worse toward the end, as if he was writing fast.',
        'orrin*: My dear apprentice. If you are reading this, you have found your way back to my desk, which means you have most of yourself back. I am so proud of you I could burst.',
        'orrin: You will want to come after me. I am asking you not to. Ysolde\'s court lies beyond the Greywood, under the hollow moon, and nobody who walks in walks out.',
        'orrin: But I raised you, so I know you will come anyway. So: take the guardians. All five. They love you more than they will admit, and they bite.',
        'orrin*: And eat something, for goodness\' sake. Love, always. Your old teacher.',
        'n: You fold the letter very carefully and put it in the spellbook, at the front, where it belongs.',
        '@cg',
    ],

    // ================================================================== the ending
    ending: [
        '@music ending',
        '@cg door',
        'n: The Great Door of Hollowmere opens for the first time in a year, and dawn comes in.',
        'n: Real light. Grass, wet with dew. A road going down through the hills into the grey line of the Greywood, and somewhere past it, a pale hollow moon still hanging in the morning sky.',
        '@cg',
        '@bg dawn',
        '@show cinder.happy l',
        '@show bryony.happy r',
        'cinder.happy*: About time. Four hundred years in the pits, a year in a furnace, and you\'re the one who gets us out. Don\'t let it go to your head.',
        'bryony.happy: I packed sandwiches. Nobody is rescuing anybody on an empty stomach.',
        '@hide all',
        '@show vesper.neutral l',
        '@show nerys.neutral r',
        'vesper.neutral: I brought three books. For the road. And a map of the Greywood, which I drew from memory, which is excellent.',
        'nerys.neutral: Your map is wrong in four places. I have corrected it.',
        '@hide all',
        '@show lenore.happy c',
        'lenore.happy: A rescue mission! Into the dark wood! To defy a duchess! Darling, this is the most dramatic thing that has ever happened to me, and I am DEAD.',
        '@hide all',
        '@if romances>=2 goto many',
        '@if romance:cinder goto rcinder',
        '@if romance:vesper goto rvesper',
        '@if romance:lenore goto rlenore',
        '@if romance:nerys goto rnerys',
        '@if romance:bryony goto rbryony',
        'n: The five of them fall in around you on the road, bickering, laughing, arguing about the map. You are not alone. You have not been alone at any point, you realise. Not really.',
        '@goto after',
        '@label many',
        'n: Somewhere around the first milestone, it becomes clear that more than one of them is walking very close to you, and that each of them has noticed the others doing it.',
        'cinder.smug: Oh, so it\'s like THAT, is it?',
        'lenore.happy: Darling, it\'s a rescue mission. Love triangles are traditional. Pentagons are merely ambitious.',
        'bryony.happy: There\'s enough of you to go round, sweet pea. Now hold hands and nobody fight.',
        '@goto after',
        '@label rcinder',
        '@show cinder.blush c',
        'cinder.blush*: Hey. Walk next to me, all right? In case there\'s a fight. Not because I want to hold your hand. I\'m holding your hand in case there\'s a fight.',
        '@goto after',
        '@label rvesper',
        '@show vesper.blush c',
        'vesper.blush*: I would like it if, when this is over, you read to me. Every night. For a very long time. That was a proposal of a sort. I will not be repeating it.',
        '@goto after',
        '@label rlenore',
        '@show lenore.blush c',
        'lenore.blush*: I wrote you a song, darling. A love song. Do you know, it\'s the first one I\'ve ever written where nobody dies at the end? I had to rewrite the whole last verse.',
        '@goto after',
        '@label rnerys',
        '@show nerys.blush c',
        'nerys.blush*: I calculated the odds of us surviving this. They are poor. I have decided that I do not care, as long as you are next to me when we find out.',
        '@goto after',
        '@label rbryony',
        '@show bryony.blush c',
        'bryony.blush*: When we bring him home, I\'m planting you a garden. Right outside your window. So every morning the first thing you see is something I grew for you.',
        '@label after',
        '@hide all',
        '@if all50 goto truename',
        'n: You take the first step down the road. The spellbook is warm under your arm, full of every contraption you mastered on the way down.',
        'n: The Moth Duchess has your teacher. She does not yet know that you are coming. She does not yet know what you are.',
        '@goto fin',
        '@label truename',
        '@cg lexicon',
        'n: As you step over the threshold, the spellbook falls open in your hands. Every page is full: fifty contraptions, fifty solutions. And on the last page, a name you did not write.',
        'n: It is hers. The Moth Duchess\'s true name, the one she has hidden for a thousand years, the one Orrin hid inside you without telling you he had found it.',
        'n: You close the book. You smile. Now it is a fair fight.',
        '@cg',
        '@label fin',
        'n: THE TRAPPED APPRENTICE. The end, and the beginning.',
    ],
};

// Night scenes and chats live in two files to keep each small.
Object.assign(SCENES, NIGHTS_A.scenes, NIGHTS_B.scenes);
export const CHATS = { ...NIGHTS_A.chats, ...NIGHTS_B.chats };

/** A guardian's reaction to a gift. */
export function GIFTS(g, item, d) {
    const name = TREASURES[item].name;
    const loved = CAST[g].loves.includes(item);
    const line = (loved ? LOVED : LIKED)[g];
    return [`@show ${g}.${loved ? 'blush' : 'happy'} c`, `n: You give ${CAST[g].name} the ${name}.`, `${g}.${loved ? 'blush' : 'happy'}: ${line}`, `@fx aff.${g}+${d}`];
}
const LOVED = {
    cinder: 'Oh, you absolute GEM. You know me. You actually know me. I\'m going to eat these in front of everyone and cry and blame the peppers.',
    vesper: 'For me? You remembered. I... yes. I will keep this. Always. That is not an exaggeration; I have a very long time.',
    lenore: 'Darling. DARLING. Nobody has given me a present in three hundred years. I am going to weep, and you are going to let me.',
    nerys: '...This is perfect. Do you know how rare it is for something to be perfect? I am going to put it somewhere I can see it.',
    bryony: 'Oh, sweet pea. Oh, come here. You know exactly what I like, don\'t you? You always did.',
};
const LIKED = {
    cinder: 'Huh. For me? It\'s... not bad. Thanks. Seriously. Don\'t make it weird.',
    vesper: 'How thoughtful. I shall put it on the shelf between two books about thoughtfulness.',
    lenore: 'A present! It\'s not my style at all and I adore it. It\'s the gesture, darling.',
    nerys: 'Interesting. I will catalogue it. That is a compliment.',
    bryony: 'Well, aren\'t you sweet. It\'ll go on the windowsill with the others.',
};

/** Nights before anyone is free to talk to: you dream. */
export const DREAMS = [
    ['@music night', '@bg hearth', 'n: You find a hearth on the top floor, still warm, and a blanket someone has folded over the chair.', 'n: You dream of a long white beard and a voice saying "eat something". You wake with your face wet and do not know why.'],
    ['@music night', '@bg hearth', 'n: You sleep by the hearth. In the dream, a tower full of people is laughing at dinner, and there is a chair at the table with your name carved into it.', 'n: When you wake, the tower is silent again. But it feels, very faintly, as if it is listening for you.'],
    ['@music night', '@bg hearth', 'n: You dream of moths at a window, thousands of them, beating their soft wings against the glass. You wake with a start.', 'n: Somewhere far below, something chained in cold iron turns over in its sleep and growls.'],
];
