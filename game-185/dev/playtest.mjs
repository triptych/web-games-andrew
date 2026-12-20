// Usage: node game-185/dev/playtest.mjs http://localhost:8195
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {items,monsters,realms,act,advance,fresh,intent,draw,start,maxHP} from '../rules.js';
import {existsSync} from 'node:fs';

for(const path of [...items.map(t=>'../game-154/art/items/'+t.id+'.webp'),
  ...monsters.map(id=>'../game-126/art/mon/'+id+'.webp'), ...realms.map(r=>r.bg)]) {
  assert.ok(existsSync(new URL('../'+path,import.meta.url)),path);
}
const s=fresh();
let retries=0;
while(s.phase!=='complete') {
  if(s.phase==='loot') {
    assert.equal(s.cleared,s.stage+1);
    advance(s,s.offers[0]);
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
assert.equal(new Set(s.owned).size,70);
s.owned.push(...draw(s,items.length));
assert.equal(new Set(s.owned).size,334);
assert.deepEqual(draw(s,3),[]);
console.log('Campaign cleared, retries:',retries);

const browser=await chromium.launch();
try {
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400) errors.push(r.url());});
  await page.goto(new URL('/game-185/',process.argv[2]).href);
  const click=key=>page.locator('[data-key="'+key+'"]').click({timeout:3000});
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('relicbound-v1')));
  await click('strike');
  await click('guard');
  await click('burst');
  await page.reload();
  await click('bond');
  await page.locator('.choices button').first().click();
  assert.equal((await state()).pet,0);
  for(const [width,height] of [[390,844],[360,640],[1280,720]]) {
    await page.setViewportSize({width,height});
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth && document.body.scrollHeight<=innerHeight));
    for(const key of ['party','map','collection','help']) {
      await click(key);
      await click('close');
    }
  }
  for(let fight=1;fight<7;fight++) {
    for(let turn=0;turn<12;turn++) {
      const current=await state();
      if(current.phase!=='fight') break;
      await click(intent(current)[0]==='Crush'?'guard':current.focus===3?'burst':'strike');
    }
    await page.locator('.choices button').first().click({timeout:3000});
  }
  await click('party');
  await click('hero:1');
  await click('collection');
  await click('chest');
  await click('buy');
  await click('close');
  await page.reload();
  const current=await state();
  assert.equal(current.stage,7);
  assert.equal(current.hero,1);
  assert.equal(current.owned.length,8);
  assert.equal(current.potions,4);
  assert.deepEqual(errors,[]);
  console.log('Browser playtest passed.');
} finally {
  await browser.close();
}
