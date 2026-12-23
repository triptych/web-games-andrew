import {scene,browser,base} from './play.mjs';
import assert from 'node:assert/strict';

function pantrySwaps(tiles,valid){
    for(let i=0;i<36;i++){
        for(const j of [i%6<5?i+1:36,i+6]){
            if(j>=36 || tiles[i]===tiles[j]) continue;
            const swapped=tiles.slice();
            [swapped[i],swapped[j]]=[swapped[j],swapped[i]];
            if(pantryMatch(swapped)===valid) return [i,j];
        }
    }
}
function pantryMatch(tiles){
    return tiles.some((t,i)=>(i%6<4 && t===tiles[i+1] && t===tiles[i+2])
        || (i<24 && t===tiles[i+6] && t===tiles[i+12]));
}
async function puzzles(p,act,state,reduced){
    await p.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
    const board=p.locator('#puzzle-board'), cells=board.locator('button'), status=p.locator('#puzzle-status');
    const tile=i=>act(`#puzzle-board button:nth-child(${i+1})`);
    const items=()=>cells.locator(':scope > .item').evaluateAll(icons=>icons.map(icon=>icon.dataset.icon));
    const face=i=>cells.nth(i).locator('.card-front .item').getAttribute('data-icon');
    await act('#puzzles');
    const before=await state();
    await act('.puzzle-menu button:first-child');
    assert.equal(await cells.count(),36);
    assert(await board.evaluate(el=>el.scrollWidth===el.clientWidth
        && el.querySelector('.item').getBoundingClientRect().width>15));
    await p.keyboard.press('ArrowRight');await p.keyboard.press('Enter');
    assert.equal(await cells.nth(1).getAttribute('aria-pressed'),'true');
    await p.keyboard.press('Enter');
    const start=await items();
    assert(!pantryMatch(start));
    const rejected=pantrySwaps(start,false);
    assert(rejected);
    await tile(rejected[0]);
    const motion=await cells.nth(rejected[1]).evaluate(button=>{
        button.click();
        return button.closest('#puzzle-board').getAnimations({subtree:true})
            .flatMap(animation=>animation.effect.getKeyframes().flatMap(frame=>frame.translate?[frame.translate]:[]));
    });
    if(reduced) assert.deepEqual(motion,[]);
    else {
        assert.equal(motion.length,6);
        assert.notEqual(motion[1],'0px');
        assert.equal(motion[0],motion[2]);
    }
    await status.filter({hasText:'No match'}).waitFor();
    assert.match(await status.textContent(),/0 of 30.*No match/);
    assert.deepEqual(await items(),start);
    for(let turn=0;turn<10 && !(await status.textContent()).includes('Pantry tidy!');turn++){
        const next=pantrySwaps(await items(),true);
        assert(next,'The pantry must always have a legal swap');
        await tile(next[0]);await tile(next[1]);
        await board.locator('[aria-pressed=true]').waitFor({state:'detached'});
        assert(!pantryMatch(await items()),'Cascades must resolve completely');
    }
    assert.match(await status.textContent(),/30 of 30.*Pantry tidy! \+1 Carrot, \+1 Berry/);
    const pantryStock=before.stock.map((n,i)=>n+Number(i<2));
    assert.deepEqual((await state()).stock,pantryStock);
    await cells.nth(0).dispatchEvent('click');
    assert.deepEqual((await state()).stock,pantryStock);
    await act('#puzzle-restart');
    assert.match(await status.textContent(),/^0 of 30/);

    await act('#puzzle-back');await act('.puzzle-menu button:nth-child(2)');
    assert.equal(await cells.count(),16);
    const counts=()=>board.locator('.face-down').count();
    assert.equal(await counts(),16);
    const revealed=[];
    let testedLock=false;
    for(let i=0;i<16;i+=2){
        if(i===0){
            const flip=await cells.nth(i).evaluate(button=>{
                const card=button.querySelector('.card');
                const before=getComputedStyle(card).transform;
                button.click();
                const after=getComputedStyle(card).transform;
                return {before,after,flipping:card.getAnimations().some(animation=>animation.transitionProperty==='transform')};
            });
            assert.equal(flip.flipping,!reduced,JSON.stringify(flip));
        }else await tile(i);
        revealed[i]=await face(i);
        await tile(i+1);
        revealed[i+1]=await face(i+1);
        if(revealed[i]!==revealed[i+1]){
            if(!testedLock && i<14){
                const hidden=cells.nth(i+2);
                assert.equal(await hidden.getAttribute('aria-disabled'),'true');
                await hidden.dispatchEvent('click');
                assert.match(await hidden.getAttribute('class'),/face-down/);
                testedLock=true;
            }
            await p.waitForFunction(i=>document.querySelectorAll('#puzzle-board button')[i]?.classList.contains('face-down'),i);
        }
    }
    assert(testedLock);
    for(let i=0;i<16;i++){
        if(await cells.nth(i).getAttribute('aria-disabled')==='true') continue;
        const other=revealed.findIndex((art,j)=>j!==i && art===revealed[i]);
        assert.notEqual(other,-1);
        await tile(i);await tile(other);
    }
    assert.match(await status.textContent(),/^8 of 8 pairs.*All pairs found! \+3 Starlight/);
    assert.equal(await counts(),0);
    await act('#puzzle-restart');
    assert.equal(await counts(),16);
    const after=await state();
    const finalStock=pantryStock.map((n,i)=>n+(i===3?3:0));
    assert.deepEqual(after.stock,finalStock);
    assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('mossbell-cottage.v1')).stock),finalStock);
    for(const key of ['progress','counts','active','owned']) assert.deepEqual(after[key],before[key]);
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('dialog').evaluate(el=>el.open),false);
    assert.equal(await p.locator('#puzzles').evaluate(el=>el===document.activeElement),true);
    assert.deepEqual(await p.locator('#stock span').allTextContents(),finalStock.map(String));
}

// Moss Bells: one slip repeats the tune, seven notes earn five starlight, once.
async function bells(p,act,state){
    const status=p.locator('#puzzle-status'),before=await state();
    await act('#puzzles');await act('.puzzle-menu button:nth-child(3)');
    const listen=length=>p.waitForFunction(n=>{
        const [on,...tune]=document.querySelector('#bell-board').tune();
        return on && tune.length===n && tune;
    },length,{timeout:9000}).then(value=>value.jsonValue());
    const ring=i=>act(`#bell-board button:nth-child(${i+1})`);
    let tune=await listen(1);
    await ring((tune[0]+1)%4);
    assert.match(await status.textContent(),/Not quite/);
    assert.deepEqual(await listen(1),tune);
    for(let n=1;n<=7;n++){
        tune=await listen(n);
        for(const i of tune) await ring(i);
    }
    assert.match(await status.textContent(),/whole tune! \+5 Starlight/);
    await p.locator('#bell-board button').first().dispatchEvent('click');
    assert.deepEqual((await state()).stock,before.stock.map((n,i)=>n+(i===3?5:0)));
    await act('#close');
}
// Every control can be reached: nothing lies on top of it, and a fingertip fits on it.
async function reachable(p,where){
    // Six tabs and a switch can't all be 44 px wide on a 320 px screen.
    const {width,height}=p.viewportSize(),least=Math.min(width,height)<=320?39.5:43.5;
    const bad=await p.evaluate(least=>{
        const open=document.querySelector('dialog').open;
        const all=[...document.querySelectorAll(open?'dialog button':'header a,header button,aside button,footer button')];
        return {checked:all.length,bad:all.flatMap(b=>{
            b.scrollIntoView({block:'nearest'});
            const r=b.getBoundingClientRect(),name=b.id || b.getAttribute('aria-label') || b.textContent;
            const top=[[.5,.5],[.12,.5],[.88,.5]].every(([x,y])=>b.contains(document.elementFromPoint(r.x+r.width*x,r.y+r.height*y)));
            const problems=[];
            if(!top && !b.disabled) problems.push(name+' covered');
            if(r.width<least || r.height<43.5) problems.push(name+' '+Math.round(r.width)+'x'+Math.round(r.height));
            if(r.left<-1 || r.right>innerWidth+1 || r.top<-1 || r.bottom>innerHeight+1) problems.push(name+' off screen');
            return problems;
        })};
    },least);
    assert(bad.checked>0);
    assert.deepEqual(bad.bad,[],where);
    return bad.checked;
}
async function linnea(p,act,state,w){
    let controls=0;
    const set=values=>p.evaluate(v=>{Object.assign(window.__mc.g,v);window.__mc.ff(0);},values);
    for(let i=1;i<=5;i++){await act(`#tabs button:nth-child(${i})`);controls+=await reachable(p,w+' tab '+i);}
    await set({auto:false,active:null,guest:false,bond:0,visits:0,orders:0,order:null,invited:false,paused:false,owned:[],
        counts:Array(20).fill(0),progress:Array(20).fill(0),visitDay:1,day:1,clock:25,stock:[40,40,40,0]});
    await act('[data-id="16"]');
    assert.equal((await state()).active,null);
    assert.match(await p.locator('#toast').textContent(),/When she visits/);
    await p.evaluate(()=>window.__mc.ff(6));
    let g=await state();
    assert(g.guest && g.order && g.visits===1);
    await p.locator('#tabs .here').waitFor();
    await act('#journal');controls+=await reachable(p,w+' journal');
    await act('#linnea');controls+=await reachable(p,w+' Linnea');
    await act('#send');
    const sent=await state();
    assert.deepEqual([sent.order,sent.orders,sent.bond,sent.stock[3]],[null,1,3,g.order.pay]);
    assert.equal(await p.locator('#send').count(),0);
    await act('#close');
    for(const id of [16,17,18]){
        await act(`[data-id="${id}"]`);
        assert.equal((await state()).active,id);
        await p.waitForTimeout(150);
        await p.evaluate(()=>window.__mc.ff(31));
        assert.equal((await state()).counts[id],1);
    }
    assert.equal((await state()).bond,10);
    await set({clock:231});await p.evaluate(()=>window.__mc.ff(1));
    assert.equal((await state()).guest,false);
    await act('[data-id="19"]');await p.evaluate(()=>window.__mc.ff(22));
    g=await state();assert(g.invited && g.visitDay===2);
    await act('#tabs button:nth-child(4)');
    for(const id of [12,13,14,15]){
        await set({clock:id===15?250:100,stock:[40,40,40,0]});
        await act(`[data-id="${id}"]`);await p.waitForTimeout(150);await p.evaluate(()=>window.__mc.ff(40));
        assert.equal((await state()).counts[id],1);
    }
    return controls;
}

try {
    const results=await Promise.allSettled([[1280,760,false],[390,664,false],[844,390,false],[360,640,true],[667,375,false],[320,568,false],[568,320,false]].filter(([w])=>!process.env.ONLY || w===+process.env.ONLY).map(async([w,h,blocked])=>{
        const {page:p,errors}=await scene(w,h,blocked);
        p.setDefaultTimeout(5000);
        const act=sel=>p.locator(sel)[w<1000?'tap':'click']();
        const state=()=>p.evaluate(()=>window.__mc.g);
        const ff=s=>p.evaluate(n=>window.__mc.ff(n),s);
        const covered=await p.evaluate(()=>[...document.querySelectorAll('header button,aside button,footer button')].filter(b=>{
            const r=b.getBoundingClientRect();
            return !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }).map(b=>b.outerHTML));
        assert.deepEqual(covered,[]);
        await act('#auto');
        await act('[data-id="0"]');
        await act('#help');
        assert((await state()).progress[0]>=3);
        await ff(24);
        assert.equal((await state()).stock[0],7);
        await act('#tabs button:nth-child(2)');await act('[data-id="4"]');
        await p.waitForTimeout(1100);
        await p.screenshot({path:'game-178/dev/shots/kitchen'+w+'.jpg'});
        await ff(32);
        assert.equal((await state()).stock[0],5);
        await act('#tabs button:nth-child(3)');await act('[data-id="9"]');await ff(16);
        await act('[data-id="8"]');await ff(30);
        await act('#journal');await act('[data-buy="0"]');await act('#notes');
        assert.deepEqual((await state()).owned,[0]);
        await p.locator('article').evaluate(el=>el.scrollTop=1e6);
        await act('#close');
        await act('#pause');const before=await state();await ff(300);
        assert.deepEqual(await state(),before);
        await p.keyboard.press('Escape');
        await p.waitForFunction(()=>!window.__mc.g.paused);
        if(w===1280 || w===390) await puzzles(p,act,state,w===390);
        if(w===1280 || w===844) await bells(p,act,state);
        await act('#sound');assert.equal((await state()).sound,true);
        await act('#sound');assert.equal((await state()).sound,false);
        await act('#sound');
        const kept=structuredClone(await state());
        const controls=await linnea(p,act,state,w);
        await p.evaluate(g=>Object.assign(window.__mc.g,g),kept);
        await act('#auto');await ff(1);
        if(!blocked){
            await p.evaluate(()=>{
                const key='mossbell-cottage.v1';
                const g=JSON.parse(localStorage.getItem(key));g.stamp-=3600000;
                localStorage.setItem(key,JSON.stringify(g));
            });
            // Open another page in this context so pagehide cannot overwrite the aged save.
            const other=await p.context().newPage();await other.goto(p.url());
            await other.waitForFunction(()=>window.__mc?.g.day>7);
            assert.deepEqual(await other.evaluate(()=>window.__mc.g.owned),[0]);
            assert.equal(await other.locator('#sound').getAttribute('aria-pressed'),'true');
            // A save written by 1.1.0 opens with everything in it; one that can't be read is set aside, not lost.
            await other.goto('about:blank');await p.goto('about:blank');
            const reopen=async raw=>{
                const page=await p.context().newPage();
                await page.route('**/seed.html',r=>r.fulfill({contentType:'text/html',body:''}));
                await page.goto(new URL('/seed.html',base).href);
                await page.evaluate(raw=>localStorage.setItem('mossbell-cottage.v1',raw),raw);
                await page.goto(base+'/game-178/?debug=1');await page.waitForFunction(()=>window.__mc);
                return page;
            };
            const {guest,bond,visits,together,visitDay,invited,order,orders,sound,...old}=kept;
            old.counts=old.counts.slice(0,12);old.progress=old.progress.slice(0,12);old.stamp=Date.now();old.stock=[9,8,7,654];
            let page=await reopen(JSON.stringify(old));
            const moved=await page.evaluate(()=>window.__mc.g);
            assert.deepEqual([moved.stock[3]>=654,moved.owned,moved.counts.length],[true,[0],20]);
            await page.goto('about:blank');
            page=await reopen('{"v":1,"torn');
            assert.equal(await page.evaluate(()=>localStorage.getItem('mossbell-cottage.v1.unreadable')),'{"v":1,"torn');
            await page.close();
            await other.close();
        }
        assert.deepEqual(errors,[]);
        console.log('PASS',w,h,{blocked,controls});await p.context().close();
    }));
    const failed=results.filter(r=>r.status==='rejected');
    for(const r of failed) console.error(r.reason);
    if(failed.length) process.exitCode=1;
} finally {await browser.close();}
