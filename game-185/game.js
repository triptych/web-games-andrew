import {items,setInfo,heroes,talents,realms,monsters,bonus,bond,level,maxHP,boss,foeHP,stats,intent,start,fresh,upgrade,draw,act,advance,
  gain,buildings,buildCost,buildGate,realmsCleared,townSize,townTitle,price,canBuild,build,hearts,heartPerk,morning,newDay,unlockedHeroes,talk} from './rules.js';
import {talks,quiet} from './story.js';

const $=q=>document.querySelector(q);
const modal=$('#menu'), night=$('#night'), burst=$('#burst');
const saveKey='relicbound-v1';
const title=$('#title'), opening=$('#opening'), movie=$('#opening video');
let returning=false, enterAfterMovie=false;
let s=fresh(), page='all', shelf='all', vn=null, music, track, silentSave=false;
try {
  const saved=JSON.parse(localStorage.getItem(saveKey));
  if(saved) { s=upgrade(saved); returning=true; }
} catch { silentSave=true; }
const save=()=>{try { localStorage.setItem(saveKey,JSON.stringify(s)); } catch { silentSave=true; }};
const area=()=>Math.floor(s.stage/7);
const name=id=>id.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
const item=id=>'../game-154/art/items/'+id+'.webp';
const art=(type,id)=>'../game-126/art/'+type+'/'+id+'.webp';
const monster=i=>art('mon',monsters[i]);
const img=(src,cls='')=>`<img class="${cls}" src="${src}" alt="" draggable="false">`;
const icon=id=>img(item(id));
const chest='../game-154/art/chest-3.webp';
const coin=n=>`<span class="coin">${icon('crown-coin')}${n}</span>`;
const btn=(key,label,cls='',disabled=false)=>`<button class="${cls}" data-key="${key}" ${disabled?'disabled':''}>${label}</button>`;
const unlocked=()=>unlockedHeroes(s);
const por=i=>art('por',heroes[i]);
const heartRow=i=>`<span class="hearts" aria-label="${hearts(s,i)} of 5 hearts">${'♥'.repeat(hearts(s,i))}<span>${'♥'.repeat(5-hearts(s,i))}</span></span>`;
const place=id=>art('bg',id);
const perk=i=>'+'+bond(i)*[1,3,2,2][i%4]+' '+bonus[i%4];

function sound(id) {
  if(!s.sound) return;
  const a=new Audio('../game-085/audio/sfx/'+id+'.mp3');
  a.volume=.45;
  a.play().catch(()=>{});
}
function soundtrack() {
  const tune=realms[area()].music;
  const src=night.open?'154/audio/music-story':boss(s)?'126/audio/music-boss':tune==='night'?'154/audio/music-story':'085/audio/music/'+tune;
  if(track!==src) {
    music?.pause();
    track=src;
    music=new Audio('../game-'+src+'.mp3');
    music.loop=true;
    music.volume=.19;
  }
  if(s.sound && !document.hidden) music.play().catch(()=>{});
  else music.pause();
}
document.addEventListener('visibilitychange',()=>{
  if(!opening.hidden) {
    if(document.hidden) movie.pause();
    else movie.play().catch(movieFailed);
    return;
  }
  if(!title.hidden) return;
  if(music) soundtrack();
  if(!document.hidden && !modal.open && !night.open && s.phase==='fight' && newDay(s)) dawn(false);
});

function header() {
  $('header').innerHTML=`<div class="brand">${icon('sun-compass')}Relicbound</div>
    ${coin(s.gold)}
    ${btn('map',icon('treasure-map')+'Map')}
    ${btn('town',icon('brass-lantern')+'Town')}
    ${btn('party',img(art('por',heroes[s.hero]))+'Party')}
    ${btn('collection',img(chest)+'Collection'+(s.unseen.length?`<span class="badge" aria-label="${s.unseen.length} new">${s.unseen.length}</span>`:''))}
    <button class="round" data-key="sound" aria-label="Toggle sound" aria-pressed="${s.sound}" title="Sound ${s.sound?'on':'off'}">♫</button>
    <button class="round" data-key="help" aria-label="How to play">?</button>`;
}
function render() {
  const zone=realms[area()], a=stats(s), [move,power]=intent(s);
  header();
  const field=$('#field');
  field.style.backgroundImage='url('+zone.bg+')';
  function fighter(left) {
    const hp=left?s.hp:s.enemy, max=left?maxHP(s):foeHP(s);
    const id=left?heroes[s.hero]:monsters[s.stage];
    return `<div class="fighter ${left?'hero':'foe'}">
      <div class="plate">
        <div class="identity">${name(id)} <small>${left?'Lv. '+level(s):boss(s)?'Boss':'Lv. '+(1+Math.floor(s.stage/3))}</small></div>
        <div class="bar"><div style="width:${100*hp/max}%"></div><b>${hp} / ${max}</b></div>
        ${left?`<div class="focus">${[1,2,3].map(i=>`<i class="${s.focus>=i?'lit':''}"></i>`).join('')} Focus</div>`:
        `<div class="intent">${power?img('../game-157/assets/art/icons/blade.webp'):''}${move} ${power||''}</div>`}
      </div>
      <div class="actor">${img(left?art('hero',id+(s.cleared>=35?'-evo':'')):monster(s.stage),'sprite')}
      ${left && s.pet>=0?img(monster(s.pet),'pet'):''}</div>
    </div>`;
  }
  field.innerHTML=`<div class="place"><small>Realm ${area()+1} &nbsp; / &nbsp; 10</small>
    <h1>${zone.name}</h1>
    <div class="route" aria-label="Battle ${s.stage%7+1} of 7">${Array.from({length:7},(_,i)=>i===6?icon('tiny-crown'):`<i class="${i<s.stage%7?'done':i===s.stage%7?'current':''}"></i>`).join('')}</div></div>
    ${fighter(true)}${fighter(false)}`;
  const action=(id,src,title,hint,off)=>btn(id,`${img(src)}<span>${title}<small>${hint}</small></span>`,id,off);
  $('#deck').innerHTML=`<div role="status">${s.message||'Your turn. Choose an action.'}</div>
    <div class="actions">
    ${action('strike','../game-157/assets/art/icons/blade.webp','Strike',a.hit+' damage · +1 focus')}
    ${action('guard','../game-134/art/icons/shield.webp','Guard',!power?'Foe resting':s.guarded?'Cooling down':'Block & counter · +2',!power||s.guarded)}
    ${action('burst',item('star-wand'),'Burst',s.focus===3?a.burst+' damage':'Needs 3 focus',s.focus<3)}
    ${action('potion',item('hi-potion'),'Potion ×'+s.potions,'Heal '+a.heal+' HP',!s.potions||s.hp===maxHP(s))}
    </div>`;
  if(s.phase!=='fight' && !night.open) outcome();
}

function panel(title,body,locked=false) {
  modal.innerHTML=`<div class="modalhead"><h2 id="heading">${title}</h2>${locked?'':btn('close','×','round')}</div><div class="content">${body}</div>`;
  if(!modal.open) modal.showModal();
  modal.querySelector('.content').scrollTop=0;
}
modal.oncancel=e=>{if(s.phase!=='fight') e.preventDefault();};
night.oncancel=e=>e.preventDefault();
modal.onclose=()=>{ if(!modal.open) header(); };
const rarity=['Common','Uncommon','Rare','Epic','Legendary'];
function treasure(i) {
  const t=items[i];
  const {count,rank,bonus}=setInfo(s,t.kind);
  const progress=rank===3?'Max':(count%3)+'/3';
  return `${icon(t.id)}<b>${t.name}</b><small class="r${t.rarity}">${rarity[t.rarity]}</small><small>${name(t.kind)} · ${progress}<br>${bonus} +${rank}</small>`;
}
function outcome() {
  if(s.phase==='lost') return panel('A narrow escape',`<p>Your party carried you back to camp. Your collection is safe.</p>${btn('retry','Rest & retry','primary')}`,true);
  if(s.phase==='complete') return panel('The gates are open',`${img('../game-154/art/chest-5-open.webp','prize')}<p>All ten realms are safe. You befriended all 70 creatures and found ${s.owned.length} of ${items.length} treasures. Visit any realm to finish your collection.</p>${btn('again','Explore again','primary')}`,true);
  const newHero=s.first && boss(s) && s.cleared<=56;
  panel(boss(s)?'Realm cleared!':'Victory!',`
    <p>${coin('+'+s.reward)} &nbsp; ${s.first?name(monsters[s.stage])+' joined your party!':'Another trail secured.'}</p>
    ${newHero?'<p>'+name(heroes[unlocked()-1])+' unlocked in Party!</p>':''}
    ${s.first && s.cleared===35?'<p>All heroes have evolved!</p>':''}
    ${s.first?btn('bond',img(monster(s.stage))+(s.pet===s.stage?'Traveling together':'Bring along')+' · '+perk(s.stage),'bond',s.pet===s.stage):''}
    <h3>${s.offers.length?'Choose a treasure':'Treasury complete!'}</h3>
    <div class="hint">Every three of a kind adds +1 to its bonus, up to +3.</div><div class="choices">${s.offers.map(i=>btn('take:'+i,treasure(i),'tile')).join('')}</div>
    ${s.offers.length?'':btn('take:-1','Continue','primary')}
    <p>${boss(s)?'Full recovery and potion refill':('Recover up to '+stats(s).recovery+' HP')} · ${s.owned.length} / ${items.length} collected</p>`,true);
}
function party() {
  panel('Party',`<p>Choose a hero and one companion. Switch freely between turns. Hearts from evening talks strengthen a hero's talent while they lead.</p>
    <h3>Heroes · ${unlocked()} / 9</h3><div class="grid">${heroes.map((h,i)=>btn('hero:'+i,img(por(i))+name(h)+'<small>'+(i>=unlocked()?'Clear realm '+i:talents[i]+'<br>'+heartRow(i))+'</small>','tile '+(s.hero===i?'selected':''),i>=unlocked())).join('')}</div>
    <h3>Companions · ${s.cleared} / 70</h3>
    ${s.cleared?'':'Win a battle to befriend your first creature.'}
    <div class="grid">${monsters.slice(0,s.cleared).map((id,i)=>btn('pet:'+i,img(monster(i))+name(id)+'<small>'+perk(i)+'</small>','tile '+(s.pet===i?'selected':''))).join('')}</div>`);
}
const kinds=[...new Set(items.map(t=>t.kind))];
function slot(i) {
  const t=items[i], have=s.owned.includes(i), no=`<span class="no">#${String(i+1).padStart(3,'0')}</span>`;
  const pic=`<img class="${have?'':'shade'}" src="${item(t.id)}" alt="" draggable="false" loading="lazy">`;
  return have?
    `<div class="slot r${t.rarity}${s.unseen.includes(i)?' new':''}">${no}${pic}<b>${t.name}</b><small class="r${t.rarity}">${rarity[t.rarity]}</small></div>`:
    `<div class="slot missing">${no}${pic}<b>${t.name}</b><small>Still to find</small></div>`;
}
function collection(note='') {
  const all=items.map((_,i)=>i), found=list=>list.filter(i=>s.owned.includes(i)).length;
  const onPage=all.filter(i=>page==='all'||items[i].kind===page);
  const shown=onPage.filter(i=>shelf==='all'||(shelf==='owned')===s.owned.includes(i));
  const pct=Math.floor(100*s.owned.length/items.length);
  function tab(kind) {
    const list=kind==='all'?all:all.filter(i=>items[i].kind===kind);
    return btn('page:'+kind,(kind==='all'?img(chest):icon(items[list[0]].id))+`<span>${kind==='all'?'All':name(kind)}<small>${found(list)}/${list.length}</small></span>`,
      'tab'+(page===kind?' selected':'')+(found(list)===list.length?' full':''));
  }
  let set='';
  if(page!=='all') {
    const {count,rank,bonus}=setInfo(s,page);
    set=`<p class="pagehead"><b>${name(page)}</b> · ${bonus} +${rank} · ${rank<3?`next +1 at ${count} / ${(rank+1)*3} found`:'set bonus complete'}</p>`;
  }
  panel('Collection book',`<div class="meter" role="img" aria-label="${pct}% complete"><div style="width:${pct}%"></div><b>${s.owned.length} / ${items.length} treasures · ${pct}%</b></div>
    <div class="rarities">${rarity.map((r,k)=>{ const list=all.filter(i=>items[i].rarity===k); return `<span class="r${k}">${r} ${found(list)}/${list.length}</span>`; }).join('')}</div>
    <div class="shop">${btn('chest',img(chest)+'New treasure · '+price(s,30)+' gold','bond',s.gold<price(s,30)||s.owned.length===items.length)}
    ${btn('buy',icon('hi-potion')+'Potion · '+price(s,15)+' gold','bond',s.gold<price(s,15))}</div>
    <p role="status">${note||coin(s.gold)+' to spend. Collect 3, 6 and 9 of a kind for permanent bonuses.'}</p>
    <nav class="tabs" aria-label="Book pages">${['all',...kinds].map(tab).join('')}</nav>
    ${set}
    <div class="shelf" role="group" aria-label="Show">${[['all','All',onPage.length],['owned','Found',found(onPage)],['missing','Still to find',onPage.length-found(onPage)]]
      .map(([k,label,n])=>btn('shelf:'+k,label+' · '+n,shelf===k?'selected':'')).join('')}</div>
    <div class="grid book">${shown.map(slot).join('')||'<p>Nothing on this shelf.</p>'}</div>`);
  // "New" ribbons show once.
  s.unseen=s.unseen.filter(i=>!shown.includes(i));
}
function town(note='') {
  const lots=buildings.map(b=>{
    const lv=s.town[b.id], gate=buildGate[lv];
    const label=lv===3?'Fully upgraded':realmsCleared(s)<gate?'Opens after realm '+gate:(lv?'Upgrade':'Build')+' · '+buildCost[lv]+' gold';
    return `<div class="lot${lv?'':' empty'}">
      <div class="lotart">${img(place(b.art))}<span class="stars" aria-label="Level ${lv} of 3">${'★'.repeat(lv)}<span>${'★'.repeat(3-lv)}</span></span></div>
      <b>${b.name}</b><small>Per level: ${b.passive}</small><small class="sun">☀ ${b.morning}</small>
      ${btn('build:'+b.id,label,'bond',!canBuild(s,b.id))}</div>`;
  }).join('');
  panel('Hearthstead',`<div class="banner" style="background-image:url(${place('town')})"><b>${townTitle(s)} of Hearthstead</b><small>Day ${s.day} · ${townSize(s)} / ${buildings.length*3} upgrades</small></div>
    <p>Invest gold to grow the town. Every level adds its bonus in battle and pays out each morning. Morning comes after an evening at the inn, and the first time you play each day.</p>
    <p role="status">${note||coin(s.gold)+' to invest.'}</p>
    ${s.nights?btn('evening',img(place('tavern-night'))+'Spend the evening at the inn','bond'):''}
    <div class="grid town">${lots}</div>`);
}

// Evenings: a visual novel scene at the inn after each realm is cleared.
function stage(body) {
  night.innerHTML=`<div class="vn" style="background-image:url(${place('tavern-night')})">${body}</div>`;
  if(!night.open) night.showModal();
  night.querySelector('.next,.reply,.friend')?.focus();
}
function evening() {
  modal.close();
  vn=null;
  const friends=heroes.slice(0,unlocked()).map((h,i)=>{
    const untold=s.talks[i]<talks[h].length;
    return btn('talk:'+i,img(por(i))+`<b>${name(h)}</b>${heartRow(i)}<small>${untold?'New talk':'Quiet evening'}</small>`,'friend'+(untold?' untold':''));
  }).join('');
  stage(`<div class="evening"><h2>Evening at the Frothy Mug</h2><p>The realm gate is sealed and the party is safe. Who will you sit with tonight?</p>
    <div class="friends">${friends}</div>${btn('sleep','Turn in early','early')}</div>`);
  soundtrack();
}
function converse(i) {
  const h=heroes[i], scene=talks[h][s.talks[i]];
  vn={hero:i,at:0,lines:scene?[...scene.lines]:[[null,quiet[h][s.talks[i]%quiet[h].length]]],choices:scene?.choices,done:false};
  if(!scene) finish(2);
  line();
}
function finish(points,reply) {
  const i=vn.hero, up=talk(s,i,points), who=name(heroes[i]);
  vn.done=true;
  if(reply) vn.lines.push([null,reply]);
  vn.lines.push([null,`<span class="gain">${who} · affinity +${points} ${heartRow(i)}${up?`<br>A new heart! ${heartPerk(i)} while ${who} leads.`:''}</span>`]);
  return up;
}
function line() {
  const i=vn.hero, [who,text]=vn.lines[vn.at], last=vn.at===vn.lines.length-1;
  const next=!last?btn('next','Continue','next'):
    !vn.done?`<div class="replies">${vn.choices.map(([say],j)=>btn('say:'+j,`<kbd>${j+1}</kbd>${say}`,'reply')).join('')}</div>`:
    btn('sleep','Sleep until morning','next');
  stage(`<div class="talk">${img(por(i),'face'+(vn.at?'':' enter')+(who==='you'?' listening':''))}
    <div class="box">${who?`<div class="speaker">${who==='you'?'You':name(heroes[i])}</div>`:''}
    <p class="${who?'':'aside'}">${text}</p>${next}</div></div>`);
}
function sleep() {
  if(!vn) s.nights=Math.max(0,s.nights-1);
  vn=null;
  night.close();
  dawn(true);
}

// Mornings: each building pays out once per level.
function dawn(always) {
  const got=morning(s);
  if(!got.length && !always) return save();
  const rows=[], from={smithy:'The Smithy forged',guild:'Guild scouts found'}, flowers={};
  for(const g of got) {
    if(g.kind==='gold') rows.push([icon('coin-pouch'),'+'+g.amount+' gold from rent and trade']);
    if(g.kind==='potion') rows.push([icon('hi-potion'),g.amount?'The Temple brewed '+g.amount+' potion'+(g.amount>1?'s':''):'The Temple\'s shelf is full (9 potions)']);
    if(g.kind==='study') rows.push([icon('quill-and-inkwell'),'+'+g.amount+' experience from the Library · Lv. '+level(s)]);
    if(g.kind==='treasure') rows.push([icon(items[g.item].id),from[g.from]+' <b>'+items[g.item].name+'</b>!']);
    if(g.kind==='heart') flowers[g.hero]=(flowers[g.hero]||0)+1;
  }
  for(const [i,n] of Object.entries(flowers)) rows.push([img(por(i)),name(heroes[i])+' loved the Garden flowers · affinity +'+n]);
  panel('Morning · Day '+s.day,`<div class="banner" style="background-image:url(${place('town')})"><b>Good morning, Hearthstead</b><small>${townTitle(s)} · ${townSize(s)} / ${buildings.length*3} upgrades</small></div>
    <ul class="haul">${rows.map(([pic,text])=>`<li>${pic}<span>${text}</span></li>`).join('')||'<li><span>A quiet morning. Build in <b>Town</b> to earn rewards each morning.</span></li>'}</ul>
    ${btn('day','Start the day','primary')}`,true);
  reveal(got.filter(g=>g.kind==='treasure').map(g=>g.item));
  save();
  soundtrack();
  sound('arrive');
}

// New treasures pop in over a spinning starburst, one at a time. An open modal dialog
// makes the rest of the page inert, so the burst plays inside whichever one is open.
let revealing=Promise.resolve(), skip=null;
function reveal(list) {
  for(const i of list) revealing=revealing.then(()=>new Promise(done=>{
    const t=items[i];
    (modal.open?modal:night.open?night:document.body).append(burst);
    burst.innerHTML=`<div class="rays"></div><div class="reward">${img(item(t.id))}<em>New treasure!</em><b>${t.name}</b><small class="r${t.rarity}">${rarity[t.rarity]} · ${name(t.kind)}</small></div>`;
    if(burst.showPopover) burst.showPopover(); else burst.classList.add('open');
    sound('rareloot');
    const timer=setTimeout(()=>skip(),1900);
    skip=()=>{
      clearTimeout(timer);
      skip=null;
      if(burst.hidePopover) burst.hidePopover(); else burst.classList.remove('open');
      document.body.append(burst);
      done();
    };
  }));
  return revealing;
}
burst.addEventListener('click',()=>skip?.());
function map() {
  panel('Realm map',`<p>Travel to any open realm. Traveling restarts the selected battle.</p><div class="worlds">${realms.map((r,i)=>btn('go:'+i,img(r.bg)+r.name+'<small>'+(i*7>s.cleared?'Locked':i*7+7<=s.cleared?'Replay':(s.cleared%7)+' / 7')+'</small>','tile '+(area()===i?'selected':''),i*7>s.cleared)).join('')}</div>`);
}
function help() {
  panel('How to play',`<p>Cross ten realms and recover the scattered treasures. Defeat seven creatures in each realm to open the next gate.</p>
    <p><b>Strike</b> builds one focus. <b>Guard</b> blocks the entire hit, counters for ${stats(s).counter} damage and builds two focus. It needs one turn to recharge. Save it for Crush.</p>
    <p><b>Burst</b> spends three focus for ${stats(s).burst} damage. <b>Potions</b> heal without taking a hit. When a foe rests, attack for free.</p>
    <p>Choose a new treasure after each fight. The <b>Collection</b> book shows what you have found and what is still out there. Spend gold there for potions and guaranteed new finds. Change talents in <b>Party</b>. Every three wins earn a level, up to 25.</p>
    <p>Invest gold in <b>Town</b>. Each building adds a bonus in battle and pays out each morning: gold, potions, experience, treasures or a hero's affinity.</p>
    <p>After you clear a realm, spend the evening at the inn with a hero. Reply well to earn affinity. Every three affinity is a heart that strengthens that hero's talent.</p>
    <p>Keys: 1–4 for actions and replies, Esc to close menus. ${silentSave?'Storage unavailable. Progress is temporary.':'Progress saves automatically on this device.'}</p>`);
}
function animate(result) {
  for(const [side,amount] of [['hero',result.healed||-result.taken],['foe',-result.damage]]) {
    const el=$('.'+side+' .actor');
    if(amount) {
      el.insertAdjacentHTML('beforeend','<strong class="float">'+(amount>0?'+':'')+amount+'</strong>');
      el.classList.add('hurt');
    } else el.classList.add('lunge');
  }
}

document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button?.dataset.key||button.disabled) return;
  const [key,value]=button.dataset.key.split(':'), i=Number(value);
  if(!opening.hidden) {
    if(key==='skip') finishOpening();
    return;
  }
  if(!title.hidden) {
    if(key==='guide') help();
    if(key==='close') modal.close();
    if(key==='watch') playOpening(false);
    if(key==='start') {
      if(returning || matchMedia('(prefers-reduced-motion: reduce)').matches) enterGame();
      else playOpening(true);
    }
    return;
  }
  let effect='ui-click', redraw=false;
  switch(key) {
    case 'map': map(); break;
    case 'town': town(); break;
    case 'party': party(); break;
    case 'collection': collection(); break;
    case 'help': help(); break;
    case 'close': modal.close(); break;
    case 'day': redraw=true; break;
    case 'sound': s.sound=!s.sound; redraw=true; break;
    case 'hero': s.hero=i; redraw=true; effect='recruit'; break;
    case 'pet': s.pet=i; redraw=true; effect='rally'; break;
    case 'bond': s.pet=s.stage; outcome(); effect='recruit'; break;
    case 'page': page=value; shelf='all'; collection(); break;
    case 'shelf': shelf=value; collection(); break;
    case 'buy': s.gold-=price(s,15); s.potions++; collection('Potion added. You have '+s.potions+'.'); effect='ui-coin'; break;
    case 'chest': {
      const [id]=draw(s,1);
      s.gold-=price(s,30); gain(s,id); page=items[id].kind; shelf='all';
      collection('Found '+items[id].name+'!'); reveal([id]); effect=null; break;
    }
    case 'build': {
      const b=buildings.find(b=>b.id===value);
      build(s,value);
      town(b.name+' is now level '+s.town[value]+'. '+b.passive+' per level.'); effect='upgrade'; break;
    }
    case 'evening': evening(); effect='camp'; break;
    case 'talk': converse(i); effect='ui-open'; break;
    case 'next': vn.at++; line(); effect='ui-tick'; break;
    case 'say': {
      const [,points,reply]=vn.choices[i];
      const up=finish(points,reply);
      vn.at++; line();
      effect=up?'levelup':points===3?'sparkle':'ui-tick'; break;
    }
    case 'sleep': sleep(); effect=null; break;
    case 'take':
      advance(s,i); redraw=true; effect=null;
      reveal(i>=0?[i]:[]).then(()=>{ if(s.nights) { evening(); sound('camp'); } });
      break;
    case 'again': start(s,0); redraw=true; break;
    case 'retry': s.hp=maxHP(s); start(s,s.stage); redraw=true; break;
    case 'go': start(s,Math.floor(s.cleared/7)===i?s.cleared:i*7); redraw=true; break;
    default: {
      const result=act(s,key);
      if(!result) return;
      effect=s.phase==='loot'?'win':s.phase==='lost'?'lose':{strike:'hit-foe',guard:'smith',burst:'crit',potion:'heal'}[key];
      render(); animate(result);
    }
  }
  if(redraw) {modal.close(); render();}
  save(); soundtrack();
  if(effect) sound(effect);
});
document.addEventListener('keydown',e=>{
  if(!opening.hidden) {
    if(e.key==='Escape') finishOpening();
    return;
  }
  if(!title.hidden) return;
  if(skip) {
    if(['Escape','Enter',' '].includes(e.key)) { e.preventDefault(); skip(); }
    return;
  }
  if(e.repeat || !/^[1-4]$/.test(e.key)) return;
  if(night.open) night.querySelectorAll('.reply')[Number(e.key)-1]?.click();
  else if(!modal.open) $('.actions').children[Number(e.key)-1].click();
});
function enterGame() {
  title.hidden=true;
  render();
  save();
  for(const src of [place('tavern-night'),place('town'),...heroes.map((_,i)=>por(i))]) new Image().src=src;
  if(s.nights) evening();
  else if(s.phase==='fight' && newDay(s)) dawn(false);
  soundtrack();
}
function playOpening(enter) {
  enterAfterMovie=enter;
  title.hidden=true;
  opening.hidden=false;
  opening.querySelector('button').focus();
  movie.muted=!s.sound;
  movie.currentTime=0;
  movie.play().catch(movieFailed);
}
function movieFailed(error) {
  if(error.name!=='AbortError') finishOpening();
}
function finishOpening() {
  if(opening.hidden) return;
  movie.pause();
  opening.hidden=true;
  if(enterAfterMovie) enterGame();
  else {
    title.hidden=false;
    $('#title [data-key="start"]').focus();
  }
}
movie.addEventListener('ended',finishOpening);
movie.addEventListener('error',finishOpening);
if(returning) $('#title [data-key="start"]').textContent='Continue';
