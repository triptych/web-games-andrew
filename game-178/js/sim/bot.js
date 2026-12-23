import {canDo} from './game.js';
export function nextTask(g){
    const ok=id=>!canDo(g,id);
    const [veg,berries]=g.stock;
    // Stars first, then an evening catnap and quiet pursuits until dawn.
    if(g.clock>=240 && g.clock<280 && g.active!==15) return 15;
    if(g.clock>=280 && g.clock<425) return g.active===10 ? 8 : 10;
    if(g.energy<32) return 10;
    if(g.food<46){
        if(g.guest && ok(17)) return 17;
        if(ok(4)) return 4;
        if(ok(6)) return 6;
        return berries ? 7 : 11;
    }
    if(g.joy<56) return g.guest ? 18 : 9;
    if(g.energy<53 && berries) return g.guest ? 16 : 5;
    // A visit always holds tea, a picnic and a duet. In between, Linnea keeps Mira company.
    if(g.guest && g.together<3 && !tasksTogether.includes(g.active)){
        const id=tasksTogether[g.together];
        if(ok(id)) return id;
    }
    const routine=[0,1,2,13,3,8,9,19,12,0,6,1,14,11,3,2];
    const id=routine[g.cursor++ % routine.length];
    if(id===6 && veg>=berries && ok(4)) return 4;
    return ok(id) ? id : id===19 ? 9 : 1;
}
const tasksTogether=[16,17,18];
