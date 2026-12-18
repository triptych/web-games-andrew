// Hearthbloom: the canvas view. A 320 x 192 pixel picture, scaled up with nearest-neighbour.
// It reads G and answers events with little effects; it never changes G.

const View = (() => {
    const W = 320, H = 192;
    let cv, ctx;
    const T = { t: 0 };               // seconds since boot
    let tw = null;                    // the current movement tween
    let shownMode = null;
    const fx = [];                    // floating numbers, hearts, sparkles
    let shake = 0, flash = 0, monHit = 0, monGone = 0;
    let villageBg = null, villageKey = '';
    const trail = [];                 // where the pet walks
    let lastZone = null;

    function init(canvas) {
        cv = canvas; ctx = cv.getContext('2d');
        cv.width = W; cv.height = H;
        ctx.imageSmoothingEnabled = false;
        initDungeon();
    }

    // ---------------------------------------------------------------- tiny pixel font (numbers and a few signs)
    const FONT = {
        '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
        '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111',
        '+': '000010111010000', '-': '000000111000000', '!': '010010010000010', 'z': '000111010100111', 'Z': '111001010100111',
        '?': '111001011000010', 'x': '000101010101000', '/': '001001010100100', 'B': '110101110101110', 'F': '111100110100100',
        'E': '111100110100111', '^': '010111010010010', 'v': '010010010111010',
    };
    function text(s, x, y, c = '#fff', o = '#4a3440') {
        s = String(s);
        const w = s.length * 4 - 1;
        for (const [dx, dy, col] of [[-1, 0, o], [1, 0, o], [0, -1, o], [0, 1, o], [0, 0, c]]) {
            ctx.fillStyle = col;
            for (let i = 0; i < s.length; i++) {
                const g = FONT[s[i]];
                if (!g) continue;
                for (let k = 0; k < 15; k++) if (g[k] === '1') ctx.fillRect(Math.round(x + i * 4 + (k % 3) + dx), Math.round(y + Math.floor(k / 3) + dy), 1, 1);
            }
        }
        return w;
    }
    function addFx(o) { fx.push({ t: 0, life: 1, ...o }); }

    // ---------------------------------------------------------------- events
    function onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'step' && G.mode === 'outdoor' && G.zone) startTween('o', e);
            else if ((e.type === 'step' || e.type === 'turn') && G.mode === 'dungeon') startTween('d', e);
            else if (e.type === 'bump') { shake = 0.15; }
            else if (e.type === 'gather' || e.type === 'chest') {
                const p = G.mode === 'outdoor' && G.zone ? { x: G.zone.x * 16 + 8, y: G.zone.y * 16 } : { x: 160, y: 96 };
                for (let i = 0; i < 6; i++) addFx({ kind: 'spark', x: p.x, y: p.y, vx: (i - 2.5) * 14, vy: -40 - i * 4, life: 0.7 });
            } else if (e.type === 'item') {
                const p = G.mode === 'outdoor' && G.zone ? { x: G.zone.x * 16, y: G.zone.y * 16 - 10 } : { x: 152, y: 70 };
                addFx({ kind: 'icon', item: e.item, x: p.x, y: p.y, life: 1.1, delay: fx.filter((f) => f.kind === 'icon').length * 0.25 });
            } else if (e.type === 'bonk') { monHit = 0.3; addFx({ kind: 'num', s: '-' + e.dmg, x: 156, y: 50, c: '#ffe27a', life: 0.9 }); }
            else if (e.type === 'hurt') { if (e.dmg) { shake = 0.25; flash = 0.25; } addFx({ kind: 'num', s: e.dmg ? '-' + e.dmg : '0', x: 64, y: 120, c: e.dmg ? '#ff8a8a' : '#cfe8ff', life: 0.9 }); }
            else if (e.type === 'heal' && G.mode === 'battle') addFx({ kind: 'num', s: '+' + e.n, x: 64, y: 120, c: '#8ae08a', life: 0.9 });
            else if (e.type === 'befriend') { for (let i = 0; i < 8; i++) addFx({ kind: 'heart', x: 160 + (i - 4) * 9, y: 70, vy: -20 - i * 3, life: 1.4, delay: i * 0.06 }); monGone = 0.001; }
            else if (e.type === 'win') monGone = 0.001;
            else if (e.type === 'battle') { monGone = 0; monHit = 0; }
            else if (e.type === 'secret') flash = 0.2;
            else if (e.type === 'floor' || e.type === 'enter') { tw = null; trail.length = 0; }
            else if (e.type === 'milestone' || e.type === 'festival' || e.type === 'give') { villageKey = ''; if (e.type !== 'give') for (let i = 0; i < 14; i++) addFx({ kind: 'petal', x: 20 + i * 21, y: -4, vy: 20 + (i % 4) * 6, vx: 6, life: 3 }); }
            else if (e.type === 'day' || e.type === 'look') villageKey = '';
        }
    }
    const busy = () => !!tw && tw.t < tw.dur;

    // ---------------------------------------------------------------- tweens
    function startTween(kind, e) {
        tw = { kind, t: 0, dur: kind === 'o' ? 0.11 : 0.15, e };
        if (kind === 'o') {
            if (tw.fromX === undefined) {
                const prev = lastPos || { x: e.x, y: e.y };
                tw.fromX = prev.x; tw.fromY = prev.y;
            }
            trail.unshift({ x: tw.fromX, y: tw.fromY });
            trail.length = Math.min(trail.length, 3);
        } else tw.from = camNow ? { ...camNow } : null;
    }
    let lastPos = null, camNow = null;

    // ---------------------------------------------------------------- frame
    function frame(G, dt) {
        T.t += dt;
        if (tw) tw.t += dt;
        shake = Math.max(0, shake - dt);
        flash = Math.max(0, flash - dt);
        monHit = Math.max(0, monHit - dt);
        if (monGone) monGone += dt;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = false;
        if (shake) ctx.translate(Math.round(Math.sin(T.t * 90) * 2), 0);
        const mode = G.mode;
        if (mode !== shownMode) { shownMode = mode; if (mode !== 'outdoor') lastPos = null; }
        if (mode === 'village') drawVillage(G);
        else if (mode === 'outdoor' && G.zone) drawOutdoor(G);
        else if (mode === 'dungeon') drawDungeon(G);
        else if (mode === 'battle' && G.battle) drawBattle(G);
        else drawIdle(G);
        // effects on top
        for (let i = fx.length - 1; i >= 0; i--) {
            const f = fx[i];
            if (f.delay > 0) { f.delay -= dt; continue; }
            f.t += dt;
            if (f.t > f.life) { fx.splice(i, 1); continue; }
            f.x += (f.vx || 0) * dt; f.y += (f.vy || 0) * dt;
            if (f.kind === 'spark') { f.vy += 120 * dt; ctx.fillStyle = f.t % 0.2 < 0.1 ? '#fff8c0' : '#ffe27a'; ctx.fillRect(Math.round(f.x), Math.round(f.y), 2, 2); }
            else if (f.kind === 'icon') { const y = f.y - f.t * 14; ctx.globalAlpha = Math.min(1, (f.life - f.t) * 3); ctx.drawImage(Art.icon(f.item), Math.round(f.x), Math.round(y)); ctx.globalAlpha = 1; }
            else if (f.kind === 'num') text(f.s, f.x, f.y - f.t * 16, f.c);
            else if (f.kind === 'heart') drawHeart(f.x, f.y, '#ff7a9a');
            else if (f.kind === 'petal') { f.x += Math.sin(T.t * 3 + f.y * 0.1) * 0.4; ctx.fillStyle = ['#ffb3c7', '#ffe27a', '#ffffff'][i % 3]; ctx.fillRect(Math.round(f.x), Math.round(f.y), 2, 1); }
        }
        if (flash) { ctx.fillStyle = `rgba(255,255,255,${flash})`; ctx.fillRect(0, 0, W, H); }
    }
    function drawHeart(x, y, c) {
        ctx.fillStyle = c;
        const P = ['01010', '11111', '11111', '01110', '00100'];
        for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) if (P[j][i] === '1') ctx.fillRect(Math.round(x + i), Math.round(y + j), 1, 1);
    }
    function drawIdle() {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#9fd8f0'); g.addColorStop(1, '#fff3d6');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }

    // ---------------------------------------------------------------- village
    const HOUSES = {
        pip: { x: 16, y: 14, sign: 'clover_muffin' }, lumi: { x: 66, y: 6, sign: 'sparkle_tonic' },
        bramble: { x: 214, y: 6, sign: 'iron_ore' }, mochi: { x: 264, y: 14, sign: 'dawn_petal' },
        toby: { x: 16, y: 134, sign: 'dusty_book' }, juniper: { x: 264, y: 134, sign: 'owl_feather' },
        pebble: { x: 62, y: 144, sign: 'bottle' }, sable: { x: 214, y: 144, sign: 'silk' },
    };
    const VISIT_SPOTS = [[124, 106], [196, 106], [160, 132]];
    // your own cottage, at the top of the lane: tap it to open the chest
    const MY_HOUSE = { x: 139, y: 4, w: 42, h: 40 };
    // the mailbox by your door: its red flag is up while a letter waits
    const MAILBOX = { x: 183, y: 26, w: 10, h: 18 };
    function cottage(c, x, y, roof, built, sign) {
        const S = new Art.Spr(42, 40);
        if (!built) {
            S.rect(4, 22, 34, 14, '#c8a878');
            for (let i = 4; i < 38; i += 5) S.rect(i, 18, 2, 18, '#a8744a');
            S.rect(4, 22, 34, 2, '#a8744a');
            S.rect(19, 12, 2, 12, '#8a5a34'); S.rect(14, 6, 12, 8, '#f4e6c8');
            S.rect(19, 8, 2, 1, '#8a5a34'); S.rect(18, 9, 4, 1, '#8a5a34'); S.rect(19, 11, 2, 1, '#8a5a34');
            S.outline(Art.INK);
            c.drawImage(S.canvas(), x, y);
            return;
        }
        S.rect(5, 18, 32, 20, '#f6e6c4');
        for (const xx of [5, 20, 36]) S.rect(xx, 18, 1, 20, '#b08a64');
        S.rect(5, 27, 32, 1, '#b08a64');
        S.poly([[1, 20], [21, 2], [41, 20]], roof);
        for (let r = 6; r < 20; r += 4) S.line(21 - (r - 1), r + 1, 21 + (r - 1), r + 1, Art.shade(roof, 0.82));
        S.rect(29, 4, 5, 9, '#a07a6a');
        S.rect(17, 28, 8, 10, '#9a6a4a'); S.set(23, 33, '#f2c46b');
        S.rect(8, 22, 7, 6, '#7ab8e0'); S.rect(27, 22, 7, 6, '#7ab8e0');
        S.rect(11, 22, 1, 6, '#f6e6c4'); S.rect(8, 24, 7, 1, '#f6e6c4'); S.rect(30, 22, 1, 6, '#f6e6c4'); S.rect(27, 24, 7, 1, '#f6e6c4');
        S.rect(7, 28, 9, 2, '#ff9ab0'); S.rect(26, 28, 9, 2, '#ffe27a');
        S.shadeEdges(0.86, 1.05).outline(Art.INK);
        c.drawImage(S.canvas(), x, y);
        if (sign) { c.fillStyle = '#f4e6c8'; c.fillRect(x + 13, y + 9, 16, 14); c.strokeStyle = '#4a3440'; c.drawImage(Art.icon(sign), x + 13, y + 8); }
    }
    function buildVillage(G) {
        const b = document.createElement('canvas');
        b.width = W; b.height = H;
        const c = b.getContext('2d');
        c.imageSmoothingEnabled = false;
        const im = c.createImageData(W, H);
        const put = (i, hex) => { const [r, g, bb] = Art.hexRgb(hex); im.data[i * 4] = r; im.data[i * 4 + 1] = g; im.data[i * 4 + 2] = bb; im.data[i * 4 + 3] = 255; };
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const i = y * W + x;
            const dx = x - 160, dy = (y - 108) * 1.25;
            const plaza = dx * dx + dy * dy < 40 * 40;
            const path = (y >= 100 && y < 118) || (x >= 151 && x < 169);
            const n = Art.nz(x, y, 1);
            if (plaza) { const cob = ((x >> 2) + (y >> 2)) % 2; put(i, (x % 4 === 0 || y % 4 === 0) ? '#b8a890' : cob ? '#e0d2b8' : '#d8c8ac'); }
            else if (path) put(i, n < 0.08 ? '#d8b880' : '#e6c890');
            else put(i, n < 0.06 ? '#74b85e' : n > 0.95 ? '#98d880' : '#86c96e');
        }
        c.putImageData(im, 0, 0);
        const has = (d) => G.decor.includes(d);
        // grass tufts and little flowers everywhere
        for (let k = 0; k < 60; k++) {
            const x = Math.floor(Art.nz(k, 3, 2) * W), y = Math.floor(Art.nz(k, 4, 2) * H);
            if ((y >= 96 && y < 122) || (x >= 147 && x < 173)) continue;
            c.fillStyle = '#5fa04a'; c.fillRect(x, y, 1, 2); c.fillRect(x + 2, y, 1, 2); c.fillRect(x + 1, y - 1, 1, 2);
        }
        if (has('flowers')) {
            for (const [x0, y0, w] of [[20, 92, 120], [180, 92, 120], [20, 120, 120], [180, 120, 120]]) {
                c.fillStyle = '#7a5a3a'; c.fillRect(x0, y0, w, 3);
                for (let x = x0 + 2; x < x0 + w; x += 5) { c.fillStyle = ['#ff9ab0', '#ffe27a', '#ffffff', '#b79be8'][(x >> 2) % 4]; c.fillRect(x, y0 - 1, 2, 2); c.fillStyle = '#5fa04a'; c.fillRect(x + 1, y0 + 1, 1, 1); }
            }
        }
        if (has('orchard')) for (const [x, y] of [[4, 64], [40, 58], [276, 62], [300, 84], [118, 172], [192, 176]]) drawTree(c, x, y, true);
        else for (const [x, y] of [[4, 64], [300, 84]]) drawTree(c, x, y, false);
        // cottages
        for (const v of VILLAGER_IDS) {
            const h = HOUSES[v];
            cottage(c, h.x, h.y, VILLAGERS[v].color, G.residents.includes(v), G.residents.includes(v) ? h.sign : null);
        }
        myCottage(c, G);
        if (has('stalls')) { stall(c, 96, 60, '#e8506a'); stall(c, 198, 60, '#6aa8e0'); }
        else stall(c, 96, 60, '#e8506a');
        if (has('bandstand')) bandstand(c, 110, 150);
        // fountain basin
        const F = new Art.Spr(40, 26);
        F.ell(20, 15, 19, 10, '#c8c0b8'); F.ell(20, 14, 16, 8, '#7ac8e8');
        F.rect(18, 2, 4, 12, '#d8d0c8'); F.ell(20, 3, 5, 2, '#d8d0c8');
        if (has('fountain')) { for (const [x, y] of [[9, 14], [28, 16], [14, 19]]) { F.ell(x, y, 2.4, 1.6, '#5fa84f'); F.set(x, y - 1, '#ffb3c7'); } }
        F.shadeEdges(0.86, 1.05).outline(Art.INK);
        c.drawImage(F.canvas(), 140, 88);
        villageBg = b;
    }
    function myCottage(c, G) {
        const { x, y } = MY_HOUSE;
        cottage(c, x, y, '#e8806a', true, null);
        // a heart on the gable, and one crate by the door for each chest upgrade
        c.fillStyle = '#f4e6c8'; c.fillRect(x + 15, y + 10, 12, 9);
        c.fillStyle = '#e8506a';
        for (const [a, b, w] of [[17, 12, 3], [22, 12, 3], [17, 13, 8], [18, 15, 6], [19, 16, 4], [20, 17, 2]]) c.fillRect(x + a, y + b, w, 1);
        for (let i = 0; i < G.home.lvl; i++) {
            const bx = x + 2 + (i % 2) * 7, by = y + 32 - Math.floor(i / 2) * 6;
            c.fillStyle = '#4a3440'; c.fillRect(bx - 1, by - 1, 8, 8);
            c.fillStyle = '#c8944a'; c.fillRect(bx, by, 6, 6);
            c.fillStyle = '#8a5a34'; c.fillRect(bx, by + 2, 6, 1); c.fillRect(bx + 2, by, 1, 6);
        }
    }
    function drawTree(c, x, y, fruit) {
        const S = new Art.Spr(24, 28);
        S.rect(10, 16, 4, 12, '#8a5a34');
        S.ell(12, 10, 11, 10, '#5fa84f'); S.ell(8, 7, 4, 3, '#7cc46a');
        if (fruit) for (const [a, b] of [[6, 12], [15, 6], [17, 13], [10, 4]]) S.set(a, b, '#ff6a6a');
        S.shadeEdges(0.85, 1.06).outline(Art.INK);
        c.drawImage(S.canvas(), x, y);
    }
    function stall(c, x, y, col) {
        const S = new Art.Spr(28, 26);
        S.rect(3, 12, 22, 12, '#c8944a'); S.rect(3, 12, 22, 2, '#f4e6c8');
        for (let i = 0; i < 6; i++) S.rect(1 + i * 4.4, 2, 4.4, 8, i % 2 ? '#ffffff' : col);
        S.poly([[1, 10], [27, 10], [25, 12], [3, 12]], col);
        S.rect(3, 10, 1, 14, '#8a5a34'); S.rect(24, 10, 1, 14, '#8a5a34');
        S.set(8, 11, '#ff6a6a'); S.set(11, 11, '#ffe27a'); S.set(16, 11, '#7cc46a'); S.set(20, 11, '#ff9ab0');
        S.shadeEdges(0.86, 1.05).outline(Art.INK);
        c.drawImage(S.canvas(), x, y);
    }
    function bandstand(c, x, y) {
        const S = new Art.Spr(36, 32);
        S.rect(2, 22, 32, 6, '#f4ecd8'); S.rect(4, 10, 2, 12, '#ffffff'); S.rect(30, 10, 2, 12, '#ffffff'); S.rect(17, 10, 2, 12, '#ffffff');
        S.poly([[0, 11], [18, 1], [36, 11]], '#6a9ae0'); S.rect(16, 0, 4, 2, '#ffe27a');
        S.shadeEdges(0.86, 1.05).outline(Art.INK);
        c.drawImage(S.canvas(), x, y);
    }
    function villagerAt(G) {
        // visitors with a request stand in the square; everyone else by their door
        const out = [];
        G.requests.forEach((r, i) => { const [x, y] = VISIT_SPOTS[i % 3]; out.push({ who: r.who, x, y, req: r }); });
        for (const v of G.residents) {
            if (out.some((o) => o.who === v)) continue;
            const h = HOUSES[v];
            out.push({ who: v, x: h.x + (h.x < 160 ? 44 : -8), y: h.y + 26 });
        }
        return out;
    }
    function drawVillage(G) {
        const key = G.decor.join() + '|' + G.residents.join() + '|' + G.phase + '|' + G.home.lvl;
        if (key !== villageKey || !villageBg) { buildVillage(G); villageKey = key; }
        ctx.drawImage(villageBg, 0, 0);
        const has = (d) => G.decor.includes(d);
        // windmill
        if (has('windmill')) {
            const S = new Art.Spr(24, 30);
            S.poly([[6, 29], [8, 8], [16, 8], [18, 29]], '#f4ecd8'); S.rect(10, 20, 4, 9, '#9a6a4a'); S.poly([[6, 9], [12, 2], [18, 9]], '#c9504a');
            S.shadeEdges(0.86, 1.05).outline(Art.INK);
            ctx.drawImage(S.canvas(), 118, 8);
            const a = T.t * 1.4, cx = 130, cy = 16;
            ctx.strokeStyle = '#8a5a34'; ctx.fillStyle = '#fff3d6';
            for (let k = 0; k < 4; k++) {
                const t = a + (k * Math.PI) / 2;
                for (let r = 2; r < 13; r++) { ctx.fillStyle = r < 4 ? '#8a5a34' : '#fff3d6'; ctx.fillRect(Math.round(cx + Math.cos(t) * r), Math.round(cy + Math.sin(t) * r), 2, 2); }
            }
        }
        // bunting and star lanterns
        if (has('stalls')) garland(96, 58, 226, 58, ['#e8506a', '#ffe27a', '#6aa8e0', '#7cc46a']);
        if (has('starlights')) { garland(30, 50, 290, 50, ['#ffe27a']); for (let x = 36; x < 290; x += 14) { const on = Math.sin(T.t * 2 + x) > -0.2 || G.phase === 'evening'; star(x, 52 + Math.round(Math.sin(x * 0.07) * 3), on); } }
        // fountain water
        ctx.fillStyle = '#e8fbff';
        for (let k = 0; k < 6; k++) { const t = (T.t * 1.6 + k / 6) % 1; ctx.fillRect(Math.round(160 + Math.cos(k) * t * 12), Math.round(91 + t * 10 - Math.sin(t * Math.PI) * 8), 1, 2); }
        // lanterns
        if (has('lanterns')) for (const [x, y] of [[128, 80], [190, 80], [128, 128], [190, 128]]) lamp(x, y, G.phase === 'evening');
        // your mailbox
        {
            const { x, y } = MAILBOX, up = Sim.unread(G) > 0;
            ctx.fillStyle = '#4a3440'; ctx.fillRect(x + 3, y + 8, 3, 10); ctx.fillStyle = '#8a5a34'; ctx.fillRect(x + 4, y + 8, 1, 10);
            ctx.fillStyle = '#4a3440'; ctx.fillRect(x, y + 1, 9, 8); ctx.fillStyle = '#6aa8e0'; ctx.fillRect(x + 1, y + 2, 7, 6); ctx.fillStyle = '#9ac8f0'; ctx.fillRect(x + 1, y + 2, 7, 1);
            ctx.fillStyle = '#4a3440'; ctx.fillRect(x + 2, y + 4, 4, 2);
            if (up) {
                const b = Math.round(Math.sin(T.t * 5) * 1);
                ctx.fillStyle = '#4a3440'; ctx.fillRect(x + 8, y - 4 + b, 1, 7); ctx.fillRect(x + 8, y - 5 + b, 4, 4); ctx.fillStyle = '#e8404a'; ctx.fillRect(x + 9, y - 4 + b, 2, 2);
                bubble(x - 3, y - 20 + b, 16, 13);
                ctx.fillStyle = '#fff8ec'; ctx.fillRect(x, y - 17 + b, 10, 7); ctx.fillStyle = '#4a3440'; ctx.fillRect(x, y - 17 + b, 10, 1); ctx.fillRect(x, y - 11 + b, 10, 1); ctx.fillRect(x, y - 17 + b, 1, 7); ctx.fillRect(x + 9, y - 17 + b, 1, 7);
                ctx.fillStyle = '#e8506a'; ctx.fillRect(x + 4, y - 15 + b, 2, 2);
            } else { ctx.fillStyle = '#4a3440'; ctx.fillRect(x + 8, y + 3, 4, 1); ctx.fillStyle = '#e8404a'; ctx.fillRect(x + 9, y + 2, 2, 1); }
        }
        // people
        const people = villagerAt(G).sort((a, b) => a.y - b.y);
        for (const p of people) {
            const bob = Math.round(Math.sin(T.t * 3 + p.x) * 0.6);
            ctx.drawImage(Art.chibi(VILLAGERS[p.who].look, 16, 2, Math.floor(T.t * 2 + p.x) % 2 && p.req ? 1 : 0), p.x - 8, p.y - 16 + bob);
            if (p.req) {
                const by = p.y - 36 + Math.round(Math.sin(T.t * 4 + p.x) * 1.5);
                bubble(p.x - 10, by, 20, 18);
                ctx.drawImage(Art.icon(p.req.item, false), p.x - 8, by + 1);
                if (Sim.owned(G, p.req.item) >= p.req.n) { ctx.fillStyle = '#5fbf5a'; ctx.fillRect(p.x + 6, by - 2, 5, 5); text('!', p.x + 7, by - 2, '#fff', '#2f7a3a'); }
            }
        }
        // you and your pet
        const px = 160, py = 156;
        ctx.drawImage(Art.chibi(G.player.look, 16, 0, 0), px - 8, py - 16);
        ctx.drawImage(Art.pet(G.player.look.pet, Math.floor(T.t * 2) % 2), px + 8, py - 12);
        // evening light
        if (G.phase === 'evening') {
            ctx.fillStyle = 'rgba(255,120,80,0.16)'; ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = 'rgba(60,40,120,0.22)'; ctx.fillRect(0, 0, W, H);
            for (const h of [...G.residents.map((v) => HOUSES[v]), MY_HOUSE]) { ctx.fillStyle = 'rgba(255,220,120,0.85)'; ctx.fillRect(h.x + 8, h.y + 22, 7, 6); ctx.fillRect(h.x + 27, h.y + 22, 7, 6); }
            for (let k = 0; k < 10; k++) { const x = (Art.nz(k, 1, 7) * W + Math.sin(T.t * 0.7 + k) * 10) | 0, y = (Art.nz(k, 2, 7) * H * 0.9 + Math.cos(T.t * 0.9 + k) * 6) | 0; if (Math.sin(T.t * 3 + k) > 0) { ctx.fillStyle = '#fff3a0'; ctx.fillRect(x, y, 1, 1); } }
            if (has('lanterns')) for (const [x, y] of [[128, 80], [190, 80], [128, 128], [190, 128]]) lamp(x, y, true);
        }
        if (G.festival) { for (let k = 0; k < 14; k++) { const x = (k * 23 + T.t * 18) % W, y = (k * 37 + T.t * 30) % H; ctx.fillStyle = ['#ff9ab0', '#ffe27a', '#8ad0ff', '#b8f0a0'][k % 4]; ctx.fillRect(x | 0, y | 0, 2, 2); } }
    }
    function bubble(x, y, w, h) {
        ctx.fillStyle = '#4a3440'; ctx.fillRect(x - 1, y, w + 2, h); ctx.fillRect(x, y - 1, w, h + 2);
        ctx.fillStyle = '#fffaf0'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#4a3440'; ctx.fillRect(x + w / 2 - 2, y + h + 1, 4, 1); ctx.fillRect(x + w / 2 - 1, y + h + 2, 2, 1);
        ctx.fillStyle = '#fffaf0'; ctx.fillRect(x + w / 2 - 2, y + h, 4, 1); ctx.fillRect(x + w / 2 - 1, y + h + 1, 2, 1);
    }
    function garland(x0, y0, x1, y1, cols) {
        for (let x = x0; x <= x1; x += 2) { const y = y0 + Math.round(Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * 6); ctx.fillStyle = '#8a5a34'; ctx.fillRect(x, y, 2, 1); if ((x - x0) % 10 === 0) { ctx.fillStyle = cols[((x - x0) / 10) % cols.length]; ctx.fillRect(x, y + 1, 3, 2); ctx.fillRect(x + 1, y + 3, 1, 1); } }
    }
    function star(x, y, on) { ctx.fillStyle = on ? '#ffe27a' : '#c8b070'; ctx.fillRect(x, y - 1, 1, 3); ctx.fillRect(x - 1, y, 3, 1); if (on) { ctx.fillStyle = 'rgba(255,226,122,0.25)'; ctx.fillRect(x - 2, y - 2, 5, 5); } }
    function lamp(x, y, lit) {
        ctx.fillStyle = '#4a3440'; ctx.fillRect(x, y - 14, 2, 16); ctx.fillRect(x - 2, y - 18, 6, 5);
        ctx.fillStyle = lit ? '#fff0a0' : '#e8d8a0'; ctx.fillRect(x - 1, y - 17, 4, 3);
        if (lit) { ctx.fillStyle = 'rgba(255,220,120,0.18)'; ctx.beginPath(); ctx.arc(x + 1, y - 15, 12, 0, 7); ctx.fill(); }
    }
    function hitVillage(G, x, y) {
        for (const p of villagerAt(G)) if (Math.abs(x - p.x) < 11 && y > p.y - 40 && y < p.y + 2) return p;
        const B = MAILBOX;
        if (x >= B.x - 4 && x < B.x + B.w + 4 && y >= B.y - 20 && y < B.y + B.h) return { mail: true };
        const M = MY_HOUSE;
        if (x >= M.x && x < M.x + M.w && y >= M.y && y < M.y + M.h) return { home: true };
        return null;
    }

    // ---------------------------------------------------------------- outdoor
    function drawOutdoor(G) {
        const Z = G.zone;
        if (Z !== lastZone) { lastZone = Z; trail.length = 0; lastPos = { x: Z.x, y: Z.y }; tw = null; }
        const fr = Math.floor(T.t * 2) % 2;
        for (let y = 0; y < Z.h; y++) for (let x = 0; x < Z.w; x++) {
            const t = Z.t[y * Z.w + x];
            const v = Math.floor(Art.nz(x, y, 17) * 4);
            ctx.drawImage(Art.tile(Z.id, 0, v), x * 16, y * 16);
            if (t) ctx.drawImage(Art.tile(Z.id, t, v, t === 5 ? fr : 0), x * 16, y * 16);
        }
        for (const o of Z.objs) {
            if (o.done) { if (o.k === 'chest') ctx.drawImage(Art.obj('chestOpen'), o.x * 16, o.y * 16); continue; }
            if (o.k === 'spot') ctx.drawImage(Art.obj('sparkle', Math.floor(T.t * 5 + o.x) % 3), o.x * 16, o.y * 16 - (Math.floor(T.t * 3 + o.y) % 2));
            else if (o.k === 'chest') ctx.drawImage(Art.obj('chest'), o.x * 16, o.y * 16);
            else ctx.drawImage(Art.obj(o.ev), o.x * 16, o.y * 16);
        }
        // the player, tweened between tiles
        let px = Z.x, py = Z.y;
        if (tw && tw.kind === 'o' && tw.t < tw.dur) { const k = tw.t / tw.dur; px = tw.fromX + (Z.x - tw.fromX) * k; py = tw.fromY + (Z.y - tw.fromY) * k; }
        else if (tw && tw.t >= tw.dur) tw = null;
        lastPos = { x: Z.x, y: Z.y };
        const moving = !!tw;
        const dir = Z.face === 0 ? 0 : Z.face === 1 ? 1 : Z.face === 2 ? 2 : 3;
        const pt = trail[1] || trail[0];
        if (pt) ctx.drawImage(Art.pet(G.player.look.pet, Math.floor(T.t * 4) % 2), Math.round(pt.x * 16 + 2), Math.round(pt.y * 16 + 4));
        ctx.drawImage(Art.chibi(G.player.look, 16, dir, moving ? Math.floor(T.t * 8) % 2 : 0), Math.round(px * 16), Math.round(py * 16) - 2);
        // gentle vignette
        ctx.fillStyle = 'rgba(255,240,200,0.06)'; ctx.fillRect(0, 0, W, H);
    }
    /** Canvas px -> tile, for click-to-walk. */
    function tileAt(x, y) { return { x: Math.floor(x / 16), y: Math.floor(y / 16) }; }

    // ---------------------------------------------------------------- dungeon: a raycaster into a pixel buffer
    let dimg, dbuf, zbuf, TEX;
    const FOG = [42, 32, 56];
    function initDungeon() {
        dimg = ctx.createImageData(W, H);
        dbuf = new Uint32Array(dimg.data.buffer);
        zbuf = new Float32Array(W);
        TEX = { wall: Art.wallTex(), secret: Art.secretTex(), floor: Art.floorTex('floor'), ceil: Art.floorTex('ceil'), down: Art.floorTex('down'), up: Art.floorTex('up'), chest: Art.dunSprite('chest'), gather: [0, 1, 2].map((f) => Art.dunSprite('gather', f)) };
    }
    function fogPix(w, k) {
        const r = w & 255, g = (w >> 8) & 255, b = (w >> 16) & 255;
        return (255 << 24 | ((b + (FOG[2] - b) * k) & 255) << 16 | ((g + (FOG[1] - g) * k) & 255) << 8 | ((r + (FOG[0] - r) * k) & 255)) >>> 0;
    }
    const DA = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];     // facing angle for N E S W
    function camFor(x, y, dir) { return { x: x + 0.5, y: y + 0.5, a: DA[dir] }; }
    function drawDungeon(G) {
        const D = G.dun, f = D.floor, M = Sim.dunMap(G.seed, f);
        const target = camFor(D.x, D.y, D.dir);
        let cam = target;
        if (tw && tw.kind === 'd' && tw.from && tw.t < tw.dur) {
            const k = Math.min(1, tw.t / tw.dur), e = k * k * (3 - 2 * k);
            let da = target.a - tw.from.a;
            while (da > Math.PI) da -= Math.PI * 2;
            while (da < -Math.PI) da += Math.PI * 2;
            cam = { x: tw.from.x + (target.x - tw.from.x) * e, y: tw.from.y + (target.y - tw.from.y) * e, a: tw.from.a + da * e };
        } else if (tw && tw.t >= tw.dur) tw = null;
        camNow = cam;
        const dx = Math.cos(cam.a), dy = Math.sin(cam.a);
        // stand near the back of the cell so a wall right ahead isn't pressed against your nose
        const px = cam.x - dx * 0.34, py = cam.y - dy * 0.34;
        const plx = -dy * 0.72, ply = dx * 0.72;
        const K = 0.9, half = H / 2;
        const cell = (x, y) => (x < 0 || y < 0 || x >= M.n || y >= M.n ? 1 : Sim.dunCell(G, f, x, y));
        // floor and ceiling
        const r0x = dx - plx, r0y = dy - ply, r1x = dx + plx, r1y = dy + ply;
        for (let y = half + 1; y < H; y++) {
            const rd = (half * K) / (y - half);
            const sx = (rd * (r1x - r0x)) / W, sy = (rd * (r1y - r0y)) / W;
            let fx0 = px + rd * r0x, fy0 = py + rd * r0y;
            const fogK = Math.min(0.92, rd / 6.5);
            const yc = H - 1 - y;
            for (let x = 0; x < W; x++) {
                const cx = Math.floor(fx0), cy = Math.floor(fy0);
                const tx = Math.floor((fx0 - cx) * 32) & 31, ty = Math.floor((fy0 - cy) * 32) & 31;
                const ci = cy * M.n + cx;
                const tex = ci === M.stairs ? TEX.down : ci === M.start ? TEX.up : TEX.floor;
                dbuf[y * W + x] = fogPix(tex[ty * 32 + tx], fogK);
                dbuf[yc * W + x] = fogPix(TEX.ceil[ty * 32 + tx], Math.min(0.95, fogK + 0.1));
                fx0 += sx; fy0 += sy;
            }
        }
        for (let x = 0; x < W; x++) dbuf[half * W + x] = fogPix(TEX.ceil[0], 0.95);
        // walls
        for (let x = 0; x < W; x++) {
            const camX = (2 * x) / W - 1;
            const rx = dx + plx * camX, ry = dy + ply * camX;
            let mx = Math.floor(px), my = Math.floor(py);
            const ddx = Math.abs(1 / rx), ddy = Math.abs(1 / ry);
            const stx = rx < 0 ? -1 : 1, sty = ry < 0 ? -1 : 1;
            let sdx = rx < 0 ? (px - mx) * ddx : (mx + 1 - px) * ddx;
            let sdy = ry < 0 ? (py - my) * ddy : (my + 1 - py) * ddy;
            let side = 0, hit = 0, steps = 0;
            while (!hit && steps++ < 40) {
                if (sdx < sdy) { sdx += ddx; mx += stx; side = 0; } else { sdy += ddy; my += sty; side = 1; }
                hit = cell(mx, my);
            }
            const pd = Math.max(0.05, side === 0 ? sdx - ddx : sdy - ddy);
            zbuf[x] = pd;
            const lh = (H * K) / pd;
            const y0 = Math.floor(half - lh / 2), y1 = Math.floor(half + lh / 2);
            let wx = side === 0 ? py + pd * ry : px + pd * rx;
            wx -= Math.floor(wx);
            let tx = Math.floor(wx * 32);
            if ((side === 0 && rx > 0) || (side === 1 && ry < 0)) tx = 31 - tx;
            const tex = hit === 2 ? TEX.secret : TEX.wall;
            const fogK = Math.min(0.9, pd / 6.5 + (side ? 0.1 : 0));
            const ya = Math.max(0, y0), yb = Math.min(H - 1, y1);
            for (let y = ya; y <= yb; y++) {
                const ty = Math.floor(((y - y0) / (y1 - y0 + 1)) * 32) & 31;
                dbuf[y * W + x] = fogPix(tex[ty * 32 + tx], fogK);
            }
        }
        // things on the floor, far ones first
        const spr = [];
        const opened = D.opened[f] || [], gathered = D.gathered[f] || [];
        for (const i of M.chests) if (!opened.includes(i)) spr.push({ i, tex: TEX.chest });
        for (const i of Sim.dunGather(G, f)) if (!gathered.includes(i)) spr.push({ i, tex: TEX.gather[Math.floor(T.t * 6) % 3], glow: true });
        for (const s of spr) { s.x = (s.i % M.n) + 0.5; s.y = Math.floor(s.i / M.n) + 0.5; s.d = (s.x - px) ** 2 + (s.y - py) ** 2; }
        spr.sort((a, b) => b.d - a.d);
        const inv = 1 / (plx * dy - dx * ply);
        for (const s of spr) {
            const rx = s.x - px, ry = s.y - py;
            const tX = inv * (dy * rx - dx * ry), tY = inv * (-ply * rx + plx * ry);
            if (tY <= 0.15) continue;
            const sx = Math.floor((W / 2) * (1 + tX / tY));
            const size = Math.floor(((H * K) / tY) * 0.6);
            const top = Math.floor(half + ((H * K) / tY) / 2 - size);
            const fogK = Math.min(0.9, tY / 6.5);
            for (let x = Math.max(0, sx - size / 2) | 0; x < Math.min(W, sx + size / 2); x++) {
                if (tY >= zbuf[x]) continue;
                const u = Math.floor(((x - (sx - size / 2)) / size) * 32) & 31;
                for (let y = Math.max(0, top); y < Math.min(H, top + size); y++) {
                    const v = Math.floor(((y - top) / size) * 32) & 31;
                    const c = s.tex[v * 32 + u];
                    if (c) dbuf[y * W + x] = fogPix(c, s.glow ? fogK * 0.4 : fogK);
                }
            }
        }
        ctx.putImageData(dimg, shake ? Math.round(Math.sin(T.t * 90) * 2) : 0, 0);
        // a warm lantern glow around you
        const g = ctx.createRadialGradient(160, 150, 10, 160, 150, 170);
        g.addColorStop(0, 'rgba(255,200,120,0.10)'); g.addColorStop(1, 'rgba(40,20,60,0.28)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        drawMinimap(G, W - 66, 4, 4);
        // floor label
        text('B' + f + 'F', 6, 6, '#fff3d6');
        const here = D.y * M.n + D.x;
        if (here === M.stairs || here === M.start) {
            // a small "stairs here, press E" badge: an arrow for down or up, then E
            const bob = Math.round(Math.sin(T.t * 4));
            ctx.fillStyle = 'rgba(74,52,64,0.85)'; ctx.fillRect(149, 170 + bob, 23, 11);
            text((here === M.stairs ? 'v' : '^') + ' E', 152, 173 + bob, '#ffe27a');
        }
    }
    function drawMinimap(G, ox, oy, cs, full = false, c = ctx) {
        const D = G.dun, f = D.floor, M = Sim.dunMap(G.seed, f), N = M.n;
        const ex = D.explored[f] || '';
        const opened = D.opened[f] || [], gathered = D.gathered[f] || [];
        const gat = Sim.dunGather(G, f);
        c.fillStyle = 'rgba(244,230,200,0.92)'; c.fillRect(ox - 2, oy - 2, N * cs + 4, N * cs + 4);
        c.fillStyle = '#4a3440'; c.fillRect(ox - 2, oy - 2, N * cs + 4, 1); c.fillRect(ox - 2, oy + N * cs + 1, N * cs + 4, 1); c.fillRect(ox - 2, oy - 2, 1, N * cs + 4); c.fillRect(ox + N * cs + 1, oy - 2, 1, N * cs + 4);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const i = y * N + x;
            if (ex[i] !== '1') continue;
            const cl = Sim.dunCell(G, f, x, y);
            c.fillStyle = cl ? '#9a7a6a' : '#fffaf0';
            if (!cl && (D.revealed[f] || []).includes(i)) c.fillStyle = '#ffe9a8';
            c.fillRect(ox + x * cs, oy + y * cs, cs, cs);
            if (cl) continue;
            const mark = (col) => { c.fillStyle = col; c.fillRect(ox + x * cs + 1, oy + y * cs + 1, Math.max(1, cs - 2), Math.max(1, cs - 2)); };
            if (i === M.stairs) mark('#d8405a');
            else if (i === M.start) mark('#5fbf5a');
            else if (M.chests.includes(i) && !opened.includes(i)) mark('#e8a83a');
            else if (gat.includes(i) && !gathered.includes(i)) mark('#5ac0e0');
        }
        // you: an arrow
        // you: a dark arrow, pixel by pixel, pointing the way you face
        const [ax, ay] = Sim.DIRS[D.dir];
        const n = Math.max(5, cs + 1), bx = ox + D.x * cs + (cs - n) / 2, by = oy + D.y * cs + (cs - n) / 2;
        c.fillStyle = '#4a3440';
        for (let py = 0; py < n; py++) for (let px = 0; px < n; px++) {
            const lx = (px + 0.5) / n - 0.5, ly = (py + 0.5) / n - 0.5;
            const u = lx * ax + ly * ay, v = Math.abs(-lx * ay + ly * ax);   // u forward, v sideways
            if (u >= -0.45 && u <= 0.5 && v <= (0.5 - u) * 0.55) c.fillRect(Math.round(bx) + px, Math.round(by) + py, 1, 1);
        }
    }

    // ---------------------------------------------------------------- battle
    const bgCache = {};
    function battleBg(zone) {
        if (bgCache[zone]) return bgCache[zone];
        const b = document.createElement('canvas'); b.width = W; b.height = H;
        const c = b.getContext('2d');
        const sky = { forest: ['#bfe8c8', '#fff3d6'], beach: ['#9fd8f0', '#fff3d6'], castle: ['#d8c8e8', '#f4e6c8'], dungeon: ['#3a3058', '#6a5a7a'] }[zone];
        const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        if (zone === 'forest') { for (let x = -8; x < W; x += 26) drawTree(c, x, 40 + (x % 3) * 6, x % 4 === 0); c.fillStyle = '#86c96e'; c.fillRect(0, 108, W, 84); }
        else if (zone === 'beach') { c.fillStyle = '#5ac0e0'; c.fillRect(0, 70, W, 30); c.fillStyle = '#e8fbff'; for (let x = 0; x < W; x += 12) c.fillRect(x, 98, 6, 2); c.fillStyle = '#f6e0a8'; c.fillRect(0, 100, W, 92); }
        else if (zone === 'castle') { c.fillStyle = '#b8aca0'; c.fillRect(0, 20, W, 90); c.fillStyle = '#9a8e84'; for (let y = 20; y < 110; y += 10) c.fillRect(0, y, W, 1); for (let x = 30; x < W; x += 70) { c.fillStyle = '#7ab8e0'; c.fillRect(x, 36, 18, 28); c.fillStyle = '#c9504a'; c.fillRect(x + 30, 20, 16, 44); } c.fillStyle = '#5f9a5a'; for (let x = 0; x < W; x += 9) c.fillRect(x, 20 + (x % 5), 4, 12 + (x % 7)); c.fillStyle = '#c8bcae'; c.fillRect(0, 110, W, 82); }
        else { c.fillStyle = '#5a4a6a'; for (let x = 0; x < W; x += 40) c.fillRect(x, 0, 30, 110); c.fillStyle = '#8a7a8a'; c.fillRect(0, 110, W, 82); c.fillStyle = '#a8e0ff'; for (let k = 0; k < 20; k++) c.fillRect((k * 53) % W, (k * 29) % 100, 2, 2); }
        // a little ground shadow ring for the monster
        c.fillStyle = 'rgba(74,52,64,0.18)'; c.beginPath(); c.ellipse(160, 120, 44, 8, 0, 0, 7); c.fill();
        return (bgCache[zone] = b);
    }
    function drawBattle(G) {
        const B = G.battle;
        ctx.drawImage(battleBg(B.zone === 'dungeon' ? 'dungeon' : B.zone), 0, 0);
        const bob = Math.round(Math.sin(T.t * 3) * 3);
        if (!monGone || monGone < 0.8) {
            const s = 3;
            const img = Art.monster(B.mon);
            const off = monHit ? Math.round(Math.sin(T.t * 80) * 3) : 0;
            let alpha = 1, y = 120 - 32 * s + bob;
            if (monGone) { alpha = Math.max(0, 1 - monGone / 0.8); y -= monGone * 30; }
            ctx.globalAlpha = alpha;
            ctx.drawImage(img, 160 - 16 * s + off, y, 32 * s, 32 * s);
            if (monHit > 0.2) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(img, 160 - 16 * s + off, y, 32 * s, 32 * s); ctx.globalCompositeOperation = 'source-over'; }
            ctx.globalAlpha = 1;
            if (B.mon === 'ghost') text('z', 210, 30 - Math.floor(T.t * 6) % 8, '#cfe0ff');
        }
        // the monster's HP
        const w = 80, hpw = Math.round((B.hp / B.maxHp) * (w - 2));
        ctx.fillStyle = '#4a3440'; ctx.fillRect(120, 8, w, 7);
        ctx.fillStyle = '#fff3d6'; ctx.fillRect(121, 9, w - 2, 5);
        ctx.fillStyle = '#ff8aa8'; ctx.fillRect(121, 9, hpw, 5);
        // you from behind, with your pet
        ctx.drawImage(Art.chibi(G.player.look, 32, 0, 0), 36, 128, 64, 64);
        ctx.drawImage(Art.pet(G.player.look.pet, Math.floor(T.t * 3) % 2), 100, 166, 24, 24);
    }

    // ---------------------------------------------------------------- public
    return { init, frame, onEvents, busy, hitVillage, tileAt, drawMinimap, W, H, get canvas() { return cv; }, villagerAt, HOUSES, MY_HOUSE, MAILBOX };
})();
