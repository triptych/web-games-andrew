// The workshop: the inside of the hut, lit by a lantern, with the beach at sunset through the window.
// Shelves hold one of everything you have found; a board holds your sketches and the letters; the back wall
// holds the pieces you have made. Built inside the hut from props.js, so the window looks at the real sea.

import * as THREE from 'three';
import { HUT } from './props.js';
import { findMesh } from './finds3d.js';
import { FINDS, CREATURES, KINDS } from '../sim/data/finds.js';
import { drawPiece, icon, ready, colorOf } from '../art.js';

const V = (x, y, h) => new THREE.Vector3(x, h, -y);
const F = HUT.floor;
const IN = { x0: HUT.x0 + 0.11, x1: HUT.x1 - 0.11, yb: HUT.yb + 0.11, yf: HUT.yf - 0.11 };

function bx(mat, x0, x1, y0, y1, h0, h1) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h1 - h0, y1 - y0), mat);
    m.position.set((x0 + x1) / 2, F + (h0 + h1) / 2, -(y0 + y1) / 2);
    return m;
}

function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const redraw = () => { draw(c.getContext('2d'), w, h, redraw); t.needsUpdate = true; };
    redraw();
    return t;
}

export class Workshop {
    constructor(scene, view) {
        this.view = view;
        this.group = new THREE.Group();
        scene.add(this.group);
        const g = this.group;
        const wood = new THREE.MeshStandardMaterial({ color: 0x9b7650, roughness: 0.75 });
        const dark = new THREE.MeshStandardMaterial({ color: 0x5d4632, roughness: 0.8 });
        const paperM = new THREE.MeshStandardMaterial({ color: 0xf3ead6, roughness: 0.95 });

        // a striped rag rug
        const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), new THREE.MeshStandardMaterial({
            roughness: 1, map: canvasTex(256, 160, (c, w, h) => {
                const cols = ['#b5523b', '#e8d8b8', '#3f6f86', '#e8d8b8', '#d79a4a', '#e8d8b8'];
                for (let i = 0; i < 16; i++) { c.fillStyle = cols[i % cols.length]; c.fillRect(0, (i * h) / 16, w, h / 16 + 1); }
            }),
        }));
        rug.rotation.x = -Math.PI / 2;
        rug.position.set(HUT.x - 0.3, F + 0.005, -(HUT.y - 0.2));
        g.add(rug);

        // the workbench, under the window
        const W0 = HUT.win.x0 - 0.15, W1 = IN.x1, By0 = IN.yf - 0.62, By1 = IN.yf;
        g.add(bx(wood, W0, W1, By0, By1, 0.86, 0.92));
        for (const [x, y] of [[W0 + 0.05, By0 + 0.05], [W1 - 0.05, By0 + 0.05], [W0 + 0.05, By1 - 0.05], [W1 - 0.05, By1 - 0.05]]) g.add(bx(dark, x - 0.03, x + 0.03, y - 0.03, y + 0.03, 0, 0.86));
        g.add(bx(dark, W0 + 0.05, W1 - 0.05, By0 + 0.08, By1 - 0.05, 0.25, 0.28));
        this.bench = { x: (W0 + W1) / 2, y: (By0 + By1) / 2 };
        // on the bench: a jar of sea glass, a mug, a little hammer, paper
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 16, 1, true),
            new THREE.MeshStandardMaterial({ color: 0xdfeee8, transparent: true, opacity: 0.35, roughness: 0.1, side: THREE.DoubleSide }));
        jar.position.copy(V(W1 - 0.25, By1 - 0.2, F + 1.01));
        g.add(jar);
        this.jarGlass = new THREE.Group();
        this.jarGlass.position.copy(V(W1 - 0.25, By1 - 0.2, F + 0.93));
        g.add(this.jarGlass);
        const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 14), new THREE.MeshStandardMaterial({ color: 0x3f6f86, roughness: 0.5 }));
        mug.position.copy(V(W0 + 0.25, By0 + 0.2, F + 0.97));
        g.add(mug);
        const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.21), paperM);
        paper.rotation.x = -Math.PI / 2; paper.rotation.z = 0.2;
        paper.position.copy(V(this.bench.x - 0.1, By0 + 0.25, F + 0.921));
        g.add(paper);
        const hammer = new THREE.Group();
        const hh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), wood);
        hh.rotation.z = Math.PI / 2;
        const hd = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.08), new THREE.MeshStandardMaterial({ color: 0x555a60, metalness: 0.7, roughness: 0.4 }));
        hd.position.x = 0.11;
        hammer.add(hh, hd);
        hammer.position.copy(V(this.bench.x + 0.3, By0 + 0.15, F + 0.935));
        hammer.rotation.y = 0.6;
        g.add(hammer);
        // the piece on the bench, the latest one, lying flat
        this.benchPiece = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.33), new THREE.MeshStandardMaterial({ roughness: 0.8 }));
        this.benchPiece.rotation.x = -Math.PI / 2;
        this.benchPiece.rotation.z = -0.12;
        this.benchPiece.position.copy(V(this.bench.x + 0.05, By0 + 0.32, F + 0.925));
        this.benchPiece.visible = false;
        g.add(this.benchPiece);

        // a lantern hanging over the bench
        const lantern = new THREE.Group();
        const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 10), new THREE.MeshBasicMaterial({ color: 0xffd28a }));
        const capT = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.07, 10), dark);
        capT.position.y = 0.11;
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.6, 4), dark);
        cord.position.y = 0.44;
        lantern.add(glass, capT, cord);
        lantern.position.copy(V(this.bench.x - 0.2, By0 + 0.1, F + 1.95));
        g.add(lantern);
        this.lanternGlass = glass;
        this.lamp = new THREE.PointLight(0xffb366, 0, 9, 1.4);
        this.lamp.position.copy(lantern.position);
        g.add(this.lamp);
        // the stove's glow in the back corner
        const stove = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.6, 14), new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 0.6, metalness: 0.4 }));
        body.position.y = 0.3;
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), body.material);
        pipe.position.y = 1.7;
        this.fire = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), new THREE.MeshBasicMaterial({ color: 0xff7a2a }));
        this.fire.position.set(0, 0.22, 0.231);
        stove.add(body, pipe, this.fire);
        stove.position.copy(V(IN.x0 + 0.35, IN.yb + 0.35, F));
        stove.rotation.y = Math.PI * 0.75;
        g.add(stove);
        this.stoveLight = new THREE.PointLight(0xff8a3a, 0, 4, 1.6);
        this.stoveLight.position.copy(V(IN.x0 + 0.55, IN.yb + 0.55, F + 0.35));
        g.add(this.stoveLight);
        // a stool
        const stool = new THREE.Group();
        const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 14), wood);
        seat.position.y = 0.62;
        stool.add(seat);
        for (let i = 0; i < 3; i++) {
            const a = (i / 3) * Math.PI * 2;
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.62, 6), dark);
            leg.position.set(Math.cos(a) * 0.12, 0.31, Math.sin(a) * 0.12);
            stool.add(leg);
        }
        stool.position.copy(V(this.bench.x - 0.1, By0 - 0.35, F));
        g.add(stool);

        // shelves on the left wall
        this.shelfH = [0.95, 1.42, 1.89];
        for (const h of this.shelfH) {
            g.add(bx(wood, IN.x0, IN.x0 + 0.26, IN.yb + 0.25, IN.yf - 0.55, h - 0.03, h));
        }
        this.shelfItems = new THREE.Group();
        g.add(this.shelfItems);

        // a board on the right wall for sketches and letters
        g.add(bx(new THREE.MeshStandardMaterial({ color: 0xb38a5e, roughness: 1 }), IN.x1 - 0.03, IN.x1, IN.yb + 0.3, IN.yf - 0.75, 1.0, 2.05));
        this.board = new THREE.Group();
        g.add(this.board);

        // the art wall: the back wall
        this.wall = new THREE.Group();
        g.add(this.wall);
        this.frameM = new THREE.MeshStandardMaterial({ color: 0x6b4c33, roughness: 0.7 });

        // a sea-glass mobile turning by the window (Ada made one; so will you)
        this.mobile = new THREE.Group();
        this.mobile.position.copy(V(HUT.win.x0 + 0.25, IN.yf - 0.35, F + 2.15));
        g.add(this.mobile);
        const mobGlass = ['#9fd3c1', '#4f8f5a', '#a2643a', '#e6efe9', '#3a5fa8'];
        for (let i = 0; i < 6; i++) {
            const arm = new THREE.Group();
            arm.rotation.y = (i / 6) * Math.PI * 2;
            const str = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.3 + (i % 3) * 0.12, 3), dark);
            const L = 0.3 + (i % 3) * 0.12;
            str.position.set(0.18, -L / 2, 0);
            const bead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), new THREE.MeshStandardMaterial({ color: mobGlass[i % 5], transparent: true, opacity: 0.85, roughness: 0.3, emissive: new THREE.Color(mobGlass[i % 5]).multiplyScalar(0.15) }));
            bead.scale.set(1, 1.3, 0.5);
            bead.position.set(0.18, -L - 0.03, 0);
            arm.add(str, bead);
            this.mobile.add(arm);
        }
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.4, 4), wood);
        bar.rotation.z = Math.PI / 2;
        this.mobile.add(bar);

        this.lit = 0;
        this.artKey = '';
        this.shelfKey = '';
    }

    /** Camera shots in the workshop. */
    shotFor(name) {
        const S = {
            bench: [V(IN.x0 + 1.1, IN.yb + 0.35, F + 1.6), V(HUT.win.x0 + 0.7, IN.yf + 0.6, F + 1.05)],
            window: [V(HUT.win.x0 + 0.95, IN.yf - 0.75, F + 1.45), V(HUT.win.x0 + 2.6, IN.yf + 18, F + 0.7)],
            shelf: [V(HUT.x + 0.9, HUT.y + 0.1, F + 1.5), V(IN.x0, HUT.y - 0.2, F + 1.35)],
            board: [V(HUT.x - 1.0, HUT.y + 0.2, F + 1.5), V(IN.x1, HUT.y - 0.3, F + 1.5)],
            wall: [V(HUT.x, IN.yf - 0.2, F + 1.55), V(HUT.x, IN.yb, F + 1.5)],
        };
        const [pos, look] = S[name] || S.bench;
        return { pos, look };
    }

    /** Rebuild the shelves, the board and the art wall from G (cheap; done when you come home and after crafting). */
    refresh(G) {
        this.refreshShelf(G);
        this.refreshBoard(G);
        this.refreshArt(G);
        // sea glass in the jar: one bead per piece you hold, up to 30
        const glass = FINDS.filter((f) => f.kind === 'glass');
        const beads = [];
        for (const f of glass) for (let i = 0; i < (G.bag[f.id] || 0); i++) beads.push(f);
        this.jarGlass.clear();
        beads.slice(0, 30).forEach((f, i) => {
            const m = findMesh(f.id);
            m.scale.setScalar(1.4);
            const a = i * 2.4, rr = 0.035 * Math.sqrt((i % 6) / 6);
            m.position.set(Math.cos(a) * rr, Math.floor(i / 6) * 0.025, Math.sin(a) * rr);
            m.rotation.set(i, i * 2, 0);
            this.jarGlass.add(m);
        });
    }

    refreshShelf(G) {
        const have = FINDS.filter((f) => G.journal[f.id]);
        const key = have.map((f) => f.id).join();
        if (key === this.shelfKey) return;
        this.shelfKey = key;
        this.shelfItems.clear();
        // treasures on the top shelf; the rest in journal order below
        const top = have.filter((f) => f.kind === 'treasure');
        const rest = have.filter((f) => f.kind !== 'treasure');
        const rows = [rest.slice(0, 16), rest.slice(16, 32), top];
        const len = (IN.yf - 0.55) - (IN.yb + 0.25);
        rows.forEach((row, ri) => {
            row.forEach((f, i) => {
                const m = findMesh(f.id);
                const s = f.id === 'glassfloat' ? 1.4 : f.id === 'driftwood' ? 1.3 : f.id === 'bottle' ? 2.2 : 3;
                m.scale.setScalar(s);
                const y = IN.yb + 0.35 + ((i + 0.5) / Math.max(10, row.length)) * (len - 0.15);
                const box = new THREE.Box3().setFromObject(m);
                m.position.set(IN.x0 + 0.14, F + this.shelfH[ri] - box.min.y, -y);
                m.rotation.y = i * 1.3;
                this.shelfItems.add(m);
            });
        });
    }

    refreshBoard(G) {
        this.board.clear();
        const cards = CREATURES.filter((c) => G.journal[c.id]).map((c) => ({ id: c.id, kind: 'sketch' }));
        for (let i = 0; i < G.letters; i++) cards.push({ id: 'letter' + i, kind: 'letter' });
        const cols = 4;
        cards.forEach((c, i) => {
            const tex = canvasTex(128, 160, (g, w, h, redraw) => {
                g.fillStyle = c.kind === 'letter' ? '#efe4c8' : '#f6f0e2';
                g.fillRect(0, 0, w, h);
                if (c.kind === 'letter') {
                    g.strokeStyle = 'rgba(60, 50, 90, 0.55)';
                    for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(14, 22 + k * 14); g.lineTo(w - 14 - (k % 3) * 8, 22 + k * 14); g.stroke(); }
                } else {
                    const im = icon(c.id, redraw);
                    if (ready(im)) g.drawImage(im, 8, 14, w - 16, w - 16);
                    else { g.fillStyle = colorOf(c.id); g.beginPath(); g.arc(w / 2, 70, 30, 0, 7); g.fill(); }
                }
            });
            const card = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.25), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
            const row = Math.floor(i / cols), col = i % cols;
            card.position.copy(V(IN.x1 - 0.035, IN.yb + 0.5 + col * 0.42 + (row % 2) * 0.08, F + 1.85 - row * 0.3));
            card.rotation.y = -Math.PI / 2;
            card.rotation.z = ((i * 37) % 11 - 5) * 0.012;
            const pin = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), new THREE.MeshStandardMaterial({ color: 0xb5523b }));
            pin.position.set(0, 0.1, 0.005);
            card.add(pin);
            this.board.add(card);
        });
    }

    refreshArt(G) {
        const key = G.pieces.map((p) => p.n + p.title + p.parts.length).join('|');
        if (key === this.artKey) return;
        this.artKey = key;
        this.wall.clear();
        const show = G.pieces.slice(-6);
        const W = IN.x1 - IN.x0;
        show.forEach((pc, i) => {
            const tex = canvasTex(384, 288, (g, w, h, redraw) => drawPiece(g, pc, w, h, redraw));
            const row = i < 3 ? 0 : 1, col = i % 3;
            const fw = 0.86, fh = 0.645;
            const frame = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.06, fh + 0.06, 0.03), this.frameM);
            const art = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
            art.position.z = 0.017;
            frame.add(art);
            frame.position.copy(V(IN.x0 + (W * (col + 0.5)) / 3, IN.yb + 0.02, F + (row ? 0.95 : 1.75)));
            frame.rotation.z = ((i * 13) % 5 - 2) * 0.01;
            this.wall.add(frame);
        });
        const last = G.pieces[G.pieces.length - 1];
        this.benchPiece.visible = !!last;
        if (last) {
            this.benchPiece.material.map?.dispose();
            this.benchPiece.material.map = canvasTex(256, 192, (g, w, h, redraw) => drawPiece(g, last, w, h, redraw));
            this.benchPiece.material.needsUpdate = true;
        }
    }

    frame(G, dt, time, inside) {
        const goal = inside ? 1 : 0;
        this.lit += (goal - this.lit) * Math.min(1, dt * 2);
        const flick = 1 + Math.sin(time * 11) * 0.03 + Math.sin(time * 23.7) * 0.02;
        this.lamp.intensity = this.lit * 5.5 * flick;
        this.stoveLight.intensity = this.lit * 2.2 * (1 + Math.sin(time * 7.3) * 0.12 + Math.sin(time * 17) * 0.06);
        this.lamp.visible = this.stoveLight.visible = this.lit > 0.01;
        this.fire.material.color.setRGB(1, 0.45 + Math.sin(time * 9) * 0.06, 0.15);
        this.mobile.rotation.y = Math.sin(time * 0.21) * 1.2;
        this.lanternGlass.material.color.setRGB(1, 0.82, 0.54).multiplyScalar(0.4 + this.lit * 0.6);
    }
}
