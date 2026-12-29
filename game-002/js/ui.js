// ui.js — everything made of DOM: the title, the level map, the HUD, Jewel, and every modal.
// It draws what it is told and reports clicks through `ui.actions`, which main.js fills in.

import { GEMS, WORLDS, LEVELS, PER_WORLD, STARS_TO_OPEN, goalText, worldOf } from './levels.js';
import { totalStars, highestUnlocked } from './save.js';
import * as Q from './quests.js';
import { audio } from './audio.js';
import { portal } from './platform.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => Math.round(n).toLocaleString();

export const ui = { actions: {} };

// ---------------------------------------------------------------- boosters
const ICON = {
  hammer: '<svg viewBox="0 0 32 32"><rect x="14" y="10" width="5" height="19" rx="2" fill="#c98f52" stroke="#3d2610" stroke-width="1.5" transform="rotate(35 16 16)"/><rect x="5" y="4" width="17" height="9" rx="3" fill="#ffd35c" stroke="#3d2610" stroke-width="1.5" transform="rotate(35 16 16)"/></svg>',
  shuffle: '<svg viewBox="0 0 32 32" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10h5c8 0 8 12 16 12h3M4 22h5c3 0 4-1.5 5.5-3.5M28 10h-3c-3 0-4.5 1.5-5.5 3"/><path d="M25 6l4 4-4 4M25 18l4 4-4 4"/></svg>',
  plus5: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#4aa3ff" stroke="#fff" stroke-width="2"/><text x="16" y="21.5" text-anchor="middle" font-family="Outfit,sans-serif" font-weight="800" font-size="15" fill="#fff">+5</text></svg>',
  prism: '<svg viewBox="0 0 32 32"><defs><linearGradient id="pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4d6d"/><stop offset=".35" stop-color="#ffd23f"/><stop offset=".65" stop-color="#3fe08a"/><stop offset="1" stop-color="#4aa3ff"/></linearGradient></defs><circle cx="16" cy="16" r="13" fill="url(#pg)" stroke="#fff" stroke-width="2"/><circle cx="12" cy="11" r="4" fill="#fff" opacity=".6"/></svg>',
};
export const BOOSTERS = {
  hammer: { name: 'Hammer', desc: 'Smash any gem or crate', price: 40 },
  shuffle: { name: 'Shuffle', desc: 'Mix up the whole board', price: 30 },
  plus5: { name: '+5 Moves', desc: 'Five extra moves', price: 45 },
  prism: { name: 'Prism', desc: 'Drops a prism gem on the board', price: 60 },
};
export const BOOSTER_ORDER = ['hammer', 'shuffle', 'plus5', 'prism'];
export const boosterIcon = (b) => ICON[b];

// ---------------------------------------------------------------- generic helpers
let toastTimer = 0;
export function toast(text, ms = 2200) {
  const t = $('#toast');
  t.textContent = text; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}
export function srSay(text) { $('#sr-status').textContent = text; }

let calloutTimer = 0;
export function callout(text, small = false) {
  const c = $('#callout');
  c.textContent = text; c.classList.toggle('small', small);
  c.classList.remove('show'); void c.offsetWidth; c.classList.add('show');
  clearTimeout(calloutTimer); calloutTimer = setTimeout(() => c.classList.remove('show'), 1300);
}

export function setScreen(name) {
  document.body.dataset.screen = name;
  for (const id of ['title', 'map', 'game']) { const el = $('#' + id); if (el) el.hidden = id !== name; }
}

export function setWorld(i) {
  const w = WORLDS[i] || WORLDS[0];
  document.body.dataset.world = i;
  document.documentElement.style.setProperty('--accent', w.accent);
  document.documentElement.style.setProperty('--bg-url', `url('${w.bg}')`);
}

// ---------------------------------------------------------------- modals
let modal = null;
export const modalOpen = () => !!modal;
export function openModal({ html, wide = false, onClose, closable = true, label = 'Dialog' }) {
  closeModal(true);
  const root = $('#modal-root');
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.innerHTML = `<section class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(label)}">${closable ? '<button class="close" aria-label="Close">✕</button>' : ''}${html}</section>`;
  root.append(ov);
  const prev = document.activeElement;
  modal = { ov, onClose, closable, prev };
  $('.close', ov)?.addEventListener('click', () => { audio.play('ui'); closeModal(); });
  ov.addEventListener('pointerdown', (e) => { if (e.target === ov && closable) closeModal(); });
  setTimeout(() => ($('.btn.primary', ov) || $('.btn', ov) || $('.close', ov))?.focus({ preventScroll: true }), 30);
  return ov;
}
export function closeModal(silent = false) {
  if (!modal) return;
  const m = modal; modal = null;
  m.ov.remove();
  try { m.prev?.focus?.({ preventScroll: true }); } catch { /* gone */ }
  if (!silent) m.onClose?.();
}
document.addEventListener('keydown', (e) => {
  if (!portal && e.key === 'Escape' && modal?.closable) { e.stopPropagation(); closeModal(); }
}, true);

// ---------------------------------------------------------------- title and map
export function renderTitle(sv) {
  $('#t-gems').textContent = fmt(sv.gems);
  $('#t-stars').textContent = totalStars(sv);
  const next = Math.min(LEVELS.length, highestUnlocked(sv));
  $('#btn-play').textContent = totalStars(sv) === 0 && !sv.stars[1] ? 'Play' : `Play · Level ${next}`;
  const ready = Q.claimable(sv) > 0 || !sv.streak.claimed;
  $('#quest-dot').hidden = !ready;
  const d2 = $('#quest-dot2'); if (d2) d2.hidden = !ready;
}

const lockedWorld = (sv, w) => totalStars(sv) < STARS_TO_OPEN[w];
export const levelState = (sv, lv) => {
  if (lv.id > highestUnlocked(sv) || lockedWorld(sv, lv.world)) return 'locked';
  return sv.stars[lv.id] ? 'done' : 'current';
};

let mapWorld = 0;
export function renderMap(sv, world) {
  if (world !== undefined) mapWorld = world;
  setWorld(mapWorld);
  $('#m-gems').textContent = fmt(sv.gems); $('#m-stars').textContent = totalStars(sv);
  const tabs = $('#world-tabs');
  tabs.innerHTML = WORLDS.map((w, i) => `<button role="tab" aria-selected="${i === mapWorld}" data-w="${i}" data-locked="${lockedWorld(sv, i)}">${esc(w.name)}${lockedWorld(sv, i) ? ' 🔒' : ''}</button>`).join('');
  $$('button', tabs).forEach((b) => b.addEventListener('click', () => { audio.play('ui'); renderMap(sv, Number(b.dataset.w)); }));
  const w = WORLDS[mapWorld];
  const need = STARS_TO_OPEN[mapWorld] - totalStars(sv);
  $('#world-head').innerHTML = `<h2>${esc(w.name)}</h2><p>${need > 0 ? `Earn ${need} more ★ to open this world` : esc(w.tag)}</p>`;
  const grid = $('#level-grid');
  grid.innerHTML = '';
  LEVELS.filter((l) => l.world === mapWorld).forEach((lv) => {
    const st = levelState(sv, lv);
    const stars = sv.stars[lv.id] || 0;
    const li = document.createElement('li');
    li.className = 'level-node'; li.dataset.state = st; li.tabIndex = st === 'locked' ? -1 : 0;
    li.setAttribute('role', 'button'); li.setAttribute('aria-label', `Level ${lv.id}, ${lv.name}, ${stars} of 3 stars${st === 'locked' ? ', locked' : ''}`);
    li.innerHTML = `${lv.boss ? '<span class="crown">BOSS</span>' : ''}<span class="num">${st === 'locked' ? '🔒' : lv.id}</span><span class="nm">${esc(lv.name)}</span><span class="stars">${[0, 1, 2].map((i) => `<i class="star-ico ${i < stars ? '' : 'off'}"></i>`).join('')}</span>`;
    const go = () => { audio.play('ui'); if (st === 'locked') toast(lockedWorld(sv, lv.world) ? `Earn ${STARS_TO_OPEN[lv.world] - totalStars(sv)} more ★ to open ${WORLDS[lv.world].name}` : 'Finish the earlier levels first!'); else ui.actions.playLevel(lv.id); };
    li.addEventListener('click', go);
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    grid.append(li);
  });
  const extra = document.createElement('li');
  extra.style.gridColumn = '1 / -1'; extra.className = 'map-extra';
  const dk = Q.today();
  extra.innerHTML = `<div class="daily-card"><div><strong>Daily Run</strong><span>${sv.daily.date === dk ? `Today’s best: ${fmt(sv.daily.best)}` : 'One shared board a day. Same seed for everyone!'}</span></div><button class="btn small primary" id="map-daily">Play</button></div>`;
  grid.append(extra);
  $('#map-daily').addEventListener('click', () => { audio.play('ui'); ui.actions.playDaily(); });
}

// ---------------------------------------------------------------- HUD
let shownScore = 0, scoreTween = 0;
export const hud = {
  setMoves(n) {
    const el = $('#moves');
    if (el.textContent !== String(n)) { el.textContent = n; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); setTimeout(() => el.classList.remove('bump'), 160); }
    el.classList.toggle('low', n <= 3 && n > 0);
  },
  setScore(n, instant = false) {
    cancelAnimationFrame(scoreTween);
    const el = $('#score'), from = shownScore, t0 = performance.now(), dur = instant ? 1 : 520;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      shownScore = from + (n - from) * (1 - Math.pow(1 - p, 3));
      el.textContent = fmt(shownScore);
      if (p < 1) scoreTween = requestAnimationFrame(step); else shownScore = n;
    };
    scoreTween = requestAnimationFrame(step);
  },
  setBest(n) { $('#best').textContent = fmt(n); },
  /** Where the star markers sit on the bar, and how full it is. */
  setStars(level, score, scoreOnly) {
    const top = level.stars[2] * 1.08;
    const marks = $$('#star-bar .st');
    const vals = level.stars;
    marks.forEach((m, i) => {
      m.style.left = `${Math.min(97, (vals[i] / top) * 100)}%`;
      m.classList.toggle('on', score >= vals[i] && (i > 0 || scoreOnly));
      m.hidden = i === 0 && !scoreOnly;
    });
    $('#star-fill').style.width = `${Math.min(100, (score / top) * 100)}%`;
  },
  setPower(p, ready) {
    $('#power-ring').style.setProperty('--p', Math.round(p * 100));
    $('#power-ring').classList.toggle('full', ready);
    const b = $('#btn-wish'); b.disabled = !ready;
    $('#wish-note').textContent = ready ? 'Tap for 3 special gems!' : `Charging ${Math.round(p * 100)}%`;
  },
  renderGoals(goals) {
    const ul = $('#goals');
    ul.innerHTML = goals.map((g, i) => {
      const icon = g.kind === 'color' ? `<img src="art/gem-${g.t}.webp" alt="${GEMS[g.t].name}">` : `<i class="goal-ico ${g.kind}"></i>`;
      const label = g.kind === 'ice' ? 'Ice' : g.kind === 'rock' ? 'Crates' : g.kind === 'score' ? 'Score' : GEMS[g.t].name;
      return `<li data-i="${i}" data-kind="${g.kind}" ${g.kind === 'color' ? `data-t="${g.t}"` : ''} title="${esc(goalText(g))}" aria-label="${esc(goalText(g))}">${icon}<span class="gv">${g.kind === 'score' ? fmt(g.have) + ' / ' + fmt(g.need) : `${g.have} / ${g.need}`}</span></li>`;
    }).join('');
  },
  setGoals(goals) {
    goals.forEach((g, i) => {
      const li = $(`#goals li[data-i="${i}"]`);
      if (!li) return;
      const v = $('.gv', li), text = g.kind === 'score' ? `${fmt(g.have)} / ${fmt(g.need)}` : `${g.have} / ${g.need}`;
      if (v.textContent !== text) { v.textContent = text; li.classList.remove('hit'); void li.offsetWidth; li.classList.add('hit'); }
      li.classList.toggle('done', g.have >= g.need);
    });
  },
  goalChip(kind, t) {
    if (kind === 'gem') { const li = $(`#goals li[data-kind="color"][data-t="${t}"]`); return li && !li.classList.contains('done') ? li : null; }
    const li = $(`#goals li[data-kind="${kind}"]`);
    return li && !li.classList.contains('done') ? li : null;
  },
  renderBoosters(sv, armed) {
    const box = $('#boosters');
    box.innerHTML = BOOSTER_ORDER.map((b) => {
      const n = sv.boosters[b] || 0, m = BOOSTERS[b];
      return `<button class="booster${n ? '' : ' empty'}${armed === b ? ' armed' : ''}" data-b="${b}" aria-label="${m.name}, ${n} left. ${m.desc}" title="${m.desc}">${ICON[b]}<b>${m.name}</b><small>${m.desc.split(' ').slice(0, 3).join(' ')}</small><span class="count">${n || '+'}</span></button>`;
    }).join('');
    $$('.booster', box).forEach((el) => el.addEventListener('click', () => ui.actions.booster(el.dataset.b)));
  },
  renderQuestPeek(sv) {
    $('#quest-peek').innerHTML = `<span class="eyebrow">TODAY’S QUESTS</span>` + sv.quests.daily.map((q) => `<div class="qp${q.progress >= q.target ? ' done' : ''}"><span>${esc(q.text)}</span><div class="bar"><i style="width:${Math.min(100, (q.progress / q.target) * 100)}%"></i></div></div>`).join('');
  },
};

// ---------------------------------------------------------------- Jewel
let moodTimer = 0, bubbleTimer = 0;
const POSE = { idle: 'art/jewel-idle.webp', cheer: 'art/jewel-cheer.webp', sad: 'art/jewel-sad.webp', hint: 'art/jewel-hint.webp' };
export const jewel = {
  mood(name, ms = 1200) {
    const img = $('#jewel-img');
    if (!img) return;
    img.src = POSE[name] || POSE.idle;
    img.className = name === 'cheer' ? 'cheer' : name === 'sad' ? 'sad' : '';
    clearTimeout(moodTimer);
    if (name !== 'idle') moodTimer = setTimeout(() => jewel.mood('idle'), ms);
  },
  say(text, ms = 6000) {
    const b = $('#jewel-bubble');
    b.textContent = text; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    clearTimeout(bubbleTimer);
    if (ms) bubbleTimer = setTimeout(() => { b.textContent = TIPS[Math.floor(Math.random() * TIPS.length)]; }, ms);
  },
};
export const TIPS = [
  'Match four for a line blaster. Match five for a prism!',
  'An L or T of five makes a bomb. Boom!',
  'Swap two special gems together for a huge combo.',
  'Look near the bottom first. Matches there make gems fall and cascade for free!',
  'Crates break when you match right beside them.',
  'Fill my wish meter and I’ll sprinkle three special gems on the board.',
  'Out of ideas? Tap Hint. I won’t tell.',
  'Hover over a gem to see it sparkle. I like the sparkly ones.',
  'Save your Hammer for the last stubborn ice tile.',
];

// ---------------------------------------------------------------- modals
const goalListHtml = (level) => `<ul class="goal-list">${level.goals.map((g) => {
  const icon = g.kind === 'color' ? `<img src="art/gem-${g.t}.webp" alt="">` : `<i class="goal-ico ${g.kind}"></i>`;
  return `<li>${icon}<span>${esc(goalText(g))}</span></li>`;
}).join('')}</ul>`;

export function levelIntroModal(level, sv, onPlay, onBack) {
  const w = worldOf(level);
  const best = level.daily ? sv.daily.best : sv.best[level.id] || 0;
  const pre = ['plus5', 'prism'].map((b) => `<label><input type="checkbox" data-pre="${b}" ${sv.boosters[b] ? '' : 'disabled'}>${ICON[b].replace('<svg', '<svg width="22" height="22"')}<span>${BOOSTERS[b].name} <small>(${sv.boosters[b] || 0})</small></span></label>`).join('');
  const only = level.goals.length === 1 && level.goals[0].kind === 'score';
  const ov = openModal({
    label: `Level ${level.id || 'Daily Run'}`,
    html: `<img class="modal-jewel" src="art/jewel-hint.webp" alt="Jewel"><span class="eyebrow">${level.daily ? 'DAILY RUN' : `${esc(w.name)} · LEVEL ${level.id}${level.boss ? ' · BOSS' : ''}`}</span><h2>${esc(level.name)}</h2>
      <p class="sub">${esc(level.intro || 'Reach the goals before you run out of moves!')}</p>${goalListHtml(level)}
      <div class="star-targets"><span><i class="star-ico"></i> ${only ? fmt(level.stars[0]) : 'Win'}</span><span><i class="star-ico"></i><i class="star-ico"></i> ${fmt(level.stars[1])}</span><span><i class="star-ico"></i><i class="star-ico"></i><i class="star-ico"></i> ${fmt(level.stars[2])}</span></div>
      <p class="sub" style="margin-top:8px">${level.moves} moves${best ? ` · Best ${fmt(best)}` : ''}</p>
      <div class="pre-boost" aria-label="Start with a booster">${pre}</div>
      <div class="actions"><button class="btn primary big" id="m-play">Play</button><button class="btn ghost small" id="m-back">Back</button></div>`,
    onClose: onBack,
  });
  $('#m-play', ov).addEventListener('click', () => { audio.play('ui'); audio.voice('letsplay'); const picks = $$('[data-pre]', ov).filter((c) => c.checked).map((c) => c.dataset.pre); closeModal(true); onPlay(picks); });
  $('#m-back', ov).addEventListener('click', () => { closeModal(); });
}

export function resultModal(r) {
  // r: { won, level, score, stars, best, newBest, gems, firstClear, canNext, canContinue, continueCost, gemsHave }
  const g = r.level.daily ? 'the Daily Run' : r.level.name;
  const html = r.won
    ? `<img class="modal-jewel" src="art/jewel-cheer.webp" alt=""><span class="eyebrow">${esc(g)}</span><h2>Level complete!</h2><div class="big-stars" id="rs">${[0, 1, 2].map(() => '<i class="star-ico"></i>').join('')}</div>
       <div class="stat-row"><span>SCORE<b id="rs-score">0</b></span><span>BEST<b>${fmt(r.best)}</b></span></div>${r.newBest ? '<p class="new-best">NEW BEST!</p>' : ''}
       <div><span class="reward"><i class="gem-coin"></i>+${r.gems}</span>${r.firstClear ? '<span class="reward">First clear bonus!</span>' : ''}</div>
       <div class="actions">${r.canNext ? '<button class="btn primary big" id="r-next">Next level</button>' : ''}<button class="btn" id="r-retry">Play again</button><button class="btn ghost small" id="r-map">Level map</button></div>`
    : `<img class="modal-jewel" src="art/jewel-sad.webp" alt=""><span class="eyebrow">${esc(g)}</span><h2>Out of moves!</h2><p class="sub">You scored ${fmt(r.score)}. So close! Want a few more moves?</p>
       <div class="actions">${r.canContinue ? `<button class="btn primary" id="r-cont">+5 moves · <i class="gem-coin"></i>${r.continueCost}</button>` : ''}<button class="btn ${r.canContinue ? '' : 'primary'}" id="r-retry">Try again</button><button class="btn ghost small" id="r-map">Level map</button></div>
       ${r.canContinue ? '' : `<p class="reset-note">Continuing costs ${r.continueCost} gems (you have ${r.gemsHave}).</p>`}`;
  const ov = openModal({ html, closable: false, label: r.won ? 'Level complete' : 'Out of moves' });
  if (r.won) {
    $$('#rs .star-ico', ov).forEach((s, i) => { if (i < r.stars) setTimeout(() => { s.classList.add('on'); audio.play('star', { rate: 1 + i * 0.12 }); ui.actions.starBurst(s); }, 500 + i * 520); });
    const el = $('#rs-score', ov), t0 = performance.now();
    const step = (now) => { const p = Math.min(1, (now - t0) / 1200); el.textContent = fmt(r.score * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  $('#r-next', ov)?.addEventListener('click', () => { audio.play('ui'); ui.actions.leaveResult(ui.actions.next); });
  $('#r-cont', ov)?.addEventListener('click', () => { audio.play('claim'); closeModal(true); ui.actions.continuePlay(); });
  $('#r-retry', ov)?.addEventListener('click', () => { audio.play('ui'); ui.actions.leaveResult(ui.actions.retry); });
  $('#r-map', ov)?.addEventListener('click', () => { audio.play('ui'); ui.actions.leaveResult(ui.actions.toMap); });
}

export function pauseModal(onResume) {
  const ov = openModal({
    label: 'Paused', onClose: onResume,
    html: `<h2>Paused</h2><p class="sub">Your board is waiting right here.</p><div class="actions">
      <button class="btn primary big" id="p-resume">Resume</button>
      <button class="btn" id="p-quests">Quests</button><button class="btn" id="p-shop">Shop</button><button class="btn" id="p-settings">Settings</button>
      <button class="btn ghost small" id="p-map">Leave level</button></div>`,
  });
  $('#p-resume', ov).addEventListener('click', () => closeModal());
  $('#p-quests', ov).addEventListener('click', () => { closeModal(true); ui.actions.quests(() => ui.actions.pause()); });
  $('#p-shop', ov).addEventListener('click', () => { closeModal(true); ui.actions.shop(() => ui.actions.pause()); });
  $('#p-settings', ov).addEventListener('click', () => { closeModal(true); ui.actions.settings(() => ui.actions.pause()); });
  $('#p-map', ov).addEventListener('click', () => { closeModal(true); ui.actions.toMap(); });
}

const boostChip = (b) => (b ? `<span class="reward">${ICON[b].replace('<svg', '<svg width="18" height="18"')}${BOOSTERS[b].name}</span>` : '');

export function questsModal(sv, tab, onClose) {
  tab = tab || 'daily';
  const render = () => {
    const list = tab === 'daily' ? sv.quests.daily : sv.quests.weekly;
    const body = tab === 'gifts'
      ? `<div class="gift-grid">${Q.GIFTS.map((g, i) => {
        const day = i + 1, got = sv.streak.day > day || (sv.streak.day === day && sv.streak.claimed), today = sv.streak.day === day && !sv.streak.claimed;
        return `<div class="gift${today ? ' today' : ''}${got ? ' got' : ''}"><span>Day ${day}</span>${g.gems ? `<span><i class="gem-coin"></i>${g.gems}</span>` : ''}${g.booster ? `<span>${ICON[g.booster].replace('<svg', '<svg width="24" height="24"')}</span>` : ''}${got ? '<span>✓</span>' : ''}</div>`;
      }).join('')}</div><div class="actions"><button class="btn primary" id="q-gift" ${sv.streak.claimed ? 'disabled' : ''}>${sv.streak.claimed ? 'Come back tomorrow' : `Claim day ${sv.streak.day} gift`}</button></div>`
      : `<div class="quest-list">${list.map((q, i) => {
        const ready = q.progress >= q.target && !q.claimed;
        return `<div class="quest${ready ? ' ready' : ''}${q.claimed ? ' claimed' : ''}"><span class="q-text">${esc(q.text)}</span><div class="q-go"><span class="reward"><i class="gem-coin"></i>${q.gems}</span>${boostChip(q.booster)}${q.claimed ? '<small>Claimed</small>' : `<button class="btn small ${ready ? 'primary' : ''}" data-claim="${i}" ${ready ? '' : 'disabled'}>Claim</button>`}</div><div class="q-bar"><i style="width:${Math.min(100, (q.progress / q.target) * 100)}%"></i></div><span class="q-num">${fmt(q.progress)} / ${fmt(q.target)}</span></div>`;
      }).join('')}</div>
      ${tab === 'daily' ? `<div class="actions"><button class="btn ${Q.chestReady(sv) ? 'primary' : ''}" id="q-chest" ${Q.chestReady(sv) ? '' : 'disabled'}>${sv.quests.chestClaimed ? 'Daily chest opened' : Q.chestReady(sv) ? 'Open the Daily Chest!' : 'Finish all three for the Daily Chest'}</button></div>` : ''}
      <p class="reset-note">Resets in ${Q.timeToReset(tab)}</p>`;
    const ov = openModal({
      wide: true, label: 'Quests', onClose,
      html: `<span class="eyebrow">QUESTS</span><h2>Daily, weekly &amp; gifts</h2><div class="wallet"><i class="gem-coin"></i>${fmt(sv.gems)}</div>
        <div class="tabs" role="tablist">${['daily', 'weekly', 'gifts'].map((t) => `<button role="tab" aria-selected="${t === tab}" data-tab="${t}">${t === 'gifts' ? (sv.streak.claimed ? 'Gifts' : 'Gifts •') : t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>${body}`,
    });
    $$('[data-tab]', ov).forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; audio.play('ui'); render(); }));
    $$('[data-claim]', ov).forEach((b) => b.addEventListener('click', () => { ui.actions.claimQuest(list[Number(b.dataset.claim)]); render(); }));
    $('#q-chest', ov)?.addEventListener('click', () => { ui.actions.claimChest(); render(); });
    $('#q-gift', ov)?.addEventListener('click', () => { ui.actions.claimGift(); render(); });
  };
  render();
}

export function shopModal(sv, onClose) {
  const render = () => {
    const ov = openModal({
      label: 'Shop', onClose,
      html: `<span class="eyebrow">BOOSTER SHOP</span><h2>Power moves</h2><div class="wallet"><i class="gem-coin"></i>${fmt(sv.gems)}</div>
        <div class="shop-list" style="margin-top:14px">${BOOSTER_ORDER.map((b) => `<div class="shop-item">${ICON[b]}<div><b>${BOOSTERS[b].name}</b><small>${BOOSTERS[b].desc} · you have ${sv.boosters[b] || 0}</small></div><button class="btn small ${sv.gems >= BOOSTERS[b].price ? 'primary' : ''}" data-buy="${b}" ${sv.gems >= BOOSTERS[b].price ? '' : 'disabled'}><i class="gem-coin"></i>${BOOSTERS[b].price}</button></div>`).join('')}</div>
        <p class="reset-note">Earn gems from levels, daily quests and gifts.</p>`,
    });
    $$('[data-buy]', ov).forEach((b) => b.addEventListener('click', () => { ui.actions.buy(b.dataset.buy); render(); }));
  };
  render();
}

export function settingsModal(sv, onClose) {
  const s = sv.settings;
  const ov = openModal({
    label: 'Settings', onClose,
    html: `<span class="eyebrow">SETTINGS</span><h2>Make it yours</h2>
      <label class="setting">Music<input type="range" min="0" max="1" step="0.05" value="${s.music}" data-set="music"></label>
      <label class="setting">Sound effects<input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-set="sfx"></label>
      <label class="setting">Jewel’s voice<input type="checkbox" ${s.voice ? 'checked' : ''} data-set="voice"></label>
      <label class="setting">Hints from Jewel when I’m stuck<input type="checkbox" ${s.hints ? 'checked' : ''} data-set="hints"></label>
      <label class="setting">Reduce motion<input type="checkbox" ${s.reduce ? 'checked' : ''} data-set="reduce"></label>
      <div class="actions"><button class="btn primary" id="s-done">Done</button><button class="btn ghost small" id="s-reset">Reset all progress</button></div>`,
  });
  $$('[data-set]', ov).forEach((el) => el.addEventListener('input', () => ui.actions.setSetting(el.dataset.set, el.type === 'checkbox' ? el.checked : Number(el.value))));
  $('#s-done', ov).addEventListener('click', () => closeModal());
  const rb = $('#s-reset', ov);
  rb.addEventListener('click', () => {
    if (rb.dataset.sure) { ui.actions.resetAll(); return; }
    rb.dataset.sure = '1'; rb.textContent = 'Tap again to erase everything'; rb.classList.remove('ghost');
    setTimeout(() => { rb.dataset.sure = ''; rb.textContent = 'Reset all progress'; rb.classList.add('ghost'); }, 3500);
  });
}

export function rewardModal(title, lines, onClose) {
  const ov = openModal({
    label: title, onClose,
    html: `<img class="modal-jewel" src="art/jewel-cheer.webp" alt=""><h2>${esc(title)}</h2><div>${lines.join('')}</div><div class="actions"><button class="btn primary" id="rw-ok">Yay!</button></div>`,
  });
  $('#rw-ok', ov).addEventListener('click', () => closeModal());
  audio.play('claim');
}
export const rewardChip = (gems, booster) => `${gems ? `<span class="reward"><i class="gem-coin"></i>+${gems}</span>` : ''}${boostChip(booster)}`;
