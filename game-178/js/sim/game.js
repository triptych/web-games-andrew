import { tasks,upgrades } from '../config.js';
import { random } from '../rng.js';
import { nextTask } from './bot.js';
export const needs=['food','energy','joy'];
export function newGame(seed=178){
    return {v:1,seed,clock:0,day:1,rain:false,stock:[4,6,3,0],food:80,energy:90,joy:94,
        wish:0,granted:false,wishes:0,auto:true,active:11,progress:tasks.map(()=>0),counts:tasks.map(()=>0),
        cursor:0,owned:[],events:[],completed:0,paused:false};
}
export const duration=(g,id)=>tasks[id].seconds*(g.owned.includes(5)?.75:1);
export function changes(g,id){
    const d=[...tasks[id].delta];
    if(id===0) d[0]+=Number(g.owned.includes(0))+Number(g.rain);
    if(id===1 || id===2) d[id]+=Number(g.owned.includes(1));
    if(g.owned.includes(2) && d[2]<0) d[2]=0;
    if(g.owned.includes(4)) d[3]*=2;
    return d;
}
export function choose(g,id){
    if(!tasks[id] || changes(g,id).some((d,i)=>g.stock[i]+d<0)) return false;
    g.active=id;
    return true;
}
export function buy(g,id){
    if(!upgrades[id] || g.owned.includes(id) || g.stock[3]<upgrades[id][3]) return false;
    g.stock[3]-=upgrades[id][3];
    g.owned.push(id);
    return true;
}
function work(g,seconds){
    const id=g.active;
    if(id===null || g.paused) return;
    g.progress[id]+=seconds;
    if(g.progress[id]<duration(g,id)) return;
    const delta=changes(g,id);
    g.stock=g.stock.map((n,i)=>n+delta[i]);
    needs.forEach((key,i)=>g[key]=Math.min(100,Math.max(0,g[key]+tasks[id].needs[i])));
    if(id===10 && g.owned.includes(3)) g.energy=100;
    g.counts[id]++;
    g.completed++;
    const granted=id===g.wish && !g.granted;
    if(granted){
        g.granted=true;g.wishes++;
        g.stock[3]+=8;delta[3]+=8;
    }
    g.events.push({type:'done',id,delta,granted});
    g.progress[id]=0;
    g.active=g.auto ? nextTask(g) : null;
}
export const help=g=>work(g,3);
export function step(g,dt){
    if(g.paused) return;
    g.clock+=dt;
    if(g.clock>=480){
        g.clock-=480; g.day++; g.rain=random(g)<.28;
        g.wish=(g.wish+1+Math.floor(random(g)*11))%12;g.granted=false;
    }
    if(g.active===null && g.auto) g.active=nextTask(g);
    work(g,dt);
}
export const serialize=(g,stamp)=>JSON.stringify({...g,events:[],stamp});
export function deserialize(raw){
    const g=JSON.parse(raw);
    const validList=(a,n)=>Array.isArray(a) && a.length===n && a.every(x=>Number.isFinite(x) && x>=0);
    if(g?.v!==1 || !validList(g.progress,tasks.length) || !validList(g.counts,tasks.length) ||
        !validList(g.stock,4) || !Array.isArray(g.owned) || !g.owned.every(i=>Number.isInteger(i) && upgrades[i]) ||
        !(g.active===null || (Number.isInteger(g.active) && tasks[g.active])) ||
        !Number.isInteger(g.wish) || !tasks[g.wish] || !Array.isArray(g.events) ||
        ![g.clock,g.stamp,g.day,g.seed,g.cursor,g.completed,g.wishes,...needs.map(k=>g[k])].every(Number.isFinite))
        throw Error('Invalid cottage save');
    g.events=[];
    return g;
}
