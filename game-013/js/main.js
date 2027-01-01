/**
 * main.js — Petal & Purse v2.0.0 entry point (vanilla HTML/CSS/ES modules).
 *
 * No Kaplay dependency. Connects config, state, events, sounds, and accessible DOM UI.
 */

import {
    GAME_VERSION,
    POT_ORDER,
    SOIL_ORDER,
    SEEDS,
    POTS,
    SOILS,
    DECORATIONS,
    ACHIEVEMENTS,
} from './config.js';
import { state } from './state.js';
import { events } from './events.js';
import {
    initAudio,
    isSoundEnabled,
    toggleSound,
    playUiClick,
    playPlant,
    playBloom,
    playHarvest,
    playBuy,
    playNoGold,
    playDayEnd,
    startAmbientMusic,
    stopAmbientMusic,
} from './sounds.js';
import {
    announce,
    showGoldPopup,
    updateHUD,
    renderPotShelf,
    closeModal,
    renderSeedShopModal,
    renderUpgradeShopModal,
    renderDecorationsModal,
    renderAchievementsModal,
    renderPauseModal,
    renderResetConfirmModal,
} from './ui.js';

const SAVE_KEY = 'petalPurse_save';

let activeModal = null; // 'seed' | 'upgrade' | 'decos' | 'achievements' | 'pause' | 'reset' | null
let lastFrameTime = null;
let audioInitialized = false;

function ensureAudio() {
    if (!audioInitialized) {
        initAudio();
        audioInitialized = true;
    }
    if (isSoundEnabled() && !state.isPaused) {
        startAmbientMusic();
    }
}

function syncUI() {
    const muted = !isSoundEnabled();
    updateHUD(muted, state.isPaused);

    const muteBtn = document.getElementById('btn-mute');
    if (muteBtn) {
        muteBtn.setAttribute('aria-pressed', String(muted));
        muteBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
    }

    const pauseBtn = document.getElementById('btn-pause');
    if (pauseBtn) {
        pauseBtn.setAttribute('aria-pressed', String(state.isPaused));
        pauseBtn.textContent = state.isPaused ? '▶ Resume' : '⏸ Pause';
    }

    const versionEl = document.getElementById('hud-version');
    if (versionEl) {
        versionEl.textContent = `v${GAME_VERSION}`;
    }

    renderPotShelf({
        onPotClick: handlePotClick,
        onUpgradeClick: openUpgradeShop,
    });
}

function closeActiveModal({ resumeIfPaused = false } = {}) {
    if (activeModal === 'pause' && resumeIfPaused) {
        state.isPaused = false;
        if (isSoundEnabled()) startAmbientMusic();
    }
    activeModal = null;
    closeModal();
    syncUI();
}

function handlePotClick(slotIndex) {
    ensureAudio();
    if (state.isPaused) return;
    if (typeof slotIndex !== 'number' || slotIndex < 0 || slotIndex >= state.slots.length) return;

    const slot = state.getSlot(slotIndex);
    if (!slot) return;

    if (slot.stage === 'empty' || !slot.seedKey) {
        openSeedShop(slotIndex);
        return;
    }

    if (slot.stage === 'bloomed' || (slot.progress ?? 0) >= 1) {
        const earned = state.harvestSlot(slotIndex);
        if (earned > 0) {
            playHarvest();
            showGoldPopup(`+${earned}g`);
            announce(`Harvested for ${earned} gold!`);
            state.save();
            syncUI();
        }
        return;
    }

    playUiClick();
    const seed = SEEDS[slot.seedKey];
    const pct = Math.min(100, Math.floor((slot.progress ?? 0) * 100));
    announce(`${seed ? seed.name : 'Plant'} is growing (${pct}%).`);
}

function getFirstEmptySlotIndex() {
    const idx = state.slots.findIndex((s) => !s.seedKey || s.stage === 'empty');
    return idx >= 0 ? idx : null;
}

/**
 * Safe openSeedShop(slot = null).
 * Defaults null to the first empty pot slot, or 'bag' when all pots are occupied.
 * Never calls state.plantSeed(null, key).
 */
function openSeedShop(slot = null) {
    ensureAudio();
    if (activeModal === 'seed') {
        closeActiveModal();
        return;
    }
    if (activeModal) {
        closeActiveModal();
    }

    const resolvedSlot = typeof slot === 'number' ? slot : getFirstEmptySlotIndex();
    const slotTarget = resolvedSlot !== null ? resolvedSlot : 'bag';
    activeModal = 'seed';
    playUiClick();

    renderSeedShopModal({
        slotTarget,
        onBuySeed: (seedKey) => {
            const seed = SEEDS[seedKey];
            if (!seed) return;
            if (!state.spendGold(seed.cost)) {
                playNoGold();
                announce(`Not enough gold for ${seed.name}.`);
                return;
            }
            if (typeof slotTarget === 'number') {
                state.plantSeed(slotTarget, seedKey);
                playPlant();
                announce(`Planted ${seed.name} in pot ${slotTarget + 1}.`);
            } else {
                state.addSeed(seedKey, 1);
                playBuy();
                announce(`Added ${seed.name} to your seed bag.`);
            }
            state.save();
            closeActiveModal();
        },
        onPlantFromBag: (seedKey) => {
            const seed = SEEDS[seedKey];
            if (!seed) return;
            if (typeof slotTarget !== 'number') {
                announce('All pots are full right now.');
                playNoGold();
                return;
            }
            if (state.useSeed(seedKey)) {
                state.plantSeed(slotTarget, seedKey);
                playPlant();
                announce(`Planted ${seed.name} from bag in pot ${slotTarget + 1}.`);
                state.save();
                closeActiveModal();
            }
        },
        onClose: () => closeActiveModal(),
    });
}

function openUpgradeShop(slotIndex) {
    ensureAudio();
    if (typeof slotIndex !== 'number') return;
    if (activeModal === 'upgrade') {
        closeActiveModal();
        return;
    }
    if (activeModal) {
        closeActiveModal();
    }
    activeModal = 'upgrade';
    playUiClick();

    renderUpgradeShopModal({
        slotIndex,
        onBuyPot: (potKey) => {
            if (!POT_ORDER.includes(potKey) || !POTS[potKey]) return;
            if (state.upgradePot(slotIndex, potKey)) {
                playBuy();
                showGoldPopup(POTS[potKey].name);
                announce(`Upgraded pot ${slotIndex + 1} to ${POTS[potKey].name}.`);
                state.save();
                closeActiveModal();
            } else {
                playNoGold();
                announce('Cannot afford this pot upgrade.');
            }
        },
        onBuySoil: (soilKey) => {
            if (!SOIL_ORDER.includes(soilKey) || !SOILS[soilKey]) return;
            if (state.upgradeSoil(slotIndex, soilKey)) {
                playBuy();
                showGoldPopup(SOILS[soilKey].name);
                announce(`Upgraded soil in pot ${slotIndex + 1} to ${SOILS[soilKey].name}.`);
                state.save();
                closeActiveModal();
            } else {
                playNoGold();
                announce('Cannot afford this soil upgrade.');
            }
        },
        onClose: () => closeActiveModal(),
    });
}

function openDecorationsShop() {
    ensureAudio();
    if (activeModal === 'decos') {
        closeActiveModal();
        return;
    }
    if (activeModal) {
        closeActiveModal();
    }
    activeModal = 'decos';
    playUiClick();

    renderDecorationsModal({
        onBuyDecoration: (decoKey) => {
            const deco = DECORATIONS[decoKey];
            if (!deco) return;
            if (state.buyDecoration(decoKey)) {
                playBuy();
                showGoldPopup(deco.name);
                announce(`Purchased ${deco.name}!`);
                state.save();
                syncUI();
                openDecorationsShop();
            } else {
                playNoGold();
                announce(`Cannot purchase ${deco.name}.`);
            }
        },
        onClose: () => closeActiveModal(),
    });
}

function openAchievements() {
    ensureAudio();
    if (activeModal === 'achievements') {
        closeActiveModal();
        return;
    }
    if (activeModal) {
        closeActiveModal();
    }
    activeModal = 'achievements';
    playUiClick();

    renderAchievementsModal({
        onClose: () => closeActiveModal(),
    });
}

function togglePause() {
    ensureAudio();
    if (activeModal === 'pause') {
        state.isPaused = false;
        activeModal = null;
        closeModal();
        if (isSoundEnabled()) startAmbientMusic();
        playUiClick();
        announce('Game resumed.');
        syncUI();
        return;
    }
    if (activeModal) {
        closeActiveModal();
    }
    state.isPaused = true;
    activeModal = 'pause';
    stopAmbientMusic();
    playUiClick();
    announce('Game paused.');
    syncUI();

    renderPauseModal({
        onResume: () => togglePause(),
        onClose: () => togglePause(),
    });
}

function openResetConfirm() {
    ensureAudio();
    if (activeModal === 'reset') {
        closeActiveModal();
        return;
    }
    if (activeModal) {
        closeActiveModal();
    }
    activeModal = 'reset';
    playUiClick();

    renderResetConfirmModal({
        onCancel: () => {
            playUiClick();
            closeActiveModal();
        },
        onConfirm: () => {
            try {
                localStorage.removeItem(SAVE_KEY);
            } catch {
                // Ignore storage access errors
            }
            if (typeof state.deleteSave === 'function') {
                state.deleteSave();
            }
            state.reset();
            state.isPaused = false;
            playDayEnd();
            announce('Game reset to Day 1.');
            closeActiveModal();
        },
    });
}

function handleToggleMute() {
    ensureAudio();
    toggleSound();
    if (!isSoundEnabled()) {
        stopAmbientMusic();
    } else if (!state.isPaused) {
        startAmbientMusic();
    }
    syncUI();
    announce(isSoundEnabled() ? 'Sound enabled.' : 'Sound muted.');
}

function handleKeydown(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const key = e.key.toLowerCase();
    if (key === 'escape') {
        if (activeModal) {
            e.preventDefault();
            closeActiveModal({ resumeIfPaused: true });
        }
        return;
    }
    if (key === 'p') {
        e.preventDefault();
        togglePause();
        return;
    }
    if (key === 's') {
        e.preventDefault();
        openSeedShop(null);
        return;
    }
    if (key === 'g') {
        e.preventDefault();
        openDecorationsShop();
        return;
    }
    if (key === 'a') {
        e.preventDefault();
        openAchievements();
        return;
    }
    if (key === 'r') {
        e.preventDefault();
        openResetConfirm();
        return;
    }
}

function tickGrowth(now) {
    if (lastFrameTime === null) {
        lastFrameTime = now;
    }
    const dt = Math.min((now - lastFrameTime) / 1000, 0.25);
    lastFrameTime = now;

    if (!state.isPaused && dt > 0) {
        let changed = false;
        let bloomedAny = false;

        for (const slot of state.slots) {
            if (!slot || !slot.seedKey || slot.stage === 'empty' || slot.stage === 'bloomed') {
                continue;
            }
            const seed = SEEDS[slot.seedKey];
            const pot = POTS[slot.potKey] || POTS[POT_ORDER[0]];
            const soil = SOILS[slot.soilKey] || SOILS[SOIL_ORDER[0]];
            if (!seed || !seed.growTime) continue;

            const speedMod =
                (state.seasonSpeedMod ?? 1) *
                (pot?.speedMult ?? 1) *
                (soil?.speedMult ?? 1);
            const nextProgress = Math.min(1, (slot.progress ?? 0) + (dt * speedMod) / seed.growTime);

            if (nextProgress !== slot.progress) {
                slot.progress = nextProgress;
                changed = true;
                if (nextProgress >= 1) {
                    slot.stage = 'bloomed';
                    bloomedAny = true;
                } else if (nextProgress >= 0.5) {
                    slot.stage = 'sprout';
                } else {
                    slot.stage = 'seed';
                }
            }
        }

        if (bloomedAny) {
            playBloom();
            announce('A flower has bloomed and is ready to harvest!');
            state.save();
        }
        if (changed) {
            renderPotShelf({
                onPotClick: handlePotClick,
                onUpgradeClick: openUpgradeShop,
            });
        }
    }

    requestAnimationFrame(tickGrowth);
}

function bindEvents() {
    events.on('stateChanged', () => syncUI());
    events.on('bagChanged', () => syncUI());
    events.on('achievementUnlocked', (ach) => {
        const def = typeof ach === 'string' ? ACHIEVEMENTS[ach] : ach;
        const name = def?.name || 'Achievement';
        showGoldPopup(`🏆 ${name}`);
        announce(`Achievement unlocked: ${name}!`);
        syncUI();
    });

    document.getElementById('btn-shop')?.addEventListener('click', () => openSeedShop(null));
    document.getElementById('btn-decos')?.addEventListener('click', () => openDecorationsShop());
    document.getElementById('btn-achievements')?.addEventListener('click', () => openAchievements());
    document.getElementById('btn-reset')?.addEventListener('click', () => openResetConfirm());
    document.getElementById('btn-pause')?.addEventListener('click', () => togglePause());
    document.getElementById('btn-mute')?.addEventListener('click', () => handleToggleMute());

    document.addEventListener('keydown', handleKeydown);
}

function init() {
    state.load();
    bindEvents();
    syncUI();
    requestAnimationFrame(tickGrowth);
}

init();
