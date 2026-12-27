// Fewer draw calls for the Lighthouse Arcade: bakes the still parts of a group that share a material into
// one mesh. Only a group's own children are taken, so anything on a pivot of its own goes on moving.

import * as THREE from 'three';

/**
 * Merges the plain meshes directly inside `group`, one mesh to a material.
 * Left alone: instanced meshes, see-through or multi-material ones, anything with a `userData.kind`
 * (the pointer looks for those) and everything in `keep` (what moves, hides or is looked up later).
 */
export function mergeStatic(group, keep = []) {
    const no = new Set(keep.filter(Boolean));
    const sets = new Map();
    for (const m of group.children) {
        if (!m.isMesh || m.isInstancedMesh || no.has(m) || m.children.length || !m.visible || m.userData.kind) continue;
        if (Array.isArray(m.material) || m.material.transparent || m.material.vertexColors || !m.material.visible || m.material.isShaderMaterial) continue;
        if (!sets.has(m.material)) sets.set(m.material, []);
        sets.get(m.material).push(m);
    }
    for (const [mat, list] of sets) {
        if (list.length < 2) continue;
        const parts = list.map((m) => {
            m.updateMatrix();
            const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
            return g.applyMatrix4(m.matrix);
        });
        const out = new THREE.BufferGeometry();
        for (const name of ['position', 'normal', 'uv']) {
            const size = parts[0].attributes[name].itemSize;
            const arr = new Float32Array(parts.reduce((n, g) => n + g.attributes.position.count, 0) * size);
            let o = 0;
            for (const g of parts) {
                arr.set(g.attributes[name].array, o);
                o += g.attributes[name].array.length;
            }
            out.setAttribute(name, new THREE.BufferAttribute(arr, size));
        }
        for (const m of list) {
            group.remove(m);
            m.geometry.dispose();
        }
        group.add(new THREE.Mesh(out, mat));
    }
}
