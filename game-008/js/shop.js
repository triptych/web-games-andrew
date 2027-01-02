/**
 * shop.js — Tower shop: in-game tower sidebar + between-wave overlay.
 *
 * Phase 4: Gold deduction, placement mode, upgrade/sell popup.
 * v2.0.0: Deduplicated config import, accessible dialog with focus trap,
 *         keyboard navigation, >=14px fonts (16px+ headers), >=44px targets.
 *
 * Public API:
 *   initShop(k)
 *   openShopOverlay()   — between waves
 *   closeShopOverlay()  / closeShop()
 *   isShopOpen()
 *   destroyShopDOM()
 */

import {
    GAME_WIDTH, GAME_HEIGHT,
    GRID_OFFSET_X,
    TOWER_DEFS,
    TOWER_REPAIR_COST,
    COLORS,
} from './config.js';
import { state }  from './state.js';
import { events } from './events.js';
import {
    enterPlacementMode, exitPlacementMode,
    sellTowerAt, upgradeTowerAt, repairTowerAt, showRangeFor, hideRange, getTowerAt,
} from './towers.js';

// ============================================================
// DOM elements (created once, reused)
// ============================================================

let _shopOverlay     = null;  // between-wave fullscreen DOM overlay
let _towerPopup      = null;  // upgrade/sell popup for a placed tower
let _activePopupKey  = null;
let _gameEnded       = false; // true after gameOver or gameWon
let _lastFocusEl     = null;  // restored when shop overlay closes

let _shopPanelEl     = null;
let _statusBarEl     = null;
let _placementLabelEl = null;

// ============================================================
// Public init
// ============================================================

export function initShop(k) {
    events.on('towerClicked', (col, row) => {
        _showTowerPopup(k, col, row);
    });

    events.on('placementModeChanged', (active, type) => {
        _updatePlacementIndicator(active, type);
    });

    events.on('invalidPlacement', () => {
        _flashStatusBar('Cannot place here!');
    });

    events.on('notEnoughGold', () => {
        _flashStatusBar('Not enough gold!');
    });

    if (k.onSceneLeave) {
        k.onSceneLeave(() => {
            _hideTowerPopup();
            closeShopOverlay();
        });
    }

    _buildTowerShopPanel(k);
}

// ============================================================
// Right-HUD tower shop panel (always visible, shows 6 towers)
// ============================================================

function _buildTowerShopPanel(k) {
    if (!document.getElementById('g008-styles')) {
        const style = document.createElement('style');
        style.id = 'g008-styles';
        style.textContent = `
            #g008-shop-panel {
                position: fixed;
                top: 0; right: 0;
                width: 0; height: 0;
                pointer-events: none;
                z-index: 200;
                font-family: 'Courier New', monospace;
            }
            #g008-tower-buttons {
                position: fixed;
                right: 0;
                top: 220px;
                width: 156px;
                display: flex;
                flex-direction: column;
                gap: 6px;
                padding: 8px 6px;
                pointer-events: all;
                z-index: 200;
            }
            .g008-tower-btn {
                background: #0d1a2e;
                border: 1px solid #1e4a7f;
                color: #ccdcef;
                padding: 8px 10px;
                min-width: 44px;
                min-height: 44px;
                cursor: pointer;
                border-radius: 4px;
                font-family: 'Courier New', monospace;
                font-size: 14px;
                text-align: left;
                transition: background 0.12s;
                user-select: none;
                display: flex;
                align-items: center;
                justify-content: space-between;
            }
            .g008-tower-btn:hover {
                background: #1a3050;
                border-color: #4080c0;
            }
            .g008-tower-btn:focus-visible,
            .g008-shop-card:focus-visible,
            #g008-shop-close:focus-visible,
            #g008-tower-popup button:focus-visible {
                outline: 3px solid #7fe8ff;
                outline-offset: 2px;
            }
            .g008-tower-btn.selected {
                background: #1e4a7f;
                border-color: #60aaff;
                color: #ffffff;
            }
            .g008-tower-btn .cost {
                color: #ffd700;
                font-size: 14px;
            }
            .g008-tower-btn.unaffordable {
                opacity: 0.45;
                cursor: default;
            }
            #g008-status-bar {
                position: fixed;
                bottom: 12px;
                left: 50%;
                transform: translateX(-50%);
                background: rgba(0,0,0,0.82);
                color: #ff6060;
                padding: 6px 16px;
                border-radius: 4px;
                font-family: 'Courier New', monospace;
                font-size: 14px;
                pointer-events: none;
                opacity: 0;
                transition: opacity 0.15s;
                z-index: 300;
            }
            #g008-placement-label {
                position: fixed;
                top: 8px;
                left: 50%;
                transform: translateX(-50%);
                background: rgba(20,40,80,0.92);
                color: #aaddff;
                padding: 6px 16px;
                border-radius: 4px;
                font-family: 'Courier New', monospace;
                font-size: 14px;
                pointer-events: none;
                display: none;
                z-index: 300;
            }
            #g008-tower-popup {
                position: fixed;
                background: #0a1020;
                border: 1px solid #2a5a9f;
                color: #ccdcef;
                padding: 12px 14px;
                border-radius: 6px;
                font-family: 'Courier New', monospace;
                font-size: 14px;
                z-index: 250;
                min-width: 220px;
            }
            #g008-tower-popup h3 {
                margin: 0 0 8px; color: #fff; font-size: 16px;
            }
            #g008-tower-popup .stat { color: #aabbcc; margin: 4px 0; font-size: 14px; }
            #g008-tower-popup .btn-row {
                display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px;
            }
            #g008-tower-popup button {
                flex: 1;
                min-width: 44px;
                min-height: 44px;
                background: #162840;
                border: 1px solid #2a5a9f;
                color: #ccdcef;
                padding: 6px 10px;
                cursor: pointer;
                border-radius: 4px;
                font-family: 'Courier New', monospace;
                font-size: 14px;
            }
            #g008-tower-popup button:hover { background: #1e3a5f; }
            #g008-tower-popup button.sell    { border-color: #8b3030; color: #ff8888; }
            #g008-tower-popup button.repair  { border-color: #306030; color: #88ff88; }
            #g008-tower-popup button:disabled {
                opacity: 0.4; cursor: default;
            }
            #g008-tower-popup .hp-bar {
                display: flex; gap: 3px; margin: 6px 0;
            }
            #g008-tower-popup .hp-pip {
                width: 10px; height: 8px; border-radius: 2px;
            }
            #g008-tower-popup .hp-pip.full  { background: #44cc44; }
            #g008-tower-popup .hp-pip.empty { background: #553333; }
            #g008-shop-overlay {
                display: none;
                position: fixed;
                top: 0; left: 0;
                width: 100%; height: 100%;
                background: rgba(0,0,0,0.82);
                z-index: 400;
                justify-content: center;
                align-items: center;
                padding: 16px;
            }
            #g008-shop-overlay.active { display: flex; }
            #g008-shop-inner {
                background: #080f1a;
                border: 2px solid #1e4a7f;
                border-radius: 8px;
                padding: 24px 28px;
                color: #ccdcef;
                font-family: 'Courier New', monospace;
                min-width: min(560px, 100%);
                max-width: 680px;
                max-height: 90dvh;
                overflow-y: auto;
            }
            #g008-shop-inner h2 {
                text-align: center; color: #60aaff; margin: 0 0 16px; font-size: 20px;
            }
            .g008-shop-grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 10px;
                margin-bottom: 16px;
            }
            .g008-shop-card {
                background: #0d1a2e;
                border: 1px solid #1e3a5f;
                border-radius: 4px;
                padding: 10px 12px;
                min-width: 44px;
                min-height: 44px;
                cursor: pointer;
                transition: border-color 0.1s, background 0.1s;
                text-align: left;
                color: #ccdcef;
                font-family: 'Courier New', monospace;
            }
            .g008-shop-card:hover { background: #14253c; border-color: #3a7abf; }
            .g008-shop-card h4 { margin: 0 0 4px; color: #fff; font-size: 16px; }
            .g008-shop-card .cost-line { color: #ffd700; font-size: 14px; }
            .g008-shop-card .stat { font-size: 14px; color: #aabbcc; }
            .g008-shop-card .desc { color: #99aabb; font-size: 14px; margin-top: 4px; }
            .g008-shop-card.unaffordable { opacity: 0.5; cursor: default; }
            #g008-shop-footer {
                display: flex; justify-content: space-between; align-items: center; gap: 12px;
                flex-wrap: wrap;
            }
            #g008-shop-footer .gold-display {
                color: #ffd700; font-size: 16px;
            }
            #g008-shop-close {
                background: #1e4a7f;
                border: 1px solid #60aaff;
                color: #fff;
                min-width: 44px;
                min-height: 44px;
                padding: 8px 18px;
                border-radius: 4px;
                cursor: pointer;
                font-family: 'Courier New', monospace;
                font-size: 14px;
            }
            #g008-shop-close:hover { background: #2a6abf; }
            #g008-shop-timer { color: #aabbcc; font-size: 14px; }
        `;
        document.head.appendChild(style);
    }

    const btns = document.createElement('div');
    btns.id = 'g008-tower-buttons';
    document.body.appendChild(btns);
    _renderTowerButtons(btns);

    events.on('goldChanged', () => _renderTowerButtons(btns));
    events.on('towerPlaced', () => _renderTowerButtons(btns));
    events.on('gameOver',    () => { _gameEnded = true; _hideTowerPopup(); _renderTowerButtons(btns); });
    events.on('gameWon',     () => { _gameEnded = true; _hideTowerPopup(); _renderTowerButtons(btns); });

    _statusBarEl = document.createElement('div');
    _statusBarEl.id = 'g008-status-bar';
    document.body.appendChild(_statusBarEl);

    _placementLabelEl = document.createElement('div');
    _placementLabelEl.id = 'g008-placement-label';
    _placementLabelEl.textContent = 'Click a tower slot to place — ESC to cancel';
    document.body.appendChild(_placementLabelEl);

    const overlay = document.createElement('div');
    overlay.id = 'g008-shop-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'shop-title');
    overlay.innerHTML = `
        <div id="g008-shop-inner">
            <h2 id="shop-title">TOWER SHOP</h2>
            <div class="g008-shop-grid" id="g008-shop-cards"></div>
            <div id="g008-shop-footer">
                <div class="gold-display" id="g008-shop-gold">Gold: ${state.gold}</div>
                <div id="g008-shop-timer"></div>
                <button id="g008-shop-close" type="button">Start Wave &gt;</button>
            </div>
        </div>
    `;
    overlay.addEventListener('keydown', _handleShopKeydown);
    document.body.appendChild(overlay);
    _shopOverlay = overlay;

    document.getElementById('g008-shop-close').addEventListener('click', closeShopOverlay);
}

function _getShopFocusable() {
    if (!_shopOverlay) return [];
    return Array.from(
        _shopOverlay.querySelectorAll('button:not(:disabled), [tabindex]:not([tabindex="-1"])')
    );
}

function _handleShopKeydown(e) {
    if (!isShopOpen()) return;
    if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeShopOverlay();
        return;
    }

    const focusables = _getShopFocusable();
    if (!focusables.length) return;
    const idx = focusables.indexOf(document.activeElement);

    if (e.key === 'Tab') {
        e.preventDefault();
        if (e.shiftKey) {
            const prev = idx <= 0 ? focusables.length - 1 : idx - 1;
            focusables[prev].focus();
        } else {
            const next = idx < 0 || idx >= focusables.length - 1 ? 0 : idx + 1;
            focusables[next].focus();
        }
        return;
    }

    if (['ArrowRight', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        const next = idx < 0 || idx >= focusables.length - 1 ? 0 : idx + 1;
        focusables[next].focus();
    } else if (['ArrowLeft', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        const prev = idx <= 0 ? focusables.length - 1 : idx - 1;
        focusables[prev].focus();
    } else if (e.key === 'Enter' || e.key === ' ') {
        if (document.activeElement && _shopOverlay.contains(document.activeElement)) {
            e.preventDefault();
            document.activeElement.click();
        }
    }
}

function _renderTowerButtons(container) {
    container.innerHTML = '';
    const disabled = state.isGameOver || _gameEnded;
    for (const [type, def] of Object.entries(TOWER_DEFS)) {
        const affordable = !disabled && state.gold >= def.cost;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'g008-tower-btn' + (affordable ? '' : ' unaffordable');
        btn.disabled = !affordable;
        btn.innerHTML = `<span>${def.name}</span> <span class="cost">${def.cost}g</span>`;
        btn.title = def.special;
        if (affordable) {
            btn.addEventListener('click', () => {
                container.querySelectorAll('.g008-tower-btn').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
                enterPlacementMode(type);
            });
        }
        container.appendChild(btn);
    }
}

function _updatePlacementIndicator(active, type) {
    if (!_placementLabelEl) return;
    if (active && type) {
        const def = TOWER_DEFS[type];
        _placementLabelEl.textContent = `Placing ${def.name} (${def.cost}g) — click slot — ESC to cancel`;
        _placementLabelEl.style.display = 'block';
    } else {
        _placementLabelEl.style.display = 'none';
        const btns = document.querySelectorAll('.g008-tower-btn');
        btns.forEach(b => b.classList.remove('selected'));
    }
}

// ============================================================
// Status bar flash
// ============================================================

let _statusFadeTimer = null;
function _flashStatusBar(msg) {
    if (!_statusBarEl) return;
    _statusBarEl.textContent = msg;
    _statusBarEl.style.opacity = '1';
    if (_statusFadeTimer) clearTimeout(_statusFadeTimer);
    _statusFadeTimer = setTimeout(() => {
        if (_statusBarEl) _statusBarEl.style.opacity = '0';
    }, 1500);
}

// ============================================================
// Tower upgrade/sell popup
// ============================================================

function _showTowerPopup(k, col, row) {
    _hideTowerPopup();
    const tower = getTowerAt(col, row);
    if (!tower) return;
    _activePopupKey = `${col},${row}`;
    state.isPaused = true;

    const def        = TOWER_DEFS[tower.type];
    const upg        = def.upgrades[tower.tier];
    const atMax      = tower.tier >= def.upgrades.length;
    const refund     = Math.floor(tower.totalSpent * 0.5);
    const isDamaged  = tower.hp < tower.maxHp;
    const missingHp  = tower.maxHp - tower.hp;
    const repairCost = missingHp * TOWER_REPAIR_COST;
    const canRepair  = isDamaged && state.gold >= repairCost;

    let hpPips = '<div class="hp-bar">';
    for (let i = 0; i < tower.maxHp; i++) {
        hpPips += `<div class="hp-pip ${i < tower.hp ? 'full' : 'empty'}"></div>`;
    }
    hpPips += '</div>';

    const popup = document.createElement('div');
    popup.id = 'g008-tower-popup';
    popup.setAttribute('role', 'dialog');
    popup.setAttribute('aria-label', `${def.name} actions`);
    popup.innerHTML = `
        <h3>${def.name} ${tower.tier > 0 ? 'T' + (tower.tier + 1) : ''}</h3>
        <div class="stat">DMG: ${tower.damage} | Rate: ${tower.fireRate.toFixed(2)}s</div>
        <div class="stat">Range: ${tower.range} tiles</div>
        <div class="stat">${def.special}</div>
        ${isDamaged ? hpPips : ''}
        <div class="btn-row">
            <button type="button" id="g008-upg-btn" ${(!upg || atMax) ? 'disabled' : ''}>
                ${atMax ? 'Max Tier' : (!upg ? 'Max' : `Upgrade (${upg.cost}g)`)}
            </button>
            ${isDamaged
                ? `<button type="button" class="repair" id="g008-repair-btn" ${canRepair ? '' : 'disabled'}>Repair (${repairCost}g)</button>`
                : ''}
            <button type="button" class="sell" id="g008-sell-btn">Sell (${refund}g)</button>
            <button type="button" id="g008-close-popup-btn">Close</button>
        </div>
    `;

    const tilePixelX = GRID_OFFSET_X + col * 40 + 40;
    const tilePixelY = row * 40;
    popup.style.left = Math.min(tilePixelX + 8, GAME_WIDTH - 240) + 'px';
    popup.style.top  = Math.max(tilePixelY, 8) + 'px';
    document.body.appendChild(popup);
    _towerPopup = popup;

    showRangeFor(k, col, row);

    popup.querySelector('#g008-upg-btn')?.addEventListener('click', () => {
        upgradeTowerAt(k, col, row);
        hideRange(k);
        _hideTowerPopup();
    });
    popup.querySelector('#g008-repair-btn')?.addEventListener('click', () => {
        repairTowerAt(k, col, row);
        hideRange(k);
        _hideTowerPopup();
    });
    popup.querySelector('#g008-sell-btn').addEventListener('click', () => {
        sellTowerAt(k, col, row);
        hideRange(k);
        _hideTowerPopup();
    });
    popup.querySelector('#g008-close-popup-btn').addEventListener('click', () => {
        hideRange(k);
        _hideTowerPopup();
    });
}

function _hideTowerPopup() {
    if (_towerPopup) {
        _towerPopup.remove();
        _towerPopup = null;
        state.isPaused = false;
    }
    _activePopupKey = null;
}

// ============================================================
// Between-wave shop overlay
// ============================================================

let _shopCountdown = 0;
let _shopTimer     = null;

export function isShopOpen() {
    return Boolean(_shopOverlay && _shopOverlay.classList.contains('active'));
}

export function openShopOverlay() {
    if (!_shopOverlay) return;
    _lastFocusEl = document.activeElement;
    _refreshShopCards();
    _shopOverlay.classList.add('active');
    state.isPaused = true;

    const focusables = _getShopFocusable();
    if (focusables.length) focusables[0].focus();

    _shopCountdown = 15;
    _updateShopTimer();
    _shopTimer = setInterval(() => {
        _shopCountdown--;
        _updateShopTimer();
        if (_shopCountdown <= 0) closeShopOverlay();
    }, 1000);
}

export function closeShopOverlay() {
    if (_shopTimer) { clearInterval(_shopTimer); _shopTimer = null; }
    if (_shopOverlay) _shopOverlay.classList.remove('active');
    state.isPaused = false;
    if (_lastFocusEl && typeof _lastFocusEl.focus === 'function') {
        _lastFocusEl.focus();
    }
    _lastFocusEl = null;
    events.emit('shopClosed');
}

export function closeShop() {
    closeShopOverlay();
}

function _updateShopTimer() {
    const el = document.getElementById('g008-shop-timer');
    if (el) el.textContent = `Auto-start in ${_shopCountdown}s`;
    const gold = document.getElementById('g008-shop-gold');
    if (gold) gold.textContent = `Gold: ${state.gold}`;
}

function _refreshShopCards() {
    const grid = document.getElementById('g008-shop-cards');
    if (!grid) return;
    grid.innerHTML = '';

    for (const [type, def] of Object.entries(TOWER_DEFS)) {
        const affordable = state.gold >= def.cost;
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'g008-shop-card' + (affordable ? '' : ' unaffordable');
        card.disabled = !affordable;
        card.innerHTML = `
            <h4>${def.name}</h4>
            <div class="cost-line">${def.cost}g</div>
            <div class="stat">DMG: ${def.damage} | Rate: ${def.fireRate}s | Range: ${def.range}</div>
            <div class="desc">${def.special}</div>
        `;
        if (affordable) {
            card.addEventListener('click', () => {
                closeShopOverlay();
                enterPlacementMode(type);
            });
        }
        grid.appendChild(card);
    }
    const gold = document.getElementById('g008-shop-gold');
    if (gold) gold.textContent = `Gold: ${state.gold}`;
}

// ============================================================
// Cleanup on page unload / scene restart
// ============================================================

export function destroyShopDOM() {
    if (_shopTimer) { clearInterval(_shopTimer); _shopTimer = null; }
    document.getElementById('g008-tower-buttons')?.remove();
    document.getElementById('g008-status-bar')?.remove();
    document.getElementById('g008-placement-label')?.remove();
    document.getElementById('g008-shop-overlay')?.remove();
    document.getElementById('g008-tower-popup')?.remove();
    document.getElementById('g008-styles')?.remove();
    _shopOverlay = null;
    _towerPopup  = null;
    _gameEnded   = false;
    _lastFocusEl = null;
}
