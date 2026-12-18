// Hearthbloom: the simulation. Pure: no DOM, no Math.random, no clock, no storage.
// Turn based: every player action is one act(G, cmd). The view and the UI read G and drain G.events.

const Sim = (() => {
    const SAVE_V = 1;
    const OW = 20, OH = 12;               // outdoor map size in tiles
    const DN = 15;                        // dungeon floor size in cells
    const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // N E S W

    // ---------------------------------------------------------------- randomness
    function mix(a) {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return [a, ((t ^ (t >>> 14)) >>> 0) / 4294967296];
    }
    function rand(G) { const [s, r] = mix(G.rs); G.rs = s; return r; }
    function rint(G, lo, hi) { return lo + Math.floor(rand(G) * (hi - lo + 1)); }
    function pick(G, arr) { return arr[Math.floor(rand(G) * arr.length)]; }
    function hash(...ns) {
        let h = 2166136261;
        for (const n of ns) { h = Math.imul(h ^ (n | 0), 16777619); h ^= h >>> 13; }
        return h >>> 0;
    }
    /** A private stream for generating a map, so it never shifts with the game's own rolls. */
    function stream(seed) {
        let s = seed | 0;
        const r = () => { const [n, v] = mix(s); s = n; return v; };
        r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
        r.pick = (a) => a[Math.floor(r() * a.length)];
        return r;
    }
    function weighted(rf, pairs) {
        let tot = 0;
        for (const [, w] of pairs) tot += w;
        let x = rf() * tot;
        for (const [v, w] of pairs) { x -= w; if (x < 0) return v; }
        return pairs[pairs.length - 1][0];
    }
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const ev = (G, type, o = {}) => G.events.push({ type, ...o });

    // ---------------------------------------------------------------- new game
    function newGame(seed = 1) {
        const G = {
            v: SAVE_V, seed: seed >>> 0, rs: hash(seed, 77),
            mode: 'create', phase: 'morning', day: 0,
            hp: 20, maxHp: 20, energy: 10, maxEnergy: 10, acorns: 20, happiness: 0,
            invCap: 30, inv: {}, codex: {}, found: 0, home: { store: {}, lvl: 0 },
            love: newLove(),
            mons: {}, friends: {}, residents: VILLAGER_IDS.filter((v) => VILLAGERS[v].start),
            decor: [], unlocked: ['forest'], milestone: 0, festival: false,
            requests: [], nextReq: 1,
            player: { name: 'Wren', look: { skin: 0, hairStyle: 0, hairColor: 2, eyes: 0, outfit: 0, outfitColor: 0, acc: 0, pet: 0 } },
            equip: { weapon: 'wooden_spoon', shield: null },
            zone: null, trips: 0, today: [],
            dun: { floor: 1, maxFloor: 1, x: 1, y: 1, dir: 2, explored: {}, opened: {}, revealed: {}, gathered: {} },
            battle: null, calm: 0,
            stats: { requests: 0, battles: 0, wins: 0, friends: 0, naps: 0, chests: 0, secrets: 0 },
            events: [],
        };
        for (const v of VILLAGER_IDS) G.friends[v] = 0;
        addItem(G, 'wooden_spoon', 1, true);
        addItem(G, 'berry_jam', 2, true);
        addItem(G, 'sea_salt_cookie', 1, true);
        G.found = 0;
        G.events.length = 0;
        return G;
    }

    // your sweetheart's side of things: hearts, where she is, the parcel on its way, and every letter she sent
    function newLove() {
        return { name: SWEETHEART.name, hearts: 0, replies: 0, sent: 0, parcel: null, nextCard: 2, mail: [], nextMail: 1, compass: false, given: {} };
    }

    // ---------------------------------------------------------------- inventory
    const bagCount = (G) => Object.values(G.inv).reduce((a, b) => a + b, 0);
    const has = (G, id, n = 1) => (G.inv[id] || 0) >= n;
    function addItem(G, id, n = 1, force = false) {
        const room = force ? n : Math.max(0, Math.min(n, G.invCap - bagCount(G)));
        const isNew = !G.codex[id];
        G.codex[id] = 1;
        if (room > 0) { G.inv[id] = (G.inv[id] || 0) + room; G.found += room; }
        if (room < n) ev(G, 'bagFull', { item: id });
        return { got: room, isNew };
    }
    function takeItem(G, id, n = 1) {
        if (!has(G, id, n)) return false;
        G.inv[id] -= n;
        if (G.inv[id] <= 0) delete G.inv[id];
        if (G.equip.weapon === id && !G.inv[id]) G.equip.weapon = 'wooden_spoon' in G.inv ? 'wooden_spoon' : null;
        if (G.equip.shield === id && !G.inv[id]) G.equip.shield = null;
        return true;
    }
    // the cottage chest: what you own is the bag plus the chest, but only the bag goes out the door
    const homeCount = (G) => Object.values(G.home.store).reduce((a, b) => a + b, 0);
    const homeCap = (G) => HOME_LEVELS[G.home.lvl].cap;
    const owned = (G, id) => (G.inv[id] || 0) + (G.home.store[id] || 0);
    // how many of id may leave the bag: never the last copy of something you are wearing
    function movable(G, id) {
        const n = G.inv[id] || 0;
        return (G.equip.weapon === id || G.equip.shield === id) ? Math.max(0, n - 1) : n;
    }
    function stash(G, id, n) {
        const k = Math.min(n, movable(G, id), homeCap(G) - homeCount(G));
        if (k <= 0) return 0;
        G.inv[id] -= k;
        if (G.inv[id] <= 0) delete G.inv[id];
        G.home.store[id] = (G.home.store[id] || 0) + k;
        return k;
    }
    // what you can hand over or use up: the bag (keeping the last worn copy) and the chest
    const spare = (G, id) => movable(G, id) + (G.home.store[id] || 0);
    function takeOwned(G, id, n) {
        const fromBag = Math.min(n, movable(G, id));
        if (fromBag) takeItem(G, id, fromBag);
        const rest = n - fromBag;
        if (rest > 0) { G.home.store[id] -= rest; if (G.home.store[id] <= 0) delete G.home.store[id]; }
    }
    // put n of id into the bag, then the chest; returns how many did not fit
    function giveHome(G, id, n) {
        const isNew = !G.codex[id];
        G.codex[id] = 1;
        const a = Math.max(0, Math.min(n, G.invCap - bagCount(G)));
        if (a) G.inv[id] = (G.inv[id] || 0) + a;
        const b = Math.max(0, Math.min(n - a, homeCap(G) - homeCount(G)));
        if (b) G.home.store[id] = (G.home.store[id] || 0) + b;
        G.found += a + b;
        return { left: n - a - b, isNew, toChest: b };
    }
    function fetchHome(G, id, n) {
        const k = Math.min(n, G.home.store[id] || 0, G.invCap - bagCount(G));
        if (k <= 0) return 0;
        G.home.store[id] -= k;
        if (G.home.store[id] <= 0) delete G.home.store[id];
        G.inv[id] = (G.inv[id] || 0) + k;
        return k;
    }
    const atk = (G) => (G.equip.weapon ? ITEMS[G.equip.weapon].atk : 0);
    const def = (G) => (G.equip.shield ? ITEMS[G.equip.shield].def : 0);
    const codexPct = (G) => Math.floor((Object.keys(G.codex).length / ITEM_IDS.length) * 100);
    function gain(G, id, n, source) {
        const r = addItem(G, id, n);
        if (r.got > 0) {
            for (let i = 0; i < r.got; i++) G.today.push(id);
            ev(G, 'item', { item: id, n: r.got, isNew: r.isNew, source });
        }
        return r.got;
    }

    // ---------------------------------------------------------------- loot tables
    function pool(zone) { return ITEM_IDS.filter((id) => ITEMS[id].zones.includes(zone)); }
    /** One gathered item for a zone. Deeper dungeon floors lean rarer; undiscovered things get a nudge. */
    function rollItem(G, zone, floor = 0, minRarity = 0) {
        const p = pool(zone);
        const rar = [0, 1, 2, 3].filter((r) => r >= minRarity && p.some((id) => ITEMS[id].rarity === r));
        const boost = zone === 'dungeon' ? floor : 0;
        const r = weighted(() => rand(G), rar.map((x) => [x, RARITY_WEIGHT[x] * (x >= 2 ? 1 + boost * 0.45 : 1)]));
        const of = p.filter((id) => ITEMS[id].rarity === r);
        const fresh = of.filter((id) => !G.codex[id]);
        return fresh.length && rand(G) < 0.45 ? pick(G, fresh) : pick(G, of);
    }
    function chestLoot(G, zone, floor = 0) {
        const owned = (id) => G.inv[id] || G.equip.weapon === id || G.equip.shield === id;
        const ok = (id) => ITEMS[id].chest === zone && (ITEMS[id].minFloor || 0) <= floor;
        const gear = ITEM_IDS.filter((id) => ok(id) && ITEMS[id].cat === 'gear' && !owned(id));
        if (gear.length && rand(G) < 0.45) return pick(G, gear);
        const special = ITEM_IDS.filter((id) => ok(id) && ITEMS[id].cat !== 'gear');
        if (special.length && rand(G) < 0.2) return pick(G, special);
        return rollItem(G, zone, floor, 1);
    }

    // ---------------------------------------------------------------- days and requests
    function obtainable(G, id) {
        const it = ITEMS[id];
        return it.zones.some((z) => G.unlocked.includes(z)) || !!it.price;
    }
    function makeRequest(G, who) {
        const busy = new Set(G.requests.map((r) => r.item));
        let cands = VILLAGERS[who].likes.filter((id) => obtainable(G, id) && !busy.has(id));
        if (!cands.length) cands = ['berry_jam', 'honey_tea', 'sea_salt_cookie'].filter((id) => !busy.has(id));
        if (!cands.length) return null;
        // neighbours mostly ask for things you would have to go and find: a hoard in the cottage chest
        // should not answer every request before you leave the house
        const fresh = cands.filter((id) => (G.inv[id] || 0) + (G.home.store[id] || 0) < 2);
        const item = pick(G, fresh.length && rand(G) < 0.85 ? fresh : cands);
        const r = ITEMS[item].rarity;
        const n = r === 0 ? rint(G, 2, 3) : r === 1 ? rint(G, 1, 2) : 1;
        const happy = RARITY_HAPPY[r] + (n >= 2 ? 1 : 0);
        const acorns = RARITY_VALUE[r] * n * 2 + 4;
        const req = { id: G.nextReq++, who, item, n, happy, acorns, line: rint(G, 0, VILLAGERS[who].ask.length - 1), day: G.day };
        G.requests.push(req);
        return req;
    }
    // ---------------------------------------------------------------- letters from far away
    const siteOf = (G) => DIG_SITES[Math.floor(G.love.replies / 2) % DIG_SITES.length];
    const siteIdx = (G) => Math.floor(G.love.replies / 2) % DIG_SITES.length;
    const andList = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
    const aName = (id) => { const n = ITEMS[id].name; return (/^[AEIOU]/.test(n) ? 'an ' : 'a ') + n; };
    function giftScore(id) {
        const it = ITEMS[id];
        return (SWEETHEART.loves.includes(id) ? 3 : SWEETHEART.likes.includes(id) ? 2 : it.craft ? 2 : 1) + (it.rarity >= 2 ? 1 : 0);
    }
    function greeting(G) {
        const h = G.love.hearts, P = G.player.name;
        return h < 24 ? `Dear ${P},` : h < 72 ? `My dearest ${P},` : `${P}, my love,`;
    }
    function signoff(G) {
        return pick(G, ['Yours, under the same stars,', 'With all my love, and a little sand,', 'Missing you from the far side of the map,', 'Love, from a tent full of maps,']) + '\n' + G.love.name;
    }
    function postMail(G, kind, lines, items, site = siteIdx(G)) {
        const L = G.love;
        const m = { id: L.nextMail++, day: G.day, kind, site, lines, items, encl: { ...items }, read: false };
        L.mail.push(m);
        // keep the post box tidy: the oldest letters that are read and empty go first
        while (L.mail.length > 60) { const i = L.mail.findIndex((x) => x.read && !Object.keys(x.items).length); if (i < 0) break; L.mail.splice(i, 1); }
        ev(G, 'mail', { id: m.id, kind });
        return m;
    }
    function writeCard(G) {
        const L = G.love, S = siteOf(G), small = pick(G, S.smalls);
        const first = !L.mail.length;
        const lines = [greeting(G)];
        if (first) {
            lines.push(`I have arrived at ${S.name}! The journey took forever, and I thought about you the whole way.`);
            lines.push('Will you write to me? Pack a parcel at the post desk in your cottage, and the post cart will find me wherever I am digging. I will send back whatever treasures I can.');
        } else lines.push(pick(G, S.news));
        lines.push(`Here is ${aName(small)} I found on my walk. For your workshop!`);
        lines.push(signoff(G));
        postMail(G, 'card', lines, { [small]: 1 });
    }
    function writeReply(G, P) {
        const L = G.love, S = siteOf(G), here = siteIdx(G);
        const score = P.items.reduce((a, id) => a + giftScore(id), 0);
        L.given = L.given || {};
        L.hearts += 1 + score + (P.letter === 'poem' ? 2 : P.letter === 'miss' ? 1 : 0);
        const lines = [greeting(G)];
        if (!P.items.length) lines.push('No parcel this time, but a letter from you is the best thing the post cart brings.');
        else {
            const best = P.items.slice().sort((a, b) => giftScore(b) - giftScore(a))[0], nm = ITEMS[best].name;
            const again = L.given[best] || 0;
            if (again >= 2) lines.push(pick(G, [`Another ${nm}! I am starting a collection. The others call it my Hearthbloom shelf.`, `One more ${nm}! I have lined them up along the tent pole, and they catch the morning light.`, `You know me too well: another ${nm}. I never get tired of them.`]));
            else if (again === 1) lines.push(pick(G, [`A second ${nm}! Now I have a matching pair, one for each pocket.`, `Another ${nm}! I gave the first one pride of place, and now this one gets the other side of the desk.`]));
            else if (SWEETHEART.loves.includes(best)) lines.push(pick(G, [`The ${nm}! How did you know? It is on my field desk right now, and everyone who walks past asks about it.`, `Oh, the ${nm}. I opened the parcel and had to sit down for a minute. It is perfect.`, `I have wanted ${aName(best)} for so long and never told anyone. You just knew.`]));
            else if (ITEMS[best].craft) lines.push(pick(G, [`You made the ${nm} yourself? I can tell, and I love it. I keep turning it over in my hands.`, `The ${nm} is so neatly made. I showed the whole team and said "my sweetheart made this" about nine times.`]));
            else if (SWEETHEART.likes.includes(best)) lines.push(pick(G, [`Thank you for the ${nm}! It made the whole tent feel like Hearthbloom.`, `The ${nm} smells like home. I keep it by my pillow.`, `A ${nm}! A little piece of Hearthbloom, all the way out here.`]));
            else lines.push(pick(G, [`The ${nm} arrived safe in your neat brown paper. Thank you, love.`, `Thank you for the ${nm}. The post cart driver said it was the best-wrapped parcel on the whole route.`]));
            for (const id of new Set(P.items)) L.given[id] = (L.given[id] || 0) + 1;
            const others = [...new Set(P.items.filter((id) => id !== best))].map((id) => ITEMS[id].name);
            if (others.length) lines.push(`And the ${andList(others)}, too! You spoil me.`);
        }
        const vn = VILLAGERS[pick(G, G.residents)].name;
        if (P.letter === 'news') lines.push(pick(G, [`I laughed at your news from home. Tell ${vn} I said hello!`, `Your news made me so homesick, in the nicest way. Is ${vn} still doing that thing they always do? Of course they are.`, `I read your news out loud at supper. Everyone wants to visit Hearthbloom now, especially to meet ${vn}.`]));
        else if (P.letter === 'miss') lines.push(pick(G, ['I miss you too. I keep your letters tucked in my hat band, so they come everywhere with me.', 'I miss you too, every day. When I look up at night I remember we see the same moon.', 'I miss you too. I counted: it is exactly halfway around the world, and I would walk it.']));
        else if (P.letter === 'poem') lines.push(pick(G, ['Your poem! I read it aloud to the whole camp, then sent everyone away so I could read it again by myself.', 'I have learned your poem by heart. I say it to myself while I sift the sand.', 'Another poem! I pressed it inside my field journal, between a map and a dried flower.']));
        if (P.letter === 'dig') lines.push(pick(G, S.dig)); else lines.push(pick(G, S.news));
        // the enclosure: one artifact from this dig (the rare ones only for a lovely parcel), and small finds
        const items = {};
        const arts = S.artifacts.filter((id) => ITEMS[id].rarity < 3 || score >= 5);
        const fresh = arts.filter((id) => !G.codex[id]);
        const art = arts.length ? pick(G, fresh.length ? fresh : arts) : null;
        if (art) items[art] = 1;
        const nSmall = 1 + (score >= 3 ? 1 : 0) + (score >= 6 ? 1 : 0) + (art ? 0 : 1);
        for (let i = 0; i < nSmall; i++) { const sm = pick(G, S.smalls); items[sm] = (items[sm] || 0) + 1; }
        const smallNames = andList(Object.keys(items).filter((id) => id !== art).map((id) => (items[id] > 1 ? `${items[id]} ${ITEMS[id].name}s` : aName(id))));
        lines.push(art ? `I have tucked in ${aName(art)} from the dig (the team said I could keep this one), and ${smallNames} for your workshop.`
            : `Nothing from the dig this time; I am saving something special for a very special parcel. Here are ${smallNames} for your workshop.`);
        if (!L.compass && L.hearts >= SWEETHEART.compassAt) {
            L.compass = true;
            items.brass_compass = 1;
            lines.push('I am also sending my compass. I have carried it on every dig, and the needle has always pointed to you. Keep it safe until I come home.');
        }
        lines.push(signoff(G));
        L.replies++;
        const m = postMail(G, 'reply', lines, items, here);
        m.hearts = L.hearts;
        // two replies from each place, then she packs up for the next dig
        if (L.replies % 2 === 0) ev(G, 'newSite', { site: siteIdx(G) });
    }
    function postDay(G) {
        const L = G.love, leg = G.residents.includes('pebble') ? 1 : 2;
        const P = L.parcel;
        let wrote = false;
        if (P) {
            if (!P.got && G.day >= P.arrive) { P.got = true; P.reply = G.day + leg; ev(G, 'parcelGot'); }
            if (P.got && G.day >= P.reply) { writeReply(G, P); L.parcel = null; wrote = true; }
        }
        if (!wrote && G.day >= L.nextCard) { writeCard(G); wrote = true; }
        if (wrote && L.nextCard <= G.day) L.nextCard = G.day + rint(G, 5, 7);
    }
    const unread = (G) => G.love.mail.filter((m) => !m.read).length;
    const loveHearts = (G) => Math.min(10, Math.floor(G.love.hearts / SWEETHEART.heartPts));
    function canWrite(G, kind) {
        const k = LETTER_KINDS[kind];
        return !!k && (!k.needs || owned(G, k.needs) > 0);
    }
    function canCraft(G, r) { return Object.keys(r.use).every((id) => spare(G, id) >= r.use[id]); }
    // room for what a recipe makes, counting the room its ingredients leave behind in the bag
    function craftRoom(G, r) {
        const freed = Object.keys(r.use).reduce((a, id) => a + Math.min(r.use[id], movable(G, id)), 0);
        return Math.max(0, G.invCap - bagCount(G)) + freed + Math.max(0, homeCap(G) - homeCount(G)) >= (r.n || 1);
    }

    function startDay(G, why = 'sleep') {
        G.day += 1;
        G.phase = 'morning';
        G.mode = 'village';
        G.hp = G.maxHp;
        G.energy = G.maxEnergy;
        G.zone = null;
        G.battle = null;
        G.trips = 0;
        G.today = [];
        G.dun.gathered = {};
        const visitors = [];
        const open = G.requests.length;
        if (open < 3) {
            const want = Math.min(3 - open, rint(G, 1, 3));
            const free = G.residents.filter((v) => !G.requests.some((r) => r.who === v));
            for (let i = 0; i < want && free.length; i++) {
                const who = free.splice(Math.floor(rand(G) * free.length), 1)[0];
                if (makeRequest(G, who)) visitors.push(who);
            }
        }
        const before = unread(G);
        postDay(G);
        ev(G, 'day', { day: G.day, visitors, why, mail: unread(G) - before });
    }
    function applyMilestones(G) {
        while (G.milestone < MILESTONES.length && G.happiness >= MILESTONES[G.milestone].at) {
            const m = MILESTONES[G.milestone++];
            G.decor.push(m.id);
            if (m.unlock && !G.unlocked.includes(m.unlock)) G.unlocked.push(m.unlock);
            if (m.invCap) G.invCap += m.invCap;
            if (m.maxEnergy) { G.maxEnergy += m.maxEnergy; G.energy += m.maxEnergy; }
            if (m.maxHp) { G.maxHp += m.maxHp; G.hp += m.maxHp; }
            if (m.resident && !G.residents.includes(m.resident)) G.residents.push(m.resident);
            ev(G, 'milestone', { id: m.id, text: m.text, unlock: m.unlock || null, resident: m.resident || null });
            if (m.id === 'festival') { G.festival = true; ev(G, 'festival'); }
        }
    }
    function befriendVillager(G, who) {
        const h = G.friends[who] = Math.min(10, G.friends[who] + 1);
        const v = VILLAGERS[who];
        if (h === 3) {
            addItem(G, 'honey_tea', 1, true); addItem(G, 'clover_muffin', 1, true);
            ev(G, 'friend', { who, hearts: h, text: `${v.name} tucked a Honey Tea and a Clover Muffin into your bag.` });
        } else if (h === 6) {
            G.maxEnergy += 1; G.energy += 1;
            ev(G, 'friend', { who, hearts: h, text: `${v.name} taught you a trick for pacing yourself. Max energy +1!` });
        } else if (h === 10) {
            G.maxHp += 2; G.hp += 2;
            ev(G, 'friend', { who, hearts: h, text: `You and ${v.name} are best friends! Max HP +2.` });
        }
    }

    // ---------------------------------------------------------------- outdoor zones
    function blockedTile(t) { return t >= 3 && t !== 7; }
    function genOutdoor(G, zone) {
        const r = stream(hash(G.seed, G.day, ZONE_IDS.indexOf(zone), G.trips, 9));
        const W = OW, H = OH, T = new Array(W * H).fill(0);
        const set = (x, y, v) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) T[y * W + x] = v; };
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!x || !y || x === W - 1 || y === H - 1) T[y * W + x] = 6;
        const ex = 10, ey = H - 1;
        T[ey * W + ex] = 7;
        if (zone === 'forest') {
            const sx = r.int(4, 15);
            let x = sx;
            const bridge = r.int(3, H - 4);
            for (let y = 1; y < H - 1; y++) {
                set(x, y, y === bridge ? 1 : 5);
                if (r() < 0.35) { const nx = clamp(x + (r() < 0.5 ? -1 : 1), 3, W - 4); set(nx, y, y === bridge ? 1 : 5); x = nx; }
            }
            for (let y = 1; y < H - 1; y++) for (let x2 = 1; x2 < W - 1; x2++) {
                if (T[y * W + x2]) continue;
                const q = r();
                T[y * W + x2] = q < 0.15 ? 3 : q < 0.21 ? 4 : q < 0.31 ? 2 : 0;
            }
        } else if (zone === 'beach') {
            const shore = [];
            let d = r.int(2, 3);
            for (let x2 = 1; x2 < W - 1; x2++) { d = clamp(d + (r() < 0.3 ? (r() < 0.5 ? -1 : 1) : 0), 2, 4); shore[x2] = d; }
            for (let x2 = 1; x2 < W - 1; x2++) {
                for (let y = 1; y <= shore[x2]; y++) set(x2, y, 5);
                set(x2, shore[x2] + 1, 1);
            }
            for (let y = 1; y < H - 1; y++) for (let x2 = 1; x2 < W - 1; x2++) {
                if (T[y * W + x2]) continue;
                const q = r();
                T[y * W + x2] = q < 0.07 ? 3 : q < 0.14 ? 4 : q < 0.22 ? 2 : 0;
            }
        } else {
            // castle courtyard: hedges, pillars, a rug down the middle, a fountain
            for (let y = 1; y < H - 1; y++) for (let x2 = 1; x2 < W - 1; x2++) {
                const q = r();
                T[y * W + x2] = q < 0.08 ? 3 : q < 0.17 ? 4 : q < 0.24 ? 2 : 0;
            }
            for (let y = 1; y < H - 1; y++) { set(9, y, 1); set(10, y, 1); }
            const fx = r.pick([4, 14]), fy = r.int(3, 6);
            set(fx, fy, 5); set(fx + 1, fy, 5); set(fx, fy + 1, 5); set(fx + 1, fy + 1, 5);
        }
        // the way in stays clear
        for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1]]) set(ex + dx, ey - 1 + dy, zone === 'castle' ? 1 : 0);
        // reachable from the entrance
        const seen = new Uint8Array(W * H), q = [(ey - 1) * W + ex];
        seen[q[0]] = 1;
        while (q.length) {
            const i = q.shift(), x0 = i % W, y0 = (i / W) | 0;
            for (const [dx, dy] of DIRS) {
                const j = (y0 + dy) * W + x0 + dx;
                if (!seen[j] && !blockedTile(T[j]) && T[j] !== 7) { seen[j] = 1; q.push(j); }
            }
        }
        // fill unreachable pockets so every open tile can be walked to
        for (let i = 0; i < W * H; i++) if (!seen[i] && !blockedTile(T[i]) && T[i] !== 7) T[i] = 4;
        const spots = [];
        for (let i = 0; i < W * H; i++) {
            if (!seen[i]) continue;
            const x0 = i % W, y0 = (i / W) | 0;
            if (Math.abs(x0 - ex) + Math.abs(y0 - (ey - 1)) < 3) continue;
            spots.push(i);
        }
        // shuffle
        for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
        const objs = [];
        const take = (k, extra = {}) => { const i = spots.pop(); if (i !== undefined) objs.push({ x: i % W, y: (i / W) | 0, k, done: false, ...extra }); };
        const nGather = 8 + Math.floor(G.maxEnergy / 6);
        for (let i = 0; i < nGather; i++) take('spot');
        take('chest');
        if (r() < 0.4) take('chest');
        if (r() < 0.75) take('event', { ev: r.pick(OUTDOOR_EVENT_IDS) });
        return { id: zone, w: W, h: H, t: T, objs, x: ex, y: ey - 1, face: 0, exit: { x: ex, y: ey } };
    }
    function zoneObj(G, x, y) { return G.zone.objs.find((o) => o.x === x && o.y === y && !o.done) || null; }
    function tryEncounter(G, zone, floor) {
        G.calm++;
        const need = zone === 'dungeon' ? 5 : 7;
        const chance = zone === 'dungeon' ? 0.07 + floor * 0.012 : 0.06;
        if (G.calm >= need && rand(G) < chance) { startBattle(G, zone, floor); return true; }
        return false;
    }
    function outdoorMove(G, dir) {
        const Z = G.zone;
        Z.face = dir;
        const nx = Z.x + DIRS[dir][0], ny = Z.y + DIRS[dir][1];
        const t = Z.t[ny * Z.w + nx];
        if (t === 7) { ev(G, 'leaveZone', { zone: Z.id }); G.mode = 'map'; G.zone = null; return true; }
        if (blockedTile(t)) { ev(G, 'bump'); return false; }
        Z.x = nx; Z.y = ny;
        ev(G, 'step', { x: nx, y: ny });
        const o = zoneObj(G, nx, ny);
        if (o) { touchObj(G, o); return true; }
        tryEncounter(G, Z.id, 0);
        return true;
    }
    function touchObj(G, o) {
        const zone = G.zone.id;
        if (o.k === 'spot') {
            if (G.energy <= 0) { ev(G, 'tired'); return; }
            G.energy -= 1;
            o.done = true;
            const id = rollItem(G, zone);
            const n = ITEMS[id].rarity === 0 && rand(G) < 0.35 ? 2 : 1;
            ev(G, 'gather', { x: o.x, y: o.y, item: id });
            gain(G, id, n, 'gather');
        } else if (o.k === 'chest') {
            o.done = true;
            G.stats.chests++;
            const a = rint(G, 4, 10);
            G.acorns += a;
            const id = chestLoot(G, zone, 0);
            ev(G, 'chest', { x: o.x, y: o.y, item: id, acorns: a });
            gain(G, id, 1, 'chest');
        } else if (o.k === 'event') {
            o.done = true;
            outdoorEvent(G, o);
        }
    }
    function outdoorEvent(G, o) {
        const E = OUTDOOR_EVENTS[o.ev];
        ev(G, 'event', { ev: o.ev, name: E.name, text: E.text, x: o.x, y: o.y });
        if (o.ev === 'picnic') gain(G, pick(G, ['berry_jam', 'sea_salt_cookie', 'honey_tea', 'clover_muffin']), 1, 'event');
        else if (o.ev === 'frog') { const a = rint(G, 5, 12); G.acorns += a; ev(G, 'acorns', { n: a }); }
        else if (o.ev === 'fairy') { const e = Math.min(3, G.maxEnergy - G.energy); G.energy += e; G.hp = G.maxHp; ev(G, 'rest', { energy: e }); }
        else if (o.ev === 'well') {
            if (G.acorns > 0) { G.acorns -= 1; gain(G, rollItem(G, G.zone.id, 0, 1), 1, 'event'); }
            else ev(G, 'note', { text: 'No acorns to toss. The well understands.' });
        } else if (o.ev === 'cat') { G.hp = Math.min(G.maxHp, G.hp + 5); ev(G, 'heal', { n: 5 }); }
    }
    /** Shortest walk from the player to (tx, ty) on the current outdoor map, as a list of directions. */
    function outdoorPath(G, tx, ty) {
        return pathOn(G, tx, ty, true) || pathOn(G, tx, ty, false);
    }
    function pathOn(G, tx, ty, avoid) {
        const Z = G.zone;
        if (!Z) return null;
        const W = Z.w, start = Z.y * W + Z.x, goal = ty * W + tx;
        if (tx < 0 || ty < 0 || tx >= W || ty >= Z.h) return null;
        const prev = new Int32Array(W * Z.h).fill(-1), pd = new Int8Array(W * Z.h);
        prev[start] = start;
        const q = [start];
        while (q.length) {
            const i = q.shift();
            if (i === goal) break;
            const x0 = i % W, y0 = (i / W) | 0;
            for (let d = 0; d < 4; d++) {
                const x1 = x0 + DIRS[d][0], y1 = y0 + DIRS[d][1];
                if (x1 < 0 || y1 < 0 || x1 >= W || y1 >= Z.h) continue;
                const j = y1 * W + x1;
                if (prev[j] !== -1) continue;
                const t = Z.t[j];
                if (blockedTile(t) || (t === 7 && j !== goal)) continue;
                // walk around unopened things unless they are the goal
                if (avoid && j !== goal && Z.objs.some((o) => !o.done && o.x === x1 && o.y === y1)) continue;
                prev[j] = i; pd[j] = d; q.push(j);
            }
        }
        if (prev[goal] === -1) return null;
        const out = [];
        for (let i = goal; i !== start; i = prev[i]) out.push(pd[i]);
        return out.reverse();
    }

    // ---------------------------------------------------------------- dungeon
    const dunCache = new Map();
    /** The fixed layout of a floor: cells 0 floor, 1 wall, 2 secret wall. Same seed, same floor, same map. */
    function dunMap(seed, floor) {
        const key = seed + ':' + floor;
        if (dunCache.has(key)) return dunCache.get(key);
        const r = stream(hash(seed, floor, 4242));
        const N = DN, C = new Uint8Array(N * N).fill(1);
        const at = (x, y) => y * N + x;
        // recursive backtracker on odd cells
        const st = [[1, 1]];
        C[at(1, 1)] = 0;
        while (st.length) {
            const [x, y] = st[st.length - 1];
            const nb = [];
            for (const [dx, dy] of DIRS) {
                const x2 = x + dx * 2, y2 = y + dy * 2;
                if (x2 > 0 && y2 > 0 && x2 < N - 1 && y2 < N - 1 && C[at(x2, y2)]) nb.push([x2, y2, dx, dy]);
            }
            if (!nb.length) { st.pop(); continue; }
            const [x2, y2, dx, dy] = r.pick(nb);
            C[at(x + dx, y + dy)] = 0; C[at(x2, y2)] = 0;
            st.push([x2, y2]);
        }
        // open some dead ends into loops, and carve a couple of little rooms
        const openN = (x, y) => DIRS.filter(([dx, dy]) => !C[at(x + dx, y + dy)]).length;
        for (let y = 1; y < N - 1; y += 2) for (let x = 1; x < N - 1; x += 2) {
            if (openN(x, y) === 1 && r() < 0.35) {
                const opts = DIRS.filter(([dx, dy]) => C[at(x + dx, y + dy)] && x + dx * 2 > 0 && y + dy * 2 > 0 && x + dx * 2 < N - 1 && y + dy * 2 < N - 1);
                if (opts.length) { const [dx, dy] = r.pick(opts); C[at(x + dx, y + dy)] = 0; }
            }
        }
        for (let k = 0; k < 2; k++) {
            const rx = r.pick([3, 5, 7, 9]), ry = r.pick([3, 5, 7, 9]);
            for (let y = ry; y < ry + 3; y++) for (let x = rx; x < rx + 3; x++) C[at(x, y)] = 0;
        }
        const bfs = (sx, sy) => {
            const D = new Int16Array(N * N).fill(-1), q = [at(sx, sy)];
            D[q[0]] = 0;
            while (q.length) {
                const i = q.shift(), x = i % N, y = (i / N) | 0;
                for (const [dx, dy] of DIRS) {
                    const j = at(x + dx, y + dy);
                    if (D[j] < 0 && !C[j]) { D[j] = D[i] + 1; q.push(j); }
                }
            }
            return D;
        };
        const start = at(1, 1);
        const D = bfs(1, 1);
        let stairs = start, far = 0;
        for (let i = 0; i < N * N; i++) if (D[i] > far) { far = D[i]; stairs = i; }
        // secret walls: a wall between two open cells that are far apart by walking
        const secrets = [];
        const cand = [];
        for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
            if (!C[at(x, y)]) continue;
            for (const [a, b] of [[at(x - 1, y), at(x + 1, y)], [at(x, y - 1), at(x, y + 1)]]) {
                if (!C[a] && !C[b] && D[a] >= 0 && D[b] >= 0 && Math.abs(D[a] - D[b]) >= 12) cand.push(at(x, y));
            }
        }
        for (let k = 0; k < 2 && cand.length; k++) {
            const i = cand.splice(Math.floor(r() * cand.length), 1)[0];
            C[i] = 2; secrets.push(i);
        }
        // chests in dead ends
        const dead = [];
        for (let i = 0; i < N * N; i++) {
            const x = i % N, y = (i / N) | 0;
            if (!C[i] && i !== start && i !== stairs && x > 0 && y > 0 && x < N - 1 && y < N - 1 && DIRS.filter(([dx, dy]) => C[at(x + dx, y + dy)] !== 1).length === 1) dead.push(i);
        }
        const chests = [];
        while (chests.length < 3 && dead.length) chests.push(dead.splice(Math.floor(r() * dead.length), 1)[0]);
        // too few dead ends after the loops were opened: use the farthest corners instead
        if (chests.length < 3) {
            const far2 = [];
            for (let i = 0; i < N * N; i++) if (!C[i] && D[i] > 4 && i !== stairs && !chests.includes(i)) far2.push(i);
            far2.sort((a, b) => D[b] - D[a]);
            for (let k = 0; chests.length < 3 && k < far2.length; k += 3) chests.push(far2[k]);
        }
        const M = { n: N, c: C, start, stairs, secrets, chests, dist: D };
        dunCache.set(key, M);
        return M;
    }
    function dunCell(G, f, x, y) {
        const M = dunMap(G.seed, f);
        if (x < 0 || y < 0 || x >= M.n || y >= M.n) return 1;
        const i = y * M.n + x, c = M.c[i];
        if (c === 2 && (G.dun.revealed[f] || []).includes(i)) return 0;
        return c;
    }
    /** Today's glowing gather points on a floor (they come back every morning). */
    function dunGather(G, f) {
        const M = dunMap(G.seed, f);
        const r = stream(hash(G.seed, f, G.day, 31));
        const open = [];
        for (let i = 0; i < M.n * M.n; i++) if (!M.c[i] && i !== M.start && i !== M.stairs && !M.chests.includes(i)) open.push(i);
        const out = [];
        for (let k = 0; k < 4 + Math.min(2, f - 1) && open.length; k++) out.push(open.splice(Math.floor(r() * open.length), 1)[0]);
        return out;
    }
    function explore(G) {
        const f = G.dun.floor, M = dunMap(G.seed, f);
        let s = G.dun.explored[f];
        if (!s || s.length !== M.n * M.n) s = '0'.repeat(M.n * M.n);
        const a = s.split('');
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const x = G.dun.x + dx, y = G.dun.y + dy;
            if (x >= 0 && y >= 0 && x < M.n && y < M.n) a[y * M.n + x] = '1';
        }
        // and straight ahead, as far as the eye sees
        const [fx, fy] = DIRS[G.dun.dir];
        for (let k = 1; k < 5; k++) {
            const x = G.dun.x + fx * k, y = G.dun.y + fy * k;
            if (x < 0 || y < 0 || x >= M.n || y >= M.n) break;
            a[y * M.n + x] = '1';
            for (const [sx, sy] of [[fy, -fx], [-fy, fx]]) {
                const x2 = x + sx, y2 = y + sy;
                if (x2 >= 0 && y2 >= 0 && x2 < M.n && y2 < M.n) a[y2 * M.n + x2] = '1';
            }
            if (dunCell(G, f, x, y)) break;
        }
        G.dun.explored[f] = a.join('');
    }
    function enterFloor(G, f, atStairs = false) {
        const M = dunMap(G.seed, f);
        G.dun.floor = f;
        G.dun.maxFloor = Math.max(G.dun.maxFloor, f);
        const i = atStairs ? M.stairs : M.start;
        G.dun.x = i % M.n; G.dun.y = (i / M.n) | 0;
        // face the first open way
        for (let d = 0; d < 4; d++) {
            const dd = (2 + d) % 4;
            if (!dunCell(G, f, G.dun.x + DIRS[dd][0], G.dun.y + DIRS[dd][1])) { G.dun.dir = dd; break; }
        }
        explore(G);
        ev(G, 'floor', { floor: f });
    }
    function dunStep(G, rel) {
        const d = G.dun, f = d.floor;
        const dir = rel === 'f' ? d.dir : rel === 'b' ? (d.dir + 2) % 4 : rel === 'l' ? (d.dir + 3) % 4 : (d.dir + 1) % 4;
        const nx = d.x + DIRS[dir][0], ny = d.y + DIRS[dir][1];
        const c = dunCell(G, f, nx, ny);
        const M = dunMap(G.seed, f), i = ny * M.n + nx;
        if (c === 2) {
            (d.revealed[f] = d.revealed[f] || []).push(i);
            G.stats.secrets++;
            ev(G, 'secret', { x: nx, y: ny });
        } else if (c) { ev(G, 'bump'); return false; }
        d.x = nx; d.y = ny;
        explore(G);
        ev(G, 'step', { x: nx, y: ny, rel });
        // things on the floor
        if (M.chests.includes(i) && !(d.opened[f] || []).includes(i)) {
            (d.opened[f] = d.opened[f] || []).push(i);
            G.stats.chests++;
            const a = rint(G, 6, 12) + f * 2;
            G.acorns += a;
            const id = chestLoot(G, 'dungeon', f);
            ev(G, 'chest', { item: id, acorns: a });
            gain(G, id, 1, 'chest');
            return true;
        }
        if (dunGather(G, f).includes(i) && !(d.gathered[f] || []).includes(i)) {
            if (G.energy <= 0) { ev(G, 'tired'); return true; }
            G.energy -= 1;
            (d.gathered[f] = d.gathered[f] || []).push(i);
            const id = rollItem(G, 'dungeon', f);
            ev(G, 'gather', { item: id });
            gain(G, id, ITEMS[id].rarity === 0 && rand(G) < 0.35 ? 2 : 1, 'gather');
            return true;
        }
        if (i === M.stairs) { ev(G, 'stairsHere', { down: true }); return true; }
        if (i === M.start) { ev(G, 'stairsHere', { down: false }); return true; }
        tryEncounter(G, 'dungeon', f);
        return true;
    }
    function dunTurn(G, s) { G.dun.dir = (G.dun.dir + (s > 0 ? 1 : 3)) % 4; explore(G); ev(G, 'turn', { s }); return true; }
    function dunStairs(G) {
        const M = dunMap(G.seed, G.dun.floor), i = G.dun.y * M.n + G.dun.x;
        if (i === M.stairs) {
            if (G.dun.floor >= DUNGEON_FLOORS) { ev(G, 'note', { text: 'The stairs end in a cosy nook full of glowing moss. This is the bottom!' }); return false; }
            enterFloor(G, G.dun.floor + 1, false);
            return true;
        }
        if (i === M.start) {
            if (G.dun.floor === 1) { ev(G, 'leaveZone', { zone: 'dungeon' }); G.mode = 'map'; return true; }
            enterFloor(G, G.dun.floor - 1, true);
            return true;
        }
        return false;
    }

    // ---------------------------------------------------------------- battles
    function startBattle(G, zone, floor) {
        G.calm = 0;
        const tier = zone === 'forest' ? 0 : zone === 'beach' ? 1 : zone === 'castle' ? 2 : 2 + floor;
        const id = pick(G, ZONES[zone].monsters);
        const m = MONSTERS[id];
        const hp = m.hp + tier * 2;
        G.battle = { mon: id, hp, maxHp: hp, atk: m.atk + Math.floor(tier / 2), def: m.def + (tier >= 4 ? 1 : 0), acorns: m.acorns + tier * 2,
            zone, floor, from: G.mode, over: null, log: [`A ${m.name} bounces up to say hello!`] };
        G.mons[id] = G.mons[id] || { seen: 0, won: 0, friend: 0 };
        G.mons[id].seen++;
        G.stats.battles++;
        G.mode = 'battle';
        ev(G, 'battle', { mon: id });
    }
    function blog(G, s) { G.battle.log.push(s); if (G.battle.log.length > 6) G.battle.log.shift(); }
    function monsterTurn(G) {
        const B = G.battle, m = MONSTERS[B.mon];
        if (rand(G) < 0.3) { blog(G, `The ${m.name} ${pick(G, m.idle)}.`); ev(G, 'monIdle'); return; }
        const dmg = Math.max(0, B.atk + rint(G, -1, 1) - def(G));
        G.hp = Math.max(0, G.hp - dmg);
        blog(G, dmg ? `The ${m.name} bumps you for ${dmg}!` : `The ${m.name} bumps into your shield. Boing!`);
        ev(G, 'hurt', { dmg });
        if (G.hp <= 0) nap(G);
    }
    function nap(G) {
        const who = pick(G, G.residents);
        G.stats.naps++;
        G.battle = null;
        G.zone = null;
        ev(G, 'nap', { who });
        startDay(G, 'nap');
        addItem(G, 'honey_tea', 1, true);
        ev(G, 'tea', { who, text: `${VILLAGERS[who].name} found you napping and carried you home. There's a warm cup of Honey Tea by your bed.` });
    }
    function battleAct(G, cmd) {
        const B = G.battle, m = MONSTERS[B.mon];
        if (B.over) {
            if (cmd.t !== 'continue') return false;
            G.mode = B.from;
            G.battle = null;
            ev(G, 'battleEnd');
            return true;
        }
        if (cmd.t === 'bonk') {
            const dmg = Math.max(1, 2 + atk(G) + rint(G, 0, 2) - B.def);
            B.hp = Math.max(0, B.hp - dmg);
            blog(G, `Bonk! ${dmg} damage.`);
            ev(G, 'bonk', { dmg });
            if (B.hp <= 0) {
                B.over = 'win';
                G.stats.wins++;
                G.mons[B.mon].won++;
                G.acorns += B.acorns;
                blog(G, `The ${m.name} is tuckered out and waddles home. +${B.acorns} acorns.`);
                ev(G, 'win', { mon: B.mon, acorns: B.acorns });
                if (rand(G) < 0.55) gain(G, rollItem(G, B.zone, B.floor), 1, 'battle');
                return true;
            }
            monsterTurn(G);
            return true;
        }
        if (cmd.t === 'item') {
            const it = ITEMS[cmd.id];
            if (!it || it.cat !== 'treat' || !has(G, cmd.id)) return false;
            useTreat(G, cmd.id);
            blog(G, `You enjoy the ${it.name}.`);
            monsterTurn(G);
            return true;
        }
        if (cmd.t === 'befriend') {
            const it = ITEMS[cmd.id];
            if (!it || it.cat !== 'treat' || !has(G, cmd.id)) return false;
            takeItem(G, cmd.id, 1);
            B.over = 'friend';
            G.mons[B.mon].friend++;
            G.stats.friends++;
            const fav = m.likes === cmd.id;
            blog(G, `The ${m.name} munches the ${it.name}${fav ? ' (its favourite!)' : ''} and wants to be friends!`);
            ev(G, 'befriend', { mon: B.mon, fav });
            gain(G, m.gift, fav ? 2 : 1, 'friend');
            if (fav) { G.acorns += 5; }
            return true;
        }
        if (cmd.t === 'flee') {
            if (rand(G) < 0.8) {
                B.over = 'fled';
                blog(G, 'You tiptoe away. The monster waves goodbye.');
                ev(G, 'flee', { ok: true });
                return true;
            }
            blog(G, 'You trip over your own boots!');
            ev(G, 'flee', { ok: false });
            monsterTurn(G);
            return true;
        }
        return false;
    }
    function useTreat(G, id) {
        const it = ITEMS[id];
        takeItem(G, id, 1);
        if (it.heal) { const n = Math.min(it.heal, G.maxHp - G.hp); G.hp += n; ev(G, 'heal', { n, item: id }); }
        if (it.energy) { const n = Math.min(it.energy, G.maxEnergy - G.energy); G.energy += n; ev(G, 'energize', { n, item: id }); }
    }

    // ---------------------------------------------------------------- the one entry point
    function act(G, cmd) {
        if (!cmd || !cmd.t) return false;
        if (cmd.t === 'create') {
            if (G.mode !== 'create') return false;
            setLook(G, cmd);
            startDay(G, 'new');
            ev(G, 'welcome');
            return true;
        }
        if (cmd.t === 'look') { setLook(G, cmd); ev(G, 'look'); return true; }
        if (G.mode === 'battle') return battleAct(G, cmd);
        switch (cmd.t) {
            case 'give': {
                if (G.mode !== 'village') return false;
                const r = G.requests.find((q) => q.id === cmd.id);
                if (!r || owned(G, r.item) < r.n) return false;
                const fromBag = Math.min(r.n, G.inv[r.item] || 0);
                if (fromBag) takeItem(G, r.item, fromBag);
                if (r.n > fromBag) { G.home.store[r.item] -= r.n - fromBag; if (G.home.store[r.item] <= 0) delete G.home.store[r.item]; }
                G.requests = G.requests.filter((q) => q !== r);
                G.acorns += r.acorns;
                G.happiness += r.happy;
                G.stats.requests++;
                ev(G, 'give', { who: r.who, item: r.item, n: r.n, happy: r.happy, acorns: r.acorns });
                befriendVillager(G, r.who);
                applyMilestones(G);
                return true;
            }
            case 'decline': {
                if (G.mode !== 'village') return false;
                const r = G.requests.find((q) => q.id === cmd.id);
                if (!r) return false;
                G.requests = G.requests.filter((q) => q !== r);
                ev(G, 'decline', { who: r.who });
                return true;
            }
            case 'buy': {
                const it = ITEMS[cmd.id];
                if (G.mode !== 'village' || !it || !it.price || G.acorns < it.price) return false;
                if (bagCount(G) >= G.invCap) { ev(G, 'bagFull', { item: cmd.id }); return false; }
                G.acorns -= it.price;
                addItem(G, cmd.id, 1);
                ev(G, 'buy', { item: cmd.id });
                return true;
            }
            case 'sell': {
                const it = ITEMS[cmd.id];
                if (G.mode !== 'village' || !it || !has(G, cmd.id)) return false;
                const equipped = G.equip.weapon === cmd.id || G.equip.shield === cmd.id;
                if (equipped && G.inv[cmd.id] <= 1) return false;
                takeItem(G, cmd.id, 1);
                const a = RARITY_VALUE[it.rarity];
                G.acorns += a;
                ev(G, 'sell', { item: cmd.id, acorns: a });
                return true;
            }
            case 'stash': {
                if (G.mode !== 'village' || !ITEMS[cmd.id]) return false;
                if (homeCount(G) >= homeCap(G)) { ev(G, 'homeFull'); return false; }
                const k = stash(G, cmd.id, Math.max(1, cmd.n | 0));
                if (!k) return false;
                ev(G, 'stash', { item: cmd.id, n: k });
                return true;
            }
            case 'fetch': {
                if (G.mode !== 'village' || !ITEMS[cmd.id] || !G.home.store[cmd.id]) return false;
                if (bagCount(G) >= G.invCap) { ev(G, 'bagFull', { item: cmd.id }); return false; }
                const k = fetchHome(G, cmd.id, Math.max(1, cmd.n | 0));
                if (!k) return false;
                ev(G, 'fetch', { item: cmd.id, n: k });
                return true;
            }
            case 'stashAll': {
                // put away every material and treasure; treats and gear stay packed
                if (G.mode !== 'village') return false;
                let moved = 0;
                for (const id of Object.keys(G.inv)) if (HOME_STASH_CATS.includes(ITEMS[id].cat)) moved += stash(G, id, G.inv[id]);
                if (!moved) { if (homeCount(G) >= homeCap(G)) ev(G, 'homeFull'); return false; }
                ev(G, 'stash', { n: moved, all: true });
                return true;
            }
            case 'send': {
                // a parcel to your sweetheart: up to three gifts from the bag or the chest, a letter, and postage
                const L = G.love, ids = Array.isArray(cmd.items) ? cmd.items.slice(0, PARCEL_MAX + 1) : [];
                if (G.mode !== 'village' || L.parcel || ids.length > PARCEL_MAX || !canWrite(G, cmd.letter) || G.acorns < POSTAGE) return false;
                const need = {};
                for (const id of ids) { if (!ITEMS[id]) return false; need[id] = (need[id] || 0) + 1; }
                if (Object.keys(need).some((id) => spare(G, id) < need[id])) return false;
                for (const id of Object.keys(need)) takeOwned(G, id, need[id]);
                G.acorns -= POSTAGE;
                const leg = G.residents.includes('pebble') ? 1 : 2;
                L.parcel = { items: ids, letter: cmd.letter, day: G.day, arrive: G.day + leg, got: false };
                L.sent++;
                ev(G, 'send', { items: ids, letter: cmd.letter, days: leg * 2 });
                return true;
            }
            case 'readMail': {
                // open a letter: what she enclosed goes to the bag, then the chest; what does not fit stays in the envelope
                const m = G.love.mail.find((x) => x.id === cmd.id);
                if (G.mode !== 'village' || !m) return false;
                const first = !m.read;
                m.read = true;
                const got = {};
                let left = 0;
                for (const id of Object.keys(m.items)) {
                    const r = giveHome(G, id, m.items[id]);
                    const k = m.items[id] - r.left;
                    if (k) { got[id] = k; if (r.isNew) ev(G, 'item', { item: id, n: k, isNew: true, from: 'mail' }); }
                    left += r.left;
                    if (r.left) m.items[id] = r.left; else delete m.items[id];
                }
                if (left) ev(G, 'bagFull', { item: Object.keys(m.items)[0] });
                ev(G, 'readMail', { id: m.id, kind: m.kind, first, got, left });
                return first || Object.keys(got).length > 0;
            }
            case 'craft': {
                const r = RECIPES.find((x) => x.out === cmd.id);
                if (G.mode !== 'village' || !r || !canCraft(G, r)) return false;
                const n = r.n || 1;
                if (!craftRoom(G, r)) { ev(G, 'bagFull', { item: r.out }); return false; }
                for (const id of Object.keys(r.use)) takeOwned(G, id, r.use[id]);
                const g = giveHome(G, r.out, n);
                ev(G, 'craft', { item: r.out, n, isNew: g.isNew });
                if (g.isNew) ev(G, 'item', { item: r.out, n, isNew: true, from: 'craft' });
                return true;
            }
            case 'upgradeHome': {
                const nx = HOME_LEVELS[G.home.lvl + 1];
                if (G.mode !== 'village' || !nx || G.acorns < nx.cost) return false;
                G.acorns -= nx.cost;
                G.home.lvl++;
                ev(G, 'homeUp', { lvl: G.home.lvl, cap: nx.cap });
                return true;
            }
            case 'equip': {
                const it = ITEMS[cmd.id];
                if (!it || it.cat !== 'gear' || !has(G, cmd.id)) return false;
                G.equip[it.slot] = cmd.id;
                ev(G, 'equip', { item: cmd.id });
                return true;
            }
            case 'unequip': {
                if (cmd.slot !== 'shield' || !G.equip.shield) return false;
                G.equip.shield = null;
                ev(G, 'equip', { item: null });
                return true;
            }
            case 'use': {
                const it = ITEMS[cmd.id];
                if (!it || it.cat !== 'treat' || !has(G, cmd.id)) return false;
                if ((!it.heal || G.hp >= G.maxHp) && (!it.energy || G.energy >= G.maxEnergy)) return false;
                useTreat(G, cmd.id);
                return true;
            }
            case 'setOut': {
                if (G.mode !== 'village' || G.phase !== 'morning') return false;
                G.mode = 'map';
                ev(G, 'setOut');
                return true;
            }
            case 'travel': {
                if (G.mode !== 'map' || !G.unlocked.includes(cmd.zone)) return false;
                if (G.trips > 0) {
                    if (G.energy <= 0) { ev(G, 'tired'); return false; }
                    G.energy -= 1;
                }
                G.calm = 0;
                if (ZONES[cmd.zone].kind === 'dungeon') {
                    const f = clamp(cmd.floor || 1, 1, G.dun.maxFloor);
                    G.mode = 'dungeon';
                    G.trips++;
                    ev(G, 'enter', { zone: cmd.zone, floor: f });
                    enterFloor(G, f, false);
                } else {
                    G.zone = genOutdoor(G, cmd.zone);
                    G.trips++;
                    G.mode = 'outdoor';
                    ev(G, 'enter', { zone: cmd.zone });
                }
                return true;
            }
            case 'leave': {
                if (G.mode !== 'outdoor' && G.mode !== 'dungeon') return false;
                ev(G, 'leaveZone', { zone: G.mode === 'outdoor' ? G.zone.id : 'dungeon' });
                G.mode = 'map';
                G.zone = null;
                return true;
            }
            case 'home': {
                if (G.mode !== 'map') return false;
                G.mode = 'village';
                G.phase = 'evening';
                ev(G, 'home', { found: G.today.slice() });
                return true;
            }
            case 'sleep': {
                if (G.mode !== 'village') return false;
                ev(G, 'sleep');
                startDay(G, 'sleep');
                return true;
            }
            case 'move': {
                if (G.mode !== 'outdoor') return false;
                return outdoorMove(G, cmd.dir & 3);
            }
            case 'step': {
                if (G.mode !== 'dungeon') return false;
                return dunStep(G, cmd.rel || 'f');
            }
            case 'turn': {
                if (G.mode !== 'dungeon') return false;
                return dunTurn(G, cmd.s);
            }
            case 'stairs':
            case 'interact': {
                if (G.mode !== 'dungeon') return false;
                return dunStairs(G);
            }
        }
        return false;
    }
    function setLook(G, cmd) {
        if (typeof cmd.name === 'string') {
            const nm = cmd.name.replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 14);
            if (nm) G.player.name = nm;
        }
        if (typeof cmd.love === 'string') {
            const nm = cmd.love.replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 14);
            if (nm) G.love.name = nm;
        }
        if (cmd.look) {
            for (const k of LOOK_KEYS) {
                const v = cmd.look[k] | 0;
                if (v >= 0 && v < LOOK_OPTS[k].length) G.player.look[k] = v;
            }
        }
    }

    // ---------------------------------------------------------------- save
    function serialize(G) {
        const { events, ...rest } = G;
        return JSON.parse(JSON.stringify(rest));
    }
    function deserialize(d) {
        if (!d || d.v !== SAVE_V) throw new Error('unknown save version');
        const G = JSON.parse(JSON.stringify(d));
        G.events = [];
        for (const v of VILLAGER_IDS) if (typeof G.friends[v] !== 'number') G.friends[v] = 0;
        // saves from before the cottage chest get an empty one
        if (!G.home || typeof G.home !== 'object') G.home = { store: {}, lvl: 0 };
        if (!G.home.store || typeof G.home.store !== 'object') G.home.store = {};
        G.home.lvl = clamp(G.home.lvl | 0, 0, HOME_LEVELS.length - 1);
        // saves from before the letters: she writes her first postcard the next morning
        if (!G.love || typeof G.love !== 'object') G.love = { ...newLove(), nextCard: G.day + 1 };
        const L0 = newLove();
        for (const k of Object.keys(L0)) if (G.love[k] === undefined) G.love[k] = L0[k];
        if (!Array.isArray(G.love.mail)) G.love.mail = [];
        return G;
    }

    // ---------------------------------------------------------------- an auto-player (tests, balance)
    function makeBot(seed = 5) { return { r: stream(seed), plan: null }; }
    function dunPath(G, goals) {
        const f = G.dun.floor, M = dunMap(G.seed, f), N = M.n;
        const start = G.dun.y * N + G.dun.x;
        const prev = new Int32Array(N * N).fill(-1), pd = new Int8Array(N * N);
        prev[start] = start;
        const q = [start];
        let hit = -1;
        while (q.length) {
            const i = q.shift();
            if (i !== start && goals.has(i)) { hit = i; break; }
            const x = i % N, y = (i / N) | 0;
            for (let d = 0; d < 4; d++) {
                const x2 = x + DIRS[d][0], y2 = y + DIRS[d][1];
                const j = y2 * N + x2;
                if (x2 < 0 || y2 < 0 || x2 >= N || y2 >= N || prev[j] !== -1) continue;
                if (dunCell(G, f, x2, y2) === 1) continue;
                prev[j] = i; pd[j] = d; q.push(j);
            }
        }
        if (hit < 0) return null;
        let i = hit, first = -1;
        while (i !== start) { first = pd[i]; i = prev[i]; }
        return first;
    }
    function botCmd(G, B) {
        if (G.mode === 'create') return { t: 'create', name: 'Bot', look: { skin: 2, hairStyle: 3, hairColor: 5, eyes: 2, outfit: 1, outfitColor: 3, acc: 1, pet: 2 } };
        if (G.mode === 'battle') {
            const Bt = G.battle;
            if (Bt.over) return { t: 'continue' };
            const treats = Object.keys(G.inv).filter((id) => ITEMS[id].cat === 'treat');
            const heal = treats.filter((id) => ITEMS[id].heal).sort((a, b) => ITEMS[a].heal - ITEMS[b].heal);
            if (G.hp <= G.maxHp * 0.35 && heal.length) return { t: 'item', id: heal[0] };
            if (treats.length && !(G.mons[Bt.mon] && G.mons[Bt.mon].friend) && B.r() < 0.6) return { t: 'befriend', id: treats.includes(MONSTERS[Bt.mon].likes) ? MONSTERS[Bt.mon].likes : treats[0] };
            return { t: 'bonk' };
        }
        if (G.mode === 'village') {
            const r = G.requests.find((q) => owned(G, q.item) >= q.n);
            if (r) return { t: 'give', id: r.id };
            const up = HOME_LEVELS[G.home.lvl + 1];
            if (up && G.acorns >= up.cost + 40) return { t: 'upgradeHome' };
            // letters: open them, make what the workshop can, and keep a parcel on its way
            const m = G.love.mail.find((x) => !x.read || (Object.keys(x.items).length && bagCount(G) < G.invCap - 2));
            if (m && !m.read) return { t: 'readMail', id: m.id };
            const wantedNow = new Set(G.requests.map((q) => q.item));
            for (const r of RECIPES) {
                if (!canCraft(G, r) || !craftRoom(G, r) || Object.keys(r.use).some((id) => wantedNow.has(id))) continue;
                const it = ITEMS[r.out], have = owned(G, r.out) + (G.equip.weapon === r.out || G.equip.shield === r.out ? 1 : 0);
                const better = it.cat === 'gear' && (it.atk || it.def || 0) > (G.equip[it.slot] ? (ITEMS[G.equip[it.slot]].atk || ITEMS[G.equip[it.slot]].def || 0) : 0);
                if (have === 0 || better || (SWEETHEART.loves.includes(r.out) && have < 2)) return { t: 'craft', id: r.out };
            }
            if (!G.love.parcel && G.acorns >= POSTAGE + 10) {
                const gifts = [];
                const ok = (id) => !wantedNow.has(id) && ITEMS[id].cat !== 'gear' && (ITEMS[id].cat !== 'treat' || owned(G, id) > 2) && id !== 'feather_quill' && id !== 'brass_compass';
                const pool = [...new Set([...Object.keys(G.inv), ...Object.keys(G.home.store)])].filter(ok).sort((a, b) => giftScore(b) - giftScore(a) || ITEMS[b].rarity - ITEMS[a].rarity);
                for (const id of pool) { let k = Math.min(spare(G, id), PARCEL_MAX - gifts.length); while (k-- > 0) gifts.push(id); if (gifts.length >= PARCEL_MAX) break; }
                const letter = canWrite(G, 'poem') ? 'poem' : ['dig', 'miss', 'news'][G.love.sent % 3];
                return { t: 'send', items: gifts, letter };
            }
            for (const id of Object.keys(G.inv)) {
                const it = ITEMS[id];
                if (it.cat === 'gear' && (G.equip[it.slot] ? (it.atk || it.def || 0) > (ITEMS[G.equip[it.slot]].atk || ITEMS[G.equip[it.slot]].def || 0) : true)) return { t: 'equip', id };
            }
            const treats = Object.keys(G.inv).filter((id) => ITEMS[id].cat === 'treat').reduce((a, id) => a + G.inv[id], 0);
            if (treats < 3 && G.acorns >= 12 && bagCount(G) < G.invCap) return { t: 'buy', id: 'honey_tea' };
            // when the bag is nearly full, put finds away at home; sell only once the chest is full too
            if (bagCount(G) >= G.invCap - 3 && homeCount(G) < homeCap(G) && Object.keys(G.inv).some((id) => HOME_STASH_CATS.includes(ITEMS[id].cat))) return { t: 'stashAll' };
            if (bagCount(G) >= G.invCap - 3) {
                const wanted = new Set(G.requests.map((q) => q.item));
                const spare = Object.keys(G.inv).find((id) => ITEMS[id].cat !== 'gear' && ITEMS[id].cat !== 'treat' && !wanted.has(id) && !G.residents.some((v) => VILLAGERS[v].likes.includes(id)));
                const any = spare || Object.keys(G.inv).find((id) => ITEMS[id].cat !== 'gear' && ITEMS[id].cat !== 'treat' && !wanted.has(id));
                if (any) return { t: 'sell', id: any };
            }
            if (G.phase === 'morning') return { t: 'setOut' };
            return { t: 'sleep' };
        }
        if (G.mode === 'map') {
            if (G.trips >= 2 || (G.trips > 0 && G.energy <= 0)) return { t: 'home' };
            const need = {};
            for (const q of G.requests) for (const z of ITEMS[q.item].zones) if (G.unlocked.includes(z)) need[z] = (need[z] || 0) + 1;
            let zone = Object.keys(need).sort((a, b) => need[b] - need[a])[0];
            if (!zone || B.r() < 0.25) zone = G.unlocked[Math.floor(B.r() * G.unlocked.length)];
            return { t: 'travel', zone, floor: G.dun.maxFloor };
        }
        if (G.mode === 'outdoor') {
            const Z = G.zone;
            const goals = Z.objs.filter((o) => !o.done && (o.k !== 'spot' || G.energy > 0));
            let best = null, bl = 1e9;
            for (const o of goals) {
                const p = outdoorPath(G, o.x, o.y);
                if (p && p.length < bl) { bl = p.length; best = p; }
            }
            if (best && best.length) return { t: 'move', dir: best[0] };
            return { t: 'leave' };
        }
        if (G.mode === 'dungeon') {
            const f = G.dun.floor, M = dunMap(G.seed, f);
            const goals = new Set();
            for (const i of M.chests) if (!(G.dun.opened[f] || []).includes(i)) goals.add(i);
            if (G.energy > 0) for (const i of dunGather(G, f)) if (!(G.dun.gathered[f] || []).includes(i)) goals.add(i);
            const here = G.dun.y * M.n + G.dun.x;
            if (!goals.size) {
                if (f < DUNGEON_FLOORS && G.energy > 0) {
                    if (here === M.stairs) return { t: 'stairs' };
                    goals.add(M.stairs);
                } else return { t: 'leave' };
            }
            const d = dunPath(G, goals);
            if (d === null || d < 0) return { t: 'leave' };
            if (d === G.dun.dir) return { t: 'step', rel: 'f' };
            return { t: 'turn', s: (d - G.dun.dir + 4) % 4 === 3 ? -1 : 1 };
        }
        return null;
    }

    return {
        SAVE_V, OW, OH, DN, DIRS,
        newGame, act, serialize, deserialize,
        bagCount, has, owned, homeCount, homeCap, atk, def, codexPct, obtainable,
        spare, canCraft, craftRoom, canWrite, unread, loveHearts, giftScore, siteOf, siteIdx,
        outdoorPath, dunMap, dunCell, dunGather, blockedTile,
        makeBot, botCmd, hash, rollItem, pool,
    };
})();
// ==SIM END==
