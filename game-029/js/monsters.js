/**
 * monsters.js — spawns monsters along road chunks, active chase AI,
 * telegraphed attacks, and death -> coin/loot roll.
 *
 * Monster tier is chosen from MONSTER_TIERS by the chunk's start distance,
 * so difficulty is purely a function of how far the player has walked.
 *
 * Combat lock: main.js calls findEncounterAhead()/isEncounterClear() every
 * frame to decide whether to freeze forward auto-walk into a combat arena
 * (see player.js's setCombatLock/clearCombatLock). Once locked, monsters
 * actively chase the player's exact (x, z) instead of just drifting toward
 * their lane.
 */

import * as THREE from 'three';
import { scene } from './scene.js';
import { state } from './state.js';
import { events } from './events.js';
import { playSwordHit, playMonsterDeath, playPlayerHurt } from './sounds.js';
import { generateItem, getSaleValue } from './loot.js';
import { spawnHitParticles, triggerShake } from './fx.js';
import {
    MONSTER_TIERS, MONSTER_SPAWN_CHANCE_PER_CHUNK, MONSTER_MAX_PER_CHUNK,
    MONSTER_ATTACK_RANGE, MONSTER_ATTACK_COOLDOWN, ROAD_WIDTH,
    MONSTER_CHASE_SPEED, FIRST_ENCOUNTER_DISTANCE, MONSTER_ARCHETYPES,
} from './config.js';
import { getPlayerX, getPlayerZ, trySwordHit } from './player.js';

let _monsters = [];

export function initMonsters() {
    _monsters.forEach(_disposeMonster);
    _monsters = [];
}

export function teardownMonsters() {
    _monsters.forEach(_disposeMonster);
    _monsters = [];
}

/**
 * Called by path.js's chunk lifecycle (via main.js) whenever a new road
 * chunk is generated — rolls whether/how many monsters spawn in it.
 */
export function trySpawnInChunk(chunk) {
    if (chunk.type !== 'road' || chunk.monsterSpawned) return;
    chunk.monsterSpawned = true;

    if (chunk.index === 0) {
        // One readable fight and a loot choice before the procedural ramp.
        _spawnMonster(0, chunk.z0 + FIRST_ENCOUNTER_DISTANCE, chunk.z0, chunk.index, MONSTER_ARCHETYPES.find(a => a.key === 'stalker'));
        return;
    }
    if (Math.random() > MONSTER_SPAWN_CHANCE_PER_CHUNK) return;

    // All monsters in an encounter cluster tightly around one point in the
    // chunk (rather than scattering independently across the full chunk
    // length) so every member stays reachable within the combat arena's
    // fixed radius once the player locks into the fight.
    const count = 1 + Math.floor(Math.random() * MONSTER_MAX_PER_CHUNK);
    const clusterZ = chunk.z0 + 4 + Math.random() * (chunk.z1 - chunk.z0 - 8);
    for (let i = 0; i < count; i++) {
        const z = clusterZ + (Math.random() - 0.5) * 4;
        const x = (Math.random() - 0.5) * (ROAD_WIDTH - 1.5);
        _spawnMonster(x, z, chunk.z0, chunk.index);
    }
}

function _tierForDistance(distance) {
    let tier = MONSTER_TIERS[0];
    for (const t of MONSTER_TIERS) {
        if (distance >= t.minDistance) tier = t;
    }
    return tier;
}

const _totalArchetypeWeight = MONSTER_ARCHETYPES.reduce((sum, a) => sum + a.weight, 0);
function _rollArchetype() {
    let roll = Math.random() * _totalArchetypeWeight;
    for (const a of MONSTER_ARCHETYPES) {
        roll -= a.weight;
        if (roll <= 0) return a;
    }
    return MONSTER_ARCHETYPES[MONSTER_ARCHETYPES.length - 1];
}

const _monsterGeoCache = {
    cone: new THREE.ConeGeometry(0.6, 1.6, 6),
    box: new THREE.BoxGeometry(0.9, 1.4, 0.9),
};
const _warningDisk = new THREE.CircleGeometry(MONSTER_ATTACK_RANGE, 40);
const _warningRing = new THREE.RingGeometry(MONSTER_ATTACK_RANGE - 0.11, MONSTER_ATTACK_RANGE, 40);
const _warningMarker = new THREE.OctahedronGeometry(0.21);
const _impactTime = 0.14;

function _spawnMonster(x, z, distance, chunkIndex, archetype = _rollArchetype()) {
    const tier = _tierForDistance(distance);
    const mesh = new THREE.Mesh(
        _monsterGeoCache[archetype.geo] ?? _monsterGeoCache.cone,
        new THREE.MeshStandardMaterial({ color: archetype.color }),
    );
    mesh.scale.setScalar(archetype.scale);
    mesh.position.set(x, 0.8 * archetype.scale, z);
    scene.add(mesh);

    const warning = new THREE.Group();
    for (const geometry of [_warningDisk, _warningRing]) {
        const overlay = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
            color: 0xffc04f, transparent: true, depthWrite: false,
        }));
        overlay.rotation.x = -Math.PI / 2;
        overlay.renderOrder = geometry === _warningDisk ? 1 : 2;
        warning.add(overlay);
    }
    const marker = new THREE.Mesh(_warningMarker, new THREE.MeshBasicMaterial({ color: 0xffc04f }));
    marker.position.y = 1.6 * archetype.scale + 0.85;
    marker.scale.y = 1.45;
    warning.add(marker);
    warning.visible = false;
    scene.add(warning);

    const hp = Math.round(tier.hp * archetype.hpMult);
    _monsters.push({
        mesh,
        warning,
        x, z,
        spawnZ: z,       // original spawn position — used to find/trigger the encounter,
        chunkIndex,      // stable even as the monster chases the player around the arena
        tier,
        archetype,
        hp,
        maxHp: hp,
        attackCooldown: 0,
        windup: 0,
        dead: false,
    });
}

export function updateMonsters(dt, encounterChunk) {
    const playerX = getPlayerX();
    const playerZ = getPlayerZ();

    for (const m of _monsters) {
        if (m.dead || m.chunkIndex !== encounterChunk) continue;

        m.attackCooldown = Math.max(0, m.attackCooldown - dt);
        const dx = playerX - m.x;
        const dz = playerZ - m.z;
        const dist = Math.hypot(dx, dz);
        if (m.windup === 0 && m.attackCooldown <= MONSTER_ATTACK_COOLDOWN - _impactTime &&
            dist > MONSTER_ATTACK_RANGE * 0.6) {
            const step = Math.min(dist, MONSTER_CHASE_SPEED * m.archetype.chaseSpeedMult * dt);
            m.x += (dx / dist) * step;
            m.z += (dz / dist) * step;
            m.mesh.position.set(m.x, m.mesh.position.y, m.z);
        }

        if (trySwordHit(m, m.x, m.z)) {
            if (_damageMonster(m, _rolledWeaponDamage())) break; // open only one loot modal at a time
            if (m.dead) continue;
        }
        _updateMonsterAttack(m, playerX, playerZ, dt);
        if (state.isGameOver) break;
    }

    _monsters = _monsters.filter((m) => {
        if (m.dead) { _disposeMonster(m); return false; }
        return true;
    });
}

function _updateMonsterAttack(m, playerX, playerZ, dt) {
    const inRange = Math.hypot(m.x - playerX, m.z - playerZ) <= MONSTER_ATTACK_RANGE;
    if (m.windup > 0) {
        m.windup = Math.max(0, m.windup - dt);
        if (m.windup > 0) {
            _showWarning(m, 0xffc04f, 0.16 + 0.38 * (1 - m.windup / m.archetype.windup));
        } else {
            m.attackCooldown = MONSTER_ATTACK_COOLDOWN;
            _showWarning(m, 0xff5448, 0.6);
            if (inRange) {
                playPlayerHurt();
                state.takeDamage(Math.round(m.tier.damage * m.archetype.damageMult));
                spawnHitParticles(playerX, 1.2, playerZ, 0xff5050);
                triggerShake(0.25, 0.2);
            }
        }
    } else if (m.attackCooldown === 0 && inRange) {
        m.windup = m.archetype.windup;
        _showWarning(m, 0xffc04f, 0.16);
    } else if (m.attackCooldown <= MONSTER_ATTACK_COOLDOWN - _impactTime) {
        m.warning.visible = false;
    }
}

function _showWarning(m, color, opacity) {
    m.warning.position.set(m.x, 0.035, m.z);
    const [disk, rim, marker] = m.warning.children;
    disk.material.color.setHex(color);
    rim.material.color.setHex(color);
    marker.material.color.setHex(color);
    disk.material.opacity = opacity;
    rim.material.opacity = 0.95;
    m.warning.visible = true;
}

/**
 * Returns the chunkIndex of the nearest not-yet-cleared encounter whose
 * spawn point is within `range` ahead of `playerDistance`, or null. Uses
 * spawnZ (fixed at spawn time) rather than the monster's current position,
 * so a chased monster drifting away from the trigger point can't cause the
 * lock to falsely re-trigger or fail to trigger.
 */
export function findEncounterAhead(playerDistance, range) {
    let best = null;
    for (const m of _monsters) {
        if (m.dead) continue;
        const dz = m.spawnZ - playerDistance;
        if (dz >= -1 && dz <= range) {
            if (best === null || m.spawnZ < best.spawnZ) best = m;
        }
    }
    return best ? best.chunkIndex : null;
}

/** True once every monster spawned in the given chunk is dead. */
export function isEncounterClear(chunkIndex) {
    return !_monsters.some((m) => m.chunkIndex === chunkIndex && !m.dead);
}

const BARE_HANDED_DAMAGE = 3;
const CRIT_MULTIPLIER = 2;

/** Rolls the weapon's crit chance and returns damage for a single swing hit. */
function _rolledWeaponDamage() {
    const weapon = state.equipped.weapon;
    const damage = weapon ? weapon.damage : BARE_HANDED_DAMAGE;
    const critChance = weapon ? weapon.critChance : 0;
    return Math.random() < critChance ? damage * CRIT_MULTIPLIER : damage;
}

function _damageMonster(m, dmg) {
    if (m.dead) return;
    m.hp -= dmg;
    playSwordHit();
    spawnHitParticles(m.x, m.mesh.position.y, m.z, m.archetype.color);
    triggerShake(0.12, 0.1);
    if (m.hp <= 0) {
        m.dead = true;
        playMonsterDeath();
        return _onMonsterKilled(m);
    }
    return false;
}

function _onMonsterKilled(m) {
    const [minCoin, maxCoin] = m.tier.coinDrop;
    const coins = minCoin + Math.floor(Math.random() * (maxCoin - minCoin + 1));
    state.addCoins(coins);

    // The opener teaches equip-or-sell; later drops remain random.
    if (m.chunkIndex === 0 || Math.random() < 0.25) {
        const item = generateItem(m.tier);
        const saleValue = getSaleValue(item);
        events.emit('lootFound', item, saleValue);
        return true;
    }
    return false;
}

function _disposeMonster(m) {
    scene.remove(m.mesh);
    scene.remove(m.warning);
    // Geometry comes from _monsterGeoCache and is shared across every
    // monster of that archetype — never dispose it here, only the
    // per-monster material (each monster gets its own material instance).
    m.mesh.material.dispose();
    for (const { material } of m.warning.children) material.dispose();
}
