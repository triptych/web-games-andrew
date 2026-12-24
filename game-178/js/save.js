import {serialize,deserialize} from './sim/game.js';
import {SAVE_KEY} from './config.js';
export function load(){
    let raw=null;
    try {
        raw=localStorage.getItem(SAVE_KEY);
        return raw && deserialize(raw);
    } catch {
        // A save this version can't read is set aside instead of being overwritten by the new cottage.
        try {if(raw) localStorage.setItem(SAVE_KEY+'.unreadable',raw);} catch {}
        return null;
    }
}
export function save(g,now){
    try {localStorage.setItem(SAVE_KEY,serialize(g,now));return true;} catch {return false;}
}
