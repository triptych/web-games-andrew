// GLSL shared by the sea, the sand and the sky. World space here is the sim's: x along the shore, y out to sea,
// h up. (three.js gets (x, h, -y); see view.js.) The functions below are twins of js/sim/shore.js: the water
// you see touching your feet is the water the sim thinks is touching them.

import { BEACH, SWASH, TIDE } from '../config.js';

const f = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));

/** Where crests travel toward the shore (m/s) and the breaking index (height / depth). */
export const SURF = { c: 2.0, gamma: 0.6, swell: 0.34 };

export const COMMON = /* glsl */ `
#define SLOPE ${f(BEACH.slope)}
#define DUNE_TOE ${f(BEACH.duneToe)}
#define PERIOD ${f(SWASH.period)}
#define RISE ${f(SWASH.rise)}
#define BACK ${f(SWASH.back)}
#define RUNUP ${f(SWASH.runup)}
#define SURF_C ${f(SURF.c)}
#define GAMMA ${f(SURF.gamma)}
#define SWELL ${f(SURF.swell)}
#define BEACH_LEN ${f(BEACH.len)}
#define HUT_X ${f(BEACH.hut.x)}
#define HUT_Y ${f(BEACH.hut.y)}
uniform float uTime;      // the sim's wave clock (G.t)
uniform float uSea;       // sea level now
uniform vec3 uSunDir;     // toward the sun, in three.js world space
uniform vec3 uSunCol;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uAmb;
uniform float uHaze;      // 0 clear .. 1 hazy
uniform float uRough;     // 0 calm .. 1 the morning after a storm
uniform vec3 uCam;        // camera position, three.js world
uniform sampler2D uNoise; // tileable value noise, r g b a = four octaves

// ------------------------------------------------------------- the sand (twin of shore.ground)
float groundSim(vec2 p) {
    float base = -SLOPE * p.y;
    if (p.y >= DUNE_TOE) return base;
    float d = DUNE_TOE - p.y;
    return -SLOPE * DUNE_TOE + d * 0.2 + d * d * 0.012;
}
float waterlineY(float sea) { return -sea / SLOPE; }

// ------------------------------------------------------------- the swash (twin of shore.swash)
float waveAmp(float n) { return 0.74 + 0.26 * sin(n * 2.39996 + 1.3) * cos(n * 0.61); }
float swashS(float p) {
    if (p < RISE) return sin((p / RISE) * 1.5707963);
    float q = (p - RISE) / (1.0 - RISE);
    return 1.0 - (1.0 + BACK) * q * q * (3.0 - 2.0 * q);
}
float swashPh(float x, float t) { return (t + 3.2 * sin(x * 0.019) + x * 0.011) / PERIOD; }
// x: n, y: p, z: amp, w: run (m landward of the still line)
vec4 swash(float x, float t) {
    float ph = swashPh(x, t);
    float n = floor(ph);
    float p = ph - n;
    float amp = waveAmp(n);
    return vec4(n, p, amp, RUNUP * amp * swashS(p));
}
float edgeY(float x, float t, float sea) { return waterlineY(sea) - swash(x, t).w; }

// ------------------------------------------------------------- the surf: crests coming in to become the swash
// Every crest left the open sea in step with the swash clock: the one at the still line now is the wave whose
// run-up starts now. Its height is limited by the depth (it breaks), and broken crests carry foam.
// Returns x: height above sea level, y: foam (0..1), z: how far behind the crest (m), w: crest number
vec4 surf(vec2 p, float t, float sea) {
    float dy = p.y - waterlineY(sea);                 // m out from the still line
    float depth = max(0.0, sea - groundSim(p));
    float phi = swashPh(p.x, t) - dy / (PERIOD * SURF_C);
    float m = floor(phi) + 1.0;                        // the next crest to arrive here
    float q = phi - floor(phi);
    float behind = q * PERIOD * SURF_C;                // the last crest is this far landward
    float ahead = (1.0 - q) * PERIOD * SURF_C;         // the next is this far seaward
    float a0 = waveAmp(m - 1.0), a1 = waveAmp(m);
    float H0 = SWELL * a0 * (1.0 + uRough * 0.7), H1 = SWELL * a1 * (1.0 + uRough * 0.7);
    float lim = GAMMA * depth;
    float h0 = min(H0, lim), h1 = min(H1, lim);
    float broke0 = smoothstep(0.98, 0.7, lim / H0), broke1 = smoothstep(0.98, 0.7, lim / H1);
    // the face (landward of a crest) steepens as it breaks; the back stays long
    float wf = mix(2.6, 0.9, broke1);
    float hb = h0 * exp(-pow(behind / 3.2, 2.0));      // the back of the crest that just passed
    float hf = h1 * exp(-pow(ahead / wf, 2.0));        // the face of the one coming
    float h = hb + hf - 0.18 * (h0 + h1) * smoothstep(0.0, 0.6, depth);
    float foam = broke0 * exp(-behind / 2.2) * smoothstep(0.02, 0.15, depth) + broke1 * exp(-pow(ahead / 0.6, 2.0));
    return vec4(h, clamp(foam, 0.0, 1.0), behind, m);
}

// ------------------------------------------------------------- the sky (the dome and every reflection)
vec3 skyCol(vec3 d) {
    float y = clamp(d.y, -0.05, 1.0);
    float up = max(y, 0.0);
    vec3 col = mix(uHorizon, uZenith, pow(up, 0.5));
    float mu = max(dot(d, uSunDir), 0.0);
    // the warm side of the sky
    float side = pow(mu, 3.0) * pow(1.0 - up, 3.0);
    col = mix(col, uGlow, clamp(side * 0.9, 0.0, 1.0));
    col += uGlow * (pow(mu, 12.0) * 0.45 + pow(mu, 180.0) * 1.6);
    col += uSunCol * smoothstep(0.99955, 0.9998, mu) * 18.0;
    col = mix(col, uHorizon * 1.05, uHaze * pow(1.0 - up, 2.0) * 0.6);
    return col;
}
// atmospheric haze toward the horizon colour, for things far away
vec3 hazeTo(vec3 col, vec3 dir, float dist) {
    float k = 1.0 - exp(-dist * (0.0006 + uHaze * 0.003));
    vec3 hz = skyCol(normalize(vec3(dir.x, max(dir.y, 0.02), dir.z)));
    return mix(col, hz, clamp(k, 0.0, 1.0));
}
float noiseT(vec2 uv) { return texture2D(uNoise, uv).r; }
`;

export const COMMON_SKY_UNIFORMS = ['uTime', 'uSea', 'uSunDir', 'uSunCol', 'uZenith', 'uHorizon', 'uGlow', 'uAmb', 'uHaze', 'uRough', 'uCam', 'uNoise'];

/** Range of the tide, for the meshes that must cover it. */
export const TIDE_RANGE = { lowY: TIDE.amp / BEACH.slope, highY: -TIDE.amp / BEACH.slope };
