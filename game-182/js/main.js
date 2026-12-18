import {W,H,modules,tech,colors,names,at,price,cost,research,cores,order,act,fresh,tick,away,palette,spectrumBonus} from './sim.js'
import {view} from './view.js'
import {sfx,deliver,setMusic,cycleSound,soundMode} from './audio.js'
const $=id=>document.getElementById(id), grid=$('grid'),list=$('list'),dialog=document.querySelector('dialog')
const draw=view(grid,$('fx')),key='dotwave.v1'
const fmt=n=>n<1000?String(Math.floor(n*10)/10):Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(n)
let g=fresh(),tab=0,timer,wasCharged=false,then=performance.now(),partial=0,lastSave=0
const ui={place:false,index:-1,build:null,d:0,cursor:{x:-1,y:-1}}
function toast(s){
 $('toast').hidden=false;$('toast').textContent=s
 clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,2800)
}
// A refusal: the message plus a soft error bloop.
function deny(s){sfx('deny');toast(s)}
function save(){
 try{localStorage.setItem(key,JSON.stringify({time:Date.now(),g}))}catch{}
}
try{
 const data=JSON.parse(localStorage.getItem(key))
 if(data?.g?.dots?.length){
  const dt=(Date.now()-data.time)/1000
  const gain=away(data.g,dt);g=data.g
  if(dt>10)toast('Night shift earned '+fmt(gain)+' PX')
 }
}catch{}
function mode(place){
 Object.assign(ui,{place,index:-1,build:null,d:0,moving:false})
 $('run').classList.toggle('active',!place);$('place').classList.toggle('active',place)
 update(true)
}
function btn(action,text){return '<button data-action="'+action+'">'+text+'</button>'}
function row(i,symbol,color,title,desc,n,selected=false){
 return '<button data-i="'+i+'" class="row '+(g.cash>=n?'buy ':'')+(selected?'selected':'')+'"><i style="color:'+color+'">'+symbol+'</i><div><strong>'+title+'</strong><small>'+desc+'</small></div><em>'+(n==null?'MAX':fmt(n)+' ▪')+'</em></button>'
}
function panel(){
 const o=order(g)
 if(tab===0)return '<h3>DOT shop &nbsp; / &nbsp; '+modules.length+' modules</h3>'+modules.map(([title,desc,,c,s],i)=>row(i,s,colors[c],title,desc,price(g,i),ui.build===i)).join('')
 if(tab===1)return '<h3>Factory upgrades</h3>'+tech.map(([title,desc,,max],i)=>row(i,'✧',colors[i+2],title+' · '+g.tech[i],desc,g.tech[i]<max?research(g,i):null)).join('')+
 '<h2>Reboot · '+g.cores+' cores</h2>Current multiplier: ×'+(1+g.cores)+'<p>Earned '+fmt(g.total)+' PX this run. Reboot at 1M for permanent cores. Each adds 100% to base income.</p>'+btn('reset','REBOOT +'+cores(g))
 return '<h3>Order '+(g.order+1)+' · +'+g.order*10+'% income</h3><h2>'+o.title+'</h2>Ship '+o.count+' '+names[o.color]+' pixels for '+fmt(o.reward)+' PX and +10% income.<p><progress max="'+o.count+'" value="'+g.stock[o.color]+'"></progress>'+fmt(g.stock[o.color])+' / '+o.count+'</p>'+btn('claim','SHIP ORDER')+
 '<p>Shipping uses stored colors, not your spending balance.</p><h3>Color vault · '+palette(g)+'/8 · ×'+spectrumBonus(g)+'</h3><small>Discover 5 colors for double income, all 8 for quadruple.</small>'+names.map((n,i)=>'<div style="color:'+colors[i]+'">'+(g.discovered&(1<<i)?'▪ ':'▫ ')+n+' &nbsp; '+fmt(g.stock[i])+'</div>').join('')+
 '<p>Red + Blue → Purple<br>Red + Green → Gold<br>Blue + Green → Cyan<br>Two different mixed colors → Spectrum</p>'
}
function update(force=false){
 $('cash').textContent=fmt(g.cash);$('rate').textContent=fmt(g.rate);$('count').textContent=g.dots.length
 $('boost').style.setProperty('--charge',g.charge+'%')
 $('boost').classList.toggle('ready',g.charge===100)
 $('boost').querySelector('span').textContent=g.boost?Math.ceil(g.boost/8)+'s':g.charge+'%'
 const ready=g.stock[order(g).color]>=order(g).count
 ;[...$('tabs').children].forEach((b,i)=>{b.classList.toggle('active',tab===i);if(i===2)b.textContent=ready?'ORDERS •':'ORDERS'})
 if(force||tab===2){
  const s=panel()
  if(list.innerHTML!==s){
   const pos=list.scrollTop,focus=document.activeElement?.dataset
   list.innerHTML=s;list.scrollTop=pos
   if(focus?.i!=null)list.querySelectorAll('.row')[focus.i]?.focus({preventScroll:true})
  }
 }else{
  list.querySelectorAll('.row').forEach((b,i)=>b.classList.toggle('buy',g.cash>=(tab?research(g,i):price(g,i))))
  if(tab===1){
   list.querySelector('p').textContent='Earned '+fmt(g.total)+' PX this run. Reboot at 1M for permanent cores. Each adds 100% to base income.'
   list.querySelector('[data-action=reset]').textContent='REBOOT +'+cores(g)
  }
 }
 const a=g.dots[ui.index],pending=ui.build!=null||ui.moving
 let tools='',hint=ui.place?'Select a DOT to edit, or choose a shop module.':'Pixels bank automatically at the edge. Tap your DOT to upgrade.'
 if(pending){
  tools=modules[ui.build??a.type][0]+' '+['→','↓','←','↑'][ui.d]+btn('turn','↻ ROTATE')+btn('cancel','CANCEL')
  hint='Tap an empty cell to '+(ui.moving?'move':'build')+'. Streams follow the arrows.'
 }else if(a){
  tools=modules[a.type][0]+' · Lv '+a.level+(a.level<12?btn('upgrade','↑ '+fmt(cost(a))+' PX'):' MAX')
  if(ui.place)tools+=btn('rotate','↻ ROTATE')+btn('move','MOVE')+(a.type===9?btn('color',names[a.color]):'')+(!a.starter?btn('sell','SELL '+fmt(Math.floor(a.paid*.8))):'')
  else tools+=btn('edit','EDIT')
  tools+=btn('cancel','×')
  hint=modules[a.type][1]+([0,9].includes(a.type)?' · Upgrade doubles output.':' · +25% base value per level.')
 }
 if($('tools').innerHTML!==tools)$('tools').innerHTML=tools
 $('hint').textContent=hint
}
function modal(html){dialog.querySelector('article').innerHTML=html;dialog.showModal()}
$('help').onclick=()=>{sfx('click');modal(`<h2>Signal guide</h2>
<p><b class="cyan">RUN</b> · Watch white pixels fly. The edges collect them for you. Tap a DOT to level it up. PX/sec averages four seconds.</p>
<p><b class="pink">PLACE</b> · Production pauses. Pick a shop DOT and tap an empty square. Select a placed DOT to move or turn it. Aim its arrow at the next DOT. Press R to rotate, Space to switch modes.</p>
<p>Try a red dye to the right of your starter. Add a mixer beyond it. Aim a second emitter and blue dye down into that mixer for purple. A mixer holds one input; unmatched pairs bank the older pixel.</p>
<p>Splitters copy sideways. Packets bank on revisiting a processor and can split four times. Sources and resonators let signals pass.</p>
<p>Every 50 deliveries charge a 3× overdrive. Ship colors in Orders, research in Lab and reboot for permanent bonuses. Auto-saves locally; starts with four hours of offline production.</p>
<p>♫ cycles sound: music and effects, effects only, or off.</p>`)}
$('close').onclick=()=>dialog.close()
const soundLabel={all:['♫','Sound: music and effects'],sfx:['♪','Sound: effects only'],off:['♪̸','Sound off']}
function showSound(){const [icon,label]=soundLabel[soundMode()];$('sound').textContent=icon;$('sound').title=label;$('sound').setAttribute('aria-label',label)}
$('sound').onclick=()=>{cycleSound();showSound();toast(soundLabel[soundMode()][1]);sfx('click')}
showSound()
function toggle(place){if(place!==ui.place)sfx('mode');mode(place)}
$('run').onclick=()=>toggle(false);$('place').onclick=()=>toggle(true)
$('boost').onclick=()=>{if(!act(g,'boost'))deny('Deliver 50 pixels to charge a 3× boost.');else{mode(false);sfx('overdrive')}}
;[...$('tabs').children].forEach((b,i)=>b.onclick=()=>{if(tab!==i)sfx('click');tab=i;update(true);list.scrollTop=0})
list.onclick=e=>{
 const b=e.target.closest('.row')
 if(!b)return
 const i=+b.dataset.i
 if(tab===1){
  if(!act(g,'tech',i))return deny(g.tech[i]>=tech[i][3]?'Fully researched':'Need '+fmt(research(g,i))+' PX')
  sfx('research')
 }else{
  if(g.cash<price(g,i))return deny('Need '+fmt(price(g,i)-g.cash)+' more PX · '+modules[i][1])
  mode(true);ui.build=i;sfx('select')
 }
 update(true);save()
}
document.addEventListener('click',e=>{
 const k=e.target.dataset.action,a=g.dots[ui.index]
 if(!k)return
 if(k==='reset'){
  if(!cores(g))return deny('Earn 1M PX this run to reboot.')
  sfx('click')
  return modal('<h2>Reboot?</h2>Erase the grid, upgrades, orders and balance for '+cores(g)+' additional permanent cores?<p>'+btn('confirm','REBOOT')+'</p>')
 }
 if(k==='confirm'){g=fresh(g.cores+cores(g));wasCharged=false;dialog.close();mode(false);sfx('reboot')}
 else if(k==='edit'){const i=ui.index;mode(true);ui.index=i;sfx('mode')}
 else if(k==='cancel'){mode(ui.place);sfx('click')}
 else if(k==='turn'){ui.d=(ui.d+1)%4;sfx('rotate')}
 else if(k==='move'){ui.moving=true;ui.d=a.d;sfx('select')}
 else if(!act(g,k,ui.index))return deny(k==='claim'?'Collect more of the requested color.':k==='sell'?'Keep one white emitter.':'Not enough pixels.')
 else{
  sfx({claim:'order',upgrade:'upgrade',sell:'sell',rotate:'rotate',color:'select'}[k]??'click')
  if(k==='sell')mode(true)
 }
 update(true);save()
})
function select({x,y}){
 const a=at(g,x,y)
 if(ui.build!=null||ui.moving){
  if(!act(g,ui.moving?'move':'build',ui.build??ui.index,x,y,ui.d))return deny('Choose an empty cell.')
  mode(true);ui.index=g.dots.indexOf(at(g,x,y));save();sfx('build')
 }else{ui.index=g.dots.indexOf(a);sfx('click')}
 update(true)
}
function pointer(e){
 const r=grid.getBoundingClientRect()
 return {x:Math.floor((e.clientX-r.left)*W/r.width),y:Math.floor((e.clientY-r.top)*H/r.height)}
}
grid.onpointermove=e=>ui.cursor=pointer(e)
grid.onpointerleave=()=>ui.cursor={x:-1,y:-1}
grid.onclick=e=>select(pointer(e))
document.onkeydown=e=>{
 if(dialog.open||e.target.tagName==='BUTTON'&&['Enter',' '].includes(e.key))return
 if(e.key===' ') {e.preventDefault();toggle(!ui.place)}
 if(e.key==='Escape')toggle(false)
 if(e.key.toLowerCase()==='r')$('tools').querySelector('[data-action=turn],[data-action=rotate]')?.click()
 if(e.key.startsWith('Arrow')){
  e.preventDefault()
  const p=ui.cursor
  if(p.x<0){p.x=3;p.y=3;return}
  p.x=(p.x+(e.key==='ArrowRight')-(e.key==='ArrowLeft')+W)%W
  p.y=(p.y+(e.key==='ArrowDown')-(e.key==='ArrowUp')+H)%H
 }
 if(e.key==='Enter'&&ui.cursor.x>=0)select(ui.cursor)
}
function frame(t){
 const delta=Math.max(0,(t-then)/1000);then=t
 if(!ui.place){
  if(delta>2)away(g,delta)
  else{
   partial+=delta*8
   while(partial>=1){tick(g);partial--}
  }
 }
 if(g.events.length&&g.ticks%4===0)deliver(g.events[0].c)
 const found=g.events.find(p=>p.discovery)
 if(found){toast(names[found.c]+' discovered · '+palette(g)+'/8 colors · ×'+spectrumBonus(g)+' income');sfx('discover')}
 const charged=g.charge===100&&!g.boost
 if(charged&&!wasCharged)sfx('charged')
 wasCharged=charged
 setMusic(g.boost?'overdrive':'main',ui.place)
 draw(g,ui,partial,t/1000,fmt)
 if(t-lastSave>2000){save();lastSave=t}
 requestAnimationFrame(frame)
}
mode(false);setInterval(()=>update(),250)
addEventListener('pagehide',save);document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
requestAnimationFrame(frame)
