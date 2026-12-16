import {serialize,deserialize} from './sim/game.js';
import {SAVE_KEY} from './config.js';
export function load(){
    try {return deserialize(localStorage.getItem(SAVE_KEY));} catch {return null;}
}
export function save(g,now){
    try {localStorage.setItem(SAVE_KEY,serialize(g,now));return true;} catch {return false;}
}
