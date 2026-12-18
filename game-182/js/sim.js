export const W=11,H=7, colors=['#f5fcff','#ff496c','#489aff','#50ffad','#ce72ff','#ffbe48','#45faff','#ff76d8']
export const names=['White','Red','Blue','Green','Purple','Gold','Cyan','Spectrum']
export const recipes={'12':4,'13':5,'23':6,'45':7,'46':7,'56':7}
export const modules=[
 ['Emitter','Produces white pixels',12,0,'◉'],
 ['Router','Turns a stream',8,6,'↱'],
 ['Red dye','Paints pixels red · 2×',24,1,'◈'],
 ['Blue dye','Paints pixels blue · 2×',36,2,'◈'],
 ['Mixer','Fuses two different colors',75,4,'⬡'],
 ['Splitter','Copies left & right',140,3,'⑂'],
 ['Amplifier','Doubles pixel value',260,5,'»'],
 ['Green dye','Paints pixels green · 2×',420,3,'◈'],
 ['Collector','Banks on contact · 3×',850,5,'◎'],
 ['Laser','Emits a primary color',1500,1,'✦'],
 ['Prism','Fans out red, blue & green',3200,7,'△'],
 ['Capacitor','Stores 3, fires a 5× burst',8000,2,'ϟ'],
 ['Alternator','Switches straight / right',15000,6,'⇄'],
 ['Resonator','Boosts adjacent sources · 3×',35000,4,'✧'],
 ['Duplicator','Copies across three lanes',100000,7,'⋔']
]
export const tech=[
 ['Clock speed','Sources fire faster',100,5],
 ['Pixel density','Double every payout',500,12],
 ['Catalysis','Double fusion payouts',1200,8],
 ['Afterglow','+5s per overdrive',2500,5],
 ['Night shift','+4 hours offline',5000,4]
]
export const goals=[
 ['First light',0,20],['Paint it red',1,15],['Blue shift',2,25],['Violet hour',4,30],
 ['Golden hour',5,50],['Ice age',6,80],['Full spectrum',7,100]
]
export function fresh(cores=0){
 return {cores,cash:0,total:0,ticks:0,dots:[{...dot(0,3,3,0,0),starter:true}],rays:[],stock:Array(8).fill(0),
  tech:tech.map(()=>0),order:0,discovered:1,charge:0,boost:0,events:[],income:0,rate:0}
}
function dot(type,x,y,d,paid){return {type,x,y,d,paid,level:1,color:1,buffer:null,flip:false}}
export const price=(g,i)=>Math.ceil(modules[i][2]*1.6**(g.dots.filter(a=>a.type===i).length-(i===0?1:0)))
export const cost=a=>Math.ceil(modules[a.type][2]*.6*2.3**(a.level-1))
export const research=(g,i)=>tech[i][2]*5**g.tech[i]
export const at=(g,x,y)=>g.dots.find(a=>a.x===x&&a.y===y)
export const cores=g=>Math.floor(Math.sqrt(g.total/1e6))
export const palette=g=>names.filter((_,i)=>g.discovered&(1<<i)).length
export const spectrumBonus=g=>g.discovered===255?4:palette(g)>=5?2:1
export function order(g){
 const [title,color,count]=goals[g.order%7],cycle=Math.floor(g.order/7)
 return {title,color,count:count*(cycle+1)**2,reward:Math.round(15*4**(g.order%7)*10**cycle)}
}
export function act(g,key,i,x,y,d=0){
 const a=g.dots[i]
 function spend(n){if(!(g.cash>=n))return false;g.cash-=n;return true}
 if(key==='boost'&&g.charge>=100){g.charge=0;g.boost=8*(10+5*g.tech[3]);return true}
 if(key==='claim'){
  const o=order(g)
  if(g.stock[o.color]<o.count)return false
  g.stock[o.color]-=o.count;g.cash+=o.reward;g.order++;return true
 }
 if(key==='tech'&&g.tech[i]<tech[i][3]&&spend(research(g,i))){g.tech[i]++;return true}
 if(key==='build'||key==='move'){
  if(!(x>=0&&x<W&&y>=0&&y<H)||at(g,x,y))return false
  if(key==='move'&&a){Object.assign(a,{x,y,d});return true}
  if(key==='build'&&modules[i]){
   const n=price(g,i)
   if(spend(n)){g.dots.push(dot(i,x,y,d,n));return true}
  }
 }
 if(!a)return false
 if(key==='rotate'){a.d=(a.d+1)%4;return true}
 if(key==='color'&&a.type===9){a.color=a.color%3+1;return true}
 if(key==='upgrade'&&a.level<12){
  const n=cost(a)
  if(spend(n)){a.paid+=n;a.level++;return true}
 }
 if(key==='sell'&&!a.starter&&a.paid){
  g.cash+=Math.floor(a.paid*.8);g.dots.splice(i,1);return true
 }
 return false
}
export const dx=[1,0,-1,0],dy=[0,1,0,-1]
function bank(g,p){
 const discovery=!(g.discovered&(1<<p.c))
 g.discovered|=1<<p.c
 const value=p.v*[1,2,2,2,6,6,6,24][p.c]*(1+g.cores)*2**g.tech[1]*(g.boost?3:1)*(1+.1*g.order)*spectrumBonus(g)
 g.cash+=value;g.total+=value;g.income+=value;g.stock[p.c]++
 if(!g.boost)g.charge=Math.min(100,g.charge+2)
 if(g.events.length<32)g.events.push({...p,value,discovery})
}
// Every packet carries a visit mask. Feedback is cashed out, never amplified twice.
export function tick(g){
 g.ticks++
 if(g.boost)g.boost--
 const queue=g.rays;g.rays=[]
 const grid=new Map(g.dots.map(a=>[a.y*W+a.x,a]))
 for(const a of g.dots)if((a.type===0||a.type===9)&&g.ticks%[8,6,5,4,3,2][g.tech[0]]===0){
  let v=2**(a.level-1)
  for(const b of g.dots)if(b.type===13&&Math.abs(b.x-a.x)+Math.abs(b.y-a.y)===1)v*=2+b.level
  g.rays.push({x:a.x,y:a.y,d:a.d,c:a.type?a.color:0,v,seen:[],splits:0})
 }
 for(const p of queue){
  p.x+=dx[p.d];p.y+=dy[p.d]
  if(p.x<0||p.x>=W||p.y<0||p.y>=H){bank(g,p);continue}
  const id=p.y*W+p.x,a=grid.get(id)
  if(!a||[0,9,13].includes(a.type)){g.rays.push(p);continue}
  if(p.seen.includes(id)){bank(g,p);continue}
  p.seen=[...p.seen,id];p.d=a.d
  p.v*=1+.25*(a.level-1)
  switch(a.type){
   case 2:case 3:case 7:p.c=a.type===7?3:a.type-1;break
   case 4:{
    const b=a.buffer
    if(!b){a.buffer=p;continue}
    const c=recipes[[b.c,p.c].sort().join('')]
    if(!c){bank(g,b);a.buffer=p;continue}
    a.buffer=null;p.c=c;p.v=(b.v+p.v)*2**g.tech[2]
    p.seen=[...new Set([...b.seen,...p.seen])];p.splits=Math.max(b.splits,p.splits);break
   }
   case 5:case 10:case 14:
    if(p.splits++<4&&g.rays.length<1500){
     for(const turn of [1,3])g.rays.push({...p,d:(a.d+turn)%4,c:a.type===10?turn:p.c})
     if(a.type===5)continue
     if(a.type===10)p.c=2
    }
    break
   case 6:p.v*=2;break
   case 8:p.v*=3;bank(g,p);continue
   case 11:
    if(!a.buffer)a.buffer={n:0,v:0,seen:[],splits:0}
    a.buffer.v+=p.v;a.buffer.seen=[...new Set([...a.buffer.seen,...p.seen])]
    a.buffer.splits=Math.max(a.buffer.splits,p.splits)
    if(++a.buffer.n<3)continue
    p.v=a.buffer.v*5;p.seen=a.buffer.seen;p.splits=a.buffer.splits;a.buffer=null;break
   case 12:a.flip=!a.flip;if(a.flip)p.d=(p.d+1)%4
  }
  g.rays.push(p)
 }
 if(g.ticks%32===0){g.rate=g.income/4;g.income=0}
}
export function away(g,seconds){
 const ticks=Math.floor(Math.max(0,Math.min(seconds,3600*(4+4*g.tech[4])))*8)
 const start=g.cash
 // Simulate boost and warm-up exactly, then extrapolate one full production sample.
 const warm=Math.min(ticks,400)
 for(let i=0;i<warm;i++)tick(g)
 const money=g.cash,stock=g.stock.slice(),sample=Math.min(ticks-warm,480)
 for(let i=0;i<sample;i++)tick(g)
 if(ticks>warm+sample){
  const extra=(ticks-warm-sample)/sample
  const gain=(g.cash-money)*extra
  g.cash+=gain;g.total+=gain
  g.stock.forEach((n,i)=>g.stock[i]+=Math.floor((n-stock[i])*extra))
 }
 g.events=[];return g.cash-start
}
