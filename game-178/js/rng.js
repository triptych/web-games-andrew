export function random(g){
    g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0;
    return g.seed/4294967296;
}
