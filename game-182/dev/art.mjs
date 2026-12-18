import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch()
const page=await browser.newPage()
const files=await page.evaluate(()=>{
 const out={},canvas=document.createElement('canvas'),c=canvas.getContext('2d')
 function save(path){out[path]=canvas.toDataURL(path.endsWith('webp')?'image/webp':'image/png').split(',')[1]}
 function robot(row,step){
  function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
  const mint='#66ffff',pink='#ff4bad',dark='#180c37'
  for(let j=0;j<2;j++)rect(8+11*j,29+step*(j?1:-1),6,5,pink)
  rect(8,20,16,10,'#8857e7');rect(4,21,24,6,mint);rect(10,20,12,8,dark)
  rect(14,3,3,7,mint);rect(13,2,5,4,pink)
  rect(4,10,24,12,'#7956dc');rect(7,7,18,18,'#b7adff');rect(8,7,16,2,'white')
  rect(2,13,4,7,pink);rect(26,13,4,7,pink)
  if(row<3){
   rect(7+4*row,11,18-row*3,10,dark)
   rect(10+5*row,13,3,5,mint);if(row<2)rect(19+3*row,13,3,5,mint)
  }else rect(10,14,10,3,'#6541bd')
  rect(14,24,4,4,'white')
 }
 for(const size of [32,96,180,192,512,256,64]){
  canvas.width=canvas.height=size;c.scale(size/32,size/32)
  const grad=c.createLinearGradient(0,0,0,32)
  grad.addColorStop(0,'#100738');grad.addColorStop(.65,'#ab236f');grad.addColorStop(1,'#161047')
  c.fillStyle=grad;c.fillRect(0,0,32,32)
  if([64,256].includes(size)){c.translate(0,-1);robot(0,0);save('avatar/avatar'+(size===64?'-tiny':'')+'.webp');continue}
  c.shadowColor='#ff3bad';c.shadowBlur=size/12
  c.beginPath();c.arc(16,16,11,0,Math.PI*2);c.fillStyle='#ff9574';c.fill()
  c.shadowBlur=0;c.fillStyle='#49124e'
  for(let y=13;y<28;y+=3)c.fillRect(0,y,32,1)
  c.beginPath();c.arc(16,16,8,0,Math.PI*2);c.fillStyle='#12082d';c.fill()
  c.strokeStyle='#59ffff';c.lineWidth=1;c.stroke()
  c.fillStyle='white';c.shadowColor='#62fcff';c.shadowBlur=size/6;c.fillRect(12,12,8,8)
  save('icons/'+(size===32?'favicon':'icon')+'-'+size+'.png')
 }
 canvas.width=96;canvas.height=200
 for(let y=0;y<5;y++)for(let x=0;x<3;x++){c.save();c.translate(x*32,y*40+3);robot(y,x-1);c.restore()}
 save('avatar/sprite.png')
 return out
})
for(const [name,data] of Object.entries(files))writeFileSync('game-182/'+name,Buffer.from(data,'base64'))
await browser.close()
