// Many screens in one browser, a contact sheet for looking at. node game-193/dev/tour.mjs [names,comma] [w h] [touch]
import { chromium } from 'playwright';
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), [only = '', w = '1280', h = '760', touch = ''] = process.argv.slice(2), t = touch === 'touch', tag = w + 'x' + h;
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });
const RICH = `const G=iv.start(3,{name:'Ren'}); for(const k in G.res)G.res[k]=900; for(const s of ['shrine','garden','forge','mill','scribe','wood','dojo','grove'])G.stations[s]={lvl:s=='forge'?9:s=='mill'?5:4,perks:[],helper:null}; for(let r=1;r<5;r++)G.regions[r]={done:1,echo:0}; for(const c in G.comp){G.comp[c].joined=true;G.comp[c].bond=12;} G.party=['mei','killa']; G.spirits={kappa:1,kasa:2,cusith:1,yeti:1,nian:1}; G.bank.h=14; G.stations.garden.helper='kappa'; G.hero.level=22; G.hero.resolve=30; G.hero.compassion=30; G.hero.skills.willow={rank:3,tech:null}; G.hero.skills.phoenix={rank:1,tech:null}; for(const f of ['kappa','kasa','wisp','nian','leshy','cusith','siren'])G.seen[f]={met:1,slain:1,freed:1}; G.boons={nian:'free'}; G.hero.insights=['i1a'];`;
const S = {
    self: `${RICH} iv.go(); iv.home.self('rise')`, strokes: `${RICH} iv.go(); iv.home.self('strokes')`, path: `${RICH} iv.go(); iv.home.self('path')`, friends: `${RICH} iv.go(); iv.home.friends()`, beasts: `${RICH} iv.go(); iv.home.beasts()`, map: `${RICH} iv.go(); iv.home.map()`,
    forge: `${RICH} iv.go(); iv.home.station('forge')`, scribe: `${RICH} iv.go(); iv.home.station('scribe')`, dojo: `${RICH} iv.go(); iv.home.station('dojo')`,
    pick: `${RICH} iv.do({t:'setout',region:3}); G.J.at={y:0,i:0}; G.J.chosen=[0]; G.J.pick=['fourstroke','tinder','gifts']; G.J.marks=['lampoil']; iv.go()`, event: `${RICH} iv.do({t:'setout',region:3}); G.J.at={y:0,i:0}; G.J.chosen=[0]; G.J.event='baba'; iv.go()`, shop: `${RICH} iv.do({t:'setout',region:3}); G.J.at={y:0,i:0}; G.J.chosen=[0]; G.J.shop={items:[{k:'mark',id:'gravity',cost:80},{k:'heal',cost:20},{k:'page',n:2,cost:40},{k:'story',cost:30}]}; iv.go()`,
    fate: `${RICH} iv.do({t:'setout',region:6===6?5:5}); G.J.at={y:0,i:0}; G.J.chosen=[0]; G.J.fate='fenrir'; iv.go()`, end: `${RICH} iv.do({t:'setout',region:1}); G.J.at={y:0,i:0}; G.J.chosen=[0]; G.J.fate='void2'; G.hero.resolveAll=50; G.hero.compassionAll=60; iv.go()`,
    talk: `iv.start(3); iv.G.flags={}; iv.go()`, camp: `${RICH} G.camp={region:2,won:true,joined:[],got:{karma:220,timber:12},talked:null}; iv.go()`, answer: `${RICH} G.comp.idris.bond=40; G.camp={region:2,won:true,joined:[],got:{},talked:null}; iv.go(); iv.do({t:'sit',id:'idris'}); iv.camp.page=2; iv.camp.render()`,
    cine2: `iv.cine.start(()=>{}); await sleep(3500)`, cine5: `iv.cine.start(()=>{}); iv.cine.i=3; iv.cine.next(); await sleep(3500)`, wedding: `${RICH} G.ending='middle'; G.comp.shiori.bond=44; iv.go(); iv.do({t:'wed',id:'shiori'}); iv.show.next(); await sleep(500)`, ending: `${RICH} iv.show.ending('healer',()=>{}); await sleep(600)`,
    voidf: `${RICH} G.hero.level=36; for(let r=5;r<7;r++)G.regions[r]={done:1,echo:0}; G.party=['shiori','idris']; G.hero.compassionAll=99; iv.do({t:'setout',region:7}); G.J.path=[[{k:'boss',seed:1,to:[]}]]; iv.do({t:'go',i:0}); G.B.units.find(u=>u.side==='e').hp=1; iv.stage.skip(); iv.do({t:'act',u:'p0',s:'basic',to:'e0'}); iv.stage.skip(); await sleep(9000)`,
    orochi: `${RICH} G.hero.level=30; G.hero.resolveAll=99; G.party=['sunniva','oye']; iv.do({t:'setout',region:3}); G.B=null; G.J.path=[[{k:'fight',seed:1,to:[]}]]; iv.do({t:'go',i:0}); await sleep(200); G.B=null; const B=await import('/game-193/js/sim/battle.js'); B.startBattle(G,{kind:'boss',list:['orochi'],lvl:30,bg:'6'}); iv.flush(); await sleep(3500); iv.bui.refresh()`,
};
const names = only ? only.split(',') : Object.keys(S), b = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
async function run(n) {
    const p = await (await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: t, isMobile: t })).newPage();
    p.on('console', (m) => { if (['error'].includes(m.type())) console.log(n, `[${m.type()}]`, m.text(), m.location().url); }); p.on('pageerror', (e) => console.log(n, '[pageerror]', e.stack.slice(0, 500)));
    await p.goto(`http://127.0.0.1:8193/game-193/index.html?debug=1`); await p.waitForFunction(() => window.__iv); await p.evaluate(`(async () => { const iv = window.__iv, sleep = (ms) => new Promise((r) => setTimeout(r, ms)); ${S[n]} })()`).catch((e) => console.log(n, e.message.slice(0, 300)));
    await p.waitForTimeout(700); await p.screenshot({ path: path.join(HERE, 'shots', `t-${n}-${tag}.png`) }); await p.context().close();
}
for (let i = 0; i < names.length; i += 4) await Promise.all(names.slice(i, i + 4).map(run));
await b.close();
