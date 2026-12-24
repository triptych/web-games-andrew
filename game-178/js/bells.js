import {note,chime} from './audio.js';
// Moss Bells: Linnea's tune grows by one bell a turn. Ring it back; a slip only plays the same tune again.
const GOAL=7, PRIZE=[0,0,0,5];
const bells=[['Blue bell',523],['Green bell',659],['Gold bell',784],['Rose bell',1047]];
export function playBells(show,icon,reward,back){
    const article=show('Moss Bells',`<p class="puzzle-rules">Watch the bells, then ring them in the same order. The tune grows to ${GOAL} notes.</p>
    <div class="puzzle-controls"><button type="button" class="green" id="puzzle-back">Games</button>
      <button type="button" class="green" id="puzzle-restart">New tune</button></div>
    <p id="puzzle-status" role="status"></p>
    <div id="bell-board" role="group" aria-label="Moss Bells">
      ${bells.map(([name],i)=>`<button type="button" class="bell b${i}" aria-label="${name}">${icon(31)}<small>${i+1}</small></button>`).join('')}
    </div>`);
    const board=article.querySelector('#bell-board'),status=article.querySelector('#puzzle-status'),cells=[...board.children];
    const open=()=>board.isConnected && board.closest('dialog').open;
    const wait=ms=>new Promise(done=>setTimeout(done,ms));
    let tune=[],at=0,listening=false,round=0;
    function ring(i){
        note(bells[i][1]);
        cells[i].classList.remove('ring');void cells[i].offsetWidth;cells[i].classList.add('ring');
        setTimeout(()=>cells[i].classList.remove('ring'),420);
    }
    const lock=on=>{listening=!on;cells.forEach(b=>b.setAttribute('aria-disabled',on));};
    async function play(message,mine){
        lock(true);at=0;status.textContent=message;
        await wait(850);
        for(const i of tune){
            if(!open() || mine!==round) return;
            ring(i);await wait(560);
        }
        if(!open() || mine!==round) return;
        lock(false);status.textContent=`Your turn. ${tune.length} of ${GOAL} notes.`;
    }
    function grow(message){tune.push(Math.floor(Math.random()*bells.length));play(message,round);}
    function start(){round++;tune=[];grow('Listen…');}
    cells.forEach((b,i)=>b.onclick=()=>{
        if(!listening) return;
        ring(i);
        if(tune[at]!==i){play('Not quite. Here it is once more.',round);return;}
        if(++at<tune.length) return;
        if(tune.length<GOAL){grow('Lovely! One more note…');return;}
        lock(true);chime();reward(PRIZE);
        status.textContent='The whole tune! +5 Starlight';
    });
    board.dataset.ready='true';
    article.querySelector('#puzzle-back').onclick=()=>{round++;back();};
    article.querySelector('#puzzle-restart').onclick=start;
    start();
    // For the browser test only: the tune is what a player would have heard.
    board.tune=()=>[listening,...tune];
}
