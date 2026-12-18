import {STEP,OFFLINE,tasks,supplies} from './config.js';
import {newGame,step,help,choose,changes} from './sim/game.js';
import {draw,hit,sparkle} from './view/view.js';
import {save,load} from './save.js';
import {bind} from './input.js';
import {init,render,toast,pause,$} from './ui.js';
import * as audio from './audio.js';
import {setupCloudSave} from '../../lib/core/cloud-ui.js';
import {SAVE_KEY,VERSION} from './config.js';

const g=load() || newGame(), seen={};
const params=new URLSearchParams(location.search);
const debug=params.has('debug'), speed=debug?Math.min(100,Math.max(1,+params.get('fast')||1)):1;
let last=Date.now(),bank=0,savedAt=0;
function persist(){
    savedAt=Date.now();
    return save(g,savedAt);
}
function advance(seconds){
    if(g.paused) return;
    bank+=Math.min(seconds,OFFLINE);
    while(bank>=STEP){step(g,STEP);bank-=STEP;}
    for(const e of g.events) seen[e.type]=(seen[e.type]||0)+1;
    if(g.events.length){
        const {delta,id,granted}=g.events.at(-1);
        const reward=delta.map((d,i)=>d>0?'+'+d+' '+supplies[i]:'').filter(Boolean).join(' · ');
        toast(seconds>=60?'While away: '+g.events.length+' activities completed':(granted?'Wish fulfilled':tasks[id].name)+' · '+reward);
        if(seconds<60){audio.chime();sparkle();}
        g.events.length=0;
        persist();
    }
    render(g);
}
function select(id){
    if(g.paused) return;
    if(!choose(g,id)){
        toast('Needed: '+changes(g,id).map((n,i)=>n+g.stock[i]<0?-n+' '+supplies[i]:'').filter(Boolean).join(', '));
        return;
    }
    audio.tap();render(g);persist();
}
function assist(){
    if(g.paused || g.active===null) return;
    help(g);audio.tap();sparkle();advance(0);
}
function stop(){
    g.paused=true;pause(g,persist());
}
function sound(on){
    const b=$('#sound');
    b.innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9h4l5-5v16l-5-5H3Z"/><path d="'+(on?'M16 8q4 4 0 8m3-11q7 7 0 14':'M16 10l5 5m0-5-5 5')+'"/></svg>';
    b.title=on?'Mute music and sound':'Play music and sound';
    b.setAttribute('aria-pressed',on);
}
init(g,select,delta=>{
    g.stock=g.stock.map((n,i)=>n+delta[i]);
    render(g);
    sparkle();
    persist();
});
bind(stop,assist,hit,select);
$('#help').onclick=assist;
$('#pause').onclick=stop;
$('#sound').onclick=()=>sound(audio.toggle(g));
sound(false);
$('dialog').onclose=()=>{g.paused=false;last=Date.now();persist();};
document.addEventListener('click',()=>{if(!document.hidden) persist();});
window.addEventListener('pagehide',persist);
document.addEventListener('visibilitychange',()=>{
    if(document.hidden){persist();last=Date.now();}
    else tick();
});
// ☁️ Cloud Save (lib/core/cloud-ui.js): one sign-in for every game on the site; this game's rows are 'game-178'.
// The save changes as the day runs, so `poll` uploads it now and then (at most every two and a half minutes).
const cloudUI=setupCloudSave({game:'game-178',keys:SAVE_KEY,version:VERSION,flush:persist,poll:true,
    summary:s=>s&&s.day?'Day '+s.day:'Mira\u2019s cottage'});
$('#cloud').onclick=()=>cloudUI.open();
function tick(){
    const now=Date.now(),dt=Math.max(0,(now-last)/1000);
    last=now;
    if(!g.paused && (!$('dialog').open || dt>1)){
        if(bank+dt*speed>=STEP) advance(dt*speed);
        else bank+=dt*speed;
    }
    if(now-savedAt>5000) persist();
    draw(g,Math.min(dt,.08));
}
function loop(){
    if(!document.hidden) tick();
    requestAnimationFrame(loop);
}
if(debug) window.__mc={g,seen,ff:advance,autoplay:on=>g.auto=on,start:seed=>{
    Object.assign(g,newGame(seed));bank=0;render(g);
}};
advance(Math.max(0,(last-(g.stamp||last))/1000));
render(g);
if(g.paused) stop();
loop();
