// The people of Thimbledown who come into Moss & Marigold. Pure data: the sim, the bot, the UI and the art prompts
// (dev/art/prompts.mjs) all read it. `look` is what the portrait painter was told; `likes` are the items a customer
// asks for (and accepts as a substitute); `sells` is what they bring to sell; `voice` is the pitch of their
// typing blips (js/audio.js).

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
};

export const CUSTOMERS = Object.keys(CAST).filter((id) => CAST[id].customer);
