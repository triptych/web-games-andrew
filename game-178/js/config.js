export const VERSION='1.2.0', SAVE_KEY='mossbell-cottage.v1', STEP=.25, OFFLINE=28800;
export const supplies=['Carrots','Berries','Firewood','Starlight'], icons=[10,11,2,14];
export const tasks=[
 // label, current activity, art, seconds, pose, location, indoors, stock, needs, memory
 ['Water garden','Watering the garden',0,24,3,28,79,false,[3,0,0,2],[-4,-7,3],'A frog moved into my watering can. I waited for him to finish his bath.'],
 ['Forage mushrooms','Gathering mushrooms and berries',1,20,7,59,83,false,[0,3,0,2],[-4,-6,4],'I found a ring of mushrooms beside the sweetest bramble. The birds left me just enough berries for tea.'],
 ['Gather wood','Gathering firewood',2,28,6,35,78,false,[0,0,3,3],[-5,-9,1],'The wood smells of pine and yesterday’s rain. One log looks just like a rabbit.'],
 ['Sweep cottage','Sweeping the cottage',3,18,4,40,80,true,[0,0,0,4],[-3,-4,6],'Tiny floury paw prints! Maple has been baking again.'],
 ['Garden stew','Cooking garden stew',4,32,5,55,78,true,[-2,0,-1,5],[48,10,8],'The windows fogged over just as the carrots softened. I drew a little sun.'],
 ['Berry tea','Sipping berry tea',5,15,9,39,82,true,[0,-1,0,2],[12,23,7],'One cup for me, one thimbleful for the shy thing living in the wall.'],
 ['Woodland pie','Baking a berry pie',6,40,5,51,76,true,[0,-3,-1,7],[55,12,20],'The crust cracked into a perfect crescent. A moon pie after all!'],
 ['Fresh berries','Enjoying fresh berries',11,12,0,44,82,false,[0,-1,0,1],[19,1,4],'Two berries grew together like a little heart.'],
 ['Read a book','Reading by the fire',7,30,8,49,83,true,[0,0,0,3],[-2,14,18],'A fern fell out of my book. I remember the walk, but not the story.'],
 ['Pet Maple','Cuddling Maple',8,16,11,42,82,false,[0,0,0,2],[-1,5,20],'Maple fell asleep with a paw around my thumb. We stayed like that for ages.'],
 ['Take a nap','Dreaming of clouds',9,42,10,30,81,true,[0,0,0,2],[-5,62,6],'I dreamed the cottage grew feet and took us both to the sea.'],
 ['Pick apples','Picking apples',24,32,18,44,82,false,[0,0,0,2],[15,-3,5],'An apple landed in my basket all by itself. Thank you, old tree.'],
 // Hobbies. Ids are saved, so new activities go at the end, four to a tab.
 ['Go fishing','Fishing in the pool',16,26,12,58,82,false,[0,0,0,3],[22,-5,8],'I caught a trout, a boot and the same trout again. He waved this time.'],
 ['Paint a picture','Painting the cottage',17,36,13,42,82,false,[0,0,0,8],[-4,-5,14],'I painted the cottage. Maple walked across it, so now the picture has a cat in it too.'],
 ['Brew a potion','Brewing a potion',18,34,14,50,79,true,[-1,-2,-1,12],[-3,-6,8],'It was meant to cure hiccups. Instead the kettle has started humming.'],
 ['Stargaze','Counting the stars',19,30,15,46,83,false,[0,0,0,9],[-3,-5,18],'I found a new constellation. It is called the Teapot, and I will not hear otherwise.','night'],
 // Together with Linnea.
 ['Tea for two','Having tea with Linnea',20,24,9,44,82,true,[0,-1,0,4],[14,20,16],'Linnea takes four sugars and says it is two. I have started counting out loud.','guest',2],
 ['Picnic','Sharing a picnic with Linnea',21,30,16,44,83,false,[-1,-2,0,6],[40,8,22],'We ate the whole pie before the sandwiches. Nobody stopped us. It was wonderful.','guest',3],
 ['Play a duet','Playing a duet with Linnea',22,26,17,44,82,false,[0,0,0,7],[-2,-3,24],'Flute and lute. We only know one song together, but the thrushes have asked for it twice.','guest',2],
 ['Write to Linnea','Writing to Linnea',23,22,19,40,83,true,[0,0,0,3],[-1,-2,10],'I wrote four pages and then a fifth to say sorry for the length of the first four.','away',1]
].map(([name,doing,icon,seconds,pose,x,y,inside,delta,needs,note,when,bond=0])=>({name,doing,icon,seconds,pose,x,y,inside,delta,needs,note,when,bond}));
// Seconds into the day (480 = 24 hours, and 0 is 8 AM). She comes over the bridge at 9:30 and leaves at 7:30.
export const VISIT=[30,230], NIGHT=[240,420];
export const orders=[
 // who, what for, carrots, berries, firewood
 ['Old Bramble the badger','carrots for a very long winter soup',[6,0,2]],
 ['The mill twins','berries for their birthday jam',[0,6,1]],
 ['Captain Heron','firewood for the signal lamp',[0,1,6]],
 ['Grandmother Elder','a basket for Sunday lunch',[4,4,1]],
 ['The fox postmaster','something sweet for the night shift',[2,6,0]],
 ['The hedgehog school','snacks for twenty small pupils',[5,4,0]]
].map(([who,what,needs])=>({who,what,needs}));
// Friendship: the points it takes, the keepsake that then stands in the clearing, its icon, and Linnea's story.
export const keepsakes=[
 [4,'Pot of bluebells',25,'“These grow by my door. Now they grow by yours, so it’s nearly the same door.”'],
 [14,'Glass wind chime',26,'“I made it from bottles the brook brought me. When it rings, that’s me saying hello.”'],
 [30,'Travelling lantern',27,'“It has walked every path in this forest with me. I know the way here in the dark now.”'],
 [52,'Robin’s house',30,'“The robin followed me all the way over the bridge. I think he means to stay. Sorry. You’re welcome.”'],
 [80,'Moss bells',31,'“One bell for you, one for me, one for Maple. The ribbon is moss. It’s still growing.”'],
 [120,'Blue heart',28,'“I deliver letters to everyone in the forest. This is the only house where I stay for tea.”']
].map(([points,name,icon,story])=>({points,name,icon,story}));
export const chat=[
 'Hello, you two! The bridge is slippery today. I slid most of the way.',
 'I carry forty letters a day and I read none of them. The postcards, though…',
 'Maple sat in my satchel again. I nearly posted her to the mill.',
 'You know what goes with a long walk? Sitting down, and pie.',
 'I learned a new tune on the way here. It’s mostly the brook’s.',
 'Everyone on my round asks how you are. I tell them: floury.',
 'There’s a place past the old oaks where it smells of rain all year.',
 'I saved you the good stamp. It has a snail on it.'
];
export const upgrades=[
 ['Copper spout','Harvest an extra carrot each time.',0,18],
 ['Bigger basket','Bring back an extra berry and log.',1,32],
 ['Ember charm','Cook without firewood.',4,54],
 ['Patchwork quilt','A nap completely restores energy.',9,80],
 ['Moonlit pages','Earn twice the starlight.',7,125],
 ['Forest blessing','All activities take 25% less time.',14,260],
 ['Guest cushion','Linnea stays two hours longer.',29,420],
 ['Star chart','Stargazing earns 9 extra starlight.',19,650],
 ['Silver ladle','Potions earn 10 extra starlight.',18,950],
 ['Blue letterbox','Linnea visits every day.',23,1400]
];
