import {newGame,enter,step,buy,retry,body,levels,forms,gates,target,talents,clans,level,distance} from './sim.js'
import {createView} from './view.js'
import {setupCloudSave} from '../../lib/core/cloud-ui.js'

const $=s=>document.querySelector(s),menu=$('#menu'),hud=$('#hud'),title=menu.innerHTML
const key='borrowed-night-v1',held=new Set(),pressed=new Set(),sound={}
let g,draw,muted=false,stickX=0,stickZ=0,save,last=0,take=false
const cloud=setupCloudSave({game:'game-196',keys:key,version:'1.1.0',poll:true})
const touch=matchMedia('(pointer:coarse),(max-width:760px)')
const burstButton=$('[data-key="KeyQ"]'),takeButton=$('[data-key="KeyE"]')
try{
 save=JSON.parse(localStorage.getItem(key))
 if(!levels[save?.day]||!['camp','play','won'].includes(save.mode))save=null
 muted=localStorage.getItem(key+'-quiet')==='yes'
}catch{}
for(const name of ['woods','coin','hit','soul']){
 const a=sound[name]=new Audio('./media/'+name+'.mp3')
 a.loop=name==='woods';a.volume=a.loop?.38:.48
}
function play(k){
 if(muted||document.hidden)return
 const a=sound[k==='hurt'?'hit':k]
 if(!a.loop)a.currentTime=0
 a.play().catch(()=>{})
}
function checkpoint(){
 save=structuredClone(g);save.events=[]
 try{localStorage.setItem(key,JSON.stringify(save))}catch{}
}
function clear(){
 held.clear();pressed.clear();take=false;stickX=stickZ=0;$('#stick i').style.transform=''
}
const btn=(id,label,primary=false,off=false)=>'<button data-act="'+id+'" '+(off?'disabled':'')+' class="'+(primary?'primary':'')+'">'+label+'</button>'
const settings=()=>btn('mute',muted?'Sound off':'Sound on')+btn('cloud','Cloud Save')
const lines=[
 'You came back with webbed feet. Darling, please tell me those come off.',
 'I said bring me something shiny. You brought me a bat with opinions.',
 'You smell like toasted marshmallows. I am choosing to take that as a good sign.',
 'The abbey bells rang underwater! I thought it was you gargling again.',
 'When he vanishes, run out of the red circle and right up to him. His fancy shield hates company.',
 'Six clans home safe, and you stole the sun’s thunder. Shall we sleep until noon?'
]
function show(reply=''){
 clear()
 const m=g?.mode
 hud.hidden=m!=='play';menu.hidden=!hud.hidden
 if(m==='play'){play('woods');return}
 if(!m||m==='pause')sound.woods.pause()
 menu.className=''
 if(!m){
  menu.className='title';menu.innerHTML=title
  $('#actions').innerHTML=(save?btn('continue','Continue · Day '+(save.day+1),true):'')+btn('new','New adventure',!save)+settings()
  return
 }
 let html=''
 if(m==='story')html='<small>Day one · Whisperwood</small><h2>A very rude sunrise</h2><p>The Sun Lord has bottled all six fae clans. Only you, Pip the trickster, and your girlfriend Pippa escaped.</p><p>Travel north. Hold <b>Slash</b> to strike nearby beasts. Stand by a fallen Pondling and <b>Inhabit</b> it to swim.</p><p>Bring Pippa a pink bloom for Moonburst. Find all three turquoise bells for a shield and six bonus coins.</p><p>'+(touch.matches?'Drag the stick to move. Hold Slash, then tap Inhabit.':'WASD or arrows · Space to slash · E to inhabit')+'</p>'+btn('start','Into the woods',true)
 if(m==='pause')html='<small>'+levels[g.day][0]+'</small><h2>Paused</h2><p>Follow the arrows to the cage. Dodge red lines and circles. Beside a fallen beast, '+(touch.matches?'tap Inhabit. Tap Burst':'press E. Press Q')+' to cast Moonburst once learned.</p><p>Three bells earn a medal, six coins and a shield for one hit. Pink blooms buy magic at camp.</p>'+btn('resume','Resume',true)+settings()+btn('quit','Save & quit')
 if(m==='dead')html='<h2>Out of spirit</h2><p>Pippa reels you back by the scarf. Try the day again with your morning stash.</p>'+btn('retry','Retry day',true)+btn('home','Title')
 if(m==='camp'){
  menu.className='camp'
  html='<div class="recap">'+clans[g.day]+' clan freed · +'+(g.haul??g.coins-g.start[0])+' coins · '+(g.bells===3?'★ Bell medal':(g.bells||0)+'/3 bells')+'</div><img src="media/pippa.jpg" alt="Pippa"><small>Pippa · Night '+(g.day+1)+' · '+g.coins+' coins · '+g.flowers+' blooms</small><p>“'+(reply||lines[g.day])+'”</p>'
  if(g.day<5){
   for(const [k,name] of [['power','+1 slash'],['heart','+2 health']]){
    const cost=8+6*g[k]
    html+=btn(k,name+' · '+(g[k]===3?'Max':cost+' coins'),false,g[k]===3||cost>g.coins)
   }
   html+=g.burst?btn('magnet',g.magnet?'Coin magnet learned':'Coin magnet · 2 blooms',false,g.magnet||g.flowers<2):
    btn('burst','Moonburst · Gift 1 bloom',false,!g.flowers)
   if(g.burst)html+='<div class="spell">'+(touch.matches?'Tap Burst':'Press Q')+' · 6 area damage and clears fireballs</div>'
  }
  html+=btn('next',g.day===5?'Return the night':'Dawn · '+levels[g.day+1][0],true)
 }
 if(m==='won')html='<small>All six clans freed</small><h2>Night falls again</h2><p>The Sun Lord has been sentenced to light your bonfire. Pippa is already roasting apples.</p><p>'+g.total+' coins gathered · Level '+level(g)+'<br>★ '+(g.medals||0)+'/6 bell medals</p>'+btn('home','Back to title',true)
 menu.innerHTML='<section>'+html+'</section>'
}
menu.onclick=e=>{
 const action=e.target.dataset.act
 if(!action)return
 switch(action){
 case 'new':g=newGame();break
 case 'continue':g=structuredClone(save);play('woods');break
 case 'mute':
  muted=!muted
  try{localStorage.setItem(key+'-quiet',muted?'yes':'no')}catch{}
  if(muted)Object.values(sound).forEach(a=>a.pause())
  else play('soul')
  break
 case 'cloud':cloud.open();return
 case 'quit':g.mode='play';checkpoint();cloud.autosave({force:true});g=null;break
 case 'home':g=null;break
 case 'resume':g.mode='play';break
 case 'start':enter(g);checkpoint();break
 case 'retry':retry(g);break
 case 'next':
  if(g.day===5)g.mode='won'
  else {g.day++;enter(g)}
  checkpoint();break
 default:
  buy(g,action);play('soul');checkpoint()
  show({power:'Sharper claws! That’ll be another level, love. Mind the scarf.',
   heart:'Two more heartbeats. I counted them myself.',
   burst:'A bloom for me? Here, have a little piece of the moon.',
   magnet:'These smell wonderful. Now the coins will follow you home.'}[action])
  return
 }
 show()
}
function pause(){
 if(g?.mode==='play'){g.mode='pause';show()}
}
$('#pause').onclick=pause
onkeydown=e=>{
 if(e.code==='Escape'&&!e.repeat&&!$('dialog[open]')){
  if(g?.mode==='pause'){g.mode='play';show()}else pause()
 }
 if(g?.mode!=='play')return
 if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
 if(e.code==='KeyE'&&!e.repeat)take=true
 if(!e.repeat)pressed.add(e.code)
 held.add(e.code)
}
onkeyup=e=>held.delete(e.code)
onblur=pause
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){pause();Object.values(sound).forEach(a=>a.pause())}
 else if(g?.mode==='camp')play('woods')
})
for(const el of document.querySelectorAll('[data-key],#stick')){
 const k=el.dataset.key
 function move(e){
  const b=el.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,z=e.clientY-b.top-b.height/2
  const d=Math.max(32,Math.hypot(x,z));stickX=x/d;stickZ=z/d
  el.firstElementChild.style.transform='translate('+stickX*30+'px,'+stickZ*30+'px)'
 }
 el.onpointerdown=e=>{
  el.setPointerCapture(e.pointerId)
  if(!k)move(e)
  else {held.add(k);pressed.add(k);if(k==='KeyE')take=true}
 }
 el.onpointermove=e=>{if(!k&&el.hasPointerCapture(e.pointerId))move(e)}
 el.onlostpointercapture=()=>{if(k)held.delete(k);else{stickX=stickZ=0;el.firstElementChild.style.transform=''}}
}
const down=(...codes)=>Number(codes.some(c=>held.has(c)))
function direction(o){
 const angle=Math.atan2(o.x-g.x,g.z-o.z)
 return '↑↗→↘↓↙←↖'[(Math.round(angle*4/Math.PI)+8)%8]
}
function updateHud(){
 const b=body(g),gate=target(g),mobile=touch.matches
 const stats='<small>'+levels[g.day][0]+' · '+(g.day+1)+'/6</small><br><b>♥ '+g.hp+'/'+(6+2*g.heart)+'</b>　'+forms[g.form]+' Lv.'+level(g)+'　● '+g.coins+'　✿ '+g.flowers+(g.shield?'　◆ Guard':'')
 const island=Math.max(0,Math.floor((5-g.z)/16))
 const local=g.enemies.filter(e=>e.home===-16*island).sort((a,b)=>distance(a,g)-distance(b,g))
 const boss=local.find(e=>e.type===4&&e.hp)
 const guard=local.find(e=>e.hp)
 const needed=local.find(e=>e.type===gate)
 let quest
 if(gate===g.form)quest='↑ Cross the '+gates[gate]
 else if(gate&&b?.type===gate)quest='Inhabit '+forms[b.type]+(mobile?' · Tap Inhabit':' · E')
 else if(gate&&needed){
  quest=direction(needed)+(needed.hp?' Defeat ':' Approach fallen ')+forms[gate]+' for the '+gates[gate]
 }else if(boss)quest=direction(boss)+(boss.ward?' Move close to break the ward':' Defeat the Sun Lord')
 else if(guard)quest=direction(guard)+' Defeat the cage guards'
 else quest=direction({x:0,z:g.end-3})+' Touch the golden cage'
 const bloom=g.loot.find(l=>l.gift)
 const bell=g.loot.filter(l=>l.bell).sort((a,b)=>distance(a,g)-distance(b,g))[0]
 const trail=(g.bells===3?'★ Medal':(bell?direction(bell)+' ':'')+'Bells '+g.bells+'/3')+
   (bloom?'　'+direction(bloom)+' Bloom':'')+'　'+talents[g.form]
 if($('#stats').innerHTML!==stats)$('#stats').innerHTML=stats
 if($('#quest').textContent!==quest)$('#quest').textContent=quest
 if($('#trail').textContent!==trail)$('#trail').textContent=trail
 $('#boss').hidden=!boss
 if(boss){
  const warning=boss.mark?' · Flee the blast!':boss.ward?' · Shielded':boss.wind>0?(boss.rays?' · Dodge rays!':' · Back away!'):''
  $('#boss').textContent=(boss.rage?'Eclipse':'Sun Lord')+' · '+boss.hp+'/'+boss.max+warning
  $('#boss').style.setProperty('--hp',100*boss.hp/boss.max+'%')
 }
 hud.classList.toggle('wounded',g.damage>0)
 takeButton.classList.toggle('ready',!!b)
 burstButton.hidden=!g.burst
 burstButton.textContent=g.pulse?Math.ceil(g.pulse)+'s':'Burst'
 const keys='WASD / arrows · Move　 Space · Slash　 E · Inhabit'+(g.burst?'　 Q · Moonburst '+(Math.ceil(g.pulse)||'Ready'):'')
 if($('#keys').textContent!==keys)$('#keys').textContent=keys
}
function frame(now){
 let dt=Math.min(.09,(now-last)/1000);last=now
 if(g?.mode==='play'){
  const input={x:stickX+down('ArrowRight','KeyD')-down('ArrowLeft','KeyA'),z:stickZ+down('ArrowDown','KeyS')-down('ArrowUp','KeyW'),attack:held.has('Space')||pressed.has('Space'),magic:held.has('KeyQ')||pressed.has('KeyQ'),take}
  take=false;pressed.clear()
  while(dt>0){step(g,input,Math.min(dt,1/60));dt-=1/60;input.take=false}
  for(const k of new Set(g.events))play(k)
  g.events.length=0
  if(g.mode==='camp')checkpoint()
  if(g.mode!=='play')show()
  else updateHud()
 }
 if(['play','camp','won'].includes(g?.mode)){
  draw??=createView($('canvas'));draw(g,now/1000)
 }
 requestAnimationFrame(frame)
}
show();requestAnimationFrame(frame)
