import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 for(const mobile of [false,true]){
  const p=await browser.newPage({viewport:mobile?{width:390,height:800}:{width:1200,height:630},isMobile:mobile,hasTouch:mobile})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  await p.goto((process.env.BASE||'http://127.0.0.1:8196')+'/game-196/')
  const click=async id=>p.locator('[data-act="'+id+'"]').click({timeout:5000})
  if(!mobile&&process.env.PREVIEW)await p.screenshot({path:'garden/img/games/game-196.jpg',quality:92})
  await click('new');await click('start')
  await p.waitForTimeout(950)
  if(process.env.PREVIEW)await p.screenshot({path:process.env.TEMP+'/night'+mobile+'.jpg'})
  assert.deepEqual(errors,[])
  assert.match(await p.locator('#stats').innerText(),/Wisp/)
  if(!mobile){
   await p.keyboard.down('Space')
   await p.locator('#quest').filter({hasText:/^Inhabit Pondling/}).waitFor({timeout:15000})
   await p.keyboard.up('Space')
   await p.keyboard.press('e')
   await p.locator('#stats').filter({hasText:'Pondling'}).waitFor({timeout:5000})
   await p.keyboard.down('w')
   await p.locator('#quest').filter({hasText:'cage guards'}).waitFor({timeout:15000})
   await p.keyboard.up('w')
  }else{
   // Real touch events, including a held joystick, rather than mouse clicks on a phone-sized page.
   const client=await p.context().newCDPSession(p)
   const touch=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints})
   const center=async selector=>{
    const b=await p.locator(selector).boundingBox()
    return {x:b.x+b.width/2,y:b.y+b.height/2}
   }
   await touch('touchStart',await center('[data-key="Space"]'))
   await p.locator('#quest').filter({hasText:/Inhabit Pondling/i}).waitFor({timeout:18000})
   await touch('touchEnd')
   await p.locator('[data-key="KeyE"]').tap()
   await p.locator('#stats').filter({hasText:'Pondling'}).waitFor({timeout:5000})
   const origin=await center('#stick')
   await touch('touchStart',origin)
   await touch('touchMove',{...origin,y:origin.y-42})
   await p.locator('#quest').filter({hasText:'cage guards'}).waitFor({timeout:18000})
   await touch('touchEnd')
  }
  if(mobile)await p.locator('#pause').tap()
  else await p.keyboard.press('Escape')
  await click('quit');await p.reload();await click('continue')
  await p.waitForSelector('#hud')
  await p.waitForTimeout(500)
  await p.evaluate(()=>{
   const key='borrowed-night-v1',g=JSON.parse(localStorage.getItem(key))
   localStorage.setItem(key,JSON.stringify({...g,mode:'camp',coins:12,flowers:1,rescued:1}))
  })
  await p.reload();await click('continue')
  await click('power');await click('burst')
  if(process.env.PREVIEW)await p.screenshot({path:process.env.TEMP+'/camp'+mobile+'.jpg'})
  await click('next')
  await p.locator('#stats').getByText(/Bellfall Cliffs/).waitFor({timeout:4000})
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('borrowed-night-v1')).coins),4)
  assert.deepEqual(errors,[])
  await p.close()
  console.log(mobile?'Phone passed':'Desktop passed')
 }
}finally{await browser.close()}
