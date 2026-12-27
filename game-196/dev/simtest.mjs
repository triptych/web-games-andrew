import assert from 'node:assert/strict'
import {newGame,enter,step,buy,body,distance,retry,levels} from '../js/sim.js'
const g=newGame()
enter(g)
for(let i=0;i<150;i++)step(g,{z:-1},1/60)
assert.ok(g.z>=-5)
retry(g)
assert.equal(g.coins,0)
const tick=(input)=>{step(g,input,1/60);g.events=[];assert.notEqual(g.mode,'dead')}
function travel(x,z){
 for(let i=0;i<600&&g.mode==='play'&&distance(g,{x,z})>.25;i++)
  tick({x:x-g.x,z:z-g.z,attack:true})
 assert.ok(g.mode==='camp'||distance(g,{x,z})<.3,'stuck at '+g.z)
}
for(g.day=0;g.day<levels.length;g.day++){
 enter(g)
 const copy=JSON.parse(JSON.stringify(g))
 step(copy,{},1/60);step(g,{},1/60);assert.equal(JSON.stringify(g),JSON.stringify(copy))
 for(let i=0;i<=g.route.length;i++){
  const home=-16*i
  for(const e of g.enemies.filter(e=>e.home===home)){
   for(let j=0;j<600&&e.hp;j++){
    const d=distance(g,e)
    tick({x:d>1.5?e.x-g.x:0,z:d>1.5?e.z-g.z:0,attack:true,magic:true})
   }
   assert.equal(e.hp,0)
  }
  if(i===Math.floor(g.route.length/2))travel(g.loot.find(l=>l.gift)?.x??g.x,home)
  const onLand=g.loot.find(l=>l.bell&&Math.abs(l.z-home)<5)
  if(onLand)travel(onLand.x,onLand.z)
  if(i===g.route.length)break
  const e=g.enemies.find(e=>e.home===home&&e.type===g.route[i])
  travel(e.x,e.z)
  assert.ok(body(g))
  tick({take:true})
  assert.equal(g.form,g.route[i])
  const crossing=g.loot.find(l=>l.bell&&l.z===home-8)
  if(crossing)travel(crossing.x,crossing.z)
  travel(0,home-12)
 }
 travel(0,g.end-3)
 assert.equal(g.mode,'camp')
 assert.equal(g.bells,3)
 assert.equal(g.medals,g.day+1)
 assert.equal(g.haul,g.coins-g.start[0])
 console.log(levels[g.day][0],g.hp,'health left,',g.coins,'coins')
 buy(g,'burst');buy(g,'power');buy(g,'heart')
 assert.ok(g.burst)
}
assert.equal(g.rescued,6)

// A charge locks its line, an Emberfox fires, and Moonburst cancels projectiles.
const arena=newGame()
enter(arena)
const foe=arena.enemies[0]
arena.enemies=[foe]
Object.assign(foe,{type:2,x:0,z:-1,cool:0})
step(arena,{},1/60)
assert.ok(foe.wind>0)
for(let i=0;i<65;i++)step(arena,{x:1},1/60)
assert.equal(arena.hp,6)
assert.ok(foe.z>3)
Object.assign(foe,{type:3,x:2,z:3,cool:0})
for(let i=0;i<40;i++)step(arena,{},1/60)
assert.equal(arena.shots.length,1)
arena.burst=true
step(arena,{magic:true},1/60)
assert.equal(arena.shots.length,0)
Object.assign(foe,{type:4,hp:25,max:48,x:3.5,z:3,wind:0})
step(arena,{attack:true},1/60)
assert.ok(foe.rage&&foe.ward&&foe.mark)
const hp=foe.hp
for(let i=0;i<120;i++)step(arena,{attack:true,magic:true},1/60)
assert.equal(foe.hp,hp,'stationary attacks cannot bypass the ward')
assert.equal(arena.hp,3,'the marked blast punishes standing still')
for(let i=0;i<180&&foe.ward;i++)step(arena,{x:foe.x-arena.x,z:foe.z-arena.z},1/60)
assert.equal(foe.ward,false)
arena.shots=[]
foe.cool=0
for(let i=0;i<54;i++)step(arena,{},1/60)
assert.equal(arena.shots.length,14)
