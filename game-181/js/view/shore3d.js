// The sand and the sea. Two grids that follow the camera, dense near it and stretched out to the horizon; their
// shaders do all the work. Heights come from shaders.js (the sim's own formulas), so the edge of the water you
// see is the edge the sim tests your feet against.
//
// Sea: crests come in from the open water in step with the swash clock, steepen and break where the water is
// too shallow to hold them, and run up the sand as a thin sheet that slides back. Colour: sky reflection with
// Fresnel, sun glint, a body colour that goes from clear over the sand to turquoise to deep blue-green with
// depth, light through the backs of the crests, and foam where the waves have broken.
// Sand: dry, damp, glossy where the water has just left, a lacy line where each wave stopped, caustics under
// the shallows, ripples, the wrack line, dune grass, and headlands at both ends.

import * as THREE from 'three';
import { COMMON } from './shaders.js';

const GROUND_VIS = /* glsl */`
float groundVis(vec2 p) {
    float g = groundSim(p);
    // headlands close both ends of the bay
    float d = max(-6.0 - p.x, p.x - (BEACH_LEN + 10.0));
    if (d > -12.0) {
        float n = texture2D(uNoise, p * 0.006).r;
        float k = smoothstep(0.0, 34.0, d + n * 8.0);
        float out_ = smoothstep(110.0, 25.0, p.y + n * 40.0);
        g = mix(g, max(g, 1.5 + n * 16.0 + d * 0.32 - max(0.0, p.y - 30.0) * 0.12), k * out_);
    }
    // the dunes behind the beach: hummocks of marram
    if (p.y < DUNE_TOE - 1.5) {
        float m = smoothstep(DUNE_TOE - 1.5, DUNE_TOE - 9.0, p.y) * smoothstep(4.5, 10.0, length((p - vec2(HUT_X, HUT_Y)) * vec2(0.8, 1.0)));
        g += (texture2D(uNoise, p * 0.021).g - 0.5) * 3.0 * m + (texture2D(uNoise, p * 0.05).b - 0.5) * 0.8 * m;
    }
    return g;
}
`;

// cubic stretch: fine spacing in the middle, coarse at the ends
const stretch = (u, near, far) => near * u + (far - near) * u * u * u * Math.abs(u) * Math.abs(u);

function makeGrid(nx, ny, mapX, mapY) {
    const pos = new Float32Array((nx + 1) * (ny + 1) * 3);
    let k = 0;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        pos[k++] = mapX(-1 + (2 * i) / nx);
        pos[k++] = 0;
        pos[k++] = mapY(j / ny);
    }
    const idx = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
        // world z = -y, so wind the triangles to face +h after the flip
        idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx);
    return g;
}

export class Shore {
    constructor(scene, U, { quality = 1 } = {}) {
        this.U = U;
        U.uOrigin = U.uOrigin || { value: new THREE.Vector2() };
        U.uWetY = { value: -10 };
        U.uWrackY = { value: -13 };
        U.uRipples = U.uRipples || { value: null };
        const q = quality;

        // ---------------------------------------------------------------- sand
        const sandGeo = makeGrid(Math.round(180 * q), Math.round(150 * q),
            (u) => stretch(u, 70, 1100),
            (v) => { const w = v * 2 - 1; return stretch(w, 55, 130) + 10; });
        this.sandMat = new THREE.ShaderMaterial({
            uniforms: U,
            vertexShader: COMMON + GROUND_VIS + /* glsl */`
                uniform vec2 uOrigin;
                varying vec2 vP;
                varying vec3 vWorld;
                varying float vH;
                void main() {
                    vec2 p = uOrigin + position.xz;
                    float h = groundVis(p);
                    vP = p; vH = h;
                    vec4 w = modelMatrix * vec4(p.x, h, -p.y, 1.0);
                    vWorld = w.xyz;
                    gl_Position = projectionMatrix * viewMatrix * w;
                }`,
            fragmentShader: COMMON + GROUND_VIS + /* glsl */`
                uniform float uWetY;
                uniform float uWrackY;
                varying vec2 vP;
                varying vec3 vWorld;
                varying float vH;
                void main() {
                    vec2 p = vP;
                    float dist = length(uCam - vWorld);
                    // the slope, for the normal
                    float e = 0.3;
                    float gx = groundVis(p + vec2(e, 0.0)) - groundVis(p - vec2(e, 0.0));
                    float gy = groundVis(p + vec2(0.0, e)) - groundVis(p - vec2(0.0, e));
                    vec3 n = normalize(vec3(-gx / (2.0 * e), 1.0, gy / (2.0 * e)));
                    float steep = 1.0 - n.y;

                    // ---- where the sea is
                    float wl = waterlineY(uSea);
                    vec4 sw = swash(p.x, uTime);
                    float run = sw.w;
                    float r = wl - p.y;                                  // m landward of the still line
                    float prevMax = RUNUP * waveAmp(sw.x - 1.0);
                    float thisMax = sw.y >= RISE ? RUNUP * sw.z : run;
                    float reach = max(prevMax, thisMax);
                    float under = step(r, run);                          // covered by water now
                    float justLeft = (1.0 - under) * smoothstep(reach + 0.2, run, r);
                    float damp = smoothstep(wl - uWetY + 0.6, RUNUP * 0.45, r);  // within the tide's recent reach
                    float below = step(r, 0.0);                          // below the still line: always soaked

                    // ---- colour
                    float fine = texture2D(uNoise, p * 1.7).a;
                    float mid = texture2D(uNoise, p * 0.23).b;
                    float big = texture2D(uNoise, p * 0.031).g;
                    vec3 dry = mix(vec3(0.80, 0.69, 0.52), vec3(0.88, 0.79, 0.63), big) * (0.92 + 0.16 * fine);
                    dry = mix(dry, dry * vec3(0.93, 0.9, 0.86), smoothstep(0.55, 0.75, mid) * 0.5);
                    vec3 wet = dry * vec3(0.56, 0.52, 0.47);
                    float wetness = max(max(damp * 0.55, justLeft), max(under, below));
                    vec3 col = mix(dry, wet, wetness);
                    // the dunes: marram grass over the sand
                    float grass = smoothstep(DUNE_TOE - 1.0, DUNE_TOE - 6.0, p.y + (mid - 0.5) * 3.0);
                    vec3 marram = mix(vec3(0.52, 0.55, 0.33), vec3(0.70, 0.66, 0.42), fine);
                    col = mix(col, marram, grass * smoothstep(0.25, 0.65, texture2D(uNoise, p * 0.4).r + grass * 0.3));
                    // headland rock and turf
                    float rock = smoothstep(0.25, 0.55, steep) * step(DUNE_TOE, p.y);
                    float hl = smoothstep(0.0, 6.0, max(-6.0 - p.x, p.x - (BEACH_LEN + 10.0)));
                    col = mix(col, mix(vec3(0.36, 0.34, 0.31), vec3(0.5, 0.48, 0.44), fine), max(rock, hl * smoothstep(0.08, 0.3, steep)));
                    col = mix(col, vec3(0.38, 0.47, 0.28) * (0.8 + 0.3 * fine), hl * (1.0 - smoothstep(0.1, 0.32, steep)) * step(vH, 40.0) * smoothstep(3.0, 6.0, vH));
                    // the wrack line: dried weed and bits
                    float wr = exp(-pow((p.y - uWrackY - (mid - 0.5) * 1.6) / 0.45, 2.0));
                    float bits = smoothstep(0.7, 0.76, texture2D(uNoise, p * vec2(1.3, 3.4)).r * 0.6 + texture2D(uNoise, p * 4.1).a * 0.5);
                    col = mix(col, vec3(0.30, 0.27, 0.17), wr * bits * 0.8);
                    // the lace each wave leaves where it stopped
                    float lace = exp(-pow((r - reach) / 0.07, 2.0)) * smoothstep(0.35, 0.7, texture2D(uNoise, p * vec2(3.0, 1.0)).g) * (1.0 - under);
                    col = mix(col, vec3(0.92, 0.9, 0.86), lace * 0.55);

                    // ---- ripples in the damp sand at low water, wind ripples up top
                    float rip = sin(p.y * 7.0 + p.x * 0.6 + mid * 9.0) * (wetness * (1.0 - under));
                    float wind = sin(p.y * 13.0 - p.x * 2.0 + fine * 4.0) * (1.0 - wetness) * (1.0 - grass);
                    n = normalize(n + vec3(0.0, 0.0, (rip * 0.06 + wind * 0.035)) + vec3((fine - 0.5) * 0.14, 0.0, (mid - 0.5) * 0.08));

                    // ---- light
                    vec3 L = uSunDir;
                    float lam = max(dot(n, L), 0.0);
                    vec3 lit = col * (uSunCol * lam * 0.95 + uAmb * 0.55);
                    // caustics under the shallow water
                    float depthHere = max(0.0, (uSea + 0.02) - vH) * step(r, run);
                    if (depthHere > 0.0) {
                        vec2 cu = p * 0.9;
                        float c1 = texture2D(uNoise, cu + vec2(uTime * 0.05, uTime * 0.03)).g;
                        float c2 = texture2D(uNoise, cu * 1.3 - vec2(uTime * 0.04, -uTime * 0.05)).g;
                        float caus = pow(1.0 - abs(c1 - c2) * 2.2, 6.0);
                        lit += uSunCol * caus * 0.45 * smoothstep(0.0, 0.08, depthHere) * exp(-depthHere * 2.0) * max(L.y, 0.0);
                    }
                    // a wet sheen: sky and sun in the film of water
                    float gloss = max(justLeft * 0.9, (1.0 - under) * below * 0.6);
                    vec3 V = normalize(uCam - vWorld);
                    vec3 R = reflect(-V, normalize(vec3(0.0, 1.0, 0.0) * 0.92 + n * 0.08));
                    float fres = 0.02 + 0.98 * pow(1.0 - max(dot(V, vec3(0.0, 1.0, 0.0)), 0.0), 5.0);
                    // the sky in the film, but not the sun's disc: a sheet that thin is never a mirror
                    lit = mix(lit, min(skyCol(normalize(vec3(R.x, abs(R.y), R.z))), vec3(1.15)), gloss * fres * 0.85);
                    float sparkle = smoothstep(0.62, 0.8, texture2D(uNoise, p * 3.7).a);
                    lit += uSunCol * pow(max(dot(R, L), 0.0), 60.0) * gloss * (0.08 + 0.9 * sparkle);
                    lit = hazeTo(lit, -V, dist);
                    gl_FragColor = vec4(lit, 1.0);
                    #include <tonemapping_fragment>
                    #include <colorspace_fragment>
                }`,
        });
        this.sand = new THREE.Mesh(sandGeo, this.sandMat);
        this.sand.frustumCulled = false;
        scene.add(this.sand);

        // ---------------------------------------------------------------- sea
        const seaGeo = makeGrid(Math.round(200 * q), Math.round(190 * q),
            (u) => stretch(u, 60, 2600),
            (v) => { const w = v * 2 - 1; return w < 0 ? 34 * w : stretch(w, 45, 2600); });
        this.seaMat = new THREE.ShaderMaterial({
            uniforms: U,
            transparent: true,
            vertexShader: COMMON + GROUND_VIS + /* glsl */`
                uniform vec2 uOrigin;
                varying vec2 vP;
                varying vec3 vWorld;
                varying float vH;
                varying float vFoam;
                varying vec3 vN;
                varying float vCrest;
                float chop(vec2 p) {
                    float t = uTime;
                    float h = 0.0;
                    h += sin(dot(p, vec2(0.21, -0.98)) * 1.25 + t * 1.9) * 0.022;
                    h += sin(dot(p, vec2(-0.55, -0.83)) * 1.9 + t * 2.4) * 0.016;
                    h += sin(dot(p, vec2(0.8, -0.6)) * 2.7 + t * 2.9) * 0.011;
                    h += sin(dot(p, vec2(-0.1, -1.0)) * 0.55 + t * 1.2) * 0.035;
                    return h;
                }
                float heightAt(vec2 p, float fade, out float foam, out float crest) {
                    vec4 s = surf(p, uTime, uSea);
                    float g = groundVis(p);
                    float depth = max(0.0, uSea - g);
                    float h = uSea + (s.x + chop(p) * (0.7 + uRough * 1.6) * smoothstep(0.05, 1.5, depth)) * fade;
                    float edge = edgeY(p.x, uTime, uSea);
                    vec4 sw = swash(p.x, uTime);
                    // the sheet running up the sand: a thicker lip on the way up, a thin film sliding back
                    float lip = sw.y < RISE ? 0.06 : 0.03;
                    float film = 0.012 + lip * smoothstep(0.0, 1.8, p.y - edge);
                    h = max(h, g + film);
                    foam = s.y;
                    crest = s.x;
                    return h;
                }
                void main() {
                    vec2 p = uOrigin + position.xz;
                    float dist = length(vec2(p.x, -p.y) - vec2(uCam.x, uCam.z));
                    float fade = 1.0 - smoothstep(250.0, 1400.0, dist);
                    float f0, f1, f2, c0, c1, c2;
                    float e = 0.2 + dist * 0.004;
                    float h = heightAt(p, fade, f0, c0);
                    float hx = heightAt(p + vec2(e, 0.0), fade, f1, c1);
                    float hy = heightAt(p + vec2(0.0, e), fade, f2, c2);
                    vN = normalize(vec3(-(hx - h) / e, 1.0, (hy - h) / e));
                    vFoam = f0; vCrest = c0;
                    vP = p; vH = h;
                    vec4 w = modelMatrix * vec4(p.x, h, -p.y, 1.0);
                    vWorld = w.xyz;
                    gl_Position = projectionMatrix * viewMatrix * w;
                }`,
            fragmentShader: COMMON + GROUND_VIS + /* glsl */`
                uniform sampler2D uRipples;
                varying vec2 vP;
                varying vec3 vWorld;
                varying float vH;
                varying float vFoam;
                varying vec3 vN;
                varying float vCrest;
                void main() {
                    vec2 p = vP;
                    vec4 sw = swash(p.x, uTime);
                    float edge = waterlineY(uSea) - sw.w;
                    // a frilled edge: the front is never a ruler line
                    float frill = (texture2D(uNoise, vec2(p.x * 0.11, uTime * 0.013)).g - 0.5) * 0.45 + (texture2D(uNoise, vec2(p.x * 0.47 + 0.3, uTime * 0.02)).b - 0.5) * 0.14;
                    float into = p.y - edge + frill;
                    if (into < 0.0) discard;
                    float g = groundVis(p);
                    float depth = max(0.0, vH - g);
                    vec3 toCam = uCam - vWorld;
                    float dist = length(toCam);
                    vec3 V = toCam / dist;

                    // fine ripples, two layers drifting shoreward; faded with distance so the far sea doesn't shimmer
                    vec2 uv = vec2(p.x, -p.y);
                    vec3 r1 = texture2D(uRipples, uv * 0.11 + vec2(0.0, uTime * 0.021)).xyz * 2.0 - 1.0;
                    vec3 r2 = texture2D(uRipples, uv * 0.047 + vec2(uTime * 0.008, uTime * 0.013)).xyz * 2.0 - 1.0;
                    float detail = (0.32 + uRough * 0.35) * (1.0 - smoothstep(40.0, 600.0, dist));
                    vec3 rip = vec3(r1.x + r2.x * 0.8, 0.0, r1.y + r2.y * 0.8) * detail;
                    vec3 N = normalize(vN + rip * smoothstep(0.0, 0.15, depth));

                    // reflection
                    float ndv = max(dot(N, V), 0.0);
                    float F = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
                    vec3 R = reflect(-V, N);
                    R.y = abs(R.y);
                    vec3 refl = skyCol(normalize(R));
                    float sunSpec = pow(max(dot(R, uSunDir), 0.0), 900.0) * 14.0 + pow(max(dot(R, uSunDir), 0.0), 90.0) * 0.25;
                    sunSpec *= mix(0.25, 1.0, smoothstep(0.03, 0.4, depth));

                    // the water's own colour by depth, lit by the sky and the sun
                    vec3 shallow = vec3(0.06, 0.48, 0.46);
                    vec3 mid = vec3(0.02, 0.22, 0.30);
                    vec3 deep = vec3(0.006, 0.06, 0.13);
                    float dk = 1.0 - exp(-depth * 0.55);
                    vec3 body = mix(shallow, mid, smoothstep(0.0, 0.6, dk));
                    body = mix(body, deep, smoothstep(0.5, 1.0, dk));
                    vec3 light = uAmb * 0.65 + uSunCol * max(uSunDir.y, 0.05) * 0.55;
                    body *= light;
                    // light through the thin top of a crest
                    float thin = smoothstep(0.04, 0.32, vCrest) * smoothstep(0.1, 1.5, depth);
                    float back = pow(max(dot(-V, uSunDir) * 0.5 + 0.5, 0.0), 3.0) + 0.25 * max(dot(N, uSunDir), 0.0);
                    body += vec3(0.10, 0.55, 0.45) * uSunCol * thin * back * 0.55;

                    // how much of the sand shows through: clear in the shallows
                    float aT = 1.0 - exp(-depth * 3.2);
                    aT = max(aT, smoothstep(30.0, 200.0, dist));

                    // foam: the broken crests, the lip running up the sand, the sheet sliding back in streaks
                    vec2 fu = p * vec2(0.9, 1.6) + vec2(0.0, -sw.w * 0.6);
                    float n1 = texture2D(uNoise, fu * 0.7).b;
                    float n2 = texture2D(uNoise, fu * 2.1 + uTime * 0.05).a;
                    float laceN = n1 * 0.6 + n2 * 0.55;
                    // the sheet: foamy just behind the running front, lacy patches further back, mostly clear water
                    float up = sw.y < RISE ? 1.0 : 1.0 - smoothstep(RISE, 0.75, sw.y);
                    float nearFront = 1.0 - smoothstep(0.0, 1.2 + up * 1.4, into);
                    float swashSheet = (nearFront * (0.5 + 0.4 * up) + 0.25 * up) * (1.0 - smoothstep(0.0, 3.0, p.y - waterlineY(uSea)));
                    swashSheet *= smoothstep(0.62, 0.95, laceN + nearFront * 0.25);
                    float lip = (1.0 - smoothstep(0.0, 0.5 + n1 * 0.5, into)) * (sw.y < RISE + 0.08 ? 1.0 : 0.55);
                    float surfF = vFoam * smoothstep(0.5 - vFoam * 0.22, 0.95, laceN + vFoam * 0.18) * (0.75 + 0.25 * n2);
                    // a breaker never breaks all along the beach at once: each wave peels in sections
                    float ph = swashPh(p.x, uTime) - (p.y - waterlineY(uSea)) / (PERIOD * SURF_C);
                    float sect = smoothstep(0.3, 0.68, texture2D(uNoise, vec2(p.x * 0.019, floor(ph) * 0.173)).r);
                    surfF *= mix(0.15, 1.0, sect);
                    float caps = uRough * smoothstep(0.08, 0.2, vCrest) * smoothstep(0.62, 0.8, laceN) * step(2.0, depth);
                    float foam = clamp(max(max(lip * 0.95, swashSheet), max(surfF, caps * 0.7)), 0.0, 1.0);
                    foam *= 1.0 - smoothstep(150.0, 700.0, dist) * 0.8;
                    vec3 foamCol = vec3(0.96, 0.97, 0.96) * (uSunCol * (max(dot(N, uSunDir), 0.0) * 0.6 + 0.25) + uAmb * 0.75);

                    vec3 col = body * aT * (1.0 - F) + refl * F + uSunCol * sunSpec;
                    float alpha = 1.0 - (1.0 - aT) * (1.0 - F);
                    col = col / max(alpha, 0.001);
                    col = mix(col, foamCol, foam);
                    alpha = max(alpha, foam * 0.95);
                    alpha = max(alpha, clamp(sunSpec, 0.0, 1.0));
                    // the very edge fades in, so the sheet has no hard line
                    alpha *= smoothstep(0.0, 0.07, into);
                    col = hazeTo(col, -V, dist);
                    gl_FragColor = vec4(col, alpha);
                    #include <tonemapping_fragment>
                    #include <colorspace_fragment>
                }`,
        });
        this.sea = new THREE.Mesh(seaGeo, this.seaMat);
        this.sea.frustumCulled = false;
        this.sea.renderOrder = 5;
        scene.add(this.sea);
    }

    /** Follow the camera target: the grids are centred on it, snapped so the sand doesn't swim. */
    follow(x, y) {
        const s = 2;
        this.U.uOrigin.value.set(Math.round(x / s) * s, Math.round(y / s) * s);
    }
}
