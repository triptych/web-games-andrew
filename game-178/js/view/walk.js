// Distances in the walk atlas's coordinate system, with the origin at the soles.
const HEIGHT=1170, STEP=355;

// One unit of phase is one footfall. The supporting foot moves back at exactly
// the travel speed. The free foot clears the ground, passes it and sets down.
export function gait(phase){
    function limb(offset){
        const p=(phase+offset)%2;
        const swing=Math.max(0,p-1);
        const lift=Math.sin(Math.PI*swing);
        const tilt=.42*lift*Math.cos(Math.PI*swing);
        return {
            x:STEP*(p<=1 ? .5-p : swing-.5-Math.sin(2*Math.PI*swing)/Math.PI),
            // Roll off the toe and land heel-first without sinking the sole.
            lift:72*lift*lift+(tilt>0 ? 155 : -45)*Math.sin(tilt),
            tilt,
            arm:.13+.52*Math.cos(Math.PI*p)
        };
    }
    return {near:limb(0),far:limb(1),rise:24*Math.sin(Math.PI*phase)**2};
}

export function advanceWalk(from,to,dt,size){
    const dx=to.x-from.x,dy=to.y-from.y;
    const distance=Math.hypot(dx,dy);
    const stride=size*STEP/HEIGHT;
    const travel=Math.min(distance,dt*stride*2.15);
    if(travel>=distance) return {...to,phase:0,walking:false};
    const fraction=travel/distance;
    return {
        x:from.x+dx*fraction,y:from.y+dy*fraction,
        phase:(from.phase+travel/stride)%2,walking:true,left:dx<0
    };
}

export function drawWalk(c,atlas,walker,size){
    const {near,far,rise}=gait(walker.phase);
    const scale=size/HEIGHT;
    c.save();
    c.scale(walker.left ? -scale : scale,scale);
    function leg(foot){
        c.save();
        c.translate(foot.x,-foot.lift);
        c.rotate(foot.tilt);
        c.drawImage(atlas,900,820,250,304,-67,-300,250,304);
        c.restore();
    }
    function arm(shoulder,angle){
        c.save();
        c.translate(shoulder,-710-rise);
        c.rotate(angle);
        c.drawImage(atlas,890,205,200,400,-88,-78,200,400);
        c.restore();
    }
    // Far limbs sit behind the apron; the near sleeve covers its shoulder seam.
    c.save();
    c.filter='brightness(82%)';
    leg(far);
    arm(108,far.arm);
    c.restore();
    leg(near);
    c.drawImage(atlas,90,90,670,1040,-380,-1190-rise,670,1040);
    arm(-35,near.arm);
    c.restore();
}
