// SUPERNOVA SQUADRON — the Canvas 2D view. Reads G every frame and turns sim events into fireworks.
// Never changes G. The 360×640 field is fitted to the window; the painted backdrop fills the rest.

import { FIELD, PLAYER, NOVA, SCORE } from '../config.js';
import { KINDS } from '../sim/enemies.js';
import { BOSSES } from '../sim/bosses.js';
import { SECTOR_INFO } from '../sim/waves.js';
import { multiplier, boss, wingPos } from '../sim/game.js';
import { IMG, ready, white, bake, loadArt } from './assets.js';
import { FX } from './fx.js';

const W = FIELD.w, H = FIELD.h;
const TAU = Math.PI * 2;
const FONT = '"Bangers", "Impact", "Arial Black", sans-serif';
const UIFONT = '"Fredoka", system-ui, sans-serif';
const BOSS_BEAM = { crabbo: '#ff4a6a', gobble: '#ff4fd8', frost: '#5ae8ff', junk: '#ffa03a', vorgoth: '#b04dff' };
const ITEM_GLOW = { P: 'red', S: 'cyan', B: 'gold', W: 'gold', M: 'gold', L: 'pink', R: 'gold', G: 'red' };
const ITEM_NAME = { P: 'POWER UP!', S: 'SHIELD!', B: 'BOMB +1', W: 'WINGMAN!', L: '1UP!', R: 'RAPID FIRE!', G: 'MAGNET!' };

export class View {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        loadArt();
        this.S = bake();
        this.fx = new FX();
        this.flashIds = new Map();
        this.flashAt = new Map();      // when each enemy's last flash began: under steady fire it blinks, not stays white
        this.clock = 0;
        this.banners = [];
        this.bg = { key: 'sunny', next: null, mix: 0, y: 0, speed: 40, warp: 0 };
        this.stars = [0, 1, 2].map((l) => Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: Math.random() })));
        this.shown = { score: 0, hp: 1, hpTrail: 1 };
        this.punch = { score: 0, chain: 0, nova: 0, bombs: 0, lives: 0 };
        this.lastChain = 0;
        this.novaFull = false;
        this.reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        this.resize();
        const onResize = () => this.resize();
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
    }

    resize() {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (w === this.w && h === this.h && dpr === this.dpr) return;
        this.w = w; this.h = h; this.dpr = dpr;
        this.canvas.style.width = w + 'px';
        this.canvas.style.height = h + 'px';
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
        this.scale = Math.min(w / W, h / H);
        this.ox = (w - W * this.scale) / 2;
        this.oy = (h - H * this.scale) / 2;
    }

    /** Client px → field px (the touch drag uses the scale; menus use nothing). */
    toField(cx, cy) {
        const r = this.canvas.getBoundingClientRect();
        return { x: (cx - r.left - this.ox) / this.scale, y: (cy - r.top - this.oy) / this.scale };
    }

    setSector(s, instant = false) {
        const key = SECTOR_INFO[s].key;
        if (instant) { this.bg.key = key; this.bg.next = null; this.bg.mix = 0; return; }
        if (key !== this.bg.key) { this.bg.next = key; this.bg.mix = 0; }
    }

    reset(G) {
        this.fx.clear();
        this.banners.length = 0;
        this.flashIds.clear();
        this.flashAt.clear();
        this.shown.score = G.score;
        this.setSector(G.sector, true);
    }

    banner(kind, text, sub = '', dur = 1.6) {
        this.banners = this.banners.filter((b) => b.kind !== kind);
        this.banners.push({ kind, text, sub, t: 0, dur });
    }

    // ------------------------------------------------------------------ events
    onEvents(G, events) {
        const fx = this.fx;
        let pops = 0;
        for (const e of events) {
            switch (e.type) {
                case 'hit': {
                    // a new flash at most every 0.14 s: a boss under full power is hit every frame
                    const at = this.flashAt.get(e.id);
                    if (at === undefined || this.clock - at > 0.14) { this.flashIds.set(e.id, 0.06); this.flashAt.set(e.id, this.clock); }
                    if (Math.random() < 0.5) fx.hit(e.x, e.y, e.boss);
                    break;
                }
                case 'kill': {
                    const big = KINDS[e.kind]?.hp >= 13;
                    if (big) fx.boom(e.x, e.y, e.kind); else if (pops++ < 6) fx.pop(e.x, e.y, e.kind);
                    if (e.pts) fx.word(e.x, e.y + 14, String(e.pts), e.mult > 1 ? 15 : 12, e.mult >= 4 ? '#ff7ad9' : e.mult > 1 ? '#7df9ff' : '#ffffff', '#120626', 0.6);
                    break;
                }
                case 'combo': fx.word(e.x, e.y - 30, `${e.chain} COMBO!`, 26, '#ff7ad9', '#2a0638', 1.1); this.punch.chain = 1; break;
                case 'popup': fx.word(e.x, e.y - 10, '+' + e.text, 14, '#fff27a', '#2a1406', 0.7); break;
                case 'pickup': fx.pickup(e.x, e.y, e.kind); if (ITEM_NAME[e.kind]) fx.word(G.player.x, G.player.y - 40, ITEM_NAME[e.kind], 20, '#7df9ff', '#06203a', 0.9); break;
                case 'graze': if (Math.random() < 0.5) fx.graze(e.x, e.y); break;
                case 'hurt': fx.playerHurt(e.x, e.y); break;
                case 'pdie': fx.playerDie(e.x, e.y); this.punch.lives = 1; break;
                case 'respawn': fx.ring(G.player.x, G.player.y, 80, '#4dfcff', 0.5, 6); break;
                case 'bomb': fx.bomb(e.x, e.y); this.punch.bombs = 1; break;
                case 'nova': fx.nova(e.x, e.y); this.banner('nova', 'SUPERNOVA!!', '', 1.4); break;
                case 'novaready': this.punch.nova = 1; break;
                case 'bossboom': fx.bossBoom(e.x, e.y, e.big); break;
                case 'bossdie': fx.bossDie(e.x, e.y); break;
                case 'bossphase': fx.bossBoom(e.x, e.y + 20, true); fx.word(e.x, e.y + 90, e.phase === 2 ? 'FURIOUS!' : 'ENRAGED!', 30, '#ff4a3a', '#1a0420', 1.2); break;
                case 'bossready': fx.shake(0.5); break;
                case 'laser': fx.shake(0.18); break;
                case 'summon': fx.ring(e.x, e.y, 120, '#b04dff', 0.5, 6); break;
                case 'efire': if (e.kind === 'gunship' || e.kind === 'tusk') fx.spark(e.x, e.y + 20, 5, ['#ffd23f', '#ffffff'], 120, 0.2, 2); break;
                case 'wave':
                    this.banner('wave', e.n === 5 ? 'FINAL WAVE' : `WAVE ${e.n + 1}`, e.set === 'swarm' ? 'INCOMING SWARM!' : e.set === 'elites' ? 'CRESCENT ACES!' : e.set === 'both' ? 'EVERYTHING AT ONCE!' : '', 1.6);
                    break;
                case 'sector': this.setSector(e.n); this.bg.warp = 2.2; this.banner('sector', `SECTOR ${e.n + 1}`, e.name, 2.4); break;
                case 'waveclear': this.banner('clear', e.perfect ? 'PERFECT!' : 'WAVE CLEAR!', e.perfect ? `+${e.bonus.toLocaleString()}` : '', 1.4); break;
                case 'warning': this.banner('warning', 'WARNING!!', 'BOSS APPROACHING', 3.0); fx.shake(0.3); break;
                case 'bossready': break;
                case 'sectorclear': this.banner('tally', 'SECTOR CLEAR!', [`TIME BONUS  ${e.time.toLocaleString()}`, `SHIPS  ${e.lives.toLocaleString()}`, `BOMBS  ${e.bombs.toLocaleString()}`, `TOTAL  ${e.total.toLocaleString()}`], 3.4); break;
                case '1up': fx.word(G.player.x, G.player.y - 60, 'EXTRA SHIP!', 26, '#7dff6b', '#06260a', 1.3); this.punch.lives = 1; break;
                case 'maxpower': this.banner('max', 'MAXIMUM POWER!', '', 1.4); break;
                case 'continue': fx.ring(G.player.x, G.player.y, 300, '#ffd23f', 0.8, 14); break;
                case 'victory': fx.doFlash(1, '#fff'); break;
                default: break;
            }
        }
    }

    // ------------------------------------------------------------------ frame
    frame(G, dt, time, { hud = true } = {}) {
        this.resize();
        const { ctx, fx } = this;
        const s = this.scale;
        fx.update(dt);
        this.clock += dt;
        for (const [id, t] of this.flashIds) { if (t - dt <= 0) this.flashIds.delete(id); else this.flashIds.set(id, t - dt); }
        if (this.flashAt.size > 300) this.flashAt.clear();
        for (const p of Object.keys(this.punch)) this.punch[p] = Math.max(0, this.punch[p] - dt * 3);
        this.banners = this.banners.filter((b) => (b.t += dt) < b.dur);

        // backdrop speed: a warp rush at a sector start, a crawl in a boss fight
        this.bg.warp = Math.max(0, this.bg.warp - dt);
        const want = this.bg.warp > 0 ? 420 : G.phase === 'boss' || G.phase === 'warning' ? 25 : 55;
        this.bg.speed += (want - this.bg.speed) * Math.min(1, dt * 2);
        this.bg.y += this.bg.speed * dt;
        if (this.bg.next) { this.bg.mix += dt / 1.4; if (this.bg.mix >= 1) { this.bg.key = this.bg.next; this.bg.next = null; this.bg.mix = 0; } }
        for (let l = 0; l < 3; l++) for (const st of this.stars[l]) { st.y += this.bg.speed * (1.5 + l * 1.6) * dt; if (st.y > H) { st.y -= H; st.x = Math.random() * W; } }

        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.fillStyle = '#07040f';
        ctx.fillRect(0, 0, this.w, this.h);

        // the whole world, shaken and punched
        const off = this.reduced ? { x: 0, y: 0, rot: 0 } : fx.offset(time);
        const zoom = 1 + (this.reduced ? 0 : fx.zoom);
        ctx.save();
        ctx.translate(this.ox + (W * s) / 2, this.oy + (H * s) / 2);
        ctx.scale(s * zoom, s * zoom);
        ctx.rotate(off.rot);
        ctx.translate(-W / 2 + off.x, -H / 2 + off.y);

        this.drawBackdrop(ctx, G, time);
        ctx.save();
        ctx.beginPath(); ctx.rect(-40, -40, W + 80, H + 80); ctx.clip();
        fx.drawBelow(ctx, this.S.glow);
        this.drawItems(ctx, G, time);
        this.drawLasers(ctx, G, time);
        this.drawEnemies(ctx, G, time);
        this.drawPlayerShots(ctx, G);
        this.drawNova(ctx, G, time);
        this.drawPlayer(ctx, G, time);
        this.drawEnemyShots(ctx, G, time);
        fx.drawAbove(ctx, this.S.glow);
        fx.drawTexts(ctx);
        ctx.restore();
        ctx.restore();

        // the field frame and the dim sides (desktop)
        this.drawFrame(ctx);

        // HUD and banners: steady, not shaken
        ctx.save();
        ctx.translate(this.ox, this.oy);
        ctx.scale(s, s);
        if (hud) this.drawHud(ctx, G, time, dt);
        this.drawBanners(ctx, G, time);
        ctx.restore();

        if (fx.flash > 0.01) {
            ctx.globalAlpha = Math.min(0.85, fx.flash);
            ctx.fillStyle = fx.flashColor;
            ctx.fillRect(0, 0, this.w, this.h);
            ctx.globalAlpha = 1;
        }
    }

    // ------------------------------------------------------------------ backdrop
    drawBackdrop(ctx, G, time) {
        const draw = (key, alpha) => {
            const im = IMG['bg-' + key];
            if (!ready(im)) {
                const g = ctx.createLinearGradient(0, 0, 0, H);
                g.addColorStop(0, '#120a2e'); g.addColorStop(1, '#2a1050');
                ctx.globalAlpha = alpha; ctx.fillStyle = g; ctx.fillRect(-200, -200, W + 400, H + 400); ctx.globalAlpha = 1;
                return;
            }
            const th = (im.naturalHeight / im.naturalWidth) * W;
            const y0 = (this.bg.y % th) - th;
            ctx.globalAlpha = alpha;
            // tiles across the field and past its sides, so a wide window shows backdrop, not black
            for (let x = -W * 2; x < W * 3; x += W) for (let y = y0 - th; y < H + th; y += th) ctx.drawImage(im, x, y, W + 0.5, th + 0.5);
            ctx.globalAlpha = 1;
        };
        draw(this.bg.key, 1);
        if (this.bg.next) draw(this.bg.next, this.bg.mix);
        // darken so bullets read against the paint
        ctx.fillStyle = 'rgba(6, 3, 18, 0.38)';
        ctx.fillRect(-W * 2, -H, W * 5, H * 3);
        // parallax stars and, in a warp, streaks
        const warp = Math.min(1, this.bg.speed / 400);
        ctx.globalCompositeOperation = 'lighter';
        for (let l = 0; l < 3; l++) {
            ctx.fillStyle = ctx.strokeStyle = ['#8fa8ff', '#d6e0ff', '#ffffff'][l];
            for (const st of this.stars[l]) {
                const r = 0.6 + l * 0.5 + st.s * 0.6;
                if (warp > 0.15) {
                    ctx.globalAlpha = 0.5 + warp * 0.5;
                    ctx.lineWidth = r;
                    ctx.beginPath(); ctx.moveTo(st.x, st.y); ctx.lineTo(st.x, st.y - 10 - warp * 60 * (l + 1)); ctx.stroke();
                } else {
                    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(time * (1 + st.s * 3) + st.x));
                    ctx.fillRect(st.x, st.y, r, r);
                }
            }
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
    }

    drawFrame(ctx) {
        const s = this.scale, x0 = this.ox, y0 = this.oy, fw = W * s, fh = H * s;
        if (x0 > 1) {
            ctx.fillStyle = 'rgba(4, 2, 12, 0.62)';
            ctx.fillRect(0, 0, x0, this.h);
            ctx.fillRect(x0 + fw, 0, this.w - x0 - fw, this.h);
            const g = ctx.createLinearGradient(0, 0, 0, this.h);
            g.addColorStop(0, '#ff4fd8'); g.addColorStop(0.5, '#ffd23f'); g.addColorStop(1, '#4dfcff');
            ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.globalAlpha = 0.7;
            ctx.strokeRect(x0 - 1, y0 - 1, fw + 2, fh + 2);
            ctx.globalAlpha = 1;
        }
        if (y0 > 1) {
            ctx.fillStyle = 'rgba(4, 2, 12, 0.5)';
            ctx.fillRect(0, 0, this.w, y0);
            ctx.fillRect(0, y0 + fh, this.w, this.h - y0 - fh);
        }
    }

    // ------------------------------------------------------------------ sprites
    sprite(ctx, im, x, y, w, { rot = 0, sx = 1, sy = 1, flash = 0, alpha = 1 } = {}) {
        if (!ready(im)) return false;
        const h = w * (im.naturalHeight / im.naturalWidth);
        ctx.save();
        ctx.translate(x, y);
        if (rot) ctx.rotate(rot);
        ctx.scale(sx, sy);
        ctx.globalAlpha = alpha;
        ctx.drawImage(im, -w / 2, -h / 2, w, h);
        if (flash > 0) {
            const wh = white(im);
            if (wh) { ctx.globalAlpha = Math.min(1, flash) * alpha; ctx.drawImage(wh, -w / 2, -h / 2, w, h); }
        }
        ctx.restore();
        return true;
    }

    drawItems(ctx, G, time) {
        for (const it of G.items) {
            const bob = Math.sin(time * 5 + it.x) * 2;
            const g = this.S.glow[ITEM_GLOW[it.kind]] || this.S.glow.white;
            const pulse = 1 + Math.sin(time * 8 + it.y) * 0.12;
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.65;
            const gs = (it.kind === 'M' ? 22 : 30) * pulse;
            ctx.drawImage(g, it.x - gs, it.y + bob - gs, gs * 2, gs * 2);
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
            const size = it.kind === 'M' ? 22 : 30;
            const rot = it.kind === 'M' ? time * 3 : Math.sin(time * 3 + it.x) * 0.2;
            if (!this.sprite(ctx, IMG['item-' + it.kind], it.x, it.y + bob, size, { rot })) {
                ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(it.x, it.y + bob, 9, 0, TAU); ctx.fill();
                ctx.fillStyle = '#1a0a30'; ctx.font = `14px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.kind, it.x, it.y + bob + 1);
            }
        }
    }

    drawEnemies(ctx, G, time) {
        for (const e of G.enemies) {
            if (e.dead) continue;
            const flash = this.flashIds.get(e.id) ? 1 : 0;
            if (e.kind === 'boss') { this.drawBoss(ctx, G, e, time, flash); continue; }
            const K = KINDS[e.kind];
            const im = IMG['en-' + (e.kind === 'jellet' ? 'jelly' : e.kind)];
            let sx = 1, sy = 1;
            if (e.kind === 'jelly' || e.kind === 'jellet') { sx = 1 + Math.sin(time * 6 + e.id) * 0.08; sy = 2 - sx; }
            if (flash) { sx *= 1.1; sy *= 0.92; }
            const rot = e.kind === 'saucer' ? 0 : e.kind === 'mine' ? Math.sin(time * 2 + e.id) * 0.4 : Math.max(-0.5, Math.min(0.5, -(e.vx || 0) / 500));
            // a mine about to blow pulses red
            if (e.kind === 'mine' && e.t > 5) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.4 + 0.4 * Math.sin(time * 20); ctx.drawImage(this.S.glow.red, e.x - 34, e.y - 34, 68, 68); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
            if (!this.sprite(ctx, im, e.x, e.y + Math.sin(time * 4 + e.id) * 1.5, K.size, { rot, sx, sy, flash })) {
                ctx.fillStyle = flash ? '#fff' : '#a259ff';
                ctx.beginPath(); ctx.arc(e.x, e.y, K.r, 0, TAU); ctx.fill();
            }
            if (e.kind === 'tusk' || e.kind === 'gunship') {
                // a little life bar for the big ones
                const k = e.hp / e.maxHp;
                if (k < 1) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(e.x - 22, e.y - K.size / 2 - 8, 44, 4); ctx.fillStyle = k > 0.5 ? '#7dff6b' : k > 0.25 ? '#ffd23f' : '#ff4a3a'; ctx.fillRect(e.x - 22, e.y - K.size / 2 - 8, 44 * k, 4); }
            }
        }
    }

    drawBoss(ctx, G, b, time, flash) {
        const B = BOSSES[b.bk];
        const k = b.hp / b.maxHp;
        // the glow behind it grows angrier each phase
        const glow = b.phase === 0 ? this.S.glow.violet : b.phase === 1 ? this.S.glow.pink : this.S.glow.red;
        const gs = B.size * (0.75 + Math.sin(time * (3 + b.phase * 2)) * 0.06);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.35 + b.phase * 0.15;
        ctx.drawImage(glow, b.x - gs, b.y - gs, gs * 2, gs * 2);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        const breathe = 1 + Math.sin(time * 2.2) * 0.02;
        const att = b.att ? Math.min(1, b.att.t * 6) * Math.max(0, 1 - b.att.t * 2) : 0;   // a lurch as each attack begins
        const shake = !b.armed ? Math.sin(time * 50) * 2 : k < 0.3 ? Math.sin(time * 37) * 1.5 : 0;
        if (!this.sprite(ctx, IMG['boss-' + b.bk], b.x + shake, b.y, B.size, { sx: breathe * (1 + att * 0.05), sy: breathe * (1 - att * 0.04), flash: flash * 0.5 })) {
            ctx.fillStyle = flash ? '#fff' : '#8a2be2';
            ctx.beginPath(); ctx.arc(b.x, b.y, B.r, 0, TAU); ctx.fill();
        }
        // smoking when hurt
        if (b.armed && k < 0.5 && Math.random() < (0.5 - k) * 0.5) this.fx.smoke(b.x + (Math.random() - 0.5) * B.size * 0.6, b.y + (Math.random() - 0.3) * B.size * 0.4, 1, 16, '#2a1a3a');
        if (b.armed && k < 0.3 && Math.random() < 0.08) this.fx.spark(b.x + (Math.random() - 0.5) * B.size * 0.5, b.y + (Math.random() - 0.3) * B.size * 0.3, 6, ['#ffd23f', '#ffffff'], 140, 0.3, 2);
        // the pull: a swirl of lines towards its mouth
        if (G.pull && G.pull.t > 0) {
            ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
            for (let i = 0; i < 10; i++) {
                const a = (i / 10) * TAU + time * 2, r = 60 + ((time * 160 + i * 37) % 220);
                ctx.beginPath(); ctx.arc(G.pull.x, G.pull.y, r, a, a + 0.5); ctx.stroke();
            }
        }
    }

    drawLasers(ctx, G, time) {
        const b = boss(G);
        const col = b ? BOSS_BEAM[b.bk] : '#ff4a6a';
        for (const l of G.lasers) {
            const y0 = l.y0 || 0;
            if (l.t < l.warn) {
                // the warning: a flickering thin line and a faint column
                const blink = Math.sin(time * 30) > 0 ? 1 : 0.4;
                ctx.globalAlpha = 0.18 * blink;
                ctx.fillStyle = col;
                ctx.fillRect(l.x - l.w / 2, y0, l.w, H - y0);
                ctx.globalAlpha = 0.9 * blink;
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(l.x - 1, y0, 2, H - y0);
                ctx.globalAlpha = 1;
                ctx.font = `16px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = col;
                if (blink > 0.5) ctx.fillText('!', l.x, H - 40);
            } else {
                const k = (l.t - l.warn) / l.on;
                const wob = 1 + Math.sin(time * 60) * 0.08;
                const w = l.w * wob * (k < 0.1 ? k / 0.1 : k > 0.85 ? (1 - k) / 0.15 : 1);
                ctx.globalCompositeOperation = 'lighter';
                const g = ctx.createLinearGradient(l.x - w, 0, l.x + w, 0);
                g.addColorStop(0, col + '00'); g.addColorStop(0.3, col + 'aa'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(0.7, col + 'aa'); g.addColorStop(1, col + '00');
                ctx.fillStyle = g;
                ctx.fillRect(l.x - w, y0, w * 2, H - y0);
                ctx.globalCompositeOperation = 'source-over';
                if (Math.random() < 0.5) this.fx.spark(l.x + (Math.random() - 0.5) * w, H - 4, 2, ['#ffffff', col], 200, 0.3, 2);
            }
        }
    }

    drawPlayerShots(ctx, G) {
        ctx.globalCompositeOperation = 'lighter';
        for (const b of G.pbullets) {
            if (b.k === 3) {
                const im = this.S.missile;
                ctx.drawImage(im, b.x - im.width / 2, b.y - im.height / 2);
                if (Math.random() < 0.4) this.fx.parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.3, max: 0.3, size: 3, color: '#ff9a3a', kind: 'fire', drag: 1, grav: 0 });
                continue;
            }
            const im = b.k === 1 ? this.S.pboltBig : b.k === 2 ? this.S.pwing : this.S.pbolt;
            const a = Math.atan2(b.vx, -b.vy);
            if (a) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a); ctx.drawImage(im, -im.width / 2, -im.height / 2); ctx.restore(); }
            else ctx.drawImage(im, b.x - im.width / 2, b.y - im.height / 2);
        }
        ctx.globalCompositeOperation = 'source-over';
    }

    drawEnemyShots(ctx, G, time) {
        const E = this.S.ebullet;
        for (const b of G.ebullets) {
            const im = E[b.k] || E[0];
            const alpha = b.delay > 0 ? 0.5 + 0.5 * Math.sin(time * 30) : 1;
            ctx.globalAlpha = alpha;
            if (b.k === 2 || b.k === 3) {
                ctx.save(); ctx.translate(b.x, b.y);
                ctx.rotate(b.k === 2 ? Math.atan2(b.vy, b.vx) : time * 8);
                ctx.drawImage(im, -im.width / 2, -im.height / 2);
                ctx.restore();
            } else ctx.drawImage(im, b.x - im.width / 2, b.y - im.height / 2);
        }
        ctx.globalAlpha = 1;
    }

    drawNova(ctx, G, time) {
        if (G.novaT <= 0) return;
        const p = G.player;
        const fade = Math.min(1, G.novaT / 0.4, (NOVA.dur - G.novaT) / 0.25);
        const w = (NOVA.beamW / 2) * (1 + Math.sin(time * 40) * 0.06) * fade;
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(p.x - w * 1.8, 0, p.x + w * 1.8, 0);
        g.addColorStop(0, 'rgba(255,140,30,0)'); g.addColorStop(0.25, 'rgba(255,170,40,0.55)'); g.addColorStop(0.42, 'rgba(255,230,120,0.95)');
        g.addColorStop(0.5, '#ffffff'); g.addColorStop(0.58, 'rgba(255,230,120,0.95)'); g.addColorStop(0.75, 'rgba(255,170,40,0.55)'); g.addColorStop(1, 'rgba(255,140,30,0)');
        ctx.fillStyle = g;
        ctx.fillRect(p.x - w * 1.8, -40, w * 3.6, p.y + 20);
        // energy rings racing up the beam
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
            const y = p.y - ((time * 900 + i * 110) % (p.y + 40));
            ctx.beginPath(); ctx.ellipse(p.x, y, w * 1.1, 8, 0, 0, TAU); ctx.stroke();
        }
        const gs = 70 + Math.sin(time * 20) * 8;
        ctx.drawImage(this.S.glow.gold, p.x - gs, p.y - gs - 10, gs * 2, gs * 2);
        ctx.globalCompositeOperation = 'source-over';
        if (Math.random() < 0.8) this.fx.spark(p.x + (Math.random() - 0.5) * w * 2, Math.random() * p.y, 2, ['#ffffff', '#ffd23f'], 120, 0.3, 2);
    }

    drawPlayer(ctx, G, time) {
        const p = G.player;
        if (!p.alive) return;
        const blink = p.inv > 0 && G.novaT <= 0 && Math.floor(time * 16) % 2 === 0;
        // wingmen
        for (let i = 0; i < p.wing; i++) {
            const o = wingPos(G, i);
            this.flame(ctx, o.x, o.y + 12, 0.55, time + i);
            if (!this.sprite(ctx, IMG['item-W'], o.x, o.y, 24, { rot: Math.sin(time * 4 + i) * 0.2 })) { ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(o.x, o.y, 7, 0, TAU); ctx.fill(); }
        }
        const bank = p.bank || 0;
        this.flame(ctx, p.x - 8 + bank * 2, p.y + 22, 1, time);
        this.flame(ctx, p.x + 8 + bank * 2, p.y + 22, 1, time + 0.37);
        if (!this.sprite(ctx, IMG.ship, p.x, p.y, 48, { sx: 1 - Math.abs(bank) * 0.2, rot: bank * 0.12, alpha: blink ? 0.35 : 1, flash: G.novaT > 0 ? 0.25 + Math.sin(time * 30) * 0.15 : 0 })) {
            ctx.fillStyle = '#ff4a3a';
            ctx.beginPath(); ctx.moveTo(p.x, p.y - 22); ctx.lineTo(p.x + 18, p.y + 18); ctx.lineTo(p.x - 18, p.y + 18); ctx.fill();
        }
        // shield bubble: one ring per shield left
        if (p.shield > 0) {
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < p.shield; i++) {
                ctx.strokeStyle = `rgba(110, 240, 255, ${0.22 + 0.12 * Math.sin(time * 5 + i)})`;
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(p.x, p.y + 2, 30 + i * 5, 0, TAU); ctx.stroke();
            }
            ctx.globalCompositeOperation = 'source-over';
        }
        // the heart: the only part a bullet must touch
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.S.glow.pink, p.x - 9, p.y - 9, 18, 18);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, TAU); ctx.fill();
        if (p.magnetT > 0) {
            ctx.strokeStyle = 'rgba(255,107,107,0.3)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(p.x, p.y, 60 + Math.sin(time * 6) * 4, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        }
    }

    flame(ctx, x, y, k, time) {
        const f = 0.8 + Math.sin(time * 40) * 0.15 + Math.random() * 0.15;
        ctx.globalCompositeOperation = 'lighter';
        const h = 18 * k * f, w = 6 * k;
        const g = ctx.createLinearGradient(x, y - 4, x, y + h);
        g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.3, 'rgba(120,230,255,0.85)'); g.addColorStop(1, 'rgba(60,120,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(x, y + h / 2 - 3, w, h / 2 + 3, 0, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
    }

    // ------------------------------------------------------------------ HUD
    drawHud(ctx, G, time, dt) {
        const p = G.player;
        // score, counting up
        this.shown.score += (G.score - this.shown.score) * Math.min(1, dt * 8);
        if (G.score - this.shown.score < 1) this.shown.score = G.score;
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.lineJoin = 'round';
        const sc = 1 + this.punch.score * 0.2;
        ctx.save(); ctx.translate(W / 2, 8); ctx.scale(sc, sc);
        ctx.font = `28px ${FONT}`;
        ctx.lineWidth = 5; ctx.strokeStyle = '#1a0630';
        const txt = Math.round(this.shown.score).toLocaleString();
        ctx.strokeText(txt, 0, 0);
        const g = ctx.createLinearGradient(0, 0, 0, 28); g.addColorStop(0, '#fff6b0'); g.addColorStop(1, '#ffb020');
        ctx.fillStyle = g; ctx.fillText(txt, 0, 0);
        ctx.restore();
        ctx.font = `600 10px ${UIFONT}`;
        ctx.fillStyle = 'rgba(230,220,255,0.85)';
        ctx.fillText(`SECTOR ${G.sector + 1}  ·  ${G.phase === 'boss' || G.phase === 'warning' || G.phase === 'bossdead' ? 'BOSS' : 'WAVE ' + (G.wave + 1)}`, W / 2, 38);

        // ships and bombs, top left (under the back link)
        ctx.textAlign = 'left';
        const ly = 46;
        for (let i = 0; i < Math.min(G.lives, 6); i++) {
            const pk = i === G.lives - 1 ? 1 + this.punch.lives * 0.4 : 1;
            if (!this.sprite(ctx, IMG.ship, 16 + i * 17, ly, 15 * pk)) { ctx.fillStyle = '#ff4a3a'; ctx.fillRect(10 + i * 17, ly - 6, 12, 12); }
        }
        for (let i = 0; i < Math.min(G.bombs, 6); i++) {
            const pk = 1 + this.punch.bombs * 0.3;
            if (!this.sprite(ctx, IMG['item-B'], 16 + i * 17, ly + 19, 15 * pk)) { ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(16 + i * 17, ly + 19, 6, 0, TAU); ctx.fill(); }
        }
        // power pips, top right under the pause button
        ctx.textAlign = 'right';
        ctx.font = `12px ${FONT}`;
        ctx.fillStyle = '#ffd6e8';
        ctx.fillText('POWER', W - 10, 50);
        for (let i = 0; i < 5; i++) {
            ctx.fillStyle = i < p.power ? (p.power === 5 ? `hsl(${(time * 200 + i * 40) % 360},100%,65%)` : '#ff4a6a') : 'rgba(255,255,255,0.15)';
            ctx.fillRect(W - 10 - (5 - i) * 9, 64, 7, 7);
        }
        if (p.rapidT > 0) { ctx.fillStyle = '#fff27a'; ctx.fillText(`RAPID ${Math.ceil(p.rapidT)}`, W - 10, 76); }

        // the chain and the multiplier, right side
        if (G.chain >= 3) {
            const m = multiplier(G);
            const cs = 1 + this.punch.chain * 0.3;
            ctx.save(); ctx.translate(W - 12, 110); ctx.scale(cs, cs);
            ctx.textAlign = 'right';
            ctx.font = `30px ${FONT}`; ctx.lineWidth = 5; ctx.strokeStyle = '#2a0638';
            ctx.strokeText(`x${m}`, 0, 0);
            ctx.fillStyle = m >= 6 ? `hsl(${(time * 300) % 360},100%,70%)` : m >= 3 ? '#ff7ad9' : '#7df9ff';
            ctx.fillText(`x${m}`, 0, 0);
            ctx.font = `13px ${FONT}`; ctx.lineWidth = 3;
            ctx.strokeText(`${G.chain} CHAIN`, 0, 30); ctx.fillStyle = '#fff'; ctx.fillText(`${G.chain} CHAIN`, 0, 30);
            ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(-60, 46, 60, 3);
            ctx.fillStyle = '#ff7ad9'; ctx.fillRect(-60, 46, 60 * Math.max(0, G.chainT / SCORE.chainWindow), 3);
            ctx.restore();
        }
        if (G.chain !== this.lastChain) { if (G.chain > this.lastChain && G.chain % 6 === 0) this.punch.chain = 1; this.lastChain = G.chain; }

        // the Supernova meter, bottom left
        const full = G.nova >= NOVA.max;
        const mx = 12, my = H - 22, mw = 132;
        ctx.textAlign = 'left';
        ctx.font = `13px ${FONT}`;
        ctx.lineWidth = 3; ctx.strokeStyle = '#1a0630';
        const label = G.novaT > 0 ? 'SUPERNOVA!' : full ? 'SUPERNOVA READY!' : 'SUPERNOVA';
        ctx.strokeText(label, mx, my - 16);
        ctx.fillStyle = full || G.novaT > 0 ? `hsl(${45 + Math.sin(time * 10) * 15},100%,65%)` : '#ffe9a8';
        ctx.fillText(label, mx, my - 16);
        ctx.fillStyle = 'rgba(10,4,30,0.7)'; ctx.fillRect(mx - 2, my - 2, mw + 4, 12);
        const f = G.novaT > 0 ? G.novaT / NOVA.dur : G.nova / NOVA.max;
        const ng = ctx.createLinearGradient(mx, 0, mx + mw, 0); ng.addColorStop(0, '#ff7a1a'); ng.addColorStop(1, '#ffe14d');
        ctx.fillStyle = ng; ctx.fillRect(mx, my, mw * f, 8);
        if (full) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 12); ctx.drawImage(this.S.glow.gold, mx - 20, my - 30, mw + 40, 66); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }

        // the boss's life bar
        const b = boss(G);
        if (b && (b.armed || G.phase === 'warning')) {
            const B = BOSSES[b.bk];
            const k = b.hp / b.maxHp;
            this.shown.hp = k;
            this.shown.hpTrail = Math.max(k, this.shown.hpTrail - dt * 0.25);
            if (this.shown.hpTrail < k) this.shown.hpTrail = k;
            const bx = 40, by = 84, bw = W - 80;
            ctx.textAlign = 'center';
            ctx.font = `16px ${FONT}`; ctx.lineWidth = 4; ctx.strokeStyle = '#1a0630';
            ctx.strokeText(B.name, W / 2, by - 18); ctx.fillStyle = '#ffd6e8'; ctx.fillText(B.name, W / 2, by - 18);
            ctx.fillStyle = 'rgba(10,4,30,0.75)'; ctx.fillRect(bx - 2, by - 2, bw + 4, 11);
            ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, bw * this.shown.hpTrail, 7);
            const hg = ctx.createLinearGradient(bx, 0, bx + bw, 0); hg.addColorStop(0, '#ff2a6a'); hg.addColorStop(1, '#ffb020');
            ctx.fillStyle = hg; ctx.fillRect(bx, by, bw * k, 7);
            ctx.fillStyle = '#1a0630';
            for (const ph of B.phases.slice(1)) ctx.fillRect(bx + bw * ph.at - 1, by - 2, 2, 11);
        } else { this.shown.hpTrail = 1; }
    }

    // ------------------------------------------------------------------ banners
    drawBanners(ctx, G, time) {
        for (const bn of this.banners) {
            const t = bn.t, d = bn.dur;
            const inK = Math.min(1, t / 0.25), outK = Math.min(1, (d - t) / 0.3);
            const k = Math.min(inK, outK);
            ctx.save();
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
            if (bn.kind === 'warning') {
                const y = H * 0.42;
                ctx.globalAlpha = k;
                ctx.fillStyle = 'rgba(120, 0, 20, 0.55)';
                ctx.fillRect(0, y - 46, W, 92);
                // hazard stripes racing along the band's edges
                ctx.save(); ctx.beginPath(); ctx.rect(0, y - 46, W, 10); ctx.rect(0, y + 36, W, 10); ctx.clip();
                ctx.fillStyle = '#ffd23f';
                for (let x = -40 + ((time * 120) % 40); x < W + 40; x += 40) { ctx.beginPath(); ctx.moveTo(x, y - 46); ctx.lineTo(x + 20, y - 46); ctx.lineTo(x, y + 46); ctx.lineTo(x - 20, y + 46); ctx.fill(); }
                ctx.restore();
                const on = Math.sin(time * 14) > -0.3;
                ctx.font = `52px ${FONT}`; ctx.lineWidth = 7; ctx.strokeStyle = '#2a0008';
                ctx.strokeText(bn.text, W / 2, y - 4); ctx.fillStyle = on ? '#ff3a4a' : '#ffd23f'; ctx.fillText(bn.text, W / 2, y - 4);
                ctx.font = `16px ${FONT}`; ctx.lineWidth = 3; ctx.strokeText(bn.sub, W / 2, y + 26); ctx.fillStyle = '#fff'; ctx.fillText(bn.sub, W / 2, y + 26);
            } else if (bn.kind === 'tally') {
                ctx.globalAlpha = k;
                ctx.fillStyle = 'rgba(10, 4, 30, 0.6)';
                ctx.fillRect(30, H * 0.3, W - 60, 190);
                ctx.font = `40px ${FONT}`; ctx.lineWidth = 6; ctx.strokeStyle = '#2a0638';
                const sc = 1 + Math.max(0, 0.3 - t) * 2;
                ctx.save(); ctx.translate(W / 2, H * 0.3 + 34); ctx.scale(sc, sc);
                ctx.strokeText(bn.text, 0, 0); ctx.fillStyle = '#ffd23f'; ctx.fillText(bn.text, 0, 0);
                ctx.restore();
                ctx.font = `20px ${FONT}`; ctx.lineWidth = 4;
                bn.sub.forEach((line, i) => {
                    if (t < 0.5 + i * 0.35) return;
                    const y = H * 0.3 + 80 + i * 28;
                    ctx.strokeText(line, W / 2, y);
                    ctx.fillStyle = i === bn.sub.length - 1 ? '#7df9ff' : '#ffffff';
                    ctx.fillText(line, W / 2, y);
                });
            } else if (bn.kind === 'nova') {
                const sc = 0.5 + inK * 0.7 + Math.sin(time * 20) * 0.03;
                ctx.globalAlpha = outK;
                ctx.translate(W / 2, H * 0.36); ctx.scale(sc, sc);
                ctx.globalCompositeOperation = 'lighter';
                ctx.strokeStyle = 'rgba(255, 210, 63, 0.35)'; ctx.lineWidth = 6;
                for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + time; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 60, Math.sin(a) * 30); ctx.lineTo(Math.cos(a) * 220, Math.sin(a) * 110); ctx.stroke(); }
                ctx.globalCompositeOperation = 'source-over';
                ctx.font = `60px ${FONT}`; ctx.lineWidth = 8; ctx.strokeStyle = '#3a1000';
                ctx.strokeText(bn.text, 0, 0);
                const g = ctx.createLinearGradient(0, -30, 0, 30); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#ffe14d'); g.addColorStop(1, '#ff7a1a');
                ctx.fillStyle = g; ctx.fillText(bn.text, 0, 0);
            } else {
                // wave / clear / sector / max: slide in, pop, slide out
                const y = bn.kind === 'sector' ? H * 0.34 : bn.kind === 'max' ? H * 0.5 : H * 0.4;
                const x = W / 2 + (1 - inK) * -W * (bn.kind === 'wave' ? 1 : 0) + (1 - outK) * W;
                const sc = bn.kind === 'clear' || bn.kind === 'max' ? 0.6 + Math.min(1, t / 0.15) * 0.5 - Math.max(0, Math.min(0.1, t - 0.15)) : 1;
                ctx.globalAlpha = k;
                ctx.translate(x, y); ctx.scale(sc, sc);
                const big = bn.kind === 'sector' ? 54 : bn.kind === 'clear' ? 46 : 40;
                ctx.font = `${big}px ${FONT}`; ctx.lineWidth = 7; ctx.strokeStyle = '#1a0630';
                ctx.strokeText(bn.text, 0, 0);
                const g = ctx.createLinearGradient(0, -big / 2, 0, big / 2);
                const c = bn.kind === 'clear' ? ['#ffffff', '#7df9ff'] : bn.kind === 'max' ? ['#ffffff', '#ff7ad9'] : ['#fff6b0', '#ffb020'];
                g.addColorStop(0, c[0]); g.addColorStop(1, c[1]);
                ctx.fillStyle = g; ctx.fillText(bn.text, 0, 0);
                if (bn.sub) {
                    ctx.font = `${bn.kind === 'sector' ? 22 : 18}px ${FONT}`; ctx.lineWidth = 4;
                    ctx.strokeText(bn.sub, 0, big * 0.75); ctx.fillStyle = '#ffffff'; ctx.fillText(bn.sub, 0, big * 0.75);
                }
            }
            ctx.restore();
        }
    }
}
