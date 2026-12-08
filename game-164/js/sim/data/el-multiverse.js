// StoryCrafter — the Multiverse's Elements (stickers). Pure data. See elements.js for the tag rules.
// Most of these are `hybrid`s: two books' stickers mixed into one by the Multiverse's tales. They keep the tags of
// both halves, so they fit both books' slots.

import { E } from './dsl.js';

export const ELEMENTS = [
    // ------------------------------------------------------------------ given at the Crossroads and beyond
    E('traveller', 'World Hopper', 'person woman brave portal', 'a young explorer girl with goggles, a patchwork coat of many worlds and a glowing key', 'Next stop: everywhere!'),
    E('librarian', 'Grand Librarian', 'person man old kind magical', 'an old librarian owl-like man with half-moon spectacles, a cardigan and a tower of books', 'Shh! Stories at work.'),
    E('portal', 'Portal', 'magic portal', 'a swirling round doorway of rainbow light'),
    E('doorway', 'Crossroads Door', 'place portal', 'a lone wooden door standing open in a field, light from another world pouring through'),
    E('mixer', 'Mix-Up Machine', 'thing tech portal', 'a whimsical brass machine with two funnels on top, gears, pipes and a chute at the bottom'),
    E('mirrorpool', 'Mirror Pool', 'place water portal', 'a perfectly still silver pool reflecting an upside-down sky'),
    E('patchworld', 'Patchwork World', 'place wild', 'a patchwork landscape where a castle, a rocket pad, a haunted house and a pirate cove are stitched together'),
    E('nexus', 'The Nexus', 'place portal legend', 'a shining hall of floating open books joined by bridges of light'),
    E('pagewind', 'Page Wind', 'magic flying portal', 'a whirlwind of loose storybook pages fluttering through the air'),
    E('everyink', 'Everyink', 'magic wish portal', 'a bottle of ink that swirls with every colour, a quill dipping into it'),
    E('mixbot', 'Mix-Bot', 'beast robot tech small', 'a little round robot made of mismatched parts: a teapot, a drum and a lantern', 'Mix-mix!'),

    // ------------------------------------------------------------------ hybrids: crafted by mixing books
    E('robotknight', 'Robot Knight', 'person robot tech brave hybrid', 'a shining knight made of chrome with a jet-powered lance and a plume of wires', 'For honour.exe!'),
    E('spacepirate', 'Space Pirate', 'person pirate space tech hybrid', 'a swashbuckling pirate in a spacesuit with a laser cutlass and a robot parrot', 'Arr, earthlings!'),
    E('vampireprincess', 'Vampire Princess', 'person woman royal undead hybrid', 'a sweet vampire princess with a tiny tiara, a bat cape and pink fangs', 'Bleh, darling!'),
    E('dragonrocket', 'Rocket Dragon', 'beast flying fire tech mount hybrid', 'a dragon with chrome wings, a jet engine tail and a saddle', 'ROAR-BOOST!'),
    E('alienwitch', 'Alien Witch', 'person woman alien magical hybrid', 'a green three-eyed witch in a pointed hat with a planet-ringed broom', 'Zap-cadabra!'),
    E('mermaidastronaut', 'Space Mermaid', 'person woman swimming space hybrid', 'a mermaid in a bubble helmet swimming among the stars', 'Splash-off!'),
    E('ghostknight', 'Ghost Knight', 'person man undead brave hybrid', 'a glowing see-through knight in old armour with a lantern', 'Haunting... for honour!'),
    E('pirateunicorn', 'Pirate Unicorn', 'beast mount enchanted pirate hybrid', 'a white unicorn with an eyepatch, a tricorn hat and a golden horn', 'Neigh, matey!'),
    E('cyberwolf', 'Cyber Wolf', 'beast fierce robot tech hybrid', 'a sleek metal wolf with glowing blue eyes and circuit-patterned fur', 'Awoo.exe!'),
    E('krakennaut', 'Space Kraken', 'beast fierce big space hybrid', 'a giant purple kraken drifting through space with stars in its tentacles', 'BLUB-GLORP!'),
    E('mummypharaoh', 'Pharaoh Mummy', 'person undead royal hybrid', 'a mummy in a golden pharaoh headdress and jewelled collar', 'Mmmph. Majestic.'),
    E('frogalien', 'Frog Alien', 'beast alien small swimming hybrid', 'a little green frog with three eyes and antennae sitting on a lily pad saucer', 'Ribbit-zeep!'),
    E('skeletonpirate', 'Skeleton Pirate', 'person undead pirate spooky hybrid', 'a rattling skeleton pirate with a tricorn hat and a gold tooth', 'Yo ho bones!'),
    E('robotdragon', 'Clockwork Dragon', 'beast robot fire flying hybrid', 'a brass clockwork dragon with gears and a wind-up key in its back, puffing steam', 'Tick-tock-ROAR!'),
    E('wizardbot', 'Wizard Bot', 'person robot magical hybrid', 'a robot with a long white cotton-wool beard and a starry pointed hat', 'Abraca-data!'),
    E('stargalleon', 'Star Galleon', 'place vessel space pirate hybrid', 'a pirate galleon with glowing sails flying through outer space'),
    E('castleinspace', 'Castle in Space', 'place castle space royal hybrid', 'a fairytale castle with turrets on a little floating asteroid among the stars'),
    E('hauntedrocket', 'Haunted Rocket', 'place vessel tech spooky hybrid', 'a creaky old rocket with ghosts at its portholes and cobwebs on its fins'),
    E('candyplanet', 'Candy Planet', 'place space food hybrid', 'a little planet made of candy with lollipop trees and a frosting sea'),
    E('pumpkincoach', 'Pumpkin Rocket', 'place vessel food tech hybrid', 'a big orange pumpkin turned into a rocket with fins and flames'),
    E('jellyghost', 'Jelly Ghost', 'beast undead swimming light hybrid', 'a glowing see-through jellyfish ghost with a sheet-like hood', 'Bloo-oo!'),
    E('everycake', 'Every-Cake', 'thing food legend hybrid', 'a towering cake with a layer from every world: a castle, a rocket, a pumpkin and a ship'),

    // ------------------------------------------------------------------ mirror twins
    E('goodwitch', 'Good Witch', 'person woman magical kind', 'a smiling witch in a pink pointed hat with a heart-tipped wand', 'Hee hee... in a nice way!'),
    E('shydragon', 'Shy Dragon', 'beast flying gentle', 'a small pastel dragon hiding behind its own wings, blushing', 'Um... roar?'),
    E('kindvillain', 'Reformed Villain', 'person man kind', 'a tall man in a black cloak now covered in flower patches, holding a tea tray', 'Biscuit?'),
    E('happyghost', 'Happy Ghost', 'person undead kind', 'a round white ghost with rosy cheeks and a party hat', 'Yay-oooo!'),
    E('nicepirate', 'Nice Pirate', 'person man pirate kind', 'a pirate in a pastel coat handing out flowers instead of plundering', 'Arr, please!'),
    E('grumpyrobot', 'Mirror Robot', 'person robot tech', 'a robot reflected backwards, with its face on the back of its head', 'Poob peeb!'),

    // ------------------------------------------------------------------ the end of every book
    E('everybook', 'The Everything Story', 'magic wish legend portal', 'a glowing open book with every world spilling out of its pages: castles, rockets, ghosts and ships'),
];
