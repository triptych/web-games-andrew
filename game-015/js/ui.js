// ============================================================
// Tamagoji v2.0.0 — Pure DOM UI Controller (zero Kaplay)
// ============================================================

import { state } from './state.js';
import { events } from './events.js';
import { SPECIES, FOODS, PLAY_ACTIONS, EGG_PRICE } from './config.js';
import {
    playUiClick,
    playFeed,
    playHappy,
    playHatch,
    playStageUp,
    playSad,
    playDeath,
    playEggGet,
    playSleep,
    playBath,
    toggleSound,
    isSoundEnabled,
} from './sounds.js';

const STAT_DEFS = [
    { key: 'hunger', label: 'Hunger',    emoji: '🍔' },
    { key: 'happy',  label: 'Happiness', emoji: '😊' },
    { key: 'energy', label: 'Energy',    emoji: '⚡' },
    { key: 'health', label: 'Health',    emoji: '❤️' },
];

const MOOD_LABELS = {
    happy:   'Happy',
    content: 'Content',
    hungry:  'Hungry',
    tired:   'Tired',
    sad:     'Sad',
    sick:    'Sick',
};

const STAGE_LABELS = {
    egg:   'Egg',
    baby:  'Baby',
    child: 'Child',
    teen:  'Teen',
    adult: 'Adult',
};

let _selectedSpeciesIdx = 0;
let _lastFocusedEl = null;
let _toastTimer = null;
let _statRefs = {};
let _els = {};
let _initialized = false;

function _$(id) {
    return document.getElementById(id);
}

export function getSelectedSpeciesIdx() {
    return _selectedSpeciesIdx;
}

export function initUI() {
    if (_initialized) return;
    _initialized = true;

    _els = {
        splash:         _$('screen-splash'),
        speciesGrid:    _$('species-grid'),
        speciesPreview: _$('species-preview'),
        game:           _$('screen-game'),
        hudName:        _$('hud-name'),
        hudStage:       _$('hud-stage'),
        goldVal:        _$('gold-val'),
        btnMute:        _$('btn-mute'),
        petMood:        _$('pet-mood'),
        petSprite:      _$('pet-sprite'),
        petReaction:    _$('pet-reaction'),
        toast:          _$('toast'),
        statsPanel:     _$('stats-panel'),
        actionBar:      _$('action-bar'),
        gameover:       _$('screen-gameover'),
        gameoverMsg:    _$('gameover-msg'),
        drawerBackdrop: _$('drawer-backdrop'),
        drawer:         _$('drawer'),
        drawerTitle:    _$('drawer-title'),
        drawerClose:    _$('drawer-close'),
        drawerBody:     _$('drawer-body'),
    };

    _renderSpeciesGrid();
    _renderStatsPanel();
    _bindActionBar();
    _bindDrawerClose();
    _bindStateEvents();
    syncMuteButton();
}

// ---- Splash Screen ----

function _renderSpeciesGrid() {
    const grid = _els.speciesGrid;
    if (!grid) return;
    grid.innerHTML = '';

    SPECIES.forEach((sp, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'species-card';
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', String(idx === _selectedSpeciesIdx));
        btn.dataset.speciesIdx = String(idx);
        btn.style.setProperty('--species-tint', sp.tint);

        const egg = document.createElement('span');
        egg.className = 'species-egg';
        egg.textContent = sp.egg;

        const name = document.createElement('span');
        name.className = 'species-name';
        name.textContent = sp.name;

        btn.append(egg, name);
        btn.addEventListener('click', () => {
            _selectedSpeciesIdx = idx;
            playUiClick();
            _updateSpeciesSelection();
        });
        grid.appendChild(btn);
    });

    _updateSpeciesSelection();
}

function _updateSpeciesSelection() {
    if (_els.speciesGrid) {
        const cards = _els.speciesGrid.querySelectorAll('[role="radio"]');
        cards.forEach((card, idx) => {
            const selected = idx === _selectedSpeciesIdx;
            card.setAttribute('aria-checked', String(selected));
            card.classList.toggle('is-selected', selected);
        });
    }

    const preview = _els.speciesPreview;
    if (preview) {
        const sp = SPECIES[_selectedSpeciesIdx] || SPECIES[0];
        preview.textContent = `${sp.egg} ${sp.name} — ${sp.baby} ${sp.child} ${sp.teen} ${sp.adult}`;
        preview.style.setProperty('--species-tint', sp.tint);
    }
}

export function showSplash() {
    closeDrawer();
    if (_els.splash) _els.splash.hidden = false;
    if (_els.game) _els.game.hidden = true;
    if (_els.gameover) _els.gameover.hidden = true;
    _updateSpeciesSelection();
}

export function showGame() {
    if (_els.splash) _els.splash.hidden = true;
    if (_els.game) _els.game.hidden = false;
    if (_els.gameover) _els.gameover.hidden = true;
    renderPet(state.snapshot());
}

export function showGameOver(snap = state.snapshot()) {
    closeDrawer();
    if (_els.gameoverMsg) {
        _els.gameoverMsg.textContent = `${snap.name} has passed away.`;
    }
    if (_els.gameover) _els.gameover.hidden = false;
}

// ---- Stats Panel ----

function _renderStatsPanel() {
    const panel = _els.statsPanel;
    if (!panel) return;
    panel.innerHTML = '';
    _statRefs = {};

    STAT_DEFS.forEach((def) => {
        const row = document.createElement('div');
        row.className = 'stat-row';

        const label = document.createElement('span');
        label.className = 'stat-label';
        label.textContent = `${def.emoji} ${def.label}`;

        const bar = document.createElement('div');
        bar.className = `stat-bar stat-${def.key}`;
        bar.setAttribute('role', 'progressbar');
        bar.setAttribute('aria-label', def.label);
        bar.setAttribute('aria-valuemin', '0');
        bar.setAttribute('aria-valuemax', '100');
        bar.setAttribute('aria-valuenow', '0');

        const fill = document.createElement('div');
        fill.className = 'stat-fill';
        bar.appendChild(fill);

        const val = document.createElement('span');
        val.className = 'stat-value';
        val.textContent = '0%';

        row.append(label, bar, val);
        panel.appendChild(row);
        _statRefs[def.key] = { bar, fill, val };
    });
}

// ---- Live HUD / Pet Updates ----

export function renderPet(snap) {
    if (!snap) return;

    if (_els.hudName) _els.hudName.textContent = snap.name;
    if (_els.hudStage) _els.hudStage.textContent = STAGE_LABELS[snap.stage] || snap.stage;
    if (_els.goldVal) _els.goldVal.textContent = String(snap.gold);

    if (_els.petSprite) {
        _els.petSprite.textContent = snap.emoji;
        _els.petSprite.dataset.stage = snap.stage;
        _els.petSprite.dataset.mood = snap.mood;
        _els.petSprite.setAttribute('aria-label', `${snap.name} (${STAGE_LABELS[snap.stage] || snap.stage})`);
    }

    if (_els.petMood) {
        _els.petMood.textContent = snap.stage === 'egg'
            ? 'Warming up...'
            : (MOOD_LABELS[snap.mood] || snap.mood);
        _els.petMood.dataset.mood = snap.mood;
    }

    if (_els.petReaction) {
        if (snap.reactionEmoji) {
            _els.petReaction.textContent = snap.reactionEmoji;
            _els.petReaction.classList.add('is-active');
        } else {
            _els.petReaction.textContent = '';
            _els.petReaction.classList.remove('is-active');
        }
    }

    STAT_DEFS.forEach((def) => {
        const ref = _statRefs[def.key];
        if (!ref) return;
        const pct = Math.max(0, Math.min(100, Math.round(snap[def.key] ?? 0)));
        ref.bar.setAttribute('aria-valuenow', String(pct));
        ref.fill.style.width = `${pct}%`;
        ref.bar.classList.toggle('is-low', pct < 25);
        ref.val.textContent = `${pct}%`;
    });
}

export function showToast(msg, durationMs = 2400) {
    const el = _els.toast;
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-visible');
    if (_toastTimer) clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => {
        el.classList.remove('is-visible');
    }, durationMs);
}

export function syncMuteButton() {
    const btn = _els.btnMute;
    if (!btn) return;
    const enabled = isSoundEnabled();
    btn.setAttribute('aria-pressed', String(!enabled));
    btn.textContent = enabled ? '🔊' : '🔇';
}

// ---- Action Bar & Drawer Modal ----

function _bindActionBar() {
    if (!_els.actionBar) return;
    _els.actionBar.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        playUiClick();
        const action = btn.dataset.action;
        openDrawer(action, btn);
    });
}

function _bindDrawerClose() {
    if (_els.drawerClose) {
        _els.drawerClose.addEventListener('click', () => {
            playUiClick();
            closeDrawer();
        });
    }
    if (_els.drawerBackdrop) {
        _els.drawerBackdrop.addEventListener('click', () => {
            closeDrawer();
        });
    }
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && _els.drawer && !_els.drawer.hidden) {
            closeDrawer();
        }
    });
}

export function openDrawer(kind, triggerEl = null) {
    if (!_els.drawer || !_els.drawerBackdrop || !_els.drawerBody || !_els.drawerTitle) return;
    _lastFocusedEl = triggerEl || document.activeElement;
    _els.drawerBody.innerHTML = '';
    _els.drawer.dataset.kind = kind;

    switch (kind) {
        case 'feed':
            _els.drawerTitle.textContent = 'Feed';
            _renderFeedDrawer();
            break;
        case 'play':
            _els.drawerTitle.textContent = 'Play & Care';
            _renderPlayDrawer();
            break;
        case 'eggs':
            _els.drawerTitle.textContent = 'Reserve Eggs';
            _renderEggsDrawer();
            break;
        case 'shop':
            _els.drawerTitle.textContent = 'Shop';
            _renderShopDrawer();
            break;
        case 'config':
            _els.drawerTitle.textContent = 'Config';
            _renderConfigDrawer();
            break;
        default:
            return;
    }

    _els.drawerBackdrop.hidden = false;
    _els.drawer.hidden = false;
    if (_els.drawerClose) _els.drawerClose.focus();
}

export function closeDrawer() {
    if (_els.drawer) _els.drawer.hidden = true;
    if (_els.drawerBackdrop) _els.drawerBackdrop.hidden = true;
    if (_lastFocusedEl && typeof _lastFocusedEl.focus === 'function') {
        try { _lastFocusedEl.focus(); } catch (_) {}
    }
    _lastFocusedEl = null;
}

function _renderFeedDrawer() {
    const grid = document.createElement('div');
    grid.className = 'drawer-grid';
    const gold = state.gold;

    FOODS.forEach((food) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'drawer-item';
        const cantAfford = gold < food.cost;
        if (cantAfford) btn.classList.add('is-disabled');
        btn.setAttribute('aria-disabled', String(cantAfford));

        const icon = document.createElement('span');
        icon.className = 'drawer-item-icon';
        icon.textContent = food.emoji;

        const name = document.createElement('span');
        name.className = 'drawer-item-name';
        name.textContent = food.name;

        const meta = document.createElement('span');
        meta.className = 'drawer-item-meta';
        meta.textContent = food.cost > 0 ? `🪙 ${food.cost}` : 'Free';

        btn.append(icon, name, meta);
        btn.addEventListener('click', () => {
            if (state.gold < food.cost) {
                playSad();
                showToast(`Not enough gold for ${food.name} (${food.cost}g needed).`);
                return;
            }
            const res = state.feed(food.id);
            showToast(res.msg);
            if (res.ok) {
                playFeed();
                closeDrawer();
            } else {
                playSad();
            }
        });
        grid.appendChild(btn);
    });

    _els.drawerBody.appendChild(grid);
}

function _renderPlayDrawer() {
    const grid = document.createElement('div');
    grid.className = 'drawer-grid';

    PLAY_ACTIONS.forEach((act) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'drawer-item';

        const icon = document.createElement('span');
        icon.className = 'drawer-item-icon';
        icon.textContent = act.emoji;

        const name = document.createElement('span');
        name.className = 'drawer-item-name';
        name.textContent = act.name;

        btn.append(icon, name);
        btn.addEventListener('click', () => {
            const res = state.interact(act.id);
            showToast(res.msg);
            if (res.ok) {
                if (act.id === 'sleep') playSleep();
                else if (act.id === 'bath') playBath();
                else playHappy();
                closeDrawer();
            } else {
                playSad();
            }
        });
        grid.appendChild(btn);
    });

    _els.drawerBody.appendChild(grid);
}

function _renderEggsDrawer() {
    const eggs = state.reserveEggs;
    if (eggs.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'drawer-empty';
        empty.textContent = 'No reserve eggs yet. Buy one from the Shop!';
        _els.drawerBody.appendChild(empty);
        return;
    }

    const grid = document.createElement('div');
    grid.className = 'drawer-grid eggs-grid';

    eggs.forEach((speciesIdx, i) => {
        const sp = SPECIES[speciesIdx] || SPECIES[0];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'drawer-item';

        const icon = document.createElement('span');
        icon.className = 'drawer-item-icon';
        icon.textContent = sp.egg;

        const name = document.createElement('span');
        name.className = 'drawer-item-name';
        name.textContent = sp.name;

        const meta = document.createElement('span');
        meta.className = 'drawer-item-meta';
        meta.textContent = 'Hatch';

        btn.append(icon, name, meta);
        btn.addEventListener('click', () => {
            const res = state.hatchReserve(i);
            showToast(res.msg);
            if (res.ok) {
                playHatch();
                closeDrawer();
            }
        });
        grid.appendChild(btn);
    });

    _els.drawerBody.appendChild(grid);
}

function _renderShopDrawer() {
    const wrap = document.createElement('div');
    wrap.className = 'shop-panel';

    const balance = document.createElement('p');
    balance.className = 'shop-balance';
    balance.textContent = `Balance: 🪙 ${state.gold}`;
    wrap.appendChild(balance);

    const grid = document.createElement('div');
    grid.className = 'drawer-grid';
    const cantAfford = state.gold < EGG_PRICE;

    SPECIES.forEach((sp, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'drawer-item shop-item';
        if (cantAfford) btn.classList.add('is-disabled');
        btn.setAttribute('aria-disabled', String(cantAfford));

        const icon = document.createElement('span');
        icon.className = 'drawer-item-icon';
        icon.textContent = sp.egg;

        const name = document.createElement('span');
        name.className = 'drawer-item-name';
        name.textContent = `${sp.name} Egg`;

        const price = document.createElement('span');
        price.className = 'drawer-item-meta';
        price.textContent = `🪙 ${EGG_PRICE}`;

        btn.append(icon, name, price);
        btn.addEventListener('click', () => {
            if (state.gold < EGG_PRICE) {
                playSad();
                showToast(`Need ${EGG_PRICE}g to buy a ${sp.name} egg!`);
                return;
            }
            const res = state.buyEgg(idx);
            showToast(res.msg);
            if (res.ok) {
                playEggGet();
                _els.drawerBody.innerHTML = '';
                _renderShopDrawer();
            } else {
                playSad();
            }
        });
        grid.appendChild(btn);
    });

    wrap.appendChild(grid);
    _els.drawerBody.appendChild(wrap);
}

function _renderConfigDrawer() {
    const list = document.createElement('div');
    list.className = 'config-list';

    const muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.className = 'drawer-item config-btn';
    const updateMuteLabel = () => {
        const on = isSoundEnabled();
        muteBtn.textContent = on ? '🔊 Sound: On (Mute)' : '🔇 Sound: Off (Unmute)';
        muteBtn.setAttribute('aria-pressed', String(!on));
    };
    updateMuteLabel();
    muteBtn.addEventListener('click', () => {
        toggleSound();
        syncMuteButton();
        updateMuteLabel();
        showToast(isSoundEnabled() ? 'Sound enabled' : 'Sound muted');
    });

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'drawer-item config-btn btn-danger';
    resetBtn.textContent = '🗑️ Reset Save';
    resetBtn.addEventListener('click', () => {
        state.clearSave();
        state.reset();
        closeDrawer();
        showSplash();
        showToast('Save reset.');
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'drawer-item config-btn';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', () => {
        playUiClick();
        closeDrawer();
    });

    list.append(muteBtn, resetBtn, closeBtn);
    _els.drawerBody.appendChild(list);
}

// ---- Events ----

function _bindStateEvents() {
    events.on('petChanged', (snap) => {
        renderPet(snap);
    });

    events.on('petHatched', (species) => {
        playHatch();
        showToast(`${species.name} hatched!`);
    });

    events.on('petStageChanged', (stage) => {
        if (stage !== 'egg' && stage !== 'baby') {
            playStageUp();
            showToast(`Your pet grew into a ${STAGE_LABELS[stage] || stage}!`);
        }
    });

    events.on('petDied', (snap) => {
        playDeath();
        showGameOver(snap);
    });
}
