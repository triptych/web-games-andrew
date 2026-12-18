import * as T from './three.module.min.js'
import {W,H,colors,modules,dx,dy,at} from './sim.js'

export function view(grid,fx){
 const ctx=grid.getContext('2d'),scene=new T.Scene(),camera=new T.OrthographicCamera(0,W,H,0,.1,20)
 camera.position.z=5
 const calm=matchMedia('(prefers-reduced-motion:reduce)').matches
 const gl=fx.getContext('webgl2',{alpha:true,antialias:true})
 const renderer=gl&&new T.WebGLRenderer({canvas:fx,context:gl,alpha:true,antialias:true})
 const geo=new T.PlaneGeometry(),obj=new T.Object3D(),color=new T.Color()
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 pos; varying vec3 tint;
   void main(){pos=uv*2.-1.;tint=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 pos; varying vec3 tint;
   void main(){float r=length(pos);float core=1.-smoothstep(.18,.24,max(abs(pos.x),abs(pos.y)));
    gl_FragColor=vec4(tint+core*.3,core+.68*exp(-4.*r)*(1.-smoothstep(.7,1.,r)));}`})
 const lights=new T.InstancedMesh(geo,mat,12000)
 lights.frustumCulled=false;scene.add(lights)
 let size,bursts=[]
 function light(x,y,s,c,k=1){
  if(!renderer)return
  const i=lights.count++
  obj.position.set(x,H-y,0);obj.scale.set(s,s,1);obj.updateMatrix()
  lights.setMatrixAt(i,obj.matrix);lights.setColorAt(i,color.set(c).convertLinearToSRGB().multiplyScalar(k))
 }
 function circle(x,y,r,fill,width=0){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
  if(width){ctx.strokeStyle=fill;ctx.lineWidth=width;ctx.stroke()}else{ctx.fillStyle=fill;ctx.fill()}
 }
 function label(s,x,y,c,n=.28){
  ctx.fillStyle=c;ctx.font='bold '+n+'px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(s,x,y)
 }
 return function draw(g,ui,f,t,fmt){
  const scale=Math.round(grid.clientWidth/W*Math.min(devicePixelRatio,2))
  if(size!==scale){size=scale;grid.width=size*W;grid.height=size*H;renderer?.setSize(grid.width,grid.height,false)}
  ctx.setTransform(size,0,0,size,0,0);ctx.clearRect(0,0,W,H);lights.count=0
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   ctx.strokeStyle=ui.place?'#a89eff66':'#a89eff33';ctx.lineWidth=.012;ctx.strokeRect(x,y,1,1)
   circle(x,y,.028,'#beb4ff9c')
   if(ui.place)circle(x+.5,y+.5,.032,'#bbaeff99')
  }
  const {x,y}=ui.cursor
  if(x>=0){
   ctx.fillStyle='#75ecff1c';ctx.fillRect(x,y,1,1)
   ctx.strokeStyle='#60faff';ctx.lineWidth=.025;ctx.strokeRect(x,y,1,1)
  }
  for(const a of g.dots){
   const x=a.x+.5,y=a.y+.5,d=a.d,c=colors[a.type===9?a.color:modules[a.type][3]]
   if(a.type!==8&&a.type!==13){
    ctx.save();ctx.translate(x,y);ctx.rotate(d*Math.PI/2)
    ctx.strokeStyle=c+'66';ctx.lineWidth=.018;ctx.setLineDash([.09,.1]);ctx.beginPath();ctx.moveTo(.45,0)
    let n=1
    while(n<12&&!at(g,a.x+n*dx[d],a.y+n*dy[d]))n++
    ctx.lineTo(n-.32,0);ctx.stroke();ctx.setLineDash([])
    ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(.36,-.075);ctx.lineTo(.47,0);ctx.lineTo(.36,.075);ctx.fill();ctx.restore()
   }
   const phase=calm?0:(g.ticks+f)*Math.PI/4
   light(x,y,1.85,c,.55+.13*Math.sin(phase))
   if(!calm){
    for(let j=0;j<3;j++){
     const angle=phase*.42+j*2.094
     light(x+Math.cos(angle)*.316,y+Math.sin(angle)*.316,.19,c)
    }
    if(g.boost)circle(x,y,.36+.09*Math.sin(phase),colors[5]+'99',.02)
   }
   circle(x,y,.315,c+'70',.015);circle(x,y,.26,c,.023)
   ctx.shadowColor=c;ctx.shadowBlur=size*.18
   circle(x,y,.19,a.type?'#120931':c)
   if(a.type)label(modules[a.type][4],x,y,c,.32)
   ctx.shadowBlur=0
   if(a.buffer)circle(x-.25,y-.22,.082,colors[a.buffer.c??5])
   if(a.level>1)label(a.level,x+.29,y+.29,'white',.19)
   if(g.dots[ui.index]===a)circle(x,y,.399,'#ff5dc7',.025)
  }
  if(ui.place&&x>=0&&!at(g,x,y)&&(ui.build!=null||ui.moving))
   label(['→','↓','←','↑'][ui.d],x+.5,y+.5,'#65ffff',.55)
  for(const p of g.rays){
   const x=p.x+.5+dx[p.d]*f,y=p.y+.5+dy[p.d]*f,c=colors[p.c]
   if(renderer){
    light(x,y,.69,c)
    if(!calm)for(let i=1;i<=4;i++)light(x-dx[p.d]*i*.096,y-dy[p.d]*i*.096,.47-i*.065,c,.55-i*.09)
   }else{ctx.fillStyle=c;ctx.fillRect(x-.08,y-.08,.16,.16)}
  }
  for(const p of g.events.slice(0,5))bursts.push({...p,t})
  g.events.length=0
  bursts=bursts.filter(p=>t-p.t<.75).slice(-32)
  for(const p of bursts){
   const u=(t-p.t)/.75,x=Math.max(.5,Math.min(W-.5,p.x+.5)),y=Math.max(.65,Math.min(H-.35,p.y+.5))
   if(!calm)for(let i=0;i<9;i++)light(x+Math.cos(i*7)*u,y+Math.sin(i*7)*u,.23*(1-u),colors[p.c])
   ctx.globalAlpha=1-u;label('+'+fmt(p.value),x,y-u*.55,colors[p.c],.25);ctx.globalAlpha=1
  }
  if(renderer){
   lights.instanceMatrix.needsUpdate=true
   if(lights.instanceColor)lights.instanceColor.needsUpdate=true
   renderer.render(scene,camera)
  }
 }
}
