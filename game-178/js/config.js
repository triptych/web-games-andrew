export const VERSION='1.1.0', SAVE_KEY='mossbell-cottage.v1', STEP=.25, OFFLINE=28800;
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
 ['Pick apples','Picking apples',1,32,0,44,82,false,[0,0,0,2],[15,-3,5],'An apple landed in my basket all by itself. Thank you, old tree.']
].map(([name,doing,icon,seconds,pose,x,y,inside,delta,needs,note])=>({name,doing,icon,seconds,pose,x,y,inside,delta,needs,note}));
export const upgrades=[
 ['Copper spout','Harvest an extra carrot each time.',0,18],
 ['Bigger basket','Bring back an extra berry and log.',1,32],
 ['Ember charm','Cook without firewood.',4,54],
 ['Patchwork quilt','A nap completely restores energy.',9,80],
 ['Moonlit pages','Earn twice the starlight.',7,125],
 ['Forest blessing','All activities take 25% less time.',14,260]
];
