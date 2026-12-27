import * as T from './three.module.min.js'
import {hazard,slashRange} from './sim.js'

export function createView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.7))
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(44,1,.1,80)
 const moss=new T.TextureLoader().load('./media/moss.jpg')
 moss.colorSpace=T.SRGBColorSpace
 const ball=new T.SphereGeometry(1,16,12),rock=new T.DodecahedronGeometry(1),
 cone=new T.ConeGeometry(1,1,8),rod=new T.CylinderGeometry(1,1,1,12),
 box=new T.BoxGeometry(),ring=new T.TorusGeometry(1,.035,6,48),
 floor=new T.PlaneGeometry(1,1),gem=new T.OctahedronGeometry(1)
 const materials=new Map()
 function mesh(p,geo,c,x,y,z,w,h=w,d=w){
  if(!materials.has(c))materials.set(c,c.isMaterial?c:c[0]==='!'?
    new T.MeshBasicMaterial({color:c.slice(1)}):new T.MeshStandardMaterial({color:c,flatShading:geo===rock}))
  const m=new T.Mesh(geo,materials.get(c))
  m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m);return m
 }
 function group(p,x=0,y=0,z=0){
  const m=new T.Group();p.add(m);m.position.set(x,y,z);return m
 }
 const glowCanvas=document.createElement('canvas')
 glowCanvas.width=glowCanvas.height=64
 const ctx=glowCanvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32)
 gradient.addColorStop(0,'#fff');gradient.addColorStop(.32,'#ffffff55');gradient.addColorStop(1,'#ffffff00')
 ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64)
 const map=new T.CanvasTexture(glowCanvas),lights={}
 function glow(p,c,x,y,z,size){
  lights[c]??=new T.SpriteMaterial({map,color:c,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
  const m=new T.Sprite(lights[c]);m.position.set(x,y,z);m.scale.setScalar(size);p.add(m)
 }
 function creature(p,type,hero=false){
  const a=group(p),c=['#eaffff','#5bdfa0','#9460db','#ff6941','#ffbb30','#ffa2d2'][type]
  a.wings=[]
  mesh(a,ball,c,0,0,0,.65,.62,.57)
  for(const s of [-1,1]){
   if(type===1)mesh(a,ball,c,s*.34,.38,.18,.29)
   if(type===2||type===3){
    mesh(a,cone,c,s*.39,.59,0,.3,.67,.27).rotation.z=-s*.3
    mesh(a,cone,'#ff9baa',s*.4,.61,.13,.16,.4,.14).rotation.z=-s*.3
   }
   const y=type===1?.44:.11
   mesh(a,ball,'#151126',s*.245,y,.509,.105,.15,.066)
   mesh(a,ball,'!#fffada',s*.245-.025,y+.045,.568,.032)
   mesh(a,ball,'#ff8393',s*.37,y-.17,.45,.095,.05,.047)
   if(type===2){
    const wing=group(a,s*.44,0,0);a.wings.push(wing)
    for(let j=0;j<3;j++)mesh(wing,cone,'#7134ad',s*(.24+j*.24),j*.12,0,.32,.77,.14).rotation.z=Math.PI+s*.49
   }else mesh(a,ball,c,s*.63,-.22,.08,.19,.15,.27)
   if(type===1||type===3)mesh(a,ball,c,s*.34,-.53,.17,.25,.16,.31)
  }
  mesh(a,ball,'#30152c',0,-.08,.56,.091,.059,.04)
  if(!type||type===5)for(let i=1;i<=6;i++)mesh(a,ball,c,i*i*.019,-i*.135,-i*.05,.56-i*.079)
  if(type===3)mesh(a,ball,'#ffc67a',.64,.08,-.42,.28,.6,.32).rotation.z=-.69
  if(type===4)for(let i=0;i<12;i++){
   const n=i*Math.PI/6
   mesh(a,cone,'!#ff952f',Math.sin(n)*.83,Math.cos(n)*.83,0,.18,.63,.15).rotation.z=-n
  }
  if(type===5)for(let i=-2;i<=2;i++)mesh(a,ball,'!#ffe782',i*.21,.61-i*i*.043,.21,.13)
  if(hero){
   mesh(a,rod,'#ed2450',0,-.37,0,.58,.17,.52)
   mesh(a,box,'#ed2450',.62,-.32,-.26,.9,.16,.12).rotation.z=.29
   glow(a,'#5bfaff',0,0,0,3.3)
  }
  return a
 }
 const shadowMat=new T.MeshBasicMaterial({color:0x090923,transparent:true,opacity:.45,depthWrite:false})
 const groundMat=new T.MeshStandardMaterial({map:moss})
 const shadowDisk=new T.CircleGeometry(1,24)
 const blastMat=new T.MeshBasicMaterial({color:0xff4523,transparent:true,opacity:.52,depthWrite:false})
 const palettes=[
 ['#154757','#318566','#175e5b'],['#393169','#8575c9','#454887'],['#562141','#cc6252','#822f49'],
 ['#16476a','#45b4af','#265a88'],['#472353','#ad5186','#562964'],['#572645','#e47a41','#943552']]
 let stage,actors,hero,halo,slash,pulse,fae,fire,embers,mode,day,form
 const objects=new Map(),missiles=[],labels=[],point=new T.Vector3()
 const feedback=document.querySelector('#feedback')
 function effects(g){
  for(const m of missiles)m.visible=false
  g.shots.forEach((s,i)=>{
   if(!missiles[i]){
    const m=group(stage)
    mesh(m,ball,'!#ff4326',0,0,0,.32)
    mesh(m,ball,'!#fff29b',0,.13,.06,.23)
    glow(m,'#ff5319',0,0,0,2.1)
    missiles.push(m)
   }
   missiles[i].visible=true;missiles[i].position.set(s.x,.72,s.z)
  })
  for(const el of labels)el.hidden=true
  g.notes.forEach((n,i)=>{
   if(!labels[i]){
    labels[i]=document.createElement('span')
    feedback.append(labels[i])
   }
   const el=labels[i]
   point.set(n.x,1.7+(1-n.life)*2.3,n.z).project(camera)
   el.hidden=false;el.textContent=n.text
   el.style.cssText='left:'+(50+point.x*50)+'%;top:'+(50-point.y*50)+'%;color:'+n.color+';opacity:'+Math.min(1,n.life*3)
  })
 }
 function build(g,camp){
  if(stage){stage.traverse(m=>{if(m.isInstancedMesh)m.dispose()});scene.remove(stage)}
  stage=group(scene);actors=group(stage);objects.clear();form=-1;missiles.length=0
  const land=group(stage),[sky,leaf,dark]=palettes[camp?0:g.day]
  scene.background=new T.Color(sky);scene.fog=new T.FogExp2(sky,.027)
  groundMat.color.set(camp?'#ffffff':['#ffffff','#cab8ff','#ffac72','#92daff','#ff93be','#ffcc75'][g.day])
  stage.add(new T.HemisphereLight(0xddecff,0xab82cc,1.65))
  const moon=new T.DirectionalLight(0xffefd4,2.1);moon.position.set(-6,12,6);stage.add(moon)
  let seed=831+g.day
  const r=()=> (seed=seed*16807%2147483647)/2147483647
  const end=camp?0:g.end
  for(let z=0;z>=end;z-=16){
   mesh(land,box,'#283051',0,-2.08,z,15,4,10)
   mesh(land,floor,groundMat,0,0,z,15,10,1).rotation.x=-Math.PI/2
   const gate=g.route[-z/16]
   if(!camp&&gate){
    // Gateposts carry a different silhouette and light for each crossing.
    for(const side of [-1,1]){
     const x=side*6.9
     const light=['','!#75fff5','!#cfabff','!#ffac43'][gate]
     mesh(land,rod,dark,x,.65,z-4.7,.43,1.3,.43)
     mesh(land,rod,'#ffd286',x,1.32,z-4.7,.54,.14,.54)
     mesh(land,[null,ball,gem,cone][gate],light,x,1.86,z-4.7,.34,gate===3?1:.45,.34)
     glow(stage,light.slice(1),x,1.9,z-4.7,2.6)
    }
   }
   if(z>end&&gate!==2){
    mesh(land,box,gate===1?'#168cca':'!#ef4928',0,-.42,z-8,50,.7,6)
    for(let j=0;j<115;j++)mesh(land,box,gate===1?'!#6edfea':'!#ffbe3a',r()*32-16,-.047,z-5-r()*6,.12+r(),.02,.018+r()*.07)
   }
   for(let j=0;j<95;j++){
    const x=r()*14-7,dz=z+r()*9.9-4.95
    mesh(land,cone,leaf,x,.1,dz,.068,.19+r()*.3).rotation.z=r()-.5
    if(j%5===0)mesh(land,gem,'!#fff3ad',x,.26,dz,.066)
   }
   for(const s of [-1,1])for(let j=0;j<30;j++){
    const x=s*(7.6+r()*7),dz=z+r()*10-5,h=2+r()*5
    mesh(land,rock,dark,x,-1,dz,1.7,1.4,1.7)
    if(!camp&&j%3===0&&(g.day===3||g.day===5)){
     // Broken abbey columns and gilt sun-court spires.
     const stone=g.day===3?'#759bad':'#ba6343'
     mesh(land,rod,stone,x,h/2,dz,.53,h,.53)
     for(const y of [.3,h])mesh(land,box,'#ffca78',x,y,dz,1.36,.3,1.36)
     if(g.day===5)mesh(land,gem,'!#ffbd36',x,h+.75,dz,.39,.81,.39)
    }else if(!camp&&(g.day===1||g.day===4)){
     mesh(land,gem,j%2?leaf:dark,x,h*.22,dz,.8,h*.52,.83).rotation.z=s*.24
    }else if(j%2===0){
     mesh(land,rod,'#382443',x,h*.4,dz,.32,h,.43).rotation.z=s*.1
     for(let t=0;t<3;t++)mesh(land,cone,t===2?leaf:dark,x,h*(.51+t*.21),dz,h*(.33-t*.05),h*.62,h*(.33-t*.05))
    }
    if(j<9){
     const mx=s*(6.65+r()*.75)
     mesh(land,rod,'#ffdfb2',mx,.24,dz,.09,.48,.09)
     mesh(land,ball,'!#ff9760',mx,.48,dz,.3,.19,.3)
     glow(stage,'#ff8532',mx,.55,dz,1.45)
    }
   }
   for(let j=0;j<22;j++)for(const s of [-1,1])
    mesh(land,rock,'#303857',j*.7-7.3,-.65,z+s*4.9,.56,.63,.58)
  }
  // Batch repeating scenery by geometry and material.
  const batches=new Map()
  for(const m of land.children){
   const key=m.geometry.id+':'+m.material.id
   if(!batches.has(key))batches.set(key,[])
   batches.get(key).push(m)
  }
  for(const list of batches.values()){
   const batch=new T.InstancedMesh(list[0].geometry,list[0].material,list.length)
   list.forEach((m,i)=>{m.updateMatrix();batch.setMatrixAt(i,m.matrix)})
   stage.add(batch)
  }
  stage.remove(land)
  embers=group(stage)
  for(let i=0;i<120;i++)mesh(embers,gem,'!#ffeda3',r()*18-9,r()*4,r()*19-10,.025+r()*.025)
  if(camp){
   fire=group(stage)
   for(let i=0;i<9;i++){
    const a=i*.698
    mesh(stage,rock,'#6e5263',Math.sin(a),.17,Math.cos(a),.36,.27,.36)
    mesh(fire,cone,i%2?'!#ff8c22':'!#ffe680',Math.sin(a)*.43,.7,Math.cos(a)*.43,.36,1+r(),.36)
   }
   const lamp=new T.PointLight(0xff7a24,32,10);lamp.position.y=1.6;stage.add(lamp)
   glow(stage,'#ff7118',0,1,0,6)
   creature(stage,0,true).position.set(-2,1.2,0)
   fae=creature(stage,5);fae.position.set(2,1.3,0)
   return
  }
  fae=group(stage,0,0,end-3)
  for(let i=0;i<8;i++)mesh(fae,rod,'#ffbc57',Math.sin(i*.785),1,Math.cos(i*.785),.05,2,.05)
  mesh(fae,cone,'#dd8738',0,2.28,0,1.24,.58,1.24)
  mesh(fae,gem,'!#fffac1',0,1,0,.35,.62,.35);glow(fae,'#ffd558',0,1,0,4)
  halo=mesh(stage,ring,'!#5afff2',0,.07,0,1)
  slash=mesh(stage,ring,'!#faffcf',0,0,0,1)
  pulse=mesh(stage,ring,'!#dd85ff',0,0,0,1)
  for(const m of [halo,slash,pulse])m.rotation.x=Math.PI/2
  for(const o of [...g.loot,...g.enemies]){
   const root=group(actors,o.x,0,o.z)
   if(o.type){
    root.model=creature(root,o.type)
    root.shadow=mesh(root,shadowDisk,shadowMat,0,.04,0,.75,.53,1)
    root.shadow.rotation.x=-Math.PI/2
    root.warn=mesh(root,ring,'!#ff4848',0,.08,0,o.type===4?4:2.1)
    root.warn.rotation.x=Math.PI/2
    root.aim=group(root)
    if(o.type===4){
     root.ward=mesh(root,ring,'!#94fdff',0,1.5,0,2.15)
     root.ward.rotation.x=-.65
     root.mark=group(stage)
     mesh(root.mark,ring,'!#ff6540',0,0,0,2.6).rotation.x=-Math.PI/2
     root.fill=mesh(root.mark,shadowDisk,blastMat,0,0,0,1)
     root.fill.rotation.x=-Math.PI/2
     for(let i=0;i<14;i++){
      const a=group(root.aim)
      mesh(a,box,'!#ff8349',0,.11,2.4,.09,.05,4.6)
     }
    }else if(o.type!==1){
     const length=o.type===2?5.1:8
     for(const side of [-1,1])mesh(root.aim,box,'!#ff6650',side*(o.type===2?.62:.2),.1,length/2,.08,.06,length)
    }
    root.bar=mesh(root,box,'!#ff6079',0,o.type===4?3:2,0,1.4,.11,.09)
    root.soul=mesh(root,gem,'!#67ffff',0,1.4,0,.19,.32,.19)
   }else{
    root.model=group(root)
    if(o.bell){
     mesh(root.model,ring,'!#baffff',0,.44,0,.18)
     mesh(root.model,cone,'#49ffff',0,.03,0,.46,.87,.46)
     mesh(root.model,rod,'!#bffffc',0,-.35,0,.5,.12,.5)
     mesh(root.model,ball,'!#fff598',0,-.49,0,.15)
    }else if(o.gift){
     for(let i=0;i<5;i++)mesh(root.model,ball,'!#ff82cf',Math.sin(i*1.257)*.32,Math.cos(i*1.257)*.32,0,.22)
     mesh(root.model,ball,'!#ffef92',0,0,.1,.19)
    }else{
     mesh(root.model,rod,'#ffae16',0,0,0,.32,.14,.32).rotation.x=Math.PI/2
     mesh(root.model,ring,'!#fff194',0,0,0,.28)
     mesh(root.model,gem,'!#fff194',0,0,0,.1,.18,.105)
    }
    glow(root,o.bell?'#5affff':o.gift?'#ff62dd':'#ffb327',0,.72,0,o.bell?2.6:1.6)
   }
   objects.set(o,root)
  }
 }
 return (g,t)=>{
  const camp=g.mode==='camp'||g.mode==='won'
  if(mode!==camp||day!==g.day||(!camp&&stage?.userData.run!==g.enemies)){
   build(g,camp);mode=camp;day=g.day;stage.userData.run=g.enemies
  }
  const aspect=innerWidth/innerHeight
  if(canvas.clientWidth!==innerWidth||canvas.clientHeight!==innerHeight||camera.aspect!==aspect){
   renderer.setSize(innerWidth,innerHeight);camera.aspect=aspect;camera.updateProjectionMatrix()
  }
  const bob=Math.sin(t*3)*.1
  embers.position.set(Math.sin(t*.5),bob,camp?0:g.z)
  if(camp){
   fire.scale.y=1+bob;fae.position.y=1.3+bob
   camera.position.set(0,3.9,Math.max(7,7.5/aspect));camera.lookAt(0,-.55,0)
  }else{
   if(form!==g.form){
    if(hero)stage.remove(hero)
    hero=creature(stage,g.form,true);form=g.form
   }
   const x=g.x,z=g.z
   hero.position.set(x,(form===2?1.55:form===1&&hazard(g,z)?.36:form?.74:1.14)+bob,z)
   hero.rotation.y=g.face
   halo.scale.setScalar(g.inv?1.18+.12*Math.sin(t*8):1)
   halo.position.set(x,.06,z)
   for(const [m,v,s] of [[slash,g.swing,slashRange(g)],[pulse,g.wave,6]]){
    m.visible=v>0;m.position.set(x,.5,z);m.scale.setScalar(s*(1-v/(m===slash?.25:.45)))
   }
   for(const [o,a] of objects){
    if(!(o.type?g.enemies:g.loot).includes(o)){actors.remove(a);objects.delete(o);continue}
    a.visible=Math.abs(o.z-z)<21
    if(!a.visible)continue
    const m=a.model
    if(o.type===4){
     a.ward.visible=!!o.ward
     a.mark.visible=!!o.mark
     if(o.mark){
      a.mark.position.set(o.mark.x,.13,o.mark.z)
      a.fill.scale.setScalar(2.6*(1-o.mark.life/1.3))
     }
    }
    if(!o.type){m.position.y=.76+Math.sin(t*3+o.z)*.13;m.rotation.y=t*2+o.z;continue}
    a.position.set(o.x,0,o.z)
    m.rotation.y=Math.atan2(x-o.x,z-o.z)
    m.position.y=o.hp?(o.type===4?1.45:o.type===2?1.21:.74)+bob:.34
    m.scale.setScalar(!o.hp?.65:(o.hit?1.15:1)*(o.type===4?1.68:1))
    m.rotation.z=o.hp?0:1.45
    const charging=o.hp>0&&o.wind>0
    a.warn.visible=charging&&(o.type===1||o.type===4&&!o.rays)
    a.aim.visible=charging&&!a.warn.visible
    a.aim.rotation.y=o.type===2?Math.atan2(o.dx,o.dz):m.rotation.y
    if(o.type===4&&a.aim.visible){
     const count=o.rage?14:9
     a.aim.children.forEach((r,i)=>{r.visible=i<count;r.rotation.y=i*Math.PI*2/count})
    }
    a.soul.visible=!o.hp&&o.type!==4&&o.type!==g.form;a.soul.rotation.y=t*3
    a.shadow.visible=m.visible=!!o.hp||a.soul.visible
    a.bar.scale.x=1.4*o.hp/o.max;a.bar.visible=!!o.hp
    m.wings.forEach((w,i)=>w.rotation.z=(i?1:-1)*Math.sin(t*10)*.55)
   }
   hero.wings.forEach((w,i)=>w.rotation.z=(i?1:-1)*Math.sin(t*10)*.55)
   const zoom=Math.max(1,Math.min(1.55,.88/aspect)),cx=x*(aspect<1?.8:.43)
   camera.position.set(cx,12*zoom,z+10*zoom-2);camera.lookAt(cx,0,z-2)
  }
  camera.updateMatrixWorld()
  if(!camp)effects(g)
  renderer.render(scene,camera)
 }
}
