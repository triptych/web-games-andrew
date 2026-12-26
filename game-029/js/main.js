/**
 * main.js — Three.js entry point.
 *
 * Game states: 'splash' → 'playing' → 'gameover'
 *
 * Library: three.js r165 via import map (see index.html)
 */

import { initScene, renderer, scene, camera, clock } from './scene.js';
import { state }  from './state.js';
import { events } from './events.js';
import { initUI, showLootComparison, showShop, setModeUI, setCombatIndicator } from './ui.js';
import { initAudio, playUiClick } from './sounds.js';
import { ARENA_LOCK_RANGE, WALK_SPEED } from './config.js';
import { clearInput, initInput } from './input.js';

import { initPath, updatePath }         from './path.js';
import { initPlayer, updatePlayer, setCombatLock, clearCombatLock } from './player.js';
import { initMonsters, updateMonsters, trySpawnInChunk, findEncounterAhead, isEncounterClear } from './monsters.js';
import { updateParticles, updateShake } from './fx.js';

// ============================================================
// THREE.JS GOTCHAS (read before adding anything)
// ============================================================
//
// 1. RESIZE — camera.updateProjectionMatrix() is REQUIRED after changing
//    camera.aspect. The scaffold does this in scene.js — don't remove it.
//
// 2. CLOCK CAP — Math.min(clock.getDelta(), 0.05) is mandatory. A backgrounded
//    tab returns a huge delta on first frame after unhide; without the cap
//    physics will tunnel through walls.
//
// 3. COLOR — new THREE.Color(255, 0, 255) is WHITE, not magenta. Color takes
//    floats 0..1. Use 0xRRGGBB hex integers everywhere instead.
//
// 4. GPU MEMORY — the path is endless and monsters/loot spawn continuously,
//    so meshes WILL be created and destroyed constantly. Always call
//    mesh.geometry.dispose() and mesh.material.dispose() before removing
//    a mesh from the scene, or GPU memory leaks over a long run.
//
// ============================================================
// Init
// ============================================================

initScene();
initUI();

// ============================================================
// Game state machine
// ============================================================

let mode = 'splash';   // 'splash' | 'playing' | 'paused' | 'paused-for-loot' | 'town' | 'gameover'
let _lockedChunkIndex = null; // set while forward auto-walk is halted for a combat encounter

function setMode(nextMode) {
    clearInput();
    mode = nextMode;
    state.isPaused = mode === 'paused';
    setModeUI(mode);
}

function startGame() {
    if (mode !== 'splash') return;
    _lockedChunkIndex = null;
    state.reset();
    initAudio();
    initMonsters();
    initPath();
    initPlayer();
    playUiClick();
    setCombatIndicator(false);
    setMode('playing');
}

events.on('gameOver', () => setMode('gameover'));
events.on('chunkSpawned', (chunk) => trySpawnInChunk(chunk));

events.on('townEntered', async () => {
    if (mode !== 'playing') return;
    state.isInTown = true;
    setMode('town');
    await showShop();
    setMode('playing');
});
events.on('townExited', () => { state.isInTown = false; });

events.on('lootFound', async (item, saleValue) => {
    if (mode !== 'playing') return;
    setMode('paused-for-loot');
    const choice = await showLootComparison(item, saleValue);
    if (choice === 'equip') state.equip(item);
    else state.addCoins(saleValue);
    setMode('playing');
});

// ============================================================
// Input
// ============================================================

function togglePause() {
    if (mode === 'playing') setMode('paused');
    else if (mode === 'paused') setMode('playing');
}

function restart() {
    location.reload();
}

document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || ['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) return;
    const key = e.key.toLowerCase();
    if (mode === 'splash') {
        if (!e.target.closest('button, a')) startGame();
        return;
    }
    if (!e.repeat && key === 'r') restart();
    if (!e.repeat && key === 'p') togglePause();
});
document.addEventListener('click', (e) => { if (!e.target.closest('button, a')) startGame(); });
document.getElementById('start').onclick = startGame;
document.getElementById('pause').onclick = togglePause;
document.getElementById('message').addEventListener('click', ({ target }) => {
    if (target.id === 'resume') togglePause();
    if (target.id === 'restart') restart();
});
initInput(() => mode === 'playing');

// ============================================================
// Render loop
// ============================================================

function animate() {
    requestAnimationFrame(animate);

    // Cap dt — a hidden tab returns one giant delta on first frame.
    const dt = Math.min(clock.getDelta(), 0.05);

    if (mode === 'playing') {
        if (_lockedChunkIndex !== null && isEncounterClear(_lockedChunkIndex)) {
            _lockedChunkIndex = null;
            clearCombatLock();
            setCombatIndicator(false);
        }
        if (_lockedChunkIndex === null && !state.isInTown) {
            const encounterChunk = findEncounterAhead(state.distance, ARENA_LOCK_RANGE);
            if (encounterChunk !== null) {
                _lockedChunkIndex = encounterChunk;
                setCombatLock();
                setCombatIndicator(true);
            }
        }

        if (_lockedChunkIndex === null) {
            state.distance += WALK_SPEED * dt;
        }
        updatePath(state.distance);
        if (mode === 'playing') {
            updatePlayer(dt);
            updateMonsters(dt, _lockedChunkIndex);
        }
    }

    // Particles/shake keep animating through pause-for-loot/town so a kill's
    // burst doesn't freeze mid-flight when the comparison modal pops up.
    updateParticles(dt);
    updateShake(dt);

    renderer.render(scene, camera);
}
animate();
