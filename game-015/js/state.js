// ============================================================
// Tamagoji v2.0.0 — Pet State & Persistence
// ============================================================

import { events } from './events.js';
import {
    SAVE_KEY,
    STAGE_DURATIONS,
    GOLD_INTERVAL,
    GOLD_AMOUNT,
    EGG_PRICE,
    FEED_COOLDOWN_SEC,
    VALID_STAGES,
    SPECIES,
    FOODS,
    PLAY_ACTIONS,
    STAT_MIN,
    STAT_MAX,
    HUNGER_DECAY,
    HAPPY_DECAY,
    ENERGY_DECAY,
    HEALTH_DECAY_THRESHOLD,
} from './config.js';

function clamp(val, min, max) {
    const n = Number(val);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
}

function clampInt(val, min, max) {
    return Math.floor(clamp(val, min, max));
}

/**
 * Pure simulation state for Tamagoji v2.0.0.
 * Manages lifecycle stages, stats, gold economy, reserve eggs,
 * reactions, feed cooldowns, throttled UI updates, and persistence.
 */
export class PetState {
    constructor() {
        this._emitAccum = 0;
        this.reset();
    }

    reset() {
        this._gold = 50;
        this._goldTimer = 0;
        this._isGameOver = false;

        this._speciesIdx = 0;
        this._stage = 'egg';
        this._ageSec = 0;
        this._stageTimer = 0;

        this._reserveEggs = [];

        this._hunger = 75;
        this._happy = 75;
        this._energy = 85;
        this._health = 100;

        this._mood = 'content';
        this._reactionEmoji = null;
        this._reactionTimer = 0;
        this._feedCooldown = 0;
        this._emitAccum = 0;
    }

    // ---- Getters ----
    get gold() { return this._gold; }
    get isGameOver() { return this._isGameOver; }
    get speciesIdx() { return this._speciesIdx; }
    get species() { return SPECIES[this._speciesIdx] || SPECIES[0]; }
    get stage() { return this._stage; }
    get ageSec() { return this._ageSec; }
    get reserveEggs() { return this._reserveEggs.slice(); }

    get hunger() { return this._hunger; }
    get happy() { return this._happy; }
    get energy() { return this._energy; }
    get health() { return this._health; }

    get mood() { return this._mood; }
    get reactionEmoji() { return this._reactionEmoji; }
    get reactionTimer() { return this._reactionTimer; }
    get feedCooldown() { return this._feedCooldown; }

    get petName() { return this.species.name; }
    get petEmoji() {
        const sp = this.species;
        return sp[this._stage] || sp.egg;
    }

    // ---- Start a new egg ----
    startNewEgg(speciesIdx = null) {
        if (speciesIdx === null || speciesIdx === undefined) {
            speciesIdx = Math.floor(Math.random() * SPECIES.length);
        }
        this._speciesIdx = clampInt(speciesIdx, 0, SPECIES.length - 1);
        this._stage = 'egg';
        this._ageSec = 0;
        this._stageTimer = 0;
        this._goldTimer = 0;

        this._hunger = 75;
        this._happy = 75;
        this._energy = 85;
        this._health = 100;

        this._mood = 'content';
        this._reactionEmoji = null;
        this._reactionTimer = 0;
        this._feedCooldown = 0;
        this._isGameOver = false;
        this._emitAccum = 0;

        events.emit('petStageChanged', 'egg');
        events.emit('petChanged', this.snapshot());
        this.save();
    }

    // ---- Feeding ----
    feed(foodOrId) {
        if (this._isGameOver) {
            return { ok: false, msg: 'Your pet has passed away. Hatch a new egg to play again.' };
        }
        if (this._stage === 'egg') {
            return { ok: false, msg: 'Your egg has not hatched yet.' };
        }
        if (this._feedCooldown > 0) {
            return { ok: false, msg: `Wait ${this._feedCooldown.toFixed(1)}s before feeding again.` };
        }

        const food = typeof foodOrId === 'string'
            ? FOODS.find((f) => f.id === foodOrId)
            : foodOrId;
        if (!food) {
            return { ok: false, msg: 'Unknown food item.' };
        }

        const cost = Number(food.cost || 0);
        if (this._gold < cost) {
            return { ok: false, msg: `Not enough gold for ${food.name} (${cost}g needed).` };
        }

        this._gold -= cost;
        this._hunger = clamp(this._hunger + (food.hunger || 0), STAT_MIN, STAT_MAX);
        this._happy = clamp(this._happy + (food.happy || 0), STAT_MIN, STAT_MAX);
        this._energy = clamp(this._energy + (food.energy || 0), STAT_MIN, STAT_MAX);
        this._health = clamp(this._health + (food.health || 0), STAT_MIN, STAT_MAX);

        this._feedCooldown = FEED_COOLDOWN_SEC;
        this._reactionEmoji = food.emoji;
        this._reactionTimer = 2.0;

        this._updateMood();
        this._checkGameOver();

        events.emit('petChanged', this.snapshot());
        this.save();
        return { ok: true, msg: `Fed ${food.name}!` };
    }

    // ---- Interactions ----
    interact(actionOrId) {
        if (this._isGameOver) {
            return { ok: false, msg: 'Your pet has passed away. Hatch a new egg to play again.' };
        }
        if (this._stage === 'egg') {
            return { ok: false, msg: 'Your egg has not hatched yet.' };
        }

        const action = typeof actionOrId === 'string'
            ? PLAY_ACTIONS.find((a) => a.id === actionOrId)
            : actionOrId;
        if (!action) {
            return { ok: false, msg: 'Unknown action.' };
        }

        this._hunger = clamp(this._hunger + (action.hunger || 0), STAT_MIN, STAT_MAX);
        this._happy = clamp(this._happy + (action.happy || 0), STAT_MIN, STAT_MAX);
        this._energy = clamp(this._energy + (action.energy || 0), STAT_MIN, STAT_MAX);
        this._health = clamp(this._health + (action.health || 0), STAT_MIN, STAT_MAX);

        this._reactionEmoji = action.emoji;
        this._reactionTimer = 2.0;

        this._updateMood();
        this._checkGameOver();

        events.emit('petChanged', this.snapshot());
        this.save();
        return { ok: true, msg: `${action.name}!` };
    }

    // ---- Shop & Reserve Eggs ----
    buyEgg(speciesIdx = null) {
        if (this._gold < EGG_PRICE) {
            return { ok: false, msg: `Need ${EGG_PRICE}g to buy an egg.` };
        }
        const idx = speciesIdx === null || speciesIdx === undefined
            ? Math.floor(Math.random() * SPECIES.length)
            : clampInt(speciesIdx, 0, SPECIES.length - 1);

        this._gold -= EGG_PRICE;
        this._reserveEggs.push(idx);

        events.emit('petChanged', this.snapshot());
        this.save();
        return { ok: true, msg: `Bought a ${SPECIES[idx].name} egg!` };
    }

    hatchReserve(reserveIndex = 0) {
        if (this._reserveEggs.length === 0) {
            return { ok: false, msg: 'No reserve eggs available.' };
        }
        const idx = clampInt(reserveIndex, 0, this._reserveEggs.length - 1);
        const [speciesIdx] = this._reserveEggs.splice(idx, 1);
        this.startNewEgg(speciesIdx);
        return { ok: true, msg: `Started hatching ${SPECIES[speciesIdx].name}!` };
    }

    // ---- Simulation Tick (throttled emits at ~2 Hz or stage transition) ----
    tick(dt) {
        if (this._isGameOver) return;
        const delta = clamp(dt, 0, 5);
        if (delta <= 0) return;

        let stageChanged = false;

        if (this._feedCooldown > 0) {
            this._feedCooldown = Math.max(0, this._feedCooldown - delta);
        }

        if (this._reactionTimer > 0) {
            this._reactionTimer -= delta;
            if (this._reactionTimer <= 0) {
                this._reactionTimer = 0;
                this._reactionEmoji = null;
            }
        }

        // Passive gold income
        this._goldTimer += delta;
        if (this._goldTimer >= GOLD_INTERVAL) {
            const ticks = Math.floor(this._goldTimer / GOLD_INTERVAL);
            this._goldTimer -= ticks * GOLD_INTERVAL;
            this._gold += ticks * GOLD_AMOUNT;
        }

        // Lifecycle progression
        this._ageSec += delta;
        this._stageTimer += delta;

        if (this._stage !== 'adult') {
            const duration = STAGE_DURATIONS[this._stage];
            if (duration && this._stageTimer >= duration) {
                this._stageTimer -= duration;
                const nextIdx = VALID_STAGES.indexOf(this._stage) + 1;
                if (nextIdx > 0 && nextIdx < VALID_STAGES.length) {
                    const nextStage = VALID_STAGES[nextIdx];
                    this._stage = nextStage;
                    stageChanged = true;
                    if (nextStage === 'baby') {
                        events.emit('petHatched', this.species);
                    }
                    events.emit('petStageChanged', nextStage);
                }
            }
        }

        // Stat decay only after hatching
        if (this._stage !== 'egg') {
            this._hunger = clamp(this._hunger - HUNGER_DECAY * delta, STAT_MIN, STAT_MAX);
            this._happy = clamp(this._happy - HAPPY_DECAY * delta, STAT_MIN, STAT_MAX);
            this._energy = clamp(this._energy - ENERGY_DECAY * delta, STAT_MIN, STAT_MAX);

            if (this._hunger < HEALTH_DECAY_THRESHOLD || this._happy < HEALTH_DECAY_THRESHOLD) {
                this._health = clamp(this._health - 1.2 * delta, STAT_MIN, STAT_MAX);
            } else if (this._health < STAT_MAX) {
                this._health = clamp(this._health + 0.3 * delta, STAT_MIN, STAT_MAX);
            }

            this._updateMood();
            this._checkGameOver();
        }

        this._emitAccum += delta;
        if (stageChanged || this._isGameOver || this._emitAccum >= 0.5) {
            this._emitAccum = 0;
            events.emit('petChanged', this.snapshot());
        }
    }

    _updateMood() {
        let mood = 'content';
        if (this._health < 30) mood = 'sick';
        else if (this._hunger < 25) mood = 'hungry';
        else if (this._energy < 20) mood = 'tired';
        else if (this._happy < 30) mood = 'sad';
        else if (this._happy > 75 && this._hunger > 60) mood = 'happy';
        this._mood = mood;
    }

    _checkGameOver() {
        if (this._health <= 0 && !this._isGameOver) {
            this._health = 0;
            this._isGameOver = true;
            events.emit('petDied', this.snapshot());
        }
    }

    // ---- Snapshot & Persistence ----
    snapshot() {
        return {
            gold: this._gold,
            isGameOver: this._isGameOver,
            speciesIdx: this._speciesIdx,
            species: this.species,
            name: this.petName,
            emoji: this.petEmoji,
            stage: this._stage,
            ageSec: Math.floor(this._ageSec),
            hunger: Math.round(this._hunger),
            happy: Math.round(this._happy),
            energy: Math.round(this._energy),
            health: Math.round(this._health),
            mood: this._mood,
            reactionEmoji: this._reactionEmoji,
            reactionTimer: this._reactionTimer,
            feedCooldown: this._feedCooldown,
            reserveEggs: this._reserveEggs.slice(),
        };
    }

    save() {
        const data = {
            gold: this._gold,
            goldTimer: this._goldTimer,
            speciesIdx: this._speciesIdx,
            stage: this._stage,
            ageSec: this._ageSec,
            stageTimer: this._stageTimer,
            hunger: this._hunger,
            happy: this._happy,
            energy: this._energy,
            health: this._health,
            mood: this._mood,
            reserveEggs: this._reserveEggs,
        };
        try {
            localStorage.setItem(SAVE_KEY, JSON.stringify(data));
        } catch (_) {}
    }

    load() {
        let raw = null;
        try {
            raw = localStorage.getItem(SAVE_KEY);
        } catch (_) {}
        if (!raw) return false;

        let data;
        try {
            data = JSON.parse(raw);
        } catch (_) {
            return false;
        }
        if (!data || typeof data !== 'object') return false;

        this._speciesIdx = clampInt(data.speciesIdx ?? 0, 0, SPECIES.length - 1);
        this._stage = VALID_STAGES.includes(data.stage) ? data.stage : 'egg';
        this._ageSec = clamp(data.ageSec ?? data.petAge ?? 0, 0, Number.MAX_SAFE_INTEGER);
        this._stageTimer = clamp(data.stageTimer ?? 0, 0, Number.MAX_SAFE_INTEGER);
        this._goldTimer = clamp(data.goldTimer ?? 0, 0, GOLD_INTERVAL);

        this._hunger = clamp(data.hunger ?? 75, STAT_MIN, STAT_MAX);
        this._happy = clamp(data.happy ?? 75, STAT_MIN, STAT_MAX);
        this._energy = clamp(data.energy ?? 85, STAT_MIN, STAT_MAX);
        this._health = clamp(data.health ?? 100, 1, STAT_MAX);

        this._gold = clampInt(data.gold ?? 50, 0, Number.MAX_SAFE_INTEGER);

        const rawEggs = Array.isArray(data.reserveEggs)
            ? data.reserveEggs
            : (Array.isArray(data.eggs) ? data.eggs.map((e) => (typeof e === 'number' ? e : e?.speciesIdx)) : []);
        this._reserveEggs = rawEggs
            .map((idx) => clampInt(idx, 0, SPECIES.length - 1))
            .slice(0, 20);

        this._isGameOver = false;
        this._reactionEmoji = null;
        this._reactionTimer = 0;
        this._feedCooldown = 0;
        this._emitAccum = 0;
        this._updateMood();
        return true;
    }

    clearSave() {
        try {
            localStorage.removeItem(SAVE_KEY);
        } catch (_) {}
    }

    get hasSave() {
        try {
            return localStorage.getItem(SAVE_KEY) !== null;
        } catch (_) {
            return false;
        }
    }
}

export const state = new PetState();
