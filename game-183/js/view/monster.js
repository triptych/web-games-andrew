// Assembles baked parts into a monster and animates it: idle bob, wing flaps, tail wags, a lunge
// when it attacks, a wobble when it is hit. Facing +x; pass flip for the wild ones on the right.

import { ANCHOR, partSprite } from './parts.js';
import { artSprite } from './art.js';

const BAKE = 150;
/** How far outside the shoulder anchors the (mirrored) arms hang, in torso units. */
const ARM_OUT = 0.12;

/** The sprite for a part: generated art if it has loaded, else the painted one. */
function sprite(fam, type, dark) {
    return artSprite(fam, type, dark) || partSprite(fam, type, BAKE, dark);
}

function put(ctx, sp, ax, ay, rot, sx = 1, alpha = 1) {
    ctx.save();
    ctx.translate(ax, ay);
    if (rot) ctx.rotate(rot);
    if (sx !== 1) ctx.scale(sx, 1);
    ctx.globalAlpha *= alpha;
    ctx.drawImage(sp.canvas, -sp.ox / sp.s, -sp.oy / sp.s, sp.canvas.width / sp.s, sp.canvas.height / sp.s);
    ctx.restore();
}

/**
 * parts: [{ fam, type, lvl }]. (gx, gy): where its feet touch the ground, in px. size: px per unit.
 * pose: { t, lunge (0–1), hurt (0–1), flip, walk (0–1), alpha, shadow }
 */
export function drawMonster(ctx, parts, gx, gy, size, pose = {}) {
    const by = {};
    for (const p of parts) by[p.type] = p;
    const t = pose.t || 0;
    const ph = pose.phase || 0;
    const hasLegs = !!by.legs && by.legs.fam !== 'ghost';
    const floaty = !hasLegs;
    const lift = hasLegs ? 0.86 : 0.62 + Math.sin(t * 2.2 + ph) * 0.05;
    const bob = Math.sin(t * 3 + ph) * 0.025;
    const lunge = pose.lunge || 0;
    const hurt = pose.hurt || 0;

    // ground shadow
    if (pose.shadow !== false) {
        ctx.save();
        ctx.fillStyle = 'rgba(20,8,30,0.35)';
        ctx.beginPath();
        ctx.ellipse(gx, gy, size * (floaty ? 0.36 : 0.48), size * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    ctx.save();
    ctx.translate(gx, gy);
    ctx.scale(pose.flip ? -size : size, size);
    // the lunge throws the body forward; a hit knocks it back and shakes it
    // timed by the hit itself, not the clock, so a paused battle doesn't keep shaking
    const shake = hurt > 0 ? Math.sin(hurt * 15) * 0.04 * hurt : 0;
    ctx.translate(lunge * 0.35 - hurt * 0.12 + shake, -lift + bob);
    ctx.rotate(lunge * 0.12 - hurt * 0.1);
    if (pose.alpha != null) ctx.globalAlpha = pose.alpha;
    const squash = 1 + Math.sin(t * 3 + ph) * 0.02;
    ctx.scale(1 / squash, squash);

    const flap = Math.sin(t * (by.back?.fam === 'bat' ? 9 : 5) + ph) * 0.25;
    const wag = Math.sin(t * 4 + ph) * 0.18;
    const walk = (pose.walk || 0) * Math.sin(t * 10 + ph) * 0.35;
    const armSwing = Math.sin(t * 3 + ph + 1) * 0.08;

    const layer = (lit) => {
        const S = (fam, type, dark) => sprite(fam, type, lit ? false : dark);
        // ---- behind the body
        if (by.back) {
            put(ctx, S(by.back.fam, 'back', true), ANCHOR.back[0] - 0.08, ANCHOR.back[1], -flap * 0.8 - 0.1, -1);
            put(ctx, S(by.back.fam, 'back', false), ANCHOR.back[0] + 0.08, ANCHOR.back[1], flap - 0.05);
        }
        if (by.tail) put(ctx, S(by.tail.fam, 'tail', false), ANCHOR.tail[0], ANCHOR.tail[1], wag);
        // Arms: the art is painted with its hand turned out to +x, so each arm is mirrored onto the
        // opposite shoulder (hands turned in towards the body) and set further out to make up for it.
        if (by.arms) put(ctx, S(by.arms.fam, 'arms', true), ANCHOR.shL[0] - ARM_OUT, ANCHOR.shL[1], -armSwing + 0.1 - lunge * 0.4);
        if (by.legs) {
            put(ctx, S(by.legs.fam, 'legs', true), ANCHOR.hipL[0], ANCHOR.hipL[1], walk, -1);
            put(ctx, S(by.legs.fam, 'legs', false), ANCHOR.hipR[0], ANCHOR.hipR[1], -walk);
        }
        // ---- the body
        if (by.torso) put(ctx, S(by.torso.fam, 'torso', false), 0, 0, 0);
        else if (!lit) {
            // an empty slab outline where a torso would go
            ctx.save();
            ctx.setLineDash([0.06, 0.05]);
            ctx.strokeStyle = 'rgba(180,255,200,0.6)';
            ctx.lineWidth = 0.025;
            ctx.beginPath(); ctx.ellipse(0, 0, 0.42, 0.46, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
        }
        if (by.arms) put(ctx, S(by.arms.fam, 'arms', false), ANCHOR.shR[0] + ARM_OUT, ANCHOR.shR[1], armSwing - lunge * 1.1, -1);
        if (by.head) put(ctx, S(by.head.fam, 'head', false), ANCHOR.neck[0], ANCHOR.neck[1], Math.sin(t * 1.7 + ph) * 0.05 + lunge * 0.15);
    };
    layer(false);
    // hurt flash: the same parts again, added on top, brightens only the monster
    if (hurt > 0.05) {
        const a = ctx.globalAlpha;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * hurt * 0.6;
        layer(true);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = a;
    }
    ctx.restore();
}

/** Height of a monster from feet to the top of its head, in units (for placing hp bars and labels). */
export const MON_HEIGHT = 2.05;
