/**
 * towertest.mjs — drives the Observatory tower in real Chromium: through the
 * door, every floor by the lift, a look into every room (with a screenshot),
 * a click on each room's things, a long walk down the Infinite Library, and the
 * Great Telescope's view (turning the dial a few times). Fails on any console
 * error or page error. Needs ?debug (the harness handle).
 *
 *   python3 -m http.server 8077            # from the REPO ROOT
 *   node garden/dev/towertest.mjs
 *
 * Env: BASE, THREE_PKG (see browsertest.mjs), SHOTS=0 to skip screenshots.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? path.join(HERE, 'package');
const BASE = process.env.BASE ?? 'http://127.0.0.1:8077';
const OUT = path.join(HERE, 'shots');
const SHOTS = process.env.SHOTS !== '0';
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const check = (cond, msg) => {
    if (!cond) throw new Error('FAILED: ' + msg + (errors.length ? '\n  ' + errors.slice(0, 5).join('\n  ') : ''));
    console.log('  ok  ' + msg);
};
const browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => localStorage.clear());
const page = await ctx.newPage();
if (fs.existsSync(PKG)) {
    await ctx.route('https://unpkg.com/**', (route) => {
        const rel = new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, '');
        const file = path.join(PKG, rel);
        if (!fs.existsSync(file)) return route.abort();
        route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
    });
}
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + e.stack));

const G = (expr) => page.evaluate(`(() => { const g = window.__garden; return ${expr}; })()`);
const until = (expr, timeout = 600000) => page.waitForFunction(`(() => { const g = window.__garden; return ${expr}; })()`, null, { timeout });
const frames = (n) => page.evaluate((n) => new Promise((res) => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const shot = async (name) => {
    if (!SHOTS) return;
    await frames(4);
    await page.screenshot({ path: path.join(OUT, `tower-${name}.png`) });
};

await page.goto(`${BASE}/index.html?debug&enter&pr=0.6&t=0.4${process.env.Q ? '&q=' + process.env.Q : ''}`);
await until('g?.entered', 240000);
check(await G('!!g.world.observatory'), 'the observatory has a door');
await G('g.throughDoor(true, "tower")');
await until("g.roomKind === 'tower' && !!g.tower", 120000);
check(errors.length === 0, 'the tower builds without errors');
await frames(10);
await shot('0-hall');

const floors = await G('g.tower.floors.length');
check(floors === 5, 'five floors');
const F0 = Number(process.env.F0 || 0);
for (let f = 0; f < floors; f++) {
    if (f < F0) continue;
    if (f > 0) {
        await G(`(g.tower.controls.teleport(3.3, -3.3, 0), g.tower.rideTo(${f}))`);
        await until(`!g.tower.ride && g.tower.floor === ${f}`, 120000);
        check(true, `the lift rides to floor ${f + 1}`);
    }
    // look across the rotunda
    await G(`(() => { const t = g.tower; const R = t.cur.HR; t.controls.teleport(0, R - 1.6, 0); t.controls.pitch = 0.05; })()`);
    await frames(6);
    await shot(`${f + 1}-hub`);
    const rooms = await G('g.tower.cur.rooms.length');
    check(rooms >= 3, `floor ${f + 1} has ${rooms} rooms`);
    for (let i = 0; i < rooms; i++) {
        const kind = await G(`(() => { const t = g.tower, rm = t.cur.rooms[${i}], d = rm.def; const p = rm.ctx.toFloor(0, d.D / 2 - 0.9); t.controls.teleport(p.x, p.z, rm.frame.ry); t.controls.pitch = 0.08; return d.kind; })()`);
        await frames(8);
        // click every thing in the room
        const n = await G(`(() => { const t = g.tower; const hits = t.cur.hits.filter((m) => m.userData.hit.ctx === t.cur.rooms[${i}].ctx); let k = 0; for (const m of hits) { try { m.userData.hit.onClick?.({ mesh: m, point: m.getWorldPosition(new m.position.constructor()).setY(1), local: { x: 0, z: 0 }, instanceId: 0 }); k++; } catch (e) { console.error('click ' + e.message); } } return k; })()`);
        await frames(30);
        await shot(`${f + 1}-${kind}`);
        check(errors.length === 0, `floor ${f + 1}: ${kind} (${n} things clicked)`);
    }
}

// ---- playing it: the walking, the ways in and the toys that need more than one click.
// Time is stepped by hand (software GL draws a frame or two a second), so what is checked is the play, not the frame rate.
await page.evaluate(() => {
    const g = window.__garden, t = g.tower, c = t.controls;
    let clock = 1000;
    const V3 = g.camera.position.constructor;
    window.T = {
        step(s, until) {
            for (let k = 0; k < s * 30; k++) {
                clock += 1 / 30;
                if (c.enabled) c.update(1 / 30);
                t.update(1 / 30, clock, g.camera);
                if (until?.()) return true;
            }
            return !until;
        },
        walk: (s = 25) => T.step(s, () => !c.route),
        floor(i) {
            t.setFloor(i);
            T.at(0, t.cur.HR - 2.4);   // (nearer than this is the front door)
        },
        at(x, z, yaw = 0) {
            c.enabled = true;
            c.teleport(x, z, yaw);
            c.vel.set(0, 0);
            T.step(0.1);
        },
        room: (kind) => t.cur.rooms.find((r) => r.def.kind === kind),
        in(kind, x, z) {
            const rm = T.room(kind), p = rm.ctx.toFloor(x, z);
            T.at(p.x, p.z, rm.frame.ry);
            return rm;
        },
        label: (h) => (typeof h.label === 'function' ? h.label({}) : h.label) || '',
        hits: (re) => t.cur.hits.filter((m) => re.test(T.label(m.userData.hit)) && m.userData.hit.active?.() !== false),
        tap: (re, i = 0) => T.tapAt(T.hits(re)[i].getWorldPosition(new V3())),
        said: () => t.dom.say.textContent,
    };
});
await page.evaluate(async () => {
    const THREE = await import('three');
    /** Look from where the player stands at a thing and tap it, the way a click does. */
    T.tapAt = (v) => {
        const cam = __garden.camera, ray = new THREE.Raycaster();
        ray.set(cam.position.clone(), v.clone().sub(cam.position).normalize());
        return __garden.tower.tap(ray);
    };
});
const E = (fn, arg) => page.evaluate(fn, arg);
for (let f = 0; f < 5; f++) {
    // the hall's centrepiece stands between the door and the room opposite: a click on that room must still get you there
    const r = await E((f) => {
        const t = __garden.tower, out = [];
        T.floor(f);
        t.cur.rooms.forEach((rm, i) => {
            // the centrepiece can hide a sign from one side of the hall, but not from every side
            const sign = T.hits(/go in$/)[i];
            const right = [[3, 5], [-3, 5], [-3, -4]].some(([x, z]) => (T.at(x, z), T.tapAt(sign.getWorldPosition(__garden.camera.position.clone()))?.mesh === sign));
            T.floor(f);
            const p = rm.ctx.toFloor(0, rm.def.D / 2 - 1.1);
            t.controls.walkTo(t.plan(p.x, p.z));
            T.walk();
            out.push([rm.def.kind, right, t._areaAt(t.player.x, t.player.z) === i]);
        });
        return out;
    }, f);
    check(r.every(([, a, b]) => a && b), `floor ${f + 1}: clicking a room's sign walks you in, round the centrepiece (${r.map((x) => x.join(' ')).join(', ')})`);
    const far = await E((f) => {
        const t = __garden.tower, nav = t.world.nav, lost = [];
        T.floor(f);
        for (const m of t.cur.hits) {
            const h = m.userData.hit;
            let shown = true;
            for (let o = m; o && o !== h.ctx.group; o = o.parent) shown &&= o.visible;
            if (!shown || h.range > 50 || h.go || h.active?.() === false) continue;   // (the Stacks keep furniture out of sight)
            const p = m.getWorldPosition(__garden.camera.position.clone());
            if (Math.hypot(p.x, p.z) > 24) continue;   // far down the Stacks, beyond the grid: walked below
            const c = h.stand ? h.ctx.toFloor(h.stand.x, h.stand.z) : p, goal = nav.nearestOpen(c.x, c.z, 6);
            const path = goal >= 0 && nav.find(t.player.x, t.player.z, nav.cx(goal), nav.cz(goal)), end = path && path[path.length - 1];
            if (!end || Math.hypot(end.x - c.x, end.z - c.z) > (h.stand ? 1 : h.range)) lost.push(T.label(h));
        }
        return { n: t.cur.hits.length, lost };
    }, f);
    check(!far.lost.length, `floor ${f + 1}: all ${far.n} things to touch can be walked up to${far.lost.length ? ' NOT: ' + far.lost.join(' | ') : ''}`);
}
let r = await E(() => {
    T.floor(0);
    T.in('prism', 0, 3);
    // (the round of clicks above has shut the lamp)
    if (T.hits(/click to open it/).length) T.tap(/click to open it/);
    let n = 0;
    for (; n < 30 && !/in flower/.test(T.said()); n++) (T.tap(/^The prism/), T.step(1.2));
    return n;
});
check(r <= 16, `turning the prism wakes every flower (${r} turns)`);
r = await E(() => {
    const rm = T.in('clocks', 0, 2.8), TAU = Math.PI * 2, hour = (c) => (((-c.hh.rotation.z % TAU) + TAU) % TAU);
    const before = rm.api.clocks.map(hour);
    T.tap(/^The grandfather/);
    T.step(6.5);
    const agree = rm.api.clocks.map(hour).every((h) => Math.min(h, TAU - h) < 0.02);
    T.step(8);
    return { spread: Math.max(...before) - Math.min(...before), agree, after: rm.api.clocks.some((c) => Math.min(hour(c), TAU - hour(c)) > 0.3) };
});
check(r.spread > 1 && r.agree && r.after, 'the clocks disagree, all point to twelve, and disagree again');
r = await E(() => {
    T.floor(1);
    const rm = T.in('alchemy', 0.8, 1.4);
    T.step(15);   // whatever was in the air from the round of clicks lands first
    for (const n of [/^Dragon/, /^Moon/, /^Ink/]) T.tap(n);
    T.step(12);
    const first = T.said();
    const flask = T.hits(/^Fern/)[0].userData.hit;
    for (let k = 0; k < 90; k++) (flask.onClick({}), T.step(4));
    return { first, n: rm.api.brewed.length };
});
check(/Midnight Dragon/.test(r.first) && r.n === 14, `three quick clicks make one brew, and the shelf keeps the last 14 (${r.first})`);
r = await E(() => {
    const rm = T.in('aviary', 0, 3.5);
    T.step(30);
    let hit = 0;
    const V = __garden.camera.position.clone();
    for (let k = 0; k < 8; k++) {
        const b = rm.api.birds[k * 4], p = rm.ctx.toFloor(b.p.x, b.p.z), h = T.tapAt(V.clone().set(p.x, b.p.y + 14, p.z));
        if (/crane/.test(T.label(h?.mesh?.userData.hit ?? {}))) hit++;
        T.step(3);
    }
    T.tap(/fold a crane/);
    T.step(4);
    return { hit, said: T.said() };
});
check(r.hit === 8 && /Your crane|lopsided|getting quick/.test(r.said), `cranes can be caught wherever they have flown (${r.hit} of 8), and folded`);
r = await E(() => {
    T.floor(4);
    const rm = T.in('comet', 0.5, 3), home = rm.api.toy.position.clone();
    T.tap(/moonbeam/);
    T.step(1);
    T.hits(/^Pip, the/)[0].userData.hit.onClick({});
    T.step(6);
    const ball = rm.api.toy.position.distanceTo(home);
    T.in('aurora', 0, 0);
    for (const k of ['Emerald', 'Rose', 'Gold', 'Ice']) (T.tap(new RegExp(`^The ${k} key`)), T.step(0.6));
    return { ball, said: T.said() };
});
check(r.ball < 0.1 && /every colour/.test(r.said), 'a ball Pip is called away from rolls home; all four organ keys light the sky');
r = await E(() => {
    T.floor(2);
    T.in('maps', 0, 2.5);
    // every globe's skin is lit paint, not the near-black that linear colours leave in a canvas
    const dark = T.hits(/^A globe/).map((m) => {
        const c = m.material.map.image, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 100) n++;
        return n / (d.length / 4);
    });
    T.floor(3);
    T.in('harp', 0, 3.6);
    const strings = T.hits(/^A string of light/);
    for (let i = 8; i >= 0; i--) (strings[i].userData.hit.onClick({}), T.step(0.3));
    T.in('teaparty', 0, 2.6);
    T.step(12);
    const cup = T.hits(/^Your cup/)[0].userData.hit, before = T.label(cup);
    T.tap(/^The teapot/);
    T.step(12);
    const full = T.label(cup);
    T.tap(/^Your cup/);
    T.step(2);
    return { dark: Math.max(...dark), before, full, after: T.label(cup) };
});
check(r.dark < 0.02, `the globes are painted in colours you can see (${(r.dark * 100).toFixed(1)}% near black)`);
check(/take a sip/.test(r.full) && /empty/.test(r.after), `there is a cup for you, poured, and drunk (${r.before} / ${r.full} / ${r.after})`);
r = await E(() => {
    // nothing of the telescope's turret may stick out over its stone step, where people walk
    const t = __garden.tower, V = __garden.camera.position.constructor, v = new V();
    let far = 0;
    T.floor(4);
    t.cur.group.updateMatrixWorld(true);
    t.cur.group.traverse((o) => {
        if (o.geometry?.type !== 'ExtrudeGeometry') return;
        const p = o.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
            v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
            if (v.y - t.floorY < 2 && Math.hypot(v.x, v.z) < 6) far = Math.max(far, Math.hypot(v.x, v.z));
        }
    });
    return far;
});
check(r > 2 && r < 2.75, `the telescope's gears keep within its base (${r.toFixed(2)} m)`);
r = await E(() => {
    // the far end of the tube, seen from the other side of the hall
    T.floor(4);
    const g = __garden, t = g.tower, st = t.scopeStand;
    T.at(-st.x * 1.9, -st.z * 1.9);
    const tube = T.hits(/Great Telescope/)[1];
    const h = T.tapAt(tube.getWorldPosition(g.camera.position.clone()));
    T.walk();
    const ok = !!g.scoping;
    return { hit: !!h?.mesh, ok };
});
check(r.hit && r.ok, 'clicking the telescope from across the dome walks you to the eyepiece and looks through it');
await until("g.scoping?.phase === 'view'", 60000);
await page.waitForTimeout(1500);
r = await E(async () => {
    const g = __garden, s = g.scope, n0 = JSON.stringify(s.log);
    s.next();
    s.close();
    await new Promise((r) => setTimeout(r, 1300));
    const kept = JSON.stringify(s.log) === n0;
    s.open();
    await new Promise((r) => setTimeout(r, 1500));
    const open = !s.dom.iris.classList.contains('closed') && !s.dom.card.hidden;
    const { pickKind } = await import(new URL('garden/js/scope.js', document.baseURI).href);
    let worst = 0, sum = 0, twice = 0, firsts = 0;
    for (let k = 0; k < 200; k++) if (pickKind(Math.random, { first: true })) firsts++;
    for (let k = 0; k < 200; k++) {
        const log = {};
        let last = null, dry = 0, n = 0;
        while (Object.keys(log).length < 18 && n < 999) {
            const q = pickKind(Math.random, { log, last, dry }).id;
            if (q === last) twice++;
            dry = log[q] ? dry + 1 : 0;
            log[q] = 1;
            last = q;
            n++;
        }
        worst = Math.max(worst, n);
        sum += n;
    }
    return { kept, open, worst, firsts, mean: Math.round(sum / 200), twice };
});
check(r.kept && r.open, 'stepping back while the dial turns logs nothing, and the eyepiece opens again next time');
check(r.firsts === 200, 'the first look through the telescope always finds something');
check(!r.twice && r.worst < 120, `the star log can be filled: ${r.mean} turns on average, ${r.worst} at worst, never the same thing twice running`);
await G('g.leaveScope()');
await until('!g.scoping', 20000);
r = await E(() => {
    const t = __garden.tower, hud = () => document.getElementById('hud-zone').textContent;
    T.floor(2);
    const rm = T.in('library', 0, -4.5 - 20);
    T.step(0.5);
    const deep = hud(), fog = t.scene.fog.density;
    T.in('library', 0, 2);
    T.step(0.5);
    const back = hud();
    // forty bays down the carpet, from one side of the aisle to the same side, past every chair, lectern and globe
    let solid = 0, through = 0;
    for (let z = -5; z > -245; z -= 6) if (rm.api.solid(0, z)) solid++;
    const go = (x, z0, z1) => {
        T.in('library', x, z0);
        const p = rm.ctx.toFloor(x, z1);
        t.controls.walkTo(t.plan(p.x, p.z));
        T.step(200, () => {
            const l = rm.ctx.toLocal(t.player.x, t.player.z), c = rm.api.solid(l.x, l.z);
            if (c && Math.hypot(l.x - c.x, l.z - c.z) < c.r + 0.2) through++;
            return !t.controls.route;
        });
        return Math.abs(rm.ctx.toLocal(t.player.x, t.player.z).z - z1) < 1;
    };
    const walked = go(0.9, 3, -240) && go(-0.9, -240, 3);
    T.floor(2);
    T.in('library', 0, -30);
    T.step(0.5);
    t.setFloor(1);
    return { deep, fog, back, solid, through, walked, after: t.scene.fog.density };
});
check(/Aisle 4/.test(r.deep) && r.back === 'The Infinite Library' && r.after === 0.012, `the corner of the screen counts the aisles and stops when you are back (${r.deep} / ${r.back})`);
check(r.solid > 5 && !r.through && r.walked, `forty aisles down the Stacks and back, round ${r.solid} pieces of furniture (${JSON.stringify(r)})`);
// the lift by hand: after a ride, a click on the disc under your feet brings the panel back
await G('(g.tower.setFloor(0), g.tower.controls.teleport(1.2, -1.2, 0), g.tower.controls.walkTo([{ x: 3.3, z: -3.3 }]))');
await until("!document.getElementById('lift-panel').hidden", 60000);
await page.click('[data-floor="1"]');
await until('!g.tower.ride && g.tower.floor === 1', 60000);
check(await G("document.getElementById('lift-panel').hidden"), 'the lift panel rides you up and gets out of the way');
await G("g.tower.floors[1].hits.find((m) => /Lift/.test(T.label(m.userData.hit))).userData.hit.onClick()");
await until("!document.getElementById('lift-panel').hidden", 60000);
check(true, 'and a click on the disc brings it back');
check(errors.length === 0, 'no errors from any of it');

// the Infinite Library: walk a long way down the stacks
await G('(g.tower.controls.teleport(3.3, -3.3, 0), g.tower.rideTo(2))');
await until('!g.tower.ride && g.tower.floor === 2', 120000);
const lib = await G("g.tower.cur.rooms.findIndex((r) => r.def.kind === 'library')");
for (const depth of [3, 40, 200, 1300]) {
    await G(`(() => { const t = g.tower, rm = t.cur.rooms[${lib}]; const p = rm.ctx.toFloor(0, -rm.def.D / 2 - ${depth}); t.controls.teleport(p.x, p.z, rm.frame.ry); t.controls.pitch = 0.04; })()`);
    await frames(10);
    check(await G('g.tower.walkable(g.tower.controls.pos.x, g.tower.controls.pos.z)'), `the stacks go on at ${depth} m`);
}
await shot('3-stacks-deep');
check(errors.length === 0, 'the library recycles its bays without errors');

// the telescope
await G('(g.tower.controls.teleport(3.3, -3.3, 0), g.tower.rideTo(4))');
await until('!g.tower.ride && g.tower.floor === 4', 120000);
const st = await G('g.tower.scopeStand');
await G(`g.tower.controls.teleport(${st.x}, ${st.z}, ${st.yaw})`);
await frames(5);
await shot('5-telescope');
await G('(g.tower.controls.teleport(0, 8.5, 0), g.tower.controls.pitch = 0.35)');
await frames(5);
await shot('5-telescope-wide');
await G('g.startScope()');
await until("g.scoping?.phase === 'view'", 60000);
await page.waitForTimeout(1500);
await shot('5-scope-0');
for (let k = 1; k <= 6; k++) {
    await G('g.scope.next()');
    await page.waitForTimeout(1300);
    const kind = await G('g.scope.cur.kind.id');
    await shot(`5-scope-${k}-${kind}`);
    check(await G("!document.getElementById('sky-card').hidden"), `the telescope shows a ${kind}, with its card`);
}
// one of each, for the record
for (const id of ['blackhole', 'galaxy', 'nebula', 'ringneb', 'pulsar', 'binary', 'ringed', 'lava', 'bluegiant', 'crystal']) {
    await G(`(() => { const s = g.scope; const pk = s.constructor; s.__force = '${id}'; })()`);
}
await G('g.leaveScope()');
await until('!g.scoping', 20000);
check(await G('g.controls.enabled'), 'stepping back from the eyepiece');
// and out of the tower
await G('(g.tower.controls.teleport(3.3, -3.3, 0), g.tower.rideTo(0))');
await until('!g.tower.ride && g.tower.floor === 0', 120000);
await G('g.throughDoor(false)');
await until("g.roomKind === null && !g.below", 20000);
check(true, 'back out into the garden');
check(errors.length === 0, 'no console errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close();
