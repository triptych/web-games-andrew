import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch();
try {
 for (const mobile of [false,true]) {
  const page=await browser.newPage({viewport:mobile?{width:375,height:740}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>{
   let seed=42;
   Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
  });
  await page.clock.install();
  await page.goto(new URL('../web92-dungeon.html',import.meta.url).href);
  const press=async a=>mobile?page.tap('[data-go='+a+']'):page.keyboard.press(a);
  await page.click('[data-go=enter]');
  await press('w');
  assert.match(await page.inputValue('#url'),/x01_y09/);
  await page.selectOption('#mark','!');
  await page.locator('#map span').nth(110).click();
  await page.click('[data-go=save]');
  const before=await page.evaluate(()=>s);
  await page.reload();
  await page.click('[data-go=load]');
  assert.deepEqual(await page.evaluate(()=>s),before);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(mobile){
   for(const key of ['d','w','s','w','s','w','s','w'])await press(key);
   assert.equal(await page.evaluate(()=>mode),'COMBAT');
   await page.getByText('SKILL',{exact:true}).tap();
   await page.locator('.skill').first().tap();
   await page.clock.fastForward(750);
   assert.match(await page.innerText('#effects'),/Firewall/);
   await page.tap('#help');
   assert.match(await page.innerText('#history'),/Firewall/);
   assert.deepEqual(errors,[]);
   await page.close();continue;
  }
  // Route through adjacent map clicks, respecting locked doors and stairs.
  for(const goal of ['>','K','>','@','B']){
   for(let steps=0;steps<100;steps++){
    const result=await page.evaluate(goal=>{
     const queue=[[s.x,s.y,[]]],seen=new Set();
     while(queue.length){
      const [x,y,path]=queue.shift(),v=tile(x,y);
      if(seen.has(id(x,y)))continue;
      seen.add(id(x,y));
      if(v===goal){
       const first=path[0]; if(!first)return true;
       document.querySelectorAll('#map span')[first].click();
       return path.length===1;
      }
      if(path.length&&('#<>B'.includes(v)||(v==='D'&&!s.cookies)))continue;
      for(const [dx,dy] of DungeonData.dirs)queue.push([x+dx,y+dy,[...path,(y+dy)*12+x+dx]]);
     }
     throw Error('No route to '+goal);
    },goal);
    for(let turns=0;await page.evaluate(()=>mode==='COMBAT');turns++){
     assert.ok(turns<100);
     await page.evaluate(()=>{
      if(battle.busy)return;
      const i=battle.turn,p=s.party[i];
      const skill=[1,s.party.some(a=>a.hp<24)?2:0,0][i];
      const buttons=document.querySelectorAll('#menu button');
      if(p.mp>=skills[i][skill][1]){
       buttons[1].click();document.querySelectorAll('#menu button')[skill].click();
      }else buttons[0].click();
     });
     await page.clock.fastForward(700);
    }
    assert.notEqual(await page.evaluate(()=>mode),'GAMEOVER');
    if(result)break;
   }
   if(goal==='@'){
    await page.click('[data-go=rest]');
    const checkpoint=await page.evaluate(()=>s);
    assert.ok(checkpoint.xp>0 && checkpoint.f===2 && Object.keys(checkpoint.visited).length>=4);
    await page.reload();
    await page.click('[data-go=load]');
    assert.deepEqual(await page.evaluate(()=>s),checkpoint);
   }
   console.log(goal,await page.evaluate(()=>[mode,s.f,s.steps,s.xp,s.cookies]));
  }
  assert.equal(await page.evaluate(()=>mode),'VICTORY');
  assert.deepEqual(errors,[]);
 }
} finally {await browser.close()}
