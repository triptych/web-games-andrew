/**
 * camera.js — where you are looking. Mouse under pointer lock; dragging where lock is refused or
 * on a touch screen (see game/touch.js).
 */
import { settings } from '../game/settings.js';

export class FirstPersonCamera {
    constructor(canvas) {
        this.canvas = canvas; this.pos = [0, 1.7, 0]; this.yaw = 0; this.pitch = 0;
        this.locked = false; this.noLock = false; this.touch = false; this.active = false;
        document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; });
        document.addEventListener('pointerlockerror', () => { this.noLock = true; });
        document.addEventListener('mousemove', (e) => {
            if (!this.active || this.touch) return;
            if (this.locked || (e.buttons & 1 && e.target === canvas)) this.turn(e.movementX, e.movementY, this.locked ? 0.0021 : 0.0042);
        });
    }
    turn(dx, dy, k) {
        // Some browsers report one huge jump as the lock starts.
        if (Math.abs(dx) > 400 || Math.abs(dy) > 400) return;
        k *= settings.get('look');
        this.yaw += dx * k;
        this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * k));
    }
    requestLock() {
        if (this.touch || this.locked) return;
        try { this.canvas.requestPointerLock()?.catch?.(() => { this.noLock = true; }); } catch { this.noLock = true; }
    }
    exitLock() { if (document.pointerLockElement === this.canvas) document.exitPointerLock(); }
    forwardXZ() { return [Math.sin(this.yaw), 0, -Math.cos(this.yaw)]; }
}
