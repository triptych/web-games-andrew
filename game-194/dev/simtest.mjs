import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../kaiju-kitbash.html',import.meta.url),'utf8');
const rules=html.slice(html.indexOf('const slots='),html.indexOf('function dispose'));
const {BattleManager:Battle,starter,RigBuilder,dist}=vm.runInNewContext(rules+';({BattleManager,starter,RigBuilder,dist})');
const kit=starter();
for(let i=0;i<5;i++)for(let id=0;id<4;id++){
 const loadout=starter();loadout[i].id=id;
 assert.ok(RigBuilder.stats(loadout).mov>=1);
}
const b=new Battle(kit,1,()=>.99);
assert.ok(!b.move(4));assert.ok(b.move(15));assert.ok(!b.move(14));
assert.equal(b.mode,'Special');
const jet=b.weapon(true);
assert.equal(b.damage(b.units[1],jet.power,true),36);
assert.equal(b.act(b.units[1])[0].amount,36);
assert.equal(b.units.length,1);
const boss=new Battle(kit,3,()=>.99),e=boss.units[1];
assert.equal(e.scale,1.6);boss.hero.pos=10;boss.enemy(e);
assert.equal(e.warn,10);assert.ok(boss.move(22));assert.equal(boss.enemy(e),undefined);
assert.equal(boss.hero.hp,boss.hero.max);
const rifle=starter();rifle[2].id=1;
const skirmish=new Battle(rifle,1,()=>.99);
assert.equal(skirmish.weapon(false).range,'2–4');
assert.equal(skirmish.targets(false,10).length,0);
assert.equal(skirmish.targets(false,16).length,1);
assert.match(skirmish.forecast(skirmish.units[1],16),/Beam/);
assert.match(skirmish.forecast(skirmish.units[1],31),/Advance/);
skirmish.mode='Overclock';skirmish.act();
assert.equal(skirmish.weapon(false).power,skirmish.hero.atk*2);
const aoe=starter();aoe[4].id=2;
const fight=new Battle(aoe,4,()=>.99);fight.hero.pos=15;fight.units[1].pos=9;fight.units[2].pos=10;
fight.mode='Overclock';fight.act();fight.mode='Special';
assert.equal(fight.act(fight.units[1]).length,2);assert.equal(fight.cool,2);
for(const [pos,path] of fight.paths(fight.hero)){
 let prev=fight.hero.pos;
 for(const tile of path){assert.equal(dist(prev,tile),1);prev=tile}
 assert.equal(prev,pos);
}
console.log('PASS: loadouts, BFS, actions, missile splash, boss telegraph and dodge');
