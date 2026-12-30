// Turns a scene written as plain text into the runner's list of lines (see ../scene.js).
//
//   @bg class                    a stage direction: bg, cg, music, sfx, show, hide, fx, if, label, goto, end
//   mari.happy: Hello!           a line; n is the narrator, you is the player
//   ? Take a bun >> mari+4       an answer (>> effects are optional) ...
//   > mari.happy: Good!          ... and what follows only if it was picked
// Answers next to each other make one choice; the scene joins up again after the last reply.

export function script(text) {
    const src = text.split('\n').map((s) => s.trim()).filter(Boolean), out = [];
    let n = 0;
    for (let i = 0; i < src.length;) {
        if (src[i][0] !== '?') { out.push(src[i++]); continue; }
        const id = `_c${n++}`, opts = [];
        while (i < src.length && src[i][0] === '?') {
            const [t, fx] = src[i++].slice(1).split('>>').map((s) => s.trim());
            const o = { t, reply: [] };
            if (fx) o.fx = fx;
            while (i < src.length && src[i][0] === '>') o.reply.push(src[i++].slice(1).trim());
            opts.push(o);
        }
        out.push({ choice: opts.map(({ t, fx }, k) => ({ t, ...(fx ? { fx } : {}), go: `${id}_${k}` })) });
        opts.forEach((o, k) => out.push(`@label ${id}_${k}`, ...o.reply, `@goto ${id}_end`));
        out.push(`@label ${id}_end`);
    }
    return out;
}
/** { id: { title, text } } → { id: { title, lines } } */
export const scenes = (o) => Object.fromEntries(Object.entries(o).map(([k, [title, text]]) => [k, { title, lines: script(text) }]));
