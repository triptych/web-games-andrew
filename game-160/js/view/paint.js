// Painted surfaces: the fal-painted ground layers and detail maps (assets/tex/), the terrain splat shader, and the
// shared material every code-made model uses (wind sway, a dither fade by the camera, triplanar detail).
// Each texture starts as a small canvas made in code and is swapped for the painted JPEG when it arrives, so a missing
// file only makes the world plainer, never black.
import * as THREE from 'three';

// ground layers keep their colour; the detail maps are grey, three to a file (see dev/tex/make.py)
const FILES = {
    grass: ['grass.jpg', 0x86b456], forest: ['forest.jpg', 0x4a4a2e], dirt: ['dirt.jpg', 0xc09060],
    sand: ['sand.jpg', 0xeedcae], rock: ['rock.jpg', 0x7e7e78], detailA: ['detail-a.jpg', null], detailB: ['detail-b.jpg', null],
};

/** Detail materials for part({ m }): [id, which map (0 = detail-a, 1 = detail-b), channel, world scale]. */
export const DETAIL = { bark: 1, leaf: 2, wood: 3, stone: 4, shingle: 5, rock: 6 };

let T = null;
/** The shared texture set: T.u[name] is a uniform whose value is swapped to the painted texture once it loads. */
export function textures(renderer, { cheap = false } = {}) {
    if (T) return T;
    T = { u: {}, cheap, loaded: 0, failed: [] };
    const aniso = Math.min(cheap ? 1 : 8, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
    const setup = (t, colour) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = aniso;
        t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.needsUpdate = true;
        return t;
    };
    for (const [key, [file, col]] of Object.entries(FILES)) {
        const colour = col !== null;
        T.u[key] = { value: setup(new THREE.CanvasTexture(fallback(col, key)), colour) };
        if (typeof Image === 'undefined') continue;
        const img = new Image();
        img.onload = () => {
            const old = T.u[key].value;
            T.u[key].value = setup(new THREE.Texture(img), colour);
            old.dispose();
            T.loaded++;
        };
        img.onerror = () => T.failed.push(file);
        img.src = 'assets/tex/' + file;
    }
    return T;
}

/** A 64 px stand-in: soft value noise around the layer's colour, or around 0.5 in every channel for a detail map. */
function fallback(col, key) {
    const S = 64, c = document.createElement('canvas');
    c.width = c.height = S;
    const x = c.getContext('2d'), img = x.createImageData(S, S);
    const base = col === null ? [128, 128, 128] : [(col >> 16) & 255, (col >> 8) & 255, col & 255];
    let seed = key.length * 977;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const g = Array.from({ length: 9 * 9 * 3 }, rnd);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const fx = (i / S) * 8, fy = (j / S) * 8, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
        for (let ch = 0; ch < 3; ch++) {
            const at = (a, b) => g[(((b % 8) * 9) + (a % 8)) * 3 + ch];
            const v = (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty;
            const n = (v - 0.5) * (col === null ? 90 : 34) + (rnd() - 0.5) * 18;
            img.data[(j * S + i) * 4 + ch] = Math.max(0, Math.min(255, base[ch] + n));
        }
        img.data[(j * S + i) * 4 + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return c;
}

const NOISE = `
float hzHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hzNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hzHash(i), hzHash(i + vec2(1.0, 0.0)), f.x), mix(hzHash(i + vec2(0.0, 1.0)), hzHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

/**
 * The ground: five painted layers mixed by a per-vertex `splat` (forest floor, dirt, sand, rock; grass is what's left),
 * with ragged noisy edges between them, a second rotated grass sample so the tiling never shows, and the vertex colour
 * as a tint (biome shade, wet sand, the shade under trees).
 */
export function terrainMaterial(T, uniforms) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    if (T.cheap) m.defines = { HZ_CHEAP: '' };
    m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, { tGrass: T.u.grass, tForest: T.u.forest, tDirt: T.u.dirt, tSand: T.u.sand, tRock: T.u.rock, uTime: uniforms.uTime, uSeaY: uniforms.uSeaY });
        sh.vertexShader = 'attribute vec4 splat;\nvarying vec4 vSplat;\nvarying vec3 vTP;\nvarying vec3 vTN;\nvarying float vN1;\n' + NOISE + sh.vertexShader
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                vSplat = splat;
                vTP = (modelMatrix * vec4(transformed, 1.0)).xyz;
                vTN = normalize(mat3(modelMatrix) * objectNormal);
                vN1 = hzNoise(vTP.xz * 0.06);`);
        // Each layer is only sampled where it shows (most of the valley is one layer), with explicit gradients so the
        // branches don't upset the mip level; the edge noise is moved to the vertices or read off the textures.
        sh.fragmentShader = 'uniform sampler2D tGrass, tForest, tDirt, tSand, tRock;\nuniform float uTime, uSeaY;\nvarying vec4 vSplat;\nvarying vec3 vTP;\nvarying vec3 vTN;\nvarying float vN1;\n' + NOISE + sh.fragmentShader
            .replace('#include <color_fragment>', `
                vec2 q = vTP.xz;
                vec2 qx = dFdx(q), qy = dFdy(q);
                #define SAMP(t, uv, s) textureGrad(t, (uv) * (s), qx * (s), qy * (s)).rgb
                float n1 = vN1;
                vec3 grass = SAMP(tGrass, q, 0.19);
                #ifndef HZ_CHEAP
                    const mat2 ROT = mat2(0.8, -0.6, 0.6, 0.8);
                    grass = mix(grass, textureGrad(tGrass, ROT * q * 0.071, ROT * qx * 0.071, ROT * qy * 0.071).rgb, smoothstep(0.3, 0.7, n1));
                #endif
                // ragged edges: the blend threshold wobbles with the grass's own light and dark, then sharpens
                float gl = dot(grass, vec3(0.3, 0.55, 0.15));
                float jag = (hzNoise(q * 0.5) - 0.5) * 0.55 + (gl - 0.42) * 0.9;
                // (only where layers meet: a layer at full weight stays whole)
                vec4 w = clamp((vSplat - 0.5 + jag * min(vec4(1.0), 5.0 * vSplat * (1.0 - vSplat))) * 3.2 + 0.5, 0.0, 1.0);
                vec3 ground = grass;
                if (w.x > 0.0) ground = mix(ground, mix(SAMP(tForest, q, 0.36), grass * vec3(0.7, 0.8, 0.62), 0.25), w.x);
                if (w.y > 0.0) {
                    vec3 dirt = SAMP(tDirt, q, 0.21);
                    #ifndef HZ_CHEAP
                        dirt = mix(dirt, SAMP(tDirt, q.yx, 0.09), 0.35);
                    #endif
                    ground = mix(ground, dirt, w.y);
                }
                if (w.z > 0.0) {
                    vec3 sand = SAMP(tSand, q, 0.13);
                    #ifndef HZ_CHEAP
                        sand = mix(sand, SAMP(tSand, q + vec2(17.3, 5.1), 0.071), smoothstep(0.3, 0.7, n1));
                    #endif
                    ground = mix(ground, sand, w.z);
                }
                if (w.w > 0.0) {
                    vec3 bw = pow(abs(vTN), vec3(3.0)); bw /= bw.x + bw.y + bw.z;
                    vec3 px = dFdx(vTP) * 0.16, py = dFdy(vTP) * 0.16, P = vTP * 0.16;
                    #ifdef HZ_CHEAP
                        vec3 rock = bw.y > max(bw.x, bw.z) ? textureGrad(tRock, P.xz, px.xz, py.xz).rgb : bw.x > bw.z ? textureGrad(tRock, P.zy, px.zy, py.zy).rgb : textureGrad(tRock, P.xy, px.xy, py.xy).rgb;
                    #else
                        vec3 rock = textureGrad(tRock, P.zy, px.zy, py.zy).rgb * bw.x + textureGrad(tRock, P.xz, px.xz, py.xz).rgb * bw.y + textureGrad(tRock, P.xy, px.xy, py.xy).rgb * bw.z;
                    #endif
                    ground = mix(ground, rock, w.w);
                }
                ground *= 0.88 + 0.24 * n1;
                float foam = 0.0;
                if (w.z > 0.0) {
                    // the tide line: darker wet sand below it and a lacy edge of foam that comes and goes
                    float above = vTP.y - uSeaY;
                    ground *= 1.0 - 0.28 * (1.0 - smoothstep(0.0, 0.5, above)) * w.z;
                    float edge = above - 0.05 - sin(uTime * 0.7 + q.x * 0.21 + q.y * 0.17) * 0.05;
                    foam = (1.0 - smoothstep(0.0, 0.14, abs(edge))) * smoothstep(0.35, 0.7, hzNoise(q * 2.3 + uTime * 0.15)) * w.z;
                    ground = mix(ground, vec3(0.95, 0.97, 0.98), foam * 0.75);
                }
                diffuseColor.rgb *= ground * mix(vColor, vec3(1.0), foam * 0.75);`);
    };
    m.customProgramCacheKey = () => 'hz-terrain' + T.cheap;
    return m;
}

/**
 * The material for every code-made model. Options:
 *   sway   leaves move in the wind above 1.2 units
 *   fade   dither away right in front of the camera, so nothing hides the apprentice
 *   upLit  grass: always lit from above, whichever way a double-sided blade faces
 *   ring   a radius: instances shrink away toward it from uniforms.uFocus (the grass that follows the apprentice)
 *   detail triplanar painted detail by each part's material (part({ m: 'bark' }) and so on); needs textures()
 *   ...    anything else goes to MeshLambertMaterial
 */
export function paintMaterial(uniforms, opts = {}) {
    const { sway = false, fade = false, upLit = false, detail = null, ring = 0, ...matOpts } = opts;
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...matOpts });
    const cheap = !!detail?.cheap;
    m.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = uniforms.uTime;
        sh.uniforms.uFade = uniforms.uFade;
        if (ring) sh.uniforms.uFocus = uniforms.uFocus;
        let vHead = (ring ? 'uniform vec3 uFocus;\n' : '') + 'uniform float uTime;\nvarying float vCamD;\n', fHead = 'uniform float uFade;\nvarying float vCamD;\n';
        let vBody = '', fBody = '';
        if (detail) {
            sh.uniforms.tDetA = detail.u.detailA;
            sh.uniforms.tDetB = detail.u.detailB;
            vHead += 'attribute float tex;\nvarying vec3 vMA;\nvarying vec3 vMB;\nvarying vec3 vDP;\nvarying vec3 vDN;\n';
            fHead += 'uniform sampler2D tDetA;\nuniform sampler2D tDetB;\nvarying vec3 vMA;\nvarying vec3 vMB;\nvarying vec3 vDP;\nvarying vec3 vDN;\n';
            // world-space position and normal (before the sway, so the pattern stays on the leaves)
            vBody = `{
                vec3 wn = objectNormal; vec4 wp = vec4(transformed, 1.0);
                #ifdef USE_INSTANCING
                    wn = mat3(instanceMatrix) * wn; wp = instanceMatrix * wp;
                #endif
                // texels per unit: bark, leaf, wood, stone, shingle, rock
                const float SC[7] = float[7](1.0, 0.8, 0.52, 0.4, 0.22, 0.34, 0.38);
                float t = tex;
                vMA = 1.0 - min(abs(vec3(t) - vec3(1.0, 2.0, 3.0)), 1.0);
                vMB = 1.0 - min(abs(vec3(t) - vec3(4.0, 5.0, 6.0)), 1.0);
                vDN = normalize(mat3(modelMatrix) * wn);
                vDP = (modelMatrix * wp).xyz * SC[int(clamp(t, 0.0, 6.0) + 0.5)];
            }`;
            fBody = cheap
                ? `{
                    vec3 an = abs(vDN);
                    vec2 uvp = an.x > max(an.y, an.z) ? vDP.zy : an.y > an.z ? vDP.xz : vDP.xy;
                    float d = dot(texture2D(tDetA, uvp).rgb, vMA) + dot(texture2D(tDetB, uvp).rgb, vMB) + 0.5 * (1.0 - dot(vMA + vMB, vec3(1.0)));
                    diffuseColor.rgb *= mix(1.0, d * 2.0, 0.75);
                }`
                : `{
                    vec3 bw = pow(abs(vDN), vec3(4.0)); bw /= bw.x + bw.y + bw.z;
                    vec3 a = texture2D(tDetA, vDP.zy).rgb * bw.x + texture2D(tDetA, vDP.xz).rgb * bw.y + texture2D(tDetA, vDP.xy).rgb * bw.z;
                    vec3 b = texture2D(tDetB, vDP.zy).rgb * bw.x + texture2D(tDetB, vDP.xz).rgb * bw.y + texture2D(tDetB, vDP.xy).rgb * bw.z;
                    float d = dot(a, vMA) + dot(b, vMB) + 0.5 * (1.0 - dot(vMA + vMB, vec3(1.0)));
                    diffuseColor.rgb *= mix(1.0, d * 2.0, 0.75);
                }`;
        }
        sh.vertexShader = vHead + sh.vertexShader
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                ${ring ? `
                #ifdef USE_INSTANCING
                    transformed *= 1.0 - smoothstep(${(ring * 0.72).toFixed(1)}, ${ring.toFixed(1)}, distance(instanceMatrix[3].xz, uFocus.xz));
                #endif` : ''}
                ${vBody}
                ${sway ? `
                #ifdef USE_INSTANCING
                    float ph = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.23;
                #else
                    float ph = 0.0;
                #endif
                float sw = max(0.0, position.y - 1.2) * 0.035;
                transformed.x += sin(uTime * 1.3 + ph) * sw;
                transformed.z += cos(uTime * 1.1 + ph * 1.3) * sw * 0.6;` : ''}`)
            .replace('#include <project_vertex>', '#include <project_vertex>\n vCamD = -mvPosition.z;');
        sh.fragmentShader = fHead + sh.fragmentShader
            .replace('void main() {', `void main() {
                ${fade ? `if (uFade > 0.0 && vCamD < uFade) {
                    float dd = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
                    if (dd > (vCamD - uFade * 0.35) / (uFade * 0.65)) discard;
                }` : ''}`)
            .replace('#include <color_fragment>', '#include <color_fragment>\n' + fBody);
        // grass: the back of a double-sided blade would flip its up-normal and go black
        if (upLit) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
    };
    m.customProgramCacheKey = () => `hz-paint${sway}${fade}${upLit}${!!detail}${cheap}${ring}`;
    return m;
}
