export function nextTask(g){
    const [veg,berries,wood]=g.stock, fuel=wood || g.owned.includes(2);
    // An evening catnap, then quiet pursuits until dawn.
    if(g.clock>=280 && g.clock<425) return g.active===10 ? 8 : 10;
    if(g.energy<32) return 10;
    if(g.food<46){
        if(fuel && veg>=2) return 4;
        if(fuel && berries>=3) return 6;
        return berries ? 7 : 11;
    }
    if(g.joy<56) return 9;
    if(g.energy<53 && berries) return 5;
    const routine=[0,1,2,3,8,9,1,0,6,11,3,2];
    const id=routine[g.cursor++ % routine.length];
    return id===6 && (berries<3 || !fuel) ? 1 : id;
}
