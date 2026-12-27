export const levels = [
 ['Whisperwood',1], ['Bellfall Cliffs',2], ['Cinder Orchard',3],
 ['The Drowned Abbey',2,1], ['Briar Furnace',1,3,2], ['Crown of Noon',3,2,1,3]
]
export const forms = ['Wisp','Pondling','Duskbat','Emberfox','Sun Lord']
export const gates = ['', 'river', 'rift', 'lava']
export const talents = ['Night slash','Long reach','Rapid slash','Burning claws']
export const slashRange = g=>g.form===1?4:3
export const level = g=>1+g.power+g.heart+Number(g.burst)+Number(!!g.magnet)
export const clans = ['Fern','Cloud','Cinder','Bell','Briar','Star']
export const distance = (a,b)=> Math.hypot(a.x-b.x,a.z-b.z)
export const newGame = ()=>({day:0,coins:0,flowers:0,power:0,heart:0,burst:false,rescued:0,total:0,mode:'story'})
export function enter(g){
 const route=levels[g.day].slice(1)
 Object.assign(g,{mode:'play',route,form:0,x:0,z:3,hp:6+2*g.heart,inv:0,cd:0,pulse:0,
  swing:0,wave:0,face:0,time:0,enemies:[],loot:[],events:[],shots:[],notes:[],
  bells:0,shield:false,damage:0,end:-16*route.length,
  start:[g.coins,g.flowers,g.total]})
 let seed=791+g.day
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 for(let i=0;i<=route.length;i++){
  const z=-16*i, side=rand()<.5?-1:1
  const spawn=(type,x,dz)=>{
   const hp=type===4?48:3+g.day
   g.enemies.push({type,x,z:z+dz,home:z,hp,max:hp,cool:1,wind:0,hit:0})
  }
  if(i<route.length) spawn(route[i],side*2,z===0?-2:0)
  else if(g.day===5) spawn(4,0,-1)
  if(g.day>0||i>0) spawn(route[i]?route[i]%3+1:1+(g.day+i+1)%3,-side*4,-2)
  // Different trails: S bends, spirals, switchbacks and split side paths.
  const path=(i+g.day)%4
  for(let j=0;j<7;j++){
   const a=j*Math.PI/3
   const [x,dz]=[[Math.sin(j*.65)*4,4-j*1.45],[4.7*Math.sin(a),3.6*Math.cos(a)-.12*j],
    [j%4===0?-4:j%2?0:4,4-j*1.4],[j%2?4.8:-4.8,4-j*1.4]][path]
   g.loot.push({x:side*x,z:z+dz})
  }
  if(i===Math.floor(route.length/2))g.loot.push({x:-side*6,z,gift:true})
  if(i<route.length)for(let j=0;j<3;j++)g.loot.push({x:g.day?side*(j-1)*2:0,z:z-6.5-j*1.5})
 }
 const dir=g.day%2?1:-1
 g.loot.push({bell:true,x:dir*5.9,z:-3.6},{bell:true,x:-dir*4.4,z:-8-16*Math.floor(route.length/2)},
  {bell:true,x:dir*5.8,z:g.end+2})
}
export function retry(g){
 ;[g.coins,g.flowers,g.total]=g.start
 enter(g)
}
export function buy(g,key){
 if(g.mode!=='camp')return
 if(key==='burst'&&!g.burst&&g.flowers){g.flowers--;g.burst=true}
 if(key==='magnet'&&g.burst&&!g.magnet&&g.flowers>=2){g.flowers-=2;g.magnet=true}
 if(['heart','power'].includes(key)&&g[key]<3&&g.coins>=8+g[key]*6){
  g.coins-=8+g[key]*6;g[key]++
 }
}
export function hazard(g,z){
 return g.route.find((_,i)=>Math.abs(z+8+16*i)<3)
}
export function body(g){
 const needed=target(g)
 return g.enemies.filter(e=>!e.hp&&e.type!==4&&e.type!==g.form&&distance(e,g)<2.6)
  .sort((a,b)=>Number(b.type===needed)-Number(a.type===needed)||distance(a,g)-distance(b,g))[0]
}
export function target(g){
 return g.route.find((_,i)=>g.z>-11-16*i)
}
export function note(g,o,text,color='#ffdf7c'){
 g.notes.push({x:o.x,z:o.z,text,color,life:1})
}
function hurt(g,amount){
 if(g.inv)return
 if(g.shield){
  g.shield=false;note(g,g,'Guarded!','#aaffff')
 }else{
  g.hp-=amount;g.damage=.32;g.events.push('hurt');note(g,g,'−'+amount+' ♥','#ff919c')
 }
 g.inv=1
}
function volley(g,e,count,speed){
 const angle=Math.atan2(g.x-e.x,g.z-e.z)
 for(let i=0;i<count;i++){
  const a=angle+i*Math.PI*2/count
  g.shots.push({x:e.x,z:e.z,vx:speed*Math.sin(a),vz:speed*Math.cos(a),life:2.5})
 }
}
function fight(g,e,dt,d){
 const boss=e.type===4,bat=e.type===2,fox=e.type===3
 if(e.mark){
  e.mark.life-=dt
  if(e.mark.life<=0){
   if(distance(g,e.mark)<2.6)hurt(g,3)
   e.mark=null
   e.cool=.45
  }
  return
 }
 if(e.ward){
  // Stay on the far side until Pip breaks the ward by closing the gap.
  e.cool-=dt
  if(e.cool<=0){volley(g,e,8,3.7);e.cool=2.3}
  return
 }
 if(e.dash>0){
  e.dash-=dt
  e.x=Math.max(-6.8,Math.min(6.8,e.x+e.dx*dt))
  e.z=e.home+Math.max(-4.4,Math.min(4.4,e.z-e.home+e.dz*dt))
  if(distance(e,g)<1.25)hurt(g,1)
  return
 }
 if(e.wind>0){
  e.wind-=dt
  if(e.wind<=0){
   if(bat)e.dash=.32
   else if(fox)volley(g,e,1,5.7)
   else if(boss&&e.rays)volley(g,e,e.rage?14:9,e.rage?5:4)
   else if(d<(boss?4:2.1))hurt(g,boss?2:1)
   e.cool=boss?(e.rage?.35:.7):fox?1.45:.95
  }
  return
 }
 if(d>=9)return
 e.cool-=dt
 if(d<(bat?5.5:fox?7:boss?7:1.8)&&e.cool<=0){
  e.rays=boss&&(!e.rays||d>4)
  e.wind=boss?.85:bat?.72:.6
  const speed=16/Math.max(d,.01)
  e.dx=(g.x-e.x)*speed;e.dz=(g.z-e.z)*speed
 }else if(d>(fox?4.5:1.15)){
  const s=dt*(boss?3.4:bat?2.7:2.1)/d
  e.x+=(g.x-e.x)*s
  e.z=e.home+Math.max(-4.4,Math.min(4.4,e.z-e.home+(g.z-e.z)*s))
 }
}
export function step(g,input,dt){
 if(g.mode!=='play')return
 // Upgrade existing mid-day saves in place.
 g.shots??=[];g.notes??=[];g.bells??=0;g.damage??=0
 g.notes=g.notes.filter(n=>(n.life-=dt)>0)
 g.time+=dt
 for(const k of ['inv','cd','pulse','swing','wave','damage'])g[k]=Math.max(0,g[k]-dt)
 const b=body(g)
 if(input.take&&b&&!hazard(g,g.z)){
  g.form=b.type
  note(g,g,talents[g.form],'#8affec')
  if(!b.borrowed)g.inv=1
  b.borrowed=true;g.events.push('soul')
 }
 const {x=0,z=0}=input, speed=dt*(g.form===2?6.6:5.4)/Math.max(1,Math.hypot(x,z))
 if(x||z)g.face=Math.atan2(x,z)
 g.x=Math.max(-6.9,Math.min(6.9,g.x+x*speed))
 const next=Math.max(g.end-4.6,Math.min(4.6,g.z+z*speed))
 if(!hazard(g,next)||hazard(g,next)===g.form)g.z=next
 const slash=input.attack&&!g.cd, blast=input.magic&&g.burst&&!g.pulse
 if(slash){g.swing=.22;g.cd=g.form===2?.28:.42;g.events.push('hit')}
 if(blast){g.wave=.4;g.pulse=5;g.events.push('soul');g.shots=[]}
 for(const e of g.enemies){
  if(!e.hp)continue
  const d=distance(g,e),boss=e.type===4
  e.hit=Math.max(0,e.hit-dt)
  if(e.ward&&d<=3.6){
   e.ward=false;note(g,e,'Ward broken!','#acffef');g.events.push('soul')
  }
  if(!e.ward&&((slash&&d<slashRange(g))||(blast&&d<6))){
   const damage=blast?6:1+g.power+Number(g.form===3)
   e.hp=Math.max(0,e.hp-damage);e.hit=.16
   if(!e.hp){
    g.coins+=3;g.total+=3;g.events.push('coin');note(g,e,'+3 coins')
    if(boss)g.shots=[]
    continue
   }
   if(boss&&!e.rage&&e.hp<=e.max/2){
    e.rage=true;e.wind=0;e.rays=false;e.ward=true
    e.mark={x:g.x,z:g.z,life:1.3}
    e.x=g.x>0?-5:5;e.z=e.home-2
    g.shots=[]
    note(g,e,'Eclipse!','#ff9977')
   }else note(g,e,'−'+damage,'#fff')
  }
  fight(g,e,dt,d)
 }
 g.shots=g.shots.filter(s=>{
  s.x+=s.vx*dt;s.z+=s.vz*dt;s.life-=dt
  if(distance(g,s)<.88){hurt(g,1);return false}
  return s.life>0&&Math.abs(s.x)<8
 })
 if(g.hp<=0){g.mode='dead';return}
 g.loot=g.loot.filter(l=>{
  if(distance(l,g)>(g.magnet&&!l.gift&&!l.bell?3:1.2))return true
  if(l.bell){
   g.bells++
   if(g.bells===3){g.shield=true;g.coins+=6;g.total+=6}
   note(g,l,g.shield?'Guard +6 coins':'Bell '+g.bells+'/3','#b9fbff')
  }else if(l.gift){g.flowers++;note(g,l,'+1 bloom','#ffbadd')}
  else {g.coins++;g.total++;note(g,l,'+1')}
  g.events.push(l.gift?'soul':'coin');return false
 })
 if(distance(g,{x:0,z:g.end-3})<1.7&&!g.enemies.some(e=>e.hp&&e.home===g.end)){
  g.rescued++;g.mode='camp';g.events.push('soul')
  g.medals=(g.medals||0)+Number(g.bells===3)
  g.haul=g.coins-g.start[0]
 }
}
