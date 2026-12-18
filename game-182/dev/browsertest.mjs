import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('dev/shots',{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 for(const width of [1366,390]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:810},hasTouch:width===390})
  page.on('pageerror',e=>{throw e})
  page.on('console',m=>{if(m.type()==='error')throw Error(m.text())})
  await page.goto('http://127.0.0.1:8000/game-182/')
  await page.waitForFunction(()=>+document.querySelector('#cash').textContent>0)
  await page.screenshot({path:'dev/shots/dot'+width+'.png'})
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.addInitScript(()=>{const s=JSON.parse(localStorage.getItem('dotwave.v1'));s.time-=90000;localStorage.setItem('dotwave.v1',JSON.stringify(s))})
  await page.reload()
  const tap=async selector=>width===390?page.tap(selector):page.click(selector)
  await tap('[data-i="2"]')
  const r=await page.locator('#grid').boundingBox()
  await page.locator('#grid')[width===390?'tap':'click']({position:{x:r.width*4.5/11,y:r.height/2}})
  await tap('#run')
  await page.waitForFunction(()=>document.querySelector('#count').textContent==='2')
  await tap('#tabs button:nth-child(3)')
  await tap('[data-action="claim"]')
  assert.match(await page.locator('#list').innerText(),/Paint it red/)
  await tap('#tabs button:nth-child(2)')
  await tap('#tabs button:first-child')
  await page.reload()
  await page.waitForFunction(()=>document.querySelector('#count').textContent==='2')
  await tap('#help');await tap('#close')
  await page.close()
 }
}finally{await browser.close()}
