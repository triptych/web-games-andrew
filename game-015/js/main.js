// ============================================================
// Tamagoji v2.0.0 — Pure Vanilla ES Module Bootstrap (zero Kaplay)
// ============================================================

import { state } from './state.js';
import {
    initUI,
    showSplash,
    showGame,
    getSelectedSpeciesIdx,
    syncMuteButton,
} from './ui.js';
import { initAudio, toggleSound, playUiClick } from './sounds.js';

const AUTO_SAVE_INTERVAL_SEC = 10;
const MAX_DT_SEC = 0.1;

let _lastFrameTime = 0;
let _saveAccum = 0;
let _rafId = null;

function _bindGestureUnlock() {
    const unlock = () => initAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
}

function _startLoop() {
    if (_rafId !== null) return;
    _lastFrameTime = performance.now();

    const frame = (now) => {
        const rawDt = (now - _lastFrameTime) / 1000;
        _lastFrameTime = now;
        const dt = Math.min(MAX_DT_SEC, Math.max(0, rawDt));

        state.tick(dt);

        _saveAccum += dt;
        if (_saveAccum >= AUTO_SAVE_INTERVAL_SEC) {
            _saveAccum = 0;
            state.save();
        }

        _rafId = requestAnimationFrame(frame);
    };

    _rafId = requestAnimationFrame(frame);
}

function _wireControls() {
    const btnStart = document.getElementById('btn-start');
    if (btnStart) {
        btnStart.addEventListener('click', () => {
            initAudio();
            playUiClick();
            const speciesIdx = getSelectedSpeciesIdx();
            state.startNewEgg(speciesIdx);
            showGame();
            _saveAccum = 0;
            _startLoop();
        });
    }

    const btnRestart = document.getElementById('btn-restart');
    if (btnRestart) {
        btnRestart.addEventListener('click', () => {
            initAudio();
            playUiClick();
            state.clearSave();
            state.reset();
            showSplash();
        });
    }

    const btnMute = document.getElementById('btn-mute');
    if (btnMute) {
        btnMute.addEventListener('click', () => {
            initAudio();
            toggleSound();
            syncMuteButton();
        });
    }
}

function bootstrap() {
    initUI();
    _bindGestureUnlock();
    _wireControls();

    const hasSave = state.load();
    if (hasSave) {
        showGame();
        _startLoop();
    } else {
        showSplash();
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
    bootstrap();
}
