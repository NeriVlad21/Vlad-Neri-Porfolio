
export function arcade(host,scene,opponent,names){
  const name=opponent==='pixel'?'PIXEL':'VLD-01';
  let cancel=()=>{},difficulty='Normal',wins=0,losses=0;
  const ui=document.createElement('div');
  ui.className='arcade';
  host.replaceChildren(ui);
  function menu(){
    cancel();
    ui.innerHTML='<h2>'+name+' / Arcade</h2><p>Pick a game. Winner gets the last mango.</p><br><div class="game-menu">'+names.map((name,i)=>'<button data-game="'+i+'">'+name+'</button>').join('')+'</div><output></output>';
    ui.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>i===2?window.openGame2048():start(i));
  }
  function original({detail:{type,value}}){
    if(type==='win'||type==='gameover'){
      scene?.react(opponent);
      ui.querySelector('output').textContent=type==='win'?name+': 2048! Are you secretly a CPU?':name+': '+value+' points. Let’s merge again.';
    }
  }
  window.addEventListener('game2048',original);
  function start(i){
    cancel();
    const controller=new AbortController(),signal=controller.signal;
    let timeout,frame,done=false;
    cancel=()=>{clearTimeout(timeout);cancelAnimationFrame(frame);controller.abort();};
    ui.innerHTML='<h2>'+names[i]+'</h2><button data-home>All games</button> <button data-new>Restart</button> '+
      (i<5?'<select aria-label="Difficulty"><option>Easy</option><option>Normal</option><option>Hard</option></select>':'')+
      '<output aria-live="polite"></output><div class="play"></div>';
    const out=ui.querySelector('output'),play=ui.querySelector('.play'),level=ui.querySelector('select');
    ui.querySelector('[data-home]').onclick=menu;ui.querySelector('[data-new]').onclick=()=>start(i);
    if(level){level.value=difficulty;level.onchange=()=>{difficulty=level.value;start(i);};}
    const hard=difficulty==='Hard',easy=difficulty==='Easy';
    const say=line=>out.textContent=line;
    function finish(line){
      done=true;scene?.react(opponent);say(name+': '+line);
    }
    function grid(cols,n,move){
      play.className='board';play.style.gridTemplateColumns='repeat('+cols+',1fr)';
      return Array.from({length:n},(_,k)=>{
        const b=document.createElement('button');b.ariaLabel='Cell '+(k+1);
        b.onclick=()=>{if(!done)move(k);};play.appendChild(b);return b;
      });
    }
    if(i<2){
      const cols=i?7:3,rows=i?6:3,total=cols*rows,run=i?4:3;
      const board=Array(total).fill(0);
      let locked=false;
      const cells=grid(cols,total,k=>{
        if(locked)return;
        const m=i?drop(k%cols):k;
        if(m<0||board[m])return;
        if(place(m,1))return;
        locked=true;say(name+' is thinking…');
        timeout=setTimeout(()=>{
          const options=moves();
          const pick=options[Math.floor(Math.random()*options.length)];
          const win=options.find(m=>wouldWin(m,2)),block=options.find(m=>wouldWin(m,1));
          const best=hard?options.sort((a,b)=>score(b)-score(a))[0]:pick;
          locked=false;place(easy?pick:(win??block??best),2);
        },450);
      });
      function drop(col){
        for(let k=total-cols+col;k>=0;k-=cols)if(!board[k])return k;
        return -1;
      }
      function moves(){return i?Array.from({length:cols},(_,j)=>drop(j)).filter(k=>k>=0):board.map((v,j)=>v?-1:j).filter(j=>j>=0);}
      function wouldWin(k,player){
        return [[1,0],[0,1],[1,1],[-1,1]].some(([dx,dy])=>{
          let count=1;
          for(const s of [-1,1]){
            let x=k%cols+s*dx,y=Math.floor(k/cols)+s*dy;
            while(x>=0&&x<cols&&y>=0&&y<rows&&board[y*cols+x]===player){count++;x+=s*dx;y+=s*dy;}
          }
          return count>=run;
        });
      }
      function score(k){
        board[k]=2;
        const replies=moves();
        const val=replies.filter(m=>wouldWin(m,2)).length*4-replies.filter(m=>wouldWin(m,1)).length*10-Math.abs(k%cols-(cols-1)/2)+(k===4&&!i?3:0);
        board[k]=0;return val;
      }
      function place(k,player){
        board[k]=player;
        cells[k].textContent=i?'●':player===1?'X':'O';
        cells[k].dataset.bot=player===2;
        cells[k].ariaLabel=player===2?name:'You';
        if(wouldWin(k,player)){
          if(player===1)wins++;else losses++;
          finish((player===1?'You win! My mango is yours.':'I win! Calculated. Mostly.')+'  You '+wins+' – '+losses+' '+name);
        }else if(!moves().length)finish('Draw. Split the mango?');
        else say(i?'Your turn · Pick a column':'Your turn · You’re X');
        return done;
      }
      say(i?'Pick a column · You’re cyan':'You’re X · '+name+' is O');
    }else if(i===4){
      const icons=['☀','☾','★','♢','♧','⚡','✈','☄','♜','♞','☂','∞'].slice(0,easy?4:hard?12:8);
      const deck=[...icons,...icons];
      for(let k=deck.length-1;k>0;k--){
        const j=Math.floor(Math.random()*(k+1));[deck[j],deck[k]]=[deck[k],deck[j]];
      }
      let first=null,matches=0,turns=0,locked=false;
      const cells=grid(hard?6:4,deck.length,k=>{
        if(locked||cells[k].textContent!=='?')return;
        cells[k].textContent=deck[k];cells[k].ariaLabel=deck[k];
        if(first===null){first=k;return;}
        turns++;
        if(deck[first]===deck[k]){matches++;first=null;}
        else{
          locked=true;
          timeout=setTimeout(()=>{
            for(const j of [first,k]){cells[j].textContent='?';cells[j].ariaLabel='Hidden card '+(j+1);}
            first=null;locked=false;
          },740);
        }
        say(matches+' pairs · '+turns+' moves');
        if(matches===icons.length)finish('All pairs in '+turns+' moves. Nice RAM!');
      });
      cells.forEach(b=>b.textContent='?');say('Find matching pairs');
    }else if(i===5){
      play.innerHTML='<button>Wait for green…</button>';
      const btn=play.firstChild;
      let ready=0;
      timeout=setTimeout(()=>{ready=performance.now();btn.className='go';btn.textContent='Tap now!';},1200+Math.random()*3200);
      btn.onclick=()=>{
        clearTimeout(timeout);btn.disabled=true;
        finish(ready?Math.round(performance.now()-ready)+' ms. Nice reflexes!':'Too early. My circuits were still warming up.');
      };
    }else{
      say('Drag or use ← → to dodge for 30 seconds.');
      play.innerHTML='<button>Launch</button>';
      play.firstChild.onclick=()=>{
        play.innerHTML='<canvas width="360" height="360" aria-label="Asteroid run"></canvas>';
        const c=play.firstChild,g=c.getContext('2d'),rocks=[],keys=new Set();
        let x=180,last=performance.now(),time=0,next=0;
        c.onpointerdown=c.onpointermove=e=>x=Math.max(12,Math.min(348,(e.clientX-c.getBoundingClientRect().left)*360/c.clientWidth));
        window.addEventListener('helm-pad',e=>keys.add(e.detail),{signal});
        window.addEventListener('helm-release',e=>keys.delete(e.detail),{signal});
        window.addEventListener("blur",()=>keys.clear(),{signal});
        function tick(now){
          const dt=Math.min(.05,(now-last)/1000);time+=dt;last=now;
          if(time>=30)return finish('30 seconds! Pilot license granted.');
          if(time>=next){rocks.push({x:Math.random()*360,y:-10});next=time+(easy?.56:hard?.21:.36);}
          x=Math.max(12,Math.min(348,x+dt*285*(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))));
          g.fillStyle='#020812';g.fillRect(0,0,360,360);
          g.fillStyle='#90ffff';g.beginPath();g.moveTo(x,308);g.lineTo(x-11,332);g.lineTo(x+11,332);g.fill();
          g.fillStyle='#ffb060';
          for(const r of rocks){
            r.y+=dt*((easy?105:hard?205:155)+time*2);
            g.beginPath();g.arc(r.x,r.y,10,0,7);g.fill();
            if(Math.hypot(r.x-x,r.y-322)<18)return finish(time.toFixed(1)+' s. That rock had right of way.');
          }
          while(rocks[0]?.y>375)rocks.shift();
          say(time.toFixed(1)+' / 30 seconds');
          frame=requestAnimationFrame(tick);
        }
        tick(last);
      };
    }
  }
  const grid=document.querySelector('#game-grid');
  let startPoint;
  function down(e){startPoint=e;grid.setPointerCapture(e.pointerId);}
  function swipe(e){
    if(startPoint?.pointerId!==e.pointerId)return;
    const x=e.clientX-startPoint.clientX,y=e.clientY-startPoint.clientY;
    startPoint=null;
    if(Math.max(Math.abs(x),Math.abs(y))<22)return;
    const direction=Math.abs(x)>Math.abs(y)?(x>0?'right':'left'):(y>0?'down':'up');
    document.querySelector('[data-dir="'+direction+'"]').click();
  }
  function control({detail:key}){
    const game=document.querySelector('#game-modal');
    if(!game.hidden){
      if(key==='Back')game.querySelector('#close-game').click();
      else if(key==='Restart')game.querySelector('#reset-game').click();
      else if(key.startsWith('Arrow'))game.querySelector('[data-dir="'+key.slice(5).toLowerCase()+'"]').click();
      return;
    }
    if(key==='Back'){menu();return;}
    if(key==='Restart'){ui.querySelector('[data-new]')?.click();return;}
    const cells=[...ui.querySelectorAll('.game-menu button,.board button,.play button')];
    if(!cells.length)return;
    let i=cells.findIndex(cell=>cell.classList.contains('selected'));
    if(i<0)i=0;
    if(key==='Confirm'){cells[i].click();return;}
    const cols=getComputedStyle(cells[0].parentElement).gridTemplateColumns.split(' ').length;
    const step=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols})[key];
    if(!step)return;
    cells[i].classList.remove('selected');
    i=(i+step+cells.length)%cells.length;
    cells[i].classList.add('selected');
    cells[i].scrollIntoView({block:'nearest'});
  }
  ui.addEventListener('click',e=>{
    if(!e.target.matches('.board button'))return;
    ui.querySelector('.selected')?.classList.remove('selected');
    e.target.classList.add('selected');
  });
  window.addEventListener('helm-pad',control);
  grid.addEventListener('pointerdown',down);
  grid.addEventListener('pointerup',swipe);
  menu();
  return ()=>{window.removeEventListener('helm-pad',control);grid.removeEventListener('pointerdown',down);grid.removeEventListener('pointerup',swipe);cancel();window.removeEventListener('game2048',original);};
}
