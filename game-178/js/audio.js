let ctx,out,index=0;
function bell(f,delay=0,volume=.045,length=1.6){
    if(!ctx || !out.gain.value || document.hidden) return;
    const osc=ctx.createOscillator(),amp=ctx.createGain(),at=ctx.currentTime+delay;
    osc.frequency.value=f;osc.connect(amp).connect(out);
    amp.gain.setValueAtTime(0,at);
    amp.gain.linearRampToValueAtTime(volume,at+.035);
    amp.gain.exponentialRampToValueAtTime(.0001,at+length);
    osc.start(at);osc.stop(at+length);
}
function birdsong(){
    // Two short rising whistles with a softer answer.
    for(const [delay,hz] of [[0,1700],[.16,2050],[.55,1560]]){
        const o=ctx.createOscillator(),a=ctx.createGain(),now=ctx.currentTime+delay;
        o.connect(a).connect(out);
        o.frequency.setValueAtTime(hz,now);
        o.frequency.exponentialRampToValueAtTime(hz*1.26,now+.085);
        o.frequency.linearRampToValueAtTime(hz*.94,now+.15);
        a.gain.setValueAtTime(0,now);
        a.gain.linearRampToValueAtTime(.009,now+.04);
        a.gain.exponentialRampToValueAtTime(.0001,now+.18);
        o.start(now);o.stop(now+.19);
    }
}
export function toggle(g){
    if(!ctx){
        ctx=new AudioContext();out=ctx.createGain();out.gain.value=0;out.connect(ctx.destination);
        setInterval(()=>{
            if(document.hidden || !out.gain.value || g.paused) return;
            if(index%16===7 && g.clock<210 && !g.rain) birdsong();
            const root=[196,164.81,130.81,146.83][Math.floor(index/4)%4];
            if(index%4===0){bell(root,0,.034,4);bell(root*1.5,.1,.025,3);}
            bell(root*[2,3,4,3,2,4,3,2][index++%8],0,.02,2.7);
        },1050);
    }
    ctx.resume();out.gain.value=out.gain.value?0:1;chime();return !!out.gain.value;
}
export function chime(){bell(659);bell(988,.12);}
export function tap(){bell(523,0,.035,.46);}
