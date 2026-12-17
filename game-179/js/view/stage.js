// The renderer and the retro pixel pipeline. One WebGL canvas; the orbit view and the surface view
// each own a scene and a camera and take turns drawing into it.
//
// The "Quake" look: the canvas backing store is a fraction of the screen (about 360 lines tall in
// Retro mode) and CSS scales it up with image-rendering: pixelated. Textures use nearest
// filtering. Crisp mode renders at the device's resolution (capped).

import * as THREE from 'three';

export class Stage {
    constructor(canvas) {
        this.canvas = canvas;
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.setClearColor(0x05060a);
        this.renderer.autoClear = false;
        this.mode = 'retro';            // retro | crisp
        this.w = 0; this.h = 0;
        const onResize = () => this.resize(true);
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
        this.resize(true);
    }

    setMode(mode) { this.mode = mode; this.resize(true); }

    /** Size the canvas in px from visualViewport (never 100vh: phones' visible area is shorter). */
    resize(force = false) {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        if (!force && w === this.w && h === this.h) return false;
        this.w = w; this.h = h;
        const dpr = window.devicePixelRatio || 1;
        const ratio = this.mode === 'retro' ? Math.min(1, Math.max(0.2, 380 / h)) : Math.min(dpr, 1.75);
        this.renderer.setPixelRatio(ratio);
        this.renderer.setSize(w, h, true);
        this.canvas.classList.toggle('pixelated', this.mode === 'retro');
        return true;
    }

    get aspect() { return this.w / this.h; }

    begin() { this.renderer.clear(true, true, true); }
    draw(scene, camera) { this.renderer.render(scene, camera); }
    clearDepth() { this.renderer.clearDepth(); }
}

/** Load a texture for the retro look: nearest magnification, sRGB, repeating. */
const texCache = new Map();
const loader = new THREE.TextureLoader();
export function retroTexture(url, { repeat = true, nearest = true } = {}) {
    const key = url + repeat + nearest;
    if (texCache.has(key)) return texCache.get(key);
    const t = loader.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; }
    t.anisotropy = 1;
    texCache.set(key, t);
    return t;
}
