/**
 * The preview panel on the right: shows one file at a time.
 *   pictures  fit / actual size, crisp pixels, three backdrops
 *   sounds    a waveform you can click to seek, and the player
 *   models    a three.js turntable (orbit, zoom, the model's first animation)
 *   Markdown  rendered, with repo links opening here; or the source
 *   code/data line-numbered text (JSON pretty-printed), wrap on or off
 *   fonts     a type specimen
 * and for every file: its path, size, owner, whether the Pages deploy ships it,
 * and links to open it raw or on GitHub.
 */
import { fileUrl, githubUrl, deployed, fetchFileText, KINDS, IMAGE_TAGS, AUDIO_TAGS, DOC_TAGS, CODE_TAGS, ON_PAGES } from './data.js';
import { renderMarkdown } from './md.js';
import { esc, fmtBytes, fmtNum, ICON, copy } from './util.js';

const MAX_TEXT = 1.5 * 1024 * 1024;
const MAX_WAVE = 8 * 1024 * 1024;

export function createPreview({ db, linkFor, go }) {
    const panel = document.getElementById('preview');
    const body = document.getElementById('pv-body');
    const title = document.getElementById('pv-title');
    const prevBtn = document.getElementById('pv-prev');
    const nextBtn = document.getElementById('pv-next');
    let current = null;
    let list = [];
    let cleanup = null;
    let token = 0;
    const prefs = loadPrefs();

    function loadPrefs() {
        try { return { fit: true, pixel: false, bg: 'check', wrap: false, ...JSON.parse(localStorage.getItem('navigator.preview') || '{}') }; } catch { return { fit: true, pixel: false, bg: 'check', wrap: false }; }
    }
    function savePrefs() { try { localStorage.setItem('navigator.preview', JSON.stringify(prefs)); } catch { /* storage blocked */ } }

    document.getElementById('pv-close').addEventListener('click', () => go(null));
    document.getElementById('pv-wide').addEventListener('click', () => panel.classList.toggle('wide'));
    prevBtn.addEventListener('click', () => step(-1));
    nextBtn.addEventListener('click', () => step(1));

    // drag the left edge to resize
    const grip = document.getElementById('preview-resize');
    grip.addEventListener('pointerdown', (e) => {
        grip.setPointerCapture(e.pointerId);
        const move = (ev) => {
            const w = Math.max(320, Math.min(window.innerWidth - 360, window.innerWidth - ev.clientX));
            document.documentElement.style.setProperty('--pv', `${w}px`);
            panel.classList.remove('wide');
        };
        const up = () => { grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); };
        grip.addEventListener('pointermove', move);
        grip.addEventListener('pointerup', up);
    });

    function step(d) {
        if (!current || !list.length) return;
        const i = list.indexOf(current);
        const next = list[i + d];
        if (next) go(next.path);
    }

    function setList(files) {
        list = files || [];
        updateNav();
    }
    function updateNav() {
        const i = current ? list.indexOf(current) : -1;
        prevBtn.disabled = i <= 0;
        nextBtn.disabled = i < 0 || i >= list.length - 1;
    }

    function close() {
        if (cleanup) { cleanup(); cleanup = null; }
        current = null;
        token++;
        panel.hidden = true;
        body.innerHTML = '';
    }

    function open(file) {
        if (!file) return close();
        if (current === file && !panel.hidden) return;
        if (cleanup) { cleanup(); cleanup = null; }
        current = file;
        const my = ++token;
        panel.hidden = false;
        title.textContent = file.path;
        title.title = file.path;
        updateNav();
        body.innerHTML = '';
        body.scrollTop = 0;
        const live = () => my === token;
        const r = { image, audio, model, doc, code, data: code, font }[file.kind] || plain;
        r(file, live);
        document.querySelectorAll('.sel').forEach((el) => el.classList.remove('sel'));
        document.querySelectorAll(`[data-open="${CSS.escape(file.path)}"]`).forEach((el) => el.classList.add('sel'));
    }

    /* ── shared bits ─────────────────────────────────────── */

    function links(file, extra = '') {
        const url = fileUrl(file.path);
        return `${extra}<a class="btn" href="${esc(url)}" target="_blank" rel="noopener">${ICON.external}Open raw</a>
            <a class="btn" href="${esc(githubUrl(file.path))}" target="_blank" rel="noopener">${ICON.github}GitHub</a>
            <button class="btn" data-copy="${esc(file.path)}">${ICON.copy}Path</button>`;
    }

    function meta(file, rows = []) {
        const game = db.gameById.get(file.owner);
        const owner = game ? `<a href="#/game/${game.id}">${esc(game.icon)} ${esc(game.title)} (${game.id})</a>` : esc(file.owner);
        const tags = { image: IMAGE_TAGS, audio: AUDIO_TAGS, doc: DOC_TAGS, code: CODE_TAGS }[file.kind];
        const all = [
            ['Size', `${fmtBytes(file.size)} <span class="label">(${fmtNum(file.size)} bytes)</span>`],
            ...rows,
            ['Type', `${esc(KINDS[file.kind].label)}${tags && file.tag ? ` · ${esc(tags[file.tag] || file.tag)}` : ''} · .${esc(file.ext)}`],
            ['Belongs to', owner],
            ['Folder', `<a href="#/files?dir=${encodeURIComponent(file.dir)}">${esc(file.dir || '(repo root)')}/</a>`],
            ['Deployed', deployed(file.path) ? 'Yes, on GitHub Pages' : `No: dev-only${ON_PAGES ? ' (loaded from GitHub)' : ''}`],
        ];
        return `<dl class="pv-meta">${all.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
    }

    function wire(root = body) {
        root.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => copy(b.dataset.copy)));
    }

    /* ── pictures ────────────────────────────────────────── */

    function image(file) {
        const url = fileUrl(file.path);
        const dims = file.w ? `${file.w} × ${file.h} px` : '';
        body.innerHTML = `
            <div class="pv-tools">
                <div class="seg" role="group" aria-label="Zoom">
                    <button data-fit="1" aria-pressed="${prefs.fit}">Fit</button>
                    <button data-fit="0" aria-pressed="${!prefs.fit}">1:1</button>
                </div>
                <div class="seg" role="group" aria-label="Backdrop">
                    <button data-bg="check" aria-pressed="${prefs.bg === 'check'}" title="Checkerboard">▦</button>
                    <button data-bg="dark" aria-pressed="${prefs.bg === 'dark'}" title="Dark">●</button>
                    <button data-bg="light" aria-pressed="${prefs.bg === 'light'}" title="Light">○</button>
                </div>
                <button class="chip" data-pixel aria-pressed="${prefs.pixel}" title="Nearest-neighbour scaling for pixel art">Pixelated</button>
                <span style="flex:1"></span>
                ${links(file)}
            </div>
            <div class="pv-stage ${prefs.fit ? '' : 'actual'} ${prefs.bg === 'check' ? '' : prefs.bg}">
                <img src="${esc(url)}" alt="${esc(file.name)}" class="${prefs.pixel ? 'pixel' : ''}">
            </div>
            ${meta(file, dims ? [['Dimensions', dims]] : [])}`;
        const stage = body.querySelector('.pv-stage');
        const img = stage.querySelector('img');
        img.addEventListener('load', () => {
            if (!file.w && img.naturalWidth) {
                const dd = body.querySelector('.pv-meta dd');
                dd.insertAdjacentHTML('afterend', `<dt>Dimensions</dt><dd>${img.naturalWidth} × ${img.naturalHeight} px</dd>`);
            }
        });
        img.addEventListener('error', () => { stage.innerHTML = '<div class="pv-note">This picture did not load.</div>'; });
        body.querySelectorAll('[data-fit]').forEach((b) => b.addEventListener('click', () => {
            prefs.fit = b.dataset.fit === '1'; savePrefs();
            stage.classList.toggle('actual', !prefs.fit);
            body.querySelectorAll('[data-fit]').forEach((x) => x.setAttribute('aria-pressed', x === b));
        }));
        body.querySelectorAll('[data-bg]').forEach((b) => b.addEventListener('click', () => {
            prefs.bg = b.dataset.bg; savePrefs();
            stage.classList.remove('dark', 'light');
            if (prefs.bg !== 'check') stage.classList.add(prefs.bg);
            body.querySelectorAll('[data-bg]').forEach((x) => x.setAttribute('aria-pressed', x === b));
        }));
        const px = body.querySelector('[data-pixel]');
        px.addEventListener('click', () => {
            prefs.pixel = !prefs.pixel; savePrefs();
            img.classList.toggle('pixel', prefs.pixel);
            px.setAttribute('aria-pressed', prefs.pixel);
        });
        wire();
    }

    /* ── sounds ──────────────────────────────────────────── */

    function audio(file, live) {
        const url = fileUrl(file.path);
        body.innerHTML = `
            <div class="pv-tools"><span style="flex:1"></span>${links(file)}</div>
            <div class="pv-audio">
                <canvas aria-label="Waveform; click to seek"></canvas>
                <audio controls preload="metadata" src="${esc(url)}"></audio>
            </div>
            ${meta(file, [['Length', '<span data-len>…</span>']])}`;
        const el = body.querySelector('audio');
        const canvas = body.querySelector('canvas');
        const len = body.querySelector('[data-len]');
        el.addEventListener('loadedmetadata', () => { len.textContent = isFinite(el.duration) ? `${el.duration.toFixed(2)} s` : 'unknown'; });
        el.addEventListener('error', () => { len.textContent = 'did not load'; });
        let peaks = null;
        let raf = 0;
        const draw = () => {
            const dpr = window.devicePixelRatio || 1;
            const w = canvas.clientWidth;
            const h = canvas.clientHeight;
            if (!w) return;
            canvas.width = w * dpr; canvas.height = h * dpr;
            const g = canvas.getContext('2d');
            g.scale(dpr, dpr);
            const cs = getComputedStyle(document.documentElement);
            const played = el.duration ? el.currentTime / el.duration : 0;
            const bars = Math.floor(w / 3);
            for (let i = 0; i < bars; i++) {
                const p = peaks ? peaks[Math.floor((i / bars) * peaks.length)] : 0.04;
                const bh = Math.max(1.5, p * (h - 12));
                g.fillStyle = i / bars < played ? cs.getPropertyValue('--accent') : cs.getPropertyValue('--line-2');
                g.fillRect(i * 3, (h - bh) / 2, 2, bh);
            }
        };
        const loop = () => { draw(); if (!el.paused) raf = requestAnimationFrame(loop); };
        el.addEventListener('play', () => { cancelAnimationFrame(raf); loop(); });
        el.addEventListener('pause', draw);
        el.addEventListener('seeked', draw);
        canvas.addEventListener('click', (e) => {
            if (!el.duration) return;
            el.currentTime = (e.offsetX / canvas.clientWidth) * el.duration;
            if (el.paused) el.play().catch(() => {});
        });
        const ro = new ResizeObserver(draw);
        ro.observe(canvas);
        if (file.size <= MAX_WAVE) {
            fetch(url).then((r) => r.arrayBuffer()).then((buf) => {
                const AC = window.AudioContext || window.webkitAudioContext;
                const ac = new AC();
                return ac.decodeAudioData(buf).finally(() => ac.close());
            }).then((ab) => {
                if (!live()) return;
                const ch = ab.getChannelData(0);
                const n = 600;
                const block = Math.max(1, Math.floor(ch.length / n));
                peaks = new Float32Array(n);
                let max = 0;
                for (let i = 0; i < n; i++) {
                    let m = 0;
                    for (let j = i * block, e = Math.min(ch.length, j + block); j < e; j += 4) m = Math.max(m, Math.abs(ch[j]));
                    peaks[i] = m; max = Math.max(max, m);
                }
                if (max) for (let i = 0; i < n; i++) peaks[i] /= max;
                draw();
            }).catch(() => { /* undecodable: the flat line stays */ });
        }
        el.play().catch(() => {});
        cleanup = () => { el.pause(); cancelAnimationFrame(raf); ro.disconnect(); };
        wire();
    }

    /* ── 3D models ───────────────────────────────────────── */

    function model(file, live) {
        const url = fileUrl(file.path);
        body.innerHTML = `
            <div class="pv-tools">
                <button class="chip" data-spin aria-pressed="true">Turntable</button>
                <button class="chip" data-wire aria-pressed="false">Wireframe</button>
                <span style="flex:1"></span>${links(file)}
            </div>
            <div class="pv-model"><div class="status">Loading three.js…</div><span class="hint">Drag to orbit · scroll to zoom · right-drag to pan</span></div>
            ${meta(file, [['Contents', '<span data-stats>…</span>']])}`;
        wire();
        const host = body.querySelector('.pv-model');
        const status = host.querySelector('.status');
        const stats = body.querySelector('[data-stats]');
        if (!/\.(glb|gltf)$/i.test(file.name)) { status.textContent = 'Only glTF / GLB models can be previewed.'; stats.textContent = '—'; return; }
        let dead = false;
        cleanup = () => { dead = true; };
        Promise.all([
            import('three'),
            import('three/addons/loaders/GLTFLoader.js'),
            import('three/addons/controls/OrbitControls.js'),
        ]).then(([THREE, { GLTFLoader }, { OrbitControls }]) => {
            if (dead || !live()) return;
            status.textContent = 'Loading model…';
            const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
            renderer.outputColorSpace = THREE.SRGBColorSpace;
            host.prepend(renderer.domElement);
            const scene = new THREE.Scene();
            scene.add(new THREE.HemisphereLight(0xdfeaff, 0x3a3026, 2.2));
            const sun = new THREE.DirectionalLight(0xffffff, 2.4);
            sun.position.set(3, 5, 4);
            scene.add(sun);
            const fill = new THREE.DirectionalLight(0x9fc8ff, 0.8);
            fill.position.set(-4, 2, -3);
            scene.add(fill);
            const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 1000);
            const controls = new OrbitControls(camera, renderer.domElement);
            controls.enableDamping = true;
            controls.autoRotate = true;
            controls.autoRotateSpeed = 1.6;
            const clock = new THREE.Clock();
            let mixer = null;
            let root = null;
            let raf = 0;
            const resize = () => {
                const w = host.clientWidth; const h = host.clientHeight;
                if (!w || !h) return;
                renderer.setSize(w, h, false);
                camera.aspect = w / h;
                camera.updateProjectionMatrix();
            };
            const ro = new ResizeObserver(resize);
            ro.observe(host);
            resize();
            const tick = () => {
                raf = requestAnimationFrame(tick);
                const dt = clock.getDelta();
                if (mixer) mixer.update(dt);
                controls.update();
                renderer.render(scene, camera);
            };
            tick();
            cleanup = () => {
                dead = true;
                cancelAnimationFrame(raf);
                ro.disconnect();
                controls.dispose();
                scene.traverse((o) => {
                    if (o.geometry) o.geometry.dispose();
                    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
                    for (const m of mats) { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); }
                });
                renderer.dispose();
                renderer.forceContextLoss();
            };
            body.querySelector('[data-spin]').addEventListener('click', (e) => {
                controls.autoRotate = !controls.autoRotate;
                e.currentTarget.setAttribute('aria-pressed', controls.autoRotate);
            });
            body.querySelector('[data-wire]').addEventListener('click', (e) => {
                const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
                e.currentTarget.setAttribute('aria-pressed', on);
                root?.traverse((o) => { const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; mats.forEach((m) => { m.wireframe = on; }); });
            });
            new GLTFLoader().load(url, (gltf) => {
                if (dead) return;
                root = gltf.scene;
                scene.add(root);
                const box = new THREE.Box3().setFromObject(root);
                const size = box.getSize(new THREE.Vector3());
                const center = box.getCenter(new THREE.Vector3());
                const radius = Math.max(size.x, size.y, size.z) * 0.5 || 1;
                controls.target.copy(center);
                camera.near = radius / 100; camera.far = radius * 100;
                camera.position.copy(center).add(new THREE.Vector3(radius * 1.6, radius * 0.9, radius * 2.2));
                camera.updateProjectionMatrix();
                let meshes = 0; let tris = 0;
                const mats = new Set(); const texs = new Set();
                root.traverse((o) => {
                    if (!o.isMesh) return;
                    meshes++;
                    const g = o.geometry;
                    tris += g.index ? g.index.count / 3 : (g.attributes.position?.count || 0) / 3;
                    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { mats.add(m); for (const k in m) if (m[k] && m[k].isTexture) texs.add(m[k]); });
                });
                const anims = gltf.animations || [];
                if (anims.length) {
                    mixer = new THREE.AnimationMixer(root);
                    mixer.clipAction(anims[0]).play();
                }
                stats.textContent = `${fmtNum(meshes)} meshes · ${fmtNum(Math.round(tris))} triangles · ${mats.size} materials · ${texs.size} textures · ` +
                    `${anims.length ? `${anims.length} animation${anims.length > 1 ? 's' : ''} (${anims.map((a) => a.name || 'unnamed').slice(0, 6).join(', ')})` : 'no animations'} · ` +
                    `${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)} units`;
                status.remove();
            }, undefined, (err) => {
                status.textContent = `Could not load the model: ${err.message || err}`;
                stats.textContent = '—';
            });
        }).catch((err) => {
            status.textContent = `three.js did not load (${err.message}). The model viewer needs unpkg.com.`;
            stats.textContent = '—';
        });
    }

    /* ── Markdown ────────────────────────────────────────── */

    function doc(file, live) {
        let mode = 'rendered';
        body.innerHTML = `
            <div class="pv-tools">
                <div class="seg" role="group" aria-label="View">
                    <button data-mode="rendered" aria-pressed="true">Rendered</button>
                    <button data-mode="source" aria-pressed="false">Source</button>
                </div>
                <span style="flex:1"></span>${links(file)}
            </div>
            <div data-out><div class="pv-note">Loading…</div></div>
            ${meta(file, file.title ? [['Title', esc(file.title)]] : [])}`;
        wire();
        const out = body.querySelector('[data-out]');
        if (file.size > MAX_TEXT * 2) { out.innerHTML = `<div class="pv-note">This document is ${fmtBytes(file.size)}: open it raw instead.</div>`; return; }
        fetchFileText(file.path).then((text) => {
            if (!live()) return;
            const render = () => {
                if (mode === 'source') { out.innerHTML = ''; out.append(codeBlock(text)); return; }
                out.innerHTML = `<article class="md pv-doc">${renderMarkdown(text, { dir: file.dir, link: linkFor, asset: fileUrl })}</article>`;
            };
            render();
            body.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
                mode = b.dataset.mode;
                body.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', x === b));
                render();
            }));
        }).catch((err) => { if (live()) out.innerHTML = `<div class="pv-note">Could not load: ${esc(err.message)}</div>`; });
    }

    /* ── code and data ───────────────────────────────────── */

    function codeBlock(text) {
        const pre = document.createElement('pre');
        pre.className = `code${prefs.wrap ? ' wrap' : ''}`;
        const lines = text.replace(/\n$/, '').split('\n');
        pre.innerHTML = lines.map((l) => `<span class="l">${esc(l)}</span>`).join('');
        return pre;
    }

    function code(file, live) {
        const isPage = file.ext === 'html' || file.ext === 'htm';
        const game = db.gameById.get(file.owner);
        const play = isPage ? `<a class="btn primary" href="${esc(fileUrl(file.path))}" target="_blank" rel="noopener">${ICON.play}${game && file.path === `${game.id}/index.html` ? 'Play' : 'Open page'}</a>` : '';
        body.innerHTML = `
            <div class="pv-tools">
                <button class="chip" data-wrap aria-pressed="${prefs.wrap}">Wrap lines</button>
                <span class="label" data-lines></span>
                <span style="flex:1"></span>${links(file, play)}
            </div>
            <div data-out style="display:flex;flex-direction:column;min-height:0"><div class="pv-note">Loading…</div></div>
            ${meta(file)}`;
        wire();
        const out = body.querySelector('[data-out]');
        body.querySelector('[data-wrap]').addEventListener('click', (e) => {
            prefs.wrap = !prefs.wrap; savePrefs();
            e.currentTarget.setAttribute('aria-pressed', prefs.wrap);
            out.querySelector('.code')?.classList.toggle('wrap', prefs.wrap);
        });
        if (file.size > MAX_TEXT) {
            out.innerHTML = `<div class="pv-note">This file is ${fmtBytes(file.size)}, too big to show here. <button class="btn" data-force>Show it anyway</button></div>`;
            out.querySelector('[data-force]').addEventListener('click', () => load());
            return;
        }
        load();
        function load() {
            out.innerHTML = '<div class="pv-note">Loading…</div>';
            fetchFileText(file.path).then((text) => {
                if (!live()) return;
                if ((file.ext === 'json' || file.ext === 'webmanifest') && file.size < 600 * 1024) {
                    try { text = JSON.stringify(JSON.parse(text), null, 2); } catch { /* show as is */ }
                }
                out.innerHTML = '';
                out.append(codeBlock(text));
                const n = text.split('\n').length;
                body.querySelector('[data-lines]').textContent = `${fmtNum(n)} lines`;
            }).catch((err) => { if (live()) out.innerHTML = `<div class="pv-note">Could not load: ${esc(err.message)}</div>`; });
        }
    }

    /* ── fonts ───────────────────────────────────────────── */

    function font(file, live) {
        const family = `nav-font-${Math.random().toString(36).slice(2)}`;
        body.innerHTML = `
            <div class="pv-tools"><span style="flex:1"></span>${links(file)}</div>
            <div class="pv-font"><div class="pv-note">Loading…</div></div>
            ${meta(file)}`;
        wire();
        const out = body.querySelector('.pv-font');
        const face = new FontFace(family, `url("${fileUrl(file.path)}")`);
        face.load().then((f) => {
            if (!live()) return;
            document.fonts.add(f);
            out.style.fontFamily = `"${family}"`;
            out.innerHTML = `<div class="big">Aa Bb Cc 123</div>
                <div class="mid">The quick brown fox jumps over the lazy dog.</div>
                <div>ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>abcdefghijklmnopqrstuvwxyz<br>0123456789 !?&amp;@#%()[]{}<br>àéîõü ß æ ø ñ ç — “quotes” …</div>`;
            cleanup = () => document.fonts.delete(f);
        }).catch(() => { if (live()) out.innerHTML = '<div class="pv-note">This font did not load.</div>'; });
    }

    /* ── anything else ───────────────────────────────────── */

    function plain(file) {
        const dl = `<a class="btn primary" href="${esc(fileUrl(file.path))}" download>${ICON.download}Download</a>`;
        const what = file.kind === 'build' ? 'A packaged build. Download it to unzip and run it.' : 'No preview for this kind of file.';
        body.innerHTML = `
            <div class="pv-tools"><span style="flex:1"></span>${links(file, dl)}</div>
            <div class="pv-note">${what}</div>
            ${meta(file)}`;
        wire();
    }

    return { open, close, setList, step, get current() { return current; } };
}
