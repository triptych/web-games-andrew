import {scene,browser} from './play.mjs';
import assert from 'node:assert/strict';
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
