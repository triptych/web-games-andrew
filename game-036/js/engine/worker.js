/** worker.js — one drawing thread, or the thread that bakes sunlight. See renderer.js. */
import { Scene } from './scene.js';
import { bakeLight } from '../world/bake.js';
import { MAP_N } from './raster.js';

let scene = null, land = null;
self.onmessage = ({ data: m }) => {
    if (m.type === 'scene') { scene = new Scene(m.scene); self.postMessage({ type: 'ready' }); }
    else if (m.type === 'light') scene.land.light.set(m.light);
    else if (m.type === 'frame') {
        const t = performance.now(), n = m.W * (m.y1 - m.y0), buf = m.buf && m.buf.byteLength === n * 4 ? m.buf : new ArrayBuffer(n * 4);
        const tris = scene.draw(m, new Uint32Array(buf));
        self.postMessage({ type: 'band', frame: m.frame, i: m.i, W: m.W, H: m.H, y0: m.y0, y1: m.y1, buf, tris, ms: performance.now() - t }, [buf]);
    } else if (m.type === 'land') land = m.scene;
    else if (m.type === 'bake') { const out = new Uint8Array(MAP_N * MAP_N); bakeLight(land, m.sun, out); self.postMessage({ type: 'baked', out }, [out.buffer]); }
};
