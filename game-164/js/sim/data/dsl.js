// StoryCrafter — the little helpers every tale file is written with. Pure.
//   V(if, say, act, extra)  a variant told when `if` holds      D(say, act, extra)  the default variant
//   S(key, label, kinds)    a space on the page
//   Q(id, goal, need, give, extra)  a secret quest           M(...)  a main quest (restores a spark of magic)
//   E(id, name, tags, art, says)    an Element (sticker)
export const V = (cond, say, act = 'tell', x = {}) => ({ if: cond, say, act, ...x });
export const D = (say, act = 'tell', x = {}) => ({ say, act, ...x });
export const S = (k, label, kinds) => ({ k, label, kinds });
export const Q = (id, goal, need, give = [], x = {}) => ({ id, goal, need, give, main: false, pages: [], ...x });
export const M = (id, goal, need, give = [], x = {}) => Q(id, goal, need, give, { main: true, ...x });
export const E = (id, name, tags, art, says = '') => ({ id, name, tags: tags.split(' '), art, says });
