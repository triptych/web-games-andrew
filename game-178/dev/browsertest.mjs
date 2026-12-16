import {scene,browser} from './play.mjs';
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

    await act('#puzzle-back');await act('.puzzle-menu button:last-child');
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

try {
    for(const [w,h,blocked] of [[1280,760,false],[390,664,false],[844,390,false],[360,740,true]]){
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
        await act('#auto');await ff(1);
        await act('#sound');await act('#sound');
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
            await other.close();
        }
        assert.deepEqual(errors,[]);
        console.log('PASS',w,h,{blocked});await p.context().close();
    }
} finally {await browser.close();}
