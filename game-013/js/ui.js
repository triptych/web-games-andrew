/**
 * ui.js — Kaplay-free DOM renderer and accessible modals for Petal & Purse v2.0.0.
 */
import { state } from './state.js';
import {
    GAME_VERSION,
    SEEDS,
    POTS,
    SOILS,
    POT_ORDER,
    SOIL_ORDER,
    DECORATIONS,
    GROW_STAGES,
} from './config.js';

let _lastFocusEl = null;
let _cleanupTrap = null;

function _el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
}

function _bagTotal() {
    return Object.values(state.seedBag).reduce((sum, n) => sum + (n || 0), 0);
}

function _stageInfo(slot) {
    if (!slot.seedKey) return { emoji: '🪴', label: 'Empty Pot', sub: 'Click to plant' };
    const seed = SEEDS[slot.seedKey];
    if (slot.growProgress >= GROW_STAGES[4]) {
        return { emoji: seed.emoji, label: `${seed.name} — Ready!`, sub: 'Click to harvest' };
    }
    if (slot.growProgress >= GROW_STAGES[3]) return { emoji: '🌷', label: `${seed.name} (Bud)`, sub: `${Math.round(slot.growProgress * 100)}% grown` };
    if (slot.growProgress >= GROW_STAGES[2]) return { emoji: '🌿', label: `${seed.name} (Sprout)`, sub: `${Math.round(slot.growProgress * 100)}% grown` };
    return { emoji: '🌱', label: `${seed.name} (Seedling)`, sub: `${Math.round(slot.growProgress * 100)}% grown` };
}

export function announce(msg) {
    const region = document.getElementById('sr-status');
    if (!region) return;
    region.textContent = '';
    requestAnimationFrame(() => { region.textContent = msg; });
}

export function showGoldPopup(text) {
    const layer = document.getElementById('popup-layer');
    if (!layer) return;
    const badge = _el('div', 'gold-popup', text);
    badge.setAttribute('aria-hidden', 'true');
    layer.appendChild(badge);
    badge.addEventListener('animationend', () => badge.remove());
    setTimeout(() => badge.remove(), 1200);
}

export function updateHUD(muted, paused) {
    const goldEl = document.getElementById('hud-gold');
    const dayEl = document.getElementById('hud-day');
    const seasonEl = document.getElementById('hud-season');
    const bagEl = document.getElementById('hud-bag');
    const versionEl = document.getElementById('hud-version');
    const muteBtn = document.getElementById('btn-mute');
    const pauseBtn = document.getElementById('btn-pause');

    if (goldEl) goldEl.textContent = `💰 ${state.gold}g`;
    if (dayEl) dayEl.textContent = `Day ${state.day}`;
    if (seasonEl) seasonEl.textContent = `${state.season.emoji} ${state.season.name}`;
    if (bagEl) bagEl.textContent = `🎒 ${_bagTotal()}`;
    if (versionEl) versionEl.textContent = GAME_VERSION;
    if (muteBtn) {
        muteBtn.setAttribute('aria-pressed', String(Boolean(muted)));
        muteBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
    }
    if (pauseBtn) {
        pauseBtn.setAttribute('aria-pressed', String(Boolean(paused)));
        pauseBtn.textContent = paused ? '▶ Resume' : '⏸ Pause';
    }
}

export function renderPotShelf({ onPotClick, onUpgradeClick }) {
    const shelf = document.getElementById('pot-shelf');
    if (!shelf) return;
    shelf.textContent = '';

    state.slots.forEach((slot, index) => {
        const potDef = POTS[slot.potKey];
        const soilDef = SOILS[slot.soilKey];
        const info = _stageInfo(slot);
        const isReady = Boolean(slot.seedKey) && slot.growProgress >= 1;

        const card = _el('article', `pot-card${isReady ? ' is-ready' : ''}`);
        card.dataset.slotIndex = String(index);

        const actionBtn = _el('button', 'pot-action-area');
        actionBtn.type = 'button';
        actionBtn.setAttribute('aria-label', `Pot ${index + 1}: ${info.label}. ${info.sub}`);
        actionBtn.appendChild(_el('span', 'pot-emoji', info.emoji));
        actionBtn.appendChild(_el('span', 'pot-label', info.label));
        actionBtn.appendChild(_el('span', 'pot-sub', info.sub));

        const track = _el('div', 'progress-track');
        track.setAttribute('role', 'progressbar');
        track.setAttribute('aria-valuemin', '0');
        track.setAttribute('aria-valuemax', '100');
        const pct = Math.round((slot.growProgress || 0) * 100);
        track.setAttribute('aria-valuenow', String(pct));
        const fill = _el('div', 'progress-fill');
        fill.style.width = `${slot.seedKey ? pct : 0}%`;
        track.appendChild(fill);
        actionBtn.appendChild(track);
        actionBtn.addEventListener('click', () => onPotClick(index));

        const meta = _el('div', 'pot-meta');
        meta.appendChild(_el('span', '', `Pot ${index + 1}: ${potDef.name}`));
        meta.appendChild(_el('span', '', `Soil: ${soilDef.name}`));

        const upgradeBtn = _el('button', 'pot-upgrade-btn', '⬆ Upgrade');
        upgradeBtn.type = 'button';
        upgradeBtn.setAttribute('aria-label', `Upgrade pot ${index + 1}`);
        upgradeBtn.addEventListener('click', () => onUpgradeClick(index));

        card.appendChild(actionBtn);
        card.appendChild(meta);
        card.appendChild(upgradeBtn);
        shelf.appendChild(card);
    });
}

export function trapModalFocus(modalEl) {
    if (_cleanupTrap) _cleanupTrap();
    const getFocusable = () =>
        [...modalEl.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')];

    const onKeyDown = (e) => {
        if (e.key !== 'Tab') return;
        const focusable = getFocusable();
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    };

    modalEl.addEventListener('keydown', onKeyDown);
    const focusable = getFocusable();
    if (focusable.length) focusable[0].focus();

    _cleanupTrap = () => {
        modalEl.removeEventListener('keydown', onKeyDown);
        if (_lastFocusEl && typeof _lastFocusEl.focus === 'function') {
            _lastFocusEl.focus();
        }
        _lastFocusEl = null;
        _cleanupTrap = null;
    };
}

export function closeModal() {
    const root = document.getElementById('modal-root');
    if (root) root.textContent = '';
    if (_cleanupTrap) _cleanupTrap();
}

function _openModal(title, onClose) {
    const root = document.getElementById('modal-root');
    if (!root) return null;
    if (!_cleanupTrap) _lastFocusEl = document.activeElement;
    root.textContent = '';

    const backdrop = _el('div', 'modal-backdrop');
    backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) onClose();
    });

    const dialog = _el('div', 'modal-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'modal-title');

    const header = _el('div', 'modal-header');
    const h2 = _el('h2', '', title);
    h2.id = 'modal-title';
    const closeBtn = _el('button', 'modal-close-btn', '✕ Close');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', onClose);
    header.appendChild(h2);
    header.appendChild(closeBtn);
    dialog.appendChild(header);

    backdrop.appendChild(dialog);
    root.appendChild(backdrop);
    return dialog;
}

export function renderSeedShopModal({ slotTarget, onBuySeed, onPlantFromBag, onClose }) {
    const isBagOnly = slotTarget === 'bag';
    const title = isBagOnly ? 'Seed Shop (All Pots Full — Stockpile)' : `Seed Shop — Pot ${slotTarget + 1}`;
    const dialog = _openModal(title, onClose);
    if (!dialog) return;

    dialog.appendChild(_el('h3', 'modal-section-title', 'Seeds (6)'));
    const seedList = _el('div', 'modal-list');
    Object.entries(SEEDS).forEach(([key, seed]) => {
        const row = _el('div', 'modal-row');
        const info = _el('div', 'modal-row-info');
        info.appendChild(_el('span', 'modal-row-title', `${seed.emoji} ${seed.name} — ${seed.cost}g`));
        info.appendChild(_el('span', 'modal-row-desc', `Sells for ~${Math.round(seed.sellValue * state.season.priceMod)}g · ${seed.growTime}s base`));
        const btn = _el('button', 'modal-btn modal-btn-primary', isBagOnly ? `Buy (${seed.cost}g)` : `Buy & Plant (${seed.cost}g)`);
        btn.type = 'button';
        btn.disabled = state.gold < seed.cost;
        btn.addEventListener('click', () => onBuySeed(key, slotTarget));
        row.appendChild(info);
        row.appendChild(btn);
        seedList.appendChild(row);
    });
    dialog.appendChild(seedList);

    dialog.appendChild(_el('h3', 'modal-section-title', 'Your Seed Bag'));
    const bagList = _el('div', 'modal-list');
    const owned = Object.entries(state.seedBag).filter(([, qty]) => qty > 0);
    if (!owned.length) {
        bagList.appendChild(_el('p', 'modal-row-desc', 'Your bag is empty.'));
    } else {
        owned.forEach(([key, qty]) => {
            const seed = SEEDS[key];
            const row = _el('div', 'modal-row');
            const info = _el('div', 'modal-row-info');
            info.appendChild(_el('span', 'modal-row-title', `${seed.emoji} ${seed.name} ×${qty}`));
            row.appendChild(info);
            if (!isBagOnly) {
                const plantBtn = _el('button', 'modal-btn', `Plant in Pot ${slotTarget + 1}`);
                plantBtn.type = 'button';
                plantBtn.addEventListener('click', () => onPlantFromBag(key, slotTarget));
                row.appendChild(plantBtn);
            }
            bagList.appendChild(row);
        });
    }
    dialog.appendChild(bagList);
    trapModalFocus(dialog);
}

export function renderUpgradeShopModal({ slotIndex, onBuyPot, onBuySoil, onClose }) {
    const slot = state.getSlot(slotIndex);
    const dialog = _openModal(`Upgrades — Pot ${slotIndex + 1}`, onClose);
    if (!dialog) return;

    const currentPotIdx = POT_ORDER.indexOf(slot.potKey);
    dialog.appendChild(_el('h3', 'modal-section-title', `Pots (${POT_ORDER.length} tiers)`));
    const potList = _el('div', 'modal-list');
    POT_ORDER.forEach((key, idx) => {
        const pot = POTS[key];
        const row = _el('div', 'modal-row');
        const info = _el('div', 'modal-row-info');
        info.appendChild(_el('span', 'modal-row-title', `${pot.name}${idx === currentPotIdx ? ' (Equipped)' : ''}`));
        info.appendChild(_el('span', 'modal-row-desc', pot.description));
        const btn = _el('button', 'modal-btn', idx <= currentPotIdx ? 'Owned' : `Upgrade (${pot.cost}g)`);
        btn.type = 'button';
        btn.disabled = idx <= currentPotIdx || state.gold < pot.cost;
        btn.addEventListener('click', () => onBuyPot(slotIndex, key));
        row.appendChild(info);
        row.appendChild(btn);
        potList.appendChild(row);
    });
    dialog.appendChild(potList);

    const currentSoilIdx = SOIL_ORDER.indexOf(slot.soilKey);
    dialog.appendChild(_el('h3', 'modal-section-title', `Soils (${SOIL_ORDER.length} tiers)`));
    const soilList = _el('div', 'modal-list');
    SOIL_ORDER.forEach((key, idx) => {
        const soil = SOILS[key];
        const row = _el('div', 'modal-row');
        const info = _el('div', 'modal-row-info');
        info.appendChild(_el('span', 'modal-row-title', `${soil.name}${idx === currentSoilIdx ? ' (Equipped)' : ''}`));
        info.appendChild(_el('span', 'modal-row-desc', soil.description));
        const btn = _el('button', 'modal-btn', idx <= currentSoilIdx ? 'Owned' : `Upgrade (${soil.cost}g)`);
        btn.type = 'button';
        btn.disabled = idx <= currentSoilIdx || state.gold < soil.cost;
        btn.addEventListener('click', () => onBuySoil(slotIndex, key));
        row.appendChild(info);
        row.appendChild(btn);
        soilList.appendChild(row);
    });
    dialog.appendChild(soilList);
    trapModalFocus(dialog);
}

export function renderDecorationsModal({ onBuyDecoration, onClose }) {
    const dialog = _openModal(`Garden Decorations (${Object.keys(DECORATIONS).length})`, onClose);
    if (!dialog) return;

    const list = _el('div', 'modal-list');
    Object.entries(DECORATIONS).forEach(([key, deco]) => {
        const owned = Boolean(state.decorations[key]);
        const row = _el('div', 'modal-row');
        const info = _el('div', 'modal-row-info');
        info.appendChild(_el('span', 'modal-row-title', `${deco.emoji} ${deco.name}`));
        info.appendChild(_el('span', 'modal-row-desc', deco.description));
        const btn = _el('button', 'modal-btn', owned ? 'Owned' : `Buy (${deco.cost}g)`);
        btn.type = 'button';
        btn.disabled = owned || state.gold < deco.cost;
        btn.addEventListener('click', () => onBuyDecoration(key));
        row.appendChild(info);
        row.appendChild(btn);
        list.appendChild(row);
    });
    dialog.appendChild(list);
    trapModalFocus(dialog);
}

export function renderAchievementsModal({ onClose }) {
    const defs = state.getAchievementDefs();
    const dialog = _openModal(`Achievements (${state.achievements.size}/${defs.length})`, onClose);
    if (!dialog) return;

    const list = _el('div', 'modal-list');
    defs.forEach((def) => {
        const unlocked = state.achievements.has(def.id);
        const row = _el('div', 'modal-row');
        const info = _el('div', 'modal-row-info');
        info.appendChild(_el('span', 'modal-row-title', `${unlocked ? '🏆' : '🔒'} ${def.name}`));
        info.appendChild(_el('span', 'modal-row-desc', def.desc));
        row.appendChild(info);
        list.appendChild(row);
    });
    dialog.appendChild(list);
    trapModalFocus(dialog);
}

export function renderPauseModal({ onResume, onClose }) {
    const dialog = _openModal('Game Paused', onClose);
    if (!dialog) return;
    dialog.appendChild(_el('p', 'modal-row-desc', 'Growth timers are paused. Press P or click Resume to continue.'));
    const actions = _el('div', 'modal-actions');
    const resumeBtn = _el('button', 'modal-btn modal-btn-primary', '▶ Resume');
    resumeBtn.type = 'button';
    resumeBtn.addEventListener('click', onResume);
    actions.appendChild(resumeBtn);
    dialog.appendChild(actions);
    trapModalFocus(dialog);
}

export function renderResetConfirmModal({ onCancel, onConfirm }) {
    const dialog = _openModal('Reset Save?', onCancel);
    if (!dialog) return;
    dialog.appendChild(_el('p', 'modal-row-desc', 'This will erase your local Petal & Purse save data and restart from Day 1 with 15g.'));
    const actions = _el('div', 'modal-actions');
    const cancelBtn = _el('button', 'modal-btn', 'Cancel');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', onCancel);
    const confirmBtn = _el('button', 'modal-btn modal-btn-danger', 'Reset Save');
    confirmBtn.type = 'button';
    confirmBtn.addEventListener('click', onConfirm);
    actions.appendChild(cancelBtn);
    actions.appendChild(confirmBtn);
    trapModalFocus(dialog);
}
