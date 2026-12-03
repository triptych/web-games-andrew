// The stir: a needle swings across a bar; press while it is in the gold. Three presses; each hit is a stir,
// and stirs make finer results. Resolves with 0–3.
const $ = (id) => document.getElementById(id);

export class Stir {
    constructor(ui, audio) {
        this.ui = ui;
        this.audio = audio;
        this.active = false;
        $('stir-btn').addEventListener('click', () => this.press());
    }
    run(title, speed = 1) {
        return new Promise((resolve) => {
            this.resolve = resolve;
            this.hits = 0; this.presses = 0; this.t = 0; this.speed = speed;
            this.zone = 0.38 + Math.random() * 0.12;
            this.width = 0.2;
            $('stir-title').textContent = title;
            $('stir-marks').textContent = '';
            const z = $('stir-zone');
            z.style.left = `${this.zone * 100}%`; z.style.width = `${this.width * 100}%`;
            this.active = true;
            this.ui.openScreen('stir');
            this.ui.onClose.stir = () => { if (this.active) { this.active = false; const r = this.resolve; this.resolve = null; r?.(this.hits); } };
        });
    }
    /** The needle position 0..1 (a smooth back and forth). */
    pos() { return 0.5 - 0.5 * Math.cos(this.t * 2.4 * this.speed); }
    frame(dt) {
        if (!this.active) return;
        this.t += dt;
        $('stir-needle').style.left = `${this.pos() * 100}%`;
    }
    press() {
        if (!this.active) return;
        const p = this.pos(), hit = p >= this.zone && p <= this.zone + this.width;
        this.presses++;
        if (hit) this.hits++;
        this.audio.stir(hit);
        $('stir-marks').textContent += hit ? '✨' : '💨';
        // the gold moves and narrows a little after each press
        this.zone = 0.15 + Math.random() * 0.6; this.width = Math.max(0.12, this.width - 0.03);
        const z = $('stir-zone'); z.style.left = `${this.zone * 100}%`; z.style.width = `${this.width * 100}%`;
        if (this.presses >= 3) {
            this.active = false;
            setTimeout(() => { const r = this.resolve; this.resolve = null; this.ui.closeScreen('stir'); r?.(this.hits); }, 350);
        }
    }
}
