// The cast. The five guardians of Hollowmere Spire, your teacher and the one who took him. `look` is what the
// painter is told (dev/art/prompts.mjs builds every portrait prompt from it), so the pictures match the people.

export const GUARDIANS = ['cinder', 'vesper', 'lenore', 'nerys', 'bryony'];

export const CAST = {
    cinder: {
        name: 'Cinder', title: 'Forgekeeper of the Athanor', kind: 'hellhound demon', color: '#ff7a3d', floor: 9,
        power: 'ember', powerName: 'Ember Ward', powerText: 'Fire will not burn you. Walk through flame.',
        bound: 'sealed inside the cold iron of her own furnace',
        loves: ['pepper', 'drumsticks'],
        interests: ['spicy food', 'drums and loud music', 'sparring', 'forging'],
        dislikes: ['rain', 'being pitied'],
        story: 'Born in the fighting pits under the Ninth Circle, Cinder never lost a bout in four hundred years. Then a bored old wizard challenged her to a chili cook-off, and she bet her freedom on it. Orrin made the hotter pot. She has kept his forge ever since, and found she would rather make things than break them. She will never admit she is glad she lost.',
        look: 'an adult hellhound demon woman with wild crimson hair whose tips glow ember orange like smouldering coals, fluffy black wolf ears, two short black horns, golden eyes with slit pupils, a sharp-toothed cocky grin, a smudge of soot on one cheek, a black leather blacksmith apron over a red sleeveless tunic, bandaged forearms, a broken iron collar with a snapped chain link worn like a necklace, a fluffy black tail tipped with a small flame',
        accent: 'ember orange',
    },
    vesper: {
        name: 'Vesper', title: 'Keeper of the Belfry', kind: 'nocturne bat demon', color: '#b18cff', floor: 7,
        power: 'wings', powerName: 'Night Wings', powerText: 'Glide on borrowed wings. Cross a chasm as if it were floor.',
        bound: 'shut inside a cage of silent bells',
        loves: ['comet', 'sonnets'],
        interests: ['books', 'astronomy', 'poetry', 'strong black tea'],
        dislikes: ['loud noises', 'mornings'],
        story: 'A daughter of the Nocturne Court, raised to be a temptress, who only ever wanted to read. She ran away with a cursed bookmark that ate the last page of every book she opened, and spent a century never finding out how anything ended. Orrin broke the bookmark and gave her the run of his library, in exchange for ringing the bells at dusk. She has read every book in the tower twice. She would like to read you next.',
        look: 'an adult bat demon woman with pale lavender skin, long straight black hair with a violet sheen, large leathery bat wings folded behind her, two tiny fangs, round silver spectacles, sleepy half-lidded violet eyes, a high-collared black and plum scholar\'s gown embroidered with silver constellations, hugging an old leather book to her chest',
        accent: 'violet and silver',
    },
    lenore: {
        name: 'Lenore', title: 'Diva of the Gallery', kind: 'banshee', color: '#5fe0d0', floor: 6,
        power: 'veil', powerName: 'Veil Sight', powerText: 'See through the dead\'s curtains. Walk through spirit veils.',
        bound: 'painted into her own portrait',
        loves: ['musicbox', 'moonflower'],
        interests: ['singing', 'dried flowers', 'embroidery', 'gossip', 'a little drama'],
        dislikes: ['silence', 'being ignored'],
        story: 'A banshee, whose wail used to foretell deaths. For three hundred years nobody wanted to hear her sing unless someone was about to die. Orrin heard her in a churchyard, applauded, and offered her his gallery: a stage, a hundred painted faces to sing to, and nobody dying for it. She has been the tower\'s gossip, its prima donna and its night-watch ever since.',
        look: 'an adult banshee ghost woman with faintly translucent pale blue skin, long floating white hair drifting as if underwater, glowing teal eyes with dark smudged eyeliner like old tear tracks, a black lace mourning veil pinned with a dried rose, a tattered high-necked Victorian black lace gown that frays into mist at the hem, a theatrical smile, small wisps of teal ghost-light around her',
        accent: 'ghostly teal',
    },
    nerys: {
        name: 'Nerys', title: 'Warden of the Cistern', kind: 'frost tide demon', color: '#7fd6ff', floor: 4,
        power: 'tide', powerName: 'Tidecall', powerText: 'Water freezes under your feet. Walk across it.',
        bound: 'frozen beneath the still pool of the cistern',
        loves: ['moonshell', 'icefox'],
        interests: ['ice sculpture', 'collecting shells and curios', 'swimming', 'puzzles'],
        dislikes: ['heat', 'small talk'],
        story: 'Nerys guarded a temple under the sea until the people who prayed there forgot it. She froze herself in its last room to wait for them, and waited a hundred and twelve years. Orrin, diving for a book, thawed her by accident and apologised for an hour. She came up with him to keep the tower\'s water. She is the cleverest person in the tower and she knows it, and she has never told anyone she is lonely.',
        look: 'an adult frost sea demon woman with pale blue-grey skin and a few faint pearly scales on her cheekbones, a short silver-white bob, two curling horns of pale blue ice like branching coral, small fin-shaped ears, calm aqua eyes, a sleek dark navy greatcoat with frost patterns spreading up from the hem, holding a small carving knife and a tiny ice sculpture of a fox',
        accent: 'icy cyan',
    },
    bryony: {
        name: 'Bryony', title: 'Gardener of the Conservatory', kind: 'oni', color: '#8fcf6a', floor: 2,
        power: 'grip', powerName: 'Titan\'s Grip', powerText: 'Your hands carry an oni\'s strength. Move the heavy idols.',
        bound: 'turned to stone at the heart of the great oak',
        loves: ['seeds', 'yarn'],
        interests: ['gardening', 'knitting', 'baking', 'lifting heavy things'],
        dislikes: ['cruelty', 'wasted food'],
        story: 'Bryony was a war-oni in a warlord\'s army for two centuries. After the last battle she laid down her iron club in the field and planted it, and when nothing grew she planted something else, and something else, until the field was a garden. Orrin found her there, still guarding it from everyone. She keeps the conservatory, bakes for the whole tower, and is the only one of the five who has ever made Cinder apologise.',
        look: 'a tall strong adult oni woman with warm rosy-brown skin and freckles, a single large horn of carved grey stone on her forehead, long thick moss-green hair in a loose braid woven with small white flowers, warm amber eyes, a gentle confident smile, sturdy gardener\'s overalls over a cream blouse with rolled sleeves showing muscular arms, a trowel in her belt and a ball of yarn with knitting needles in her pocket',
        accent: 'moss green',
    },
    orrin: {
        name: 'Master Orrin', title: 'Wizard of Hollowmere', kind: 'wizard', color: '#e8c26a',
        look: 'a kindly old wizard with a long white beard tied with a ribbon, round brass spectacles, bushy eyebrows, a patched midnight-blue robe sewn with faded stars, an owl feather in his pointed hat, ink-stained fingers',
    },
    ysolde: {
        name: 'Ysolde', title: 'the Moth Duchess', kind: 'fae witch', color: '#d9c7a1',
        look: 'a tall elegant fae witch with huge dusty pale moth wings patterned with eyes, a porcelain half-mask, a gown of grey moth-silk, long fingers, an unsettling serene smile',
    },
};

export const POWERS = { ember: 'cinder', wings: 'vesper', veil: 'lenore', tide: 'nerys', grip: 'bryony' };
