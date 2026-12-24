import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newGame,choose,help,step,serialize,deserialize,buy,duration,changes,canDo,sendOrder,friendship,leaves} from '../js/sim/game.js';
import {tasks,STEP,OFFLINE,upgrades,keepsakes} from '../js/config.js';
import {gait,foot,joints,advanceWalk,STEP as STRIDE} from '../js/view/walk.js';

// The two sides swap roles after one step.
const contact=gait(0),next=gait(1);
assert.deepEqual(contact.near,next.far);
assert.deepEqual(contact.far,next.near);
assert(contact.near.x>contact.far.x && contact.near.arm>contact.far.arm,'arms swing against the legs');
// Heel to toe: lands on a raised-toe heel, rolls flat, lifts the heel over the ball, and swings through the air.
assert(foot(0).pitch<-.3 && foot(0).lift===0);
for(const p of [.2,.4,.6]) assert(Math.abs(foot(p).pitch)<1e-9,'flat at '+p);
assert(foot(1).pitch>.4 && foot(1).toe===0 && foot(1.19).pitch>.8);
assert(foot(1.6).lift>50 && !foot(1.6).down);
let worst=0;
for(let i=0;i<400;i++){
    const p=i/200,a=foot(p),b=foot(p+.005);
    // While it stands, the contact point under the heel or ball stays put on the ground.
    if(a.down && b.down) assert(Math.abs(a.x-b.x-STRIDE*.005)<1e-9);
    for(const key of ['x','lift','pitch']) worst=Math.max(worst,Math.abs(a[key]-b[key])/(key==='pitch'?1:STRIDE));
    // Nothing sinks into the ground, and the leg always reaches the ankle.
    const j=joints(a,gait(p).rise);
    assert(j.ankle[1]<-60,'ankle above the ground at '+p);
    assert(Math.hypot(j.ankle[0],j.ankle[1]+565+gait(p).rise)<556,'leg reaches at '+p);
    assert(Number.isFinite(j.lean) && Math.abs(j.lean)<1.3,'shin at '+p+': '+j.lean);
}
assert(worst<.06,'no jump between frames: '+worst);
for(const direction of [-1,1]){
    const origin={x:0,y:0,phase:.25},target={x:direction*100,y:0};
    const moving=advanceWalk(origin,target,.1,117);
    assert.equal(moving.left,direction<0);
    const planted=moving.x+direction*foot(moving.phase).x/10;
    assert(Math.abs(planted-direction*foot(.25).x/10)<1e-6,'the standing foot does not slide');
    assert.deepEqual(advanceWalk(moving,target,0,117),moving);
    assert.equal(advanceWalk(moving,target,3,117).walking,false);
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
g.paused=false;g.stock=[100,100,100,5000];
for(let id=0;id<tasks.length;id++){
    const {when}=tasks[id];
    g.guest=when==='guest';g.clock=when==='night'?300:100;g.invited=false;g.visitDay=99;
    assert(choose(g,id),tasks[id].name);run(g,duration(g,id));assert(g.counts[id]>0);
}
for(let i=0;i<upgrades.length;i++){assert(buy(g,i));assert(!buy(g,i));}
assert.equal(duration(g,0),18);
assert.deepEqual(changes(g,4),[-2,0,0,10]);

// Linnea: she comes in the morning, brings an order, and never leaves in the middle of something shared.
const v=newGame(5);v.auto=false;v.active=null;
assert.equal(canDo(v,16),'When she visits');assert.equal(choose(v,16),false);assert.equal(canDo(v,15),'After dark');
run(v,29);assert(!v.guest);run(v,2);assert(v.guest && v.order);
assert(v.events.some(e=>e.type==='arrive'));
assert.equal(choose(v,19),false,'no letters while she is here');
assert.equal(sendOrder({...v,stock:[0,0,0,0]}),false);
v.stock=[50,50,50,0];const {pay,needs:want}=v.order;
assert(sendOrder(v) && !sendOrder(v));
assert.deepEqual(v.stock,[50-want[0],50-want[1],50-want[2],pay]);
assert.equal(v.bond,3);
run(v,leaves(v)-v.clock-5);assert(v.guest && choose(v,18));run(v,20);
assert(v.guest && v.clock>leaves(v),'she stays to finish the duet');
run(v,8);assert(!v.guest && v.bond===5 && friendship(v)===1);
assert.equal(v.visitDay,3);
assert(choose(v,19));run(v,22);assert.equal(v.visitDay,2);assert.equal(canDo(v,19),'Letter sent');
run(v,480-v.clock+31);assert(v.day===2 && v.guest && !v.invited);
// Switched away from her in the evening: she goes, and what was started is kept.
choose(v,16);run(v,5);v.clock=leaves(v)+1;choose(v,3);run(v,1);assert(!v.guest && v.progress[16]>=5);
// Every hour of a visit, auto only ever picks something Mira can really do.
for(let seed=1;seed<=6;seed++){
    const b=newGame(seed);let last=b.active;
    for(let i=0;i<480*6/STEP;i++){
        step(b,STEP);
        if(b.active!==last){last=b.active;assert(!canDo(b,last) || tasks[last].when==='night' && b.clock>=420,tasks[last].name+' '+canDo(b,last));}
        assert(!(tasks[b.active].when==='guest' && !b.guest));
    }
    assert(b.visits>=3 && b.counts[16] && b.counts[17] && b.counts[18],'visits are used');
}

// A save from 1.1.0, as that version wrote it: twelve activities and no Linnea.
const old=JSON.stringify({v:1,seed:77,clock:200,day:9,rain:true,stock:[40,12,9,321],food:60,energy:50,joy:80,wish:4,granted:false,
    wishes:3,auto:true,active:6,progress:Array(12).fill(1),counts:Array(12).fill(7),cursor:31,owned:[0,1,2],events:[],completed:84,
    paused:false,stamp:1});
const moved=deserialize(old);
assert.equal(moved.counts.length,tasks.length);assert.deepEqual(moved.counts.slice(0,12),Array(12).fill(7));
assert.deepEqual([moved.day,moved.stock[3],moved.owned.length,moved.active,moved.completed],[9,321,3,6,84]);
run(moved,OFFLINE);
assert(moved.visits>10 && moved.counts[12]>0 && moved.counts[19]>0 && moved.bond>0);
deserialize(serialize(moved,2));
assert.throws(()=>deserialize(old.replace('"day":9','"day":null')));
assert.throws(()=>deserialize(serialize({...moved,order:{id:99,needs:[1,1,1],pay:1}},2)));
assert.equal(deserialize(serialize({...moved,guest:false,order:null,active:17},2)).active,null);
for(let seed=1;seed<=12;seed++){
    const first=run(newGame(seed),379.5);
    first.events=[];
    const saved=deserialize(serialize(first,12));
    const second=run(saved,OFFLINE-379.5);
    const nonstop=run(first,OFFLINE-379.5);
    assert.equal(serialize(second,99),serialize(nonstop,99));
    assert.equal(second.day,61);
    assert(second.completed>850);
    assert(second.stock.every(n=>n>=0));
    assert(second.energy>0 && second.food>0);
    assert(second.wishes>0 && second.visits>20 && friendship(second)===keepsakes.length);
    assert(second.counts.every((n,id)=>n>0 || id===6 || id===7),second.counts.join());
}
console.log(`PASS: walk, ${tasks.length} activities, ${upgrades.length} upgrades, Linnea's visits, a 1.1.0 save, interruption, pause and 12 eight-hour routines`);
