import {tasks,upgrades,orders,keepsakes,VISIT,NIGHT} from '../config.js';
import {random} from '../rng.js';
import {nextTask} from './bot.js';
export const needs=['food','energy','joy'];
const DAY=480, WISHES=16;       // wishes are things Mira can do on any day, with or without company
export function newGame(seed=178){
    return {v:1,seed,clock:0,day:1,rain:false,stock:[4,6,3,0],food:80,energy:90,joy:94,
        wish:0,granted:false,wishes:0,auto:true,active:11,progress:tasks.map(()=>0),counts:tasks.map(()=>0),
        cursor:0,owned:[],events:[],completed:0,paused:false,sound:false,...stranger(1)};
}
// Linnea before her first visit: here now, points, visits, things done this visit, the day she comes, letter sent, order.
const stranger=day=>({guest:false,bond:0,visits:0,together:0,visitDay:day,invited:false,order:null,orders:0});
export const duration=(g,id)=>tasks[id].seconds*(g.owned.includes(5)?.75:1);
export const leaves=g=>VISIT[1]+(g.owned.includes(6)?40:0);
export const friendship=g=>keepsakes.filter(k=>g.bond>=k.points).length;
export function changes(g,id){
    const d=[...tasks[id].delta];
    if(id===0) d[0]+=Number(g.owned.includes(0))+Number(g.rain);
    if(id===1 || id===2) d[id]+=Number(g.owned.includes(1));
    if(id===15 && g.owned.includes(7)) d[3]+=9;
    if(id===14 && g.owned.includes(8)) d[3]+=10;
    if(g.owned.includes(2) && d[2]<0) d[2]=0;
    if(g.owned.includes(4)) d[3]*=2;
    return d;
}
// Why an activity can't start now: '' when it can, 'stock', or the moment it waits for.
export function canDo(g,id){
    const {when}=tasks[id];
    if(when==='night' && (g.clock<NIGHT[0] || g.clock>=NIGHT[1])) return 'After dark';
    if(when==='guest' && !g.guest) return 'When she visits';
    if(when==='away' && g.guest) return 'While she’s away';
    if(when==='away' && g.invited) return 'Letter sent';
    return changes(g,id).some((d,i)=>g.stock[i]+d<0) ? 'stock' : '';
}
export function choose(g,id){
    if(!tasks[id] || canDo(g,id)) return false;
    g.active=id;
    return true;
}
export function buy(g,id){
    if(!upgrades[id] || g.owned.includes(id) || g.stock[3]<upgrades[id][3]) return false;
    g.stock[3]-=upgrades[id][3];
    g.owned.push(id);
    return true;
}
function befriend(g,points){
    const before=friendship(g);
    g.bond+=points;
    if(friendship(g)>before) g.events.push({type:'keepsake',id:friendship(g)-1});
}
export const affordOrder=g=>!!g.order && g.order.needs.every((n,i)=>g.stock[i]>=n);
export function sendOrder(g){
    if(!g.guest || g.paused || !affordOrder(g)) return false;
    g.order.needs.forEach((n,i)=>g.stock[i]-=n);
    g.stock[3]+=g.order.pay;
    g.events.push({type:'order',pay:g.order.pay});
    g.order=null;g.orders++;
    befriend(g,3);
    return true;
}
function visit(g){
    if(!g.guest){
        if(g.day<g.visitDay || g.clock<VISIT[0] || g.clock>=VISIT[1]-40) return;
        const id=Math.floor(random(g)*orders.length), size=1+friendship(g);
        const wanted=orders[id].needs.map(n=>n*size);
        g.guest=true;g.visits++;g.together=0;g.invited=false;
        g.order={id,needs:wanted,pay:Math.round(wanted.reduce((a,b)=>a+b)*1.5)+4};
        g.events.push({type:'arrive'});
    }else if((g.clock>=leaves(g) || g.clock<VISIT[0]) && tasks[g.active]?.when!=='guest'){
        // She never walks out on a cup of tea: whatever they are doing together is finished first.
        g.guest=false;g.order=null;
        g.visitDay=g.day+(g.owned.includes(9)?1:2)-Number(g.clock<VISIT[0]);
        g.events.push({type:'leave'});
    }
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
    if(tasks[id].when==='guest') g.together++;
    if(id===19){
        // The letter brings her tomorrow at the latest.
        g.invited=true;g.visitDay=Math.min(g.visitDay,g.day+1);
    }
    if(tasks[id].bond) befriend(g,tasks[id].bond);
    g.progress[id]=0;
    g.active=g.auto ? nextTask(g) : null;
}
export const help=g=>work(g,3);
export function step(g,dt){
    if(g.paused) return;
    g.clock+=dt;
    if(g.clock>=DAY){
        g.clock-=DAY; g.day++; g.rain=random(g)<.28;
        g.wish=(g.wish+1+Math.floor(random(g)*(WISHES-1)))%WISHES;g.granted=false;
    }
    visit(g);
    if(g.active===null && g.auto) g.active=nextTask(g);
    work(g,dt);
}
export const serialize=(g,stamp)=>JSON.stringify({...g,events:[],stamp});
export function deserialize(raw){
    const g=JSON.parse(raw);
    const validList=(a,n)=>Array.isArray(a) && a.length===n && a.every(x=>Number.isFinite(x) && x>=0);
    // Saves from before 1.2.0 know twelve activities and no Linnea. She comes on the next morning she can.
    if(g?.v===1) for(const key of ['progress','counts'])
        if(Array.isArray(g[key]) && g[key].length>=12) while(g[key].length<tasks.length) g[key].push(0);
    if(g?.v===1 && g.bond===undefined) Object.assign(g,stranger(g.day));
    if(g?.v!==1 || !validList(g.progress,tasks.length) || !validList(g.counts,tasks.length) ||
        !validList(g.stock,4) || !Array.isArray(g.owned) || !g.owned.every(i=>Number.isInteger(i) && upgrades[i]) ||
        !(g.active===null || (Number.isInteger(g.active) && tasks[g.active])) ||
        !Number.isInteger(g.wish) || !tasks[g.wish] || !Array.isArray(g.events) ||
        !(g.order===null || (orders[g.order?.id] && validList(g.order.needs,3) && Number.isFinite(g.order.pay))) ||
        ![g.clock,g.stamp,g.day,g.seed,g.cursor,g.completed,g.wishes,g.bond,g.visits,g.together,g.visitDay,g.orders,
            ...needs.map(k=>g[k])].every(Number.isFinite))
        throw Error('Invalid cottage save');
    // Never leave Mira waiting on someone who isn't there.
    if(g.active!==null && tasks[g.active].when==='guest' && !g.guest) g.active=null;
    g.events=[];
    return g;
}
