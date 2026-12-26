/**
 * UIScene — HUD overlay, runs in parallel with GameScene.
 * Shows combo, powerups and overlays; the HTML controls show score and lives.
 */

import { Scene } from '../../lib/phaser/phaser-4.0.0/dist/phaser.esm.js';
import { state }  from './state.js';
import { events } from './events.js';
import { GAME_WIDTH, GAME_HEIGHT, COLORS, TOUCH_LAYOUT } from './config.js';

function hex(arr) { return '#' + arr.map(v => v.toString(16).padStart(2, '0')).join(''); }

export class UIScene extends Scene {
    constructor() { super({ key: 'UIScene' }); }

    create() {
        // Combo label (hidden by default)
        this._comboLabel = this.add.text(GAME_WIDTH / 2, 14, '', {
            fontSize: TOUCH_LAYOUT ? '40px' : '18px',
            color: hex(COLORS.gold),
            fontFamily: 'monospace',
        }).setOrigin(0.5, 0).setAlpha(0);

        // Powerup status row
        this._powerupLabel = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT - 10, '', {
            fontSize: TOUCH_LAYOUT ? '32px' : '16px',
            color: hex(COLORS.accent3),
            fontFamily: 'monospace',
        }).setOrigin(0.5, 1);

        const cx = GAME_WIDTH / 2;
        const cy = GAME_HEIGHT / 2;
        const shade = this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.55);
        const pausedLabel = this.add.text(cx, cy, 'PAUSED', {
            fontSize: '64px',
            color: hex(COLORS.accent2),
            fontFamily: 'monospace',
        }).setOrigin(0.5);
        const pauseOverlay = this.add.container(0, 0, [shade, pausedLabel]).setDepth(400).setVisible(false);

        this._comboTimer = 0;

        this._offs = [
            events.on('gameOver',      ()  => { this._showGameOver(); }),
            events.on('levelComplete', ()  => { this._showLevelComplete(); }),
            events.on('pauseChanged', (paused) => {
                this.tweens.paused = paused;
                pauseOverlay.setVisible(paused);
            }),
            events.on('powerupCollected', (t) => { this._flashPowerup(t); }),
            events.on('brickDestroyed',   ()  => { this._updateCombo(); }),
        ];
        this.tweens.paused = false;
        this.sys.events.once('shutdown', () => this._offs.forEach(off => off()));
    }

    update(time, delta) {
        if (state.isPaused) return;
        const dt = delta / 1000;

        // Combo fade
        if (this._comboTimer > 0) {
            this._comboTimer -= dt;
            this._comboLabel.setAlpha(Math.min(1, this._comboTimer * 3));
        }

        // Powerup timers
        const active = [];
        if (state.activePowerups.widePaddle)  active.push('WIDE');
        if (state.activePowerups.slowBall)    active.push('SLOW');
        if (state.activePowerups.multiball)   active.push('MULTI');
        if (state.activePowerups.laserPaddle) active.push('LASER');
        this._powerupLabel.setText(active.length ? `[ ${active.join('  ') } ]` : '');
    }

    _updateCombo() {
        const c = state.combo;
        if (c >= 2) {
            this._comboLabel.setText(`x${Math.min(c, 8)} COMBO`);
            this._comboLabel.setAlpha(1);
            this._comboTimer = 1.5;
        }
    }

    _flashPowerup(type) {
        const msgs = { wide: 'WIDE PADDLE!', slow: 'SLOW BALL!', multiball: 'MULTIBALL!', laser: 'LASER!' };
        const flash = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 60, msgs[type] || type.toUpperCase(), {
            fontSize: TOUCH_LAYOUT ? '46px' : '28px',
            color: hex(COLORS.gold),
            fontFamily: 'monospace',
            fontStyle: 'bold',
        }).setOrigin(0.5).setAlpha(1);

        this.tweens.add({
            targets: flash,
            alpha: 0,
            y: GAME_HEIGHT / 2 - 100,
            duration: 1200,
            ease: 'Power2',
            onComplete: () => flash.destroy(),
        });
    }

    _showGameOver() {
        const CX = GAME_WIDTH  / 2;
        const CY = GAME_HEIGHT / 2;

        const shade = this.add.rectangle(CX, CY, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.65);
        const label = this.add.text(CX, CY, 'GAME OVER', {
            fontSize: '64px',
            color: hex(COLORS.danger),
            fontFamily: 'monospace',
            fontStyle: 'bold',
            stroke: '#ff0000',
            strokeThickness: 2,
        }).setOrigin(0.5);
        const overlay = this.add.container(0, 0, [shade, label]).setDepth(300).setAlpha(0);
        this.tweens.add({ targets: overlay, alpha: 1, duration: 400 });
    }

    _showLevelComplete() {
        const CX = GAME_WIDTH  / 2;
        const CY = GAME_HEIGHT / 2;

        const msg = this.add.text(CX, CY, 'LEVEL COMPLETE!', {
            fontSize: '48px',
            color: hex(COLORS.success),
            fontFamily: 'monospace',
            fontStyle: 'bold',
            stroke: hex(COLORS.accent2),
            strokeThickness: 2,
        }).setOrigin(0.5).setAlpha(0).setDepth(200);

        this.tweens.add({
            targets: msg,
            alpha: 1,
            y: CY - 20,
            duration: 500,
            ease: 'Back.Out',
            yoyo: true,
            hold: 800,
            onComplete: () => msg.destroy(),
        });
    }
}
