// Lowlight Courier — the story, the radio and the words. Data only.
//
// Every line with an id has a recorded voice: audio/voice/<id>.mp3 (Ivy) or audio/voice/<id>.mp3 for CANTOR.
// Voiced lines never say a place name (the country is procedural); the job card on screen names the place.
// `who` is 'ivy' or 'cantor'. Text in [brackets] is a delivery tag for the voice model and is stripped on screen.

export const IVY = { name: 'Ivy', call: 'Lighthouse' };

/** The six chapters. `job` is the main delivery: from and to are chosen by world.js from `pick` rules. */
export const CHAPTERS = [
    {
        id: 1, title: 'First Light',
        cargo: 'medicine', label: 'Antibiotics',
        pick: { from: 'start', to: 'near' },
        reward: 90,
        brief: ['c1_a', 'c1_b', 'c1_c'],
        done: ['c1_done'],
    },
    {
        id: 2, title: 'Bread and Salt',
        cargo: 'food', label: 'Grain and salt fish',
        pick: { from: 'start', to: 'coast' },
        reward: 130,
        brief: ['c2_a', 'c2_b'],
        done: ['c2_done'],
    },
    {
        id: 3, title: 'The Seed Vault',
        cargo: 'seeds', label: 'Seed vault cases',
        pick: { from: 'haven', to: 'far' },
        reward: 170,
        brief: ['c3_a', 'c3_b'],
        done: ['c3_done'],
    },
    {
        id: 4, title: 'Long Wave',
        cargo: 'parts', label: 'Radio relay parts',
        pick: { from: 'start', to: 'farHaven' },
        reward: 200,
        brief: ['c4_a', 'c4_b'],
        done: ['c4_done'],
    },
    {
        id: 5, title: 'The Cure',
        cargo: 'cure', label: 'The cure',
        pick: { from: 'lab', to: 'ward' },
        reward: 300,
        brief: ['c5_a', 'c5_b'],
        pickup: ['c5_pick'],
        done: ['c5_done'],
    },
    {
        id: 6, title: 'Into the Choir',
        cargo: null, label: 'Bring Ivy home',
        pick: { from: 'any', to: 'choir' },
        reward: 0,
        brief: ['c6_cantor_a', 'c6_ivy_a', 'c6_cantor_b', 'c6_ivy_b'],
        done: [],
    },
];

/** Every voiced line. */
export const LINES = {
    // ---- chapter 1
    c1_a: { who: 'ivy', text: "[warm] Lighthouse to courier, do you read me? ... Good. You're the one they call Spark. I'm Ivy. I'll be your voice out there." },
    c1_b: { who: 'ivy', text: "First run's an easy one. Antibiotics, one town over. Watch your fuel gauge. It lies less than people do." },
    c1_c: { who: 'ivy', text: "[softly] And Spark? Every crate you carry is somebody's tomorrow. No pressure." },
    c1_done: { who: 'ivy', text: "[happy] They're cheering down there, I can hear it through your mic. First delivery, Spark. You did that." },
    // ---- chapter 2
    c2_a: { who: 'ivy', text: "Next one's grain and salt fish, out to the coast. The sea towns haven't eaten properly since the thaw." },
    c2_b: { who: 'ivy', text: "[cautiously] The coast road gets foggy. Things walk in fog. Keep the lamps on and your hands on the wheel." },
    c2_done: { who: 'ivy', text: "[laughs softly] A fisherman just radioed to say the bread is the best thing he's tasted in four years. I told him you baked it." },
    // ---- chapter 3
    c3_a: { who: 'ivy', text: "This is a big one. Seed vault cases. Wheat, beans, apples. A whole orchard folded into a box." },
    c3_b: { who: 'ivy', text: "It's a long way, through the dark country. Plan your fuel at the havens. Out there nobody sells it cheap." },
    c3_done: { who: 'ivy', text: "[trembling voice] Seeds in the ground. Spark, next spring there'll be green out there. Real green." },
    // ---- chapter 4
    c4_a: { who: 'ivy', text: "Okay, this one's a little selfish. Relay parts for the farthest haven. If they build the mast, I can hear you everywhere." },
    c4_b: { who: 'ivy', text: "[softly] I don't like it when you drive out of range. The static gets... lonely." },
    c4_done: { who: 'ivy', text: "[excited] Testing, testing... oh, you're so clear! It's like you're in the next room. Hi, Spark." },
    // ---- chapter 5
    c5_a: { who: 'ivy', text: "[serious] Spark. The desert lab finished it. A cure for the grey fever. It works. It actually works." },
    c5_b: { who: 'ivy', text: "Pick it up at the lab and take it to the plague ward. Drive gentle. If those vials break, there isn't a second batch." },
    c5_pick: { who: 'ivy', text: "[whispers] You have it. The whole world's riding in your passenger seat. Bring it home." },
    c5_done: { who: 'ivy', text: "[crying] They're giving the first doses now. A little girl just sat up and asked for soup. Spark... thank you." },
    // ---- chapter 6
    c6_ivy_a: { who: 'ivy', text: "[panicked] Spark? Something's in the tower. The lights are... they're singing. Spark, they're coming up the stairs—" },
    c6_ivy_b: { who: 'ivy', text: "[whispers] [nervous] I'm in the Choir. The machine city. I'm okay. I think. Don't come, Spark... Please come." },
    c6_final_a: { who: 'ivy', text: "[softly] I can see the road from here. Straight through the towers. Don't stop for anything." },
    c6_final_b: { who: 'ivy', text: "[urgent] The heart is the big light at the end. Shoot it. Shoot it until it stops singing." },
    c6_final_c: { who: 'ivy', text: "[softly] Whatever happens... I'm glad it was you on the other end of the radio." },
    end_a: { who: 'ivy', text: "[breathless] It stopped. The singing stopped. Spark, is that you? Is that really your car?" },
    end_b: { who: 'ivy', text: "[laughs] [crying] You came. Of course you came. Let's go home. You drive, I'll pick the music." },
    end_close: { who: 'ivy', text: "[softly] Hey, Spark? When we get back... stay a while. Not as my courier. Just stay." },
    // ---- CANTOR, the machine
    c6_cantor_a: { who: 'cantor', text: "Courier. You have been undoing my work. The fever was a kindness. Quiet is a kindness." },
    c6_cantor_b: { who: 'cantor', text: "I have taken the voice that guides you. Without her you are only a light, going out." },
    c6_cantor_c: { who: 'cantor', text: "Turn back, little light. The Choir does not end." },

    // ---- on the road: barks
    leg_ruins: { who: 'ivy', text: "Old city ahead. Lots of places to hide in there, so keep moving." },
    leg_coast: { who: 'ivy', text: "Coast road. Listen to that sea. It never stopped, not even for the end of the world." },
    leg_forest: { who: 'ivy', text: "[cautiously] The forest. Don't look at the shadows between the trees. They look back." },
    leg_desert: { who: 'ivy', text: "Desert stretch. Long and empty. Your fuel goes faster in the heat, so be mean with it." },
    leg_wastes: { who: 'ivy', text: "Dead fields out there. Farms nobody farms. One day, maybe." },
    leg_choir: { who: 'cantor', text: "You are inside me now, courier." },
    night: { who: 'ivy', text: "Night's coming down. Lamps on. That's when the pale ones come out." },
    low_fuel: { who: 'ivy', text: "[worried] Spark, your fuel's getting low. Ease off the gas, grab any cans you see." },
    low_fuel2: { who: 'ivy', text: "[urgent] You're running on fumes! Coast where you can!" },
    low_ammo: { who: 'ivy', text: "Gun's running dry. Switch it to guard so it only shoots what's actually coming for you." },
    no_ammo: { who: 'ivy', text: "[worried] No rounds left. You'll have to drive around them. Or through them." },
    low_hull: { who: 'ivy', text: "[worried] That car's taking a beating. Steer clear of anything big." },
    horde: { who: 'ivy', text: "[shouting] There's a whole crowd on the road ahead!" },
    wraith: { who: 'ivy', text: "[whispers] Something pale, near you. Don't let it touch the car. It drinks the fuel right out of the tank." },
    brute: { who: 'ivy', text: "Big one ahead. Don't ram that. Shoot it, or go around." },
    drone: { who: 'ivy', text: "[shouting] Drones! Those are CANTOR's. Shoot them down before they dive!" },
    pickup: { who: 'ivy', text: "Nice grab. Every drop counts." },
    tip_bend: { who: 'ivy', text: "[urgent] Sharp bend coming up! Brake before it, not in it. Those tyres are older than I am." },
    tip_rough: { who: 'ivy', text: "Road's all broken up through here. Potholes. Thread between them, or slow down. They rattle the crates." },
    tip_gate: { who: 'ivy', text: "Gate across the road. Roll up to it slow and push it open. Ram it at speed and you'll feel it." },
    tip_bridge: { who: 'ivy', text: "[cautiously] Bridge ahead. It's narrow, so no swerving out there. And don't look down." },
    stranded_fuel: { who: 'ivy', text: "[sighs] Out of fuel. Hang tight, I'm calling the scav crew to tow you back. It'll cost us." },
    stranded_hull: { who: 'ivy', text: "[gasps] Spark? Spark! Oh thank god. Stay in the car, the tow crew is on the way." },
    arrive_haven: { who: 'ivy', text: "Haven gates are open. Fuel up, patch up, breathe a little." },
    arrive_haven2: { who: 'ivy', text: "[warm] Made it. I always hold my breath until you see the gate." },
    arrive_town: { who: 'ivy', text: "You're in town. People are coming out to see the car." },
    deliver: { who: 'ivy', text: "Delivered. That's another light on out there." },
    deliver2: { who: 'ivy', text: "[happy] Crates off, smiles on. Good work, Spark." },
    deliver3: { who: 'ivy', text: "They said to tell you thank you. So... thank you, from them. And from me." },
    upgrade: { who: 'ivy', text: "Ooh, new parts. She's going to purr." },

    // ---- late-night radio talks (unlocked at havens as the bond grows)
    t1_q: { who: 'ivy', text: "[soft] Can I tell you something dumb? I keep a tomato plant on the windowsill up here. I named it Gerald. Gerald is not doing well." },
    t1_warm: { who: 'ivy', text: "[laughs] You'd bring him plant food? From where? Okay. Gerald says thank you." },
    t1_cool: { who: 'ivy', text: "[nervous] Yeah. Yeah, you're right, it's just a plant. Sorry, it's late." },
    t2_q: { who: 'ivy', text: "Before all this I did the overnight show on a little station. Nobody listened. Now everybody listens and I miss the quiet." },
    t2_warm: { who: 'ivy', text: "[touched] You'd have listened? At three in the morning? ...I think you would have." },
    t2_cool: { who: 'ivy', text: "[softly] Right. Work. Of course. Back to the maps." },
    t3_q: { who: 'ivy', text: "[tired] Do you ever wonder what we're doing it for? The world ended. We're just... carrying boxes around the funeral." },
    t3_warm: { who: 'ivy', text: "[softly] Because somebody has to keep a light on. Yeah. I know. I just needed to hear someone else say it." },
    t3_cool: { who: 'ivy', text: "[sighs] For the scrap. Sure. I guess that's a reason too." },
    t4_q: { who: 'ivy', text: "I counted the lights tonight. From the tower you can see every haven's fire. There are more than last month. That's you." },
    t4_warm: { who: 'ivy', text: "[giggles] Us. Okay. I like the sound of us." },
    t4_cool: { who: 'ivy', text: "Mm. Well. They're there, whoever did it." },
    t5_q: { who: 'ivy', text: "[nervous] Spark... when this is over, if it's ever over... would you come up to the tower? I'd like to see your face. Just once." },
    t5_warm: { who: 'ivy', text: "[excited] It's a date. Well, not a date. Well... maybe a date. Drive safe, okay?" },
    t5_cool: { who: 'ivy', text: "[softly] Okay. Forget I asked. Drive safe." },
};

/** Late-night radio talks: one per bond tier, offered at a haven. */
export const TALKS = [
    { id: 't1', bond: 1, warm: 'Bring Gerald some plant food.', cool: "It's just a plant, Ivy." },
    { id: 't2', bond: 3, warm: "I'd have listened. Every night.", cool: "Let's stick to work." },
    { id: 't3', bond: 5, warm: 'So somebody keeps a light on.', cool: 'For the scrap, mostly.' },
    { id: 't4', bond: 7, warm: 'Us. We did that.', cool: 'Somebody did.' },
    { id: 't5', bond: 9, warm: "I'll come up. I promise.", cool: "Let's not get ahead of ourselves." },
];

/** Bond: how close Ivy feels. Gained by deliveries and warm answers. */
export const BOND = { deliver: 1, main: 1, warm: 1, cool: 0, warmClose: 3 };

/** Barks are rate-limited so the radio doesn't chatter. */
export const BARK_GAP = 22;               // seconds of game time between barks
export const BARKS = {
    low_fuel: ['low_fuel'], low_fuel2: ['low_fuel2'], low_ammo: ['low_ammo'], no_ammo: ['no_ammo'],
    low_hull: ['low_hull'], horde: ['horde'], wraith: ['wraith'], brute: ['brute'], drone: ['drone'],
    pickup: ['pickup'], night: ['night'],
    arrive_haven: ['arrive_haven', 'arrive_haven2'], arrive_town: ['arrive_town'],
    deliver: ['deliver', 'deliver2', 'deliver3'], upgrade: ['upgrade'],
};

// ------------------------------------------------------------------ cargo and side jobs
export const CARGO = {
    food: { name: 'Food crates', fragile: false, icon: '🥫' },
    water: { name: 'Water filters', fragile: false, icon: '💧' },
    medicine: { name: 'Medicine', fragile: true, icon: '💊' },
    seeds: { name: 'Seeds', fragile: false, icon: '🌱' },
    parts: { name: 'Machine parts', fragile: false, icon: '⚙️' },
    letters: { name: 'Letters', fragile: false, icon: '✉️' },
    insulin: { name: 'Insulin', fragile: true, icon: '🧪' },
    cure: { name: 'The cure', fragile: true, icon: '✨' },
};
export const SIDE_CARGO = ['food', 'water', 'medicine', 'seeds', 'parts', 'letters', 'insulin'];

// ------------------------------------------------------------------ names
export const NAMES = {
    ruins: ['Ashgate', 'Old Meridian', 'Saint Ober', 'Cinder Row', 'Gallowmere', 'Port Vesper', 'Hollow Bay City', 'Kestrel Heights', 'New Carthage', 'Brasston'],
    coast: ['Saltmarsh', 'Greywater', 'Lantern Point', 'Kelpmouth', 'Gull Rock', 'Driftmoor', 'Weeping Pier', 'Tidewell'],
    forest: ['Blackpine', 'Hushwood', 'Thornhollow', 'Wychford', 'Mossgrave', 'Owlstead', 'Nettlebrook', 'Fernhallow'],
    desert: ['Dry Fork', 'Sunken Mesa', 'Copperwell', 'Bonewater', 'Red Sill', 'Glasshills', 'Dustmouth', 'Last Spring'],
    wastes: ['Greyfield', 'Stillacre', 'Crowmarket', 'Barrowby', 'Wheatless', 'Fallow Cross', 'Millbank', 'Elm Tithe'],
};
export const HAVEN_NAMES = ['Ember Haven', 'Kindle Rest', 'Tinderbox', 'Hearthstone', 'Candle Yard', 'Wick End'];
export const CHOIR_NAME = 'The Choir';
export const LAB_TAG = 'lab';
export const WARD_TAG = 'ward';

/** Spoken text without delivery tags, for the subtitle. */
export function plain(text) {
    return text.replace(/\[[^\]]*\]\s*/g, '').replace(/\s+/g, ' ').trim();
}
