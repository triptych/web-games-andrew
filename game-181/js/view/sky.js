// The sky over the beach: colours by the hour and the weather, the sun's path, the dome with its clouds, and
// the lights the ordinary materials use. The sea and the sand read the same uniforms (shared objects), so the
// reflections are of this sky.

import * as THREE from 'three';
import { COMMON } from './shaders.js';

const KEYS = [
    { h: 7.0, zen: '#3f70b2', hor: '#d4d2cc', glow: '#ffcf9a', sun: '#ffe4c0', amb: '#90a2bc', sunI: 1.8 },
    { h: 9.5, zen: '#2d68bd', hor: '#aecbe6', glow: '#ffeccc', sun: '#fff6e8', amb: '#a2b8d2', sunI: 2.7 },
    { h: 13, zen: '#225fba', hor: '#a6c6e6', glow: '#fff2dc', sun: '#ffffff', amb: '#a8bfdA', sunI: 3.0 },
    { h: 15.5, zen: '#2a62ae', hor: '#bccbd8', glow: '#ffe0ae', sun: '#fff0d6', amb: '#a2b2c6', sunI: 2.7 },
    { h: 16.8, zen: '#3a5c9c', hor: '#ecc49a', glow: '#ffb46c', sun: '#ffd398', amb: '#a098aa', sunI: 2.2 },
    { h: 18.0, zen: '#344484', hor: '#f4a46e', glow: '#ff8848', sun: '#ffae6c', amb: '#8c7c98', sunI: 1.5 },
    { h: 18.7, zen: '#272c60', hor: '#ee8662', glow: '#ff683a', sun: '#ff8a50', amb: '#6c6286', sunI: 0.9 },
];
const cache = KEYS.map((k) => ({ ...k, zenC: new THREE.Color(k.zen), horC: new THREE.Color(k.hor), glowC: new THREE.Color(k.glow), sunC: new THREE.Color(k.sun), ambC: new THREE.Color(k.amb) }));
const GREY = new THREE.Color('#9aa3ad'), WHITE = new THREE.Color('#e9edf2');

export const WEATHER_LOOK = {
    clear: { haze: 0.12, cloud: 0.22, rough: 0.0, wind: 0.3 },
    hazy: { haze: 0.75, cloud: 0.3, rough: 0.1, wind: 0.2 },
    breezy: { haze: 0.2, cloud: 0.5, rough: 0.45, wind: 1.0 },
    storm: { haze: 0.4, cloud: 0.72, rough: 1.0, wind: 0.8 },
};

/** Direction to the sun in three.js world space. The sun rises behind you, over the dunes, and sets over the sea. */
export function sunDir(hour, out = new THREE.Vector3()) {
    const az = THREE.MathUtils.degToRad(-150 + ((hour - 6) / 12.5) * 220);   // in the sim's (x, y) plane
    const el = THREE.MathUtils.degToRad(Math.max(-4, 58 * Math.sin((Math.PI * (hour - 6.3)) / 12.3)));
    const c = Math.cos(el);
    return out.set(Math.cos(az) * c, Math.sin(el), -Math.sin(az) * c).normalize();
}

export class Sky {
    constructor(scene, U) {
        this.U = U;
        this.look = { ...WEATHER_LOOK.clear };
        U.uCloud = { value: 0.2 };
        U.uWind = { value: 0.3 };
        const mat = new THREE.ShaderMaterial({
            uniforms: U,
            side: THREE.BackSide,
            depthWrite: false,
            fog: false,
            vertexShader: /* glsl */`
                varying vec3 vDir;
                void main() {
                    vDir = normalize(position);
                    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    gl_Position = vec4(p.xy, p.w * 0.99999, p.w);   // always just inside the far plane
                }`,
            fragmentShader: COMMON + /* glsl */`
                uniform float uCloud;
                uniform float uWind;
                varying vec3 vDir;
                void main() {
                    vec3 d = normalize(vDir);
                    vec3 col = skyCol(d);
                    if (d.y > 0.0) {
                        vec2 uv = d.xz / (d.y + 0.09) * 0.07 + vec2(uTime * 0.0011 * (0.4 + uWind), uTime * 0.0004);
                        vec4 n = texture2D(uNoise, uv);
                        vec4 n2 = texture2D(uNoise, uv * 2.7 + 0.31);
                        float c = n.r * 0.5 + n.g * 0.3 + n2.b * 0.2;
                        float cov = smoothstep(1.0 - uCloud * 0.85, 1.12 - uCloud * 0.5, c);
                        cov *= smoothstep(0.0, 0.12, d.y);
                        float mu = max(dot(d, uSunDir), 0.0);
                        vec3 lit = mix(uHorizon * 1.05 + uSunCol * 0.15, uGlow * 1.2 + uSunCol * 0.3, pow(mu, 4.0));
                        vec3 shade = mix(uZenith, uHorizon, 0.55) * 0.82;
                        vec3 cc = mix(shade, lit, smoothstep(0.35, 0.95, c * 0.6 + mu * 0.5));
                        col = mix(col, cc, cov * 0.85);
                    } else {
                        col = mix(uHorizon, uZenith * 0.5, clamp(-d.y * 4.0, 0.0, 1.0));
                    }
                    gl_FragColor = vec4(col, 1.0);
                    #include <tonemapping_fragment>
                    #include <colorspace_fragment>
                }`,
        });
        this.dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), mat);
        this.dome.renderOrder = -10;
        this.dome.frustumCulled = false;
        scene.add(this.dome);

        this.sun = new THREE.DirectionalLight(0xffffff, 2.5);
        this.sun.target.position.set(0, 0, 0);
        scene.add(this.sun, this.sun.target);
        this.hemi = new THREE.HemisphereLight(0xbfd4ff, 0xc9b38f, 0.9);
        scene.add(this.hemi);
        this.tmp = { a: new THREE.Color(), b: new THREE.Color() };
        this.dir = new THREE.Vector3();
    }

    /** Set everything for this hour and weather. */
    update(hour, weather, camPos, scene) {
        const U = this.U;
        const target = WEATHER_LOOK[weather] || WEATHER_LOOK.clear;
        for (const k in target) this.look[k] += (target[k] - this.look[k]) * 0.05;
        if (!this.primed) { Object.assign(this.look, target); this.primed = true; }
        const L = this.look;
        let i = 0;
        while (i < cache.length - 2 && hour > cache[i + 1].h) i++;
        const a = cache[i], b = cache[i + 1];
        const t = THREE.MathUtils.clamp((hour - a.h) / (b.h - a.h), 0, 1);
        const mix = (ka, out) => out.copy(a[ka]).lerp(b[ka], t);
        mix('zenC', U.uZenith.value); mix('horC', U.uHorizon.value); mix('glowC', U.uGlow.value);
        mix('sunC', U.uSunCol.value); mix('ambC', U.uAmb.value);
        const sunI = a.sunI + (b.sunI - a.sunI) * t;
        // weather greys the sky a little
        const grey = L.cloud > 0.6 ? (L.cloud - 0.6) * 1.6 : 0;
        U.uZenith.value.lerp(GREY, grey * 0.5 + L.haze * 0.25);
        U.uHorizon.value.lerp(WHITE, L.haze * 0.35);
        U.uSunCol.value.multiplyScalar(1 - grey * 0.35);
        U.uHaze.value = L.haze;
        U.uRough.value = L.rough;
        U.uCloud.value = L.cloud;
        U.uWind.value = L.wind;
        sunDir(hour, U.uSunDir.value);

        this.dome.position.copy(camPos);
        this.sun.color.copy(U.uSunCol.value);
        this.sun.intensity = sunI * (1 - grey * 0.4);
        this.sun.position.copy(camPos).addScaledVector(U.uSunDir.value, 50);
        this.sun.target.position.copy(camPos);
        this.hemi.color.copy(U.uZenith.value).lerp(U.uHorizon.value, 0.5);
        this.hemi.groundColor.set(0xc9b38f).multiply(U.uAmb.value);
        this.hemi.intensity = 1.1;
        if (scene.fog) scene.fog.color.copy(U.uHorizon.value);
    }
}
