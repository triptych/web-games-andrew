// Sound. Music and effects are ElevenLabs recordings in audio/ (see dev/audio/README.md); any file that fails
// to load falls back to a short synth tone, so the game is never silent.
//
// Two music loops play through one low-pass filter: `main` while the line runs, `overdrive` while the 3× boost
// lasts. PLACE mode pauses production, so the filter closes and the music drops back while you build.
// The sound button cycles All → Effects only → Off, remembered in localStorage.
const MUSIC=['main','overdrive']
const SFX=['click','select','build','rotate','upgrade','research','sell','deny','bank','fuse','discover','overdrive','charged','order','reboot','mode']
const VOL={click:.45,select:.55,build:.7,rotate:.5,upgrade:.7,research:.7,sell:.6,deny:.5,bank:.22,fuse:.3,discover:.8,overdrive:.85,charged:.6,order:.8,reboot:.8,mode:.45}
// Fallback tones (Hz) for effects that have not loaded.
const TONE={click:440,select:660,build:520,rotate:600,upgrade:880,research:740,sell:392,deny:196,bank:660,fuse:990,discover:1175,overdrive:990,charged:1320,order:1046,reboot:262,mode:494}
const KEY='dotwave.sound',MODES=['all','sfx','off']
// A C-minor pentatonic step per pixel color, so deliveries play a little melody.
const STEP=[0,3,7,10,12,15,17,19]

let ctx,master,musicBus,filter,sfxBus,loaded=false
const buffers={},tracks={},last={}
let mode='all'
try{if(MODES.includes(localStorage.getItem(KEY)))mode=localStorage.getItem(KEY)}catch{}
let want={track:'main',muffled:false}

function load(name){
 return fetch('audio/'+name+'.mp3').then(r=>r.ok?r.arrayBuffer():null).then(b=>b&&ctx.decodeAudioData(b))
  .then(b=>{if(b)buffers[name]=b}).catch(e=>console.warn('audio',name,String(e)))
}
function init(){
 if(ctx||!(window.AudioContext||window.webkitAudioContext))return
 ctx=new (window.AudioContext||window.webkitAudioContext)()
 master=ctx.createGain();master.connect(ctx.destination)
 sfxBus=ctx.createGain();sfxBus.gain.value=.9;sfxBus.connect(master)
 filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=18000;filter.Q.value=.7
 musicBus=ctx.createGain();musicBus.gain.value=0;musicBus.connect(filter).connect(master)
 apply()
 // Effects first: they are small and needed right away. Then the music, smaller track first.
 Promise.all(SFX.map(n=>load('sfx-'+n))).then(()=>load('music-overdrive')).then(()=>load('music-main')).then(()=>{loaded=true;music()})
}
// Browsers start audio only after a gesture; the first tap or key wakes it.
function wake(){
 init()
 if(ctx?.state==='suspended')ctx.resume()
}
for(const e of ['pointerdown','keydown'])addEventListener(e,wake,{capture:true})

function apply(){
 if(!ctx)return
 const t=ctx.currentTime
 sfxBus.gain.setTargetAtTime(mode==='off'?0:.9,t,.02)
 musicBus.gain.setTargetAtTime(mode==='all'?.55:0,t,.3)
}
// The loops are cut so their end runs into their start, but MP3 encoding pads a few ms of silence at both
// ends (more in some browsers' decoders). Loop between the first and last audible samples instead.
function edges(b){
 const d=b.getChannelData(0),n=d.length,q=1e-3
 let a=0,z=n-1
 while(a<n/4&&Math.abs(d[a])<q)a++
 while(z>n*3/4&&Math.abs(d[z])<q)z--
 return [a/b.sampleRate,(z+1)/b.sampleRate]
}
// Start, stop and crossfade the two loops to match `want`.
function music(){
 if(!ctx)return
 const t=ctx.currentTime
 filter.frequency.setTargetAtTime(want.muffled?750:18000,t,want.muffled?.15:.4)
 for(const name of MUSIC){
  const on=mode==='all'&&want.track===name&&buffers['music-'+name]
  let tr=tracks[name]
  if(on&&!tr){
   const src=ctx.createBufferSource(),gain=ctx.createGain()
   const b=buffers['music-'+name],[a,z]=edges(b)
   src.buffer=b;src.loop=true;src.loopStart=a;src.loopEnd=z
   gain.gain.value=0;src.connect(gain).connect(musicBus);src.start(0,a)
   tr=tracks[name]={src,gain}
  }
  if(!tr)continue
  tr.gain.gain.cancelScheduledValues(t);tr.gain.gain.setValueAtTime(tr.gain.gain.value,t)
  tr.gain.gain.linearRampToValueAtTime(on?(name==='overdrive'?.9:1):0,t+(on?.6:1.2))
  // A silent track is stopped after its fade so it does not keep decoding.
  if(!on){
   tr.src.stop(t+1.3);delete tracks[name]
  }
 }
}
export function setMusic(track,muffled){
 if(want.track===track&&want.muffled===muffled)return
 want={track,muffled};if(loaded)music()
}
export function soundMode(){return mode}
export function cycleSound(){
 mode=MODES[(MODES.indexOf(mode)+1)%3]
 try{localStorage.setItem(KEY,mode)}catch{}
 wake();apply();if(loaded)music()
 return mode
}
// Play effect `name`. `step` raises its pitch by that many semitones; repeats within `gap` seconds are dropped.
export function sfx(name,{step=0,gap=.04,vol=1}={}){
 if(mode==='off'||!ctx||ctx.state!=='running')return
 const t=ctx.currentTime
 if(t-(last[name]??-1)<gap)return
 last[name]=t
 const v=ctx.createGain();v.gain.value=(VOL[name]??.6)*vol;v.connect(sfxBus)
 const b=buffers['sfx-'+name]
 if(b){
  const src=ctx.createBufferSource();src.buffer=b
  src.playbackRate.value=2**(step/12)*(1+(Math.random()-.5)*.03)
  src.connect(v);src.start()
 }else{
  const o=ctx.createOscillator()
  o.type='triangle';o.frequency.value=(TONE[name]??660)*2**(step/12)
  v.gain.setValueAtTime(.07*vol,t);v.gain.exponentialRampToValueAtTime(.0001,t+.22)
  o.connect(v);o.start();o.stop(t+.23)
 }
}
// A banked pixel of color c: a pitched pluck, or a sparkle for fused colors.
export function deliver(c){
 if(c>=4)sfx('fuse',{step:STEP[c]-12,gap:.12})
 else sfx('bank',{step:STEP[c]-5,gap:.07})
}
// For dev/browsertest.mjs: what is loaded and playing.
export function audioState(){
 return {ctx:ctx?.state??null,loaded,mode,sfx:SFX.filter(n=>buffers['sfx-'+n]).length,
  music:MUSIC.filter(n=>buffers['music-'+n]).length,playing:Object.keys(tracks),filter:filter?.frequency.value??null}
}
