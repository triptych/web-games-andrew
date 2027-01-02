/**
 * ui.js — HUD rendering.
 *
 * Layout: The 960×720 grid sits centered in 1280×720, leaving 160px side margins.
 * v2.0.0: Logical HUD fonts raised to >=12–14px; #btn-mute wired to toggleSound/isSoundEnabled.
 */

import {
    GAME_WIDTH, GAME_HEIGHT,
    GRID_OFFSET_X,
    COLORS,
    WAVE_DEFS,
} from './config.js';
import { state } from './state.js';
import { events } from './events.js';
import { toggleSound, isSoundEnabled } from './sounds.js';

const HUD_TAG = 'hud';

const LEFT_CX  = GRID_OFFSET_X / 2;
const RIGHT_CX = GAME_WIDTH - GRID_OFFSET_X / 2;

let _k;
let _livesText, _waveText, _waveTitle, _scoreText, _goldText, _bombText;
let _lastLives = -1, _lastScore = -1, _lastGold = -1, _lastWave = -1, _lastBombs = -1;

// ============================================================
// Public init
// ============================================================

export function initUI(k) {
    _k = k;
    _wireMuteButton();
    if (k.add) {
        _createHUD(k);
        _startUpdateLoop(k);
    }
    _listenEvents();
}

function _wireMuteButton() {
    const muteBtn = document.getElementById('btn-mute');
    if (!muteBtn) return;

    function syncMuteUI() {
        const enabled = isSoundEnabled();
        muteBtn.setAttribute('aria-pressed', String(!enabled));
        muteBtn.setAttribute('aria-label', enabled ? 'Mute sound' : 'Unmute sound');
        muteBtn.textContent = enabled ? '🔊' : '🔇';
    }

    syncMuteUI();
    muteBtn.onclick = () => {
        toggleSound();
        syncMuteUI();
    };
}

// ============================================================
// HUD creation
// ============================================================

function _createHUD(k) {
    k.add([k.pos(0, 0), k.rect(GRID_OFFSET_X, GAME_HEIGHT), k.color(...COLORS.hudBg), k.z(50), HUD_TAG]);
    k.add([k.pos(GAME_WIDTH - GRID_OFFSET_X, 0), k.rect(GRID_OFFSET_X, GAME_HEIGHT), k.color(...COLORS.hudBg), k.z(50), HUD_TAG]);
    k.add([k.pos(GRID_OFFSET_X - 1, 0), k.rect(1, GAME_HEIGHT), k.color(40, 40, 70), k.z(51), HUD_TAG]);
    k.add([k.pos(GAME_WIDTH - GRID_OFFSET_X, 0), k.rect(1, GAME_HEIGHT), k.color(40, 40, 70), k.z(51), HUD_TAG]);

    // ---- LEFT: LIVES ----
    k.add([k.pos(LEFT_CX, 30), k.text('LIVES', { size: 13 }), k.color(...COLORS.hudText), k.anchor('center'), k.z(52), HUD_TAG]);
    _livesText = k.add([k.pos(LEFT_CX, 54), k.text(_livesString(state.lives), { size: 15 }), k.color(...COLORS.livesColor), k.anchor('center'), k.z(52), HUD_TAG]);
    _lastLives = state.lives;

    // ---- LEFT: WAVE ----
    k.add([k.pos(LEFT_CX, 105), k.text('WAVE', { size: 13 }), k.color(...COLORS.hudText), k.anchor('center'), k.z(52), HUD_TAG]);
    _waveText = k.add([k.pos(LEFT_CX, 129), k.text(_waveString(state.wave), { size: 22 }), k.color(...COLORS.waveColor), k.anchor('center'), k.z(52), HUD_TAG]);
    _waveTitle = k.add([k.pos(LEFT_CX, 154), k.text('', { size: 12 }), k.color(170, 170, 210), k.anchor('center'), k.z(52), HUD_TAG]);
    _lastWave = state.wave;

    // ---- LEFT: SMART BOMBS ----
    k.add([k.pos(LEFT_CX, 210), k.text('BOMBS', { size: 13 }), k.color(...COLORS.hudText), k.anchor('center'), k.z(52), HUD_TAG]);
    _bombText = k.add([k.pos(LEFT_CX, 234), k.text(_bombString(state.smartBombs), { size: 15 }), k.color(100, 200, 255), k.anchor('center'), k.z(52), HUD_TAG]);
    _lastBombs = state.smartBombs;

    // ---- LEFT: Controls hint ----
    _addLeftHint(k, 'WASD/Arrows', 'Move', 575);
    _addLeftHint(k, 'Auto-fire', 'Shoot', 602);
    _addLeftHint(k, '(Space)', 'Bomb', 629);
    _addLeftHint(k, '(R) x2', 'Restart', 656);
    _addLeftHint(k, '(P)/(Esc)', 'Pause', 683);

    // ---- RIGHT: SCORE ----
    k.add([k.pos(RIGHT_CX, 30), k.text('SCORE', { size: 13 }), k.color(...COLORS.hudText), k.anchor('center'), k.z(52), HUD_TAG]);
    _scoreText = k.add([k.pos(RIGHT_CX, 56), k.text(String(state.score), { size: 18 }), k.color(...COLORS.scoreColor), k.anchor('center'), k.z(52), HUD_TAG]);
    _lastScore = state.score;

    // ---- RIGHT: GOLD ----
    k.add([k.pos(RIGHT_CX, 105), k.text('GOLD', { size: 13 }), k.color(...COLORS.hudText), k.anchor('center'), k.z(52), HUD_TAG]);
    _goldText = k.add([k.pos(RIGHT_CX, 131), k.text(_goldString(state.gold), { size: 16 }), k.color(...COLORS.goldColor), k.anchor('center'), k.z(52), HUD_TAG]);
    _lastGold = state.gold;

    // ---- RIGHT: Tower shop hint ----
    k.add([k.pos(RIGHT_CX, 198), k.text('TOWERS', { size: 13 }), k.color(...COLORS.hudText), k.anchor('center'), k.z(52), HUD_TAG]);
    k.add([k.pos(RIGHT_CX, 218), k.text('Click to buy', { size: 12 }), k.color(130, 130, 175), k.anchor('center'), k.z(52), HUD_TAG]);
}

function _addLeftHint(k, key, label, y) {
    k.add([k.pos(6, y), k.text(key, { size: 12 }), k.color(140, 140, 190), k.anchor('left'), k.z(52), HUD_TAG]);
    k.add([k.pos(GRID_OFFSET_X - 6, y), k.text(label, { size: 12 }), k.color(115, 115, 160), k.anchor('right'), k.z(52), HUD_TAG]);
}

// ============================================================
// Update loop
// ============================================================

function _startUpdateLoop(k) {
    k.onUpdate(() => {
        if (state.lives !== _lastLives) {
            _lastLives = state.lives;
            if (_livesText && _livesText.exists()) _livesText.text = _livesString(state.lives);
        }
        if (state.wave !== _lastWave) {
            _lastWave = state.wave;
            if (_waveText  && _waveText.exists())  _waveText.text  = _waveString(state.wave);
            if (_waveTitle && _waveTitle.exists()) _waveTitle.text = _waveTitleString(state.wave);
        }
        if (state.score !== _lastScore) {
            _lastScore = state.score;
            if (_scoreText && _scoreText.exists()) _scoreText.text = String(state.score);
        }
        if (state.gold !== _lastGold) {
            _lastGold = state.gold;
            if (_goldText && _goldText.exists()) _goldText.text = _goldString(state.gold);
        }
        if (state.smartBombs !== _lastBombs) {
            _lastBombs = state.smartBombs;
            if (_bombText && _bombText.exists()) _bombText.text = _bombString(state.smartBombs);
        }
    });
}

// ============================================================
// Event listeners
// ============================================================

function _listenEvents() {
    events.on('gameOver', () => _showEndOverlay(false));
    events.on('gameWon',  () => _showEndOverlay(true));
    events.on('waveStarted', (waveNum) => _showWaveBanner(waveNum));
    events.on('waveComplete', (waveNum, goldEarned) => _showGoldPopup(goldEarned));
}

// ============================================================
// Overlays & banners
// ============================================================

function _showEndOverlay(won) {
    const k = _k;
    if (!k || !k.add) return;
    const CX = GAME_WIDTH / 2;
    const CY = GAME_HEIGHT / 2;

    const titleText  = won ? 'YOU WIN!' : 'GAME OVER';
    const titleColor = won ? [60, 255, 120] : [255, 60, 60];
    const panelColor = won ? [10, 40, 20] : [30, 10, 10];
    const borderRgb  = won ? k.rgb(40, 160, 80) : k.rgb(160, 40, 40);

    k.add([k.pos(0, 0), k.rect(GAME_WIDTH, GAME_HEIGHT), k.color(0, 0, 0), k.opacity(0.72), k.z(100), 'overlay']);
    k.add([k.pos(CX, CY), k.rect(520, 300, { radius: 12 }), k.color(...panelColor), k.outline(2, borderRgb), k.anchor('center'), k.opacity(0.95), k.z(101), 'overlay']);
    k.add([k.pos(CX, CY - 110), k.text(titleText, { size: 68 }), k.color(...titleColor), k.anchor('center'), k.z(102), 'overlay']);
    k.add([k.pos(CX, CY - 30), k.text(`SCORE  ${state.score}`, { size: 26 }), k.color(220, 220, 255), k.anchor('center'), k.z(102), 'overlay']);

    const wavesTotal = WAVE_DEFS.length;
    const waveLabel = won ? `All ${wavesTotal} waves cleared!` : `Reached wave ${state.wave} of ${wavesTotal}`;
    k.add([k.pos(CX, CY + 10), k.text(waveLabel, { size: 17 }), k.color(170, 170, 210), k.anchor('center'), k.z(102), 'overlay']);
    k.add([k.pos(CX, CY + 42), k.text(`Gold remaining  ${state.gold}`, { size: 15 }), k.color(...COLORS.goldColor), k.anchor('center'), k.z(102), 'overlay']);
    k.add([k.pos(CX, CY + 90), k.text('Press (R) twice to play again', { size: 15 }), k.color(150, 150, 190), k.anchor('center'), k.z(102), 'overlay']);
}

export function showWaveBanner(waveNum) {
    _showWaveBanner(waveNum);
}

export function showCountdown(k, onTick, onDone) {
    if (!k.add) { onDone(); return; }
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const STEPS = [3, 2, 1, 0];
    let stepIdx = 0;

    function showStep() {
        if (stepIdx >= STEPS.length) { onDone(); return; }
        const n = STEPS[stepIdx++];
        const label = n > 0 ? String(n) : 'GO';
        const color = n > 0 ? [255, 220, 60] : [60, 255, 120];
        onTick(n);
        const ent = k.add([k.pos(cx, cy), k.text(label, { size: 96 }), k.color(...color), k.anchor('center'), k.opacity(1), k.z(95), 'countdown']);
        const HOLD = n > 0 ? 0.55 : 0.45;
        const FADE_OUT = 0.3;
        let timer = 0;
        ent.onUpdate(() => {
            if (!ent.exists()) return;
            timer += k.dt();
            if (timer < HOLD) {
                const scale = 1 + Math.max(0, 0.25 - timer * 0.6);
                ent.pos = k.vec2(cx, cy - scale * 20 + 20);
                ent.opacity = 1;
            } else if (timer < HOLD + FADE_OUT) {
                ent.opacity = 1 - (timer - HOLD) / FADE_OUT;
            } else {
                ent.destroy();
                showStep();
            }
        });
    }
    showStep();
}

function _showWaveBanner(waveNum) {
    const k = _k;
    if (!k || !k.add) return;
    const def = WAVE_DEFS[waveNum - 1];
    if (!def) return;
    const title = def.title || `Wave ${waveNum}`;
    const isBoss = def.isBoss;
    const bgColor = isBoss ? [100, 20, 120] : [20, 40, 80];
    const txtColor = isBoss ? [255, 180, 0] : [180, 220, 255];

    const banner = k.add([k.pos(GAME_WIDTH / 2, GAME_HEIGHT / 2), k.rect(500, 64, { radius: 8 }), k.color(...bgColor), k.outline(2, k.rgb(isBoss ? 200 : 60, isBoss ? 60 : 100, isBoss ? 220 : 180)), k.anchor('center'), k.opacity(0), k.z(90), 'waveBanner']);
    const label = k.add([k.pos(GAME_WIDTH / 2, GAME_HEIGHT / 2), k.text(title, { size: isBoss ? 28 : 24 }), k.color(...txtColor), k.anchor('center'), k.opacity(0), k.z(91), 'waveBanner']);
    const FADE_IN = 0.3, HOLD = 2.0, FADE_OUT = 0.4, TOTAL = FADE_IN + HOLD + FADE_OUT;
    let timer = 0;
    banner.onUpdate(() => {
        timer += k.dt();
        let opacity;
        if (timer < FADE_IN) opacity = timer / FADE_IN;
        else if (timer < FADE_IN + HOLD) opacity = 1;
        else if (timer < TOTAL) opacity = 1 - (timer - FADE_IN - HOLD) / FADE_OUT;
        else { k.destroyAll('waveBanner'); return; }
        if (banner.exists()) banner.opacity = opacity;
        if (label.exists()) label.opacity = opacity;
    });
}

function _showGoldPopup(goldEarned) {
    if (!_k || !_k.add) return;
    const k = _k;
    const popup = k.add([k.pos(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 50), k.text(`+${goldEarned}g`, { size: 22 }), k.color(...COLORS.goldColor), k.anchor('center'), k.opacity(0), k.z(92), 'goldPopup']);
    const FADE_IN = 0.2, HOLD = 1.2, FADE_OUT = 0.5, TOTAL = FADE_IN + HOLD + FADE_OUT;
    let timer = 0;
    popup.onUpdate(() => {
        timer += k.dt();
        if (popup.exists()) popup.pos = k.vec2(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 50 - timer * 40);
        let opacity;
        if (timer < FADE_IN) opacity = timer / FADE_IN;
        else if (timer < FADE_IN + HOLD) opacity = 1;
        else if (timer < TOTAL) opacity = 1 - (timer - FADE_IN - HOLD) / FADE_OUT;
        else { if (popup.exists()) popup.destroy(); return; }
        if (popup.exists()) popup.opacity = opacity;
    });
}

function _livesString(lives) {
    return '\u2665 '.repeat(Math.max(0, lives)).trim() || '---';
}
function _waveString(wave) {
    return `${wave} / ${WAVE_DEFS.length}`;
}
function _waveTitleString(wave) {
    const def = WAVE_DEFS[wave - 1];
    return def ? def.title : '';
}
function _goldString(gold) {
    return `$ ${gold}`;
}
function _bombString(bombs) {
    return '\u25CF '.repeat(Math.max(0, bombs)).trim() || '---';
}
