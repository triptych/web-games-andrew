import {items,setInfo,heroes,talents,realms,monsters,bonus,bond,level,maxHP,boss,foeHP,stats,intent,start,fresh,draw,act,advance} from './rules.js';

const $=q=>document.querySelector(q);
const modal=$('dialog');
const saveKey='relicbound-v1';
let s=fresh(), category='all', music, track, silentSave=false;
try { s=JSON.parse(localStorage.getItem(saveKey))||s; } catch { silentSave=true; }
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
const unlocked=()=>Math.min(9,1+Math.floor(s.cleared/7));
const perk=i=>'+'+bond(i)*[1,3,2,2][i%4]+' '+bonus[i%4];

function sound(id) {
  if(!s.sound) return;
  const a=new Audio('../game-085/audio/sfx/'+id+'.mp3');
  a.volume=.45;
  a.play().catch(()=>{});
}
function soundtrack() {
  const tune=realms[area()].music;
  const src=boss(s)?'126/audio/music-boss':tune==='night'?'154/audio/music-story':'085/audio/music/'+tune;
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
document.addEventListener('visibilitychange',()=>{if(music) soundtrack();});

function render() {
  const zone=realms[area()], a=stats(s), [move,power]=intent(s);
  $('header').innerHTML=`<div class="brand">${icon('sun-compass')}Relicbound</div>
    ${coin(s.gold)}
    ${btn('map',icon('treasure-map')+'Map')}
    ${btn('party',img(art('por',heroes[s.hero]))+'Party')}
    ${btn('collection',img(chest)+'Collection')}
    <button class="round" data-key="sound" aria-label="Toggle sound" aria-pressed="${s.sound}" title="Sound ${s.sound?'on':'off'}">♫</button>
    <button class="round" data-key="help" aria-label="How to play">?</button>`;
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
  if(s.phase!=='fight') outcome();
}

function panel(title,body,locked=false) {
  modal.innerHTML=`<div class="modalhead"><h2 id="heading">${title}</h2>${locked?'':btn('close','×','round')}</div><div class="content">${body}</div>`;
  if(!modal.open) modal.showModal();
  modal.querySelector('.content').scrollTop=0;
}
modal.oncancel=e=>{if(s.phase!=='fight') e.preventDefault();};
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
  panel('Party',`<p>Choose a hero and one companion. Switch freely between turns.</p>
    <h3>Heroes · ${unlocked()} / 9</h3><div class="grid">${heroes.map((h,i)=>btn('hero:'+i,img(art('por',h))+name(h)+'<small>'+(i>=unlocked()?'Clear realm '+i:talents[i])+'</small>','tile '+(s.hero===i?'selected':''),i>=unlocked())).join('')}</div>
    <h3>Companions · ${s.cleared} / 70</h3>
    ${s.cleared?'':'Win a battle to befriend your first creature.'}
    <div class="grid">${monsters.slice(0,s.cleared).map((id,i)=>btn('pet:'+i,img(monster(i))+name(id)+'<small>'+perk(i)+'</small>','tile '+(s.pet===i?'selected':''))).join('')}</div>`);
}
function collection(note='') {
  const types=[...new Set(items.map(t=>t.kind))];
  const show=items.map((_,i)=>i).filter(i=>category==='all'||items[i].kind===category);
  panel('Collection',`<p>${s.owned.length} / ${items.length} treasures · ${coin(s.gold)}</p>
    <div class="shop">${btn('chest',img(chest)+'New treasure · 30 gold','bond',s.gold<30||s.owned.length===items.length)}
    ${btn('buy',icon('hi-potion')+'Potion · 15 gold','bond',s.gold<15)}</div>
    <p role="status">${note}</p>
    <p>Collect 3, 6 and 9 of a kind for permanent bonuses.</p>
    <label>Filter <select>${['all',...types].map(k=>`<option value="${k}" ${category===k?'selected':''}>${name(k)}</option>`).join('')}</select></label>
    &nbsp; ${show.filter(i=>s.owned.includes(i)).length} / ${show.length}
    <div class="grid cabinet">${show.sort((a,b)=>Number(s.owned.includes(b))-Number(s.owned.includes(a))).map(i=>s.owned.includes(i)?'<div class="tile">'+treasure(i)+'</div>':'<div class="tile missing"><strong>?</strong>'+items[i].name+'</div>').join('')}</div>`);
}
modal.onchange=e=>{ category=e.target.value; collection(); };
function map() {
  panel('Realm map',`<p>Travel to any open realm. Traveling restarts the selected battle.</p><div class="worlds">${realms.map((r,i)=>btn('go:'+i,img(r.bg)+r.name+'<small>'+(i*7>s.cleared?'Locked':i*7+7<=s.cleared?'Replay':(s.cleared%7)+' / 7')+'</small>','tile '+(area()===i?'selected':''),i*7>s.cleared)).join('')}</div>`);
}
function help() {
  panel('How to play',`<p>Cross ten realms and recover the scattered treasures. Defeat seven creatures in each realm to open the next gate.</p>
    <p><b>Strike</b> builds one focus. <b>Guard</b> blocks the entire hit, counters for ${stats(s).counter} damage and builds two focus. It needs one turn to recharge. Save it for Crush.</p>
    <p><b>Burst</b> spends three focus for ${stats(s).burst} damage. <b>Potions</b> heal without taking a hit. When a foe rests, attack for free.</p>
    <p>Choose a new treasure after each fight. Spend gold in <b>Collection</b> for potions and guaranteed new finds. Change talents in <b>Party</b>. Every three wins earn a level, up to 25.</p>
    <p>Keys: 1–4 for actions, Esc to close menus. ${silentSave?'Storage unavailable. Progress is temporary.':'Progress saves automatically on this device.'}</p>`);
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
  if(!button||button.disabled) return;
  const [key,value]=button.dataset.key.split(':'), i=Number(value);
  let effect='ui-click', redraw=false;
  switch(key) {
    case 'map': map(); break;
    case 'party': party(); break;
    case 'collection': collection(); break;
    case 'help': help(); break;
    case 'close': modal.close(); break;
    case 'sound': s.sound=!s.sound; redraw=true; break;
    case 'hero': s.hero=i; redraw=true; effect='recruit'; break;
    case 'pet': s.pet=i; redraw=true; effect='rally'; break;
    case 'bond': s.pet=s.stage; outcome(); effect='recruit'; break;
    case 'buy': s.gold-=15; s.potions++; collection('Potion added. You have '+s.potions+'.'); effect='ui-coin'; break;
    case 'chest': {
      const [id]=draw(s,1);
      s.gold-=30; s.owned.unshift(id); category=items[id].kind;
      collection('Found '+items[id].name+'!'); effect='rareloot'; break;
    }
    case 'take': advance(s,i); redraw=true; effect='sparklegot'; break;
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
  save(); soundtrack(); sound(effect);
});
document.addEventListener('keydown',e=>{
  if(!modal.open && !e.repeat && /^[1-4]$/.test(e.key)) $('.actions').children[Number(e.key)-1].click();
});
render();
