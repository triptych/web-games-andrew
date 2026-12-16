import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newGame,choose,help,step,serialize,deserialize,buy,duration,changes} from '../js/sim/game.js';
import {tasks,STEP,OFFLINE,upgrades} from '../js/config.js';
import {gait,advanceWalk} from '../js/view/walk.js';

// Each limb must exchange roles after a step, not just the visible hand.
const contact=gait(0),next=gait(1),passing=gait(.5);
assert.deepEqual(contact.near,next.far);
assert.deepEqual(contact.far,next.near);
assert(contact.near.x>contact.far.x && contact.near.arm>0 && contact.far.arm<0);
assert.equal(passing.near.lift,0);
assert(passing.far.lift>0 && gait(1.5).near.lift>0);
for(const direction of [-1,1]){
    const origin={x:0,y:0,phase:0},target={x:direction*100,y:0};
    const moving=advanceWalk(origin,target,.2,117);
    assert.equal(moving.left,direction<0);
    const planted=moving.x+direction*gait(moving.phase).near.x/10;
    assert(Math.abs(planted-direction*contact.near.x/10)<1e-6);
    assert.deepEqual(advanceWalk(moving,target,0,117),moving);
    assert.equal(advanceWalk(moving,target,2,117).walking,false);
}

for(const file of ['sim/game','sim/bot','rng','config']){
    assert.doesNotMatch(readFileSync(new URL('../js/'+file+'.js',import.meta.url),'utf8'),/Math\.random|Date\.now|document\.|window\.|localStorage/);
}
function run(g,seconds){
    for(let i=0;i<seconds/STEP;i++) step(g,STEP);
    return g;
}
const g=newGame();
assert.throws(()=>deserialize('{"v":2}'));
g.auto=false;
choose(g,0);run(g,21);help(g);
assert.deepEqual(g.stock,[7,6,3,10]);
assert.equal(g.active,null);
choose(g,6);run(g,10);
choose(g,7);run(g,12);
assert.equal(g.progress[6],10);
choose(g,6);run(g,30);
assert.equal(g.stock[1],2);
assert.equal(choose(g,6),false);
g.paused=true;
const copy=structuredClone(g);run(g,500);help(g);assert.deepEqual(g,copy);
g.paused=false;g.stock=[100,100,100,1000];
for(let id=0;id<tasks.length;id++){
    assert(choose(g,id));run(g,duration(g,id));assert(g.counts[id]>0);
}
for(let i=0;i<upgrades.length;i++){assert(buy(g,i));assert(!buy(g,i));}
assert.equal(duration(g,0),18);
assert.deepEqual(changes(g,4),[-2,0,0,10]);
for(let seed=1;seed<=12;seed++){
    const first=run(newGame(seed),379.5);
    first.events=[];
    const saved=deserialize(serialize(first,12));
    const second=run(saved,OFFLINE-379.5);
    const nonstop=run(first,OFFLINE-379.5);
    assert.equal(serialize(second,99),serialize(nonstop,99));
    assert.equal(second.day,61);
    assert(second.completed>900);
    assert(second.stock.every(n=>n>=0));
    assert(second.energy>0 && second.food>0);
    assert(second.wishes>0);
}
console.log('PASS: pure sim, 12 activities, 6 upgrades, interruption, pause and 12 eight-hour routines');
