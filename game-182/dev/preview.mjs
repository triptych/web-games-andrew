import {chromium} from 'playwright'
import {fresh,act,tick} from '../js/sim.js'
const g=fresh()
g.cash=32000;g.tech[0]=5
Object.assign(g.dots[0],{x:1,y:1})
for(const [type,x,y,d] of [
 [2,3,1,0],[1,5,1,1],[0,1,5,0],[3,3,5,0],[1,5,5,3],[4,5,3,0],
 [5,7,3,0],[6,7,1,0],[6,7,5,0],[8,10,1,0],[8,10,5,0],
 [9,1,3,0],[7,3,3,1],[1,3,4,2]
])act(g,'build',type,x,y,d)
for(let i=0;i<160;i++)tick(g)
g.events=[]
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1200,height:630}})
 await page.addInitScript(g=>localStorage.setItem('dotwave.v1',JSON.stringify({time:Date.now(),g})),g)
 await page.goto('http://127.0.0.1:8000/game-182/')
 await page.waitForFunction(()=>document.querySelector('#count').textContent==='15')
 await page.evaluate(()=>document.fonts.ready)
 await page.screenshot({path:'garden/img/games/game-182.jpg',quality:92})
}finally{await browser.close()}
