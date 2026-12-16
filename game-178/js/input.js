import {tasks} from './config.js';
export function bind(pause,help,hit,select){
    window.addEventListener('keydown',e=>{
        if(document.querySelector('dialog').open || e.repeat) return;
        if(e.key==='Escape' || e.key.toLowerCase()==='p') pause();
        if(e.code==='Space' && !e.target.closest('button,a')){e.preventDefault();help();}
    });
    const view=document.querySelector('canvas');
    function target(e){
        const r=view.getBoundingClientRect();
        return hit(e.clientX-r.left,e.clientY-r.top);
    }
    view.onpointermove=e=>{
        const value=target(e);
        view.style.cursor=value!==undefined?'pointer':'default';
        view.title=tasks[value]?.name || (value==='Mira'?'Help Mira':value==='Maple'?'Pet Maple':'');
    };
    view.onclick=e=>{
        const who=target(e);
        if(typeof who==='number') select(who);
        if(who==='Mira') help();
        if(who==='Maple') select(9);
    };
}
