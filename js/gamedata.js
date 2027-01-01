/**
 * Game data configuration
 * Each game object contains all the information needed to render a game card.
 *
 * `genre` decides which path of the 3D garden launcher (index.html) the game's
 * statue stands on. Known genres: arcade, puzzle, dungeon, rpg, story, strategy,
 * cozy (see garden/js/genres.js). A game without one is placed by its tags.
 */
const games = [
    {
        id: 'game-001',
        title: 'Space Shooter',
        description: 'Classic arcade space shooter! Steer with the arrow keys or A/D and hold Space to fire, or on a phone drag anywhere to steer and hold to fire. Survive as long as you can and beat your saved best score.',
        icon: '🚀',
        folder: 'game-001',
        version: '1.3.1',
        cssClass: 'space-shooter',
        genre: 'arcade',
        tags: [
            { emoji: '🎯', label: 'Arcade' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '🔫', label: 'Action' }
        ]
    },
    {
        id: 'game-002',
        title: 'Gemcore',
        description: 'Gemcore: a full match-3 with 30 levels across five worlds, ice and crates, line blasters, bombs and prisms, daily and weekly quests, a daily run, boosters, and Jewel the gem fairy cheering you on. Swipe on phones or play with mouse and keyboard.',
        icon: '💎',
        folder: 'game-002',
        version: '3.0.7',
        cssClass: 'match-3',
        genre: 'puzzle',
        tags: [
            { emoji: '🧩', label: 'Puzzle' },
            { emoji: '👆', label: 'Touch' },
            { emoji: '💡', label: 'Strategy' }
        ]
    },
    {
        id: 'game-003',
        title: 'Procedural Roguelike',
        description: 'Classic dungeon crawler with procedurally generated levels! Explore infinite depths, battle monsters, collect loot, cast spells, and talk to NPCs. Features permadeath, turn-based combat, and ASCII graphics. Can you survive the dungeon?',
        icon: '⚔️',
        folder: 'game-003',
        version: '1.7.2',
        cssClass: 'roguelike',
        genre: 'dungeon',
        tags: [
            { emoji: '🏰', label: 'Dungeon' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '🎲', label: 'Roguelike' }
        ]
    },
    {
        id: 'game-004',
        title: 'Tower Defense',
        description: 'Strategic tower defense with 5 unique tower types! Place Archer, Cannon, Mage, Tesla, and Sniper towers to defend against waves of enemies. Features splash damage, slow effects, chain lightning, and more. 10 progressive waves with increasing difficulty!',
        icon: '🗼',
        folder: 'game-004',
        version: '1.8.2',
        cssClass: 'tower-defense',
        genre: 'strategy',
        tags: [
            { emoji: '🎯', label: 'Strategy' },
            { emoji: '🖱️', label: 'Mouse' },
            { emoji: '⚡', label: 'Action' }
        ]
    },
    {
        id: 'game-005',
        title: 'Bullet Heaven',
        description: 'Survive endless waves in this bullet heaven shooter! Choose from 3 RPG classes (Warrior, Ranger, Mage) and face 8 unique enemy types with distinct AI behaviors. Auto-shoot, collect XP, level up, and choose powerful upgrades. Features orbiting, teleporting, and splitting enemies!',
        icon: '🎆',
        folder: 'game-005',
        version: '1.6.2',
        cssClass: 'bullet-heaven',
        genre: 'rpg',
        tags: [
            { emoji: '🎮', label: 'Action' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '⚔️', label: 'RPG' }
        ]
    },
    {
        id: 'game-006',
        title: 'Dungeon Crawler FPS',
        description: 'Retro-inspired first-person dungeon crawler with raycasting visuals. Explore procedurally generated floors, manage weapons and resources, and survive enemies in a fast-paced labyrinth adventure.',
        icon: '🏰',
        folder: 'game-006',
        version: '1.12.2',
        cssClass: 'dungeon-fps',
        genre: 'dungeon',
        tags: [
            { emoji: '🏰', label: 'Dungeon' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '🔫', label: 'FPS' }
        ]
    },
    {
        id: 'game-007',
        title: 'The Forgotten Temple',
        description: 'Classic text adventure set in an ancient temple. Explore 20 interconnected rooms, solve puzzles, manage your inventory, and uncover the mystery of the Crystal of Light. Features NPCs with dialogue, hidden passages, dark rooms, and a full save/load system.',
        icon: '📜',
        folder: 'game-007',
        version: '1.6.0',
        cssClass: 'interactive-fiction',
        genre: 'story',
        tags: [
            { emoji: '📖', label: 'Interactive Fiction' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '🧩', label: 'Puzzle' }
        ]
    },
    {
        id: 'game-008',
        title: 'Centipede Tower Defense',
        description: 'Arcade shooting and tower-defense strategy combined! Shoot descending centipede segments from your spaceship, place and upgrade 6 unique tower types on designated slots, and survive 20 escalating waves. Features fleas, spiders, scorpions, boss waves, and a full gold economy.',
        icon: '🐛',
        folder: 'game-008',
        version: '1.11.1',
        cssClass: 'centipede-td',
        genre: 'strategy',
        tags: [
            { emoji: '🎯', label: 'Strategy' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '👾', label: 'Arcade' }
        ]
    },
    {
        id: 'game-009',
        title: 'Chronicles of the Ember Crown',
        description: 'Classic party-based turn-based RPG. Lead a party of four heroes — Warrior, Mage, Healer, and Rogue — through 12 escalating battles. Manage MP, use status effects, level up your party, and defeat the Lich King.',
        icon: '👑',
        folder: 'game-009',
        version: '2.1.0',
        cssClass: 'ember-crown',
        genre: 'rpg',
        tags: [
            { emoji: '🎲', label: 'Turn-Based' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '⚔️', label: 'RPG' }
        ]
    },
    {
        id: 'game-010',
        title: 'Tiny Town',
        description: 'A cozy city builder sandbox where you place roads, houses, parks, and shops on a grid to grow a small town. Manage your gold budget, drag-paint roads, and design the neighbourhood of your dreams.',
        icon: '🏘️',
        folder: 'game-010',
        version: '1.10.2',
        cssClass: 'tiny-town',
        genre: 'cozy',
        tags: [
            { emoji: '🏙️', label: 'City Builder' },
            { emoji: '🖱️', label: 'Mouse' },
            { emoji: '🌿', label: 'Sandbox' }
        ]
    },
    {
        id: 'game-011',
        title: 'Nonogram Fleet',
        description: 'Solve nonogram puzzles to reveal hidden enemy spaceships, then fire torpedoes to sink the fleet. Limited shots per level — every deduction counts!',
        icon: '📡',
        folder: 'game-011',
        version: '1.4.2',
        cssClass: 'nonogram-fleet',
        genre: 'puzzle',
        tags: [
            { emoji: '🧩', label: 'Puzzle' },
            { emoji: '🖱️', label: 'Mouse' },
            { emoji: '🎯', label: 'Strategy' }
        ]
    },
    {
        id: 'game-012',
        title: 'Arcana Pull',
        description: "A tarot gacha auto-battler in plain HTML, CSS and JavaScript, with every card painted by fal and music, sound and voices by ElevenLabs. The Great Deck has shattered and the shadows of the Major Arcana, the Hollows, hold ten Thresholds between you and The World. Draw from the Well of Fortune with stardust: all 78 tarot cards are fighters, from the humble pips to the 22 Legendary Major Arcana, each with its own skill (the Magician strikes every foe, the Star raises the fallen, Death ends the weakened, the Wheel of Fortune spins). Set a spread of four, front to back: Wands are strikers, Cups heal, Swords are quick duellists, Pentacles shield and hold the line, and two or more of a suit lend the whole spread a bonus. Read each Threshold's element (Fire beats Air beats Earth beats Water beats Fire) and choose your cards to match, then watch the battle play out as an animated replay at 1×, 2× or 4×. Duplicates raise a card's stars; a ten-draw always holds a Rare, every pull from the thirtieth raises the Legendary chance and the fortieth is guaranteed, and each Threshold features one Major. After the third, sixth and ninth Thresholds the Oracle deals a Reading: choose a card, and it lands upright for a blessing or reversed for a curse. Three lives, charms, The World's three element phases, an ending, and Ascension to begin again harder with every card you own.",
        icon: '🔮',
        folder: 'game-012',
        version: '2.0.2',
        cssClass: 'arcana-pull',
        genre: 'strategy',
        tags: [
            { emoji: '🃏', label: 'Card Game' },
            { emoji: '⚔️', label: 'Auto Battler' },
            { emoji: '✨', label: 'Gacha' },
            { emoji: '🎙️', label: 'Voiced' }
        ]
    },
    {
        id: 'game-013',
        title: 'Petal & Purse',
        description: 'A cozy flower shop sim — buy seeds, grow blooms in your pots, and sell them for gold. Upgrade your pots and soil to grow rarer flowers faster. Low stakes, endlessly relaxing.',
        icon: '🌷',
        folder: 'game-013',
        version: '1.3.1',
        cssClass: 'petal-purse',
        genre: 'cozy',
        tags: [
            { emoji: '🌸', label: 'Cozy' },
            { emoji: '🖱️', label: 'Mouse' },
            { emoji: '🪴', label: 'Idle Sim' }
        ]
    },
    {
        id: 'game-014',
        title: 'Trackrunner',
        description: 'Endless three-lane runner in a neon cyberpunk world. Dodge obstacles, blast cyber bugs, collect Overdrive power-ups for a speed burst, and take down boss bugs for a permanent speed boost. How far can you run?',
        icon: '🏎️',
        folder: 'game-014',
        version: '1.5.2',
        cssClass: 'trackrunner',
        genre: 'arcade',
        tags: [
            { emoji: '🏁', label: 'Endless Runner' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '🔫', label: 'Action' }
        ]
    },
    {
        id: 'game-015',
        title: 'Tamagoji',
        description: 'Raise your very own emoji pet! Hatch an egg, feed and nurture your companion through four life stages, and watch it grow from baby to adult. Choose from 5 species, manage hunger, happiness, energy, and health — and collect new eggs from the shop.',
        icon: '🥚',
        folder: 'game-015',
        version: '1.3.1',
        cssClass: 'tamagoji',
        genre: 'cozy',
        tags: [
            { emoji: '🐾', label: 'Virtual Pet' },
            { emoji: '📱', label: 'Mobile-Friendly' },
            { emoji: '🌸', label: 'Cozy' }
        ]
    },
    {
        id: 'game-016',
        title: 'Crate Pusher',
        description: 'A grid-based crate-pushing puzzle game: push every crate onto a target across 8 hand-made levels. Swipe or use the arrow keys, undo any move, and pick up where you left off with saved progress and best move counts per level.',
        icon: '📦',
        folder: 'game-016',
        version: '1.2.2',
        cssClass: 'crate-pusher',
        genre: 'puzzle',
        tags: [
            { emoji: '🧩', label: 'Puzzle' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '💡', label: 'Strategy' }
        ]
    },
    {
        id: 'game-017',
        title: 'Pixel Picross',
        description: 'Classic nonogram puzzles: use the row and column clues to fill in the grid and reveal pixel art. Fill and mark with the mouse, or tap with the Fill / Mark tool on a phone. Your solved puzzles are saved.',
        icon: '🖼️',
        folder: 'game-017',
        version: '1.2.1',
        cssClass: 'pixel-picross',
        genre: 'puzzle',
        tags: [
            { emoji: '🧩', label: 'Puzzle' },
            { emoji: '🖱️', label: 'Mouse' },
            { emoji: '💡', label: 'Logic' }
        ]
    },
    {
        id: 'game-018',
        title: 'Village of the Wandering Blade',
        description: 'Explore a 3D countryside, slay monsters for resources, and return to build and develop your village. Fight slimes, goblins, wolves, and trolls — then spend your loot on a blacksmith, healer, market, watchtower, and tavern. Grow stronger. Build further.',
        icon: '🗡️',
        folder: 'game-018',
        version: '1.10.2',
        cssClass: 'wandering-blade',
        genre: 'rpg',
        tags: [
            { emoji: '⚔️', label: 'Action RPG' },
            { emoji: '🏘️', label: 'Village Builder' },
            { emoji: '🖱️', label: 'Mouse + Keys' }
        ]
    },
    {
        id: 'game-019',
        title: 'Synthwave Breakout',
        description: 'Neon-drenched brick-breaker with synthwave aesthetics! Smash 8 rows of vivid neon bricks, build combo multipliers, and catch explosive powerups — wide paddle, multiball, laser cannon, and slow-mo. Particle explosions and a perspective grid backdrop set the mood.',
        icon: '🧱',
        folder: 'game-019',
        version: '1.3.0',
        cssClass: 'synthwave-breakout',
        genre: 'arcade',
        tags: [
            { emoji: '🕹️', label: 'Arcade' },
            { emoji: '🖱️', label: 'Mouse' },
            { emoji: '👆', label: 'Touch' },
            { emoji: '🌈', label: 'Synthwave' }
        ]
    },
    {
        id: 'game-020',
        title: 'The River',
        description: 'A retired warrior sails their last adventure down a winding river. Invite fellow travelers at the end of their journeys, gather ingredients along the bank, and arrive at the Dark Lord\'s tower for a grand dinner. Every run is different — and the tower sends daily magical hints about what the lord desires at the feast.',
        icon: '⛵',
        folder: 'game-020',
        version: '1.3.1',
        cssClass: 'the-river',
        genre: 'story',
        tags: [
            { emoji: '📖', label: 'Narrative' },
            { emoji: '🎲', label: 'Roguelite' },
            { emoji: '🍽️', label: 'Cozy' }
        ]
    },
    {
        id: 'game-021',
        title: 'Dungeon Blobber',
        description: 'A 3D first-person dungeon crawler with raycasting visuals and classic blobber stepwise movement. Navigate procedurally generated floors, fight monsters in turn-based combat, collect loot, level up, and descend 5 floors to escape the dungeon.',
        icon: '🧭',
        folder: 'game-021',
        version: '1.7.1',
        cssClass: 'dungeon-blobber',
        genre: 'dungeon',
        tags: [
            { emoji: '🏰', label: 'Dungeon' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '⚔️', label: 'RPG' }
        ]
    },
    {
        id: 'game-022',
        title: 'Depths Unknown',
        description: 'A 2D mining adventure blending fantasy and sci-fi. Pilot AXIOM-7, a drill machine, through 7 depth tiers — from surface soil to the mysterious Void Layer. Collect 16 ore types, manage fuel and hull integrity, and spend credits on 38 upgrades across 7 categories. Uncover the fate of the lost Delverhaven colony, and bring the Singing Vein home to end the mission.',
        icon: '⛏️',
        folder: 'game-022',
        version: '1.4.2',
        cssClass: 'depths-unknown',
        genre: 'rpg',
        tags: [
            { emoji: '⛏️', label: 'Mining' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '🚀', label: 'Sci-Fi/Fantasy' }
        ]
    },
    {
        id: 'game-023',
        title: 'Synthwave Invaders',
        description: 'A neon synthwave formation shooter! 2D pixel-art invaders march toward you across a glowing perspective grid with a retrowave sunset. Shoot them down before they reach you — each wave faster than the last.',
        icon: '👾',
        folder: 'game-023',
        version: '1.3.2',
        cssClass: 'synthwave-invaders',
        genre: 'arcade',
        tags: [
            { emoji: '🕹️', label: 'Arcade' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '🌈', label: 'Synthwave' }
        ]
    },
    {
        id: 'game-024',
        title: 'Neon Vanguard',
        description: 'A top-down arcade shoot-\'em-up rendered in Three.js with custom shaders. Blast through endless waves of enemies that swarm in choreographed movement patterns — dive, weave, orbit, and swoop — all wrapped in a colorful neon-retro aesthetic with a glowing animated grid.',
        icon: '🛸',
        folder: 'game-024',
        version: '1.7.1',
        cssClass: 'neon-vanguard',
        genre: 'arcade',
        tags: [
            { emoji: '🔫', label: 'Shmup' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '🌈', label: 'Neon Retro' }
        ]
    },
    {
        id: 'game-025',
        title: 'Crypt Crawler',
        description: 'A top-down arcade dungeon crawler in Three.js. Pick one of four classes, fight through retro 3D mazes, and blast endless monsters streaming from nests. Grab food to survive, snatch treasure for score, and hunt keys to open doors gating the level exit. Descend through harder levels until you escape the crypt — with crunchy 8-bit sound effects throughout.',
        icon: '💀',
        folder: 'game-025',
        version: '1.8.1',
        cssClass: 'crypt-crawler',
        genre: 'dungeon',
        tags: [
            { emoji: '🗡️', label: 'Dungeon Crawler' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '👾', label: 'Retro' }
        ]
    },
    {
        id: 'game-026',
        title: 'Crypt of the Forgotten',
        description: 'A first-person grid-based dungeon crawler (blobber) with turn-based combat, built in Three.js. Step tile by tile and turn in 90° increments through a fog-shrouded crypt lit by a flickering lantern. Fight monsters in tactical turn-based battles, search for hidden switches and loot, and descend ever deeper to uncover the crypt\'s secret.',
        icon: '🏚️',
        folder: 'game-026',
        version: '1.10.2',
        cssClass: 'crypt-of-the-forgotten',
        genre: 'dungeon',
        tags: [
            { emoji: '🧭', label: 'Blobber' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '🎲', label: 'Turn-Based' }
        ]
    },
    {
        id: 'game-027',
        title: "Alchemist's Lattice",
        description: "A block-placement puzzle inside a cozy alchemy adventure, in three.js with art painted by fal. You are an apprentice with a cracked cauldron; your workbench is a 9×9 lattice. Drag tiles from a hand of three and fill rows and columns to clear them, from a finite supply that never comes back: run dry or jam the lattice and the level is lost. Explore levels hide elements under stone slabs that each clear peels away; refinement levels brew a potion from the lines you clear (rich in one element, never in another, with a streak or a double, through the crucible's golden rings for quality); battle levels put foes on the lattice that grow, harden and strike until you cut them down line by line. Between levels walk a branching chapter map, learn new tile types at the cauldron with the elements you harvest, buy dissolvents and catalysts from Pellerin's stall and spend XP on a skill tree (turn a tile, see the next hand, sense the veins). Three chapters and three bosses (the Ember Warden, the Dew Serpent, the Ashen Homunculus), a visual-novel story with Madame Voss, your rival Casimir and the Lattice Spirit in painted portraits, a guild mark at the end and an open road after it. Drag, tap, keyboard or gamepad; a bot plays whole campaigns in the tests.",
        icon: '⚗️',
        folder: 'game-027',
        version: '2.0.2',
        cssClass: 'alchemists-lattice',
        genre: 'puzzle',
        tags: [
            { emoji: '🧩', label: 'Block puzzle' },
            { emoji: '⚗️', label: 'Alchemy' },
            { emoji: '🗺️', label: 'Run map' },
            { emoji: '🎨', label: 'fal art' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-028',
        title: 'Echoes of Aethermoor',
        description: 'A fantasy visual-novel RPG in plain HTML, CSS and JavaScript, with every scene and character painted by fal and every line voiced with ElevenLabs. Lyra fled the burning Aethermoor Academy with a prophecy that names her as the key to the Lich sealed below it. Gather a knight, an elf ranger and a warlock across four chapters of voiced story; explore a painted village, forest, grove and ruins; take quests, buy and equip gear, and fight turn-based battles where every status effect counts and the bosses act twice a round. Your choice at the end decides how the story is remembered.',
        icon: '📖',
        folder: 'game-028',
        version: '2.0.3',
        cssClass: 'echoes-of-aethermoor',
        genre: 'story',
        tags: [
            { emoji: '⚔️', label: 'RPG' },
            { emoji: '📖', label: 'Visual Novel' },
            { emoji: '🎨', label: 'fal art' },
            { emoji: '🎙️', label: 'Voiced' },
            { emoji: '🖼️', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-029',
        title: "Wayfarer's Path",
        description: 'An endless road RPG in three.js. Dodge monsters’ amber attack rings and swing your sword with keyboard or touch controls. Compare new gear side by side, equip it or sell it on the spot, and spend coins on healing potions in town before the road gets harder.',
        icon: '🥾',
        folder: 'game-029',
        version: '1.7.0',
        cssClass: 'wayfarers-path',
        genre: 'rpg',
        tags: [
            { emoji: '⚔️', label: 'RPG' },
            { emoji: '🎲', label: 'Procedural' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '📱', label: 'Touch' }
        ]
    },
    {
        id: 'game-030',
        title: 'Coppergate Lane',
        description: "A cozy-fantasy tinker's RPG in plain HTML, CSS and JavaScript, painted with fal and voiced with ElevenLabs. You are Wick, the handy newcomer on Coppergate Lane. Fetch scrap for Trina, find Mabel's kettle, run errands for Bertram, and gather a party of three through those quests, then fight clockwork critters in turn-based battles that each play differently: Cog Sprites swarm, Rust Crabs shell up and rust your armour, Lane Bandits pick your pocket, Gear-Wolves hunt the weakest. Win the Mayor's Golden Gear back from Big Bertha, who telegraphs a slam, calls her cogs and loses her temper. Saves itself, with a hint arrow, tap-to-walk, a touch pad and a bot that tuned the balance. Painted places, characters and creatures, ElevenLabs music, sound effects and every line of dialogue voiced.",
        icon: '⚙️',
        folder: 'game-030',
        version: '2.0.3',
        cssClass: 'coppergate-lane',
        genre: 'rpg',
        tags: [
            { emoji: '🗺️', label: 'Adventure' },
            { emoji: '🎲', label: 'Turn-Based' },
            { emoji: '🎨', label: 'Painted' },
            { emoji: '🖼️', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-031',
        title: 'Grimhold Abyss',
        description: "A retro first-person dungeon crawler with a classic 1990s computer-game presentation. Grid-locked steps, 90-degree turns and a hand that throws fireballs, rendered by a custom software 3D engine written from scratch for this game - a 320x200 palette-indexed framebuffer, perspective-correct textured wall columns, dithered EGA distance shading and billboard sprites, with no WebGL and no 3D library. Every floor of the dungeon is procedurally generated.",
        icon: '\u{1F52E}',
        folder: 'game-031',
        version: '1.4.2',
        cssClass: 'grimhold-abyss',
        genre: 'dungeon',
        tags: [
            { emoji: '\u{1F5FA}\uFE0F', label: 'Dungeon Crawler' },
            { emoji: '\u{1F3B2}', label: 'Procedural' },
            { emoji: '\u2328\uFE0F', label: 'Keyboard' }
        ]
    },
    {
        id: 'game-032',
        title: 'Ironhollow Depths',
        description: "An 8-bit top-down dungeon crawler with a classic CRT-era action-RPG feel. Guide a pixel-art knight through torch-lit brick dungeons, hack down monsters with your sword, grab gold treasure, and descend ten procedurally generated floors past slimes, bats and bone-throwing skeletons to claim the Hollow Crown. Touch controls included.",
        icon: '🗡️',
        folder: 'game-032',
        version: '1.2.1',
        cssClass: 'ironhollow-depths',
        genre: 'dungeon',
        tags: [
            { emoji: '🏰', label: 'Dungeon Crawler' },
            { emoji: '⌨️', label: 'Keyboard' },
            { emoji: '👾', label: '8-Bit' }
        ]
    },
    {
        id: 'game-033',
        title: 'Hearthbound',
        description: "A cozy fantasy visual novel built with a hand-crafted vanilla JS engine (no game library) - DOM for the story layer, canvas for battles. Inherit a rundown countryside apothecary and spend a season running it: brew remedies to order for your neighbours, forage, trade with a travelling peddler, and work out why the wood at the edge of the village has gone so quiet since your aunt died. Roughly an hour of story across 195 branching nodes and 13 endings, with inventory, equippable trinkets and charms, leveling, a quest journal, and affinity-gated branches that decide who walks into the dark with you.",
        icon: '🌿',
        folder: 'game-033',
        version: '1.9.3',
        cssClass: 'hearthbound',
        genre: 'story',
        tags: [
            { emoji: '📖', label: 'Visual Novel' },
            { emoji: '🖱️', label: 'Mouse' },
            { emoji: '🌸', label: 'Cozy' }
        ]
    },
    {
        id: 'game-034',
        title: 'Idle Delve',
        description: "A party of heroes auto-battles through a procedurally generated dungeon, even while you're away. Bank the gold they find and spend it in Town on new recruits, stat training, and a deeper starting floor, then send them back down stronger. Built with vanilla HTML/CSS/JS and a raw canvas renderer - every room, hero, and monster is drawn with procedural shapes, no image assets.",
        icon: '⏳',
        folder: 'game-034',
        version: '1.1.1',
        cssClass: 'idle-delve',
        genre: 'dungeon',
        tags: [
            { emoji: '🏰', label: 'Dungeon' },
            { emoji: '💤', label: 'Idle' },
            { emoji: '🖱️', label: 'Mouse' }
        ]
    },
    {
        id: 'game-035',
        title: 'N2 Overdrive',
        description: "A late-90s-style neon tube shooter built with Phaser 4. Steer your ship around the rim of a psychedelic, neon tunnel that rushes toward you, blasting insect swarms, shooting mushrooms to ripen them into shields, and grabbing coins to build your multiplier. Kill enemies to speed up the tunnel, collect 5 bonus stars to trigger a bonus round, and survive as the tube gets more hectic the longer you last. Fully playable with touch controls on mobile.",
        icon: '🌀',
        folder: 'game-035',
        version: '1.1.1',
        cssClass: 'n2-overdrive',
        genre: 'arcade',
        tags: [
            { emoji: '🕹️', label: 'Tube Shooter' },
            { emoji: '📱', label: 'Touch' },
            { emoji: '💫', label: 'Retro PS1' }
        ]
    },
    {
        id: 'game-036',
        title: 'Island Walker',
        description: "A first-person walking simulator with nothing you have to do, on an island nobody has walked before: every reload raises a new one. Trails wander between a lit library, a museum with a whale in it, a lighthouse you can climb, a crystal cave, ruins, a garden, a wreck and someone's camp. The sun crosses the sky, dusk comes, the lamps and the campfire light up, and the lighthouse turns. Sit on a bench and let the hours pass. Deer look up, gulls ride the wind, dolphins go by. If you find a book or a keepsake somebody left behind, you can carry it home. No enemies, no failing. All of it is drawn by a 3D engine built from scratch in plain JavaScript \u2014 no three.js, no WebGL \u2014 one pixel at a time, across several worker threads. Mouse and keyboard or touch.",
        icon: '🏝️',
        folder: 'game-036',
        version: '2.0.2',
        cssClass: 'island-walker',
        genre: 'story',
        tags: [
            { emoji: '🚶', label: 'Exploration' },
            { emoji: '🌱', label: 'Procedural' },
            { emoji: '🖥️', label: 'Software 3D' },
            { emoji: '🌅', label: 'Day and night' },
            { emoji: '📱', label: 'Touch' }
        ]
    },
    {
        id: 'game-037',
        title: 'Lanternwake',
        description: "A turn-based tile game about a lantern-keeper walking a country where the lights have been going out. The overworld grows once from a seed and then remembers you \u2014 the same valleys, the same villages, the same people with the same griefs \u2014 while the Hollows underneath re-knit themselves every time you go down. Explore with six tools that open previously inaccessible doors and fight like a roguelike (grid-tactical turns, real oil and weight pressure, unidentified loot). You cannot die: you wake, and lose the light you had and the hours you had left. Vanilla HTML/CSS/JS with no assets at all \u2014 every sprite is drawn in code, every sound is synthesised, and the whole thing works offline.",
        icon: '\uD83C\uDFEE',
        folder: 'game-037',
        version: '1.2.1',
        cssClass: 'lanternwake',
        genre: 'dungeon',
        tags: [
            { emoji: '\uD83C\uDFB2', label: 'Roguelike' },
            { emoji: '\uD83C\uDF31', label: 'Procedural' },
            { emoji: '\uD83D\uDCF1', label: 'Touch' }
        ]
    },
    {
        id: 'game-038',
        title: 'Emberbrood',
        description: "An 8-bit procedurally generated dragon battler. The Emberlines that hold the sky together are going out and the dragons that tended them are forgetting their own names \u2014 so fight them, bind them, raise them, and breed them back. party-based turn-based battles (a party of three, turn order by speed, MP, eleven statuses, an eight-element chart) sit on top of a genome that decides a dragon's stats, skills, temperament AND its 32\u00d732 sprite, so a dragon you bred visibly resembles its parents. 87 items, 18 main quests across five acts, generated notice-board work, a forge, roost dungeons, and three endings gated on what your brood can actually prove. Vanilla HTML/CSS/JS with no libraries and no asset files whatsoever: every sprite is drawn in code, every sound synthesised, and the whole country grows from one seed. Built for a phone.",
        icon: '\uD83D\uDC09',
        folder: 'game-038',
        version: '1.2.1',
        cssClass: 'emberbrood',
        genre: 'rpg',
        tags: [
            { emoji: '\u2694\uFE0F', label: 'Turn-based RPG' },
            { emoji: '\uD83E\uDDEC', label: 'Procedural' },
            { emoji: '\uD83D\uDCF1', label: 'Touch' }
        ]
    },
    {
        id: 'game-039',
        title: 'Wakeform',
        description: "A retro arcade game built on one original idea: you have no weapon. Your probe can do exactly one thing — invert its own polarity — and as you fly you shed echoes: frozen copies of yourself that keep whatever polarity you had at that instant. Those echoes are not a trail. They push and pull the drifting motes exactly like you do, so you defend the reactor core by drawing a working machine out of your own movement history. Lay a wall to steer motes, funnel them into a knot of opposite echoes that holds them orbiting, then fly in and harvest the whole cluster in one enormous chain. Every echo and every flip costs flux, and flying back through your own past reclaims it, so good play is a loop: build, harvest, reclaim, rebuild. Five mote classes each attack a different weakness in your lattice. Every sprite, colour, backdrop and sound is generated from a run seed — no asset files at all. Three save slots plus autosave.",
        icon: '◉',
        folder: 'game-039',
        version: '1.0.1',
        cssClass: 'wakeform',
        genre: 'arcade',
        tags: [
            { emoji: '🕹️', label: 'Arcade' },
            { emoji: '⚡', label: 'Novel Mechanic' },
            { emoji: '🌱', label: 'Procedural' }
        ]
    },
    {
        id: 'game-040',
        title: 'Starcadet',
        description: "A vertical bullet-hell shmup in three.js with a rescue mechanic at its centre. The Chorus takes Halcyon Flight Academy mid-examination and you are Cadet Theo Vance, the worst shot in your class, flying the only thing left: a trainer with practice cannons and a tow hook rated for target drones. Two hundred and eleven classmates are in escape pods. Shooting is how you survive; hooking pods is how you win, and a pod that falls past you is gone for the rest of the run. Six levels with distinct backdrops, 14 enemy archetypes with their own shooting patterns, a 12-pattern bullet-hell library, four weapons, flares, graze-fed Overdrive, and six multi-phase bosses \u2014 including one with destructible turrets that each remove an attack from its cycle, and a finale that opens one safe lane for every named classmate you brought back. Every ship, bullet, backdrop, portrait and sound is generated in code: no asset files.",
        icon: '\uD83D\uDEF0\uFE0F',
        folder: 'game-040',
        version: '1.5.1',
        cssClass: 'starcadet',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDCA5', label: 'Bullet Hell' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' },
            { emoji: '\uD83D\uDCF1', label: 'Touch' }
        ]
    },
    {
        id: 'game-041',
        title: 'Burrowguard',
        description: "An 8-bit arcade fusion of a digging game, a tower defence and a maze chase. Monsters come in off the surface and walk to the crystal core through the tunnels \u2014 and the tunnels are yours: every cell you dig pays gold and becomes part of the maze they walk, so a careless shortcut hands them the core. Build four kinds of tower into the dirt beside their route, pump monsters with a harpoon until they pop, drop boulders on them, and eat a power gem to turn every one of them blue and chase them down. Grubs, skitters, fire-breathing drakes, stalkers that phase through dirt as a pair of eyes, borers that drill their own shortcuts, and a crowned king every sixth wave. Vanilla JS with a hand-written WebGL renderer: a sprite batcher with sharp pixel-art scaling, neon tunnel edges, bloom and scanlines. No libraries, no asset files. Built for a phone: drag anywhere to dig, thumb the PUMP button, tap the tray to build.",
        icon: '\u26CF\uFE0F',
        folder: 'game-041',
        version: '1.0.1',
        cssClass: 'burrowguard',
        genre: 'strategy',
        tags: [
            { emoji: '\uD83D\uDD79\uFE0F', label: 'Arcade' },
            { emoji: '\uD83C\uDFF0', label: 'Tower Defense' },
            { emoji: '\uD83D\uDCF1', label: 'Touch' }
        ]
    },
    {
        id: 'game-042',
        title: 'Popgun Pip',
        description: "An 8-bit platformer that crosses side-scrolling platforming worlds with ability-gated unlocks. King Grumblewort stomped on the Sun and his goons stole Grandma Pip's inventions; hop, stomp and pop your way across five procedurally generated islands \u2014 25 levels of ? blocks, pipes, springs, lifts, firebars and lava \u2014 and win the gadgets back from the island bosses: Spring Boots, a Frost Ray that turns enemies and bubble blocks into ice you can stand on, Sticky Mitts for wall-jumping and a Rocket Popper that blasts red rock. Every level is generated with shelves, shafts, vaults and basements you can see but can't reach yet, so each new gadget reopens the map; a validator runs the real player physics to prove every level's route is beatable with the moves you have. Twelve enemy types, five multi-phase bosses, Sun Shards, heart containers, a chiptune composer that writes each level its own song, and not a single asset file. Built for a phone (handheld-style controls in portrait, floating controls in landscape) and fine on a keyboard or gamepad.",
        icon: '\uD83D\uDC23',
        folder: 'game-042',
        version: '1.1.1',
        cssClass: 'popgunpip',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83C\uDF44', label: 'Platformer' },
            { emoji: '\uD83D\uDD13', label: 'Exploration' },
            { emoji: '\uD83D\uDCF1', label: 'Touch' }
        ]
    },
    {
        id: 'game-043',
        title: 'Glimmerglen',
        description: "A cozy village builder in a forest that remembers magic \u2014 cozy farming and item-gated exploration. You inherit an overgrown glen with a split, leafless Heartwood tree and one resident: the Mayor of a village of one. Farm through four seasons, raise chickens, cows and sheep, forage, mine and chop; cook recipes you discover across the land and refine goods at forges, mills, looms and dairies. Rebuild the Job Board and travellers arrive \u2014 a carpenter, a farmer, a blacksmith, a cook and more \u2014 each needing a home and shop that fits their trade; every villager contributes something daily, has a three-part personal story, and can be sent on board postings or brought along as a companion. As the village grows, the Glen's sleeping magic wakes: sealed dungeons open, faded shrines, fairy rings and treasures shimmer back into sight, and each dungeon's relic opens the next land. Turn-based battles with telegraphed enemy intents and elements. The land, its five regions, dungeons, monsters, villagers, job postings, every sprite and every song are generated from one seed you choose in the character creator. Three save slots plus autosave and file export. Built for a phone.",
        icon: '\uD83C\uDF33',
        folder: 'game-043',
        version: '1.2.2',
        cssClass: 'glimmerglen',
        genre: 'cozy',
        tags: [
            { emoji: '\uD83C\uDFE1', label: 'Village Sim' },
            { emoji: '\u2694\uFE0F', label: 'Adventure' },
            { emoji: '\uD83D\uDCF1', label: 'Touch' }
        ]
    },
    {
        id: 'game-044',
        title: 'The Story Thief of Greymantle',
        description: "A point-and-click fairy-tale adventure in the spirit of classic storybook adventure games and gamebooks. On the longest night of the year the stories of Brackenford are vanishing \u2014 Gran's Book of Tales has gone blank, and she has forgotten your name \u2014 and a light is burning in the Warlock's tower. Walk, look, use and talk your way across ten hand-painted scenes: pay a troll's toll, trade with a magpie, answer a stone face's riddles, get past a hound who loves you far too much, and find out what the Warlock is really looking for. Light inventory puzzles, deaths you can undo with a turn of the page, a book that writes your adventure as you play it, and three endings. Vanilla JS, no libraries, no asset files.",
        icon: '\uD83D\uDCD6',
        folder: 'game-044',
        version: '1.1.1',
        cssClass: 'storythief',
        genre: 'story',
        tags: [
            { emoji: '\uD83D\uDDB1\uFE0F', label: 'Point & Click' },
            { emoji: '\uD83D\uDCDC', label: 'Story' },
            { emoji: '\uD83E\uDDE9', label: 'Puzzle' }
        ]
    },
    {
        id: 'game-045',
        title: "PINBREAK '86",
        description: 'A flashy synthwave pinball table with a brick-breaking playfield in its upper half. Plunge, flip, nudge and pop bumpers like pinball, but smash every brick to clear the wave: explosive bricks set off chain reactions, and power-ups (multiball, fireball, flipper lasers, a drain shield, wide flippers, double score) fall down the table to be caught with your flippers. Three.js with bloom, chrome balls, neon trails, shards, shockwaves, hit-stop, slow-mo and a beat-synced synthwave soundtrack.',
        icon: '\uD83D\uDD79\uFE0F',
        folder: 'game-045',
        version: '1.0.2',
        cssClass: 'pinbreak',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83C\uDFB0', label: 'Pinball' },
            { emoji: '\uD83E\uDDF1', label: 'brick-breaker' },
            { emoji: '\uD83C\uDF08', label: 'Synthwave' }
        ]
    },
    {
        id: 'game-046',
        title: 'Quiverspire',
        description: "A room-based roguelite archery game in three.js. Stand still and your archer fires on the nearest enemy; move and you stop shooting, so every room is a rhythm of dodge, plant your feet, loose arrows, dodge again. Climb ten chapters of twelve procedurally generated rooms each (120 in all, plus an Endless mode that never stops climbing): mirrored obstacle layouts of rock, water, lava, chasms and spike traps, twelve enemy types that all telegraph their attacks, elite champions, and five multi-phase bosses who come back Ascended in the later chapters. Level up mid-run and choose from 29 abilities that stack into real builds — Multishot, Front Arrow, Ricochet, Piercing, Bouncy Wall, fire, frost, poison and lightning arrows, orbiting flame circles, spirit wisps, an Extra Life — pray at angel shrines, and strike deals with the Devil for a slice of your max HP. Coins buy permanent talents between runs. Every room, texture, model and song is generated in code: ten distinct biomes from a mossy glade to a void crown, and no asset files at all. Keyboard, gamepad, or a one-thumb floating joystick on a phone.",
        icon: '\uD83C\uDFF9',
        folder: 'game-046',
        version: '1.2.2',
        cssClass: 'quiverspire',
        genre: 'dungeon',
        tags: [
            { emoji: '\uD83C\uDFF9', label: 'Roguelite' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' },
            { emoji: '\uD83D\uDCF1', label: 'Touch' }
        ]
    },
    {
        id: 'game-047',
        title: 'Ashes & Aces',
        description: "A dark high-fantasy poker-solitaire roguelite with branching paths, built in three.js. Every fight is played on a 5×5 table: place cards from your hand, and whenever a row, column or diagonal fills it fires as a poker hand — the hand sets the multiplier and the suits decide what it does (♠ Blades strike your target, ♣ Staves hit every enemy, ♦ Coins raise Ward, ♥ Hearts heal). Plan crosses where lines meet, dodge monsters that seal cells, steal your best card, frost the table or shuffle dead Ash into your deck, and build your deck with enchanted cards, 22 Arcana spells, 52 relics (nine of them Warden crowns) and 8 elixirs. Ten realms of ten levels — 100 in all — each with its own procedurally built landscape, bestiary, music and Crowned Warden, on branching maps of battles, elites, mysteries, merchants, campfires and treasure. An epic authored story (The Last Hand) with three endings, plus a Chronicle the run writes for you. Three Cardbound heroes whose names and looks are generated per run. Every card face, monster, realm, portrait and note of music is generated in code — no asset files. Saves after every step; fall and you can rekindle at the start of the realm. Mouse, touch or keyboard.",
        icon: '\uD83C\uDCCF',
        folder: 'game-047',
        version: '1.0.1',
        cssClass: 'ashesaces',
        genre: 'strategy',
        tags: [
            { emoji: '\uD83C\uDCCF', label: 'Deckbuilder' },
            { emoji: '\u2660\uFE0F', label: 'Poker Solitaire' },
            { emoji: '\uD83C\uDFF0', label: 'Fantasy' }
        ]
    },
    {
        id: 'game-048',
        title: 'SPINFRAME',
        description: "A turn-based sci-fi mech RPG where your weapons are a slot machine. You are a cadet at the Halcyon Flight Academy, and your training frame runs on a Probability Engine: every turn you SPIN its reels and every symbol that lands fires \u2014 Blades, Cannons, Missiles that hit every enemy, Arcs that chain lightning between them, Shields, Repairs, Energy and Scrap. Three of a kind from the left on a payline hits far harder, every extra line in the same spin is a link in a multiplying chain, Overclock wilds stand in for anything, three Cores start an Overdrive and five hit the Jackpot. Spend energy to nudge, respin, hold or purge reels, because the Determinant \u2014 a machine mind that hates chance \u2014 jams your reels and writes Glitches into your strips. Upgrading your mech rewrites the machine: up to five reels and four rows, from 3 to 16 paylines, new weapon symbols, a bigger reactor, more wilds and cores; 18 modules bend the rules (cascades, expanding and sticky wilds, mirror lines, clusters\u2026), and three skill trees shape your pilot. Seven procedurally generated sectors with elites, Signals, salvage, depots and bosses, an authored story of a cadet, a rival and an instructor taken by the enemy, contracts, a Refinery that earns while you are away, an endless Sim Ladder and Threat levels. Big chains, cascades, hit-stop, coin showers and MEGA WINs. Vanilla JS, no libraries, no asset files.",
        icon: '\uD83C\uDFB0',
        folder: 'game-048',
        version: '1.0.1',
        cssClass: 'spinframe',
        genre: 'strategy',
        tags: [
            { emoji: '\uD83C\uDFB0', label: 'Slots' },
            { emoji: '\uD83E\uDD16', label: 'Mechs' },
            { emoji: '\uD83D\uDCC8', label: 'Incremental' }
        ]
    },
    {
        id: 'game-049',
        title: 'Lanterndeep',
        description: "A turn-based 3D roguelike in three.js. Lastlight's lamps are going out: take your missing teacher's lantern and descend the Hundred Stairs \u2014 100 procedurally generated floors through ten buried worlds (cellars, a glowing grotto, a drowned library, a dwarven forge, crystal hollows, an ossuary, a clockwork machine, a frozen abyss, a vault among the stars and the Heart of Night), with a multi-phase Warden on every 10th floor whose attacks are telegraphed on the grid. Your lantern is your light radius and your clock: it burns oil every turn, and in the dark the Hush gathers. Play a Warden, Ranger or Emberwitch with four skills each and a perk choice every level; find procedural loot (magic, rare and relic gear with 25 affixes), chests, mimics, vaults, shrines and merchants; take procedural quests from Wayfarers (bounties, rescues that fight beside you, lost heirlooms, nests, braziers to relight); and collect Maren's ten journal pages for the true ending of three. Fog of war that peels back smoothly, dynamic torch and lantern light, animated water and lava, 70 procedurally modelled monster species plus elite affixes, and a generative score per world \u2014 every texture, model and sound is generated in code. Tap-to-move, auto-explore and big buttons on phones; keyboard on desktop. Saves every floor; Lantern mode lets you rekindle at the start of a world, Ironwick is permadeath.",
        icon: '\uD83C\uDFEE',
        folder: 'game-049',
        version: '1.0.2',
        cssClass: 'lanterndeep',
        genre: 'dungeon',
        tags: [
            { emoji: '\uD83D\uDDDD\uFE0F', label: 'Roguelike' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' },
            { emoji: '\uD83D\uDCF1', label: 'Touch' }
        ]
    },
    {
        id: 'game-050',
        title: 'Tomebound',
        description: "A vivid match-3 fantasy RPG with an idle village, in three.js. The Great Library of Lumenhall has been unwritten: a smudge of living ink scattered its thirteen greatest books into the Library's wings. As a brand-new Mage or Warrior, duel procedurally generated monsters in match-3 battles on a shared 8\u00d78 board of 3D gems \u2014 match fire, water, leaf and spark for mana, skulls to hit, coins for gold and stars for XP, and every gem you take is one the monster can't. Matches of four give extra turns and make Line gems, L and T shapes make Bombs, five in a row makes a Prism. Cast 19 spells (ranked up at the Mage Tower), drink potions you brewed yourself, and wear procedural gear with 17 affixes. Six procedurally mapped wings plus a finale, each with battles, elites, treasure, shrines, events, a Keeper and a Guardian holding a lost book; monsters are assembled from 14 families, nine modifiers and a seeded 3D body. Back home, a floating island village rebuilds itself in real time, even while the game is closed: 13 buildings on 13 plots \u2014 lumber camp, market, quarry, herb garden, forge, training yard, alchemist, crystal mine, mage tower, scriptorium, clocktower and more \u2014 unlocked by your level and by the books you return. Every book grants a permanent bonus and raises every building's level cap, and the Library visibly heals as they come home. Procedural quests, an upbeat authored story with Professor Hootsworth the owl, an Endless Stacks mode after the ending, a generative soundtrack, and no asset files at all. Mouse, keyboard or touch.",
        icon: '\uD83D\uDCD6',
        folder: 'game-050',
        version: '1.0.1',
        cssClass: 'tomebound',
        genre: 'rpg',
        tags: [
            { emoji: '\uD83D\uDC8E', label: 'Match-3 RPG' },
            { emoji: '\uD83C\uDFE1', label: 'Idle Town' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-051',
        title: 'Sigilborn',
        description: "A fantasy gacha auto-battler in three.js with toon shading. Claim the shattered Sigil Throne as the Overlord \u2014 built in a deep character creator \u2014 and summon heroes who are each procedurally generated: ten races, twelve classes, five elements, rarity from Common to Mythic, rolled stats with a grade, traits, a skill kit and a full chibi 3D look, with a one-in-fifty Radiant variant. Summon with pity and a weekly featured pair, then fight turn-gauge (ATB) battles on auto or by hand, with Overlord spells, element advantage and 20 status effects. Push eight campaign regions and their bosses, farm elemental Rifts, climb the Endless Spire with roguelite blessings, and duel rival Overlords in the Arena. Gear up with six-slot Sigilstones (12 sets, random substats, risky +15 enhancing, reforging, crafting). Between fights your floating citadel works on its own: the Treasury, Training Grounds, a diggable Mine with idle miners, a real-time Farm and Kitchen, a Forge, an expedition board, daily quests, a rotating Market and a Fortune Wheel. Every model, face, icon and sound is generated in code.",
        icon: '\u2728',
        folder: 'game-051',
        version: '1.0.1',
        cssClass: 'sigilborn',
        genre: 'strategy',
        tags: [
            { emoji: '\uD83C\uDFB2', label: 'Gacha' },
            { emoji: '\u2694\uFE0F', label: 'Auto Battler' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-052',
        title: 'Nightline',
        description: "A lo-fi synthwave night drive through an endless, rain-soaked, neon-noir city, in three.js. No goals and nothing to crash into: set a cruise speed, change lanes (the blinker waits for a gap), and let the city slide past \u2014 downtown towers hung with neon and animated billboards, a paper-lantern night market, an elevated skyway nineteen metres above the lit grid, a harbour of cranes and black water, dense residential heights. Every kilometre or so there is somewhere to pull over: a noodle bar, an all-night diner, a charging station, a skyway overlook, a konbini, a record shop, an arcade, a motel, a laundromat, a pier. Park, sit in the rain while a few lines of description drift past, order a bowl or play one credit, then drive on. Wet streets reflect every sign and tail light, spinners cross the sky, a patrol spinner sweeps its searchlight, steam rises from the manholes, and the whole thing is rendered at 240 lines with dithering and scanlines. Three generative radio stations \u2014 synthwave, lo-fi hip-hop and slow analogue ambient \u2014 with invented track names, plus drift mode where the car drives itself, four cameras, photos and a night log. Keyboard or touch.",
        icon: '\uD83C\uDF03',
        folder: 'game-052',
        version: '1.0.2',
        cssClass: 'nightline',
        genre: 'cozy',
        tags: [
            { emoji: '\uD83D\uDE97', label: 'Night Drive' },
            { emoji: '\uD83C\uDF27\uFE0F', label: 'Synthwave' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-053',
        title: 'Legend of the Jade Wyrm',
        description: "A classic BBS-door-style browser RPG that simulates the whole online experience with no server. Every day you get a handful of forest fights in the Gloamwood: hunt creatures (about a hundred, each with its own weapon and death line) for gold and experience, stumble into 24 forest events (fairies, an old man's guessing game, an outhouse, mimics, a toll goblin, standing stones), beat your master at the Proving Yard to level up, and at level 15 seek out the Jade Wyrm \u2014 slay it and you start again at level 1 with a permanent gift and a new title. Hollowmere has it all: weapon and armour shops whose stock changes as you earn respect, a bank with interest, loans and transfers, a healer, the Crooked Antler (drinks and drunkenness, gossip, the bard, flirting with and marrying Willa or Corwin, a room so nobody can kill you in your sleep, a bounty broker), stables, a fortune teller's tent with potions, gardens, the Wyrmslayers' Standing Stone, guilds, a Lodge of deeds, the Herald, the Hall of Heroes and raven mail. Die and you wander the Pale Shore, tormenting souls for the Ferryman's favour. The server is simulated: 60 other players with personalities and real-clock schedules log in and out, chat in the square (and answer you), fight, level up, slay the Wyrm, marry, form guilds, place bounties and attack you if you sleep in the fields. Text-first pages with BBS-style colour codes and hotkeys, framed in three.js: an oak header beam with crossed swords and a painted shield, a timber window onto a low-poly village the camera flies around, torches, a sky that follows the game clock, and 3D foes that lunge and fall. Three save slots, export and import, two day-pacing modes, phone-friendly.",
        icon: '\uD83D\uDC09',
        folder: 'game-053',
        version: '1.0.1',
        cssClass: 'jadewyrm',
        genre: 'rpg',
        tags: [
            { emoji: '\uD83D\uDCDC', label: 'Text RPG' },
            { emoji: '\uD83D\uDC65', label: 'Simulated MMO' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-054',
        title: 'Pale Engine',
        description: "A fast, retro first-person shooter in three.js, set on Io in 2291. The Hadal Consortium's deep-mantle station has gone silent, its Pale Engine drilled through the bottom of everything, and you are the last Warden standing \u2014 with the station AI VESPER in your ear and its own reasons for wanting you at the bottom. Ten levels across three episodes (Tartarus Station, the Sulfur Deep, the Underneath) are generated from a seed: rooms, stairs, lava pits, crates and courtyards from per-cell heights, blue, yellow and red keycard doors, secret walls, exploding barrels, ambushes that teleport in, data terminals that tell the story, and a validator that plays every level before you do. Every run rolls its own monster species \u2014 names, colours, horns, eyes, voices \u2014 across ten archetypes that sight, hear, chase, infight, stagger and get executed, plus three guardians: Overseer Kell's mech, the Furnace Mother and the Archon on the Pale Throne, who shields itself with Engine pylons. Nine weapons from the Arc Blade and a self-charging pistol to the Twin Reaper, the Rail Driver and the Singularity Cannon, modelled in code with working pumps and break-actions; Berserk, Overdrive, Haste, an inverted-colour Aegis Field, a Phase Cloak and a Hazard Suit. Baked lightmaps plus live muzzle-flash light, bump-mapped procedural textures, four skies, bloom and a post pass for every powerup, a generative industrial-metal score, an automap, a helmet portrait that bleeds, intermission tallies with par times, and Endless Descent after the credits. Mouse and keyboard, or full touch controls.",
        icon: '\uD83D\uDD25',
        folder: 'game-054',
        version: '1.0.2',
        cssClass: 'pale-engine',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDD2B', label: 'FPS' },
            { emoji: '\uD83D\uDC79', label: 'Procedural Demons' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-055',
        title: 'Rotorstorm',
        description: "A top-down helicopter bullet-hell shooter in vanilla JavaScript and hand-written WebGL2, with no libraries and no asset files. It is 2061 on the Shattered Coast: MERIDIAN, the AI built to steer storms away from the cities, has started steering them at them, and you fly the AH-77 Kestrel, the last experimental gunship of Task Force HALYARD. Six operations over procedural terrain (an archipelago at dawn, a monsoon jungle river, a sandstorm highway, a breaking ice shelf, a neon city at midnight under a superstorm, and a volcano that ends on MERIDIAN's own platform) are written as you fly by a director that sends drones, jets, gunships, bombers, carriers, mines, tanks, flak, SAM sites, gunboats, icebreakers and fuel convoys where the ground suits them, with elite storm-charged waves, a Warhawk mid-boss, salvage caches and stranded civilians to winch up. Six multi-phase bosses fight with named spell cards: the dreadnought Tidewarden, the walker Mantis and its laser scythes, a burrowing Sandwyrm, the Bastion behind orbiting shield plates and frost bullets that stop and re-aim, the crowned gunship Seraph flown by your captured wingman Ash, and MERIDIAN's core, with Ash on your wing for the last phase. Graze bullets to charge Overdrive, wipe the screen with a Thunderclap EMP, chain kills for a multiplier, and spend salvage in the hangar on a 28-node skill tree: a fan-spread chin gun, an Ion Lance, homing missiles, rocket pods, wingman drones, an Arc Caster, armour, a deflector, Phoenix Protocol and Storm Breaker. Terrain baked by shaders with animated water and lava, craters and tank treads stamped into the ground, falling wrecks, layered explosions, shockwaves, HDR bloom, weather, a night searchlight, a generative soundtrack per operation, radio portraits, an ending shaped by the survivors you saved, the endless Stormfront mode, and touch controls built for phones.",
        icon: '🚁',
        folder: 'game-055',
        version: '1.0.2',
        cssClass: 'rotorstorm',
        genre: 'arcade',
        tags: [
            { emoji: '🚁', label: 'Helicopter Shmup' },
            { emoji: '💥', label: 'Bullet Hell' },
            { emoji: '✨', label: 'Vanilla WebGL2' }
        ]
    },
    {
        id: 'game-056',
        title: 'Keepfire',
        description: "A lane-based castle defence with an incremental heart, in three.js. Emberhold is the last keep in Aldmere and starts as one squat tower with a single archer on it; waves of procedurally generated fantasy monsters march in from the right along five lanes. Every kill pays gold, spent mid-wave on a party you place on the tower platforms or out in the bailey (archers, gold-brewing alchemists, knights and palisades, pyromancers throwing fireballs, a frost witch, dwarf bombardiers lobbing exploding barrels, clerics, a ballista, a druid that roots foes in thorns, and a storm caller whose lightning leaps between lanes), each levelling to 10 with perks. Grow the castle itself: towers rise floor by floor, walls go from logs to banded stone, the bailey widens, and the Forge, Treasury, Spiked Ramparts and the Keepfire beacon (a firestorm down a whole lane) appear. Tap falling embers for gold and glowing orbs for powerups (meteor, frost nova, thunderstorm, rally horn, arrow rain, earthquake), and pick one of three procedurally generated relics after every wave. Six regions (meadows, fens, a volcanic pass, frozen wastes, a necropolis and Dragonspire) each end in a boss: a warg king, the Mire Mother, Warlord Skarn, the Rime Colossus, Morvane the Lich and Vael the Black Sun, then the endless Long Night. Every monster species is rolled per run (bodies, colours, horns, weapons, names) with elite affixes; lose a wave and you keep the gold for a retry, or Rekindle for Embers that buy permanent upgrades. Generative medieval music, mouse, keyboard or touch, portrait or landscape.",
        icon: '\uD83C\uDFF0',
        folder: 'game-056',
        version: '1.0.2',
        cssClass: 'keepfire',
        genre: 'strategy',
        tags: [
            { emoji: '\uD83C\uDFF0', label: 'Castle Defence' },
            { emoji: '\uD83D\uDCC8', label: 'Incremental' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-057',
        title: 'Hivebreaker',
        description: "A room-clearing sci-fi twin-stick shooter in three.js. Fort Kessler, a black-site base under the ice of Erebus, has gone silent, and the President's daughter Ellie Calder is somewhere below. You are Warden, one Colonial Marine with a pulse rifle and a flashlight, going down through five procedurally generated sectors (Hangar Deck, Barracks & Armory, Bio-Research Labs, Reactor Core and the Hive). Doors seal when you enter a room and the bug-like Brood pours out of the vents in waves and swarms of hundreds: skitters, lunging drones, acid spitters, bloaters, burrowers, armoured brutes, infested soldiers, wasps, cloaked stalkers and brood sacs, with glowing alphas. Dodge-roll through bullet patterns, throw grenades, erase bullets with the Shock Pulse, and carry four of nine guns (pulse rifle, scattergun, flamethrower, smartgun, arc caster, rail lance, grenade launcher, minigun, plasma cannon) upgraded to Mk III with Mod Chips. Timed power-ups, a supply depot, med bays, data logs that tell the story, and a field upgrade after every boss: the Ravager, the Goliath walker, Specimen Zero, the Magma Widow and the Brood Mother. Then cut Ellie free and run for the dropship before the base self-destructs. Shaders everywhere (procedural deck plates and hive creep, a baked lightmap, flashlight shadows, GPU particles, fireballs, bloom), a generative synth score, Horde Mode, mouse and keyboard, gamepad or touch twin-sticks.",
        icon: '\uD83D\uDC1C',
        folder: 'game-057',
        version: '1.0.2',
        cssClass: 'hivebreaker',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDD2B', label: 'Twin-stick' },
            { emoji: '\uD83D\uDC1C', label: 'Swarms' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-058',
        title: 'Bumble Basket',
        description: "A light, cosy fruit-picking puzzle in three.js with a new kind of matching: drag a little bumblebee along a trail from fruit to fruit, where every hop only has to share something with the fruit before it — the same kind, colour, size or family. So a trail wanders like a word ladder: a red apple to a green apple, to a lime, to a lemon, to a banana. The bee starts out sensing only kind, and each of the four gardens (Sunny Orchard, Berry Patch, Giant's Garden, Tropic Tops) ends in a Set level that teaches it a new sense, while more kinds, colours and sizes of fruit crowd onto the blanket. Matching fruit pours into a jar for each sense; a full set earns a power-up — the Honey Dipper, Paint Pollen, the Buzz Bomb and Rainbow Wings. Trails of seven grow golden fruit that links to anything; leaf piles and frosted fruit get in the way. Thirty levels, an endless Picnic mode, and a Fruit Album with 81 stamps to collect. Sixteen kinds of chubby fruit with faces, all built in code, on a gingham blanket in a meadow, with plucky generative music. Nothing is timed and running out of moves offers five more for free. Touch or mouse, portrait or landscape.",
        icon: '🐝',
        folder: 'game-058',
        version: '1.1.1',
        cssClass: 'bumble-basket',
        genre: 'puzzle',
        tags: [
            { emoji: '🍓', label: 'Trait chains' },
            { emoji: '🐝', label: 'Casual' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-059',
        title: 'Sister Circuit',
        description: "A neon side-scrolling arcade beat-'em-up in three.js with no asset files. Port Solace, 2089: Aurex Dynamics owns the city and has taken Juno Vega's little sister Mika, the one mind that fits its VANTA neural-link program. Juno steals the VANTA-7 prototype combat suit, whose sarcastic AI ECHO turns out to have been trained on Mika's own brain scans, and fights north to the Aurex Spire through seven stages: rainy Neon Row, the Line 9 maglev (inside and on the roof, ducking signal gantries), the Lantern Market and its rooftops, the Ironwharf docks (forklifts, steam vents), Aurex Biolabs behind laser gates, an express elevator up the Spire, and the Zenith penthouse at dawn. A real 3D street drawn into a 240-pixel render target with bloom and scanlines, and every fighter is pixel art generated from a 2D skeleton rig with palette swaps. A deep move list: four-hit chains, launchers and juggles, backfists, dash knees, flying kicks and dive stomps, grabs with knees, throws, suplexes and vaults, pickup pipes, katanas, shock batons and knives, plus suit specials (Arc Burst, Rail Dash, Meteor Drop) and an Overdrive meter. Eleven enemy types with crowd AI that flanks and takes turns (punks, knife throwers, bruisers that charge and grab, shield guards, gunners, kunoichi that dodge, pouncing rippers, synth troopers that block, acid-spitting husks, drones, tick mines) and seven bosses with phase changes: Jackhammer Malone, Viper and her mirages, Kuroda the Oni and his counter stance, the Bulwark mech, Specimen G-7, Mika herself under neural control, and CEO Magnus Hale with his Ascendant exo-frame, with Mika fighting at your side. Story with portraits and a full ending, a safehouse to upgrade the suit between stages, ranks, continues, three difficulties, Arcade, Boss Rush, Survival and playable Mika to unlock, generative synthwave per stage, and touch controls for phones.",
        icon: '\uD83D\uDC4A',
        folder: 'game-059',
        version: '1.0.3',
        cssClass: 'sister-circuit',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDC4A', label: "Beat 'em up" },
            { emoji: '\uD83C\uDF03', label: 'Cyberpunk' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-060',
        title: 'BRICKVADERS',
        description: "A brick-breaker meets a fixed-screen alien shooter in a 1983 arcade cabinet, in three.js with no asset files. The Brick Armada, aliens built out of living bricks, marches down on Earth in formation, and you fly the STRIKER: half brick-breaker paddle, half laser base. Bounce the plasma ball into the formation, shoot lasers between bounces, chain hits for up to x5 and catch falling power-up capsules (Laser, Expand, Catch, Multi-ball, Fireball, Slow, Barrier, Nova Bomb, 1UP). Everything is a voxel pixel drawn into a 240x320 vertical monitor with bloom, phosphor trails and a curved CRT, so invaders shed pixels as you hit them, every kill bursts into tumbling cubes that fly at the glass, and each wave assembles itself from flying bricks. The march is the bassline and speeds up as the formation thins. Nine invader types (tanks that crater your shields, splitters, mirrors that bounce lasers back, builders that lay new bricks, swooping divers, and captors whose tractor beams steal your ball), rainbow, silver, gold, TNT and prize bricks, erodible shields, drifting asteroids and the mystery ship. Five sectors (the Moon, a neon nebula, an asteroid belt, a synthwave Synth City and the inside of the mothership) with five giant brick bosses to dig through to their glowing cores: King Krabbo, the Saucerator, Rockjaw, the Phantom Queen and the Overmind. bonus challenge stages, an attract mode with a demo, high scores with initials, CADET and ARCADE modes, continues, endless loops, and a touch control deck with a spinner pad for phones.",
        icon: '\uD83D\uDC7E',
        folder: 'game-060',
        version: '1.0.2',
        cssClass: 'brickvaders',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDC7E', label: 'Arcade' },
            { emoji: '\uD83E\uDDF1', label: 'brick-breaker' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-061',
        title: 'STARWRIGHT',
        description: "A procedurally generated space sim in three.js with no asset files: 230 star systems, planets, asteroid belts, stations, ships, eight alien species (with faces, languages, tastes and grudges) and their missions all grow from one seed you can type in and share. You are a newly licensed Wright with a tiny skiff and a derelict outpost called Hearth. Fly in third person, cut asteroids with a mining beam, scoop fuel from stars and Helium-3 from gas giants, scan planets for survey data, salvage derelicts and study anomalies. Trade at alien stations whose prices react to what you sell, take procedural missions (deliveries, bounties, surveys, salvage, raider nests, envoys), and fight off Reaver raiders and the hostile Swarm. Bring it home to build Hearth module by module (refinery, shipyard, research lab, fabricator, drones, hydroponics, trade depot, defences, warp beacon) and watch the station grow; upgrade your procedurally generated ship through five hull classes and eleven components, including the warp drive that opens the galaxy. Cruise autopilot, a 3D radar scanner, galaxy and system maps, a generative score, and an eleven-chapter story about the Lattice Signal at the galactic core. Keyboard and mouse, gamepad or touch.",
        icon: '\uD83D\uDE80',
        folder: 'game-061',
        version: '1.0.2',
        cssClass: 'starwright',
        genre: 'strategy',
        tags: [
            { emoji: '\uD83D\uDE80', label: 'Space sim' },
            { emoji: '\u26CF\uFE0F', label: 'Mine & build' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-062',
        title: 'Rotten to the Core',
        description: "A light, silly loot-driven action RPG with fruit, in three.js with no asset files. Something rotten has crawled up from under the town: grow a fruit hero (sixteen fruits, colours, eyes, mouths and twelve hats) as a Melon Knight, Seed Ranger or Citromancer, take a butter knife down the cellar stairs and squash your way through twelve procedurally generated levels in three acts (the Root Cellar, the sticky Jam Catacombs and the Rotten Core with its rivers of boiling fruit punch) to Durian the Diabolical. Click to walk and whack, eighteen skills (Big Slice, Blender, Pip Spray, Peel Trap, Raisin Rain, Brain Freeze, Chain Lime-ning, Melon Meteor…), fourteen kinds of rotten fruit and pests with their own tricks (shamans that revive their friends, worms in bowler hats, exploding tomatoes, mimic pies) plus champion and named elites, and three bosses: The Juicer, Mangophisto the Chutney Lord and Durian. Everything bursts into juice that stays on the floor. Loot is kitchenware in four rarities up to Golden uniques; Health is Freshness, mana is Juice, gold is Sugar and town portals are pies. a candy cane sage identifies your loot; Granny Smith heals, Grapeswold forges, Olivia sells magic, Kiwirt sells mystery smoothies. Six quests, waypoints, a stash, three difficulties, fog of war, an automap, generative music and gibberish-talking townsfolk. Mouse and keyboard or touch.",
        icon: '\uD83C\uDF4E',
        folder: 'game-062',
        version: '1.0.4',
        cssClass: 'rotten-to-the-core',
        genre: 'dungeon',
        tags: [
            { emoji: '\uD83C\uDF53', label: 'Action RPG' },
            { emoji: '\uD83D\uDDE1\uFE0F', label: 'Loot' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-063',
        title: 'Tee & Sorcery',
        description: "A fantasy golf RPG in three.js with no asset files. Lord Bogey, a sorcerer who never once made par, shatters the Golden Tee and curses every hole in Fairhaven; Pip, a clumsy caddie who pulled a talking sand wedge called Wedgewick out of a stone, sets off to win back the five Tee Shards. Twenty holes in five storybook realms, each playing differently: Meadowmere's windmill and spring mushrooms, the Sandsea's quicksand, island greens and strong winds, Frostpeak's sheet ice and frozen lake, Cinder Caldera's lava rivers and geysers that fling the ball skywards, and the Sky Citadel's floating islands over the void. Real 3D golf with a three-press swing meter, four clubs, wind, backspin, bounces and rolls, PERFECT strikes, hooks and slices, a preview arc and an overhead view. Every realm ends in a boss hole where the cup is sealed until you beat the boss with your ball: Grubbins the Gopher King, the sandworm Duneborn, Big Frosty behind his ice walls, the two-headed ogre Double Bogey on his ledge, and Lord Bogey, who becomes the three-headed Triple Bogey. Bonk slimes, scarabs, penguin knights, imps and wisps for XP; roll through coins, gems and mana orbs; level up and spend stat points on Power, Control, Luck and Magic; buy club sets, balls and charms at Old Man Eagle's Pro Shop; cast Mulligan, Gust Ward, Fireball, Frost Step and Seeker; and use Rocket Tees, Sticky, Spring and Ghost balls. Chibi characters with painted faces and toon outlines, a storybook terrain shader with mown stripes and inked edges, a floating-island world map with tilt-shift, a short funny story with rendered portraits, procedural music for every realm, and touch controls for phones.",
        icon: '\u26F3',
        folder: 'game-063',
        version: '1.0.3',
        cssClass: 'tee-sorcery',
        genre: 'rpg',
        tags: [
            { emoji: '\u26F3', label: 'Golf' },
            { emoji: '\uD83E\uDDD9', label: 'Fantasy RPG' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-064',
        title: "Kraken's Gambit",
        description: "Chess on the high seas, in three.js with no asset files, where the sea plays too. The Royal Navy and the Pirates fight with procedurally modelled, cel-shaded fleets: Dinghies for pawns, seahorse-prowed Longships for knights, Schooners for bishops, Lighthouses on rocky islets for rooks, a two-deck Man-o'-War for the queen and a crowned Flagship for the king, on a chequered patch of toon sea framed by a rope-and-piling dock. The chess is exact (castling, en passant, promotion, every draw rule) against five AI captains from Cabin Boy to Captain, or a friend on the same screen. Between moves the sea may act: the Kraken drags a ship under, a mermaid lures one away, a storm drives every ship a square downwind, a whirlpool spins a ring of them, dolphins push a pawn (sometimes all the way to promotion), a ghost ship scatters a rank, salvage divers raise a sunk piece, and a sea serpent swaps two ships. Pick the sea state from Mirror Calm to Tempest and switch events on or off. The sea is wild but fair: it never takes a Flagship, never leaves a side illegally in check, and never ends the game by itself. Cannon fire, sinking ships, a squeezebox shanty, undo, hints, autosave, mouse, touch or keyboard.",
        icon: '\uD83D\uDC19',
        folder: 'game-064',
        version: '1.0.2',
        cssClass: 'krakens-gambit',
        genre: 'strategy',
        tags: [
            { emoji: '\u265F\uFE0F', label: 'Chess' },
            { emoji: '\uD83C\uDFF4\u200D\u2620\uFE0F', label: 'Pirates' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-065',
        title: 'Worldroot',
        description: "An idle clicker in a magical forest, in three.js with no asset files. A seed of light lies in a sleeping clearing: touch it to gather motes, and grow it, level by level, from a sprout into the World Tree. The tree is one procedural model that really grows: trunk, limbs, roots and canopy appear on their own schedules, the bark is veined with pulsing light, and the camera pulls back as it towers over the forest. Twelve kinds of spirit gather motes for you, and each lives in the clearing as you buy it: swarms of fireflies, rings of glowcaps, dew sprites, lantern moths, fox spirits with foxfire tails, moonwells with beams of light, a rune henge, walking treants, white stags, the aurora, a dancing dryad court and orbiting star seeds. 143 upgrades (tier, synergy, click, radiance, wisp and sap), milestones every fifty owned, golden wisps to catch for frenzies and lucky gifts, five spells powered by sap, four seasons that change the bonuses and the whole palette (spring blossom, autumn gold, winter snow), 138 achievements, a heartwood rebirth layer with thirteen lasting gifts including automation, six trials with permanent rewards, and the nine Norse realms to bind to the World Tree as floating islands. Around it all, the Wilds: spirit kinship, expeditions into the Deepwood, 24 relics in four sets, a moonpetal garden, rotating whispers, an amber peddler with spark colours, fourteen tiered badges, 28 titles, 97 feats and a codex of spirit lore. Offline progress (automation keeps working while you sleep), a generative ambient score, save export, and touch controls for phones.",
        icon: '\uD83C\uDF33',
        folder: 'game-065',
        version: '1.2.3',
        cssClass: 'worldroot',
        genre: 'cozy',
        tags: [
            { emoji: '\uD83D\uDCA4', label: 'Idle' },
            { emoji: '\u2728', label: 'Incremental' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-066',
        title: 'Scrapwright',
        description: "A steampunk COM-bot adventure in three.js with no asset files. On Midden, the junk planet where the galaxy dumps its dead starships, a scrap kid from Cinderwick finds, repairs, builds and evolves COM-bots (Companion Mechanoids): 250 of them in 126 lines across 16 types, each assembled from procedural parts (boiler drums, treads, spider legs, hover jets, saw arms, smokestacks, dish antennas) in its own palette. Evolving installs new parts, a new trait and the techniques those parts bring. Catch wild bots with Reboot Spikes, weld dormant wrecks back to life in a timing minigame, or build them from blueprints at the workbench. Turn-based battles with 170 techniques, statuses, atmospheres and traits, against 79 trainers, eight Forgemasters, the Rust Syndicate, the Furnace Four and Champion Vex, across 64 maps of scrap drifts, crashed ships, a refinery, frozen wrecks, a sky station and an airship. Win the championship and the Starward Ticket off-world. Bloom, sepia grade, heat haze, a gear-iris wipe, synthesised music, autosave, keyboard or touch.",
        icon: '\uD83E\uDD16',
        folder: 'game-066',
        version: '1.0.4',
        cssClass: 'scrapwright',
        genre: 'rpg',
        tags: [
            { emoji: '\u2699\uFE0F', label: 'Steampunk' },
            { emoji: '\uD83E\uDD16', label: 'Robots' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-067',
        title: 'Tootle Isles',
        description: "A cozy toy-train sandbox in three.js with no asset files, and everything unlocked. Choose one of eight islands (Sunny Cove, Pine Peaks, Twin Isles, Coral Ring, Blossom Bay, Maple Hollow, Snowdrop Isle or a Big Baseplate), each reshaped by a seed, and start blank or with a little town and a train already running. Drag to lay track: curves, crossings and switches come from the shape you draw, track over water becomes a bridge and track through a hill becomes a tunnel. Add station platforms and the residents of every home walk over, wait and climb aboard. Design your own trains in the Workshop (steam, little tank engine with a friendly face, diesel, bullet train or tram, and up to ten coaches, boxcars, tankers, log cars, sheep wagons, ice cream cars, circus cars and more, in sixteen toy colours) and keep them in a Train Shed shared by every island. Build from 80 pieces: homes, shops, a town hall, a fire station, a castle, a Ferris wheel, a carousel, a windmill, a lighthouse, farms, trees, boats and a friendly whale. Trains never crash: they brake for each other, stop at stations and shunt out of dead ends. Tap anything: trains toot, people wave, sheep baa, windmills whirl, points switch. Ride along in the driver's view, change the time of day, collect stickers, undo anything, save as many islands as you like with thumbnails and share codes. A studded baseplate, chunky bricks, little toy people, cotton-wool steam, a shore-foam sea, snow, petals and falling leaves, night lamps and fireflies, tilt-shift, synthesised music and touch controls for phones.",
        icon: '\uD83D\uDE82',
        folder: 'game-067',
        version: '1.0.3',
        cssClass: 'tootle-isles',
        genre: 'cozy',
        tags: [
            { emoji: '\uD83D\uDE82', label: 'Trains' },
            { emoji: '\uD83C\uDFDD\uFE0F', label: 'Sandbox' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-068',
        title: 'Haven Road',
        description: "A tower defense turned around: you heal the people instead of hurting the monsters. The dead have taken the valley and the living are walking out of it, hurt, down a winding road to the Haven. Build aid stations beside the road: a Medic Tent bandages wounds and revives the collapsed, a Remedy Lab cures the blight, a Field Kitchen feeds the starving and gives temporary health, a Warming Fire drives out the cold, a Splint Post sets broken legs, a Song Circle calms fear and builds courage, a Stretcher Crew carries the fallen, Lantern Posts slow the dead and a Signal Bell lures them away. Twelve procedurally generated roads in three acts (autumn Maple Hollow, snowy Frostford, rainy Lantern City at night), five kinds of dead, families, elders, children and handcarts. Everyone who arrives thriving joins the volunteers, and in the three boss levels they walk back out to fight with the cure: firefighters' hoses, herb bombs, floodlights and lullabies turn the dead back into people, who walk home and join them. Letters from the people you saved, written about the care they got; a journal that remembers every name; an endless Open Road. Three.js with no asset files, synthesised hopeful music, and touch controls for phones.",
        icon: '\uD83C\uDFEE',
        folder: 'game-068',
        version: '1.0.1',
        cssClass: 'haven-road',
        genre: 'strategy',
        tags: [
            { emoji: '\uD83C\uDFE5', label: 'Healing' },
            { emoji: '\uD83D\uDDFC', label: 'Tower Defense' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-069',
        title: 'Dirt Crown',
        description: "A dirt-track racing RPG in three.js with no asset files. Grandpa Gus pulls a tarp off his first racer, the Bucket: a tiny, primer-grey off-roader without a single feature. Win races for coins and bolt on parts that all show on the car (exhausts, a hood scoop, a supercharger, wings, bigger tyres on better rims, coil springs, a bull bar, a roll cage, a light bar, riveted armour and nitro bottles), across six upgrade lines and a paint shop with liveries and race numbers. Race in third person on 20 tracks in seven places: farm ovals on Dustwater Flats, misty logging roads in Pinecrest Woods, big jumps in Redrock Canyon at sunset, lantern-lit mud and water in Gatorback Bayou, snow and sheet ice on Frostbite Pass, stadium supercross under the Thunderdome's floodlights, and the Crown Run on Ravenwood Mesa, with figure eights that cross on bridges. Sliding dirt physics, drifts that fill your nitro, tabletops, kickers and whoops, mud, water, gravel, sand, ice and oil, slipstreams, and computer drivers that pass. 26 events (races, eliminations, time trials and duels), six champions to beat, and a story: Ravenwood Motors has bought every track in the county, and whoever wins the Dirt Crown sets the rules. Face your rival Colt Ravenwood in the ultimate race. Painted portraits, a county map, bloom and colour grading, a synthesised engine and score, autosave, keyboard, gamepad or touch.",
        icon: '\uD83C\uDFC1',
        folder: 'game-069',
        version: '1.0.4',
        cssClass: 'dirt-crown',
        genre: 'rpg',
        tags: [
            { emoji: '\uD83C\uDFCE\uFE0F', label: 'Racing' },
            { emoji: '\uD83D\uDD27', label: 'Upgrades' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-070',
        title: 'PHOSPHOR PATROL',
        description: "A 1982 vector-monitor side-scrolling planet-defence shooter in three.js with no asset files, with splitting meteor storms and diving dart squadrons. The Reapers are harvesting the colony world Lumen: snatchers grab colonists and carry them up, and one that reaches the top of the sky becomes a ravager. Fly the SENTRY around a planet eight screens wide that wraps at its ends, with inertia, an instant turnaround, a long-range scanner, lasers, smart bombs and hyperspace. Shoot a snatcher to drop its colonist, catch them in the air and fly them down to the ground; lose every colonist and the planet explodes and you fight on in open space until it's rebuilt. Nine kinds of Reaper (snatchers, ravagers, minelayers and their mines, tumbling wireframe hives that burst into stingers, hunters that come if you dawdle, diving dart squadrons and meteors that split in two), fifteen attack waves per loop and three bosses: the Harvester, a ring saucer with a tractor beam; the Leviathan, a segmented serpent; and the Overseer, an eye in a cage of shield plates with a sweeping beam. Everything is drawn as glowing beams by one instanced shader, with phosphor persistence, bloom and curved glass; explosions throw the destroyed shape's own lines at the screen. A thump-thump heartbeat that speeds up as the wave goes on, attract mode with a bot demo, high scores with initials, CADET and ARCADE modes, continues, endless loops, gamepads and a touch deck with a flight stick.",
        icon: '\uD83D\uDE80',
        folder: 'game-070',
        version: '1.0.1',
        cssClass: 'phosphor-patrol',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDD79\uFE0F', label: 'Arcade' },
            { emoji: '\u2728', label: 'Vector' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-071',
        title: 'FROSTMARCH',
        description: "An open-world fantasy RPG in three.js with no asset files: Saga of the Stormsworn. A courier carrying a sealed letter reaches Hollowmere Keep on the night the dead walk out of the barrows and a black dragon splits the sky; struck by its lightning, you live, scarred with the shapes of the storm. Explore a frozen province three kilometres across, with five towns, villages, forts, barrows, caves, mines, clockwork ruins, totems and sigil stones, under a sky with weather, auroras and a full day and night. Trace the Storm Sigils (gale, stride, embers, rime, earthbind, stillness, veil) with rings learned from the stones, and absorb the embers of the dragons you kill. Fight with swords, axes, maces, bows, shields and four schools of magic; sneak, pick locks and pockets; forge, hone, smelt and tan; brew potions by discovering ingredients; inscribe runes with creature essences. Eleven main quests to the Eye of the Storm with a choice on Hrimgard's summit, guild lines for the Hunters' Lodge, the Frostspire Academy and the Lampless, town quests, bounties, a house to buy, followers, guards and fines, fast travel, books to read. Twenty-one generated dungeon levels with traps, star-dial puzzles and bosses. Skinned procedural characters, beasts and dragons, PBR terrain, water, grass and forests, bloom and god rays; a synthesised score and ambience; saves, keyboard, gamepad or touch.",
        icon: '\uD83D\uDC09',
        folder: 'game-071',
        version: '1.0.8',
        cssClass: 'frostmarch',
        genre: 'rpg',
        tags: [
            { emoji: '\u2694\uFE0F', label: 'Open world' },
            { emoji: '\uD83D\uDC09', label: 'Dragons' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-072',
        title: 'Frosty Fling',
        description: "A Christmas launch arcade game in vanilla HTML, CSS and JavaScript with Three.js r128. Build a procedural snowman, pull back the slingshot and fling through a toy-box winter village, timing the power needle for a perfect launch. Slam mid-air, bounce through gifts and candy canes, chase distance and coins, buy upgrades, and drop into Snowball Bonanza bonus rounds with arrow-key, drag or touch controls. Procedural snowman forms, props, characters, sky, aurora, mountains, biomes, particles, synthesized audio, pause, upgrades, saves and phone-friendly input are bundled into a single playable HTML file, with the readable source kept in src/.",
        icon: '\u26C4',
        folder: 'game-072',
        version: '1.0.2',
        cssClass: 'frosty-fling',
        genre: 'arcade',
        tags: [
            { emoji: '\u26C4', label: 'Snowman' },
            { emoji: '\uD83C\uDF84', label: 'Christmas' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-073',
        title: 'RUNEBORE',
        description: "A high-fantasy dig-and-upgrade mining game in three.js with no asset files: The Delve of Old Thimble. In the hill-town of Emberwick you inherit your vanished grandmother's digging automaton, a brass barrel on treads with an auger for a nose and a cracked rune-core for a heart. Drill down through six strata (the Rootloam, the Greystone Halls, the Glimmerdeep, sunken Kharadun, the Emberdeep and the Gloam), manage aether and hull, dodge bogwind, falling boulders, magma, heat and gloam-wisps, sell ore and finds, and upgrade seven lines at the Forge. Seven relics lie in dwarven vaults: each slots into Thimble's heartcore, wakes a power (ore-sight, featherfall, a faster auger, a bigger hold, heat immunity, self-repair, a star-iron lance) and restores a memory, until you learn who is really inside the automaton. An eleven-chapter story with painted portraits, a rival to rescue, Guild contracts, waystones, a codex, the Gloamwyrm to free at the root of the world and an ending you choose. Procedural tiles, models, music and sound; saves; keyboard, gamepad or touch.",
        icon: '\u26CF\uFE0F',
        folder: 'game-073',
        version: '1.0.6',
        cssClass: 'runebore',
        genre: 'story',
        tags: [
            { emoji: '\u26CF\uFE0F', label: 'Digging' },
            { emoji: '\uD83D\uDC8E', label: 'Relics' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-074',
        title: 'CINDERWING',
        description: "A horizontal side-scrolling shoot-'em-up in three.js with no asset files: An Angel's Ascent from the Pit. When the war in Heaven ended, the last morning star fell into the Pit, and in the ashes a young angel with white wings opened his eyes. Guided by Vesper, a fallen angel in chains, Cael learns to fight his way up through seven circles of Hell to his true home. Win the Halo from the demons' reliquaries: it rides in front of you, swallows bullets and burns what it touches, and you can cast it ahead or call it home to your front or back. Hold to charge the Radiance beam, sing the Halo red, blue or gold, gather Wings, Echoes, Seeker Feathers and the Aegis, and break whole squadrons for their relics. Seven fixed, learnable circles (a lava sea, an orchard of bones, a weeping foundry, the drowned choir of the Styx, a living labyrinth, the frozen betrayal and the gate of dawn) with lava geysers, crushers, bone gates and flesh walls, and seven wardens from Gorrmaw to Malphas, Lord of the Pit. A staged 3D story between circles, three trials, checkpoints and continues. Procedural models, skies, terrain, shaders, bloom, music and sound; keyboard, gamepad or touch.",
        icon: '🕊️',
        folder: 'game-074',
        version: '1.0.3',
        cssClass: 'cinderwing',
        genre: 'arcade',
        tags: [
            { emoji: '🚀', label: 'Shmup' },
            { emoji: '👼', label: 'Angel' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-075',
        title: 'CHROME CHALICE',
        description: "A top-down fetch-quest maze adventure reimagined as a 1988 synthwave coin-op, in vanilla JavaScript with no asset files: Quest of the Neon Square. CHROMAGON, a dragon of liquid metal, has stolen the Chrome Chalice that keeps the sun rising over the Grid, and SQUIRE, a square of light, must carry it home through six realms. The rules are simple: carry one thing at a time, held where you touched it; keys open castles; the sword slays dragons; the magnet pulls things through walls; the bridge crosses what you can't; a dragon that catches you swallows you whole; and BYTE the bat swaps what it carries for what you hold. A decade of arcade games is added on top: score, lives, credits, continues, high scores with initials and an attract mode with a bot-played demo; a sword slash and an invulnerable dash; six dragons with health, fire and ice breath, lunges and twin blinks; the lamp, the crystal shield and plasma charges; dark catacombs, data rivers, laser galleries, teleporters and cracked walls; THE NULL, a hole of static that hunts you through walls if you dawdle; chrome shards, a three-phase boss and a collapsing Citadel to escape. ARCADE and REMIX modes (every REMIX shuffle proved solvable by a planner), NOVICE and EXPERT skill, loops, a Sound Test unlocked by cassettes. The monitor sits in a lit arcade cabinet with a joystick that tilts as you play, in a dark arcade full of other glowing machines; the screen is pixel art at 3× with neon glow, through a hand-written WebGL CRT (curvature, scanlines, bloom, phosphor trails), and every note of the synthwave soundtrack is generated. Keyboard, gamepad, or the cabinet's own stick and buttons on a phone.",
        icon: '\uD83C\uDFC6',
        folder: 'game-075',
        version: '1.0.2',
        cssClass: 'chrome-chalice',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDC09', label: 'Dragons' },
            { emoji: '\uD83D\uDD79\uFE0F', label: 'Arcade' },
            { emoji: '\uD83C\uDF05', label: 'Synthwave' }
        ]
    },
    {
        id: 'game-076',
        title: 'TALEWRIGHT',
        description: "An RPG maker that is also a game, in vanilla HTML, CSS and JavaScript with no asset files: The Atelier of Unwritten Worlds. You are the new apprentice in the workshop where every story was once drafted, and a grey nothing called the Blot has smudged its tools away. Quillon, an old enchanted quill, and Mott, an ink-moth who lives in the lamp, restore them chapter by chapter as you use them on your own project: a pencil and a meadow, then events and Show Text, items and chests, more maps and doors, choices, switches and variables, battles, shops and companions, cutscenes, wandering NPCs, music and the Sprite Forge, and finally the Glyph of Binding, which exports your game as one HTML file that runs anywhere. It is a real editor: a layered tile map with pencil, rectangle, fill, eraser and eyedropper; ten generated tilesets; an event editor with pages, conditions, triggers, movement and 27 commands in a branching tree; a Database of heroes, items, skills, enemies, troops, switches and system settings; quick templates; playtest from anywhere; undo, autosave, download and import. Quests check your real project and what really happens in playtests; you earn Ink, twenty Maker Ranks and forty trophies, and spend Ink at Mott's Emporium on tilesets, monster packs, songs, window skins, Atelier themes and a hat for Quillon. The runtime plays front-view battles, menus, shops and saves, and ships with a sample game, The Lantern of Fernhollow. Story Mode or Free Mode; mouse, keyboard or touch.",
        icon: '\u2712\uFE0F',
        folder: 'game-076',
        version: '1.0.1',
        cssClass: 'talewright',
        genre: 'rpg',
        tags: [
            { emoji: '\uD83D\uDEE0\uFE0F', label: 'Game maker' },
            { emoji: '\uD83D\uDCDC', label: 'Story' },
            { emoji: '\uD83C\uDFF0', label: 'RPG' }
        ]
    },
    {
        id: 'game-077',
        title: 'CUE VICE',
        description: "Stealth action on a pool table, in three.js with no asset files: Miami, 1986. Detective Rico Vega's partner died on a bust somebody sold out, and the trail runs from a Coconut Grove marina to a kingpin called the Shark. Every member of the squad is a round, rolling character: pull back and let go like a cue, and they slide, bank off walls, rebound off neon bumpers and clack into each other with real billiard physics. Time only moves while something rolls, so every shot is also a turn against the patrols. Guards have ray-cast vision cones, suspicion, noise and stealth-game alarm phases (alert, evasion, caution); hit one from behind and he goes down, bank first for style, bowl him into another for a combo, and sink him in the bay or a manhole before his friends find the body. Recruit seven teammates with their own billiard tricks: Rico's second shot, Lola's banking tranquilliser darts, Doc's healing touch, Dex's explosions, Jinx's ghost mode and hacking, Big Tito's three-times-the-mass wrecking ball and Roxy's boombox that makes guards dance. Ten episodes (a marina, a nightclub, a hospital escort where the witness is the object ball, a chop shop, a TV station, the port, a Star Island mansion with a boss in the pool, your own precinct with no alarms allowed, a causeway in live traffic and the Shark's island in a hurricane), a story told over a synthwave causeway with painted portraits and radio chatter, grades, Vice Tapes, a Garage of upgrades and VHS Instant Replay. Procedural characters, cars, palms, neon signs, a synthwave soundtrack and sound; mouse, keyboard, gamepad or touch.",
        icon: '\uD83C\uDFB1',
        folder: 'game-077',
        version: '1.0.2',
        cssClass: 'cue-vice',
        genre: 'story',
        tags: [
            { emoji: '\uD83C\uDFB1', label: 'Billiards' },
            { emoji: '\uD83D\uDD75\uFE0F', label: 'Stealth' },
            { emoji: '\uD83C\uDF34', label: 'Miami 1986' }
        ]
    },
    {
        id: 'game-078',
        title: 'Sugarplum Drop',
        description: "A cozy Christmas merge puzzle with physics, in vanilla JavaScript and Canvas 2D with no asset files. Drop small candies into a glass jar on a snowy night: when two of the same treat touch, they merge into the next one up, and the new one is checked again, so one drop can set off a whole cascade. Peppermints become gumdrops, lollipops and truffles, then gingerbread men, holly wreaths, ornaments, presents, snow globes, gingerbread houses and finally the golden Jingle Bell; two Jingle Bells make a Christmas Miracle. Treats roll, tumble and stack with real disc physics; merges in quick succession make chains; let the pile sit over the candy-cane line for three seconds and the jar is full. An aim guide, a merge ladder that lights up as you go, a bot playing a demo behind the title, saves and a best score, falling snow and twinkling lights, and a music box playing Jingle Bells and We Wish You a Merry Christmas. Every treat, sparkle and note is generated in code; mouse, touch, keyboard or gamepad.",
        icon: '\uD83C\uDF6C',
        folder: 'game-078',
        version: '1.0.2',
        cssClass: 'sugarplum-drop',
        genre: 'puzzle',
        tags: [
            { emoji: '\uD83C\uDF6D', label: 'Merge puzzle' },
            { emoji: '\uD83C\uDF84', label: 'Christmas' },
            { emoji: '\uD83D\uDD8C\uFE0F', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-079',
        title: 'VENDETTA OVERDRIVE',
        description: "An 80s action-movie revenge first-person shooter in the 90s arcade-FPS style, in three.js with no asset files. Neo Angeles, 1987: the Xerxid Hegemony burned the Sunset Strip, and Colonel Jack \"Ironjaw\" Kane died holding it. His daughter Roxy picks up his shotgun and goes through every alien between her and the mothership to find out who killed him. Five procedurally generated levels (neon city streets, a dead shopping mall, hive sewers, the mothership and the brain core) with keycard doors, ambushes and three bosses. Every gun is rolled from a seed: seven archetypes from hand cannons to disc slingers and tesla coils, five makers, rarities from Common to Legendary, parts and fire, shock, cryo and acid elements, with a stat card to compare and a loot beam on the floor. Kick, pipe bombs, a jetpack, combos and one-liners, and a Fury bar for OVERDRIVE: eight seconds of slow motion in which every kill heals you. Fifteen VHS tapes tell the story of what really happened to Jack. Procedural GLSL textures, baked neon lighting, bloom and a VHS filter, gibs that bounce, and a synthwave score; mouse and keyboard, gamepad or touch.",
        icon: '\uD83D\uDCA5',
        folder: 'game-079',
        version: '1.1.2',
        cssClass: 'vendetta-overdrive',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDD2B', label: 'FPS' },
            { emoji: '\uD83C\uDF06', label: '80s action' },
            { emoji: '\uD83C\uDFB2', label: 'Procedural guns' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-080',
        title: 'EMBERLEAF',
        description: "A cozy top-down adventure in vanilla Canvas 2D with no asset files. You are Vellumvale's new magical librarian, and the Lantern Library is empty: its twelve grimoires fled the night it fell and ran a little wild. With Wick, the fire sprite who lives in the hearth, walk a kingdom of 63 hand-planned regions (farms and woods, a castle town, misty moors, snowy peaks, a fishing port, a mouse village, a lake with a sunken archive and floating sky isles), calm the runaway books in gentle turn-based squabbles where nothing is ever hurt and every foe turns back into a book for your shelves, and bring the grimoires home. Each one lends you a power that opens a new part of the world, ability-gated: light for dark caves, wind for fog, warmth for brambles, frost for rivers, swimming, shrinking through mouse doors, vines up cliffs, words for ghostly gates and rune seals, floating over chasms. Twelve dungeons with guardians, shops and inns, eighty people with side quests and overdue books, 48 books to reshelve, and a library that wakes up lamp by lamp as Wick remembers who she used to be.",
        icon: '\uD83D\uDD6F\uFE0F',
        folder: 'game-080',
        version: '1.2.3',
        cssClass: 'emberleaf',
        genre: 'cozy',
        tags: [
            { emoji: '\uD83D\uDCDA', label: 'Cozy adventure' },
            { emoji: '\uD83D\uDDDD\uFE0F', label: 'Exploration' },
            { emoji: '\uD83D\uDD25', label: 'Gentle battles' },
            { emoji: '\uD83D\uDD8C\uFE0F', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-081',
        title: 'Salve & Scale',
        description: "A first-person monster-healer adventure in three.js with no asset files. You run the Lantern Clinic in Gloamhollow, the kingdom under the hills: walk the clinic, greet goblins with thorns in their feet, slimes with curdled cores and skeletons with hexes carved on their ribs, send them to the exam table and look inside them through the Lumen Lens. Treatment is a puzzle with Bumble Basket's trail rules: the patient's silhouette fills with glowing afflictions, and you drag a trail where every hop shares something you can sense — the same form, aura, depth or nature — to purge venoms, mend wounds, dispel hexes and soothe blights before your Focus runs out. Each act teaches a new sense. Between clinic days you ride out on emergency calls to a bramble-choked forest hollow, a drowned crypt, a dragon's forge and the Overlord's citadel, treating monsters where they fell, disarming the traps of the Gilded Company and gathering the evidence of what they've done. The Overlord isn't evil: he is sick, and the last patient is Grimwald himself, three boards deep in adventurer-made madness. Fourteen species built in code with physical materials, shell fur and an X-ray shader, a skill tree of fifteen nodes, remedies, relics and clinic upgrades, a mimic receptionist, a skeleton nurse, a wisp who lives in the Lens, and a soundtrack sequenced in code.",
        icon: '\u2695\uFE0F',
        folder: 'game-081',
        version: '1.0.6',
        cssClass: 'salve-and-scale',
        genre: 'rpg',
        tags: [
            { emoji: '\uD83E\uDE7A', label: 'Monster healer' },
            { emoji: '\uD83E\uDDE9', label: 'Trail puzzle' },
            { emoji: '\uD83D\uDEB6', label: 'First person' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-082',
        title: 'BUBBLE NEBULA',
        description: "A single-screen bubble-trapping arcade platformer in space, in three.js with no asset files. The Void Baron, a round purple villain in a top hat and monocle, has bottled every star in the Bubble Nebula, and Pip, a baby star-dragon in a fishbowl helmet, climbs his station one sector at a time to get them back. Blow bubbles to trap his crew (wind-up Blips, springy Sparks, see-through Gloopers, Grunts with blasters, Comet Moths and little Saucers), then pop them to send them spinning off as loot; bubbles touching each other pop together and every enemy in a chain doubles the prize, from Star Candy up to a 64,000-point Singularity. Jump up through platforms, bounce on bubbles, fall out of the floor and drop back in from the ceiling. Trapped enemies break out angry, HURRY UP! brings the Void Wraith through the walls, zap bubbles fire lightning, nova bubbles set the floor alight, N-E-B-U-L-A letter bubbles give an extra life and skip a sector, and six power-ups include Rocket Boots, a Stasis Clock and a Wormhole. 24 sectors in five neon zones, each scrolling up into the next, then the Baron's Core, where only homing lightning can hurt him. A painted nebula, thin-film bubbles, a bouncy chiptune score that speeds up when you dawdle, a bot playing a demo behind the title, continues and a high-score table; keyboard, gamepad or touch.",
        icon: '\uD83E\uDEE7',
        folder: 'game-082',
        version: '1.0.2',
        cssClass: 'bubble-nebula',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83E\uDEE7', label: 'Bubble trapper' },
            { emoji: '\uD83C\uDF0C', label: 'Space' },
            { emoji: '\uD83D\uDC7E', label: 'Arcade platformer' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-083',
        title: 'WYRMZONE',
        description: "A dragon who has lost its wings walks home through a kingdom at war with dragons, in the vector graphics of 1980s arcades, in three.js with no asset files. The first half is a first-person wireframe battle on foot: a green wireframe plain seen through the dragon's eyes, jagged mountains and the smoking volcano of home on the horizon, a radar with a sweep, ENEMY IN RANGE, standing stones and ruins to hide behind. Breathe fireballs at footmen with spears, ballistae that hunt you like tanks, lancers charging in a zig-zag, wizards who teleport and cast homing orbs, three-hit trolls, war wagons and a will-o-wisp worth 5000, over four marches to the Dragonbane, a siege tower with a giant crossbow that holds the ward on your wings. Break it and the camera rises off the plain: the second half is a 3D vector flight shooter on the wing, in colour, with a targeting cross that fire converges on and that the dragon steers by. Bring down griffon knights and their firebolts in the open sky, burn the crystals on the mage towers over the ramparts, and fly the Gorge of Chains, climbing and diving under bridges, to shoot the ward stone at its end and fly home; then round the kingdom again, fiercer. Phosphor trails and curved glass, a periscope view on a portrait phone, procedural sound with a war march and a soaring flight theme, saves and continues; keyboard, mouse, gamepad or touch.",
        icon: '\uD83D\uDC09',
        folder: 'game-083',
        version: '1.1.3',
        cssClass: 'wyrmzone',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDC09', label: 'Dragon' },
            { emoji: '\uD83D\uDCE1', label: 'Wireframe 3D' },
            { emoji: '\u2728', label: 'Vector' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-084',
        title: 'ROMANCER',
        description: "A game about making games, in three.js with no asset files. Tycho Station, the Moon, 3126: nobody makes games any more, because the Stream generates them, and a salvage crate from Old Earth holds the VESTA-8, an 8-bit console from 1983, with nine cartridges. Eight are corrupted toy versions of games that made history: RALLY (a paddle game), BRICKBREAK (a brick-breaker), INVASION (a fixed-screen shooter), MAZE MUNCH (a maze chase), ROAD HOP (a road-crossing game), GIRDER CLIMB (a single-screen climbing platformer), SCROLL RUN (a side-scrolling platformer) and DUNGEON KEY (a top-down adventure). As the Lumen Institute's new researcher you repair each one on the Workbench with the console's own tools: a pixel editor, a level maker with layers of levels, an object inspector with a dozen movement presets, VESTA SCRIPT (a small Lua-like language with event handlers), a sound designer and a three-voice music tracker. Then you play it on a curved, glowing CRT in a moonlit lab. Every restored cartridge gives VESTA back a memory and a piece of its hardware: colours, the sound chip, music, scrolling maps, more levels. The ninth cartridge is handwritten and empty, so the last game is yours. The Studio is the same toolkit with no checklist: make any 2D game, save and load cart files, and export it as one HTML file that plays anywhere, offline. A story with a dry curator, a console that talks in capitals and a Stream auditor, fourteen commendations, and bots that prove every cartridge winnable.",
        icon: '\uD83D\uDCFC',
        folder: 'game-084',
        version: '1.0.3',
        cssClass: 'romancer',
        genre: 'story',
        tags: [
            { emoji: '\uD83D\uDEE0\uFE0F', label: 'Game maker' },
            { emoji: '\uD83D\uDD79\uFE0F', label: 'Gaming history' },
            { emoji: '\uD83D\uDCFA', label: 'Retro-futurist' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-085',
        title: 'WanderQuest',
        description: "An idle caravan RPG for phones, in vanilla Canvas 2D, hand-painted in storybook gouache with a recorded score. Your grandmother's wagon carries the last lit lantern in a realm whose Waystones went dark, and it drives itself: from town to town along a pseudo-3D road that curves and climbs to the horizon, trading goods whose prices rise and fall with what you buy and sell, fighting wolves, sand raiders, bog trolls, yetis and hollow knights in auto-battles staged on the verge beside the wagons, resting at inns, camping by the road and taking quests from notice boards, all while the game is closed. Come back each day to a chronicle of what happened, open the morning post, and spend what the road earned. Take on travellers who bring carts of their own: a Cook turns meat into rations, a Smith forges gear, an Alchemist brews potions, a Healer patches the party up, a Trader haggles, a Scout finds caches and a Bard plays every town for coin. Level the caravan for room and better carts, upgrade the wagon's wheels, hold, larder, banner and the Great Lantern that keeps it travelling while you're away, set standing orders or a course on the map, and challenge the six Wardens to light the Waystones, from the Thornback at Thistlecross to the Hollow King at Starhaven. A scrapbook of taped polaroids keeps everyone you've met, every monster and Warden, every piece of gear, every town and every road driven. Letters from Grandmother Odessa, day and night, six regions with their own weather, music and mountains, and the endless Night Roads after the ending.",
        icon: '\uD83D\uDC02',
        folder: 'game-085',
        version: '1.4.2',
        cssClass: 'wanderquest',
        genre: 'rpg',
        tags: [
            { emoji: '\uD83C\uDFEE', label: 'Idle' },
            { emoji: '\uD83D\uDC02', label: 'Caravan RPG' },
            { emoji: '\u2696\uFE0F', label: 'Trading' },
            { emoji: '\uD83C\uDFA8', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-086',
        title: 'Colorverse',
        description: "A pixel colour-by-number adventure for phones and desktops, in vanilla Canvas 2D with no asset files. The Grey Hush has washed five little worlds to grey: zoom in until you can see every pixel's number, pick a colour, and tap or drag to paint them back. Pinch, scroll or drag with two fingers to move around mosaics from 16×16 to 56×56. Sail the Prism, a lighthouse that learned to sail, through The Lighthouse Ship, Moonberry Grove, Starship Sprout and Cloudtop Castle, meeting Wick the lamplighter, Mira the very purple dragon, Captain Fern, Bolt the gardener and Lady Aurelle, until you finally meet the Hush itself. Then Book Two, The Far Shore, sails off the edge of the chart: a reef of lantern jellies, a volcano that bakes bread, a tundra under the northern lights, a clockwork carnival, and the Blank Page where the Hush began, ending in a 56×56 finale. 35 mosaics in all. Every pixel leaves Glimmer to spend in the Constellation, a skill tree of 21 stars: wider smart brushes, Paint Pour, Starburst and Supernova, a Seeker Wisp, Lantern Light for the last few pixels, a Star Map, True Hand, Final Flourish, streaks, a Gilded Frame, a Freestyle Studio to repaint anything, time-lapse replays and six bonus pages. Saves as you go; share your mosaics as crisp PNGs.",
        icon: '🎨',
        folder: 'game-086',
        version: '2.1.1',
        cssClass: 'colorverse',
        genre: 'cozy',
        tags: [
            { emoji: '🎨', label: 'Pixel Coloring' },
            { emoji: '📖', label: 'Story' },
            { emoji: '✨', label: 'Skill Tree' },
            { emoji: '📱', label: 'Touch & Zoom' }
        ]
    },
    {
        id: 'game-087',
        title: 'Quillsworn',
        description: "A storytellers’ guild RPG that is also a real tool for writing a fantasy novel, in vanilla JS with no asset files. You climb the stair to the Guild of the Quillsworn in the hill city of Vellmere, where every lamp is lit by a finished story and half of them have gone dark, and Master Thalion Silverquill, a handsome, six-hundred-year-old and slightly vain elf, takes you on as an apprentice. Choose a pen name, a sigil and a calling (Bard, Heartseer, Loremaster or Weaver), then walk the guild’s twelve-quest road from the Spark to the Last Page: found your novel in the Charter, write in the Scriptorium (chapters, scenes, a parchment page, word counts, drafts, find and replace), flesh out your cast in the Hall of Faces, shape the plot on the Loom (six structures, from the Hero’s Journey to Kishōtenketsu, and threads woven across chapters), build the world and pin it on a generated parchment map in the Cartographer’s Loft, and draw names, twists, magic systems and prophecies from the Muse’s Well. Every new word is experience: level up through nine guild ranks, raise five attributes, spend points on twenty talents (the Scribe’s Lens reads your prose for adverbs, echoes, clichés and rhythm), wear relics, and win ink duels, timed sprints against the Procrastination Imp, the Wraith of the Blank Page, the Mire-Hydra of the Sagging Middle and the Inner Critic. Thirty-nine lessons of craft in Thalion’s voice, daily bounties, side quests, laurels and a finale for your finished book; then bind it in the Bindery as a web page, an EPUB or a print-ready PDF, with drop caps, a map plate, a Dramatis Personae and a glossary. Saves as you write.",
        icon: '🪶',
        folder: 'game-087',
        version: '1.0.2',
        cssClass: 'quillsworn',
        genre: 'story',
        tags: [
            { emoji: '✍️', label: 'Novel writing' },
            { emoji: '🧝', label: 'Fantasy RPG' },
            { emoji: '📚', label: 'EPUB & PDF' },
            { emoji: '🎨', label: 'Vanilla JS' }
        ]
    },
    {
        id: 'game-088',
        title: 'Curio Cove',
        description: "A cozy match-3 museum game in three.js with no asset files. Fresh from university, you inherit your great-aunt Marigold's tumbledown seaside museum on Puffin Isle (she has sailed off round the world), and you fill it by digging: every level is a dig at the site on the hill, where you swap amphorae, gold coins, leaf fossils, ammonites, amethysts and bones to dig away dirt, uncover fossils, crack boulders, break crusted sand and lift relics out. Line up four for a Trowel, an L for a Pickaxe, a square for a Scarab that flies to where it is needed, five for a Sunstone, and swap two specials together for combos. Every first win turns up a find for the collection (60 in all, from a fisherman's jug and a golden mask to a megalodon tooth) or a dinosaur bone, and stars pay for restoring the halls one cozy scene at a time: hire Moss the badger caretaker and his mop Duchess, Penny Quill the owl administrator, Tobias Ledger the tortoise accountant, Kit the fox tour guide and Rosa the raccoon restorer, stand up a Triceratops, a Plesiosaur and a Tyrannosaurus, and open the doors for the Grand Reopening. 60 story digs in five chapters, endless Night Digs, a till that fills while you are away, decorations for the island, and a 3D island with a wave shader, wandering visitors, bloom, particles, beams and procedural music.",
        icon: '🦴',
        folder: 'game-088',
        version: '1.1.5',
        cssClass: 'curio-cove',
        genre: 'puzzle',
        tags: [
            { emoji: '💎', label: 'Match-3' },
            { emoji: '🏛️', label: 'Cozy museum' },
            { emoji: '🦕', label: 'Dinosaurs' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-089',
        title: 'Dragonroll',
        description: "A 3D board game RPG in three.js with no asset files: a property-trading board game meets a turn-based party RPG. Pyrrhax the Ember Wyrm sleeps in the crater of Mount Ember, and when the laps run out he wakes. Pick a Knight, a Ranger or a Mage, then roll the dice round Emberwyld Isle, a cel-shaded island board of forty tiles across sunny Meadowvale, mushroom-lit Whisperwood, the white sands of Glimmer Coast and snowy Frostfang Peaks. Encounters and wandering monsters swirl into turn-based battles in the party-based RPG style, with a turn-order bar, skills, items, elemental weaknesses and a Valor gauge for big Bursts. Stop at towns to shop, rest, forge gear from monster materials and hire companions (Pip the halfling cleric, Sylva the elven archer, Captain Bram the pirate and Grumli the dwarf rune-smith); raid four dungeons whose bosses guard the Dragonbane Shards; buy and upgrade deeds so the rival adventurers Baron Goldbuckle and Mirabel Moonshade pay you tolls; draw Fate cards, open chests (mind the mimics), and use the Shrine, the Fountain of Fortune and the Wyrm Portal. Twenty monsters, four bosses, thirteen forge recipes, a two-phase dragon fight in his crater, toon outlines, bloom, a battle swirl, and seven original tunes. Three game lengths, Auto battle, saves as you go.",
        icon: '🐉',
        folder: 'game-089',
        version: '1.0.4',
        cssClass: 'dragonroll',
        genre: 'rpg',
        tags: [
            { emoji: '🎲', label: 'Board game' },
            { emoji: '⚔️', label: 'Turn-based RPG' },
            { emoji: '🐉', label: 'Dragon slaying' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-090',
        title: 'Verdant Protocol',
        description: "A press-turn RPG of recoding corrupted daemons in a healing, post-apocalyptic world, in three.js with a PS2-style look and no asset files. Two hundred years after Meridian, the machine that ran the world's weather and magic, went wrong, the earth is quietly healing and you are a Warden with a Grafter that can talk a corrupted Hex back into a loyal daemon. Explore six generated zones in real time (strike a Hex first for an ambush), then fight weakness-chaining turn battles: hit a weakness and act again, knock every foe down for a full-party assault. Recode Hexes through eight personalities and four scripts, splice your daemons in the Greenhouse across eight races with skill inheritance, follow the moon's tide, deepen Bonds with Wren, Marshal Dov, Ilsa, Maple and Quill, and choose what Meridian becomes: Reboot, Purge or Graft. Fifty-six daemons, seven guardians, a hundred skills, a Hex Rift to farm, twelve original tunes, a custom dither-and-glitch post chain and a touch-friendly angular UI.",
        icon: '🌿',
        folder: 'game-090',
        version: '1.0.2',
        cssClass: 'verdant-protocol',
        genre: 'rpg',
        tags: [
            { emoji: '⚔️', label: 'Weakness-chain RPG' },
            { emoji: '🧬', label: 'Recode & splice' },
            { emoji: '🌱', label: 'Post-apocalypse' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-091',
        title: 'STARSPIN',
        description: "A space fantasy slot machine roguelike in three.js with custom shaders and no asset files. The House, a casino station at the end of space, has stolen the stars, and your ship's weapon is the Fortune Engine: a chrome one-armed bandit whose every payline symbol fires. SPIN, then spend Energy to nudge a reel up or down or respin it, watching the symbols just off the line, then FIRE: Starblades strike your target, Comets hit everything, Hex Moons burn, Aegis blocks, Nova Mend repairs and Ion Charge powers your next turn, and matching symbols multiply each other up to five of a kind. Enemies show their intents branching-path roguelike deckbuilder style and jam Static into your reels. After every win add a symbol to every reel (your reels are your deck) and light a star on the Constellation, a generated skill tree shaped like a branching-path roguelike deckbuilder map where each star must join the last, with keystones such as Extra Reel, Jackpot Core and Twin Suns. Three sectors, Waystations and three bosses: Croupier Δ, the Nebula Wyrm and The House. An outrun sky shader with a striped sun and neon grid, shader-drawn reels that blur and land, hologram enemies, bloom and a CRT pass, and synthwave music for every sector.",
        icon: '🎰',
        folder: 'game-091',
        version: '1.0.2',
        cssClass: 'starspin',
        genre: 'strategy',
        tags: [
            { emoji: '🎰', label: 'Slot machine RPG' },
            { emoji: '✨', label: 'Skill constellation' },
            { emoji: '🌆', label: 'Retro-futurist' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-092',
        title: 'NEONFALL',
        description: "An 80s synthwave jungle-run platformer, in vanilla JavaScript on Canvas 2D with no asset files. You have 20 minutes, three lives and a ring of 96 jungle screens to find 24 treasures: money bags, silver and gold bars, diamond rings. Run, leap rolling logs, cobras and fire, swing across tar pits and quicksand on a vine (jump into the rope, jump again to let go), step across crocodiles only while their jaws are shut, and drop down ladders into the tunnels, where every screen you cross is three on the surface and brick walls say otherwise. Logs cost points and a stumble; everything else costs a life. Treasure in a row builds a streak bonus and every sixth gives an extra life. The juice: a striped outrun sun, wireframe mountains and a neon grid behind palm silhouettes, a hand-written WebGL CRT with phosphor trails, bloom and scanlines, afterimages on every swing, screen shake and hit-stop, sparks and rings on every pick-up, and a generated synthwave score that goes underground behind a wall and speeds up when time runs low. A bot that plans by running the real sim forward plays the title screen's demo and proves all 96 screens crossable in both directions.",
        icon: '🌴',
        folder: 'game-092',
        version: '1.0.2',
        cssClass: 'neonfall',
        genre: 'arcade',
        tags: [
            { emoji: '🌴', label: 'Jungle platformer' },
            { emoji: '🐊', label: 'Vines & crocodiles' },
            { emoji: '🌆', label: 'Synthwave' },
            { emoji: '🎨', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-093',
        title: 'Dawnshard Saga',
        description: "An HD-2D fantasy JRPG, built in three.js with no asset files: pixel-art heroes and monsters stand in a real 3D diorama with tilt-shift depth of field, bloom, a day and night cycle, lamps, water, lava and drifting fireflies. The Dawn Crystal has shattered and the sun has stopped rising. Walk a seamless overmap of grasslands, forests, mountain passes, desert and ice from Emberfield to the Obsidian Spire, with five generated towns (a notice board of procedural quests, an inn, shops, a smithy and villagers who carry three-part storylines that change with every new game) and seven dungeons with visible monsters, chests that need Mira's lockpicks, cracked walls that need Brom's hammer and save crystals. Eight heroes join the party, each with a class, a weapon and a skill list of their own. Battles are turn based with shields and hidden weaknesses: strike them to Break a foe, save Boost Points to hit harder or more often, cancel a boss's charged move with a Break, steal, analyze and cover for each other, all with hit-stop, camera shots, impact flashes, elemental effects and floating numbers. A procedural score, a typewriter dialogue box, an epic story with a real choice at the end, a bot that plays the whole game headlessly to balance it, and a touch deck for phones.",
        icon: '⚔️',
        folder: 'game-093',
        version: '1.0.1',
        cssClass: 'dawnshard-saga',
        genre: 'rpg',
        tags: [
            { emoji: '⚔️', label: 'JRPG' },
            { emoji: '✨', label: 'HD-2D' },
            { emoji: '🗺️', label: 'Overmap & towns' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-094',
        title: 'The Long Helix',
        description: "A text adventure for a Hercules monochrome card, in vanilla JavaScript with no asset files. You are Dr. Alix Navarro, the only geneticist left at Halcyon Outpost on the planet Vesper, sixty-one light-years from help, and the sequencer has just told you that every living thing on the planet shares one genome. Read each passage as it types out to the clack of a keyboard, look at the 1-bit dithered picture drawn line by line to the chatter of a floppy drive, and pick from numbered choices. Check your character sheet (four attributes, health, clarity, and a genome-decoded meter for the mystery), manage a six-slot pack that cannot hold everything the locker offers, roll 2d6 against your attributes, and keep a journal of what the valley is telling you across the Moss Flats, the Sump, the Chorus Ridge, the Spires and the Lattice under them. Seven endings, from signing the Seed with your own hand to burning it, via a clock that ends the story on day 60 whether you have decided or not. Choose amber, green or paper-white phosphor, scanlines and flicker on or off, and how fast the typewriter goes. A bot that plays the whole story on every seed proves there is never a dead end.",
        icon: '🧬',
        folder: 'game-094',
        version: '1.0.2',
        cssClass: 'the-long-helix',
        genre: 'story',
        tags: [
            { emoji: '📟', label: 'Text adventure' },
            { emoji: '🧬', label: 'Genetics & mystery' },
            { emoji: '🖥️', label: 'Hercules monochrome' },
            { emoji: '🎨', label: 'DOM & Canvas 2D' }
        ]
    },
    {
        id: 'game-095',
        title: 'Hauntly Manor',
        description: "A lighthearted point-and-click Halloween mystery, drawn entirely in code with three.js. Four friends stay the night in a haunted house on Hollow Hill: Maya with her notebook, nervous Theo with his thermometer, June the artist, and Dev the joker. Doors slam, a music box tinkles by itself, something giggles. Raccoon, drafty pipes, a prankster... or something else? Search six cut-away dioramas (the foyer, parlor, kitchen, library, attic and ballroom, each built and textured by procedural code), tap things to look and take, carry items in your pack, combine ink with a quill, crack a pantry lock from three clues, pull books in the order a rhyme gives, play a lullaby on a music box, bake a cake, and collect evidence in your journal until you can name the culprit on the case board. The culprit is Winnie, a shy eleven-year-old ghost whose birthday party nobody came to a hundred and thirty years ago, and the last act is throwing it: cake, streamers, music and an invitation, then a talk with her where every choice is kind. Spooky but never scary, with no way to lose an item or get stuck; a hint button that gets clearer each time you ask; a shy little ghost hiding in every room; a seeded house that changes the key's hiding place, the codes, the books and the melody each game; a procedural music-box waltz; touch, mouse, keyboard and gamepad. A bot plays every seed to the end and proves there is never a dead end.",
        icon: '👻',
        folder: 'game-095',
        version: '1.0.2',
        cssClass: 'hauntly-manor',
        genre: 'story',
        tags: [
            { emoji: '🔍', label: 'Mystery' },
            { emoji: '🎃', label: 'Halloween' },
            { emoji: '👆', label: 'Point & click' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-096',
        title: 'Homeward Hop',
        description: "A whimsical 3D collect-a-thon platformer, drawn and scored entirely in code with three.js. Pinch is a budding-inventor hermit crab whose Shell Swap Day gadget went off with a bang and washed him away from Ma, Pa, little Dot and Granny Whelk. Hop home across five worlds and fourteen levels: Sunny Shallows, Coconut Cove, Rustwater Docks, Sandcastle Kingdom and Stormbreak Point, past fleas, starfish, coconut-throwing monkeys, cannons, armoured sand knights and a gull who loves anything shiny. Swap between five shells to change what Pinch can do: the Spiral Shell rolls and roll-jumps, the Coconut Shell blocks coconuts and cannonballs and sends them back, the Peach-Can Shell ground-pounds iron crates and big switches, the Sail Shell glides over wide gaps and rides bubble vents, and the Spring Shell squashes down for a towering boing. Smash crates, collect pearls, find three hidden found-things in every level, then build ten gadgets in Pinch's workshop (a Bottle-Cap Boater, Rubber-Band Boots, a Cork Lifebuoy, Sea-Glass Specs and more) and wear three at a time. Run from a grumpy wave toward the screen, fire yourself across a bay in barrels, cross crumbling sand, and beat three bosses, each only to be beaten by the shell its world just taught: Big Coco, Sir Sandy and Captain Squawk. Camera-relative controls with quarter-turn corners, coyote time and jump buffering, squash and stretch, toon shading with ink outlines, shadow blobs, a procedural sea, and a generative band in every world; touch, mouse, keyboard and gamepad. A bot follows the route the level builder proves is crossable and plays every level and every boss on every seed.",
        icon: '🦀',
        folder: 'game-096',
        version: '1.0.2',
        cssClass: 'homeward-hop',
        genre: 'arcade',
        tags: [
            { emoji: '🦀', label: '3D platformer' },
            { emoji: '🐚', label: 'Shell powers' },
            { emoji: '🛠️', label: 'Inventions' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-097',
        title: 'Hollow Gambit',
        description: "A gothic tactics RPG where chess meets fantasy duel combat, drawn and scored entirely in code with three.js. Every piece in your party moves like a different chess piece, fairy chess included: a Rook slides, a Knight leaps, a Grasshopper vaults a piece and lands beyond it, a Cannon fires only over a screen, a Nightrider keeps riding a knight line, a Queen goes anywhere, and the Pawn of the roster can only creep forward and strike on the diagonal. Each of the sixteen pieces you can summon from the Hollow has its own movement, a special ability (heal, bolt, ward, rally, blink, hook, shove, swap, hex, hellfire, encore, drain, bulwark) and an elemental affinity (Ember, Thorn, Tide, with Umbra and Lumen locked in mutual enmity). Move onto an enemy and the board gives way to a close-up duel: a cut to a candlelit arena under a stained-glass rose window, with strike and counter, hit, crit and a follow-up for the faster piece, after a forecast that shows exactly what you are risking. The winner takes the square; a survivor drives the attacker back. Summon with soul shards (pity guarantees a 5-star every 40 pulls, duplicates raise a Bond), level your party, set the five who march, and fight six chapters from the Chapel Yard to the Vesper Throne across crypts of chasms, altars and walls, with bosses that hold their ground and two that join you when slain. Tap, click, keyboard or gamepad; a threat map and a movement diagram for every piece; and a bot that plays the whole campaign on every seed through the same brain the dead use.",
        icon: '♟️',
        folder: 'game-097',
        version: '1.0.2',
        cssClass: 'hollow-gambit',
        genre: 'strategy',
        tags: [
            { emoji: '♟️', label: 'Chess tactics' },
            { emoji: '⚔️', label: 'Duels' },
            { emoji: '🎲', label: 'Summoning' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-098',
        title: 'Wyrmbond',
        description: 'A grid-based war-tactics and dragon-raising RPG, drawn and scored entirely in code with three.js in a bright painterly cartoon style. You are Kestrel, the last apprentice of the last free roost in the Skyreach Isles, where the Obsidian Empress has collared every dragon with the Chain. Choose your first egg, then fight across twelve chapters in four acts, from the hill-village of Emberfall over the Gale Coast, Mirewood and the Frostpeaks to the Obsidian Throne, with painted portraits and a full story told in scenes. Battles play like classic turn-based war tactics: a tiled map with terrain stars where fliers get no cover, villages and roosts you claim for income and healing, roosts you call reinforcements from with gold, an enemy that musters soldiers at its keeps, commander powers (your Wyrmsong grows with the story), and HP badges in tenths; every attack cuts to a close-up head-to-head fight on painted terrain islands, with element breath, crits and counters after a forecast. Wear a collared dragon down, stand Kestrel beside it and sing it free: it changes sides on the spot and joins your stable. Between battles, the roost: eggs hatch in incubators in real time, even while you are away, and warm faster when you tap them; feed and train your dragons, collect their hoard, shop the market, and breed adults to pass on genes and traits, with five hybrid species that only breeding can make. 22 procedural dragon species with skills, traits, genes and growth stages, endless generated Wild Hunts, generative music, touch, mouse, keyboard and gamepad, and a bot that plays the whole campaign on every seed.',
        icon: '🐉',
        folder: 'game-098',
        version: '1.0.2',
        cssClass: 'wyrmbond',
        genre: 'strategy',
        tags: [
            { emoji: '🐉', label: 'Dragon tactics' },
            { emoji: '🥚', label: 'Hatch & breed' },
            { emoji: '📖', label: 'Story campaign' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-099',
        title: 'Fablecart',
        description: 'A pocket fantasy console that is itself a retro game, and a fantasy RPG maker where you never write code. Power it on and you walk a little workshop as the Tinker: the Shelf holds your cartridges, the Stage is where you stick characters into scenes, the Press is where you make stickers, and the TV plays the cart. Stickers are alive: a Princess, a Knight, a Dragon, a Castle, a chest, a door, a goblin hut. Each carries a few rules, like when I touch a hero, hurt it, or every few seconds shoot a fireball if a hero is near, and nothing else tells them what to do, so a Princess, a Dragon and a Castle in one scene become a game by themselves. Rules are written as coloured blocks you drag or tap into a stack, with events, movement, fighting, effects, making and changing stickers, items, doors between up to four scenes, if/otherwise, loops and variables. Every built-in sticker is made of the same blocks, so you can open the Dragon and change its fireball, draw new stickers on a 12x12 grid in the console palette, watch them live on a test stage while you build, and share a whole cartridge as a text code. Comes with Dragon\'s Hoard, a two-scene adventure to play or remix. Pixel art, chiptune and everything else drawn in code on Canvas 2D; touch, mouse, keyboard and gamepad; and a bot that plays the starter cart at three skill levels.',
        icon: '🕹️',
        folder: 'game-099',
        version: '1.0.2',
        cssClass: 'fablecart',
        genre: 'rpg',
        tags: [
            { emoji: '🧩', label: 'Block scripting' },
            { emoji: '🎨', label: 'Game maker' },
            { emoji: '🐉', label: 'Living stickers' },
            { emoji: '🖼️', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-100',
        title: 'Glitterball Groove',
        description: "A 70s disco party match-3 on a glowing CRT, in three.js with no asset files. Swap neighbouring tokens on a dance floor of glass tiles (records, mirrorballs, stars, hearts, daisies and gems, all built in code) while a giant mirrorball turns, spotlights sweep a sunburst wall and a chasing floor of lit tiles runs off to the horizon. It is real time: tokens fall and slide on the sim's own clock and you can keep swapping while the rest of the board is still moving, so fast hands make big combos. Line up four for a Funk Beam that clears a whole row or column, an L or T for a Boom Box, five for a Glitterball that wipes out a colour, and swap specials together for crosses, 5\u00d75 blasts and a cleared floor. Fill the groove meter for Disco Fever: double points, a rainbow room, specials raining down and the band modulating up a tone. Play Dance-Off against a 60-second clock that every special, level and Fever adds to, or Slow Jam's 30 relaxed moves, through five rooms from Sunset Strip to Hot Tub Funk. The whole picture, board and HUD and menus, is one low-res canvas inside a CRT tube with curvature, scanlines, aperture grille, bloom and glitches; the game opens like a console with a power screen, a BIOS boot, an arcade attract loop with demo play and a Hall of Fame, and takes three-letter initials. Two dancers in bell-bottoms boogie beside the menus, and a procedural funk band (four-on-the-floor kick, octave bass, wah guitar, electric piano, strings and brass, side-chain pumped) drives the dance floor's pulse. Mouse, touch, keyboard or gamepad; a bot plays it in the attract mode.",
        icon: '\uD83E\uDEA9',
        folder: 'game-100',
        version: '1.0.1',
        cssClass: 'glitterball-groove',
        genre: 'puzzle',
        tags: [
            { emoji: '\uD83E\uDEA9', label: 'Match-3' },
            { emoji: '\uD83D\uDD7A', label: '70s disco' },
            { emoji: '\uD83D\uDCFA', label: 'CRT arcade' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-101',
        title: 'PixelCrypt',
        description: "A first-person dungeon crawler in sixteen EGA colours, in three.js with no asset files: lead up to six adventurers one square at a time through a dungeon with no bottom. The 3D view is drawn the way a 1987 PC would have drawn it, a 320\u00d7200 picture whose every pixel is snapped to the EGA palette with an ordered dither, so torchlight falls off in checkerboards of grey. Every floor is generated (a maze with rooms, doors, loops, secret doors you have to search for, traps, springs, shrines, gathering points and strangers), every fifth floor ends in a named guardian, and the monsters (20 families, 17 variants, levels that lean on yours) and loot (weapons, armour, charms, potions, scrolls, wands, tomes and collectibles in five rarities, some of them cursed) have no ceiling. Fight party-based turn rounds with six classes, find your way on an automap that fills in as you see, and keep a journal that counts everything you meet, beat, find, buy and sell. Back in town, a night square of eight buildings: the Item Shop, Weaponsmith, Magic Emporium, an Inn that rests and recruits, a Church that raises the fallen and lifts curses, a Tavern, and the Guild, where you can buy a stake in every shop to earn gold each day (even while the tab is closed) and a discount where it counts. Quests, a procedural chiptune score, touch and gamepad support, and a bot that plays the whole game. Deeper still: 18 unique artifacts with effects no generated item has (lifesteal, vorpal blows, thorns, a relic that drags you back from a killing blow), 52 achievements, an optional nine-chapter saga told by the Chronicler at the Guild with lore tablets in the walls and named guardians, 34 monster families, 16 floor themes in four layouts (mazes, caverns, great halls, warrens) with pitch-black floors, and battles staged in a hall built from the floor's own stone.",
        icon: '\uD83D\uDDDD\uFE0F',
        folder: 'game-101',
        version: '1.2.1',
        cssClass: 'pixelcrypt',
        genre: 'dungeon',
        tags: [
            { emoji: '\uD83D\uDDE1\uFE0F', label: 'Dungeon crawler' },
            { emoji: '\uD83D\uDFE6', label: 'EGA 16 colours' },
            { emoji: '\uD83D\uDCB0', label: 'Idle town' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-102',
        title: 'STARSLING',
        description: 'slingshot puzzle games in a retro-futurist space sunset. Pull the sling back and fling asteroids at floating space stations to scrap every robot aboard. Rock, Iron, Ice and Nova asteroids each have a tap-in-flight special; glass shatters, hull topples, fuel cells blow, and black holes bend your shots. Six sectors with stars, rigid-body physics with sleeping, a synthwave sun on a neon grid, and a bot that proves every sector can be cleared.',
        icon: '\uD83E\uDE90',
        folder: 'game-102',
        version: '1.1.0',
        cssClass: 'starsling',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83C\uDFAF', label: 'Physics' },
            { emoji: '\uD83C\uDF06', label: 'Synthwave' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-103',
        title: 'Crown & Crumpet',
        description: 'A cosy isometric tactics adventure in vanilla Canvas 2D. Princess Pip is training to become the next queen at Thistlewick Academy of Magic & Marching, and she is brave, determined and very clumsy: now and then she trips, and now and then she stumbles into a lucky double hit. Lead a party of friends you rescue along the way (a shy knight, a footnote-loving mage, a calm herbalist, a prickly rooftop archer and a hungry clay golem) through six isometric battles with height, cover, speed-based turns, skills and a picnic basket. The enemy is a reluctant Dread Lord who, in the end, just wants to be a chef; the last scene is the opening day of their cooking school. Every picture, tune and word is made in code.',
        icon: '\uD83D\uDC51',
        folder: 'game-103',
        version: '1.4.0',
        cssClass: 'crown-and-crumpet',
        genre: 'cozy',
        tags: [
            { emoji: '\uD83C\uDFF0', label: 'Tactics RPG' },
            { emoji: '\uD83C\uDF70', label: 'Cozy story' },
            { emoji: '\uD83D\uDDBC\uFE0F', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-104',
        title: 'Hemlock Hollow',
        description: 'An intense, suspenseful gothic mystery in black and white, as a gothic parser-based text adventure. You are Elspeth, a hedge witch\'s apprentice, and your mentor Marga has been kidnapped. With a second apprentice, Bryony, you learn herbs, healing and a handful of spells, and uncover a plot by the town\'s Governor to seize every hedge witch and healer so that the farmers and townsfolk must pay ruinous fees to his hospital and his shop. Type commands to a real parser (or tap shortcuts on a phone), brew cures with the kettle, hide when you hear boots, and gather proof before midnight on the Hollow Moon. Twenty-six rooms in six chapters, one-bit dithered pictures, a typewriter transcript in blackletter and candlelight, sixteen characters, five spells, three endings and a great many absurd deaths. A bot plays the whole story in Node and proves it can be won. Every picture, tune and word is made in code.',
        icon: '\uD83C\uDF3F',
        folder: 'game-104',
        version: '1.1.0',
        cssClass: 'hemlock-hollow',
        genre: 'story',
        tags: [
            { emoji: '\uD83D\uDD6F\uFE0F', label: 'Gothic mystery' },
            { emoji: '\u2328\uFE0F', label: 'Text adventure' },
            { emoji: '\uD83D\uDDBC\uFE0F', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-105',
        title: 'Solder & Rain',
        description: 'A repair shop in the rain, as a sci-fi repair-shop adventure set in a rain-soaked neon city. Your father Teodor has vanished and left you his neon-lit workshop on Perihelion Reach, a space station where the climate machines broke eleven years ago and it has rained ever since. Customers bring blasters, hover-coils, drones, cyborg arms, an ocular implant and, in the end, your own bench-bot. Open each one at the bench: hold a driver on a screw until it spins out into the dish, lift the covers (nothing comes out while it is screwed down, plugged in or covered), follow the colour-coded cables, read parts with the meter, scrub corrosion, oil stiff gears, solder with the heat in the green, swap a burnt capacitor for the right one from a drawer of near-misses, then close it all up and run the power test. Every device is generated from a seed: ten kinds, five difficulties, slots, layers, cables and faults, and a bot proves each one can be fixed. Six days, fourteen clues on a case board, a governor chip you may pull or leave, and three endings. Mouse, touch and keyboard. Every picture, tune and word is made in code.',
        icon: '\uD83D\uDD27',
        folder: 'game-105',
        version: '1.1.0',
        cssClass: 'solder-and-rain',
        genre: 'story',
        tags: [
            { emoji: '\uD83D\uDD27', label: 'Repair sim' },
            { emoji: '\uD83C\uDF27\uFE0F', label: 'Neon noir mystery' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-106',
        title: "INTRUDER ALERT '84",
        description: 'A neon, 16-bit robot-maze shooter reimagined as a bullet-heaven survivor. You only move: your laser fires on its own at the nearest robot while killer robots pour into an electrified maze through its four doors. Drones, hunters, gunners that keep their distance and fire bolts, and hulking brutes; the dumbest of them walk into the walls and fry. Wrecks drop gold data chips; collect them to level up and pick one of three upgrades: Rapid Fire, Split Beam, Piercer, Overcharge, orbiting Neon Discs, a Shock Pulse and more. Every minute the sector is purged, every robot blows and the maze is rebuilt, and late in each sector the Grinner bounces in, a smiling face that cannot be destroyed, only knocked back. Survive five sectors to escape. Pixel sprites in a 512×288 buffer with bloom and scanlines, a synthwave soundtrack that builds with each sector, and robots that shout "Intruder alert!". Keyboard, gamepad and touch, with a camera that follows you on a portrait phone. Every picture and sound is made in code.',
        icon: '\uD83E\uDD16',
        folder: 'game-106',
        version: '1.1.0',
        cssClass: 'intruder-alert',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDD2B', label: 'Bullet heaven' },
            { emoji: '\uD83C\uDF06', label: '80s neon' },
            { emoji: '\uD83D\uDDBC\uFE0F', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-107',
        title: 'Kaiju Roll',
        description: 'A rolling-growth arcade destruction game set in a toy city. You are a kaiju curled into a ball (a reptile, a monkey or a robot, your pick) that never stops rolling: steer to curve your path and bounce off buildings with constant rolling momentum, and every skyscraper is a stack of floors that fall off one at a time. Swallow people, cars, trees and rubble and they stick to you, so you grow, hit harder and finally roll straight over houses; pounce to hop and slam, swat helicopters out of the sky and jump over shells. Five procedurally built cities (Pastel Bay, Harbor Town, Neon Heights, Frostport, Fort Fortissimo) with bridges, a river, a ferris wheel, whimsical rooftops (teapots, donuts, balloons) and tanks, helicopters and bombers that fight back. Power-ups drop from fallen towers (atomic breath, snack magnet, jelly shield, mega meal), chains multiply your score, and each flattened city lets you pick a gift. Keyboard, gamepad or touch. Drawn as a cartoon with cel shading and ink outlines, with a TV news reporter narrating the rampage and a gruff military commander shouting orders whenever tanks roll in (spoken with the built-in browser voices, and captioned). Every model, texture, sound effect and the per-city music is made in code.',
        icon: '\uD83E\uDD96',
        folder: 'game-107',
        version: '1.4.0',
        cssClass: 'kaiju-roll',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83E\uDD96', label: 'Kaiju rampage' },
            { emoji: '\uD83E\uDDF1', label: 'Brick-breaker physics' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-108',
        title: 'Oathstones',
        description: "A fantasy match-3 RPG in three.js where every token on the board keeps its own oath, its own rule for being matched. Most stones swear Kinship and match their colour, but Form stones match by shape in any colours, Prism stones only in a line of one shape where every colour differs, Motley ones in one colour with every shape different, Twinned ones need both, Host ones a line of four; a Cascade hero only leaves in a cascade, a Crossroads hero where a row and a column cross, a Ring hero when every neighbour shares a colour, a Vigil hero sleeps until matches wake it, and Fool stones fit anything. A line clears only when every token in it is content. Heroes are the gacha: summon at the Calling Stone (with pity) and they don't simply join you, they appear on your next battle board, and when they land they bind the stones around them to their oath, so the board changes under you. Fulfil a hero's oath and they are bound to your roster for good; a duplicate raises their rank. Twenty-one heroes in ten classes, each with an arrival and a party skill charged by their colour; eighteen stages across five regions to the Oathbreaker on the Hollow Throne, with monsters that petrify, freeze, hex and scramble the board. Real cut-gem geometry with a jewel shader, a shader sky over a floating island, bloom, procedural chibi heroes and monsters, and generated music. Mouse, touch, keyboard or gamepad.",
        icon: '\uD83D\uDC8E',
        folder: 'game-108',
        version: '1.1.0',
        cssClass: 'oathstones',
        genre: 'rpg',
        tags: [
            { emoji: '\uD83D\uDC8E', label: 'Match-3 RPG' },
            { emoji: '\uD83C\uDFB2', label: 'Gacha recruiting' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-109',
        title: "STARBLAZER '86",
        description: "An 8-bit arcade space shooter mixing diving formation waves and vertical-scrolling action, built like a cabinet from 1986. You are a rookie pilot on the carrier Aurora, and Mira, the witty flight controller in your headset, briefs every wave and sends you off with cutscenes at the big moments. Hold fire and sweep the sky clear as the waves keep evolving: swooping lines of drones, diving formations that fly in, sway and dive at you, marching formations, saucers, homing darts, cruisers, carriers that launch drones and mines that burst into rings of bullets. Every wave unlocks something new; every fourth wave is a bonus stage where nothing shoots (hit them all for 10,000 points and a bomb) and every fifth is a boss: a Mothership, a Crab Warden whose spirals and curtains of bullets fill the screen, and the Overlord with its telegraphed death-ray, each tougher the second time round. After each boss your ship flies back to the mothership and docks in its hangar, where the credits you earned buy permanent upgrades (engines, cannons, rapid fire, a bigger bomb bay, a capsule magnet, a shield core) and supplies. Grab capsules for a five-level gun, speed, bombs and shields, chain kills for a score multiplier, collect medals that are worth more with each one, and set off a rainbow bomb when it all goes wrong. Pixel sprites in a 224×288 buffer with bloom, scanlines and four sector colour schemes, and explosions as the main event: palette-cycling fireballs, shockwave rings and debris, and boss deaths that come apart in rainbow chains. A chiptune soundtrack of pulse waves, triangle bass and noise drums, with a new key for each sector and its own tunes for bosses and bonus stages. An attract-mode demo behind the title, a high-score table with initials, saves. Keyboard, gamepad and touch (auto-fire on phones), and a calm mode for flashes and shake. Every picture and sound is made in code.",
        icon: '\uD83D\uDE80',
        folder: 'game-109',
        version: '1.4.0',
        cssClass: 'starblazer',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDE80', label: 'Arcade shooter' },
            { emoji: '\uD83D\uDCA5', label: '8-bit explosions' },
            { emoji: '\uD83D\uDDBC\uFE0F', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-110',
        title: 'Doom & Doilies',
        description: "An HD-2D idle game in three.js about the Dread Lady Noxia, a cute evil overlord who would much rather be baking, sewing, decorating and throwing parties, if only the kingdom didn't expect her to be terrifying. Pixel-art sprites stand in a lit 3D castle cut open like a dollhouse, seen through a tilt-shift lens: a Kitchen, a Sewing Loft, a Great Hall and a Ballroom. Click the castle to craft charm (quick clicks build flow), hire twelve minions who fill their rooms as you buy them (imp sous-chefs, bubbling cauldrons, gingerbread golems, spider seamstresses, haunted looms, a bat-wing atelier, gargoyle florists, candle wraiths, living portraits, a skeleton quartet, mimic buffets and a lich party planner) and buy 147 upgrades, from doublings and room synergies to the Ladle of the Abyss. The catch is Dread, your reputation: it fades, faster the cosier the castle gets, so you Cackle to keep it up. Feared and Dreaded overlords make more charm and collect gold in tribute, the sky in the windows turns from stormy night to rainbows as it slips, and a Suspected overlord gets heroes at the gate who must be frightened off before they see the doilies. Kittens, food critics and bards drop by with frenzies; Taste Test, Thunderstorm and Grand Soir\u00e9e are abilities to unlock. Gold buys twelve pieces of d\u00e9cor that appear in the castle and henchmen who run schemes: evil ones for dread and gold, secret commissions for the Overlord's anonymous craft shop that bring charm and twelve family heirlooms. Each room has a mastery level and a centrepiece that grows with it. Out past the Ballroom lies a moonlit cemetery whose gravestones are mini-games: Skull Swap, a match-three of cute skulls, cupcakes, candles and teacups with line-clearers, jack-o'-lantern bombs and endless levels, opens once you employ 25 minions and pays charm and gold into the castle, and more graves are still being dug. When the heroes get close, relocate to one of five lairs (a volcano, an ice spire, a swamp manor, a floating citadel) for legend to spend in the Grimoire. Eighty-nine trophies, a gossip ticker, minions that keep working while you're away, a music-box waltz that turns to a minor key when you're feared, and every sprite and sound made in code. Mouse, keyboard, gamepad or touch.",
        icon: '\uD83E\uDDC1',
        folder: 'game-110',
        version: '1.6.0',
        cssClass: 'doom-doilies',
        genre: 'cozy',
        tags: [
            { emoji: '\uD83D\uDE08', label: 'Idle clicker' },
            { emoji: '\uD83E\uDDF5', label: 'HD-2D diorama' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-111',
        title: 'NEON ARCANA',
        description: "A high-tech, dark-magic block-placement puzzle in three.js. The magic has gone out of the world, and the twenty-two Major Arcana hang dark in the sky. Drag glyphs from your hand of three onto a glowing 8×8 lattice; fill a whole row or column and it bursts into light, with beams, shattering glass, shock rings, a lens ripple and bloom. Light fills the arcanum you are working on, and enough of it rekindles the card: it flips out of the board in a burst of god rays, flies home to its place in the wheel of cards around the lattice, and the nebula behind regains a little more of its colour. Each card brings a harder omen: golden sigils to clear through for bonus light (the Magician), bigger glyphs (the Empress), blight stones that crack instead of clearing (the Emperor), harmony for rows and columns together (the Lovers), heavy slabs and blocks (the Chariot), slanted glyphs (Justice) and, from Death on, a Void that creeps across the lattice when you go too long without a clear. Clear in a row to build Resonance and multiply your light. Five arcana grant powers paid for with sparks: Transmute your hand, light a single Lantern anywhere, Turn a glyph with the Wheel of Fortune, call the Tower to shatter a 3×3, or let Starfall wash the blight away. A reading ends when nothing in your hand fits, but the light you gathered is never lost: its embers carry into the next reading, and every card you rekindle stays lit. Rekindle The World to restore magic to everything, then play on in the afterglow or try a Free Reading for score. Every card is painted in code, the music is a synth score that brightens as the world comes back, and it plays by mouse, touch, keyboard or gamepad.",
        icon: '\uD83D\uDD2E',
        folder: 'game-111',
        version: '1.1.0',
        cssClass: 'neon-arcana',
        genre: 'puzzle',
        tags: [
            { emoji: '\uD83E\uDDE9', label: 'Block puzzle' },
            { emoji: '\uD83C\uDCCF', label: 'Tarot' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-112',
        title: 'Quill & Legion',
        description: "A hand-inked fantasy tactics roguelike in three.js, drawn like a 1970s adventure module: pen hatching, a boiling ink outline and thin watercolour washes on cream paper. You are the General of one legion of creature stacks, with creature stacks: twenty-two pikemen are one stack and five dire wolves another, a stack hits harder the more of them there are, and the dead stay dead. Deploy them on a hex field, and then every order is a card, with a tactical card deck: draw five, spend three ink. Every stack moves once a turn for free, but attacks, spells, wards and tactics come from your deck, and the foe shows its intent above each of its stacks before you commit. Walkers march up to strike, archers shoot from anywhere (at half with a foe beside them), a stack struck in melee strikes back once a round, every other stack touching a foe adds 20% to the blows, and Ward soaks damage until your next turn. Twelve creatures to recruit at dwellings (pikemen, longbowmen, dire wolves, dwarves, hedge mages, griffins that answer every blow, knights whose lance grows with the gallop, ogres, elder oaks, moonhorns, copper drakes and a golden wyrm), each bringing its own signature card; 52 cards in all, 21 relics, General levels with boons, and three books of branching roads through skirmishes, lairs, dwellings, a scriptorium that sells and erases orders, campfires to rest or inscribe, hoards and twelve strange encounters, against 25 foes and three bosses: Grubnak the Goblin King, Mother Murkwater the Fen Hag and Ashmaw the Red. Thirty-seven miniatures built in code on painted pewter bases, with portraits drawn by the same ink pipeline; a lute-and-drone score in a different mode for map, battle and boss. Mouse, touch, keyboard or gamepad.",
        icon: '\uD83D\uDCDC',
        folder: 'game-112',
        version: '1.1.0',
        cssClass: 'quill-legion',
        genre: 'strategy',
        tags: [
            { emoji: '\uD83C\uDCCF', label: 'Deckbuilding tactics' },
            { emoji: '\u2712\uFE0F', label: 'Ink & paper' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-113',
        title: 'Crystal Crescendo',
        description: "An HD-2D rhythm RPG in three.js where every battle is a song. Princess Lyra, who always believed she was helpless, is freed from a crystal by a knight who doesn't make it, falls into an underground river and wakes on the beach of a drowned city, where a brass walking carriage called O.T.T.O. has waited 1,142 years for a passenger. Together they cross the realm recruiting three princesses whose princes the dragon Vorthrax has taken, and each one adds a layer to the music: Lyra keeps the beat, Seraphine plays the melody (and heals), Marigold sings the lyrics (and weaves a ward) and Ingrid holds the harmony (long notes that hit hard). Duels are call and response: play your notes in up to four lanes to strike, then block the foe's spiky riff. Pixel-art characters stand in lit 3D dioramas with tilt-shift and bloom, the field music grows fuller as the band does, and when the Hush silences the band in the final battle, Otto goes home to wake a colossus. No asset files: every sprite, tile and note is made in code.",
        icon: '\uD83D\uDC8E',
        folder: 'game-113',
        version: '1.2.0',
        cssClass: 'crystal-crescendo',
        genre: 'rpg',
        tags: [
            { emoji: '\uD83C\uDFB5', label: 'Rhythm battles' },
            { emoji: '\u2728', label: 'HD-2D' },
            { emoji: '\uD83D\uDC51', label: 'Four princesses' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-114',
        title: 'LAST COLONIST',
        description: "A run-and-gun shooter in three.js with 2D pixel-art sprites lit like a 3D scene. The colony ark HALCYON has drifted for three hundred years, and your cryo pod opens early: the Hive came aboard while you slept and has been carrying the other colonists home in cocoons to feed its young. You are the last colonist awake. Run, jump, aim eight ways and hold fire through four decks of the derelict ark (the Cryo Deck, Hydroponics, the Reactor Ring and the Command Spine), steal a shuttle after the Hive ship, and fight across four sectors of its homeworld to the Queen's Larder. Shoot open cocoon pods to free colonists (each one patches you up), grab Spread, Lance and Rocket capsules, and throw flares that light up the room, then explode and wipe out enemy fire. Skitters, wisps, acid-spitting plants, hijacked turrets, charging brutes and hatching nests stand in the way, steam vents and acid troughs line the floors, and every second sector ends in a locked-room boss: the Brood Mother, the security mech WARDEN-9, the burrowing Gravemaw and the Hive Queen herself. Every sprite is painted in code with a normal map made from its own shape, so muzzle flashes, rockets, flares, wall lamps and glowing acid shade the flat characters from the side the light comes from, under bloom, chromatic aberration and a pool of point lights. Eight seeded sectors, three endings depending on how many colonists you saved, a synthwave score, Normal and Hard, and keyboard, gamepad or touch.",
        icon: '\uD83D\uDE80',
        folder: 'game-114',
        version: '1.1.0',
        cssClass: 'last-colonist',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDD2B', label: 'Run and gun' },
            { emoji: '\uD83D\uDCA1', label: 'Lit pixel art' },
            { emoji: '\uD83D\uDC7E', label: 'Alien hive' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-115',
        title: 'Hearthwick',
        description: "A cozy, idle-friendly town builder in three.js. You start with one small hut, one neighbour and a lot of trees: tap them for wood and stone, build a Woodshed, give villagers jobs, and follow the Town Journal chapter by chapter, because every finished entry pays out and, with enough Renown, lets you upgrade the Hall (Hearth Hut → Cottage → Lodge → Manor → Town Hall → Grand Hearthhall), which opens more of the 32 buildings and more land: farms, an orchard, a river dock, a Carpenter, Mill, Weaver, Smithy and Alchemist, a Tavern, an Inn, an Item Shop, a Market, a Chapel, a Library and fountains. Villagers arrive at the gate with skills (woodcraft, mining, farming, fishing, foraging, smithing, cooking and more) and traits, and six special folk move in with town-wide perks. Build the Adventurers' Lodge and hire heroes (warriors, archers, mages, rogues, clerics) who go on quests for you in seven regions, come home hungry, tired and a little hurt, eat at your Tavern, sleep at your Inn and spend their gold at your Item Shop, which you stock with gear you crafted, from wooden swords to dragon mail. Cook 13 dishes, brew potions, set stock targets and prices, research 34 upgrades, and hold off raiders at dusk. There is no combat on screen. Everything keeps working while you are away: reopen the game and a welcome-back sheet tells you what the town got up to. Hand-painted buildings (every one of the 95 upgrade stages), trees in four seasons and a painted cast of heroes, villagers and special folk stand in a lit 3D diorama with seasons, weather, a day and night cycle where windows and forges glow, tilt-shift and bloom; a music-box day theme, a lullaby at night and a fiddle jig on festival days play over birdsong, crickets and rain. The whole campaign ends with the Dragon's Roost, then the town is yours to keep cozy.",
        icon: '\uD83D\uDED6',
        folder: 'game-115',
        version: '1.2.0',
        cssClass: 'hearthwick',
        genre: 'cozy',
        tags: [
            { emoji: '\uD83C\uDFE1', label: 'Town builder' },
            { emoji: '\u23F3', label: 'Idle & offline' },
            { emoji: '\u2694\uFE0F', label: 'Hero economy' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-116',
        title: 'SOLITAIRE FROM OUTER SPACE',
        description: "A TriPeaks solitaire roguelike deckbuilder told as a 1950s B-movie in three reels, in vanilla JavaScript and Canvas 2D with no asset files. Something fell out of the sky over Gila Flats, Nevada, and the visitors have one law: a planet is won or lost at the card table. Every creature deals its own table of cards in a TriPeaks layout (twin peaks, a saucer, a rocket, three towers, a diamond, a great pyramid for the bosses), and your deck is the stock. Play face-up cards one rank above or below the card on the beam (K and A wrap round) to chain them, and every card does what its suit does: Rays blast, Rockets punch through shields, Shields block and Atoms charge your gadgets, all of it bigger the longer this turn's chain. Clear the whole table for a Clean Sweep. Each turn starts with a free card from your stock on the beam, then two draws; your own cards fire when they land (a Death Ray zaps, a Force Field shields, a Wild Card takes anything, Jet Boots and Rocket Fuel are Quick and give the draw back), and the creature telegraphs its next move: attacks, shields, growing, jamming Martian Static and Space Slime into your stock, or freezing your cards. Spend charge on gadgets (a Ray Pistol, a Wild Beam, a Disintegrator, a Jetpack, a Freeze Ray, an Atomic Bomb and more). Pick your road up a branching map through Gila Flats in 1957, a Moon base in 1959 and the Mothership in 1961: fights, elites, a roadside diner to rest or tinker, the Army Surplus store, strange broadcasts (a mad scientist, a drive-in double feature, a crashed saucer, the Fortune Machine) and treasure, against 21 creatures from giant ants, tin troopers and a little blob to the Colossal Gila, the Brain from Planet X and the Overlord. Seventeen souvenirs, upgrades at the diner, every creature, card and backdrop drawn in code with googly eyes and a fat ink outline under film grain, and a theremin score with an organ, a walking bass and bongos. Mouse, touch, keyboard or gamepad; a bot plays whole runs in the tests to balance it.",
        icon: '\uD83D\uDEF8',
        folder: 'game-116',
        version: '1.1.0',
        cssClass: 'solitaire-from-outer-space',
        genre: 'strategy',
        tags: [
            { emoji: '\uD83C\uDCCF', label: 'Solitaire roguelike' },
            { emoji: '\uD83D\uDC7D', label: 'B-movie sci-fi' },
            { emoji: '\uD83C\uDFBB', label: 'Theremin score' },
            { emoji: '\uD83D\uDD8C\uFE0F', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-117',
        title: 'PERIHELION',
        description: "A twin-stick shooter on tiny turning asteroids, in three.js with no asset files, styled after the grand space films of the late sixties. You stand in the middle of the screen and the rock rolls beneath your feet as you walk: each asteroid is a sphere wrapped in a maze of white station walls, carved on a cube-sphere grid, and its surface curves away to a horizon so close you can walk round it in half a minute. Silence every beacon (red-eyed turrets that track you, fire bursts and rings of bolts, and launch pods, darts and black slab-shards from their hangars when they see you) and a black monolith gate rises from the rock on a column of light; step into it and a slit-scan star gate carries you to the next asteroid. Eight of them, among the moons of a ringed gas giant, toward the sun, ending at the Monolith itself behind its pylons' shield. Bolts fly great circles, so a shot can come round the rock behind you; dash through fire, grab repairs and weapon crystals, follow the edge arrows the shortest way round. A calm mission computer talks you through it. Hard sunlight and black shadows, a regolith of craters baked on the GPU per asteroid, a shader sky with three layers of stars, a galactic band and the gas giant traced as a lit sphere with its storm and ring, bloom and a 70 mm film grade; a drifting cluster score, a waltz on the title, and your own breathing in the helmet. Mouse and WASD, arrows, gamepad twin sticks or two touch sticks; Cadet and Commander difficulty; a bot plays whole campaigns in the tests to balance it.",
        icon: '\uD83C\uDF11',
        folder: 'game-117',
        version: '1.1.0',
        cssClass: 'perihelion',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDD79\uFE0F', label: 'Twin-stick shooter' },
            { emoji: '\uD83E\uDE90', label: 'Spherical mazes' },
            { emoji: '\uD83C\uDF9E\uFE0F', label: '1968 space film' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-118',
        title: 'The Kids Table',
        description: "A Thanksgiving merge game in three.js with no asset files, drawn in a warm autumn dining room seen from above. You are at the kids' table and Grandma says the big table is full this year, so you merge your way to a seat at it. Tap the Pumpkin Patch, the Craft Box and, as your table grows, the Turkey Coop and the Wheat Barrel to put items on a small 6 x 7 board, and drag two of the same together to make the next tier: a seed becomes a sprout, a mini pumpkin, a pumpkin, a pie and a blue-ribbon pie; an egg a chick, a poult, a gobbler with a full tail fan, a roast turkey and a feast platter; wheat a flour sack, dough, rolls, a bread basket and a cornucopia; a crayon a paper leaf, a place card, a handprint turkey, a pilgrim hat and a thankful tree. Guests with drawn faces sit down with orders (Grandma Rose, Pilgrim Pete, Tess the Turkey and five more), and you serve them by tapping their card or dragging a dish onto it for coins and stars. Stars buy a bigger table (the Card Table, the Dining Table, the Head of the Table) that uncovers more of the board and brings a new generator, and five courses of the Dinner Plan give you longer goals and an ending: finish them all and the kids are invited to the big table. It follows the merge-game rules the way a primer lays them out: generators are pieces you can move (generator zoning), a full board with nothing to merge is a board lock with a compost bin as the way out, top-tier items are orphans if you push past what anyone wants, and generators earn their charges back while you are away. Mouse, touch (the dish rides above your finger), keyboard or gamepad, a calm-motion setting, a warm procedural score, and a bot that plays whole dinners in the tests to balance it.",
        icon: '\uD83E\uDD83',
        folder: 'game-118',
        version: '1.1.0',
        cssClass: 'the-kids-table',
        genre: 'puzzle',
        tags: [
            { emoji: '\uD83E\uDDE9', label: 'Merge puzzle' },
            { emoji: '\uD83C\uDF83', label: 'Thanksgiving' },
            { emoji: '\uD83D\uDCCB', label: 'Quests & goals' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-119',
        title: "THE HERO'S MERCHANT",
        description: "A travelling-merchant trading game in a painterly chibi HD-2D realm, in three.js with no asset files. You inherit your grandmother's handcart in the farming village of Hearthmere and set out across thirteen towns in five regions, buying where a thing is made and selling where it is wanted: every town has its own shops (a general store, a smithy, an apothecary, an outfitter, a jeweler, a trade exchange), each with its own prices that drift, react to festivals, blights, wars and fevers, and move when you trade. Your wagon is a grid inventory in the spirit of Resident Evil's attach\u00e9 case: items take rectangles you drag and turn, small goods stack, weight slows the road, you can favourite and junk-mark things, sort with one tap, and keep a vault at Guild Houses. Craft ten kinds of gear at ten levels in forges, tanneries, alchemists, jewelers and kitchens, sell to visiting heroes who pay a premium, and work through fifty-eight quests from notice boards, townsfolk and couriers. Merchant level opens new regions, better wagons and better recipes; the Hero, Kaelen Dawnward, turns up chapter by chapter, and at the end asks for the Ultimate Kit: a weapon, armor, helm, shield, boots, amulet, healing draught, elixir, rations and a camp kit. Offer him what you can make and be rated on the levels of the ten pieces, from Peddler to the Hero's Merchant. Painted chibi people with smooth ink outlines and dry-brush colour stand in lit 3D dioramas under a tilt-shift camera, with bloom, a day-and-night cycle and a world map you pan and pinch. Mouse, touch, keyboard or gamepad; a planning bot plays whole campaigns in the tests to balance the economy.",
        icon: '\uD83D\uDED2',
        folder: 'game-119',
        version: '1.1.0',
        cssClass: 'heros-merchant',
        genre: 'strategy',
        tags: [
            { emoji: '\uD83C\uDF92', label: 'Inventory trading' },
            { emoji: '\uD83D\uDDE1\uFE0F', label: 'Fantasy merchant' },
            { emoji: '\uD83C\uDFA8', label: 'Painterly chibi HD-2D' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-120',
        title: 'HEXAPOD RISING',
        description: "A third-person mech shooter in three.js with no asset files. You pilot MITE, a puny six-legged survey walker, across six battle-scarred alien landscapes toward the Skarn main camp, to rescue the colonists they captured from the colony of Haven's Rest. The legs are a real inverse-kinematics rig: every foot plants on the terrain, steps in a tripod gait, and the hull tilts to the ground under it. The fields are generated, proved crossable for the weakest walker and shaped by craters, wrecks, spires, boulders and hazard pools of fire, acid, quicksand, black ice, lava and hive goo; rubble shorter than your legs' clearance is simply stepped over. Fight Skarn troopers, rocketeers, wasp drones, stalker walkers, bulwark tanks and turrets in camps and drop-pod ambushes, shoot open the orange pods to free their colonists, and jump the shockwaves. Five bosses with two to four phases each close five of the missions: the Gatekeeper tank, the artillery Siege Strider whose shell opens to expose its core, the burrowing Glacier Leviathan that erupts under you, the Cinder Titan fed by shield pylons while the arena floor turns to lava, and the four-phase Warlord with orbital strikes. After every mission the field hangar sells five upgrade tracks of six tiers (guns, missiles, armour, fuel, legs) and every upgrade makes the walker physically bigger, from a puny survey spider to a giant war machine. Explosions throw bouncing debris, fireballs, shockwave rings and scorch marks under bloom; the story runs by radio. Keyboard and mouse, touch twin-stick or gamepad, and a bot that plays the whole campaign in the tests to balance it.",
        icon: '\uD83D\uDD77\uFE0F',
        folder: 'game-120',
        version: '1.1.0',
        cssClass: 'hexapod-rising',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83E\uDD16', label: 'Mech shooter' },
            { emoji: '\uD83D\uDC7E', label: 'Multi-phase bosses' },
            { emoji: '\uD83D\uDCA5', label: 'Explosions & physics' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-121',
        title: 'ARCANA WAGON',
        description: "A first-person fortune-teller adventure in three.js, with 3D characters made with Meshy and painted art made with fal. You have inherited Madame Orla's plum-coloured wagon: sit at the round table under a velvet canopy as the people of Hollowmere come to your door, and read their fortunes. The crystal ball shows three visions (what was, what is, what comes) as a symbol in a colour; the symbol names the matter and the colour its tone. Some visions are clouded, so you must read the omens in the room (petals, a raven at the window, thunder, a gust through the journal), trust the client's own worry, or spend a Focus. Then lay three of twenty-two hand-drawn tarot cards, upright for a boon and reversed for a bane, and tell it plainly, gently or as a grand show to suit the guest. Every reading teaches you the language of the universe, written into a Codex, and raises you from Fledgling Seer to Arcanist Royal. Over seven days, the Second Prince comes to your wagon in secret: his father the King is wasting, and his brother Prince Aldric smiles too kindly. Gather five clues from a nervous cupbearer, a courier, a captain, an apothecary and a veiled lady, and give the Prince the grand reading on the eve of the Harvest Moon Fair. Four endings. Between readings you can study, or spend your evenings with one of three villagers: Elias the blacksmith-poet, Mirabel the sceptical apothecary or Wren the wandering minstrel, each with four evening scenes and a festival night. Keyboard, mouse, touch or gamepad, and a bot that plays the whole story in the tests.",
        icon: '\uD83D\uDD2E',
        folder: 'game-121',
        version: '1.2.0',
        cssClass: 'arcana-wagon',
        genre: 'story',
        tags: [
            { emoji: '\uD83C\uDCCF', label: 'Tarot narrative' },
            { emoji: '\uD83D\uDC98', label: 'Romance' },
            { emoji: '\uD83D\uDC41\uFE0F', label: 'First person' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' },
            { emoji: '\uD83E\uDDD9', label: 'Meshy 3D characters' }
        ]
    },
    {
        id: 'game-122',
        title: 'Rainglass',
        description: "A cozy lo-fi game on a rainy night train, made for flow, focus and the small joy of finishing things. At every station the window is misted over: guide a single drop of rain across the glass to wipe it clear and see what is out there. Wiping fresh mist spends the drop's water, so roll over the rain beads that land on the glass to drink them up, or tap the glass to roll the near ones in; take on too much and the drop grows heavy, slides, and runs off the sill in a clean streak, and a fresh one beads at the top. Keep wiping and the music fills in around you: every patch of glass you clear plays a note on the beat, in key, over a swung lo-fi loop of soft electric piano, brushed drums, bass, tape wobble, vinyl crackle and rain. Each view hides three curios (a heron in the pond, a cat in a lit window, an owl in the pines, a whale's tail) written on the glass in handwriting as you uncover them. Clear most of the pane and the rest melts away, and the view becomes a postcard on the sill, with a gold seal if you spotted everything yourself. Eight stations from Willow Halt at dusk to Dawn Terminus at sunrise, then the train runs back round through the small hours with a rarer curio at each, until the album holds all thirty-two. No timer, nothing to lose. Every scene, drop and note is made in code.",
        icon: '\uD83C\uDF27\uFE0F',
        folder: 'game-122',
        version: '1.1.0',
        cssClass: 'rainglass',
        genre: 'cozy',
        tags: [
            { emoji: '\uD83C\uDF75', label: 'Cozy lo-fi' },
            { emoji: '\uD83D\uDCEE', label: 'Collection' },
            { emoji: '\uD83E\uDDD8', label: 'Flow & focus' },
            { emoji: '\uD83D\uDD8C\uFE0F', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-123',
        title: 'Atlas of Ink',
        description: "A cartographer's commission game in Canvas 2D with no asset files. You are a mapmaker in a fantasy kingdom with a scrying quill, and the island is hidden: you chart it a disc at a time. Hold the scry key to focus and release to cast: standing still builds focus, moving bleeds it, and a steady cast is wide and true while a rushed one is small, smudged and blind to anything small (a town, an ore vein, a reef). Six clients hire you in a season, and each uses your map for real. Farmer Hobb ploughs where you say there are plains; the dwarf Brunna Deepdelve wants every ore vein found; Sir Kael follows the road your chart shows, swamps, fords and mountain passes included; Captain Mara steers by your sea lane and a reef you missed breaks her keel; Sister Ione wants every shrine; King Aldric wants his whole borderlands drawn true. Their journeys play out on your parchment (a walker or a ship tracing your route, a red X where the map lied) and you earn up to three stars and points for each, with ranks from Apprentice Scribe to Royal Cartographer. Every world is built from a seed (rivers, lakes, biomes, harbours, ruins, lane reefs) and every commission is proved solvable. Watercolour washes with hand-drawn mountains, trees, waves and inked coastlines; faded ink where you were unsure; a feather quill with a shaking spell edge; a title screen that charts a map by itself; a hum that rises with your focus and a quiet music box; keyboard, gamepad or touch.",
        icon: '\uD83D\uDDFA\uFE0F',
        folder: 'game-123',
        version: '1.1.0',
        cssClass: 'atlas-of-ink',
        genre: 'rpg',
        tags: [
            { emoji: '\uD83E\uDDED', label: 'Cartography' },
            { emoji: '\uD83E\uDEB6', label: 'Hold to focus' },
            { emoji: '\uD83D\uDCDC', label: 'Commissions' },
            { emoji: '\uD83D\uDD8C\uFE0F', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-124',
        title: 'Wrack & Wonder',
        description: "A first-person survival and research adventure in three.js with no asset files. You wash up on a small island that hums, and you are about to become the first person in the world to learn magic, with nobody to teach you. In a hut on the bluff you find a stranger's home-made instruments: an alembic that boils a reagent down to what it carries, bells that ring sour between things that hate each other, and an orrery that knows the hour each power waxes. A spell is a line of glyphs (a ringed shape and one or two bare words, each fed a reagent), but which glyph means what, which end the shape goes on, what every reagent carries, which words are opposed and when each is strongest are all generated from the seed, so what you learned last life is only the method. Your notebook keeps nothing but evidence, with a logic grid for your own guesses. Survive cold nights and hunger, rescue Nib the goblin from cursed thorns, wake three standing stones in Whisperwood, Ember Fen and the Highmoor, then unweave the thornwall, walk across the black moat on frost and climb the keep on an updraft to free Elowen, the girl who built the hut and has hung inside one stopped moment for a year. She can feel you learning. Find her echoes by lantern-light at night, and the ending may be more than gratitude. Keyboard, mouse, touch or gamepad, and a bot that researches from its own notebook to finish the game in the tests.",
        icon: '\uD83E\uDE84',
        folder: 'game-124',
        version: '1.1.0',
        cssClass: 'wrack-and-wonder',
        genre: 'rpg',
        tags: [
            { emoji: '\u2728', label: 'Seeded magic' },
            { emoji: '\uD83D\uDD2C', label: 'Research' },
            { emoji: '\uD83C\uDFDD\uFE0F', label: 'Survival' },
            { emoji: '\uD83D\uDC98', label: 'Romance' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-125',
        title: 'SEEDFALL',
        description: "A narrative first-person sci-fi adventure with idle terraforming, in HD-2D three.js. You wake alone on the colony ship Ark Meridian: a coolant failure is spreading through the cryo-lattice, and in 365 days forty thousand sleepers wake whether the planet below is ready or not. TILLY, the ship's anxious, funny mind, teaches you the ropes. You can't go down yourself, so you drive bots through their own eyes: gather metal, crystal, plants and animals, fight what fights back, find the black boxes of VESPER, the terraform mind that went quiet before you arrived, and walk home to the beacon before the battery dies. Sequence the genomes you bring back and blend two in the Gene Lab: each strain scrubs toxins, calms the fauna or greens the soil of one zone, and the ground itself changes the next time you land. Research three skill trees on game days while you're away, build six generations of bot from the bucket-armed Sprout to the Gardener, drop harvesters, found bot colonies, unlock six zones from Landfall Meadow to the Heartroot, and face the Rootmother, where you decide what happens to VESPER. Four endings, from the Chorus Garden to Reveille. Walk the station in first person; pixel sprites lit in 3D under bloom and tilt-shift; painted key art, portraits of TILLY in five moods and VESPER, zone cards and ending illustrations generated with fal; a planet in the window that turns green as you work; generative music; keyboard and mouse, touch or gamepad.",
        icon: '\uD83C\uDF31',
        folder: 'game-125',
        version: '1.1.0',
        cssClass: 'seedfall',
        genre: 'story',
        tags: [
            { emoji: '\uD83D\uDE80', label: 'Sci-fi' },
            { emoji: '\uD83E\uDDEC', label: 'Gene splicing' },
            { emoji: '\u23F3', label: 'Idle research' },
            { emoji: '\uD83E\uDD16', label: 'Bot generations' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-126',
        title: 'EMBERSPIRE',
        description: "A 16-bit endless tower RPG with painted pixel art generated with fal and music, sound and voices generated with ElevenLabs. A black tower rose over the town of Hearthmere thirty years ago and nobody has seen its top. Climb it a floor at a time in side-view turn-based battles (charge-time turns, elements and weaknesses, poison, stun, haste and barriers, auto battle and auto-climb) against seventy kinds of monster across ten strata, from the Mossy Undercroft to the Skyreach Summit, with a mini boss every 5th floor and a true boss every 10th; past floor 100 the strata return Ascended and the climb never ends. Between climbs: recruit nine heroes at the tavern, evolve each into one of two advanced classes and ascend them, learn 108 skills, upgrade and reforge your gear and hunt sixteen uniques, take daily bounties at the guild, spend each evening with a companion in forty bond scenes (some of them romances) and claim a daily bonus and the town's idle tithe while you're away. Keyboard, gamepad or touch.",
        icon: '🗼',
        folder: 'game-126',
        version: '1.2.0',
        cssClass: 'emberspire',
        genre: 'rpg',
        tags: [
            { emoji: '⚔️', label: 'Turn-based' },
            { emoji: '🗼', label: 'Endless tower' },
            { emoji: '🍺', label: 'Tavern & bonds' },
            { emoji: '⏳', label: 'Idle' },
            { emoji: '🖌️', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-127',
        title: 'The First Dragon Prince',
        description: "A raising sim with visual novel scenes, painted with fal and fully voiced with ElevenLabs. Three hundred years of war between Aurelmere and the dragons ended with a prince and the Ember Queen in love, and an egg that hatched ten years after they were gone. The old King gives the half-dragon boy to you to raise; on his eighteenth hatch-day the court will judge what he has become. Each month spend a Free Day in the city (visit friends with gifts, talk with him, shop, take quests from the Guild Hall, pray, see a play), then plan three periods of lessons, jobs, rest, quests and expeditions into six regions, where 36 painted creatures and their masters take the stage, and watch his Stress and his dragon blood. Six childhood friends grow up beside him, each with four heart scenes and a Starfall Night, and any of them can become his partner. Fifteen story scenes with choices, a Harvest Festival, eighteen endings from Dragon Overlord to the First Dragon King and his royal wedding, 68 illustrations, 501 voiced lines and an album that replays every cutscene. Mouse, keyboard, gamepad or touch.",
        icon: '🐉',
        folder: 'game-127',
        version: '1.2.0',
        cssClass: 'dragonprince',
        genre: 'story',
        tags: [
            { emoji: '👑', label: 'Raising sim' },
            { emoji: '📖', label: 'Visual novel' },
            { emoji: '💕', label: 'Six romances' },
            { emoji: '🎭', label: '18 endings' },
            { emoji: '🎙️', label: 'Fully voiced' }
        ]
    },
    {
        id: 'game-128',
        title: 'Gemheart Saga',
        description: "A match-3 fantasy RPG in 32-bit pixel art painted with fal, with music, sound and voices generated with ElevenLabs. Something in the east is drinking the light of the Vale. Choose one of four heroes (an exiled knight, a tide mage, a half-elf ranger or a lantern monk) and each walks the Vale in a different order, meets different people and hunts a different nemesis across ten chapters to the Gloam Sovereign. Battles are real time and fluid: swap gems while others are still falling, chain cascades, make line, bomb and prism gems, fill four colours of mana for your skills, and break the stone, chains and doom gems your foes throw onto the board. Between quests, grow a three-branch skill tree, buy and upgrade gear, and build up Briarwick: an inn, a market, a temple, an armory, a farm, a lumber mill, a mine, a mage tower and the town hall that gates them, which keep producing gold and materials while you're away, plus a daily gift with a streak and a harvest festival. Mouse, keyboard, gamepad or touch.",
        icon: '💎',
        folder: 'game-128',
        version: '1.5.0',
        cssClass: 'gemheart',
        genre: 'rpg',
        tags: [
            { emoji: '💎', label: 'Match-3' },
            { emoji: '⚔️', label: 'Four tales' },
            { emoji: '🏘️', label: 'Village & idle' },
            { emoji: '🎙️', label: 'Voiced' },
            { emoji: '🖌️', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-129',
        title: 'HOLLOWDEEP',
        description: "A first-person dungeon crawler in the tradition of Wizardry and Etrian Odyssey, with PlayStation 2-era looks: painted walls under torchlight in three.js, fog closing the corridor, and big painted monsters standing in front of you, art generated with fal and music, sound and every voice generated with ElevenLabs. Forty years ago the ground under the mountain town of Brindlemoor split open, and the hole has no bottom anyone has found. Hire up to five delvers at the Adventurers' Guild from six classes (Fighter, Knight, Thief, Mage, Priest, Ranger; 33 skills), three in the front row and two shooting and casting from the back; gear them at Odo's, rest them at Marta's inn (or the stables when you're broke), raise the fallen at the Temple of the Dawn, and take work from the voiced townsfolk and the tavern's bounty board: slay the guardians, find a lost locket or a moonpetal, rescue delvers who then join you. Then walk through Old Ansel's gate one grid square at a time, filling in the automap, opening chests, drinking from fountains and dodging the Lantern Reaper that hunts you on deeper floors. Battles are turn-based Wizardry rounds against 48 monsters across eight strata (catacombs, a glowing grotto, drowned halls, a dwarven foundry, a frozen ossuary, a thornwood, a clockwork vault, a starsunk sanctum), with rows, weaknesses, statuses and spells. Every fifth floor a guardian stands in the only way down; beat it and the warp stones send you straight past it next time. Past floor 40 the strata return as Echoes, stronger and stranger: the dungeon never ends. Narrated, voiced heroes, nine music tracks; keyboard, gamepad or touch.",
        icon: '🏰',
        folder: 'game-129',
        version: '1.3.1',
        cssClass: 'hollowdeep',
        genre: 'dungeon',
        tags: [
            { emoji: '🧭', label: 'Blobber' },
            { emoji: '⚔️', label: 'Turn-based party' },
            { emoji: '♾️', label: 'Endless dungeon' },
            { emoji: '🎙️', label: 'Voiced' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-130',
        title: 'Starbase Spooky',
        description: "A 16-bit edutainment point-and-click adventure for young players, in the spirit of the 1990s CD-ROM classics, with pixel art painted with fal and every line voiced with ElevenLabs. Captain Ada Comet is away at Moon Base, so Kit, the Junior Station Keeper, runs Starbase Nine for five days with Orby, a floating robot who always has a hint. Tap anything to walk over and look at it. Every day a funny alien docks and asks three space questions, read aloud with their answers so pre-readers can play: Zorp the tourist from Glorp (the planets), Madame Gloobella the jelly opera diva (the Sun and stars), Captain Snorkel the space walrus trucker (the Moon and comets), Professor Quasar the squid scientist (how space works) and two-headed Blip & Blop (rockets and astronauts). A wrong answer just gets a gentle try again, and every fact goes into Kit's Space Book. Something breaks every day too: connect the wires to light the Star Garden, pick batteries that add up to power the Snack-O-Tron, put the planets back in order to fix the telescope, and repeat the blinking fuse lights. And the station is haunted. Lights flicker, a ghost drifts past, something hums on the radio, the cookies vanish and a cable has tiny bite marks. Walk between rooms with the arrows on the toolbar or at the edges of each room (the one toward the next job glows), keep the clues and gadgets you find in a backpack on the toolbar, solve the mystery, bake a Glow Cookie and follow the glowing footprints into the air vents to meet Wisp, a lost baby Glimmerling, then play her mama's song to call a space whale made of starlight to the window. Nobody can lose; star stickers and a Station Keeper certificate at the end. Mouse, touch, keyboard or gamepad.",
        icon: '👻',
        folder: 'game-130',
        version: '1.2.2',
        cssClass: 'starbase-spooky',
        genre: 'story',
        tags: [
            { emoji: '🚀', label: 'Edutainment' },
            { emoji: '👽', label: 'Funny aliens' },
            { emoji: '🔍', label: 'Mystery' },
            { emoji: '🎙️', label: 'Fully voiced' },
            { emoji: '🖌️', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-131',
        title: 'Fray & the Spiral Isle',
        description: "A chill, meditative first-person journey in three.js with nothing that can hurt you and no clock. You are a new mage, sent for by an island that is not on the maps: seven peoples lived there once, finished what they came to do, tidied up and went on, leaving their quiet places behind. On the shore you find Fray, a small goblin hurt under a fallen shrine; moonmint heals her, but the quartz dust has taken her sight. She gives you the pendant she was carrying, a silver spiral with seven empty settings, and comes with you. Each place holds a story and a gem, and each gem opens the way to the next: the Leaf Gem grows the vine up the cliff to the Golem Fields, the Stone Gem rolls the boulder from the crystal caves of Glimmerdeep, the Light Gem lets you down the dark stair under Castle Hollowmere, the Wind Gem lifts you to the Aerie above the clouds, the Water Gem lets you walk down into sunken Thalune, and the Moon Gem opens the goblin door to Underhome. Fray goes where you cannot: send her into a root-way, a drain or a rain-pipe and call directions while she tells you what she feels and whether the hum is getting warmer, then have her pull the lever or bring back what she finds. Wake a golem with his heart-runes, ring singing stones in the order of an old verse, give an organ back its wandering pipes, bring three pearls to Tide Mother, and at the end guide Fray through the Listening Dark, where eyes are no use, so her tribe will say her name again. 39 inscriptions to read, eight sets of small things to find, a journal that keeps them. Paintings, textures and icons made with fal, 3D characters and props with Meshy, and music, ambience and every voice with ElevenLabs. Keyboard and mouse, gamepad or touch.",
        icon: '🌀',
        folder: 'game-131',
        version: '1.2.2',
        cssClass: 'spiral-isle',
        genre: 'cozy',
        tags: [
            { emoji: '🚶', label: 'First-person walk' },
            { emoji: '💎', label: 'Seven gems' },
            { emoji: '👂', label: 'Blind goblin guide' },
            { emoji: '🎙️', label: 'Voiced' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-132',
        title: "Giant's Vault",
        description: "An isometric action RPG in three.js that mixes Diablo's dread, Greek mythology and dual masteries and Torchlight's speed and loot pet. Before the gods left, they chained the Giants under the world; the chains are rusting, and you are a Vaultwarden. Swear one of three oaths: the Ironsworn (Warfare, built on Rage that you earn by hitting and lose by standing still), the Stormcaller (Storm: chaining lightning on Mana) or the Shadebinder (Umbra: shades and stolen life on Essence torn from the dying). At level 6 swear a second oath and become a Thunderborn, a Reaver or an Eclipse Seer, each with a synergy neither tree has alone. 21 skills in four tiers, mastery bars that unlock them, and never enough points for everything. Fight down through the Drowned Wilds and the Temple of the Tide-Eye, the Ashen Necropolis and the Ossuary, the Bronze Halls and the Giant's Vault, past Skyllith, Morwen the Ossuary Queen and Kolossar the Chained Giant, through packs, champions and rare elites with affixes. Loot fountains: common to mythic, rolled affixes with a quality bar, gems and sockets, two sets and twelve legendaries that change how a skill works. Ember the lynx-wolf fights beside you, carries what your bag can't and runs to town to sell it. Then the Vault cracks and the endless Rifts open. Telegraphed boss attacks, stagger and poise, potions with a cooldown, health globes, a one-button town portal, waystones, a loot filter and item labels. Art painted with fal, every monster, hero and prop a Meshy model, music and effects by ElevenLabs. Mouse and keyboard, gamepad or touch.",
        icon: '⛓️',
        folder: 'game-132',
        version: '1.3.2',
        cssClass: 'giants-vault',
        genre: 'dungeon',
        tags: [
            { emoji: '⚔️', label: 'Action RPG' },
            { emoji: '🌩️', label: 'Dual masteries' },
            { emoji: '💎', label: 'Loot hunt' },
            { emoji: '🐺', label: 'Loot pet' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-133',
        title: 'Lanternhall',
        description: "A fantasy visual novel with mini-games and a light idle streak, set behind the quest desk of an adventurers' guild. You arrive in Brightmoor as the new Apprentice Clerk (choose your name and whether people call you she, he or they) and have thirty days before the guild needs a new Guildmaster. Each morning petitioners come to the desk: townsfolk, other adventurers, the Crown, and the Wild Folk who pay in acorns. Read what they say and grade the danger yourself from the Guild Handbook, creature plus number plus place plus omen, every two points a rank, Copper to Platinum; grade too low and the party you send walks into more than they were told. Manage twelve adventurers from Copper rookies to a Platinum legend: pick parties, watch them level and rank up, patch them up when it goes wrong. Spend your afternoons with five people you can fall for (a scarred swordsman who reads the board every morning, an elven mage hiding at Silver rank, the tavern's cook, a catfolk thief, the Crown's envoy), four heart events each, or work the guild's rooms in five mini-games: Stamp Rush, the Cauldron, Cartography, Dragon's Hoard dice and the Sparring Ring. The tavern till fills while you work, rooms pay in every night, parties are out for days. Rise through four reviews to Vice-Guildmaster, face the Chancellor's audit and his purse, a dragon who wants to post a quest, a raid on the Hollowdeep and a vote. Sixteen endings and five epilogues. Art painted with fal; music, effects and voices by ElevenLabs. Mouse, keyboard or touch.",
        icon: '🏮',
        folder: 'game-133',
        version: '1.2.2',
        cssClass: 'lanternhall',
        genre: 'story',
        tags: [
            { emoji: '📜', label: 'Visual novel' },
            { emoji: '🖋️', label: 'Guild desk sim' },
            { emoji: '💞', label: 'Five romances' },
            { emoji: '🎲', label: 'Mini-games' },
            { emoji: '🏁', label: '16 endings' },
            { emoji: '🖼️', label: 'DOM' }
        ]
    },
    {
        id: 'game-134',
        title: 'UFOops!',
        description: "A casual arcade abduction romp in Canvas 2D, drawn and voiced like a 1980s Saturday-morning cartoon. You are Zib, a little one-eyed alien in a slightly defective flying saucer (one dent, one duct-tape patch, an antenna that won't stay straight), and Mother is on the radio. Fly over farms, cornfields, a small town, an army base and a secret desert hangar, beam up cows, chickens, pigs, sheep, farmers and the odd golden cow, and carry them up to the Mother Ship to bank them. Shotgun farmers fire spreads at you, agents in black suits shrug off the beam and net you, tinfoil-hat conspiracy nuts zap the beam back and dazzle you with flash cameras, tanks lob shells, laser batteries mark your column and fire, and fighter jets scream across announced lanes. Drop a cow on an agent's head and beam him up while he sees stars; drop a pig on a tank and it's scrap. Every hit knocks a specimen loose and adds a defect: sputters, hiccups and honks until you find the duct tape. Between episodes Mother grades you on a report card (quota, variety, her special order, extras and dents) from D to A+, then lets you pick a repair: a bigger hold, a wider beam, more hull, faster thrusters. Eight episodes end with General Grumbles in the Buzzkill 9000, a tank the size of a barn that only falling livestock can stop. Art painted with fal; music, effects and the voices of Mother, Zib and the General by ElevenLabs. Keyboard, gamepad or touch.",
        icon: '🛸',
        folder: 'game-134',
        version: '1.1.2',
        cssClass: 'ufoops',
        genre: 'arcade',
        tags: [
            { emoji: '🐄', label: 'Abduction' },
            { emoji: '📺', label: '80s cartoon' },
            { emoji: '📝', label: 'Report cards' },
            { emoji: '🎙️', label: 'Voiced' },
            { emoji: '🖌️', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-135',
        title: 'Hard Hat Harbor',
        description: "A cozy construction game in three.js, made in the spirit of the toy-truck CD-ROM games of the 1990s. You have a toy box of eight vehicles (a dump truck, a bulldozer, an excavator, a road roller, a crane truck, a wrecking crane, a loader tractor and a cement mixer) and a small seaside town that needs fixing. Mayor Maple and five townsfolk hand out ten jobs from a job board, each explained out loud: patch the potholes on Main Street, bulldoze a rockslide into the quarry crusher, crane a new roof onto the school, dig footings, pour concrete and lift the spans of a bridge across the river, lay a farm lane and scoop the rocks out of Farmer Gus's field, swing the wrecking ball at the old cannery and clear the rubble, turn the lot into a park with a duck pond, build three houses on the east bank, a playground, and at last a statue in the town square. Swap vehicle on the spot with a puff, follow the yellow arrow, hold the button to dig and pour, time the crane's swinging hook, and honk the horn whenever you like. Every job changes the town for good, nothing can go wrong, and quick work earns three stars and, in the end, the Golden Hard Hat. Vehicles and buildings are Meshy models; the townsfolk and title are painted with fal; music, effects and every voice are by ElevenLabs. Keyboard, gamepad or touch.",
        icon: '🚜',
        folder: 'game-135',
        version: '1.1.2',
        cssClass: 'hard-hat-harbor',
        genre: 'cozy',
        tags: [
            { emoji: '🚧', label: 'Construction' },
            { emoji: '💿', label: '90s CD-ROM' },
            { emoji: '🏗️', label: 'Eight vehicles' },
            { emoji: '🎙️', label: 'Voiced' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-136',
        title: 'Pinch & Place',
        description: "A cozy isometric room builder in three.js with a claymation look. Pinch furniture, toys, rugs, lamps and pictures out of plasticine at the Clay Bench (sixteen things, three sizes, three to five shapes each, sixteen clay colours in two slots, patterns, painted pictures, warm or cool lamps), then place them in cut-away diorama rooms: beds and sofas on the floor, rugs underneath, lamps, plants and toys up on tables, desks, shelves and mantels, pictures and clocks on the walls. Eight rooms are each for someone, with a brief of needs and wishes: Pip's first room, Mo's reading nook, the twins' playroom, Nonna's kitchen, Mr. Biscuit's living room, Juno's attic studio, Fern's greenhouse parlour and Grandma Clay's cabin, plus a Free Studio. Finish a room to be rated on the brief, colour harmony, balance, fullness, variety and cosiness, with up to three stars. Then photograph it: turn the room, set the light from morning to night (the lamps and the fire glow), add a film filter and a miniature tilt-shift blur, frame it as an instant photo or a postcard, save or share it, keep it in an album, or copy a link that rebuilds your diorama for whoever opens it. Every model and the clay shader with its thumbprints are made in code; the portraits, the title and the paintings in the frames are by fal; music and sound by ElevenLabs. Mouse, keyboard or touch.",
        icon: '🏺',
        folder: 'game-136',
        version: '1.1.2',
        cssClass: 'pinch-and-place',
        genre: 'cozy',
        tags: [
            { emoji: '🏠', label: 'Diorama' },
            { emoji: '🟠', label: 'Claymation' },
            { emoji: '📷', label: 'Photo mode' },
            { emoji: '⭐', label: 'Rated rooms' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-137',
        title: 'SHARDFRAME',
        description: "A 1990s-anime voxel bullet heaven in three.js. Pilot Shardframe Unit-07, a sunset-orange walking mech, off the flying carrier Skylark against the Cubeborn, monsters made of glowing cubes. Your guns fire on their own; you move, hold the MAGNET and fire OVERDRIVE (with a cut-in, speed lines and all). Everything you destroy bursts into physics voxels that fly, bounce and stack: red for XP, blue for shield, green for repairs, gold for credits. Pull them in, or leave them lying as temporary walls that monsters and their spit can't pass (yours can) until they fade or get chewed through. The ground is voxels too: wide, natural, noise-shaped battlefields of fine voxels with no dead ends to be cornered in, where rockets, lasers and stomps break rock into rubble cover. Twelve sorties across the Glass Prairie, the Rust Canyons and a Neon Megalopolis: free caged civilians, burn down hives, hold out for the lift, and beat three kaiju. Collected voxels also charge the Shard Beam, a huge piercing beam that cuts through rock, on a cooldown; tap or click a monster or hive to focus fire on it; arrows point to the objectives, and a klaxon and a red outline warn when the mech is about to go down. Level up mid-sortie with 13 cards; between sorties, refit the mech with 12 parts in five slots (Vulcan, Scatter, Lance Laser; rockets, mortar, saw drones; plating, barrier, reactor; three kinds of legs). The twelve people you rescue move aboard and, in real time even while the game is closed, leave you gifts: credits, bentos, charms, tune-ups. A narrated opening cinematic (skippable), fal-painted cel art and portraits, ElevenLabs music, effects and voices. Keyboard, gamepad or touch.",
        icon: '🤖',
        folder: 'game-137',
        version: '1.3.2',
        cssClass: 'shardframe',
        genre: 'arcade',
        tags: [
            { emoji: '🤖', label: 'Mecha' },
            { emoji: '🧊', label: 'Voxels' },
            { emoji: '📼', label: '90s anime' },
            { emoji: '🎁', label: 'Idle crew' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-138',
        title: 'Lanternhollow',
        description: "A cozy fantasy dungeon builder in three.js. Roll a seed and watch wave function collapse grow each level out of little 3×3 tiles (tunnels, chamber walls, doorways, pools, streams, waterfalls and wells) placed only where their edges agree, then proved: every corner reachable from the stairs, or it grows again. Stack up to five levels and move between them with the depth slider; mix in more tunnels, chambers, water or wells; theme each level as a woodland burrow, stone keep, brick cellar, cavern, mossy ruin, crystal grotto or frost hollow; fill them with friendly Meshy-made residents (sleepy slimes, mushfolk, a moss golem, a goblin cook, a drowsy dragon on her hoard), hoards, braziers, campfire camps, bookshelves, tea tables and glowcaps. Paint squares and the rest regrows around them; place or tidy anything by hand. Every wall and floor has parallax occlusion mapping, and barred peek windows and wells show whole rooms by interior mapping. Share it with a link that rebuilds exactly your dungeon, and walk it in first person by lantern light, meeting every friend and finding every hoard. Keyboard, mouse, gamepad or touch.",
        icon: '🏮',
        folder: 'game-138',
        version: '1.1.2',
        cssClass: 'lanternhollow',
        genre: 'cozy',
        tags: [
            { emoji: '🏰', label: 'Dungeon builder' },
            { emoji: '🌊', label: 'Wave function collapse' },
            { emoji: '🔗', label: 'Share links' },
            { emoji: '🕯️', label: 'First person' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-139',
        title: 'CLEAN SLATE',
        description: "A Pyramid-solitaire roguelike deckbuilder about a retired assassin who just wants to run an inn, in three.js with art painted by fal and music, sound and voices by ElevenLabs. You were Nightfall, the deadliest blade in the five cities; now every rival you ever crossed comes by, one a night, and deals their past onto your table as a pyramid of cards. Clear it with your future: pair cards to 13 (two of theirs exactly, or one of yours within one, an exact 13 being a Clean pair worth Composure), Kings go alone, and each round the rival shows what they will do when you end it: strike, slip Grudges into your deck, lock or reshuffle cards, take your tips or deal cards back. Your old Blades still work, and fast, but every one raises Notoriety (which makes every blow harder), and a rival who saw too much knife work won't trust you enough to stay. Win their trust and offer them a room, and their signature card joins your staff: the Poisoner brews bitters, the Silent Knife takes the night desk, the Critic leaves five stars. By day recruit from the market, build the Snug, the Cellar or the Quiet Garden, and rest, polish a card or let one go (letting go of a blade lowers Notoriety). Fifteen rivals over three acts, nine self-aware interludes with a Narrator who knows it is a game, and three endings decided by who you became. Fifteen fal portraits and 28 card paintings on a painted oak table; four music themes, sixteen effects and 42 voiced lines. Mouse, touch or keyboard; a bot plays whole runs in the tests to balance it.",
        icon: '🍺',
        folder: 'game-139',
        version: '1.2.2',
        cssClass: 'clean-slate',
        genre: 'strategy',
        tags: [
            { emoji: '🃏', label: 'Deckbuilder' },
            { emoji: '🔺', label: 'Pyramid solitaire' },
            { emoji: '🗡️', label: 'Retired assassin' },
            { emoji: '🎙️', label: 'Voiced' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-140',
        title: 'The Last Apprentice',
        description: "A gothic visual novel about giving the world back its colour, with art painted by fal and music, sound and voices by ElevenLabs. Three hundred years ago the Cinereal Order locked the world's magic behind seven wards, and colour drained out of everything with it. You are a scavenger picking over the castle of Ostrander Vael, the last sorcerer, a month dead; his book finds you, binds you with a geas, and his echo in its margins sends you across the continent of Velmaris to open the wards. Every painting in the game is generated in full colour and shown through a WebGL shader that greys each band of hue until its ward is open: the world starts in ash and charcoal, crimson comes back as a ripple when the Rose Ward breaks, then amber, sapphire, verdant, gold and indigo, and when the last ward opens the whole world floods with violet and every colour together. Each ward is a lock of concentric stone rings whose runes must line up, some rings dragging others with them, with hints and a Codex that will open it for you. Travel with Edda, a blind cartographer; Aldwin, a deserter knight turned blacksmith; Kestrel, a smuggler with a forbidden tattoo; and Ione, the last dryad, while Inquisitor Caius Morrow hunts you and the undying Hierarch waits on the Grey Throne. Nights at the fire let you hear their stories, and your choices decide who lives at the Starfall bridge, whether Caius turns, and whether the Hierarch is shown mercy at the very end. Nine chapters, 27 painted places, 35 illustrations and 13 portraits; 14 music themes, 13 effects and 374 voiced lines from ten voices.",
        icon: '📖',
        folder: 'game-140',
        version: '1.1.2',
        cssClass: 'last-apprentice',
        genre: 'story',
        tags: [
            { emoji: '📜', label: 'Visual novel' },
            { emoji: '🕯️', label: 'Gothic' },
            { emoji: '🌈', label: 'Colour returns' },
            { emoji: '🎙️', label: 'Voiced' },
            { emoji: '🖼️', label: 'Canvas 2D + WebGL' }
        ]
    },
    {
        id: 'game-141',
        title: 'SANDSUNK',
        description: "A cozy dig-and-collect puzzle in three.js with painted art by fal, sixteen 3D artifacts by Meshy, and music, sound and voices by ElevenLabs. You are Sela Marrow, a young magical archaeologist, and a colossal sandstone tower has been found sunk in the desert to its crown. With Quill, a fussy clockwork owl, climb down it floor by floor and tap away the sand and rubble block by block: loose sand, packed sand, sandstone, mud brick, granite, obsidian and crystal, each harder than the last. Hidden in the blocks are traps and sleeping tomb creatures, and the glowing numbers on open floor count them like Minesweeper, so a careful reader marks a block first and disarms the trap or ambushes the monster inside. Nothing kills you outright: a careless dig only hurts, and the worst that happens is the camel-drivers hauling you up to camp for a small fee. Strike rune blocks in their numerals' order, turn golden channels until light runs from a sun pedestal to a sun panel, light all five runes of a chest lock, find the key for a bronze door. Clear every block, monster and chest and the hatch opens to the next floor. Run out of stamina and climb up to camp to rest, buy potions, tonics, a Hyper Gauntlet, ward charms, blast charges and dowsing rods from Madame Zahra, spend skill points across a 13-skill tree (pickaxe power, lucky strikes, shockwaves, endurance, vitality, stonecraft, obsidian lore, crystal song, dowsing and more), and claim rolling quests for gold. Sixteen artifacts, from a Wayfinder's Compass to the Heart of the Spire, each change the rules and turn on a marble plinth in your museum as real 3D models. Sixteen story floors, three treasure vaults, the Sphinx Warden, an ending at sunrise and the endless Echo Deeps below. Every break throws tumbling debris, dust and light; mouse, touch or keyboard.",
        icon: '🏺',
        folder: 'game-141',
        version: '1.1.2',
        cssClass: 'sandsunk',
        genre: 'puzzle',
        tags: [
            { emoji: '⛏️', label: 'Dig & collect' },
            { emoji: '💣', label: 'Minesweeper-ish' },
            { emoji: '🏛️', label: '3D museum' },
            { emoji: '🎙️', label: 'Voiced' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-142',
        title: 'Kaboom Keep',
        description: "A whimsical physics cannon game in three.js with painted art by fal and music, sound and voices by ElevenLabs. Pip the Cannoneer sits behind a chunky bronze cannon on a grassy hill, and across the meadow stand toy-block castles: walls in running bond, interlocking square towers, round towers, cone roofs, wooden floors, ice windows and red crates with a bomb painted on. Every block is a real rigid body in a physics engine written for the game, so the castles stand by themselves and come down the way stacked blocks do: walls topple, floors drop, towers lean and crash, stone cracks in two, wood splinters, ice shatters and crates go off in chains. Little knights, a pompous prince, a sleepy wizard and King Bumble himself guard the battlements; knock every one of them over to clear the castle, and smash more for more stars. Five cannonballs: the honest Iron Ball, the Boom Ball (tap mid-flight to set it off early), Triple Trouble (tap to split it in three), Big Bertha, and the Boing Ball that ricochets around inside the walls. Drag to aim with a dotted arc to the landing spot, tap to fire, and the camera rides the ball in. Forty-eight castles across Greenmeadow, Frostpeak, Sunset Shire and moonlit Moonbeam Marsh (twelve hand-built, the rest from a castle generator that proves every one stands and can be won), then Endless Siege: a fresh, harder castle every time for as long as you can keep it up. Fireballs, flying chips, dust, shockwaves, slow motion on the big moments and a lot of very surprised little people. Mouse, touch, keyboard or gamepad.",
        icon: '💥',
        folder: 'game-142',
        version: '1.2.2',
        cssClass: 'kaboom-keep',
        genre: 'arcade',
        tags: [
            { emoji: '🏰', label: 'Castle smashing' },
            { emoji: '🧱', label: 'Block physics' },
            { emoji: '💣', label: 'Kaboom' },
            { emoji: '🎙️', label: 'Voiced' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-143',
        title: 'Doom & Doilies: The Sugar Siege',
        description: "The sequel to Doom & Doilies: a cosy-spooky town tycoon with castle-defence sieges, in Canvas 2D, with pixel art by fal and music, sound and voices by ElevenLabs. Lady Noxia, the Dread Lady who would rather be baking, has been found out, and instead of torches and pitchforks the village of Thistlegloom has voted her mayor. Now King Crumbleton, the Gingerbread Zombie King, is marching from the Stale Lands with the Crumb Horde. Each phase gives you a few days: build cottages, a windmill, a sugarbeet patch, a bakery and a quarry on a painted village green, keep villagers housed and hopeful, put her household to work (Lord Vellum, Pip, Madame Silkwhistle, Grizelda, Gerald and Wick, all from the first game) and meet the siege checklist of wall, watchtowers, adventurers and bake. Then the game turns into a side-on defence: you command the wall on the left and throw doilies while Sir Tobias holds the line, Moss, Lark, Brother Fennel and Ottilie fight from the walkway, and gingerbread zombies, candy-corn imps, gumdrop slimes, marshmallow ghosts, sugar-skull bats, cupcake mimics and jawbreaker golems pour in from the right. Beaten invaders don't die; they curl up for a nap. Hold the wave and you win more days. All the while she is secretly finishing the Grand Bake: in the fourth wave the King himself comes, and he can't be beaten, so she reveals the Cookie Queen, who crosses the battlefield and kisses him, and like a frog prince he is baked fresh again. Eighteen quests with an undercurrent about not judging anyone by what the rumours say, voiced scenes, and an endless epilogue against the leftovers. Three ways to play: Story (Lord Vellum runs the town and you hold the wall), Normal, and Hard (if the wall falls the game is over, but the next game starts with part of what the old town had). Mouse, keyboard, gamepad or touch.",
        icon: '\uD83C\uDF6A',
        folder: 'game-143',
        version: '1.3.2',
        cssClass: 'sugar-siege',
        genre: 'strategy',
        tags: [
            { emoji: '\uD83C\uDFD8\uFE0F', label: 'Town tycoon' },
            { emoji: '\uD83C\uDFF0', label: 'Castle defence' },
            { emoji: '\uD83C\uDF6A', label: 'Gingerbread zombies' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'Voiced' },
            { emoji: '\uD83D\uDDBC\uFE0F', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-144',
        title: 'NEBULA REQUIEM',
        description: "A 3D side-scrolling bullet-hell shooter in the arcade tradition, in three.js. The Requiem, a choir-fleet of biomechanical angels, came out of the Veil Nebula singing, and every star it sings to goes dark. The Aegis fleet is gone; the carrier Lumen Ark has three prototype Seraphs left. Choose your pilot: Sora Amane, whose lost sister Hikari sings inside the enemy's song; Kaito Ren, the commander who ordered the retreat at Saturn and now hunts the admiral who defected; or Lyra-07, an android grown from Requiem tissue whom the enemy calls daughter. Each has their own gun (a spread vulcan, a piercing lance, homing needles), their own Burst super and their own story told in fully voiced anime cutscenes with their own ending. Six stages, from Saturn's burning rings to the inside of a dying star, including a flight through the corridors of a mothership a thousand kilometres long, capital ships bigger than the screen whose hulls you fly along and whose engines you break to bring them down, and six colossal multi-phase bosses: the dreadnought Bellwether, a crystal serpent, an organ-wall engine with an eye, Admiral Voss's war-frame, the Mother of Eyes and Seraphine Null herself. Auto-fire, focus, bombs, warps, grazing and chains; eleven power-ups (power, options, rockets, shields, warp, halo blades, overdrive, chrono, magnet, bombs, 1UP) and nine named synergies that break the game when two combine. Survival mode, The Endless Choir, escalates forever. Painted backdrops, cutscenes and portraits made with fal; music, sound effects and 74 voiced lines made with ElevenLabs; ships, enemies and bosses modelled with Meshy over procedural scenery, instanced shader bullets, particles, shockwaves, bloom and a chromatic final pass. Keyboard, gamepad or touch.",
        icon: '\uD83C\uDF0C',
        folder: 'game-144',
        version: '1.2.2',
        cssClass: 'nebula-requiem',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDE80', label: 'Shmup' },
            { emoji: '\uD83D\uDCA5', label: 'Bullet hell' },
            { emoji: '\uD83C\uDF8C', label: 'Anime story' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'Voiced' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-145',
        title: 'VACANCY',
        description: 'You wake on a rotting mattress in a broken house in Ashmere, a city where everyone walked into the light one night and never came back. Walk it in first person: a whole procedural city from a seed, 450-odd buildings you can enter floor by floor (malls with tree-split atriums, hospitals, hotels, factories, car parks, houses, endless yellow backrooms offices), all decaying: rotten floors you fall through, collapsed walls, mould, puddles, dead trees, cars left in the streets, vending machines that still work. A brass compass points at the next of ten diaries left by the missing; they tell what the Threshold Laboratory opened, hold the tools that open boarded, chained and card-locked doors, and carry the dial numbers and conduit order you will need at the ring in Hall C to bring everyone home. No enemies. Every seed is a different city, cast and code.',
        icon: '\uD83C\uDFDA\uFE0F',
        folder: 'game-145',
        version: '1.2.2',
        cssClass: 'vacancy',
        genre: 'story',
        tags: [
            { emoji: '\uD83D\uDEB6', label: 'Walking sim' },
            { emoji: '\uD83D\uDFE8', label: 'Liminal' },
            { emoji: '\uD83C\uDF06', label: 'Procedural city' },
            { emoji: '\uD83C\uDFA8', label: 'fal art' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-146',
        title: 'JINGLE POP',
        description: 'A Christmas ornament-popping puzzle. Grimwick, a lonely snow goblin who loves shiny things, blew every ornament out of Santa\'s workshop, and Juniper the junior elf has six nights to win them back with her candy-cane bauble blaster. Aim, bank shots off the walls and match three glass ornaments of a colour to pop them free; anything left hanging falls too. 36 levels across six painted chapters (the workshop, Gingerbread Lane, the Candy Cane Forest, Twinkle Pond, Reindeer Ridge and Grimwick\'s icy hoard) bring presents, coal, frozen ornaments, golden bells and prism baubles, a tray that grows to three ornaments you tap to swap, eight power-ups (Pudding Bomb, Rainbow Star, Candy Cane Striker, Jingle Bell, Tinsel Garland, Hot Cocoa, North Star, Gingerbread Break) and a snowy ceiling that creeps down with every shot. Then the endless Blizzard. Voiced story, ElevenLabs music and art.',
        icon: '\uD83C\uDF84',
        folder: 'game-146',
        version: '1.1.2',
        cssClass: 'jingle-pop',
        genre: 'puzzle',
        tags: [
            { emoji: '\uD83E\uDEE7', label: 'Bubble shooter' },
            { emoji: '\uD83C\uDF85', label: 'Christmas' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'Voiced story' },
            { emoji: '\uD83C\uDFA8', label: 'ElevenLabs art' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-147',
        title: 'Inn Over My Head',
        description: "A cozy anime RPG and inn-management game in three.js, with every character, monster, item and piece of furniture a Meshy 3D model (the heroes rigged and animated by Meshy) and art, music, sound and voices by ElevenLabs. Maple Hearthwood inherits the Drowsy Dragonfly Inn, a sunlit, slightly rundown fantasy inn, along with 40,000 gold of debt to Madame Goldmaw, a fussy little dragon banker with a monocle. Restore it room by room in a textured dollhouse cutaway you can zoom into, room by room: check guests in, shoo the dust bunnies hopping in their rooms, cook in the kitchen with a stir-timing mini-game, harvest the courtyard and pay the debt in five installments that open the East Wing, new regions and the Sunroom Suite. Strangers arrive at the desk with a request: a soot-faced chef, a reformed-pickpocket bellhop, a dreamy gardener and a retired knight who hates dust. Give them a room, their favourite meal and a favour and they join as party, staff or both; staff keep the inn running while you adventure, and even while the game is closed. Meals become party buffs, a spotless inn becomes Fresh Linens. Battles are turn-based in a 3/4 isometric view on diorama islands (Sunny Meadow, Mushroom Grove, Crystal Cave): a turn-order timeline, elemental weaknesses that stagger, combo links between heroes, a chain gauge, solo, duo and trio Chain Attacks unlocked by bonds, items, a comic flee and an auto-battle with Aggressive, Balanced and Conserve MP presets. Bonds grow from cooking, cleaning and fighting together and unlock scenes, stat synergy and decor favourites. A five-chapter voiced story. Mouse, keyboard or touch.",
        icon: '\uD83D\uDECE\uFE0F',
        folder: 'game-147',
        version: '1.3.2',
        cssClass: 'inn-over-my-head',
        genre: 'rpg',
        tags: [
            { emoji: '\uD83C\uDFE8', label: 'Inn management' },
            { emoji: '\u2694\uFE0F', label: 'Turn-based RPG' },
            { emoji: '\uD83C\uDF73', label: 'Cooking' },
            { emoji: '\uD83D\uDC9E', label: 'Bonds' },
            { emoji: '\uD83D\uDDFF', label: 'Meshy 3D' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'Voiced' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-148',
        title: 'Glimmerglade',
        description: "A gentle fairy sorting puzzle in vanilla JavaScript and Canvas 2D, with art, music, sound and voices made with ElevenLabs. The Tumble Wind blew through the glade overnight and every wisp of light landed in the wrong glass bell-flower. Help Lumi, a young lantern fairy, tip the glowing wisps between the blossoms (tap one, tap another, or drag) until each holds four of a colour: then it blooms, and the magical creature whose heart-light filled it wakes up and sits on top of its flower. Fifty levels across five painted glades, each proved solvable by a solver that uses the game's own rules: Dawnpetal Meadow, Mushroom Hollow (mist hides the wisps underneath), Moonpond (brambles that loosen after enough blooms), Crystal Grotto (acorn cups that hold two but never bloom) and the Starfall Canopy. Free undo, three firefly hints a level, one sprout for an extra blossom, three stars for matching Grandmother Willow's pours, a creature journal of nine friends, a daily dewdrop puzzle with a streak, endless dreams, and a voiced story told by Willow and Lumi. Made for phones first.",
        icon: '\uD83E\uDDDA',
        folder: 'game-148',
        version: '1.1.2',
        cssClass: 'glimmerglade',
        genre: 'puzzle',
        tags: [
            { emoji: '\uD83E\uDDEA', label: 'Sorting' },
            { emoji: '\uD83E\uDDDA', label: 'Fairies' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'Voiced' },
            { emoji: '\uD83C\uDFA8', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-149',
        title: 'Echoheart Academy',
        description: "An upbeat anime visual novel RPG in three.js. Kai's only magic is that he can hear other people's spells as songs and sing them back. At Lumina Academy, a castle school on a floating island, he makes four friends (fiery Hana, shy star mage Lys, explosive alchemist Pip and his wind-mage roommate Ren), plays their six magical mini-games, collects twelve hidden Echo Charms, gives gifts, and grows close to one of them through heart events that end in romance or best friendship. But students are falling into a magicless sleep, and the trail leads from an archive full of cult marks to the kindly, candy-giving principal. On the night of the Starfall Festival the Hollow Moon rises, your closest friend is taken, and you race the moon across the island to free every caged student before facing the Hollow Choir's master, where Kai's Echo turns every stolen spell back on him. Five chapters, 74 scenes, turn-based battles with Meshy-modelled and animated characters on a 3D campus, fal-painted art, and ElevenLabs music, sound and voices.",
        icon: '\uD83C\uDF19',
        folder: 'game-149',
        version: '1.2.2',
        cssClass: 'echoheart-academy',
        genre: 'story',
        tags: [
            { emoji: '\uD83D\uDC9E', label: 'Visual novel' },
            { emoji: '\u2728', label: 'Magic school' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'Voiced' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-150',
        title: 'Folio & Fable',
        description: "A cozy fantasy bookshop management game. Tam, an orphan reading shop signs in the rain, is found by Old Vellum, a talking book, and led to Folio & Fable, the bookshop its late owner left behind. Arrange the shop like a doll's house (shelves, display tables, armchairs, lamps, ferns and a cat), shelve books into sections, open the doors and sell to adventurers, nobles, actors, bakers, scholars and children, some of whom bring a wish to the counter that you can answer now or take as a commission. Send adventurers carrying books for courage on quests to the Whispering Woods, a drowned library and a dragon's attic; buy from Ottoline the travelling badger; and bind your own books at the bindery like a smith forges swords: a cover for rarity, an ink for its virtue, accents like gems, rebinding like tempering. Every book is procedurally generated, with its own title, author, virtues, skill and sometimes a voice, and you can turn any of them over in a high-resolution three.js inspector or browse every shelf in 3D. The books you sell inspire the town of Larkspur: a new bun at the bakery, opening night at the playhouse, the Duchess's garden party. Seven chapters, ending with Elowen's last book. Art, music, sound and voices by ElevenLabs.",
        icon: '\uD83D\uDCDA',
        folder: 'game-150',
        version: '1.1.2',
        cssClass: 'folio-and-fable',
        genre: 'cozy',
        tags: [
            { emoji: '\uD83D\uDCD6', label: 'Bookshop sim' },
            { emoji: '\uD83D\uDD28', label: 'Crafting' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'Voiced' },
            { emoji: '\uD83C\uDFA8', label: 'Canvas 2D + three.js' }
        ]
    },
    {
        id: 'game-151',
        title: 'One Shot',
        description: "A space shooter crossed with match-3, in the style of a 1990s space anime. The fleet is gone; Juno Arakawa and MIRA, the ship's AI, fly the Solitaire, the last ship, carrying the Lance: a beam that can destroy a mothership in one shot if it is tuned right. Each of six motherships is guarded by escort waves fought as match-3 rounds: swap tiles of Power, Speed, Thermal, Cryo, Volt and Shield; every match charges the Lance and fires missiles at the escorts while they swoop in and shoot back. Shoot a wave down fast and MIRA routes the time you saved into the system you pick. After the last wave the mothership is exposed: one final charge, then FIRE. The Lance fires once: speed against its evasion, the elements against its barrier and its resistances, power against its armor. It must reach all three, and every shot is graded C to S against the mothership's defenses; the grade pays scrap for eight upgrades. Barriers that soak an element, a ship faster than your beam, a barrier that shifts its tuning while you charge, jammers that fill the board with static. Ship and mothership models by Meshy; art, music, sound and voices by ElevenLabs.",
        icon: '\uD83D\uDE80',
        folder: 'game-151',
        version: '1.0.2',
        cssClass: 'one-shot',
        genre: 'puzzle',
        tags: [
            { emoji: '\uD83D\uDC8E', label: 'Match-3' },
            { emoji: '\uD83D\uDE80', label: 'Space shooter' },
            { emoji: '\uD83D\uDCFC', label: '90s anime' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-152',
        title: 'HAYATE RIVER STRIKE',
        description: "A 3D top-down arcade river shooter in three.js with a 1990s anime look. Commodore Kurogane's Iron Lotus fleet has dammed the rivers of the valley, and Rin Kazamatsuri takes the armed assault boat Hayate downriver to break it, with her mechanic Tomo on the radio. Steer, throttle and brake down a procedurally generated canyon of bends, chokepoints, sandbar islands and road bridges; rake everything with twin cannons and homing missiles; and JUMP: the boat vaults into the air with its shadow shrinking on the water, clearing mines, booms, sandbars, bullets and laser beams, and lands with a shockwave or a shell barrage once you upgrade it. River Raid-style fuel drains as you go: sail over FUEL depots (and don't shoot them), grab energy cells or sink a fuel barge. Patrol boats, gunboats, speed raiders that ram, fuel barges, mines, booms, tanks that paint a laser sight before they fire and cliff turrets; three mid-bosses (the KABUTO dreadnought barge, the fortified TORII river gate, the ZERO hydrofoil gunship) and three multi-phase bosses: the twin-hull fortress SOUEN, the storm hydrofoil RAIJIN and Kurogane's flagship TETSUREN, each breaking its outer guns, exposing its core and going into overdrive with laser lanes, rings and missile volleys. Overdrive, Spread, Plasma and Rapid fire, Barrier, Magnet, Jump cells and repairs with timers on the HUD; combos and multipliers; screen shake, hit-stop and floating scores. Cores from every kill feed a three-branch, fifteen-skill tree (Hull & Jump, Weapons & Ordnance, Systems & Boosts) with ranks, previews and a respec, at the dock between sectors or the title. Every boat and boss is a Meshy model in cel shading with ink outlines; the art, music, effects and voices are by ElevenLabs. Keyboard, gamepad or touch.",
        icon: '\uD83D\uDEA4',
        folder: 'game-152',
        version: '1.1.0',
        cssClass: 'hayate-river-strike',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDEA4', label: 'River shooter' },
            { emoji: '\uD83C\uDF38', label: '90s anime' },
            { emoji: '\uD83C\uDF33', label: 'Skill tree' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-153',
        title: 'SPIKEFALL',
        description: "A chill but deep idle defence game in pixel art, with art, music, sound and voice made with ElevenLabs. You are a nanotech space probe: you spike down into the middle of an alien world and little animated creatures walk in from every side in waves. The probe fights on its own, even while you are away, and every tap or click on the field harvests nanites and zaps the nearest creature: tap fast to build a combo, and buy tap upgrades up to an Auto-Tapper that keeps tapping while you sleep. Shape the probe with nanites (damage, fire rate, integrity, an Excavator that mines on its own), a 41-node skill tree in six branches of attacks (spike rounds, twin barrels, a railgun and spike barrage; arc lightning, a tesla field and ion storms; nanite clouds, corrosion and grey goo; gravity wells, stasis and black holes; shields and repairs; command of your minions) and four abilities: Orbital Strike, Overdrive, EMP and Nanite Surge. Build drones that move and fight on their own, and beat the boss on every tenth wave to assimilate it: its 18 bosses become defenders that fight beside you forever, level up, have their own skill trees and signature moves, and rise again after a cooldown when they fall. Beat the Warden on wave 50 for a planetary takeover, then launch a baby probe to the next world: rocky Ferrum, jungle Verdance, foggy Mirefen, icy Glacia, high-tech Neon Prime and Aurelith, already eaten by a rival nanotech swarm that adapts to your damage. Data runs research that keeps going while you sleep, cores buy a Legacy every new seed inherits, comets streak by for a tap, 64 achievements on their own Awards tab, and a calm onboard AI tells you what it sees. Nothing is ever lost: going down just costs three waves. Cloud saves carry it between a phone and a desktop.",
        icon: '\uD83D\uDEF0\uFE0F',
        folder: 'game-153',
        version: '1.4.0',
        cssClass: 'spikefall',
        genre: 'strategy',
        tags: [
            { emoji: '\uD83D\uDCA4', label: 'Idle' },
            { emoji: '\uD83D\uDCC8', label: 'Incremental' },
            { emoji: '\uD83D\uDC7E', label: 'Pixel art' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'ElevenLabs art & sound' },
            { emoji: '\uD83C\uDFA8', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-154',
        title: 'Trinket Trove',
        description: "A cozy treasure-collecting game starring Bixie, a little goblin girl who wants to be the next Goblin Queen. Old Queen Grizzlewort will hand her crown of spoons to whoever brings the finest hoard to the Great Hoard Moot, and Bixie has found a humming crate that opens onto other worlds. Tap it over and over and keep or sell whatever pops out: 334 trinkets in six finishes (Natural, Ruby, Jade, Sapphire and the rare Gilded and Prismatic) for 2,004 finds, and 286 of them are souvenirs harvested from 16 other games in this collection. Paste them into an extensive scrapbook of 448 sets, complete and partial: every item of a kind, a size or a use, every finish of one item, a whole kind in one finish, and a souvenir set for every world. A twelve-chapter story with Opaline the magpie curator and Vex, a grabby rival, follows your collecting, from the crate in the rafters to the coronation. Every 25th open is Lucky. Upgrade to six chests that bring rarer items, buy a Lucky Lock and a Seeker's Lens, trade spares up, and sell to a store with a wanted list. Bixie, her cast, the chests, 48 trinkets and the music are by ElevenLabs. Mouse, keyboard, gamepad or touch.",
        icon: '\uD83D\uDC51',
        folder: 'game-154',
        version: '1.2.0',
        cssClass: 'trinket-trove',
        genre: 'cozy',
        tags: [
            { emoji: '\uD83E\uDDF0', label: 'Collecting' },
            { emoji: '\uD83D\uDC51', label: 'Goblin queen story' },
            { emoji: '\uD83D\uDCD6', label: 'Scrapbook' },
            { emoji: '\uD83D\uDC46', label: 'Tapper' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'ElevenLabs art' },
            { emoji: '\uD83C\uDFA8', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-155',
        title: 'Threshold',
        description: "You wake chained to a wooden desk in a plain stone room with no idea who you are. In front of you is a magical portal. Every so often something steps out of it: a farmer, a cybernetic mercenary, an undead elven prince, a plague doctor, a demon lawyer, a scarecrow, an owl with spectacles. Behind you, out of reach of your chain, is a staircase. You are the desk. Read each soul's Writ against the Registry's ever-changing Edicts, spend the wicks of a dwindling candle on questions (name, purpose, the glowing Mark on their wrist, what is in the satchel) and decide: admit them up the stairs, or turn them back through the portal. 42 souls over nine shifts, each with quotas to meet (the granaries want a farmer, the infirmary a healer), Writs that lie, tells that give them away, and red herrings that don't. Wrong calls raise Unrest, and at eight the shift is over. Along the way you learn that if you ask a soul for a coin it gives you strength, and that strength can break the chain, one link and one memory at a time. Who you are, why you are here and what became of the person who sat here before you are the real puzzle; everyone you let through will matter in the end. A cel-shaded, moody storybook with all of its art, music and sound effects by ElevenLabs. Mouse, keyboard, gamepad or touch.",
        icon: '\uD83D\uDD6F\uFE0F',
        folder: 'game-155',
        version: '1.1.0',
        cssClass: 'threshold',
        genre: 'story',
        tags: [
            { emoji: '\uD83D\uDCC4', label: 'Document thriller' },
            { emoji: '\uD83C\uDF00', label: 'Portal interviews' },
            { emoji: '\uD83D\uDD6F\uFE0F', label: 'Mystery' },
            { emoji: '\uD83C\uDFA8', label: 'Cel-shaded art' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'ElevenLabs art & sound' },
            { emoji: '\uD83D\uDDBC\uFE0F', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-156',
        title: 'HOTSLICE HIGHWAY',
        description: "Neon Bay, 1991, and the Anchovy Syndicate has bought every oven on the strip but one. You are Dash Okoro, the courier of Cosmic Crust Pizza, on a rocket-powered skateboard with thirty minutes to save the pizzeria. Skate five districts of neon highway in a low-res arcade-cabinet 3D look (scanlines and all), steer between the lanes, fling hot pizzas at the glowing doorsteps (throw when the ring goes green for a PERFECT), ollie the cones and bins, dodge the cars and trucks, hit ramps for air and tricks, and string deliveries into a streak: four in a row sets the board on fire, and a burning courier smashes everything in the way. At the end of every district an angry anchovy-shaped boss van rolls in (Big Bruno, Calamari Kev, Mama Marinara, the Sardine King and, at the top of Anchovy Tower, Don Anchovy himself) and fires telegraphed torpedoes down the lanes while you line up your throws. Hearts, stars, a high score, a story told in typed cards and a pinstripe villain who finally has to try a slice. Easy to pick up with one thumb: drag to steer, tap THROW and OLLIE. All of its 3D models are by Meshy, and its music, sound effects and art by ElevenLabs. Keyboard, gamepad or touch.",
        icon: '\uD83C\uDF55',
        folder: 'game-156',
        version: '1.0.2',
        cssClass: 'hotslice-highway',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDEF9', label: 'Skate delivery run' },
            { emoji: '\uD83D\uDD79\uFE0F', label: 'Retro arcade' },
            { emoji: '\uD83D\uDCA5', label: 'Boss fights' },
            { emoji: '\uD83E\uDDCA', label: 'Meshy models' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'ElevenLabs art & sound' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-157',
        title: 'EBBTIDE',
        description: 'A reverse RPG. Corwen Hale saved the world, and the dying Hollow King cursed him to unbecome: his level only falls, and at every Ebb he must choose one spell or relic to let go of, remembered once as it goes. Walk him south across a tilt-shift diorama kingdom to the seaside town where he wants to retire. Fight side-on battles where Hollowed monsters are restored, not killed (crack their Shells with what they fear, Break them, spend Embers), give his relics to the four friends who join him, spend camp evenings on talks, gifts and spells used kindly, mend seven villages, and arrive at the sea at level nothing, cared for by whoever he grew closest to. 23 Meshy figurines, fal paintings, an ElevenLabs score and voice cast.',
        icon: '\uD83C\uDF0A',
        folder: 'game-157',
        version: '1.0.1',
        cssClass: 'ebbtide',
        genre: 'rpg',
        tags: [
            { emoji: '\uD83E\uDDD9', label: 'Reverse RPG' },
            { emoji: '\u2694\uFE0F', label: 'Turn-based battles' },
            { emoji: '\uD83D\uDD2D', label: 'Tilt-shift diorama' },
            { emoji: '\uD83D\uDC9E', label: 'Bonds & three endings' },
            { emoji: '\uD83E\uDDCA', label: 'Meshy models' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'fal art, ElevenLabs music & voices' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-158',
        title: 'CRYPTDOOR',
        description: 'A fully idle BBS door game in nothing but ASCII. Dial in on a 14.4k modem, fill out the new-user application (handle, class, face, six points) and step through the Door into the dead realms of a board that went dark at the Midnight Reset. Your Caller and up to three recruits fight, loot and level without you: queue story chapters, epic quests with unique legendary gear and the job board, then close the tab and come back to a mail report of everything your party did while you were away (up to eight hours). Hire from the Inn, bench, rest and retire heroes (a retired hero blesses the whole party for ever), read each character card, and chase seven Keycodes to the Ashen Crown. Full phone view that reflows to about 40 columns, cloud saves, a one-tap Gear up for the whole party, and sound: ElevenLabs effects (a real modem handshake) with chip-voice music. Finish your first quest to unlock an upgraded Hercules graphics display (720x348, one colour, dithered pictures), then switch between it and the original ASCII in the options.',
        icon: '\uD83D\uDCDF',
        folder: 'game-158',
        version: '1.1.1',
        cssClass: 'cryptdoor',
        genre: 'rpg',
        tags: [
            { emoji: '\uD83D\uDCDF', label: 'BBS door game' },
            { emoji: '\u23F3', label: 'Idle & offline progress' },
            { emoji: '\uD83D\uDC65', label: 'Party of recruits' },
            { emoji: '\uD83D\uDCDC', label: 'Epic quests & story' },
            { emoji: '\u2601\uFE0F', label: 'Cloud saves' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'ElevenLabs sound' },
            { emoji: '\uD83D\uDDA5\uFE0F', label: 'ASCII or Hercules graphics' }
        ]
    },
    {
        id: 'game-159',
        title: "NEON MEGAPEDE '84",
        description: "A 1984 arcade cabinet that never existed: a centipede tower defense in neon three.js. Fly your ship through the player zone (it fires by itself; the action button is a smart bomb) while a segmented megapede winds down a mushroom field toward your line of six tower kinds. Shoot it and it splits, every kill leaves a mushroom, and a head that crosses a poisoned one dives at you. Fleas, spiders and scorpions raid the field, and a Mega-Pede boss spits at you on every fifth wave. Build Blasters, Rails, Scatters, Cryo, Arc and Mortars on ten pads, upgrade them twice, draft a perk after every wave, ride a combo up to x8 and earn extra ships at 12,000 and every 40,000. Insert a coin to play: a full attract loop (title, a bot-played demo, teaser panels, the high score table), three-letter initials, bloom and a CRT shader, fal-painted art, ElevenLabs music, effects and an announcer, Meshy 3D models. Plays by keyboard, gamepad or touch.",
        icon: '\uD83D\uDC1B',
        folder: 'game-159',
        version: '1.0.0',
        cssClass: 'neon-megapede',
        genre: 'arcade',
        tags: [
            { emoji: '\uD83D\uDD79\uFE0F', label: 'Arcade cabinet' },
            { emoji: '\uD83C\uDFF0', label: 'Tower defense' },
            { emoji: '\uD83C\uDFC6', label: 'High score table' },
            { emoji: '\uD83D\uDCFA', label: 'CRT & bloom' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'ElevenLabs sound' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-160',
        title: 'Hazelmoor',
        description: "A cozy walking sim. You are Master Orrin's apprentice in the valley of Hazelmoor, a world built from a seed in three.js: meadows, the Elderwood, a river that runs to the sea, the Saltmere shore, the Cragside hills and two crystal caves, joined by winding paths. Walk it at your own pace, pick the things that sparkle (48 kinds of herbs, flowers, mushrooms, shells, feathers and gems, some only at night, at low tide, in the rain or under a full moon), and take them home to the tower. Grind them in the mortar, brew in the cauldron, distil in the alembic and fire in the Moon Kiln: 35 recipes over four spellbook pages, some secret until you find them by experiment, and a little stirring game that makes each batch better. Drink spells for the day (Glowlight to see in the caves, Featherstep, Tidecall, Raincaller, Seeker's Eye), run three errands a day from the board, level up four skills and climb from Novice to Magus through Orrin's trials. Five magical folk live in the valley, a dryad, a gnome, a wood elf, a goblin pedlar and a selkie: talk, give gifts, trade, unlock heart scenes and heirlooms, and court one of three with a moonlit locket. Nothing can hurt you and nothing is timed. Meshy 3D characters, fal-painted portraits and item icons, ElevenLabs music, effects and voices. Plays by keyboard, gamepad or touch.",
        icon: '\uD83E\uDDD9',
        folder: 'game-160',
        version: '1.3.0',
        cssClass: 'hazelmoor',
        genre: 'cozy',
        tags: [
            { emoji: '\uD83C\uDF3F', label: 'Foraging' },
            { emoji: '\u2697\uFE0F', label: 'Alchemy' },
            { emoji: '\uD83D\uDC9E', label: 'Friends & romance' },
            { emoji: '\uD83C\uDF32', label: 'Procedural valley' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'ElevenLabs sound' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-161',
        title: 'Little Caldera',
        description: "A cozy island builder with a 4X heart. You are a tiny volcano god who has just risen from the sea: raise beaches, sow meadows and groves, point rivers, and welcome the villagers who move in to build huts, farms, lodges and docks. Four gods of the sky, the ocean, the land and the animals turn up as your island meets their conditions. Grant their wishes, give gifts, and strike deals (rain for your fields, a shield against storms, fish, pearls, tides, groves that regrow, wards for your totems, herds, guardians) that you pay for every dawn. Every system feeds the others: faith and villagers warm your crater, lava is the cost of everything, and every friend unlocks new tools. Meanwhile Ashmaw, a rival volcano across the water, wants nothing but ash and doom, and lobs bombs at your crater, your huts and your trees on a rising schedule. Defend with totems, sea walls and your gods' blessings, or take the fight to him with lava strikes that hit harder for every ally you have made. Ember, a spark of your own fire, walks you through it with a short tutorial and a five-chapter story told in quests (build a village, meet the gods, weather the first bombs, win allies, put Ashmaw out), with bonus quests and 34 achievements. Win by defeating Ashmaw or by living out the month in peace. What you unlock is kept, and the Sandbox lets you raise new islands from a seed with those tools and friends, rival optional. three.js, with ElevenLabs music, effects and god voices and painted god portraits. Plays by mouse, touch or keyboard.",
        icon: '\uD83C\uDF0B',
        folder: 'game-161',
        version: '1.1.0',
        cssClass: 'little-caldera',
        genre: 'cozy',
        tags: [
            { emoji: '\uD83C\uDFDD\uFE0F', label: 'Island builder' },
            { emoji: '\uD83C\uDF0B', label: 'Volcano god' },
            { emoji: '\uD83E\uDD1D', label: 'Gods & deals' },
            { emoji: '\u2694\uFE0F', label: 'Defend & strike' },
            { emoji: '\uD83C\uDF99\uFE0F', label: 'ElevenLabs sound' },
            { emoji: '\uD83E\uDDCA', label: 'three.js' }
        ]
    },
    {
        id: 'game-162',
        title: 'SAGEBOUND',
        description: "A 16-bit roguelike RPG in the spirit of the old dungeon crawlers, with turn-based battles in the style of early Final Fantasy and no permadeath: a wiped party wakes at the inn, healed, a fifth of its gold lost and its loot and levels kept. The seventh sage, Vesper, has gone silent, and the Hush is draining the colour out of the world of Elyndra. From the lively village of Hearthmere, with its inn, guild hall, kitchen, workshop, smithy, arcanum, apothecary, trading post, farm and fishing pier, you travel the world map to six regions and their dungeons: Thornwood Deep, the Sunken Choir under the sea, the volcanic Cinderheart Forge, Gale Spire in the sky, the Endless Athenaeum and the Glass Tombs of the desert. Each is eight procedurally drawn floors and a boss: traps, locked doors, riddle doors, pressure plates, gathering spots, chests, roaming monsters and a hazard of its own that one of the earlier sages teaches you to cross. Clear it and meet its sage (Sylvara, Maelis, Ignar, Aeris, Quillon and Sahra), who gives you a legendary weapon, a field power and a new art; a cleared dungeon then opens an endless mode that goes as deep as you dare. Build a party of four from eight classes (fighter, knight, thief, ranger, monk, mage, cleric, druid), each with a deep skill tree; give each hero a second class, and unlock five advanced ones (spellblade, paladin, shadow, warden, sagecaller). Spells use nine elements with status effects, elemental reactions and resonance, and are carved with 17 glyphs (amplify, spread, echo, siphon, eight element infusions and more) that change how they work. Gear comes in five rarities with affixes and gem sockets, and the smithy forges and masterworks it. Between dives, cook 34 meals for buffs, craft 76 recipes, fish 24 species with a timing minigame, farm 13 crops, and trade goods between six towns at shifting prices. 72 monsters in 8 lands, 139 abilities, 231 items and 112 pieces of gear. A painted village and painted dungeons. Generated with ElevenLabs and fal: pixel art, 21 music tracks, 29 effects and 44 voiced lines for the narrator, the sages and the townsfolk. Plays by keyboard, gamepad or touch (tap where you want to walk), and saves as you go.",
        icon: '🧙',
        folder: 'game-162',
        version: '1.2.0',
        cssClass: 'sagebound',
        genre: 'rpg',
        tags: [
            { emoji: '⚔️', label: 'Turn-based RPG' },
            { emoji: '🗝️', label: 'Roguelike dungeons' },
            { emoji: '📜', label: 'Multiclass & skill trees' },
            { emoji: '🌾', label: 'Cook, craft, fish, farm, trade' },
            { emoji: '🎙️', label: 'ElevenLabs art & sound' },
            { emoji: '🎨', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-163',
        title: 'PAGEFORGE',
        description: "A Zachtronics-style casual puzzler. You find a wizard's tome at a yard sale and fall into it, where Mira, a cheerful young wizard, has been trapped since an experiment went wrong. Each of ten pages asks for an element: lay belts, crucibles, forks, sieves, bridges, condensers and prisms on a tick-by-tick board to blend fire, tide, gale and stone into steam, clouds, storms, clay and finally aether. Finished pages turn into new parts, and the last page sets her free. Meshy 3D parts, fal art, ElevenLabs music and sound.",
        icon: '📖',
        folder: 'game-163',
        version: '1.0.1',
        cssClass: 'pageforge',
        genre: 'puzzle',
        tags: [
            { emoji: '⚗️', label: 'Build-a-machine puzzles' },
            { emoji: '📖', label: 'Ten pages, one story' },
            { emoji: '🔧', label: 'Seven magical parts' },
            { emoji: '⭐', label: 'Ticks & ink stars' },
            { emoji: '🎙️', label: 'Meshy, fal & ElevenLabs' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-164',
        title: 'StoryCrafter',
        description: "A cozy sticker-book story puzzle. You find a tiny red book in an old library: the kingdom has forgotten its stories, its magic is fading to grey, and only one page is left. Fill each tale's empty spaces with painted stickers (any sticker of the right kind fits, so the princess can marry the horse), press Tell the Tale! and watch it play out on a little puppet stage. Different stickers make different endings, and many endings craft new stickers that other tales need. Five books on a library shelf: the fairy-tale kingdom of Fablemere, then science fiction, friendly monsters and pirate adventures, and finally the Multiverse, where stickers from every book mix. 90 tales, 572 stickers, 23 places to bring back out of the mist, and free play with the whole sticker box once every story is told. The Sticker Studio is a scrapbook of your own: put any sticker you have found anywhere on a backdrop you have unlocked, size it, turn it and flip it, then save the page as a PNG or print it.",
        icon: '📕',
        folder: 'game-164',
        version: '1.2.0',
        cssClass: 'storycrafter',
        genre: 'puzzle',
        tags: [
            { emoji: '📕', label: 'Magical sticker book' },
            { emoji: '🎭', label: 'Tales played on a stage' },
            { emoji: '✨', label: 'Endings craft stickers' },
            { emoji: '📚', label: 'Five books' },
            { emoji: '🎨', label: 'fal & ElevenLabs' },
            { emoji: '🌿', label: 'Cozy' }
        ]
    },
    {
        id: 'game-165',
        title: 'LEXEUM',
        description: "A text adventure that you play with a word-tile board. You wake up on a bench in the Lexington Museum at midnight, locked in, and you've forgotten every word you knew except WAKE. Spell words on the crossword-style board on the right and they come back to you, for good: every word you make, crosswords included, can be used again as often as you like. Then build commands from your words on the left (LOOK, WEST, TAKE LANTERN, FEED CAT, SAY ...) to explore nine painted rooms, light the way into the dark stores, bribe a sleeping cat, wind a stopped clock, mend a telescope and answer a riddle. Four golden tiles hidden in the museum's wonders spell the password for the front doors. Tap, drag or type tiles; the bag nudges you toward the letters the story needs, and a hint is always one tap away.",
        icon: '🗝️',
        folder: 'game-165',
        version: '1.0.0',
        cssClass: 'lexeum',
        genre: 'story',
        tags: [
            { emoji: '🔤', label: 'Spell your commands' },
            { emoji: '🏛️', label: 'Midnight museum escape' },
            { emoji: '🐈‍⬛', label: 'A cat called Inkwell' },
            { emoji: '🧩', label: 'Puzzles & a riddle' },
            { emoji: '🎨', label: 'ElevenLabs art & sound' },
            { emoji: '📄', label: 'DOM, vanilla JS' }
        ]
    },
    {
        id: 'game-166',
        title: 'Lanterns of the Deepwood',
        description: "A cozy action RPG and dungeon crawler. Wick, a fox with a lantern, dives into procedurally built forest ruins, caverns and the Hollow Heart under Oakhaven Outpost, a lantern-lit village slowly being swallowed by mist. Play with the keyboard, a gamepad, touch or the mouse (click to walk, fight and open). Fight in real time with a three-hit sword combo, a dash that makes you untouchable for a moment (hold it to charge a leap across chasms) and fire, frost and spark spells, against slimes, goblins, clockwork beetles and shadow wisps that telegraph every attack and only notice you inside their vision cones. A three-phase guardian waits at the bottom of each depth. Loot comes in Common, Enchanted and Relic tiers with affixes like chain lightning, lifesteal and a wider lantern; spend level-ups in a three-path skill tree. Back home, upgrade Fennick's apothecary, Brun's forge and Pip's map tent, pray at the oak shrine for blessings, and light the five Beacon Lanterns to push the mist back. Then follow it down into the Mistdeep, which has no bottom: floors with omens, gold-ringed champions, Starlight for a Starwell whose constellations never stop growing, and endless bounties from the villagers. Clear every foe, chest and lantern post on a checkpoint floor (every fifth) to start below it next time. A short voiced opening talk and a chain of sixteen quests from the three villagers show the way, one step at a time. Lantern lighting with fog of war, fireflies, hit-stop, screenshake and damage numbers; ElevenLabs art, music, effects and voices.",
        icon: '🏮',
        folder: 'game-166',
        version: '1.7.0',
        cssClass: 'lanterns-deepwood',
        genre: 'dungeon',
        tags: [
            { emoji: '🦊', label: 'A fox with a lantern' },
            { emoji: '⚔️', label: 'Real-time combat' },
            { emoji: '🏚️', label: 'Procedural ruins' },
            { emoji: '💎', label: 'Loot & a skill tree' },
            { emoji: '🏘️', label: 'Restore the village' },
            { emoji: '✨', label: 'An endless post-game' },
            { emoji: '🎨', label: 'ElevenLabs art & sound' },
            { emoji: '🖼️', label: 'Canvas 2D, vanilla JS' }
        ]
    },
    {
        id: 'game-167',
        title: 'WORLDBREAK: Champions of the Garden',
        description: "An anime tag-team fighting game starring the heroes of all 166 games in the collection, redrawn in the style of King of Fighters and BlazBlue. Pick three, then swap them in and out mid-fight: T tags the next teammate in, down+T calls an assist, a tag right after a hit is a tag cancel and a tag during a super brings your partner in with their own super. Every fighter has an archetype (all-rounder, rushdown, zoner, summoner, heavy, speedster, grappler or beast), five specials, a super, an ultimate and a signature combo named after their game. The PC fighting-game layout (WASD to move, J K L to fight, U I O for throw, super and tag), double-tap dashes and backdashes, and fast, buffered controls with chains, cancels, throws and techs, high and low guards, hitstop and super cut-ins. A short tutorial before your first fight checks every input as you do it. A twelve-chapter story about a glitch that turns the Garden's statues against you, an arcade ladder, 1P or 2P versus, training, and a Trainer that teaches any fighter's whole kit move by move, on twelve stages painted after the games. ElevenLabs art, music, effects and announcer.",
        icon: '🥊',
        folder: 'game-167',
        version: '1.1.0',
        cssClass: 'worldbreak',
        genre: 'arcade',
        tags: [
            { emoji: '🥊', label: '3-on-3 tag fighting' },
            { emoji: '🧑‍🤝‍🧑', label: '166 playable heroes' },
            { emoji: '📖', label: 'Story, arcade, versus' },
            { emoji: '🎓', label: 'Trainer for every fighter' },
            { emoji: '🕹️', label: 'Tutorial for new players' },
            { emoji: '🎮', label: '1 or 2 players' },
            { emoji: '🎨', label: 'ElevenLabs art & sound' },
            { emoji: '🖼️', label: 'Canvas 2D, vanilla JS' }
        ]
    },
    {
        id: 'game-168',
        title: 'Broadside Bay',
        description: "A pirate tower defense roguelike. Raiders, sharks, jellyfish, vengeful mermaids, sirens and ghost ships sail and march on your island's treasure hoard across fields that are part sea and part beach. Your towers are a crew: ships that sail the water (a nimble sloop, a broadside brigantine, a fortress galleon, a mortar ketch) and land crew who walk or roll across the sand (a musketeer, a rolling cannon, a harpooner, a shanty singer), and you can move any of them mid-battle. Every sailor levels up and picks perks like an RPG hero: chain shot, red-hot shot, grapeshot, deadeye and more. A voyage is three acts of a sea chart of battles, elites, events, treasure and ports of call, each act ending in a boss: Captain Blackgill, Morwenna the Siren Queen and the Kraken. Battles play out like an 80s cartoon, with BOOM!, POW! and KA-BLAM! bursting off every hit. fal art, ElevenLabs music and sound.",
        icon: '🏴‍☠️',
        folder: 'game-168',
        version: '1.1.0',
        cssClass: 'broadside-bay',
        genre: 'strategy',
        tags: [
            { emoji: '🏰', label: 'Tower defense' },
            { emoji: '🗺️', label: 'Roguelike voyage' },
            { emoji: '⚓', label: 'Ships and land crew' },
            { emoji: '⭐', label: 'Crew level up with perks' },
            { emoji: '💥', label: '80s cartoon battles' },
            { emoji: '🎨', label: 'fal art, ElevenLabs sound' },
            { emoji: '🖼️', label: 'Canvas 2D, vanilla JS' }
        ]
    },
    {
        id: 'game-169',
        title: 'SUPERNOVA SQUADRON',
        description: "The repo's first game, Space Shooter, turned up to eleven: a vertical shoot 'em up dressed as a Saturday-morning cartoon. Emperor Vorgoth the Unending wants to swallow Big Sunny, and you are the last pilot at Starbase Sunny. Fly five sectors of six waves each (Sunny Orbit, Candy Nebula, the Ice Rings of Glacius, the Scrapyard Belt and the Dread Moon) against Gloomlings, Swooprays, Spinsaucers, Grinmines, Wobblejellies and Crescent Aces, and five bosses with three phases each: Crabbo-Tron, Gobbledoom, Frostfang, Junkzilla and Vorgoth himself. Power up to a five-way spread with homing missiles, pick up wingmen, shields, bombs and star medals, chain kills for a ×8 multiplier, graze bullets and unleash the SUPERNOVA beam. Pip, your cheerful mission controller, talks you through every wave over the radio, Vorgoth gloats, and an arena announcer shouts the big moments: 63 fully voiced lines. All the juice: particles, shock rings, screen shake, hit-stop, comic KA-BLAMMO! words and fireworks. Painted art, music, effects and voices made with ElevenLabs. Touch, keyboard, mouse and gamepad.",
        icon: '🚀',
        folder: 'game-169',
        version: '1.0.0',
        cssClass: 'supernova-squadron',
        genre: 'arcade',
        tags: [
            { emoji: '🚀', label: 'Vertical shoot \'em up' },
            { emoji: '👾', label: '30 waves, 5 bosses' },
            { emoji: '🎙️', label: 'Fully voiced story' },
            { emoji: '💥', label: 'Maximum juice' },
            { emoji: '📺', label: 'Saturday-morning cartoon' },
            { emoji: '🎨', label: 'ElevenLabs art and sound' },
            { emoji: '🖼️', label: 'Canvas 2D, vanilla JS' }
        ]
    },
    {
        id: 'game-170',
        title: 'The Trapped Apprentice',
        description: "You wake on the top floor of your teacher's mage tower with no memory of the night before. Ten floors of traps, ghosts, hidden treasures and magical contraptions lie between you and the Great Door at the bottom, and five guardians, cute and somewhat dangerous demon women, are bound by a curse in seals along the way. Fifty 2D puzzles of ten kinds (rune stones, ice, ghosts, lights, astrolabe rings, alchemy flasks, glyph locks, sliding paintings, mirrors and pipes), each part of the story: the clue or key from one opens another, often on another floor. Free a guardian and she lends you her power (walk through fire, glide over chasms, see through veils, freeze water, lift iron idols), which opens parts of the tower you could not reach. Each night the freed guardians talk with you by the hearth in a visual novel with gifts, five backstories and a romance with any or all of them, and five memories slowly tell you how you got there and where your teacher went. Hints, undo and a spellbook that replays every solved contraption. Gothic, spooky-but-cute ElevenLabs art up to 4K, music, effects and voiced lines.",
        icon: '🗝️',
        folder: 'game-170',
        version: '1.0.0',
        cssClass: 'trapped-apprentice',
        genre: 'puzzle',
        tags: [
            { emoji: '🧩', label: '50 puzzles, 10 kinds' },
            { emoji: '🗼', label: 'Ten-floor mage tower' },
            { emoji: '💕', label: 'Visual novel romance' },
            { emoji: '🔥', label: 'Guardian powers' },
            { emoji: '📖', label: 'Spellbook replays' },
            { emoji: '🎨', label: 'ElevenLabs art & sound' },
            { emoji: '🖼️', label: 'Canvas 2D, vanilla JS' }
        ]
    },
    {
        id: 'game-171',
        title: 'One More Spin',
        description: "At the end of a rotten pier stands a fortune machine built from the timbers of a wrecked brig, and her captain came with the wood. Captain Ezra Vane haunts the reels of this three-reel slot machine: he whispers when you win and when you lose, frosts the glass, grabs a reel when he is restless, calls up a storm that pays double, lets the sea take its tithe and carries a woman's song across the bay. Three skulls on a line bring down Hask's Curse. Every sealed letter that turns up on the reels gives back a piece of his memory, and eight painted, voiced memories slowly tell how a fisherman's boy who promised to come home rich never did. Hold reels after a loss, gamble a win on a coin flip, and at the very end decide whether to give him one more spin or walk away. Two endings. ElevenLabs art, music, effects and the captain's voice.",
        icon: '🎰',
        folder: 'game-171',
        version: '1.0.1',
        cssClass: 'one-more-spin',
        genre: 'story',
        tags: [
            { emoji: '🎰', label: 'Haunted slot machine' },
            { emoji: '👻', label: 'Ghostly hauntings' },
            { emoji: '✉️', label: 'Eight memories' },
            { emoji: '🏴‍☠️', label: 'A pirate\'s tragedy' },
            { emoji: '🎨', label: 'ElevenLabs art & sound' },
            { emoji: '🖼️', label: 'Canvas 2D, vanilla JS' }
        ]
    },
    {
        id: 'game-172',
        title: 'Chrome Dragon Dice',
        description: "An idle dice game with real 3D physics, airbrushed like the side of a 1980s van. Argent, a chrome dragon, sleeps on a hoard of gold, and every roll of your dice adds to it. Start with one six-sided die; tap the tray to throw, watch it tumble, bounce off the rim and settle, and score its face. Buy more dice and new kinds (the four-sided Fang, the Octo, the Dodeca and the dragon's own Icosa d20) and upgrade each kind's value, speed and luck. With more than one die every roll is a poker hand: pairs, two pair, full houses, straights up to the Dragon Spine, five of a kind and the Chrome Hoard, every die alike. Hot rolls build a streak. Hire a Dragonling Thrower that rolls for you, even while you are away. Open seven fantastic trays, each with its own physics: chrome pop bumpers in a neon pinball arcade that add pips to a die, wishing wells in a moonlit grove that swallow a die and pay its best face three times over, ember runes in a dwarven forge, singing crystals, warp portals and a black hole in low-gravity space, and finally the dragon's own lair. Paint your dice in ten airbrushed finishes, from candy apple to holo rainbow, wake the dragon for a burst of dragonfire, earn 29 trophies, and offer a whole hoard to Argent for scales that last forever. ElevenLabs art, music, effects and the dragon's voice.",
        icon: '🐉',
        folder: 'game-172',
        version: '1.0.0',
        cssClass: 'chrome-dragon-dice',
        genre: 'cozy',
        tags: [
            { emoji: '🎲', label: 'Idle dice roller' },
            { emoji: '🃏', label: 'Poker combos & streaks' },
            { emoji: '🌌', label: 'Seven magic trays' },
            { emoji: '🐉', label: 'A chrome dragon' },
            { emoji: '🎨', label: 'ElevenLabs art & sound' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-173',
        title: 'Moss & Marigold',
        description: "A cozy lo-fi flower shop in a little fantasy village. Your great-aunt Marigold has left you her shop, its walled back garden, a box of seeds and Biscuit, a cat with opinions. Every morning you tend the beds out back: sow, water, feed and harvest, a little energy at a time, while flowers grow a day each night they were watered. Every afternoon you open the shop, and the villagers come in one at a time, visual-novel style: Bramble the fox-kin courier, Cinnabar the dragonkin smith, Thessaly the elf archivist, Pip the fairy, shy Hollis the bear-kin guard, sleepy Old Puffcap, little Juniper and Mayor Oakhart, a very slow tree, and in the first week Corvin the crow-kin seed trader, Pebble the moss golem, Sorrel the otter-kin ferrywoman and Lumi the moth-kin lamplighter. Sell them what they ask for, offer something they'd like instead, buy the ember ash, moonwater and fairy dust they bring, and take on their favours, which unlock rarer seeds, from sunflowers and water lilies to starblooms and Marigold's own Moss Marigold: sixteen flowers in all. In the evening do the books, order seeds and bed kits (raised beds, cloches, cold frames), ship spare stems, arrange bouquets and improve the shop, then go out with a friend or stay in with Biscuit. Every villager has a storyline in three chapters that remembers your choices. In four weeks the Bloom Festival judges your finest bouquet, and your friends cheer you on. ElevenLabs paintings, lo-fi music and sound.",
        icon: '🌼',
        folder: 'game-173',
        version: '1.2.0',
        cssClass: 'moss-and-marigold',
        genre: 'cozy',
        tags: [
            { emoji: '🌷', label: 'Grow a flower garden' },
            { emoji: '🛍️', label: 'Run the shop' },
            { emoji: '🦊', label: 'Beastkin, elves & fairies' },
            { emoji: '💬', label: 'Visual-novel friends' },
            { emoji: '🎧', label: 'Lo-fi art & music' },
            { emoji: '🖼️', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-174',
        title: 'Lowlight Courier',
        description: "A moody, software-rendered driving game across a ruined country. You are Spark, a courier, and the havens are the last lit places: carry antibiotics, grain and salt fish, seed-vault cases, radio parts and at last the cure for the grey fever from them to the towns that need it. Every road, town, forest, coast, desert and dead field is generated from the run's seed and drawn polygon by polygon in plain JavaScript, low-poly and grainy, under dusk skies, fog, rain and ash. Between legs you plan on a folded map: which road, how much fuel it takes, what to buy, which side jobs to carry. On the road the fuel burns, the hull dents, and a roof gun with too few rounds keeps back the shambling dead, runners, brutes, pale things that drink your tank, and the machine's drones; set it to AUTO, GUARD or OFF. The road fights back too: hairpins where old tyres slide wide, broken stretches full of potholes, gates to push open slowly, narrow bridges over black rivers. Run dry and you're towed home for a third of your scrap. At every haven spend scrap on the engine, tank, armour, plow, gun, ammo drum, lamps and cargo rack. On the radio is Ivy, callsign Lighthouse, who talks you through the dark and, on the long nights at the havens, a little more than that, until the machine that took the world takes her too and you drive into the Choir to bring her home. Music, sound and the voices of Ivy and CANTOR by ElevenLabs.",
        icon: '📻',
        folder: 'game-174',
        version: '1.3.2',
        cssClass: 'lowlight-courier',
        genre: 'story',
        tags: [
            { emoji: '🚗', label: 'Plan the route, drive the dark' },
            { emoji: '⛽', label: 'Fuel, ammo & scrap' },
            { emoji: '🧟', label: 'Roof gun vs the dead' },
            { emoji: '📻', label: 'Ivy on the radio' },
            { emoji: '🗺️', label: 'Procedural country' },
            { emoji: '🖥️', label: 'Software-rendered 3D' }
        ]
    },
    {
        id: 'game-175',
        title: 'MIDWAY MORTIS',
        description: "A coin pusher meets a creep-swarm survival game in an abandoned carnival. At the top of the screen, the Creep-O-Matic, the giant haunted machine of Ringmaster Bleak, drops plush bears, rubber ducks, clowns, balloons, popcorn, carousel horses, jack-in-the-boxes and bumper cars onto its pusher tray while Bleak mocks you from its dome. The shelf shoves them to the lip; when they fall off they sprout little legs and come for you in waves. You are the last little lantern on the midway: walk and dodge, and your popgun fires on its own. Every creep you pop drops prize tickets, and every one the machine pushes off its tray first leaves its ticket behind. Between shows, Madame Zola the fortune teller trades your tickets for charms in a three-branch skill tree (the Shooting Gallery, the Strongman and the Fortune Teller): double shots, ring tosses, the Gatling gallery, a bigger lantern, bowling-pin orbits, a strongman's slam, a ticket magnet and a crystal ball that fights beside you. Ten shows, a giant teddy, and at last Bleak himself, and the three hundred lost souls of the Moonlit Midway go free. Ultra casual: one stick and one button, on keys, a gamepad or a phone. Music, sound, the voices of Bleak and Zola, and the art by ElevenLabs.",
        icon: '🎪',
        folder: 'game-175',
        version: '1.0.0',
        cssClass: 'midway-mortis',
        genre: 'arcade',
        tags: [
            { emoji: '🎰', label: 'Coin pusher meets creep swarm' },
            { emoji: '🎟️', label: 'Tickets for charms' },
            { emoji: '🌳', label: 'Skill tree between shows' },
            { emoji: '🤡', label: 'A mocking ringmaster' },
            { emoji: '🖼️', label: 'Canvas 2D, vanilla JS' },
            { emoji: '🎙️', label: 'ElevenLabs art & sound' }
        ]
    },
    {
        id: 'game-176',
        title: "DEAD AIR '89",
        description: "Somewhere between the stations, there's a town that doesn't exist. October 1989: you've inherited your late Uncle Walt's amateur radio desk, a shortwave receiver with chunky knobs and a glowing dial, a loop antenna on a broom handle, two cassette decks, a green oscilloscope, an amber-screen computer, his pencil map of the valley and his chart of frequencies. Between the preachers, the numbers stations and the late-night call-in shows, a weather report comes in from Hollow Pine, a mountain town that was flooded under Clearwater Reservoir thirty years ago. It is expecting snow. Over five nights you tune by ear and by the scope, swing the antenna to null out the neighbours, take bearings and cross them with old Dale's across the valley to pin the signal on the map, record what you hear and play it backward and at half speed to find what was hidden in it, compare two forecasts from two different Octobers, talk to Dale on the night net and to Rosa at the diner, and at last find a message from your own future self, and a girl named June who needs to hear it before the snow comes. Now and then a voice from another game in the collection drifts in from somewhere far away. All drawn and voiced in code.",
        icon: '📻',
        folder: 'game-176',
        version: '1.1.0',
        cssClass: 'dead-air-89',
        genre: 'story',
        tags: [
            { emoji: '👻', label: 'Supernatural mystery' },
            { emoji: '🎛️', label: 'Shortwave radio sim' },
            { emoji: '📼', label: 'Record, reverse, slow down' },
            { emoji: '🗺️', label: 'Triangulate on a pencil map' },
            { emoji: '🖼️', label: 'Canvas 2D, vanilla JS' }
        ]
    },
    {
        id: 'game-177',
        title: 'WYRM ROM',
        description: "A baby dragon has hatched inside a 1987 home computer, and it eats files. Look after it on the teal desktop: feed it, pet it, let it nap in its folder, and watch its sneezes send pixel flames across the windows. Then take it down into the computer's folders, which are first-person dungeons: C:\\DOCS, C:\\GAMES, C:\\SYSTEM, a floppy and finally a CD-ROM called WYRM ROM. Fight corrupted data with your sword, its breath and the spells you find, and bring back data fragments: what it eats changes how it looks and what its breath does (fire, frost, spark, moss, void, and ten rare hybrids). Bytes buy hardware, and every upgrade opens a new drive or changes the picture, from a dithered EGA screen to full VGA. Breed dragons, hatch eggs, keep a sanctuary, rescue Bitlings who build a little kingdom between the icons, and find PAINT.EXE, where your dragon draws you while you're away. ElevenLabs art, music, sound and voice.",
        icon: '🐉',
        folder: 'game-177',
        version: '1.0.0',
        cssClass: 'wyrm-rom',
        genre: 'dungeon',
        tags: [
            { emoji: '🐉', label: 'Virtual pet dragon' },
            { emoji: '🗝️', label: 'First-person dungeon crawler' },
            { emoji: '💾', label: 'A fantasy 1987 computer' },
            { emoji: '🥚', label: 'Breed rare hybrids' },
            { emoji: '🖼️', label: 'Canvas 2D, vanilla JS' }
        ]
    },
    {
        id: 'game-178',
        title: 'Mossbell Cottage',
        description: 'Tend a forest cottage with Mira, a young woodland witch, and Maple, her sleepy orange cat. Pick berries, cook by the fire and collect little memories. Her friend Linnea, all in blue, walks over for tea, picnics and duets. Lend a hand or watch Mira go about her day, even while you are away.',
        icon: '🏡',
        folder: 'game-178',
        version: '1.2.0',
        cssClass: 'mossbell-cottage',
        genre: 'cozy',
        tags: [
            { emoji: '🌿', label: 'Idle life sim' },
            { emoji: '🥧', label: 'Cooking & chores' },
            { emoji: '💙', label: 'A friend who visits' },
            { emoji: '🎨', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-179',
        title: 'LANTERNFALL',
        description: "The luxury liner Aurelian Grace has broken apart above the storm world Kessra, and her escape pods are scattered across cyclones, ash, lava and glowing fungal marsh. Command the Lantern, a small rescue ship: put six specialists on stations, triage survivors into beds, quarantine and holding, research a cure for the Glassbloom illness before it spreads, and weigh every drop against fuel, med supplies and a tired crew. Then go down yourself, as a fast Quake-style first-person shooter: strafe-jump through canyons, read the telegraphs of creatures, storms and Corsair raiders, stabilise the pods and hold the landing zone until the dropship lifts. Your company wants its prototype weapon, TEMPEST, and Captain Sable's pirates want it more. Twelve days, five endings.",
        icon: '🏮',
        folder: 'game-179',
        version: '1.1.0',
        cssClass: 'lanternfall',
        genre: 'strategy',
        tags: [
            { emoji: '🚑', label: 'Run a rescue ship and its med bay' },
            { emoji: '🔫', label: 'Quake-style first-person drops' },
            { emoji: '🦠', label: 'Research a cure before it spreads' },
            { emoji: '⚖️', label: 'Survivors or the weapon: five endings' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-180',
        title: 'Hearthbloom',
        description: "Every morning in Hearthbloom, chibi neighbours bring little picture requests to the village square: two mint sprigs for Lumi's potion, a golden acorn for Toby's archive, a lucky clover for Mochi's bouquet. Set out across a painted world map to gather them. Walk the Whispering Forest, Sunbeam Beach and the Ivy-Covered Castle, tapping sparkles, opening chests and stumbling onto picnics and fairy rings, or crawl Twinkle Hollow in first person, Etrian Odyssey style, with an auto-drawn map, secret walls and stairs ever deeper. Battles are gentle: bonk a Pudding Slime, or share a treat and make a friend who leaves a rare gift. Run out of hearts and you just nap; someone brings you home with tea. Pack parcels for your sweetheart, an archaeologist on the far side of the world, and her letters come back with artifacts, feathers and gems for your workshop. Fill a 77-item codex, keep your finds in your own cottage, make yourself in a character creator, and watch the village bloom with flower beds, lanterns, a windmill, new neighbours and a festival. One self-contained file, with ElevenLabs portraits, music, effects and voices.",
        icon: '🌸',
        folder: 'game-180',
        version: '1.2.0',
        cssClass: 'hearthbloom',
        genre: 'cozy',
        tags: [
            { emoji: '🏡', label: 'Grow a cozy village' },
            { emoji: '🧭', label: 'First-person grid dungeon' },
            { emoji: '📖', label: '56-item collection codex' },
            { emoji: '👗', label: 'Character creator' },
            { emoji: '🎨', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-181',
        title: 'Tideline',
        description: "Walk a long quiet beach from morning to sunset. The sea is never still: crests break in sections and spread lacy foam up the sand, the backwash slides away and leaves the sand glossy for a moment, the tide turns through the day and footprints fill in behind you. Kneel for whatever glints: shells and sea glass, banded agate, driftwood, a cork float, and things lost to time like a clay pipe, an old key or a silver locket. Sketch the sandpipers chasing the waves, the crabs, the hermit crab in its rock pool and the seal asleep on the far rocks; storms wash up rarer things, and sometimes a bottle with a letter in it. At dusk, walk home to a cozy workshop on the dune: lay out the day's finds on the shelf, make little art pieces on a plank, driftwood board, slate tile or rope wreath and hang them on the wall, and look out of the window at the sunset. ElevenLabs paintings, music and sound.",
        icon: '🐚',
        folder: 'game-181',
        version: '1.0.1',
        cssClass: 'tideline',
        genre: 'cozy',
        tags: [
            { emoji: '🌊', label: 'Realistic waves, swash and tide' },
            { emoji: '🐚', label: 'Beachcombing: 48-entry journal' },
            { emoji: '🎨', label: 'Make little art pieces' },
            { emoji: '🌅', label: 'Cozy workshop at sunset' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-182',
        title: 'DOTWAVE',
        description: 'Grow one white DOT into a synthwave pixel factory. Aim streams, fuse colors, fill orders and reboot for permanent power while the night shift keeps earning.',
        icon: '🌆',
        folder: 'game-182',
        version: '1.1.0',
        cssClass: 'dotwave',
        genre: 'strategy',
        tags: [
            { emoji: '⚙️', label: 'Idle factory' },
            { emoji: '🌈', label: 'Color mixing' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-183',
        title: 'Mad Lab Mash-Up',
        description: 'You are Doctor Mortimer Fizzlebottom, the valley\'s goofiest mad scientist. Stitch monsters on three slabs from heads, torsos, arms, legs, wings and tails of eight families (pumpkin, slime, bat, bone, ghost, fuzzbeast, squid and mummy), send your squad on auto battles through six spooky areas, press ZAP! to supercharge them, harvest the parts of everything they pop, and come home to level parts up with goo and build sillier, stronger monsters. Match parts of one family to wake its trait. Your student Ivy runs the tutorial and the quests, all the way to Count Cuddlefang\'s castle.',
        icon: '🧟',
        folder: 'game-183',
        version: '1.0.2',
        cssClass: 'mad-lab-mash-up',
        genre: 'rpg',
        tags: [
            { emoji: '🧪', label: 'Monster crafting' },
            { emoji: '⚔️', label: 'Auto battler' },
            { emoji: '🎨', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-184',
        title: 'Aether Tamer: Rune & Relic',
        description: 'Match runes to charge spells and fight wild monsters, then tame and evolve a six-monster roster. Upgrade your sanctuary and let Auto-Match keep the runes moving.',
        icon: '🔮',
        folder: 'game-184',
        version: '1.2.0',
        cssClass: 'aether-tamer',
        genre: 'rpg',
        tags: [
            { emoji: '💎', label: 'Match-3' },
            { emoji: '🐾', label: 'Monster taming' },
            { emoji: '🌙', label: 'Idle RPG' },
            { emoji: '🎨', label: 'DOM' }
        ]
    },
    {
        id: 'game-185',
        title: 'Relicbound',
        description: 'Brave ten realms in turn-based duels. Recruit companions, grow a town, share evenings with nine heroes and fill a book of 334 treasures.',
        icon: '🧭',
        folder: 'game-185',
        version: '1.1.0',
        cssClass: 'relicbound',
        genre: 'rpg',
        tags: [
            { emoji: '⚔️', label: 'Turn-based' },
            { emoji: '🐾', label: 'Companions' },
            { emoji: '🏆', label: 'Collection' },
            { emoji: '🏘️', label: 'Town building' }
        ]
    },
    {
        id: 'game-186',
        title: 'A Witch on the Line',
        description: 'A thriller text adventure in one colour. A dead phone from a yard sale buzzes: they are coming back. Follow Thomas from a quiet Virginia town to a cell under a lighthouse, by typing or by tapping. From the novel by Andrew Wooldridge.',
        icon: '📟',
        folder: 'game-186',
        version: '1.0.0',
        cssClass: 'a-witch-on-the-line',
        genre: 'story',
        tags: [
            { emoji: '⌨️', label: 'Text adventure' },
            { emoji: '🕯️', label: 'Thriller' },
            { emoji: '📖', label: 'From a novel' },
            { emoji: '🎨', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-187',
        title: 'Aetherial Genesis',
        description: 'Wake as a newborn goddess over a misty void. Paint oceans, plains, forests and mountains, plant glowing herbs and ancient trees, and settle the first villages. Each night, catch the worship motes that rise to your shrine; each morning, answer petitions from villagers, heroes and magical creatures. Send your party on Sacred Quests in SNES-style side-view battles, grow from a flickering wisp to a celestial deity, and stand against the Chaos Lord when the rifts open. Painted with fal, scored and voiced with ElevenLabs.',
        icon: '🌅',
        folder: 'game-187',
        version: '1.0.0',
        cssClass: 'aetherial-genesis',
        genre: 'rpg',
        tags: [
            { emoji: '🌍', label: 'God game' },
            { emoji: '⚔️', label: 'Turn-based' },
            { emoji: '🎙️', label: 'Voiced' },
            { emoji: '🖼️', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-188',
        title: 'Butterbog',
        description: 'A cosy tower defense with an idle village! Butterbog\'s goblins bake the best mushroom pies in the wood, and gnomes, knights, ghosts and a sleepy dragon want them. Fling turnips, mud, bees and lullabies until they go home happy, then build, recruit bakers, fishers, miners and tinkerers, and let the village work while you\'re away. Four painted seasons, fully voiced.',
        icon: '🥧',
        folder: 'game-188',
        version: '1.0.0',
        cssClass: 'butterbog',
        genre: 'cozy',
        tags: [
            { emoji: '🗼', label: 'Tower defense' },
            { emoji: '🏡', label: 'Idle village' },
            { emoji: '👺', label: 'Goblins' },
            { emoji: '🎙️', label: 'Voiced' },
            { emoji: '📱', label: 'Touch' }
        ]
    },
    {
        id: 'game-189',
        title: 'CLAIM ALL',
        description: 'A casual game made only of the little things mobile games do to keep you tapping! Collect the Coin of the Day, the Gems of the Week and the Bonus of the Month, check in ten times a day, spin the wheel, scratch cards, pull the slots, pop bubble wrap, open chests and stickers, and watch the numbers go up. 26 toys, no real money, and a card for each that explains the trick.',
        icon: '🔴',
        folder: 'game-189',
        version: '1.0.1',
        cssClass: 'claim-all',
        genre: 'arcade',
        tags: [
            { emoji: '🎡', label: 'Spin & scratch' },
            { emoji: '📈', label: 'Idle & clicker' },
            { emoji: '🗓️', label: 'Daily rewards' },
            { emoji: '😄', label: 'Parody' },
            { emoji: '📱', label: 'Touch' }
        ]
    },
    {
        id: 'game-190',
        title: 'Starfallow',
        description: 'A cozy colony life on a new planet. You wake after eighty years asleep in a green valley with two moons, eight neighbours and a pocket of seeds. Grow thirteen glowing crops, milk mooncows, fish the lake, clear the woods and scrub away the murk the first colony left behind, then build the machines that do it for you: sprinklers, harvest bots, wood walkers and flowery engines that eat murk all night. Raise nine colony buildings, from a kitchen to a great glass dome. And get to know the people: a mechanic, a botanist, a pilot, a cook, an astronomer and a rancher, each with their own story, favourite presents and heart scenes, told as an illustrated visual novel. Go out with one of them, and one day marry them under the arch. Four seasons, four festivals, no way to lose.',
        icon: '🌱',
        folder: 'game-190',
        version: '1.0.0',
        cssClass: 'starfallow',
        genre: 'cozy',
        tags: [
            { emoji: '🌾', label: 'Farming' },
            { emoji: '💞', label: 'Romance' },
            { emoji: '🤖', label: 'Automation' },
            { emoji: '🖼️', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-191',
        title: 'Bulkhead',
        description: 'A roguelike in a station full of xenomorphs. You drive Dolly, a loader mech with a cannon bolted on, down twelve generated decks of connected rooms: restart generators, pull drives, burn hive hearts, hunt alphas, haul fuel cells, hold the lift, find the keycards, and put something nasty beside a red crate before you shoot it. Eight guns with parts to fit and two refits each to choose between, four warheads, thirty-two Field Mods that build on each other, four chassis for Dolly and a hold full of things to use or sell. After each deck you choose: go on down for a growing bonus, or ride up to Topside to trade, repair and spend xenite cores on upgrades you keep for ever. Four bosses, four sectors, jobs, achievements, ten Alert levels, and a hatch under the reactor for those who want to go further.',
        icon: '🦾',
        folder: 'game-191',
        version: '1.0.2',
        cssClass: 'bulkhead',
        genre: 'dungeon',
        tags: [
            { emoji: '🎲', label: 'Roguelike' },
            { emoji: '🔫', label: 'Twin-stick shooter' },
            { emoji: '🛠️', label: 'Upgrades' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-192',
        title: 'Dead Still',
        description: 'A turn-based thriller in a ship you see in cross-section. You were stung in the spine and cannot move from the infirmary bed. Something is aboard, and every night it walks toward you. The computer has wired the ship to your eyelids, so you fight with the building: shut doors, blow steam, soak a room and run the floor current through it, throw your voice, freeze, burn, flip the gravity, drop a lift on its head, or call it into an airlock and open the outside. A dotted line shows exactly what each creature will do next, so every turn is a puzzle you can win. Nine nights until help arrives, a new system working each night, and an enemy that learns whatever hurt it most. Rescue Bosun, the ship’s cat, earn his trust, and he will push crates down lift shafts for you. Then try the Long Dark, which does not end.',
        icon: '🐈',
        folder: 'game-192',
        version: '1.0.0',
        cssClass: 'dead-still',
        genre: 'strategy',
        tags: [
            { emoji: '♟️', label: 'Turn-based tactics' },
            { emoji: '👁️', label: 'Thriller' },
            { emoji: '🐈', label: 'Ship’s cat' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-193',
        title: 'Ink Against the Void',
        description: 'A cultivation RPG painted in ink. The world is a scroll, and the blank paper under it wants its silence back. You are twenty, up to your knees in rice, and they still call you boy. Take your grandmother’s brush on the road through seven lands and fight more than forty creatures from the world’s folklore in a paper puppet theatre: chain the five phases into a Flow until you write a Great Character, cut a monster’s strings so it collapses in a heap, or talk it down and let it go. Creatures you free come home and help at your forge, garden, mill and wood shop, which bank up to twenty-five hours of karma while you are away. Six companions tell you their stories by the campfire, one evening at a time. Become a godlike warrior, a godlike healer, or something in between, and when it is over, ask one of them to marry you.',
        icon: '🖌️',
        folder: 'game-193',
        version: '1.0.3',
        cssClass: 'ink-void',
        genre: 'rpg',
        tags: [
            { emoji: '🎭', label: 'Turn-based RPG' },
            { emoji: '☯️', label: 'Cultivation' },
            { emoji: '⏳', label: 'Idle' },
            { emoji: '🎨', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-194',
        title: 'Kaiju Kitbash',
        description: 'Snap together a miniature mech, finish each plate with stat-changing paint and fight rival kits on a six-by-six cutting mat. Dodge a giant kaiju every third wave and snip new parts off the runner.',
        icon: '🤖',
        folder: 'game-194',
        version: '1.0.0',
        cssClass: 'kaiju-kitbash',
        genre: 'strategy',
        tags: [
            { emoji: '♟️', label: 'Turn-based' },
            { emoji: '🎨', label: 'Model kits' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-195',
        title: 'Web92: Dungeon Crawler',
        description: 'Explore a haunted Webring in a 1993 browser. Map three domains, battle corrupted GIFs with a party of three and recover the lost Guestbook.',
        icon: '🖥️',
        folder: 'game-195',
        version: '1.0.0',
        cssClass: 'web92-dungeon',
        genre: 'dungeon',
        tags: [
            { emoji: '🏰', label: 'Dungeon' },
            { emoji: '⚔️', label: 'Turn-based' },
            { emoji: '🎨', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-196',
        title: 'Borrowed Night',
        description: 'Steal the shapes of fallen beasts to swim rivers, fly over rifts and cross lava. Bring coins and blooms to Pippa by the bonfire, then take back the fae kingdom from the Sun Lord.',
        icon: '👻',
        folder: 'game-196',
        version: '1.1.0',
        cssClass: 'borrowed-night',
        genre: 'rpg',
        tags: [
            { emoji: '🌙', label: 'Action RPG' },
            { emoji: '🪙', label: 'Collectathon' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-197',
        title: 'Lucky Tilt',
        description: "Match-3 on ten 1980s pinball machines, in three.js with art painted by fal. Line up tokens to ring pop bumpers, knock down drop targets, spin turntables and fill kickout holes, then pull the plunger and send a silver ball smashing through the board while you work the flippers. Every machine has its own backglass, gadgets and animatronic: feed Henrietta the hen and she lays bumpers, feed Gama the frog and he eats a colour. Chains, streaks and multipliers stack on a 14-segment scoreboard.",
        icon: '🐱',
        folder: 'game-197',
        version: '1.10.0',
        cssClass: 'lucky-tilt',
        genre: 'cozy',
        tags: [
            { emoji: '💎', label: 'Match-3' },
            { emoji: '🕹️', label: 'Pinball' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-198',
        title: 'Night School for Magic',
        description: "Sort parcels by day, study sorcery by night. A cosy romantic visual novel painted by fal: eight weeks of evening classes with a baker, a disgraced prodigy, a street musician and a vampire who can only make the late session. Pick a seat, juggle rent and energy, and spend every Friday on a study date. Trace runes, pour potions, play charms and turn ley lines in four mini-games, then sit the Certificate and tell somebody how you feel on the roof at dawn. Seven endings.",
        icon: '🌙',
        folder: 'game-198',
        version: '1.1.0',
        cssClass: 'night-school',
        genre: 'story',
        tags: [
            { emoji: '💕', label: 'Romance' },
            { emoji: '📖', label: 'Visual novel' },
            { emoji: '🎨', label: 'Canvas 2D' }
        ]
    },
    {
        id: 'game-199',
        title: 'Strikebreak',
        description: "Bowling meets Breakout. At the end of the lane stands a brick wall, and you have five balls to bring it down. Aim, bend the ball with a hook, let go at the top of the meter, and watch real physics do the rest: knock out what the others stand on, and planks, pins and dynamite come down together. Thirty walls in five alleys, from a neon bowling hall through a wrecking yard, a frozen lake and a temple to the moon, with Crusher, Blast and Splitter balls, pillars and moving gates, three stars a wall, and an Endless mode.",
        icon: '🎳',
        folder: 'game-199',
        version: '1.1.0',
        cssClass: 'strikebreak',
        genre: 'arcade',
        tags: [
            { emoji: '🎳', label: 'Bowling' },
            { emoji: '🧱', label: 'Physics' },
            { emoji: '🧊', label: 'three.js' }
        ]
    },
    {
        id: 'game-200',
        title: 'Parlor of Curios: Appraisal Night',
        description: "Keep a candlelit curio shop for three rainy nights in 1889. Twelve patrons bring twelve strange things: a sooty glass lamp, a clockwork beehive, a porcelain cat, a locket that will not open. Turn each one over, read it with the loupe, light it from the side, strike it with a tuning fork and brush off the grime. Check what you find against the ledger, then stamp your verdict: genuine, forged or altered, and buy it, mend it or refuse it. Somebody has been scratching a little heron on the fakes, and he wants to be found. Four endings.",
        icon: '🔎',
        folder: 'game-200',
        version: '1.0.0',
        cssClass: 'parlor-of-curios',
        genre: 'story',
        tags: [
            { emoji: '🔎', label: 'Deduction' },
            { emoji: '🕯️', label: 'Victorian mystery' },
            { emoji: '✒️', label: 'SVG' }
        ]
    },
    {
        id: 'game-201',
        title: 'Twilight Midway',
        description: "Battle by day, carnival by night, with a cast of chibi performers painted by fal. Send up to four girls down the road to fight slimes, goblins, grumpy toadstools and clockwork golems on their own, and tap a glowing portrait for an Encore: Bella's golden whistle, Mimi's lion cub through a flaming hoop, Roxy's giant loaded die. Then night falls and the camp lights up. Put each girl in the booth that is hers and she earns double and wakes up stronger, while tiny guests stop, spend and send up stars to catch. Recruit seven girls, give them stars, gild seven booths, and beat four bosses across twenty stages to throw the Grand Gala.",
        icon: '🎪',
        folder: 'game-201',
        version: '1.15.0',
        cssClass: 'twilight-midway',
        genre: 'cozy',
        tags: [
            { emoji: '⚔️', label: 'Auto-battler' },
            { emoji: '🎪', label: 'Carnival tycoon' },
            { emoji: '🎨', label: 'Canvas 2D' }
        ]
    }
];



/**
 * URL of a game's painted icon (made with fal; see dev/game-icons.json and
 * dev/make-icons.py). It resolves against this module, so it works from any
 * page: the Garden, classic.html and Pocket Garden alike.
 * Sizes on disk: 32 (favicon-32), 96 (lists and cards), 180, 192, 512.
 */
export function gameIcon(game, size = 96) {
    const file = size === 32 ? 'favicon-32.png' : `icon-${size}.png`;
    return new URL(`../${game.iconFolder || game.folder}/icons/${file}`, import.meta.url).href;
}

export default games;
