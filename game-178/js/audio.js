let ctx,out,index=0,on=false,music,track,next=0;
const FADE=2.5;       // the track's end and its own beginning overlap this long, so the loop has no gap
function bell(f,delay=0,volume=.045,length=1.6){
    if(!ctx || !on || document.hidden) return;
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
// Two copies of the track take turns, each fading in over the other's last bars.
function loop(){
    if(!track || ctx.currentTime<next-1) return;
    const source=ctx.createBufferSource(),amp=ctx.createGain(),at=Math.max(ctx.currentTime+.05,next),end=at+track.duration;
    source.buffer=track;source.connect(amp).connect(music);
    amp.gain.setValueAtTime(0,at);amp.gain.linearRampToValueAtTime(1,at+FADE);
    amp.gain.setValueAtTime(1,end-FADE);amp.gain.linearRampToValueAtTime(0,end);
    source.start(at);next=end-FADE;
}
function open(g){
    ctx=new AudioContext();out=ctx.createGain();out.gain.value=0;out.connect(ctx.destination);
    music=ctx.createGain();music.gain.value=0;music.connect(out);
    fetch('audio/cottage.mp3').then(r=>{if(!r.ok) throw Error(r.status);return r.arrayBuffer();})
        .then(b=>ctx.decodeAudioData(b)).then(b=>{track=b;}).catch(()=>{});      // the bells below play on without it
    setInterval(()=>{
        if(document.hidden || !on) return;
        // Quieter at night, and under the pause menu.
        music.gain.setTargetAtTime(g.paused?.12:g.clock>270?.26:.42,ctx.currentTime,.8);
        loop();
        if(g.paused) return;
        if(index%16===7 && g.clock<210 && !g.rain) birdsong();
        if(!track){
            const root=[196,164.81,130.81,146.83][Math.floor(index/4)%4];
            if(index%4===0){bell(root,0,.034,4);bell(root*1.5,.1,.025,3);}
            bell(root*[2,3,4,3,2,4,3,2][index%8],0,.02,2.7);
        }
        index++;
    },1050);
}
export function set(value,g){
    if(on===value) return;
    if(!ctx) open(g);
    on=value;
    if(on) ctx.resume();
    out.gain.setTargetAtTime(on?1:0,ctx.currentTime,.05);
    if(on) chime();
}
export function chime(){bell(659);bell(988,.12);}
export function tap(){bell(523,0,.035,.46);}
export function note(f){bell(f,0,.09,1.1);}
// Linnea's three notes, for her coming and her keepsakes.
export function greet(){bell(784,0,.05);bell(988,.16,.05);bell(1319,.32,.05,2.2);}
