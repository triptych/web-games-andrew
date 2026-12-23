import {tasks,keepsakes} from '../config.js';
import {friendship} from '../sim/game.js';
import {advanceWalk,drawWalk} from './walk.js';
import {MIRA2,LINNEA,PROPS} from './atlas.js';
const canvas=document.querySelector('canvas'), c=canvas.getContext('2d');
const load=name=>{const img=new Image();img.src='art/'+name+'.webp';return img;};
const [forest,room,mira,items,walk,mira2,items2,linnea,walkLinnea,props,forestNight,roomNight]=
    ['forest','room','mira','items','walk','mira2','items2','linnea','walk-linnea','props','forest-night','room-night'].map(load);
const calm=matchMedia('(prefers-reduced-motion: reduce)');
let w,h,dpr,stacked,field,side,cat,hero,world,walker,t=0,inside=false,burst=-2;
// Linnea on screen: she walks in when the visit starts and stays drawn until she has walked out again.
let friend=null,friendBox=null,wasHere,settled=0;
function resize(){
    walker=null;if(friend) friend.place=true;
    w=Math.round(window.visualViewport?.width || innerWidth);
    h=Math.round(window.visualViewport?.height || innerHeight);
    dpr=Math.min(devicePixelRatio,2);
    canvas.width=w*dpr;canvas.height=h*dpr;
    canvas.style.width=w+'px';canvas.style.height=h+'px';
    const a=document.querySelector('aside').getBoundingClientRect();
    stacked=a.width>w*.7;
    field=stacked ? document.querySelector('footer').getBoundingClientRect().top : h;
    side=stacked ? 0 : w-a.left;
}
window.addEventListener('resize',resize);
window.visualViewport?.addEventListener('resize',resize);
resize();
export function hit(px,py){
    for(const [name,target] of [['Linnea',friendBox],['Mira',hero],['Maple',cat]]){
        if(target && Math.abs(px-target.x)<Math.max(22,target.s*.3) && py<target.y && py>target.y-target.s) return name;
    }
    if(!world) return;
    const u=(px-world.left)/world.W, v=(py-world.top)/world.H;
    if(inside){
        if(u<.21 && v>.4 && v<.72) return 10;
        if(u>.63 && u<.79 && v>.31 && v<.64) return 4;
        if(u>.25 && u<.58 && v>.37 && v<.6) return 5;
    }else{
        if(u<.25 && v>.44 && v<.69) return 0;
        if(u>.41 && u<.48 && v>.36 && v<.59) return 3;
        if(u>.62 && u<.71 && v>.4 && v<.63) return 0;
        if(u>.76 && u<.93 && v>.46 && v<.72) return 12;
    }
}
export function sparkle(){burst=t;}
function oval(x,y,rx,ry,color,angle=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);c.fill();
}
function glow(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'transparent');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function icon(i,x,y,s){
    if(i>15){
        if(items2.naturalWidth) c.drawImage(items2,i%4*256,Math.floor(i/4-4)*256,256,256,x-s/2,y-s,s,s);
    }else if(items.naturalWidth) c.drawImage(items,i%4*313.5+4,Math.floor(i/4)*313.5+4,i===14?279:305,305,x-s/2,y-s,s,s);
}
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
// A cut-out pose with its feet at (x,y), beside Mira's standing height S.
function figure(img,[fx,fy,fw,fh,feet,tall],x,y,S,flip,breath=0){
    if(!img.naturalWidth) return;
    const k=S*tall/fh;
    c.save();c.translate(x,y);c.scale(flip?-k:k,k*(1+breath));
    c.drawImage(img,fx,fy,fw,fh,-feet,-fh,fw,fh);
    c.restore();
}
function prop(i,x,y,wide){
    const [px,py,pw,ph]=PROPS[i],high=wide*ph/pw;
    if(props.naturalWidth) c.drawImage(props,px,py,pw,ph,x-wide/2,y-high,wide,high);
}
// Linnea's gifts, in the paintings' own coordinates: outside x, y, size, then inside.
const PLACES=[[[602,664,104],[1010,424,92]],[[1000,436,84],[660,232,84]],[[416,588,74],[455,430,74]],
    [[540,594,84],[340,234,74]],[[741,424,66],[1175,318,62]],[[741,318,44],[1100,318,44]]];
function gifts(g){
    for(let i=0;i<friendship(g);i++){
        const [x,y,s]=PLACES[i][Number(inside)];
        const sway=i===1||i===4?Math.sin(t*1.3+i)*.05:0;
        c.save();c.translate(x,y-s);c.rotate(sway);icon(keepsakes[i].icon,0,s,s);c.restore();
    }
}
function air(g,night){
    // Lamps keep their painted panes after the cool dusk wash.
    if(!inside && night && forest.naturalWidth && !forestNight.naturalWidth){
        c.save();c.globalAlpha=night;
        for(const [x,y,rx,ry] of [[460,402,45,37],[748,197,41,40],[920,425,32,25],[660,398,13,19],[845,398,13,19]]){
            c.save();c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.clip();
            c.drawImage(forest,0,0);c.restore();
        }
        c.restore();
    }
    if(inside){
        glow(1210,490,175+14*Math.sin(t*6),'#ff9a207a');
    }else{
        for(const [a,b] of [[450,402],[746,195],[919,425],[660,397],[845,397]])
            glow(a,b,110,'rgba(255,170,34,'+(.09+night*.3)+')');
        for(let i=0;i<7;i++){
            const p=(i/7+t*.16)%1;
            oval(415+50*p+12*Math.sin(t+p*4),85-140*p,11+22*p,12+17*p,'rgba(255,245,221,'+(.38*(1-p))+')');
        }
        if(g.rain){
            c.strokeStyle='#d6edff77';c.lineWidth=1.5;c.beginPath();
            for(let i=0;i<250;i++){
                const a=(i*213.55+1672-t*105%1672)%1672,b=(i*97+t*710)%941;
                c.moveTo(a,b);c.lineTo(a-4,b+18);
            }
            c.stroke();
        }else if(night<.65) for(let i=0;i<5;i++){
            const a=230+i*245+90*Math.sin(t*.49+i),b=590+91*Math.cos(t*.7+i*7)+11*Math.sin(t*3);
            for(const sign of [-1,1]) oval(a+sign*4,b,2+4*Math.abs(Math.sin(t*10)),9,i%2?'#ffb54d':'#fffbd4',sign*.7);
        }
    }
    // Each cottage improvement adds another pendant to the fairy-light strand.
    if(g.owned.length){
        c.beginPath();
        for(let i=0;i<=60;i++){
            const x=410+i*10, y=(inside?44:276)+54*Math.sin(i/60*Math.PI);
            c.lineTo(x,y);
        }
        c.lineWidth=3;c.strokeStyle='#593624';c.stroke();
        const lamps=Math.max(6,g.owned.length);
        for(let i=1;i<=lamps;i++){
            const x=410+i*600/(lamps+1), y=(inside?44:276)+54*Math.sin(i/(lamps+1)*Math.PI);
            glow(x,y+6,27,'#ffb125');oval(x,y+6,5,7,'#fff7a8');
            if(i<=g.owned.length) icon(14,x,y+39+2*Math.sin(t+i),28);
        }
    }
    for(let i=0;i<74;i++){
        const a=(i*381.61+24*Math.sin(t*.6+i))%1672,b=(i*137+941-t*11%941)%941;
        c.globalAlpha=.48+.42*Math.sin(i+t*1.6);
        if(night>.15) glow(a,b,15,'#fff251');
        oval(a,b,2+i%3,2+i%3,'#fff9b5');
    }
    c.globalAlpha=1;
}
function notes(mark,x,y,S){
    c.fillStyle='#fff5d8';c.strokeStyle='#55371f';c.lineWidth=S*.012;c.font='bold '+S*.1+'px Georgia';
    for(let i=0;i<3;i++){
        const p=(t*.4+i/3)%1;
        c.globalAlpha=Math.sin(p*Math.PI);
        const a=x+S*.09*Math.sin(p*5+i*2),b=y-S*.3*p;
        c.strokeText(mark,a,b);c.fillText(mark,a,b);
    }
    c.globalAlpha=1;
}
function drawFriend(g,job,pair,S,night,X){
    const {x,y,walking}=friend;
    friendBox={x,y,s:S*.9};
    oval(x,y-3,S*.21,S*.045,'#3b260c50');
    if(walking && walkLinnea.naturalWidth){
        c.save();c.translate(x,y);drawWalk(c,walkLinnea,'linnea',friend,S);c.restore();
        return;
    }
    // She waves, holds out the letter she has brought, then settles down near Mira.
    let pose=[1,6,1,2][Math.floor(t/14)%4];
    if(inside) pose=[1,4][Math.floor(t/14)%2];
    if(g.rain && !inside) pose=1;
    if(settled<3.5) pose=0;
    else if(g.order && settled<11) pose=7;
    if(night>.5 && !inside) pose=3;
    if(pair) pose={9:4,16:5,17:2}[job.pose];
    // As painted, 3 and 7 face left and 4, 5 face right.
    const leftwards=x>X, flip=pose===3 || pose===7 ? !leftwards : pose===4 || pose===5 ? leftwards : false;
    figure(linnea,LINNEA[pose],x,y,S,flip,.006*Math.sin(t*2.1+1));
    if(pose===2){c.save();c.translate(x,y);notes('♫',S*.1,-S*.72,S);c.restore();}
    if(g.order && !pair && pose!==7){
        const bob=y-S*(LINNEA[pose][5]+.03)+S*.015*Math.sin(t*2.4);
        oval(x,bob-S*.09,S*.115,S*.115,'#fff9e6e8');icon(23,x,bob-S*.005,S*.17);
    }
}
export function draw(g,dt){
    if(!g.paused && !calm.matches) t+=dt;
    const job=tasks[g.active] || {...tasks[11],pose:8};
    const pair=job.when==='guest';
    const entering=inside!==job.inside;
    inside=job.inside;
    const phase=(g.clock*3+480)%1440;
    const night=clamp((Math.abs(phase-720)-295)/120,0,1);
    const bg=inside?room:forest,dark=inside?roomNight:forestNight,painted=night && dark.naturalWidth;
    const scale=Math.max(w/1672,field/941);
    const W=1672*scale,H=941*scale;
    const left=clamp((w-side)*.54-W*.415,w-W,0),top=Math.min(0,(field-H)*.56);
    world={left,top,W,H};
    c.setTransform(dpr,0,0,dpr,0,0);
    c.fillStyle='#40573a';c.fillRect(0,0,w,h);
    c.save();c.translate(left,top);c.scale(scale,scale);
    if(bg.naturalWidth) c.drawImage(bg,0,0,1672,941);
    if(painted){c.globalAlpha=night;c.drawImage(dark,0,0,1672,941);c.globalAlpha=1;}
    c.fillStyle='rgba(255,117,36,'+(.22*Math.sin(night*Math.PI))+')';c.fillRect(0,0,1672,941);
    c.fillStyle='rgba(17,23,69,'+(night*(painted?(inside?.06:.3):inside?.39:.69)+(g.rain?.1:0))+')';c.fillRect(0,0,1672,941);
    gifts(g);
    air(g,night);
    c.restore();
    const S=Math.min(field*.325,(w-side)*.39);
    // Resolve clamping before measuring travel: a cropped phone scene shouldn't
    // keep the feet marching after the character reaches the edge.
    const point=(x,y)=>({
        x:clamp(left+W*x/100,S*.51,w-side-S*.5),
        y:clamp(top+H*y/100,field*.67,stacked?field*.95:Math.min(field*.85,field-(h>485?124:80)))
    });
    const target=point(job.x,job.y);
    // The easel, the pool and a friend all need room on Mira's right.
    const reach=job.pose===12?.98:job.pose===13?.66:job.pose===15?.6:0;
    if(reach) target.x=clamp(target.x,S*.4,w-side-S*reach);
    const here=!!g.guest, middle=clamp(target.x,S*.99,w-side-S*.99);
    if(pair) target.x=middle-S*.47;
    if(entering) walker={...point(44,72),phase:0};
    if(!walker || calm.matches) walker={...target,phase:0,walking:false};
    else if(!g.paused) walker=advanceWalk(walker,target,dt,S);
    const {x:X,y:Y,walking}=walker;

    // Linnea stands on whichever side of Mira has room, and faces her.
    const gap=S*(reach?.62:.92), right=!reach && target.x+gap<w-side-S*.36;
    const seat=pair?{x:middle+S*.47,y:target.y}:
        {x:clamp(right?target.x+gap:target.x-gap,S*.3,w-side-S*.3),y:target.y-S*.02};
    const gate={x:w-side+S*.7,y:point(50,76).y};
    if(here && !friend) friend={...(wasHere===undefined || calm.matches?seat:gate),phase:0};
    if(friend){
        if(friend.place || (entering && here)){Object.assign(friend,entering?{...point(52,72)}:seat);friend.place=false;}
        if(!g.paused){
            friend=calm.matches?{...(here?seat:gate),phase:0,walking:false}:advanceWalk(friend,here?seat:gate,dt,S);
            settled=friend.walking?0:settled+dt;
        }
        if(!here && !friend.walking) friend=null;
    }
    wasHere=here;

    cat=null;
    if(job.pose!==11){
        // Maple naps wherever nobody is about to step on her.
        const busy=[target.x,...(friend?[seat.x]:[]),...(pair?[middle]:[]),...(job.pose===12?[target.x+S*.6]:[])];
        const spots=[.33,.555,.13,.72].map(u=>clamp(left+W*u,S*.26,w-side-S*.26));
        const free=x=>Math.min(...busy.map(b=>Math.abs(b-x)));
        const cx=(busy.length===1?spots.slice(0,2):spots).reduce((a,b)=>free(b)>free(a)+1?b:a);
        const cy=field*(stacked?.91:.80);
        cat={x:cx,y:cy,s:S*.39};
        oval(cat.x,cy-3,S*.18,S*.032,'#34190455');
        c.save();c.translate(cat.x,cy+S*.04);c.scale(1,1+.018*Math.sin(t*1.9));icon(8,0,0,S*.38);c.restore();
    }
    hero={x:X,y:Y,s:S};
    const pose=walking?1:job.pose,breath=.006*Math.sin(t*2.1);
    if(!walking){
        if(pose===12) prop(0,X+S*.56,Y+S*.1,S*.82);
        if(pose===15) prop(3,X+S*.1,Y+S*.13,S*.95);
        if(pose===16) prop(1,middle,Y+S*.1,S*1.1);
    }
    friendBox=null;
    if(friend) drawFriend(g,job,pair,S,night,X);
    oval(X,Y-3,S*(pose>=7 && pose<12?.34:.23),S*.05,'#3b260c50');
    c.save();c.translate(X,Y);
    const size=S*(pose>=7 && pose<12?.83:1);
    if(walking && walk.naturalWidth) drawWalk(c,walk,'mira',walker,S);
    else if(pose>=12) figure(mira2,MIRA2[pose-12],0,0,S,false,breath);
    else if(mira.naturalWidth){
        const row=Math.floor(pose/4);
        c.save();c.scale(walking && walker.left?-1:1,1+(walking?0:breath));
        // The sleeping pose pokes 7 px into the tea pose's cell, so both are cut a little further left.
        c.drawImage(mira,pose%4*362+(pose===9 || pose===10?-12:2),[0,364,730][row],358,[358,359,354][row],-size/2,-size,size,size);
        c.restore();
    }
    if(pose===12 && !calm.matches){
        for(let i=0;i<2;i++){
            const p=(t*.4+i/2)%1;
            c.globalAlpha=.6*(1-p);c.strokeStyle='#eafcff';c.lineWidth=1.5;
            c.beginPath();c.ellipse(S*.44,-S*.05,S*(.02+.1*p),S*(.008+.035*p),0,0,Math.PI*2);c.stroke();
        }
        c.globalAlpha=1;
    }
    if(pose===14 || pose===15){
        for(let i=0;i<4;i++){
            const p=(t*.4+i/4)%1;
            c.globalAlpha=Math.sin(p*Math.PI)*.9;
            icon(14,S*((pose===14?.24:.2)+.16*Math.sin(i*2.4)),-S*((pose===14?.62:.95)+.3*p),S*.07);
        }
        c.globalAlpha=1;
    }
    if(pose===17) notes('♪',S*.2,-S*.8,S);
    if(pose===18 && !calm.matches){
        const p=(t%5)/5;
        if(p<.32){
            const rise=Math.sin(p/.32*Math.PI);
            c.globalAlpha=rise;
            icon(14,size*.1*rise,-size*(.39+.18*rise),size*.092);
            c.globalAlpha=1;
        }
    }
    if(pose===5 || pose===9 || pose===10){
        for(let i=0;i<3;i++){
            const p=(t*.53+i/3)%1;
            c.globalAlpha=1-p;c.fillStyle='#fff5d8';c.font='bold '+size*.09+'px Georgia';
            if(pose===10){c.fillText('z',size*(.21+p*.12),size*(-.55-p*.54));continue;}
            // Steam: a short curl that drifts up and fades.
            const a=size*(.2+p*.05+i*.02),b=size*(-.55-p*.4);
            c.strokeStyle='#fff5d8';c.lineWidth=size*.013;c.lineCap='round';c.beginPath();c.moveTo(a,b);
            c.bezierCurveTo(a+size*.035,b-size*.03,a-size*.035,b-size*.06,a,b-size*.09);c.stroke();
        }
    }
    if(pose===3){
        for(let i=0;i<18;i++){
            const p=(t*1.6+i/18)%1;
            oval((-0.33-p*.15+Math.sin(i*39)*.027)*size,(-.36+p*p*.37)*size,
                .006*size,.013*size,'#bbf4ffd9',.42);
        }
    }
    if(pose===4){
        for(let i=0;i<10;i++){
            const p=(t*.6+i/10)%1;
            c.globalAlpha=.4*(1-p);
            oval(-size*(.28+.22*p),-size*(.04+p*.14*Math.abs(Math.cos(i))),size*p*.08,size*p*.06,'#f7dfb2');
        }
    }
    if(pose===11){
        const p=t*.45%1;
        c.globalAlpha=Math.sin(p*Math.PI);
        icon(13,size*(.27+.1*p),-size*(.49+p*.32),size*.12);
    }
    c.globalAlpha=1;
    if(t-burst<1 && !calm.matches){
        const p=t-burst;c.globalAlpha=1-p;
        for(let i=-1;i<=1;i++) icon(i?14:13,i*size*(.19+p*.25),-size*(.85+p*.42),size*.16);
    }
    c.restore();
    if(pair && !walking && job.pose===9) prop(2,middle,Y+S*.13,S*.46);
    if(stacked){
        const shade=c.createLinearGradient(0,field-58,0,field+40);
        shade.addColorStop(0,'#263b2900');shade.addColorStop(1,'#263b29');
        c.fillStyle=shade;c.fillRect(0,field-58,w,h);
    }
}
