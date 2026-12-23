import {tasks,supplies,icons,upgrades,orders,keepsakes,chat,VERSION} from './config.js';
import {duration,changes,needs,buy,canDo,friendship,affordOrder,sendOrder,leaves} from './sim/game.js';
import {openPuzzles} from './puzzles.js';
export const $=s=>document.querySelector(s);
const icon=i=>`<i class="item${i>15?' two':''}" data-icon="${i}" style="--x:${i%4*100/3}%;--y:${Math.floor(i%16/4)*100/3}%"></i>`;
const tabs=[...document.querySelectorAll('#tabs button:not(#puzzles)')];
let tab=0,timer=0,previous;
const queue=[];
// Messages wait their turn, so "Linnea has gone home" can't wipe out a reward. A new `now` message jumps the queue.
export function toast(msg,now=true){
    if(now && queue.length<2) queue.length=0;
    queue.push(msg);
    if(queue.length>3) queue.splice(0,queue.length-3);
    if(now || !timer) next();
}
function next(){
    clearTimeout(timer);
    const msg=queue.shift();
    timer=msg?setTimeout(next,queue.length?1900:2800):0;
    $('#toast').hidden=!msg;
    if(msg) $('#toast').textContent=msg;
}
let sent=()=>{};
export function init(g,select,reward,onOrder){
    sent=onOrder;
    $('#journal').innerHTML=icon(7);
    document.querySelectorAll('#tabs button').forEach(b=>b.innerHTML=icon(+b.dataset.art)+'<span>'+b.textContent+'</span>');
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
    const waits=tasks.slice(tab*4,tab*4+4).map((a,i)=>canDo(g,tab*4+i));
    const key=[g.day,id,tab,g.auto,g.completed,g.owned.length,g.rain,m<360||m>=1140,g.guest,!!g.order,...waits,...g.stock].join();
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
    tabs[4].classList.toggle('here',g.guest);
    tabs[4].setAttribute('aria-label',g.guest?'Linnea, visiting now':'Linnea');
    const focus=document.activeElement?.dataset.id;
    $('#list').innerHTML=tasks.slice(tab*4,tab*4+4).map((a,i)=>{
        const j=4*tab+i,d=changes(g,j);
        const cost=d.map((v,k)=>v<0?`<span title="${supplies[k]}">${-v}${icon(icons[k])}</span>`:'').join('');
        const words=d.map((v,k)=>v<0?-v+' '+supplies[k]:'').filter(Boolean).join(', ');
        const wait=waits[i]==='stock'?'':waits[i];
        const gain=j<4?'+'+d[j]+' '+supplies[j]:j===10?(g.owned.includes(3)?'Full energy':'+62 energy'):j===8 || j===9?'+'+a.needs[2]+' joy'
            :j===11?'+15 fullness':'+'+d[3]+' starlight';
        const desc=wait || cost || gain;
        return `<button data-id="${j}" aria-label="${a.name}, ${wait || (words?'needs '+words:gain)}, ${duration(g,j)} seconds" class="task ${id===j?'on':''} ${wait && id!==j?'waits':''}">${icon(a.icon)}<span><strong>${a.name}</strong><small>${wait || !cost?'':'<span class="uses">Uses</span> '}${desc}</small></span><em>${duration(g,j)}s</em></button>`;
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
    ${row(28,'Linnea comes to visit','Mira’s friend in blue walks over every other morning and stays until evening. Have tea, picnic or play music together, and pack the baskets her neighbours ask for. Write to her to see her sooner.')}
    ${row(8,'Slow days','Tap Maple for a cuddle. Auto routine continues for up to 8 hours away. Pause to stop time.')}
    ${row(6,'Play at the cottage','Open Games in the Activities panel to sort pantry treasures, find matching pairs or ring the moss bells.')}
    <small>v${VERSION} · Artwork made with OpenAI ImageGen and fal · Music by ElevenLabs</small>`);
}
function journal(g,memories=false){
    const count=g.counts.filter(Boolean).length;
    show('Mira’s journal',row(tasks[g.wish].icon,'Today’s wish · '+tasks[g.wish].name,g.granted?'Fulfilled! +8 starlight':'Finish by 8 AM for 8 extra starlight.')+`<p><button class="green" id="shop">Upgrades</button><button class="green" id="notes">Memories ${count}/${tasks.length}</button><button class="green" id="linnea">Linnea</button></p>`+
        (memories?tasks.map((t,i)=>row(t.icon,t.name,g.counts[i]?t.note:'Complete this activity to fill the page.')).join(''):
        `<p>✦ ${g.stock[3]} · ${g.completed} activities · ${g.wishes} wishes</p>`+upgrades.map(([name,text,art,cost],i)=>row(art,name,text,
        g.owned.includes(i)?'Owned':`<button class="green" data-buy="${i}" ${g.stock[3]<cost?'disabled':''}>✦ ${cost}</button>`)).join('')));
    $('#shop').onclick=()=>journal(g);
    $('#notes').onclick=()=>journal(g,true);
    $('#linnea').onclick=()=>friend(g);
    document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{
        const scroll=$('article').scrollTop;
        if(buy(g,+b.dataset.buy)){render(g);journal(g);$('article').scrollTop=scroll;}
    });
}
// Linnea's page: where she is, the basket a neighbour has asked for, and the keepsakes of the friendship so far.
export function friend(g){
    const level=friendship(g),goal=keepsakes[level],from=level?keepsakes[level-1].points:0;
    const days=g.visitDay-g.day,o=g.order,who=o && orders[o.id];
    const where=g.guest?'Here until '+(leaves(g)>230?'9:30':'7:30')+' this evening.'
        :days<=0?'On her way this morning.':days===1?'She will be here tomorrow morning.':'She will be here in '+days+' days.';
    const basket=o?`<div class="basket"><b>${who.who}</b><small>would love ${who.what}.</small><p>${o.needs.map((n,i)=>n?
        `<span class="${g.stock[i]<n?'short':''}">${icon(icons[i])}${Math.min(g.stock[i],n)}/${n}</span>`:'').join('')}</p>
        <button class="green" id="send" ${affordOrder(g)?'':'disabled'}>Send the basket · ✦ ${o.pay}</button></div>`
        :`<p>${g.guest?'Her satchel is packed. Nobody else needs a thing today.':'When she visits, she brings an order from a neighbour. A full basket earns starlight and friendship.'}</p>`;
    show('Linnea',`<div class="friend"><i class="portrait" role="img" aria-label="Linnea, a girl with a black bob in a blue dress and capelet"></i><span><b>${g.guest?'“'+chat[(g.visits+g.day)%chat.length]+'”':'Letter carrier of the deep forest'}</b><small>${where}</small></span></div>
    ${basket}
    <div class="bond">${icon(28)}<span><b>${goal?'Friendship '+level+' of '+keepsakes.length:'Best of friends'}</b><span class="meter"><div style="width:${goal?100*(g.bond-from)/(goal.points-from):100}%"></div></span><small>${goal?(goal.points-g.bond)+' more until her next keepsake':'Every keepsake is yours.'}</small></span></div>
    `+keepsakes.map((k,i)=>i<level?row(k.icon,k.name,k.story):'').reverse().join(''));
    if($('#send')) $('#send').onclick=()=>{if(sendOrder(g)){sent();friend(g);}};
}
export function pause(g,saved){
    show('Paused','<p>Mossbell Cottage · Day '+g.day+'</p><p>'+(saved?'Your cottage is saved.':'Storage unavailable. Keep this tab open to keep progress.')+'</p><button class="green" id="resume">Resume</button><button id="guide">How to play</button>');
    $('#resume').onclick=()=>$('dialog').close();
    $('#guide').onclick=guide;
}
