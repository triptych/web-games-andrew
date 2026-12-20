import { ITEM_ROWS } from '../game-154/js/sim/data/items.js';

export const items = ITEM_ROWS.map(([id,name,kind,,,rarity]) => ({id,name,kind,rarity}));
const sets = {
  weapon:'Strike', gem:'Burst', jewel:'Burst', book:'Burst',
  wear:'Counter', tool:'Counter', potion:'Potion', food:'Recovery',
  home:'Recovery', nature:'Potion', toy:'Gold', relic:'Gold'
};
export function setInfo(s,kind) {
  const count=s.owned.filter(i=>items[i].kind===kind).length;
  const rank=Math.min(3,Math.floor(count/3));
  return {count,rank,bonus:sets[kind]};
}
function collectionPower(s) {
  const power={Strike:0,Burst:0,Counter:0,Potion:0,Recovery:0,Gold:0};
  for(const kind of Object.keys(sets)) {
    const {rank,bonus}=setInfo(s,kind);
    power[bonus]+=rank;
  }
  return power;
}
export const heroes = ['arin','lyra','pip','brakka','mira','grimble','nyx','thorne','sylas'];
export const talents = ['+2 Strike','+6 Burst','+5 recovery','+4 counter','+10 Potion','+5 gold','+3 Strike','+6 counter','+10 Burst'];
export const realms = [
  ['Lanternwood','deepwood','meadow','moss_slime puffcap gnawer_rat mandrake goblin_scrapper thorn_dryad motherbloom'],
  ['Briar Basin','garden','mire','mire_toad flytrap dusk_bat bog_lurker basilisk grubnak hydra'],
  ['Crystal Hollow','grotto','star','shard_wisp quartz_mole kobold_miner crystal_spider geode_tortoise gargoyle vitreous_wyrm'],
  ['The Lost Archive','library','night','living_tome quill_imp ink_shade skeleton_scholar wax_wraith grand_mimic archivist'],
  ['Clockfall','clockwork','desert','gear_spider brass_owl cog_hound clock_soldier sentinel_orb siege_automaton colossus'],
  ['Ashen Forge','forge','ember','fire_imp cinder_hound magma_salamander forge_wight furnace_ogre slag_golem ignivar'],
  ['Winterglass','frost','frost','frost_wolf ice_wraith snow_yeti rime_harpy frozen_knight glacier_troll hrimgard'],
  ['Stormwatch','roost','meadow','sky_drake griffon storm_elemental thunderbird storm_drake seraph_sentinel celestine'],
  ['The Hollow Gate','crypt','mire','hellhound horned_fiend pit_warden demon_knight void_spawn void_eye malgrath'],
  ['Starfall Reach','void','star','star_jelly nebula_moth starlight_stag orrery astral_sentinel eclipse_knight aurelion']
].map(([name,bg,music,pack],i)=>({name,music,pack:pack.split(' '),
  bg:'../game-'+([0,3,7,8,9].includes(i)?'167/art/stages/':'126/art/bg/')+bg+'.webp'}));

export const monsters = realms.flatMap(r=>r.pack);
export const bonus = ['Strike','Burst','Counter','Recovery'];
export const bond = n => n%7===6 ? 3 : 2;
export const level = s => Math.min(25,1+Math.floor(s.wins/3));
export const maxHP = s => 60+4*(level(s)-1);
export const boss = s => s.stage%7===6;
export const foeHP = s => 34+Math.floor(s.stage*1.65)+(boss(s)?22+Math.floor(s.stage/2):0);
export function stats(s) {
  const lv=level(s), h=s.hero;
  const extra=collectionPower(s);
  const boost=i=>s.pet>=0 && s.pet%4===i ? bond(s.pet):0;
  return {
    hit:8+lv+(h===0?2:h===6?3:0)+boost(0)+extra.Strike,
    burst:22+lv*2+(h===1?6:h===8?10:0)+boost(1)*3+extra.Burst,
    counter:4+Math.floor(lv/2)+(h===3?4:h===7?6:0)+boost(2)*2+extra.Counter,
    heal:22+lv+(h===4?10:0)+extra.Potion,
    recovery:12+lv+(h===2?5:0)+boost(3)*2+extra.Recovery,
    gold:extra.Gold
  };
}
export function intent(s) {
  const power=6+Math.floor(s.stage*.42)+(boss(s)?3:0);
  const pattern=boss(s)?[1,0,3,1,2]:[[0,1,2,3],[3,0,1,2],[1,2,0,3,0],[0,3,2,1]][s.stage%4];
  const phase=pattern[s.turn%pattern.length];
  return [['Attack',power],['Crush',power*2],['Rest',0],['Quick hit',Math.ceil(power*.75)]][phase];
}
export function start(s,stage) {
  Object.assign(s,{stage,turn:0,focus:1,guarded:false,offers:[],message:'',phase:'fight'});
  s.enemy=foeHP(s);
}
export function fresh() {
  const s={hero:0,pet:-1,wins:0,hp:60,gold:0,potions:3,owned:[],cleared:0,sound:true};
  start(s,0);
  return s;
}

// Draw without replacement, even when the cabinet is nearly full.
export function draw(s,count) {
  const pool=items.map((_,i)=>i).filter(i=>!s.owned.includes(i));
  const result=[];
  while(pool.length && result.length<count) result.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
  return result;
}
export function act(s,key) {
  if(s.phase!=='fight') return;
  const [move,power]=intent(s), a=stats(s);
  let damage=0, taken=power, healed=0;
  if(key==='strike') {
    damage=a.hit;
    s.focus=Math.min(3,s.focus+1);
  } else if(key==='guard' && power && !s.guarded) {
    damage=a.counter;
    taken=0;
    s.focus=Math.min(3,s.focus+2);
  } else if(key==='burst' && s.focus===3) {
    damage=a.burst;
    s.focus=0;
  } else if(key==='potion' && s.potions && s.hp<maxHP(s)) {
    healed=Math.min(maxHP(s)-s.hp,a.heal);
    s.hp+=healed;
    s.potions--;
    taken=0;
  } else return;
  s.guarded=key==='guard';
  s.enemy=Math.max(0,s.enemy-damage);
  s.turn++;
  if(!s.enemy) {
    taken=0;
    s.first=s.stage===s.cleared;
    if(s.first) s.cleared++;
    s.wins++;
    s.reward=(boss(s)?40:12)+(s.hero===5?5:0)+a.gold;
    s.gold+=s.reward;
    s.offers=draw(s,boss(s)?5:3);
    s.phase='loot';
  } else {
    s.hp=Math.max(0,s.hp-taken);
    if(!s.hp) s.phase='lost';
    s.message=healed?'Restored '+healed+' HP. No damage taken.':
      key==='guard'?'Blocked '+power+' damage and countered for '+damage+'!':
      'You dealt '+damage+' damage. '+(taken?move+' hit for '+taken+'.':'Your foe rested.');
  }
  return {damage,taken,healed};
}
export function advance(s,pick) {
  if(s.phase!=='loot'||(s.offers.length && !s.offers.includes(pick))) return;
  if(s.offers.length) s.owned.push(pick);
  if(boss(s)) {
    s.hp=maxHP(s);
    s.potions=Math.max(3,s.potions);
  } else s.hp=Math.min(maxHP(s),s.hp+stats(s).recovery);
  const end=s.stage===monsters.length-1;
  start(s,end?0:s.stage+1);
  if(end) s.phase='complete';
}
