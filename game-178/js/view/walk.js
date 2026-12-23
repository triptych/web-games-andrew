// A jointed walk made from painted parts. Lengths are for a figure 1170 units tall with its soles at 0, facing right.
const HEIGHT=1170;
export const STEP=355;                 // the ground covered by one footfall
const STANCE=1.2, HEEL=-37, BALL=96, ANKLE=-75, HIP=-565, BONE=278;
const LAND=-.38, PUSH=.88;             // how far the toes point up on landing, and the heel at push-off (radians)
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const lerp=(a,b,t)=>a+(b-a)*t;

// One foot, p steps after its heel touches down (a full cycle is 2). While it stands it moves back exactly as fast
// as the body moves on: the heel lands, the sole rolls flat, the heel lifts and the ball of the foot pushes off.
export function foot(p){
    p=(p%2+2)%2;
    if(p<STANCE){
        const x=STEP*(STANCE/2-p);
        if(p<.2) return {x,lift:0,pitch:LAND*(1-smooth(p/.2)),pivot:HEEL,toe:null,down:true};
        const pitch=PUSH*smooth((p-.6)/(STANCE-.6));
        return {x,lift:0,pitch,pivot:BALL,toe:0,down:true};
    }
    const s=(p-STANCE)/(2-STANCE), v=-(2-STANCE), a=STANCE/2;
    // Leaves and meets the ground at the ground's own speed, so there is no kick or skid.
    const x=STEP*((2*s**3-3*s*s+1)*-a+(s**3-2*s*s+s)*v+(3*s*s-2*s**3)*a+(s**3-s*s)*v);
    const pitch=lerp(PUSH,LAND,smooth(s*1.08));
    return {x,lift:58*Math.sin(Math.PI*s),pitch,pivot:lerp(BALL,HEEL,smooth(s)),toe:pitch>0?pitch*Math.min(1,s*2):null,down:false};
}
export function gait(phase){
    // Lowest as a heel lands, highest as the free leg passes. The arms swing against the legs.
    const rise=15-15*Math.cos(2*Math.PI*(phase-.12));
    const arm=p=>.1+.44*Math.cos(Math.PI*(p-.1));
    return {near:{...foot(phase),arm:arm(phase)},far:{...foot(phase+1),arm:arm(phase+1)},rise};
}
export function advanceWalk(from,to,dt,size){
    const dx=to.x-from.x,dy=to.y-from.y;
    const distance=Math.hypot(dx,dy);
    const stride=size*STEP/HEIGHT;
    const travel=Math.min(distance,dt*stride*2);
    if(travel>=distance) return {...to,phase:0,walking:false};
    const fraction=travel/distance;
    return {
        x:from.x+dx*fraction,y:from.y+dy*fraction,
        phase:(from.phase+travel/stride)%2,walking:true,left:dx<0
    };
}

// Where each part sits in its sheet: a rectangle and the point in it that is the joint, in the sheet's own pixels.
export const RIGS={
    mira:{tall:1170,size:1,hem:203,back:0,body:[90,90,670,1040],at:[-380,-1190],arm:[890,205,200,400],shoulder:[88,78],
        far:[108,-710],near:[-35,-710],foot:[967,1118],leg:[915,836,220,286],ankle:[965,1046]},
    linnea:{tall:962,size:.89,hem:266,back:-30,body:[175,140,420,776],at:[-206,-970],arm:[750,182,134,305],shoulder:[42,48],
        far:[28,-572],near:[-24,-566],foot:[787,914],leg:[745,682,182,234],ankle:[787,842]}
};
const baked=new Map();
// The boot is cut once into shaft, foot and toe, with a round overlap at each joint so no gap opens when it bends.
function parts(img,rig){
    let made=baked.get(img);
    if(made) return made;
    const u=rig.tall/HEIGHT, [lx,ly,lw,lh]=rig.leg, [fx,fy]=rig.foot, [ax,ay]=rig.ankle, ball=fx+BALL*u, r=50*u;
    const shin=130*u;       // the painted shin is short, so its cut end is drawn on upwards under the skirt
    function cut(shade,path){
        const v=document.createElement('canvas');v.width=lw;v.height=lh+shin;
        const c=v.getContext('2d');
        c.translate(-lx,shin-ly);
        c.save();c.beginPath();path(c);c.clip();
        c.drawImage(img,lx,ly,lw,lh,lx,ly,lw,lh);
        c.drawImage(img,lx,ly+14,lw,8,lx,ly-shin,lw,shin+16);
        c.restore();
        if(shade){c.globalCompositeOperation='source-atop';c.fillStyle='#4a1c1c3d';c.fillRect(lx,ly-shin,lw,lh+shin);}
        return v;
    }
    const top=ly-shin, end=ly+lh;
    function whole(rect,shade){
        const v=document.createElement('canvas');v.width=rect[2];v.height=rect[3];
        const c=v.getContext('2d');c.drawImage(img,...rect,0,0,rect[2],rect[3]);
        if(shade){c.globalCompositeOperation='source-atop';c.fillStyle='#4a1c1c3d';c.fillRect(0,0,rect[2],rect[3]);}
        return v;
    }
    const layer=shade=>({
        shaft:cut(shade,c=>{c.rect(lx,top,lw,ay-top);c.arc(ax,ay,r,0,Math.PI*2);}),
        foot:cut(shade,c=>{c.rect(lx,ay,ball+4*u-lx,end-ay);c.moveTo(ax+r,ay);c.arc(ax,ay,r,0,Math.PI*2);}),
        toe:cut(shade,c=>c.rect(ball-9*u,ay-20*u,lx+lw,end)),
        arm:whole(rig.arm,shade)
    });
    made={near:layer(false),far:layer(true),origin:[lx,top]};
    baked.set(img,made);
    return made;
}
// The ankle of a foot, and the lean of the shin above it, bending the knee forwards.
export function joints(f,rise){
    const turn=(x,y)=>[f.x+f.pivot+(x-f.pivot)*Math.cos(f.pitch)-y*Math.sin(f.pitch),
        -f.lift+(x-f.pivot)*Math.sin(f.pitch)+y*Math.cos(f.pitch)];
    const ankle=turn(-2,ANKLE), hip=[0,HIP-rise];
    const dx=hip[0]-ankle[0],dy=hip[1]-ankle[1],d=Math.min(Math.hypot(dx,dy),BONE*2-.01);
    const bend=Math.acos(d/2/BONE);
    // Seen from the ankle, the hip is at this lean; the knee is that much further forward.
    return {ankle,lean:Math.atan2(dx,-dy)+bend,ball:turn(BALL,0)};
}
export function drawWalk(c,img,name,walker,size){
    const rig=RIGS[name],{near,far,rise}=gait(walker.phase),made=parts(img,rig);
    const u=rig.tall/HEIGHT,scale=size*rig.size/rig.tall,[ox,oy]=made.origin;
    c.save();
    c.scale(walker.left?-scale:scale,scale);
    function put(part,x,y,angle,px,py){
        c.save();c.translate((x+rig.back)*u,y*u);c.rotate(angle);c.drawImage(part,ox-px,oy-py);c.restore();
    }
    function leg(f,layer){
        const {ankle,lean,ball}=joints(f,rise);
        const bx=rig.foot[0]+BALL*u,by=rig.foot[1];
        put(layer.toe,...ball,f.toe===null?f.pitch:f.toe,bx,by);
        put(layer.foot,...ball,f.pitch,bx,by);
        put(layer.shaft,...ankle,lean,...rig.ankle);
    }
    function arm([x,y],angle,layer){
        c.save();c.translate(x,y-rise*u);c.rotate(angle);c.drawImage(layer.arm,-rig.shoulder[0],-rig.shoulder[1]);c.restore();
    }
    arm(rig.far,far.arm,made.far);
    // Knees bend forwards, so the legs are only shown from just above the hem down.
    c.save();c.beginPath();c.rect(-600,-(rig.hem+rise)*u,1200,rig.tall);c.clip();
    leg(far,made.far);
    leg(near,made.near);
    c.restore();
    c.drawImage(img,...rig.body,rig.at[0],rig.at[1]-rise*u,rig.body[2],rig.body[3]);
    arm(rig.near,near.arm,made.near);
    c.restore();
}
