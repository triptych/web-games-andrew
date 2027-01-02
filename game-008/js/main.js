/**
 * main.js — Native Canvas 2D engine initialisation and scene definitions.
 *
 * Scenes:
 *   'splash'  — Title screen, waits for user input
 *   'game'    — Main gameplay loop
 */

import { createEngine } from './engine.js';
import { GAME_WIDTH, GAME_HEIGHT, GAME_VERSION } from './config.js';
import { state } from './state.js';
import { events } from './events.js';
import { initGrid } from './grid.js';
import { initUI } from './ui.js';
import { initAudio, playUiClick } from './sounds.js';
import { initCentipede } from './centipede.js';
import { initPlayer } from './player.js';
import { initTowers, isInPlacementMode as isPlacementMode, exitPlacementMode } from './towers.js';
import { initShop, isShopOpen, closeShop, destroyShopDOM } from './shop.js';
import { initWaves } from './waves.js';
import { initEnemies } from './enemies.js';

// ============================================================
// Screen reader live-region helper
// ============================================================

const BOSS_WAVES = new Set([5, 10, 15, 20]);

function announce(msg) {
    const el = document.getElementById('sr-status');
    if (el) el.textContent = msg;
}

// ============================================================
// Engine initialisation
// ============================================================

const k = createEngine(document.getElementById('game-canvas'));

// ============================================================
// SCENE: splash
// ============================================================

k.scene('splash', () => {
    const CX = GAME_WIDTH / 2;
    const CY = GAME_HEIGHT / 2;
    let blinkTimer = 0;
    let started = false;

    function goToGame() {
        if (started) return;
        started = true;
        initAudio();
        playUiClick();
        announce('Game started. Wave 1 incoming.');
        k.go('game');
    }

    // Ignore Tab, Escape, and modifier keys so keyboard navigation never launches accidentally
    k.onAnyKey((e) => {
        if (!e) return;
        if (['Tab', 'Escape', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
        goToGame();
    });

    k.onPointerDown(() => {
        goToGame();
    });

    k.onUpdate((dt) => {
        blinkTimer += dt;
    });

    k.onDraw((ctx) => {
        k.drawRect(0, 0, GAME_WIDTH, GAME_HEIGHT, '#06060e');

        // Subtle decorative grid lines
        for (let i = 0; i < 8; i++) {
            k.drawRect(0, i * (GAME_HEIGHT / 7), GAME_WIDTH, 1, '#141428');
        }

        // Title block
        k.drawText('CENTIPEDE', CX, CY - 130, {
            size: 80,
            weight: 800,
            color: '#ff4646',
            align: 'center',
            baseline: 'middle',
        });
        k.drawText('TOWER DEFENSE', CX, CY - 52, {
            size: 38,
            weight: 700,
            color: '#b4b4e6',
            align: 'center',
            baseline: 'middle',
        });

        // Thin separator line under title
        k.drawRect(CX - 240, CY - 18, 480, 1, '#3c3c64');

        // How-to-play card
        k.drawRect(CX - 320, CY - 40, 640, 120, '#0e0e1c', '#282850', 1);
        k.drawText(
            'Shoot centipede segments with your ship  •  Place towers on blue slots',
            CX, CY - 14,
            { size: 14, color: '#9a9ac8', align: 'center', baseline: 'middle' }
        );
        k.drawText(
            'Earn gold per kill  •  Upgrade towers between waves',
            CX, CY + 14,
            { size: 14, color: '#9a9ac8', align: 'center', baseline: 'middle' }
        );
        k.drawText(
            'Survive all 20 waves to win!',
            CX, CY + 42,
            { size: 14, color: '#b8b8e0', align: 'center', baseline: 'middle' }
        );

        // Controls row
        k.drawText(
            'WASD / Arrows / Drag: Move   Space: Smart Bomb   P/Esc: Pause   R×2: Restart',
            CX, CY + 102,
            { size: 13, color: '#6b6b9c', align: 'center', baseline: 'middle' }
        );

        // Animated start prompt
        const alpha = (Math.sin(blinkTimer * Math.PI * 1.6) + 1) / 2 * 0.7 + 0.3;
        ctx.save();
        ctx.globalAlpha = alpha;
        k.drawText('PRESS ANY KEY OR CLICK TO START', CX, CY + 148, {
            size: 18,
            weight: 700,
            color: '#8cc8ff',
            align: 'center',
            baseline: 'middle',
        });
        ctx.restore();

        // Version tag
        k.drawText(GAME_VERSION, GAME_WIDTH - 14, GAME_HEIGHT - 14, {
            size: 12,
            color: '#606090',
            align: 'right',
            baseline: 'bottom',
        });
    });
});

// ============================================================
// SCENE: game
// ============================================================

k.scene('game', () => {
    destroyShopDOM();
    events.clearAll();
    state.reset();
    k.setPaused(false);

    // Core subsystems
    initGrid(k);
    initUI(k);
    initCentipede(k);
    initPlayer(k);
    initTowers(k);
    initShop(k);
    initEnemies(k);
    initWaves(k);

    // Polite screen-reader announcements
    events.on('waveStarted', (waveNum) => {
        if (BOSS_WAVES.has(waveNum)) {
            announce(`Boss wave ${waveNum} started.`);
        } else {
            announce(`Wave ${waveNum} started.`);
        }
    });
    events.on('waveComplete', (waveNum, goldEarned) => {
        announce(`Wave ${waveNum} cleared. Earned ${goldEarned || 0} gold.`);
    });
    events.on('playerHit', () => {
        announce(`Life lost. ${Math.max(0, state.lives - 1)} lives remaining.`);
    });
    events.on('towerPlaced', (type) => {
        announce(`${type || 'Tower'} placed.`);
    });
    events.on('towerUpgraded', () => {
        announce('Tower upgraded.');
    });
    events.on('towerSold', () => {
        announce('Tower sold.');
    });
    events.on('gameOver', () => {
        announce(`Game over. Final score ${state.score}. Reached wave ${state.wave}.`);
    });
    events.on('gameWon', () => {
        announce(`Victory! All waves cleared. Final score ${state.score}.`);
    });

    // Double-press R within 3000ms to restart
    let lastRestartPress = 0;
    k.onKeyPress('r', () => {
        const now = Date.now();
        if (now - lastRestartPress <= 3000) {
            lastRestartPress = 0;
            events.clearAll();
            destroyShopDOM();
            announce('Game restarted.');
            k.go('game');
        } else {
            lastRestartPress = now;
            announce('Press R again within 3 seconds to restart.');
        }
    });

    // Pause toggle
    k.onKeyPress('p', () => {
        const nextPaused = !k.isPaused();
        k.setPaused(nextPaused);
        state.isPaused = nextPaused;
        announce(nextPaused ? 'Game paused.' : 'Game resumed.');
    });

    // Single Escape priority chain:
    // (1) exitPlacementMode() -> (2) closeShop() -> (3) toggle pause/resume.
    // Never wipe the run on Escape.
    k.onKeyPress('escape', () => {
        if (isPlacementMode()) {
            exitPlacementMode();
            announce('Placement mode cancelled.');
        } else if (isShopOpen()) {
            closeShop();
            announce('Shop closed.');
        } else {
            const nextPaused = !k.isPaused();
            k.setPaused(nextPaused);
            state.isPaused = nextPaused;
            announce(nextPaused ? 'Game paused.' : 'Game resumed.');
        }
    });
});

// ============================================================
// Start
// ============================================================

k.go('splash');
k.start();
