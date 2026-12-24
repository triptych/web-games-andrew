import {tap,chime} from './audio.js';
import {playBells} from './bells.js';
const PANTRY_SIZE=6, GOAL=30, MEMORY_SIZE=4;
const pantry=[1,2,5,6,10,11], memory=[0,3,4,5,7,8,9,15];
const pantryReward=[1,1,0,0], memoryReward=[0,0,0,3];
const rewardNames=['Carrot','Berry','Firewood','Starlight'];
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const names={0:'Watering can',1:'Mushroom basket',2:'Firewood',3:'Broom',4:'Stew',5:'Tea',6:'Pie',
    7:'Book',8:'Maple',9:'Pillow',10:'Carrots',11:'Berries',15:'Cottage'};
const pick=items=>items[Math.floor(Math.random()*items.length)];
const swap=(tiles,a,b)=>{[tiles[a],tiles[b]]=[tiles[b],tiles[a]];};

function matches(tiles){
    const found=new Set();
    const scan=(start,stride)=>{
        let run=0;
        for(let i=1;i<=PANTRY_SIZE;i++){
            if(i<PANTRY_SIZE && tiles[start+i*stride]===tiles[start+run*stride]) continue;
            if(i-run>=3) for(let j=run;j<i;j++) found.add(start+j*stride);
            run=i;
        }
    };
    for(let i=0;i<PANTRY_SIZE;i++){scan(i*PANTRY_SIZE,1);scan(i,PANTRY_SIZE);}
    return found;
}
function canSwap(tiles){
    for(let a=0;a<tiles.length;a++){
        const neighbors=[];
        if(a%PANTRY_SIZE<PANTRY_SIZE-1) neighbors.push(a+1);
        if(a+PANTRY_SIZE<tiles.length) neighbors.push(a+PANTRY_SIZE);
        for(const b of neighbors){
            if(tiles[a]===tiles[b]) continue;
            swap(tiles,a,b);
            const valid=matches(tiles).size>0;
            swap(tiles,a,b);
            if(valid) return true;
        }
    }
    return false;
}
function fillPantry(){
    const tiles=[];
    do {
        tiles.length=0;
        for(let i=0;i<PANTRY_SIZE**2;i++){
            const left=i%PANTRY_SIZE>=2 && tiles[i-1]===tiles[i-2]?tiles[i-1]:null;
            const up=i>=2*PANTRY_SIZE && tiles[i-PANTRY_SIZE]===tiles[i-2*PANTRY_SIZE]?tiles[i-PANTRY_SIZE]:null;
            tiles.push(pick(pantry.filter(item=>item!==left && item!==up)));
        }
    } while(!canSwap(tiles));
    return tiles;
}
function refill(tiles,found){
    for(let x=0;x<PANTRY_SIZE;x++){
        let dest=x+PANTRY_SIZE*(PANTRY_SIZE-1);
        for(let i=dest;i>=0;i-=PANTRY_SIZE){
            if(!found.has(i)){tiles[dest]=tiles[i];dest-=PANTRY_SIZE;}
        }
        for(;dest>=0;dest-=PANTRY_SIZE) tiles[dest]=pick(pantry);
    }
}
function shuffleCards(){
    const cards=[...memory,...memory];
    for(let i=cards.length-1;i>0;i--) swap(cards,i,Math.floor(Math.random()*(i+1)));
    return cards;
}

export function openPuzzles(show,icon,reward){
    const menu=focus=>{
        const article=show('Cottage games',`<p>Take a little break with Mira and Maple.</p>
        <div class="puzzle-menu">
          <button class="task" type="button">${icon(6)}<span><strong>Pantry Match</strong><small>Swap and match pantry treasures.</small></span></button>
          <button class="task" type="button">${icon(8)}<span><strong>Maple's Memory</strong><small>Turn over cards to find matching pairs.</small></span></button>
          <button class="task" type="button">${icon(31)}<span><strong>Moss Bells</strong><small>Ring back the tune Linnea taught Mira.</small></span></button>
        </div>`);
        const buttons=article.querySelectorAll('.task');
        buttons[0].onclick=()=>play(false);
        buttons[1].onclick=()=>play(true);
        buttons[2].onclick=()=>playBells(show,icon,reward,()=>menu(2));
        if(focus!==undefined) buttons[focus].focus();
    };

    function play(isMemory,restart=false){
        const size=isMemory?MEMORY_SIZE:PANTRY_SIZE, goal=isMemory?memory.length:GOAL;
        let tiles=isMemory?shuffleCards():fillPantry(), selected=-1, peek=-1, score=0, turns=0, swapping=false;
        const paired=new Set();
        const prize=isMemory?memoryReward:pantryReward;
        const prizeText=prize.flatMap((n,i)=>n?[`+${n} ${rewardNames[i]}`]:[]).join(', ');
        const title=isMemory?"Maple's Memory":'Pantry Match';
        const rules=isMemory?'Turn over two cards at a time to find all eight pairs.'
            :'Swap two neighboring items to line up three or more. Clear 30 items to tidy the pantry.';
        const article=show(title,`<p class="puzzle-rules">${rules}</p>
        <div class="puzzle-controls"><button type="button" class="green" id="puzzle-back">Games</button>
          <button type="button" class="green" id="puzzle-restart">New round</button></div>
        <p id="puzzle-status" role="status"></p>
        <div id="puzzle-board" class="${isMemory?'memory':'pantry'}" role="group" aria-label="${title} board">
          ${tiles.map((item,i)=>`<button type="button" class="puzzle-tile${isMemory?' face-down':''}" tabindex="${i===0?0:-1}">${isMemory?
            `<span class="card" aria-hidden="true"><span class="card-back">${icon(14)}</span><span class="card-front">${icon(item)}</span></span>`:''}</button>`).join('')}
        </div>`);
        const board=article.querySelector('#puzzle-board');
        const status=article.querySelector('#puzzle-status');
        const cells=[...board.children];
        const reset=article.querySelector('#puzzle-restart');
        const isOpen=()=>board.isConnected && board.closest('dialog').open;
        article.querySelector('#puzzle-back').onclick=()=>menu(isMemory?1:0);
        reset.onclick=()=>play(isMemory,true);

        function render(message=''){
            cells.forEach((cell,i)=>{
                const matched=paired.has(i), faceUp=!isMemory || matched || i===selected || i===peek;
                const item=faceUp?names[tiles[i]]:'Face down';
                if(!isMemory) cell.innerHTML=icon(tiles[i]);
                cell.setAttribute('aria-label',`Row ${Math.floor(i/size)+1}, column ${i%size+1}: ${item}${matched?', matched':''}`);
                if(!isMemory) cell.setAttribute('aria-pressed',i===selected);
                cell.setAttribute('aria-disabled',matched || peek>=0 || swapping || score>=goal);
                cell.classList.toggle('face-down',!faceUp);
                cell.classList.toggle('paired',matched);
            });
            status.textContent=(isMemory?`${score} of ${goal} pairs · ${turns} ${turns===1?'turn':'turns'}`
                :`${Math.min(score,goal)} of ${goal} items cleared`)+(message?` — ${message}`:'');
        }

        function finish(message){
            reward(prize);
            render(`${message} ${prizeText}`);
        }

        function flip(i){
            if(i===selected) return;
            tap();
            if(selected<0){selected=i;render(`Turned over: ${names[tiles[i]]}.`);return;}
            turns++;
            if(tiles[i]===tiles[selected]){
                paired.add(i);paired.add(selected);selected=-1;score++;
                chime();
                if(score===goal) finish('All pairs found!');
                else render('A matching pair!');
            }else{
                peek=i;render(`${names[tiles[selected]]} and ${names[tiles[i]]}: not a pair.`);
                setTimeout(()=>{
                    if(!isOpen()) return;
                    selected=peek=-1;render('Try another pair.');
                },1000);
            }
        }

        async function match(i){
            if(i===selected){selected=-1;render();return;}
            const sameRow=Math.floor(i/size)===Math.floor(selected/size);
            if(selected<0 || !(sameRow && Math.abs(i-selected)===1 || Math.abs(i-selected)===size)){
                selected=i;tap();render('Choose a neighbor to swap.');return;
            }
            swap(tiles,selected,i);
            let found=matches(tiles);
            if(!calm.matches){
                swapping=true;
                cells.forEach(cell=>cell.setAttribute('aria-disabled',true));
                const a=cells[selected], b=cells[i];
                await Promise.all([[a,b],[b,a]].map(([from,to])=>{
                    const offset=`${to.offsetLeft-from.offsetLeft}px ${to.offsetTop-from.offsetTop}px`;
                    const end={translate:offset};
                    const frames=found.size?[{translate:'0px'},end]:[{translate:'0px'},end,{translate:'0px'}];
                    return from.firstElementChild.animate(frames,{duration:found.size?180:320,easing:'ease-in-out'}).finished;
                }));
                if(!isOpen()) return;
                swapping=false;
            }
            if(!found.size){
                swap(tiles,selected,i);selected=-1;
                render('No match. Try another swap.');return;
            }
            selected=-1;
            let cleared=0;
            while(found.size){
                cleared+=found.size;refill(tiles,found);found=matches(tiles);
            }
            score+=cleared;
            chime();
            if(score>=goal){finish('Pantry tidy!');return;}
            if(!canSwap(tiles)){
                tiles=fillPantry();
                render(`Cleared ${cleared}. A fresh board keeps you going.`);
            }else render(`Cleared ${cleared}!`);
        }

        cells.forEach((cell,i)=>{
            cell.onclick=()=>{
                if(cell.getAttribute('aria-disabled')==='true') return;
                if(isMemory) flip(i);
                else match(i);
            };
            cell.onfocus=()=>{cells.forEach(b=>b.tabIndex=b===cell?0:-1);};
            cell.onkeydown=e=>{
                const next={ArrowLeft:i%size>0?i-1:-1,ArrowRight:i%size<size-1?i+1:-1,
                    ArrowUp:i-size,ArrowDown:i+size};
                if(!Object.hasOwn(next,e.key)) return;
                e.preventDefault();cells[next[e.key]]?.focus();
            };
        });
        render();
        if(restart) reset.focus();
        else cells[0].focus({preventScroll:true});
    }
    menu();
}
