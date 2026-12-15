// The people of Thimbledown who come into Moss & Marigold. Pure data: the sim, the bot, the UI and the art prompts
// (dev/art/prompts.mjs) all read it. `look` is what the portrait painter was told; `likes` are the items a customer
// asks for (and accepts as a substitute); `sells` is what they bring to sell; `voice` is the pitch of their
// typing blips (js/audio.js); `from` is the day a newcomer first comes in (1.2.0).

export const CAST = {
    biscuit: {
        name: 'Biscuit', kin: 'cat familiar', color: '#e0a352', voice: 1.25, customer: false,
        look: 'Biscuit, a plump ginger tabby cat familiar with a tiny knitted moss-green scarf and small round spectacles on his nose, a sprig of orange marigold tucked behind one ear, sitting upright like a person on a little wooden stool, a wise, faintly smug look',
        likes: [], sells: [],
    },
    bramble: {
        name: 'Bramble', kin: 'fox-kin courier', color: '#d9773a', voice: 1.35, customer: true,
        look: 'Bramble Quickfoot, a fox-kin courier girl in her late teens with russet fox ears and a big bushy fox tail with a white tip, freckles, short messy copper hair under a green postal cap, a leather satchel stuffed with letters across her chest, rolled-up shirt sleeves and fingerless gloves, an energetic grin',
        likes: ['daisy', 'sunflower', 'tulip', 'bouquet'], sells: [],
    },
    cinnabar: {
        name: 'Cinnabar', kin: 'dragonkin smith', color: '#c2453a', voice: 0.62, customer: true,
        look: 'Cinnabar, an elderly dragonkin blacksmith grandmother, tall and broad-shouldered, warm terracotta-red scales on her cheeks and forearms, two curved ivory horns, silver hair in a thick braid, a soot-smudged leather apron over a mustard-yellow knitted cardigan, small spectacles on a chain, a short scaled dragon tail',
        likes: ['rose', 'firelily', 'sunflower'], sells: ['ember'],
    },
    thessaly: {
        name: 'Thessaly', kin: 'elf archivist', color: '#7c8fd0', voice: 1.12, customer: true,
        look: 'Thessaly Vane, a slender elf archivist woman with long pointed ears, long straight silver-lilac hair, round gold-rimmed glasses, a high-collared dusky-blue scholar\'s robe with ink-stained cuffs, hugging a stack of old books, a quiet, reserved, thoughtful expression',
        likes: ['lavender', 'moonbell', 'rose'], sells: ['moonwater'],
    },
    pip: {
        name: 'Pip', kin: 'fairy', color: '#e889b6', voice: 1.75, customer: true,
        look: 'Pip, a tiny mischievous fairy girl with shimmering translucent dragonfly wings, a dress made from a pink tulip blossom, bare feet, a wild mint-green bob of hair with a dewdrop hairclip, a bright cheeky grin, hovering in the air with a few soft sparkles around her; she fills the frame',
        likes: ['tulip', 'starbloom', 'daisy'], sells: ['dust'],
    },
    hollis: {
        name: 'Hollis', kin: 'bear-kin guard', color: '#8a6a45', voice: 0.72, customer: true,
        look: 'Hollis, a big gentle bear-kin town guard, a young man with round brown bear ears, broad shoulders, a neat short brown beard, a slightly dented steel breastplate over a moss-green tunic, his helmet tucked under one arm, a shy bashful smile and rosy cheeks',
        likes: ['rose', 'tulip', 'bouquet'], sells: [],
    },
    puffcap: {
        name: 'Old Puffcap', kin: 'mushroom-folk', color: '#b84a3e', voice: 0.82, customer: true,
        look: 'Old Puffcap, a short elderly mushroom-folk gardener whose head is a wide red toadstool cap with white spots, a long white beard with bits of moss in it, sleepy half-closed kindly eyes, patched brown dungarees, holding a wooden trowel, tiny mushrooms sprouting on his shoulders',
        likes: ['seed:daisy', 'seed:tulip', 'seed:lavender', 'lavender'], sells: ['compost'],
    },
    juniper: {
        name: 'Juniper', kin: 'rabbit-kin', color: '#e8c45a', voice: 1.55, customer: true,
        look: 'Juniper, a little rabbit-kin girl about eight years old with long floppy cream-coloured bunny ears, big round shining eyes, a bright yellow raincoat and red rubber boots, carefully holding a few copper coins in her cupped hands',
        likes: ['daisy', 'tulip', 'lavender'], sells: [],
    },
    oakhart: {
        name: 'Mayor Oakhart', kin: 'treant', color: '#6f8a4a', voice: 0.55, customer: true,
        look: 'Mayor Oakhart, a kindly elderly treant mayor whose face is carved in warm living oak bark, a long beard of moss and trailing ivy, small white blossoms in the branches of his crown, wearing a burgundy waistcoat with a gold mayoral chain and a brass pocket watch',
        likes: ['sunflower', 'bouquet', 'moonbell', 'firelily'], sells: [],
    },
    // ---- 1.2.0: four more villagers
    corvin: {
        name: 'Corvin', kin: 'crow-kin seed trader', color: '#5b4a7a', voice: 0.92, customer: true, from: 3,
        look: 'Corvin Blackquill, a lanky crow-kin travelling seed merchant in his thirties with glossy blue-black feathers instead of hair, swept back, a few longer feathers at his temples, sharp friendly amber eyes, a small brass monocle, a long patched plum-coloured travelling coat with dozens of little pockets stuffed with paper seed packets, a wide-brimmed hat with one feather, a wicker satchel, a sly charming smile',
        likes: ['peony', 'poppy', 'rose', 'mossmarigold'], sells: ['seeds'],
    },
    sorrel: {
        name: 'Sorrel', kin: 'otter-kin ferrywoman', color: '#3f8a8c', voice: 1.18, customer: true, from: 6,
        look: 'Sorrel, a sturdy cheerful otter-kin ferrywoman in her twenties with sleek brown otter fur on her cheeks and forearms, small round otter ears, whiskers, short tousled chestnut hair, a butter-yellow oilskin coat open over a blue and cream striped sailor shirt, rolled-up trousers, a long wooden ferry pole resting on her shoulder, a wide whiskery grin',
        likes: ['waterlily', 'sweetpea', 'daisy', 'seathrift'], sells: [],
    },
    lumi: {
        name: 'Lumi', kin: 'moth-kin lamplighter', color: '#9a86b8', voice: 1.3, customer: true, from: 8,
        look: 'Lumi, a shy young moth-kin lamplighter woman with large soft feathery cream antennae, a fluffy cream fur collar at her neck, big dark gentle eyes, pale lavender hair in a low bun, soft dusty-brown and cream moth wings folded around her shoulders like a cloak, a thick knitted plum scarf, holding a long brass lamplighter\'s pole with a tiny glowing flame at its tip, a timid hopeful smile',
        likes: ['jasmine', 'moonbell', 'lavender'], sells: [],
    },
    pebble: {
        name: 'Pebble', kin: 'moss golem', color: '#7d8b6a', voice: 0.68, customer: true, from: 4,
        look: 'Pebble, a small round friendly stone golem about the size of a child, made of smooth grey river stones fitted together, with patches of soft green moss and three tiny clover sprouts growing on top of its head, two glowing round amber eyes and a little carved smile, stubby stone arms carefully holding a small dented tin watering can',
        likes: ['snapdragon', 'sweetpea', 'daisy', 'seed:daisy'], sells: [],
    },
};

export const CUSTOMERS = Object.keys(CAST).filter((id) => CAST[id].customer);
