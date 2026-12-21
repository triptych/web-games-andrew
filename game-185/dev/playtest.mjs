// Usage: node game-185/dev/playtest.mjs http://localhost:8195 [shots-folder]
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {items,monsters,realms,heroes,buildings,act,advance,fresh,upgrade,intent,draw,start,maxHP,stats,
  build,canBuild,morning,newDay,talk,hearts,townTitle,price} from '../rules.js';
import {talks,quiet} from '../story.js';
import {existsSync} from 'node:fs';

for(const path of [...items.map(t=>'../game-154/art/items/'+t.id+'.webp'),
  ...monsters.map(id=>'../game-126/art/mon/'+id+'.webp'), ...realms.map(r=>r.bg),
  ...heroes.map(h=>'../game-126/art/por/'+h+'.webp'), ...buildings.map(b=>'../game-126/art/bg/'+b.art+'.webp')]) {
  assert.ok(existsSync(new URL('../'+path,import.meta.url)),path);
}
for(const h of heroes) {
  assert.equal(talks[h].length,3,h);
  assert.ok(quiet[h].length,h);
  for(const scene of talks[h]) {
    assert.deepEqual(scene.choices.map(c=>c[1]).sort(),[1,2,3],h);
    assert.ok(scene.lines.every(([who])=>who===h||who==='you'),h);
  }
}

// A v1.0.0 save gains the new fields without losing progress.
const old=upgrade({hero:2,pet:-1,wins:9,hp:50,gold:99,potions:1,owned:[4],cleared:8,sound:true,stage:8,phase:'fight'});
assert.equal(old.town.inn,0);
assert.equal(old.affinity.length,9);
assert.equal(old.gold,99);
assert.equal(newDay(old),false);

const s=fresh();
let retries=0, evenings=0;
while(s.phase!=='complete') {
  if(s.phase==='loot') {
    assert.equal(s.cleared,s.stage+1);
    advance(s,s.offers[0]);
    while(s.nights) { talk(s,evenings%9,3); evenings++; }
  } else if(s.phase==='lost') {
    assert.ok(++retries<70);
    s.hp=maxHP(s);
    start(s,s.stage);
  } else {
    const [move]=intent(s);
    assert.ok(act(s,move==='Crush'?'guard':s.focus===3?'burst':'strike'));
  }
}
assert.equal(s.cleared,70);
assert.equal(evenings,10);
assert.equal(new Set(s.owned).size,70);
assert.equal(s.unseen.length,70);
console.log('Campaign cleared, retries:',retries);

// Town: gated by gold and realms, adds its bonuses, pays out in the morning.
const t=fresh();
assert.equal(canBuild(t,'inn'),false);
t.gold=5000;
const recovery=stats(t).recovery;
assert.ok(build(t,'inn'));
assert.equal(stats(t).recovery,recovery+4);
assert.equal(build(t,'inn'),false,'level 2 needs two realms');
t.cleared=14;
assert.ok(build(t,'inn'));
for(const b of buildings) while(canBuild(t,b.id)) build(t,b.id);
assert.equal(t.town.market,2);
assert.equal(price(t,30),24);
assert.equal(townTitle(t),'Town');
t.potions=3;
const before={gold:t.gold,wins:t.wins,owned:t.owned.length,day:t.day};
const got=morning(t,()=>0);
assert.equal(t.gold,before.gold+12+20);
assert.equal(t.potions,5);
assert.equal(t.wins,before.wins+2);
assert.equal(t.owned.length,before.owned+4);
assert.ok(['weapon','wear','tool'].includes(items[got.find(g=>g.from==='smithy').item].kind));
assert.equal(t.affinity[0],2);
assert.equal(t.day,before.day+1);
assert.equal(newDay(t,t.dawn+60e3),false);
assert.equal(newDay(t,t.dawn+86400e3),true);
assert.equal(hearts(t,0),0);
assert.equal(talk(t,0,3),true);
assert.equal(hearts(t,0),1);
console.log('Town, mornings and bonds checked.');

const shots=process.argv[3];
const browser=await chromium.launch();
try {
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400) errors.push(r.url());});
  await page.goto(new URL('/game-185/',process.argv[2]).href);
  const shot=async name=>{ if(shots) await page.screenshot({path:shots+'/'+name+'.png',animations:'disabled'}); };
  const click=key=>page.locator('[data-key="'+key+'"]').click({timeout:4000});
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('relicbound-v1')));
  const reveal=async()=>{
    await page.locator('#burst').waitFor({state:'visible',timeout:2000});
    await shot('burst');
    await page.locator('#burst').click();
    await page.locator('#burst').waitFor({state:'hidden',timeout:2000});
  };
  await shot('title');
  await click('guide');
  await click('close');
  await click('watch');
  await page.waitForFunction(()=>document.querySelector('video').currentTime>0);
  await page.keyboard.press('Escape');
  assert.equal(await state(),null);
  await click('start');
  await click('skip');
  await click('strike');
  await click('guard');
  await click('burst');
  await page.reload();
  await click('start');
  await click('bond');
  await page.locator('.choices button').first().click();
  await reveal();
  assert.equal((await state()).pet,0);
  for(const [width,height] of [[390,844],[360,640],[1280,720]]) {
    await page.setViewportSize({width,height});
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth && document.body.scrollHeight<=innerHeight));
    for(const key of ['party','map','town','collection','help']) {
      await click(key);
      await shot(key+'-'+width);
      await click('close');
    }
  }
  for(let fight=1;fight<7;fight++) {
    for(let turn=0;turn<12;turn++) {
      const current=await state();
      if(current.phase!=='fight') break;
      await click(intent(upgrade(current))[0]==='Crush'?'guard':current.focus===3?'burst':'strike');
    }
    await page.locator('.choices button').first().click({timeout:3000});
    await reveal();
  }
  // Realm cleared: an evening at the inn.
  await page.locator('#night .friend').first().waitFor({timeout:3000});
  await shot('evening');
  assert.equal(await page.locator('#night .friend').count(),2);
  await click('talk:1');
  while(!await page.locator('#night .reply').count()) await click('next');
  await shot('talk');
  await page.keyboard.press('1');
  while(!await page.locator('[data-key=sleep]').count()) await click('next');
  await shot('talk-end');
  await click('sleep');
  await page.locator('[data-key=day]').waitFor({timeout:3000});
  await shot('morning');
  await click('day');
  let current=await state();
  assert.equal(current.nights,0);
  assert.equal(current.talks[1],1);
  assert.equal(current.day,2);
  assert.ok(current.affinity[1]>=1);

  await click('party');
  await click('hero:1');
  await click('collection');
  await shot('book');
  await click('chest');
  await reveal();
  await click('shelf:missing');
  assert.equal(await page.locator('.book .slot:not(.missing)').count(),0);
  await click('buy');
  await click('close');
  await click('town');
  await click('build:inn');
  await click('close');
  // Next day: the inn pays rent.
  current=await state();
  await page.evaluate(()=>{
    const s=JSON.parse(localStorage.getItem('relicbound-v1'));
    s.dawn-=86400e3;
    localStorage.setItem('relicbound-v1',JSON.stringify(s));
  });
  await page.reload();
  await click('start');
  await page.locator('[data-key=day]').waitFor({timeout:3000});
  await click('day');
  const next=await state();
  assert.equal(next.gold,current.gold+6);
  assert.equal(next.day,3);
  assert.equal(next.stage,7);
  assert.equal(next.hero,1);
  assert.equal(next.town.inn,1);
  assert.equal(next.owned.length,8);
  assert.equal(next.potions,4);
  assert.deepEqual(errors,[]);
  console.log('Browser playtest passed.');
} finally {
  await browser.close();
}
