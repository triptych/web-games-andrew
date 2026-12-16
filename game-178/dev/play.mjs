import {createRequire} from 'node:module';
const {chromium}=createRequire(new URL('../../dev/smoketest.mjs',import.meta.url))('playwright');
export const base=process.env.BASE || 'http://127.0.0.1:8178';
export const browser=await chromium.launch();
export async function scene(width,height,blocked=false){
    const ctx=await browser.newContext({viewport:{width,height},hasTouch:width<1000});
    const page=await ctx.newPage();
    const errors=[];
    page.on('pageerror',e=>{errors.push(e);console.error(e);});
    page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text());}});
    if(blocked) await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
    await page.goto(base+'/game-178/?debug=1');
    await page.waitForFunction(()=>window.__mc?.g.clock>0);
    await page.evaluate(()=>document.fonts.ready);
    return {page,errors};
}
if(process.argv[1]?.endsWith('play.mjs')){
    for(const [w,h] of [[1200,630],[390,844],[1440,900],[844,390]]){
        const {page}=await scene(w,h);
        await page.waitForTimeout(650);
        await page.screenshot({path:'game-178/dev/shots/'+w+'.jpg',quality:93});
        await page.close();
    }
    await browser.close();
}
