import {tasks} from '../config.js';
import {advanceWalk,drawWalk} from './walk.js';
const canvas=document.querySelector('canvas'), c=canvas.getContext('2d');
const [forest,room,mira,items,walk]=['forest','room','mira','items','walk'].map(name=>{
    const img=new Image();img.src='art/'+name+'.webp';return img;
});
const calm=matchMedia('(prefers-reduced-motion: reduce)');
let w,h,dpr,stacked,field,side,cat,hero,world,walker,t=0,inside=false,burst=-2;
function resize(){
    walker=null;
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
    for(const [name,target] of [['Mira',hero],['Maple',cat]]){
        if(target && Math.abs(px-target.x)<target.s*.39 && py<target.y && py>target.y-target.s) return name;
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
    if(items.naturalWidth) c.drawImage(items,i%4*313.5+4,Math.floor(i/4)*313.5+4,i===14?279:305,305,x-s/2,y-s,s,s);
}
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
function air(g,night){
    // Lamps keep their painted panes after the cool dusk wash.
    if(!inside && night && forest.naturalWidth){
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
        for(let i=1;i<=6;i++){
            const x=410+i*600/7, y=(inside?44:276)+54*Math.sin(i/7*Math.PI);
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
export function draw(g,dt){
    if(!g.paused && !calm.matches) t+=dt;
    const job=tasks[g.active] || {...tasks[11],pose:8};
    const entering=inside!==job.inside;
    inside=job.inside;
    const phase=(g.clock*3+480)%1440;
    const night=clamp((Math.abs(phase-720)-295)/120,0,1);
    const bg=inside?room:forest;
    const scale=Math.max(w/1672,field/941);
    const W=1672*scale,H=941*scale;
    const left=clamp((w-side)*.54-W*.415,w-W,0),top=Math.min(0,(field-H)*.56);
    world={left,top,W,H};
    c.setTransform(dpr,0,0,dpr,0,0);
    c.fillStyle='#40573a';c.fillRect(0,0,w,h);
    c.save();c.translate(left,top);c.scale(scale,scale);
    if(bg.naturalWidth) c.drawImage(bg,0,0,1672,941);
    c.fillStyle='rgba(255,117,36,'+(.22*Math.sin(night*Math.PI))+')';c.fillRect(0,0,1672,941);
    c.fillStyle='rgba(17,23,69,'+(night*(inside?.39:.69)+(g.rain?.1:0))+')';c.fillRect(0,0,1672,941);
    air(g,night);
    c.restore();
    const S=Math.min(field*.325,(w-side)*.39);
    // Resolve clamping before measuring travel: a cropped phone scene shouldn't
    // keep the feet marching after the character reaches the edge.
    const point=(x,y)=>({
        x:clamp(left+W*x/100,S*.51,w-side-S*.5),
        y:clamp(top+H*y/100,field*.67,stacked?field*.95:Math.min(field*.85,field-80))
    });
    const target=point(job.x,job.y);
    if(entering) walker={...point(44,72),phase:0};
    if(!walker || calm.matches) walker={...target,phase:0,walking:false};
    else if(!g.paused) walker=advanceWalk(walker,target,dt,S);
    const {x:X,y:Y,walking}=walker;
    cat=null;
    if(job.pose!==11){
        const cx=clamp(left+W*(job.x>=49 ? .33 : .555),S*.26,w-side-S*.26);
        const cy=field*(stacked?.91:.80);
        cat={x:cx,y:cy,s:S*.39};
        oval(cat.x,cy-3,S*.18,S*.032,'#34190455');
        icon(8,cat.x,cy+S*.04,S*.38);
    }
    hero={x:X,y:Y,s:S};
    const pose=walking?1:job.pose;
    oval(X,Y-3,S*(pose>=7?.34:.23),S*.05,'#3b260c50');
    c.save();c.translate(X,Y);
    const size=S*(pose>=7?.83:1);
    if(walking && walk.naturalWidth) drawWalk(c,walk,walker,S);
    else if(mira.naturalWidth){
        if(walking && walker.left) c.scale(-1,1);
        const row=Math.floor(pose/4);
        c.drawImage(mira,pose%4*362+2,[0,364,730][row],358,[358,359,354][row],-size/2,-size,size,size);
    }
    if(pose===0 && !calm.matches){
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
            c.fillText(pose===10?'z':'∿',size*(.21+p*.12),size*(-.55-p*.54));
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
    if(stacked){
        const shade=c.createLinearGradient(0,field-58,0,field+40);
        shade.addColorStop(0,'#263b2900');shade.addColorStop(1,'#263b29');
        c.fillStyle=shade;c.fillRect(0,field-58,w,h);
    }
}
