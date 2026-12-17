// The orbital campaign: crew, stations, power, the med bay, the Glassbloom illness and its cure,
// research, upgrades, the company and the Corsairs, missions offered each day, and the endings.
// Pure: no DOM, no clock, no Math.random. Randomness comes from the seeded rng passed in.
//
// The day: the player arranges the ship (crew to stations, patients to beds, research, upgrades),
// then either launches one mission (the first-person expedition) or holds orbit. The debrief
// applies what came back, then endDay() runs the night: treatment, illness, spread, fatigue, the
// Corsairs' search, company resupply. After DAYS days, or when the player breaks orbit, the
// ending is decided.

import { DAYS, START, SHIP, PIRATE, CORP, O2, AMMO_MAX } from '../config.js';
import { CREW, SURVIVORS, PODS, MISSIONS, RESEARCH, UPGRADES, BIOMES, ABILITIES, STATIONS } from './data.js';
import { checkStory, say } from './story.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const AWAY_MAX = 2;

// ==================================================================== new campaign

export function newCampaign() {
    const C = {
        day: 1,
        res: { ...START, catalyst: 0 },
        crew: CREW.map((c, i) => ({
            id: c.id, alive: true, fatigue: 10, morale: 60, injury: 0, stage: -1,
            station: ['medbay', 'engineering', 'away', 'sensors', 'armory', 'lab'][i],
        })),
        surv: SURVIVORS.map((s) => ({ id: s.id, where: 'pod', hp: s.hp, stage: s.infected, known: s.infected >= 1, days: 0, gave: false })),
        pods: PODS.map((p) => ({ id: p.id, state: 'down' })),     // down | rescued | lost
        cap: { beds: SHIP.beds, quarantine: SHIP.quarantine, dropship: SHIP.dropship },
        research: { done: [], current: 'identify', progress: {} },
        upgrades: Object.fromEntries(UPGRADES.map((u) => [u.id, 0])),
        clues: 0, leads: 0, leadsLost: 0,
        pirate: 0, corp: CORP.start,
        tempest: 'lost',               // lost | held | corp | cure | destroyed | pirates
        commander: { hp: 100 },
        done: [],                      // once-only missions completed
        offers: [],
        comms: [], log: [], seen: {}, flags: {},
        stats: { rescued: 0, deaths: 0, kills: 0, missions: 0, crewLost: 0 },
        lastDebrief: null,
        ending: null,
    };
    return C;
}

// ==================================================================== derived values

export const crewDef = (id) => CREW.find((c) => c.id === id);
export const survDef = (id) => SURVIVORS[id];
export const count = (C, where) => C.surv.filter((s) => s.where === where).length;
export const aboard = (C) => C.surv.filter((s) => ['holding', 'bed', 'quarantine', 'recovered'].includes(s.where));

/** A crew member's working skill at a station today (0 if they can't work it). */
export function skillOf(C, c, station = c.station) {
    if (!c.alive) return 0;
    const def = crewDef(c.id);
    let s = def.skills[station] ?? 0.5;
    if (c.fatigue >= 80) s *= 0.5;
    if (c.morale < 25) s *= 0.7;
    if (c.stage >= 2) s = 0;
    if (c.injury >= 60) s *= 0.5;
    return s;
}

/** Total points at a station: crew plus recovered survivors who volunteer there. */
export function stationPoints(C, station) {
    let p = 0;
    for (const c of C.crew) if (c.station === station) p += skillOf(C, c);
    for (const s of C.surv) {
        if (s.where !== 'recovered' || s.stage >= 1) continue;
        const v = survDef(s.id).volunteer;
        if (v === station) p += survDef(s.id).trait === 'doctor' ? 2 : 1;
    }
    return p;
}

/** Reactor power: supply and what each system draws. */
export function power(C) {
    const supply = SHIP.powerBase + C.upgrades.reactor * 3 + Math.round(stationPoints(C, 'engineering') * 2);
    const draw = {
        beds: count(C, 'bed') * SHIP.bedPower,
        quarantine: count(C, 'quarantine') > 0 ? SHIP.quarantinePower : 0,
        lab: C.research.current && stationPoints(C, 'lab') > 0 ? SHIP.labPower : 0,
        sensors: stationPoints(C, 'sensors') > 0 ? SHIP.sensorPower : 0,
        armory: stationPoints(C, 'armory') > 0 ? SHIP.armoryPower : 0,
    };
    const used = Object.values(draw).reduce((a, b) => a + b, 0);
    return { supply, draw, used, ok: used <= supply, short: Math.max(0, used - supply) };
}

/** Which systems run tonight, given the power: shed armory, sensors, lab, then quarantine, then beds. */
function poweredSystems(C) {
    const pw = power(C);
    const on = { beds: count(C, 'bed'), quarantine: true, lab: true, sensors: true, armory: true };
    let short = pw.short;
    for (const k of ['armory', 'sensors', 'lab']) {
        if (short <= 0) break;
        if (pw.draw[k] > 0) { on[k] = false; short -= pw.draw[k]; }
    }
    if (short > 0 && pw.draw.quarantine) { on.quarantine = false; short -= pw.draw.quarantine; }
    if (short > 0) on.beds = Math.max(0, on.beds - short);
    return on;
}

export function hasResearch(C, id) { return C.research.done.includes(id); }

// ==================================================================== player actions (ship phase)
// Each returns true if it did something, else a string saying why not (the UI toasts it).

export function assignCrew(C, id, station) {
    const c = C.crew.find((k) => k.id === id);
    if (!c || !c.alive) return 'Not available.';
    if (!STATIONS.some((s) => s.id === station)) return 'No such station.';
    if (station === 'away' && c.station !== 'away' && C.crew.filter((k) => k.alive && k.station === 'away').length >= AWAY_MAX) return `The away team holds ${AWAY_MAX}.`;
    c.station = station;
    return true;
}

export function moveSurvivor(C, sid, where) {
    const s = C.surv[sid];
    if (!s || !['holding', 'bed', 'quarantine', 'recovered'].includes(s.where)) return 'Not aboard.';
    if (where === s.where) return true;
    if (where === 'bed' && count(C, 'bed') >= C.cap.beds) return 'Every bed is taken.';
    if (where === 'quarantine' && count(C, 'quarantine') >= C.cap.quarantine) return 'Quarantine is full.';
    if (where === 'recovered') return 'Only a recovered patient can be discharged.';
    if (!['holding', 'bed', 'quarantine'].includes(where)) return 'No such ward.';
    s.where = where;
    return true;
}

export function setResearch(C, id) {
    const r = RESEARCH.find((k) => k.id === id);
    if (!r || hasResearch(C, id)) return 'Already known.';
    if (r.after && !hasResearch(C, r.after)) return `Needs ${RESEARCH.find((k) => k.id === r.after).name} first.`;
    C.research.current = id;
    return true;
}

/** What a research project still needs before it can make progress (empty when it can). */
export function researchNeeds(C, r) {
    const need = [];
    if (r.clues && C.clues < r.clues) need.push(`${r.clues} clues (have ${C.clues})`);
    if (r.samples && C.res.samples < r.samples && !(C.research.progress[r.id] > 0)) need.push(`${r.samples} samples (have ${C.res.samples})`);
    if (r.catalyst && C.res.catalyst < 1) need.push('a catalyst (Auric Crystal or the TEMPEST core)');
    return need;
}

export function buyUpgrade(C, id) {
    const u = UPGRADES.find((k) => k.id === id);
    if (!u) return 'No such upgrade.';
    if (C.upgrades[id] >= u.max) return 'Already installed.';
    if (C.res.materials < u.cost) return `Needs ${u.cost} materials.`;
    C.res.materials -= u.cost;
    C.upgrades[id]++;
    if (id === 'beds') C.cap.beds += 2;
    if (id === 'quarantine') C.cap.quarantine += 2;
    if (id === 'dropship') C.cap.dropship += 2;
    if (id === 'shotgun') C.res.shell = Math.min(AMMO_MAX.shell, C.res.shell + 16);
    if (id === 'rifle') C.res.rivet = Math.min(AMMO_MAX.rivet, C.res.rivet + 120);
    if (id === 'lance') C.res.cell = Math.min(AMMO_MAX.cell, C.res.cell + 8);
    return true;
}

/** Engineering: 2 materials → 12 fuel, once a day, needs an engineer on shift. */
export function refine(C) {
    if (C.flags.refinedDay === C.day) return 'Already refined today.';
    if (stationPoints(C, 'engineering') < 1) return 'Needs someone in Engineering.';
    if (C.res.materials < 2) return 'Needs 2 materials.';
    C.res.materials -= 2;
    C.res.fuel = Math.min(100, C.res.fuel + 12);
    C.flags.refinedDay = C.day;
    return true;
}

/** A cure dose: 2 med, any patient or crew member who is ill. */
export function dose(C, kind, id) {
    if (!hasResearch(C, 'cure')) return 'There is no cure yet.';
    if (C.res.med < 2) return 'Needs 2 med supplies.';
    const t = kind === 'crew' ? C.crew.find((c) => c.id === id) : C.surv[id];
    if (!t || (kind === 'crew' ? !t.alive : t.where === 'dead' || t.where === 'pod')) return 'Not aboard.';
    if (t.stage < 0) return 'Not infected.';
    C.res.med -= 2;
    t.stage = -1;
    if (kind !== 'crew') t.known = false;
    C.flags.doses = (C.flags.doses || 0) + 1;
    return true;
}

/** Decide what to do with the recovered TEMPEST core. */
export function tempestFate(C, fate) {
    if (C.tempest !== 'held') return 'You do not hold the core.';
    if (fate === 'corp') {
        C.tempest = 'corp'; C.corp = clamp(C.corp + 40, 0, 100);
        say(C, 'varga', 'The core is secured in the company vault. Your bonus has been approved, Commander.');
        for (const c of C.crew) if (c.alive) c.morale = clamp(c.morale - 8, 0, 100);
    } else if (fate === 'cure') {
        C.tempest = 'cure'; C.res.catalyst += 1; C.corp = clamp(C.corp - 45, 0, 100);
        say(C, 'nandakumar', 'The seeding core is the purest sample of the agent we will ever have. It can be the catalyst. TEMPEST will make the cure.');
        say(C, 'varga', 'You have destroyed company property worth more than your ship. This will not be forgotten.');
        for (const c of C.crew) if (c.alive) c.morale = clamp(c.morale + 10, 0, 100);
    } else if (fate === 'destroy') {
        C.tempest = 'destroyed'; C.corp = clamp(C.corp - 35, 0, 100);
        say(C, 'grieve', 'Core\'s slag. Nobody gets to turn a sky into glass. Not them, not the company.');
        for (const c of C.crew) if (c.alive) c.morale = clamp(c.morale + 6, 0, 100);
    } else return 'Unknown choice.';
    return true;
}

// ==================================================================== missions

const BIOME_FUEL = { storm: 10, ash: 9, volcanic: 12, marsh: 11 };

function missionAvailable(C, m) {
    if (m.once && C.done.includes(m.id)) return false;
    switch (m.need) {
        case 'auric': return hasResearch(C, 'isolate') && C.res.catalyst < 1;
        case 'lead1': return C.day >= 2 && !C.flags.lost1;
        case 'lead2': return (C.done.includes('lead1') || C.res.intel >= 3 || C.flags.lost1) && !C.flags.lost2;
        case 'lead3': return (C.done.includes('lead2') || C.res.intel >= 5 || C.flags.lost2) && !C.flags.lost3;
        case 'tempest': return C.tempest === 'lost' && (C.leads >= 3 || C.pirate >= 75 || (C.leads >= 2 && C.day >= 6) || (C.leads >= 1 && C.day >= 9));
        default: return true;
    }
}

/** Build today's mission board. */
export function makeOffers(C, rng) {
    const offers = [];
    const sensors = stationPoints(C, 'sensors');
    const reveal = C.day + Math.floor(sensors / 2);
    PODS.forEach((p, i) => {
        if (C.pods[i].state !== 'down' || p.found > reveal) return;
        const alive = p.who.filter((sid) => C.surv[sid].where === 'pod');
        if (!alive.length) return;
        const worst = Math.min(...alive.map((sid) => C.surv[sid].hp));
        offers.push({
            key: 'pod' + p.id, type: 'rescue', title: `Rescue: ${p.name}`, biome: p.biome, fuel: BIOME_FUEL[p.biome],
            pod: i, brief: `${alive.length} aboard. Weakest signal ${worst > 50 ? 'steady' : worst > 25 ? 'fading' : 'critical'}.`,
            reward: { survivors: alive.length },
        });
    });
    const avail = MISSIONS.filter((m) => missionAvailable(C, m));
    const must = avail.filter((m) => m.type === 'clash' || m.type === 'final' || m.id === 'auric');
    const rest = avail.filter((m) => !must.includes(m));
    // a seeded shuffle; the board shows up to two side jobs a day
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    for (const m of [...must, ...rest.slice(0, Math.max(1, 3 - must.length))]) {
        offers.push({ key: m.id, type: m.type, title: m.title, biome: m.biome, fuel: m.fuel, brief: m.brief, reward: { ...m.reward }, mission: m.id });
    }
    for (const o of offers) {
        o.threat = threatOf(C, o);
        o.seed = (rng() * 1e9) | 0;
        if (C.surv[9].where === 'recovered') o.fuel = Math.max(4, o.fuel - 2);      // the Grace's pilot knows the winds
    }
    C.offers = offers;
}

export function threatOf(C, o) {
    let t = 1 + (C.day >= 4 ? 1 : 0) + (C.day >= 8 ? 1 : 0);
    if (o.type === 'final' || (o.type === 'clash' && C.day >= 5)) t += 1;
    return clamp(t, 1, 4);
}

/** The away team's abilities and the loadout for a drop. */
export function loadout(C) {
    const away = C.crew.filter((c) => c.alive && c.station === 'away' && c.stage < 2);
    const guns = ['pistol'];
    if (C.upgrades.shotgun) guns.push('shotgun');
    if (C.upgrades.rifle) guns.push('rifle');
    if (C.upgrades.lance) guns.push('lance');
    return {
        away: away.map((c) => c.id),
        abilities: away.map((c) => crewDef(c.id).ability),
        guns,
        ammo: { shell: C.res.shell, rivet: C.res.rivet, cell: C.res.cell },
        armor: C.upgrades.armor * 40,
        o2: O2.base + C.upgrades.o2 * O2.perTank,
        hp: C.commander.hp,
    };
}

/** Launch offer k. Returns the expedition spec, or a string saying why not. */
export function launch(C, k) {
    const o = C.offers[k];
    if (!o) return 'No such mission.';
    if (C.res.fuel < o.fuel) return `Needs ${o.fuel} fuel.`;
    C.res.fuel -= o.fuel;
    const lo = loadout(C);
    const spec = {
        seed: o.seed, day: C.day, type: o.type, biome: o.biome, title: o.title, key: o.key, mission: o.mission || null,
        threat: o.threat, pod: o.pod ?? -1,
        survivors: o.pod >= 0 ? PODS[o.pod].who.filter((sid) => C.surv[sid].where === 'pod') : [],
        seats: C.cap.dropship,
        ...lo,
        research: { stormmodel: hasResearch(C, 'stormmodel'), pheromone: hasResearch(C, 'pheromone') },
    };
    // the away team tires on the surface whatever happens
    for (const id of lo.away) { const c = C.crew.find((x) => x.id === id); c.fatigue = clamp(c.fatigue + 22, 0, 100); }
    C.stats.missions++;
    C.active = spec;
    return spec;
}

// ==================================================================== debrief

/**
 * Apply an expedition's result. r = { outcome: 'extracted' | 'aborted' | 'downed', rescued: [sid],
 *   loot: { med, samples, materials, fuel, intel, clue }, ammo: { shell, rivet, cell }, hp, kills,
 *   objectives: n done, objectivesTotal, core: bool }.
 * Returns the debrief lines for the UI.
 */
export function applyResult(C, r, rng) {
    const spec = C.active;
    const lines = [];
    C.active = null;
    C.res.shell = clamp(r.ammo.shell, 0, AMMO_MAX.shell);
    C.res.rivet = clamp(r.ammo.rivet, 0, AMMO_MAX.rivet);
    C.res.cell = clamp(r.ammo.cell, 0, AMMO_MAX.cell);
    C.stats.kills += r.kills || 0;
    const ok = r.outcome === 'extracted';

    if (r.outcome === 'downed') {
        C.commander.hp = 50;
        lines.push({ t: 'Commander downed. Brandt flew the dropship in blind to pull you out.', bad: true });
        for (const c of C.crew) if (c.alive) c.morale = clamp(c.morale - 8, 0, 100);
        // the away team takes wounds pulling you out
        for (const id of spec.away) { const c = C.crew.find((x) => x.id === id); c.injury = clamp(c.injury + 30, 0, 100); }
    } else {
        C.commander.hp = clamp(Math.round(r.hp), 1, 100);
        if (r.hp < 60) lines.push({ t: `You came back hurt (${Math.round(r.hp)} HP). The Med Bay will patch you up.`, bad: true });
    }

    // survivors: whoever made the dropship is aboard
    const rescued = ok || r.outcome === 'aborted' ? r.rescued : [];
    for (const sid of rescued) {
        const s = C.surv[sid];
        if (s.where !== 'pod') continue;
        s.where = 'holding'; s.days = 0;
        if (s.stage >= 1) s.known = true;
        C.stats.rescued++;
        lines.push({ t: `${survDef(sid).name} is aboard.`, good: true });
        if (survDef(sid).clue) { C.clues++; lines.push({ t: `${survDef(sid).name}: a clue about the illness.`, good: true }); }
        if (survDef(sid).lead && C.tempest === 'lost') { C.res.intel += 2; lines.push({ t: `${survDef(sid).name} knows about the sealed hold: +2 intel.`, good: true }); }
    }
    if (spec.pod >= 0) {
        const left = PODS[spec.pod].who.filter((sid) => C.surv[sid].where === 'pod');
        if (!left.length) C.pods[spec.pod].state = 'rescued';
        else if (ok && rescued.length) lines.push({ t: `${left.length} still down there. The dropship had no more seats.`, bad: true });
    }
    if (spec.type === 'rescue' && !rescued.length) lines.push({ t: 'Nobody came home from the pod.', bad: true });

    // loot always counts if you made it out; a downed commander loses what they carried
    const loot = r.outcome === 'downed' ? {} : (r.loot || {});
    const gain = (k, n, label) => { if (!n) return; C.res[k] = clamp((C.res[k] || 0) + n, 0, k === 'fuel' || k === 'hull' ? 100 : 999); lines.push({ t: `+${n} ${label}`, good: true }); };
    gain('med', loot.med, 'med supplies');
    gain('samples', loot.samples, 'samples');
    gain('materials', loot.materials, 'materials');
    gain('fuel', loot.fuel, 'fuel');
    gain('intel', loot.intel, 'intel');
    if (loot.clue) { C.clues += loot.clue; lines.push({ t: `+${loot.clue} clue${loot.clue > 1 ? 's' : ''} about the illness`, good: true }); }

    // mission rewards on success
    const m = spec.mission ? MISSIONS.find((x) => x.id === spec.mission) : null;
    if (m && ok) {
        if (m.once) C.done.push(m.id);
        const rw = m.reward;
        if (rw.pirate) { C.pirate = clamp(C.pirate + rw.pirate, 0, 100); lines.push({ t: `Corsair search set back (${rw.pirate}).`, good: true }); }
        if (rw.lead) {
            C.leads++; C.corp = clamp(C.corp + 12, 0, 100);
            lines.push({ t: `Weapon lead recovered (${C.leads}/3). Halvorsen-Teague is pleased.`, good: true });
        }
        if (rw.catalyst) { C.res.catalyst += 1; lines.push({ t: 'Auric crystal secured: a cure catalyst.', good: true }); }
        if (rw.tempest && r.core) {
            C.tempest = 'held';
            lines.push({ t: 'The TEMPEST core is in the hold. Decide what to do with it.', good: true });
        }
    } else if (m && !ok) {
        lines.push({ t: 'Objective not completed.', bad: true });
        if (m.type === 'clash' || m.type === 'final') C.pirate = clamp(C.pirate + 5, 0, 100);
        if (m.type === 'final') C.flags.finalFails = (C.flags.finalFails || 0) + 1;
    }

    C.lastDebrief = { title: spec.title, outcome: r.outcome, lines, kills: r.kills || 0 };
    checkStory(C);
    return C.lastDebrief;
}

// ==================================================================== the night

/** Advance one day. Returns a list of what happened overnight, for the log. */
export function endDay(C, rng) {
    const night = [];
    const note = (t, kind = '') => night.push({ t, kind });
    const on = poweredSystems(C);
    if (!power(C).ok) note(`Power short by ${power(C).short}. Systems shed to keep the beds warm.`, 'bad');

    const med = stationPoints(C, 'medbay');
    const ident = hasResearch(C, 'identify'), anti = hasResearch(C, 'isolate'), barrier = hasResearch(C, 'barrier');
    const irisCalm = C.surv[7].where === 'recovered' ? 0.05 : 0;

    // ---------------------------------------------------- treatment
    let treated = 0;
    const beds = C.surv.filter((s) => s.where === 'bed');
    beds.forEach((s, i) => {
        const powered = i < on.beds;
        if (powered && C.res.med > 0) {
            C.res.med--; treated++;
            s.hp = clamp(s.hp + 10 + med * 4, 0, 100);
            s.treated = true;
        } else { s.hp -= 3; s.treated = false; }
    });
    for (const s of C.surv.filter((x) => x.where === 'quarantine')) {
        if (on.quarantine && C.res.med > 0) { C.res.med--; treated++; s.hp = clamp(s.hp + 6 + med * 3, 0, 100); s.treated = true; }
        else { s.hp -= 4; s.treated = false; }
    }
    for (const s of C.surv.filter((x) => x.where === 'holding')) { s.hp -= 7; s.treated = false; }
    for (const s of C.surv.filter((x) => x.where === 'recovered')) s.treated = false;
    if (treated) note(`${treated} patient${treated > 1 ? 's' : ''} treated (${treated} med).`);
    if (!C.res.med && (count(C, 'bed') + count(C, 'quarantine'))) note('Out of med supplies. Patients are only being kept warm.', 'bad');

    // ---------------------------------------------------- the illness
    const advance = (t, where) => {
        let p = where === 'holding' ? 0.7 : where === 'pod' ? 0.45 : where === 'recovered' ? 0.4 : 0.38;
        if (t.treated) p -= med * 0.04;
        if (ident) p *= 0.7;
        if (anti && t.treated) p = 0;
        return rng() < Math.max(0, p);
    };
    const sick = [];
    for (const s of C.surv) {
        if (s.stage < 0 || s.where === 'dead') continue;
        if (advance(s, s.where)) {
            s.stage++;
            if (s.stage >= 1 && s.where !== 'pod' && !s.known) { s.known = true; note(`${survDef(s.id).name} is showing symptoms.`, 'bad'); }
            if (s.where === 'recovered' && s.stage >= 1) { s.where = 'holding'; note(`${survDef(s.id).name} collapsed in the mess hall. Back to holding.`, 'bad'); }
        }
        if (s.stage === 2) s.hp -= 5;
        if (s.stage === 3) s.hp -= 16;
        if (s.stage >= 4) s.hp = 0;
        if (s.stage >= 1 && s.where !== 'pod') sick.push(s);
    }
    for (const c of C.crew) {
        if (!c.alive || c.stage < 0) continue;
        if (rng() < (stationPoints(C, 'medbay') > 0 ? 0.3 : 0.5) * (ident ? 0.7 : 1)) c.stage++;
        if (c.stage >= 4) {
            c.alive = false; C.stats.crewLost++;
            note(`${crewDef(c.id).name} died of the Glassbloom.`, 'bad');
            for (const k of C.crew) if (k.alive) k.morale = clamp(k.morale - 20, 0, 100);
        }
    }
    // spread from the contagious (stage ≥ 1)
    const contagious = (where) => C.surv.filter((s) => s.where === where && s.stage >= 1).length;
    const spreadIn = (where, p) => {
        const n = contagious(where);
        if (!n) return;
        for (const s of C.surv) {
            if (s.where !== where || s.stage >= 0) continue;
            if (rng() < 1 - Math.pow(1 - p, n)) { s.stage = 0; if (ident) { s.known = true; note(`Diagnostics: ${survDef(s.id).name} has caught it.`, 'bad'); } }
        }
    };
    spreadIn('holding', Math.max(0.04, (barrier ? 0.12 : 0.24) - irisCalm));
    spreadIn('bed', barrier ? 0.04 : 0.1);
    spreadIn('recovered', 0.12);
    if (!barrier) {
        const ward = contagious('bed') + contagious('holding');
        for (const c of C.crew) {
            if (!c.alive || c.stage >= 0 || c.station !== 'medbay') continue;
            if (rng() < 0.05 * ward) { c.stage = 0; note(`${crewDef(c.id).short} has a fever after a shift in the Med Bay.`, 'bad'); }
        }
    }
    // surface: pods decline; the marsh infects
    C.pods.forEach((pd, i) => {
        if (pd.state !== 'down') return;
        for (const sid of PODS[i].who) {
            const s = C.surv[sid];
            if (s.where !== 'pod') continue;
            const frail = ['elder', 'expecting', 'child'].includes(survDef(sid).trait);
            s.hp -= frail ? 7 : 5;
            if (PODS[i].biome === 'marsh' && s.stage < 0 && rng() < 0.18) s.stage = 0;
        }
    });

    // ---------------------------------------------------- deaths and recoveries
    for (const s of C.surv) {
        if (s.where === 'dead') continue;
        if (s.hp <= 0) {
            const wasPod = s.where === 'pod';
            s.where = 'dead'; s.hp = 0;
            C.stats.deaths++;
            note(`${survDef(s.id).name} ${wasPod ? 'did not survive another night on the surface' : 'died aboard'}.`, 'bad');
            if (!wasPod) for (const c of C.crew) if (c.alive) c.morale = clamp(c.morale - 10, 0, 100);
            continue;
        }
        if ((s.where === 'bed' || s.where === 'quarantine') && s.hp >= 100 && (s.stage < 0 || (!s.known && s.stage === 0))) {
            s.where = 'recovered';
            note(`${survDef(s.id).name} has recovered.${survDef(s.id).volunteer ? ' They volunteer for ' + STATIONS.find((x) => x.id === survDef(s.id).volunteer).name + '.' : ''}`, 'good');
            for (const c of C.crew) if (c.alive) c.morale = clamp(c.morale + 4, 0, 100);
        }
        if (s.where !== 'pod') s.days++;
    }
    C.pods.forEach((pd, i) => {
        if (pd.state === 'down' && PODS[i].who.every((sid) => C.surv[sid].where !== 'pod')) pd.state = PODS[i].who.some((sid) => C.surv[sid].where !== 'dead') ? 'rescued' : 'lost';
    });

    // ---------------------------------------------------- crew
    let morale = 0, rest = 0;
    for (const s of C.surv) {
        if (s.where !== 'recovered') continue;
        const t = survDef(s.id).trait;
        if (t === 'child') morale += 3;
        if (t === 'elder' || t === 'musician' || t === 'chef') morale += 2;
        if (t === 'singer') rest += 5;
        if (t === 'chef') rest += 4;
    }
    for (const c of C.crew) {
        if (!c.alive) continue;
        if (c.station === 'rest') { c.fatigue -= 38; c.morale += 6; }
        else if (c.station === 'away') c.fatigue += 4;
        else c.fatigue += 12;
        c.fatigue -= rest;
        c.morale += morale + (c.fatigue >= 80 ? -5 : 0) + (c.morale < 50 ? 1 : -1);
        c.injury = Math.max(0, c.injury - (med > 0 ? 25 : 12));
        c.fatigue = clamp(c.fatigue, 0, 100); c.morale = clamp(c.morale, 0, 100);
    }
    C.commander.hp = clamp(C.commander.hp + (med > 0 ? 50 : 25), 0, 100);

    // ---------------------------------------------------- engineering, sensors, lab, armory
    const eng = stationPoints(C, 'engineering');
    if (eng > 0 && C.res.hull < 100) { C.res.hull = clamp(C.res.hull + Math.round(eng * 4), 0, 100); }
    const sens = on.sensors ? stationPoints(C, 'sensors') : 0;
    if (sens >= 2) C.res.intel += 1;
    const lab = on.lab ? stationPoints(C, 'lab') : 0;
    const cur = RESEARCH.find((r) => r.id === C.research.current);
    if (cur && lab > 0) {
        const need = researchNeeds(C, cur);
        if (need.length) note(`Lab stalled on ${cur.name}: needs ${need.join(', ')}.`, 'bad');
        else {
            if (!(C.research.progress[cur.id] > 0)) {
                C.res.samples -= cur.samples || 0;
                if (cur.catalyst) C.res.catalyst -= 1;
            }
            C.research.progress[cur.id] = (C.research.progress[cur.id] || 0) + Math.max(1, Math.round(lab * 9));
            if (C.research.progress[cur.id] >= cur.cost) {
                C.research.done.push(cur.id);
                note(`Research complete: ${cur.name}.`, 'good');
                if (cur.id === 'identify') for (const s of C.surv) if (s.where !== 'pod' && s.stage >= 0) s.known = true;
                const next = RESEARCH.find((r) => !hasResearch(C, r.id) && (!r.after || hasResearch(C, r.after)));
                C.research.current = next ? next.id : null;
            }
        }
    }
    const arm = on.armory ? stationPoints(C, 'armory') : 0;
    if (arm > 0 && C.res.materials > 0) {
        C.res.materials--;
        C.res.shell = Math.min(AMMO_MAX.shell, C.res.shell + Math.round(arm * 3));
        C.res.rivet = Math.min(AMMO_MAX.rivet, C.res.rivet + Math.round(arm * 25));
        C.res.cell = Math.min(AMMO_MAX.cell, C.res.cell + Math.max(1, Math.round(arm)));
        note('The Armory pressed ammunition from salvage (1 material).');
    }

    // ---------------------------------------------------- the Corsairs
    const prevPirate = C.pirate;
    C.pirate = clamp(C.pirate + PIRATE.perDay + Math.floor(C.day / 3) - Math.round(sens), 0, 100);
    PIRATE.leadSteal.forEach((th, i) => {
        const id = 'lead' + (i + 1);
        if (prevPirate < th && C.pirate >= th && !C.done.includes(id) && !C.flags['lost' + (i + 1)]) {
            C.flags['lost' + (i + 1)] = true; C.leadsLost++;
            note(`The Corsairs stripped weapon lead ${i + 1} before you got there.`, 'bad');
        }
    });
    if (C.pirate >= 55 && rng() < 0.35 - arm * 0.08) {
        const lost = Math.min(C.res.materials, 3);
        C.res.materials -= lost; C.res.hull = clamp(C.res.hull - 12, 0, 100);
        C.flags.raided = true;
        note(`Corsair boarding raid: −12 hull${lost ? `, −${lost} materials` : ''}.`, 'bad');
    }
    if (C.pirate >= PIRATE.claim && C.tempest === 'lost') {
        C.tempest = 'pirates';
        note('Sable\'s crew lifted TEMPEST out of the marsh.', 'bad');
        say(C, 'sable', 'Thanks for keeping the company busy, rescue ship. TEMPEST is mine now.');
    }

    // ---------------------------------------------------- the company
    if (C.day % CORP.resupplyEvery === 0) {
        if (C.corp >= 25) {
            const f = Math.round(8 + C.corp / 6), m = Math.round(2 + C.corp / 15), mat = C.corp >= 50 ? 3 : 0;
            C.res.fuel = clamp(C.res.fuel + f, 0, 100); C.res.med += m; C.res.materials += mat;
            note(`HTD resupply drone: +${f} fuel, +${m} med${mat ? `, +${mat} materials` : ''}.`, 'good');
        } else {
            note('HTD cancelled your resupply drone.', 'bad');
            say(C, 'varga', 'Resupply is a privilege extended to captains who follow directives.');
        }
    }
    if (C.tempest === 'lost' && C.day >= 3) C.corp = clamp(C.corp - 2, 0, 100);

    // ---------------------------------------------------- next morning
    C.day++;
    C.res.med = Math.max(0, C.res.med);
    C.lastNight = night;
    for (const n of night) C.log.push({ day: C.day - 1, who: null, text: n.t, kind: n.kind });
    while (C.log.length > 160) C.log.shift();
    checkStory(C);
    if (lostCause(C)) C.ending = decideEnding(C);
    else if (C.day > DAYS) C.ending = decideEnding(C);
    else makeOffers(C, rng);
    return night;
}

function lostCause(C) {
    return C.res.hull <= 0 || C.crew.every((c) => !c.alive);
}

// ==================================================================== endings

/** Break orbit now (the player may leave early). */
export function breakOrbit(C) { C.ending = decideEnding(C); }

/** Who lives, who doesn't, and which ending. */
export function decideEnding(C) {
    const cure = hasResearch(C, 'cure');
    const fates = SURVIVORS.map((d) => {
        const s = C.surv[d.id];
        let fate;
        if (s.where === 'dead') fate = 'dead';
        else if (s.where === 'pod') fate = 'left';
        else if (s.stage >= 2 && !cure) fate = 'lost';         // too far gone for the trip home
        else fate = 'saved';
        return { id: d.id, fate };
    });
    const saved = fates.filter((f) => f.fate === 'saved').length;
    const weapon = C.tempest;                                   // lost | held | corp | cure | destroyed | pirates
    let id;
    if (C.res.hull <= 0 || C.crew.every((c) => !c.alive) || saved <= 3) id = 'dark';
    else if (weapon === 'pirates' || (weapon === 'lost' && C.pirate >= 70)) id = 'ash';   // left behind: Sable digs it out
    else if ((weapon === 'corp' || weapon === 'held') && saved >= 10) id = 'balance';
    else if (weapon === 'corp' || weapon === 'held') id = 'company';
    else if (saved >= 8) id = 'lantern';
    else if (weapon === 'lost') id = 'dark';
    else id = 'lantern';
    return { id, saved, fates, weapon, crewLost: C.stats.crewLost, day: C.day };
}

/** One line of epilogue for a survivor. */
export function epilogue(id, fate) {
    const d = SURVIVORS[id];
    if (fate === 'dead') return `${d.name} did not live to see the stars again. Their name is painted on the Lantern's bulkhead.`;
    if (fate === 'left') return `${d.name}'s pod was never reached. Brandt left a beacon on the frequency, just in case.`;
    if (fate === 'lost') return `${d.name} made the trip home, but the glass had gone too deep.`;
    const lines = {
        elder: `${d.name} told the whole crew about the old liners, every night, all the way home.`,
        child: `${d.name} grew up to fly rescue ships. The rabbit flies with her.`,
        steward: `${d.name} signed on as the Lantern's first steward.`,
        listener: `${d.name} became a comms officer. Brandt was insufferable about it.`,
        expecting: `${d.name}'s daughter was born a week out from Kessra. Her name is Lantern.`,
        singer: `${d.name} sang at the memorial, and then at the wedding of two of your crew.`,
        chef: `${d.name} opened a restaurant on Halden Station. The Commander eats free.`,
        doctor: `${d.name} co-authored the Glassbloom paper with Dr. Okafor.`,
        pilot: `${d.name} testified against Halvorsen-Teague. It took three days.`,
        insider: `${d.name} vanished on arrival. Some say HTD found him first.`,
        musician: `${d.name} found a new bow. The first piece she played was for the Lantern.`,
        deckhand: `${d.name} works for Tam Reyes now and complains about the Choir.`,
        patient: `${d.name}, patient zero, lived. His blood is in every cure dose made since.`,
        veteran: `${d.name} finally retired. Third time lucky.`,
        artist: `${d.name}'s sketches of the glass fields hang in a gallery under the title "Hope, Mostly".`,
    };
    return lines[d.trait] || `${d.name} made it home.`;
}

// ==================================================================== summary helpers for the UI

export function wardSummary(C) {
    return {
        beds: count(C, 'bed'), bedCap: C.cap.beds,
        quarantine: count(C, 'quarantine'), quarantineCap: C.cap.quarantine,
        holding: count(C, 'holding'), recovered: count(C, 'recovered'),
        sick: C.surv.filter((s) => s.where !== 'pod' && s.where !== 'dead' && s.known && s.stage >= 0).length,
    };
}

export function savedSoFar(C) { return aboard(C).length; }
export { ABILITIES, BIOMES };
