import assert from 'node:assert/strict'
import {spectrumBonus} from '../js/sim.js'
import {fresh,tick,act,away,cores,price,order} from '../js/sim.js'
const g=fresh()
function wait(n){for(let i=0;i<n*8;i++)tick(g)}
wait(21)
assert.equal(g.cash,20)
assert(act(g,'claim'))
assert(act(g,'build',2,4,3))
assert(!act(g,'build',1,4,3))
wait(20)
assert(act(g,'claim'))
for(const [type,x,y,d] of [[0,6,0,1],[3,6,1,1],[4,6,3,0]]){
 while(g.cash<price(g,type)&&g.ticks<3000)wait(1)
 assert(act(g,'build',type,x,y,d))
}
wait(35)
assert(g.stock[4]>=30)
assert(act(g,'boost'))
assert(act(g,'tech',0))
assert(act(g,'upgrade',0))
wait(20)
assert(g.rate>12)
assert(act(g,'rotate',3))
assert(act(g,'move',3,6,2,1))
assert(act(g,'sell',3))
for(let i=0;i<4;i++){
 wait(60)
 assert(act(g,'upgrade',0))
}
const clone=structuredClone(g)
assert.equal(away(g,14400),away(clone,999999))
assert(cores(g)>=1)
console.log('Reboot ready',cores(g),'cores; next order',order(g).title)
// An amplifier and router feeding one another must bank, not grow forever.
const loop=fresh()
loop.cash=1000
assert(act(loop,'build',6,4,3,0))
assert(act(loop,'build',1,5,3,2))
for(let i=0;i<88;i++)tick(loop)
assert.equal(loop.total,20)
assert(loop.rays.length<=1)
const fusion=fresh()
fusion.cash=1000
assert(act(fusion,'build',4,4,3))
assert(act(fusion,'build',8,5,3))
for(const [a,b,c] of [[1,2,4],[3,1,5],[2,3,6],[5,4,7]]){
 fusion.rays=[a,b].map(color=>({x:3,y:3,d:0,v:1,seen:[],splits:0,c:color}))
 tick(fusion);tick(fusion)
 assert.equal(fusion.stock[c],1)
}
assert.equal(spectrumBonus(fusion),2)
fusion.discovered=255
assert.equal(spectrumBonus(fusion),4)
for(let type=0;type<15;type++){
 const h=fresh();h.cash=1e8
 assert(act(h,'build',type,4,3))
 for(let i=0;i<500;i++)tick(h)
 assert(h.total>0&&Number.isFinite(h.total))
}
