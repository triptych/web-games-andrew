import {tasks,supplies,icons,upgrades,VERSION} from './config.js';
import {duration,changes,needs,buy} from './sim/game.js';
import {openPuzzles} from './puzzles.js';
export const $=s=>document.querySelector(s);
const icon=i=>`<i class="item" data-icon="${i}" style="--x:${i%4*100/3}%;--y:${Math.floor(i/4)*100/3}%"></i>`;
const tabs=[...document.querySelectorAll('#tabs button:not(#puzzles)')];
let tab=0,timer,previous;
export function toast(msg){
    $('#toast').textContent=msg;$('#toast').hidden=false;
    clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,2800);
}
export function init(g,select,reward){
    $('#journal').innerHTML=icon(7);
    tabs.forEach((b,i)=>b.onclick=()=>{tab=i;render(g);});
    $('#list').onclick=e=>{
        const b=e.target.closest('button');if(b) select(+b.dataset.id);
    };
    $('#auto').onclick=()=>{
        g.auto=!g.auto;
        toast(g.auto?'Mira will choose what comes next.':'Mira will rest after this activity.');
        render(g);
    };
    $('#profile').onclick=()=>show('Mira’s wellbeing',
        needs.map((n,i)=>row([4,14,13][i],['Fullness','Energy','Happiness'][i]+' · '+g[n]+'%',[
            'Stew and pie make hearty meals.','Try a little tea or a long nap.','A book or a cuddle with Maple works wonders.'
        ][i])).join('')+'<p>There’s no losing here. With Auto routine on, Mira looks after herself, too.</p>');
    $('#date').onclick=()=>guide();
    $('#journal').onclick=()=>journal(g);
    $('#puzzles').onclick=()=>openPuzzles(show,icon,reward);
    $('#close').onclick=()=>$('dialog').close();
    $('dialog').onclick=e=>{if(e.target===$('dialog')) $('dialog').close();};
}
export function render(g){
    const id=g.active, t=tasks[id], m=(480+Math.floor(g.clock*3))%1440;
    $('#day').textContent='Day '+g.day;
    $('#time').textContent=(Math.floor(m/60)%12||12)+':'+String(m%60).padStart(2,'0')+(m<720?' AM':' PM');
    $('#progress').style.width=(t?Math.min(100,100*g.progress[id]/duration(g,id)):0)+'%';
    const key=[g.day,id,tab,g.auto,g.completed,g.owned.length,g.rain,m<360||m>=1140,...g.stock].join();
    if(previous===key) return;
    previous=key;
    $('#sun').innerHTML=g.rain?'☂':m<360||m>=1140?'☾':icon(12);
    $('#journal').classList.toggle('ready',upgrades.some((u,i)=>!g.owned.includes(i) && g.stock[3]>=u[3]));
    $('#stock').innerHTML=g.stock.map((n,i)=>`<span title="${supplies[i]}: ${n}" aria-label="${supplies[i]}: ${n}">${icon(icons[i])}${n>=1000?(n/1000).toFixed(1)+'k':n}</span>`).join('');
    $('#mood').textContent=g.energy<35?'Sleepy':g.food<45?'Hungry':g.joy>80?'Happy':'Content';
    $('#bars').innerHTML=needs.map((k,i)=>`<label title="${k}: ${g[k]}%">${icon([4,14,13][i])}<span class="meter"><div style="width:${g[k]}%"></div></span></label>`).join('');
    $('#doing').textContent=t?.doing||'Taking it easy';
    $('#current').innerHTML=icon(t?.icon??7);
    $('#help').disabled=!t;
    $('#auto').setAttribute('aria-checked',g.auto);
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',tab===i));
    const focus=document.activeElement?.dataset.id;
    $('#list').innerHTML=tasks.slice(tab*4,tab*4+4).map((a,i)=>{
        const j=4*tab+i,d=changes(g,j);
        const cost=d.map((v,k)=>v<0?-v+' '+['carrot','berry','log'][k]+(v<-1?'s':''):'').filter(Boolean).join(' · ').replace('berrys','berries');
        const desc=cost || (j<4?'+'+d[j]+' '+supplies[j]:['+18 joy','+20 joy',g.owned.includes(3)?'Full energy':'+62 energy','+15 fullness'][i]);
        return `<button data-id="${j}" class="task ${id===j?'on':''}">${icon(a.icon)}<span><strong>${a.name}</strong><small>${desc}</small></span><em>${duration(g,j)}s</em></button>`;
    }).join('');
    if(focus) $('#list [data-id="'+focus+'"]')?.focus({preventScroll:true});
}
const row=(i,title,text,action='')=>`<div class="row">${icon(i)}<span><b>${title}</b><small>${text}</small></span>${action}</div>`;
export function show(title,html){
    const article=$('article');
    $('#dialog-title').textContent=title;article.innerHTML=html;
    article.scrollTop=0;
    if(!$('dialog').open) $('dialog').showModal();
    return article;
}
function guide(){
    show('Mossbell Cottage',`<p>Welcome to the clearing. I’m Mira, the witch who lives here with Maple. Pull up a chair!</p>
    ${row(0,'Lend a hand','Pick an activity to switch at any time. Unfinished work is kept. Help or tap Mira to save 3 seconds. Tap the garden, cottage door, well, bed, counter or hearth for shortcuts.')}
    ${row(4,'Fill the pantry','Gather carrots, berries and logs for the kitchen. Rain brings an extra carrot.')}
    ${row(14,'Make a home','Each activity earns starlight. Open the journal to buy upgrades and collect memories.')}
    ${row(8,'Slow days','Tap Maple for a cuddle. Auto routine continues for up to 8 hours away. Pause to stop time.')}
    ${row(6,'Play at the cottage','Open Games in the Activities panel to sort pantry treasures or find matching pairs.')}
    <small>v${VERSION} · Original artwork made with OpenAI ImageGen · Synthesized sound</small>`);
}
function journal(g,memories=false){
    const count=g.counts.filter(Boolean).length;
    show('Mira’s journal',row(tasks[g.wish].icon,'Today’s wish · '+tasks[g.wish].name,g.granted?'Fulfilled! +8 starlight':'Finish by 8 AM for 8 extra starlight.')+`<p><button class="green" id="shop">Upgrades</button><button class="green" id="notes">Memories ${count}/12</button></p>`+
        (memories?tasks.map((t,i)=>row(t.icon,t.name,g.counts[i]?t.note:'Complete this activity to fill the page.')).join(''):
        `<p>✦ ${g.stock[3]} · ${g.completed} activities · ${g.wishes} wishes</p>`+upgrades.map(([name,text,art,cost],i)=>row(art,name,text,
        g.owned.includes(i)?'Owned':`<button class="green" data-buy="${i}" ${g.stock[3]<cost?'disabled':''}>✦ ${cost}</button>`)).join('')));
    $('#shop').onclick=()=>journal(g);
    $('#notes').onclick=()=>journal(g,true);
    document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{
        const scroll=$('article').scrollTop;
        if(buy(g,+b.dataset.buy)){render(g);journal(g);$('article').scrollTop=scroll;}
    });
}
export function pause(g,saved){
    show('Paused','<p>Mossbell Cottage · Day '+g.day+'</p><p>'+(saved?'Your cottage is saved.':'Storage unavailable. Keep this tab open to keep progress.')+'</p><button class="green" id="resume">Resume</button><button id="guide">How to play</button>');
    $('#resume').onclick=()=>$('dialog').close();
    $('#guide').onclick=guide;
}
