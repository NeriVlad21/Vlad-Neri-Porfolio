
export function arcade(host,scene,opponent,names){
  const name=opponent==='pixel'?'PIXEL':'VLD-01';
  let togglePause,cancel=()=>{},difficulty='Normal',wins=0,losses=0;
  const ui=document.createElement('div');
  ui.className='arcade';
  host.replaceChildren(ui);
  function menu(){
    cancel();
    ui.innerHTML='<h2>'+name+' / Arcade</h2><p>Pick a game. Winner gets the last mango.</p><br><div class="game-menu">'+names.map((name,i)=>'<button data-game="'+i+'">'+name+'</button>').join('')+'</div><output></output>';
    ui.querySelector('button').classList.add('selected');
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
    cancel=()=>{togglePause=null;clearTimeout(timeout);cancelAnimationFrame(frame);controller.abort();};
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
      cells[0].classList.add('selected');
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
      cells[0].classList.add('selected');cells.forEach(b=>b.textContent='?');say('Find matching pairs');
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
      say('Dodge for 30 s. Drag or steer with ← →. Cyan cells recharge your shield. P or Ⅱ pauses.');
      play.innerHTML='<button>Launch</button>';
      play.firstChild.onclick=()=>{
        play.innerHTML='<canvas width="720" height="720" aria-label="Asteroid run"></canvas>';
        const c=play.firstChild,g=c.getContext('2d'),rocks=[],keys=new Set();
        g.scale(2,2);
        let paused=false;
        togglePause=()=>{
          if(done)return;
          paused=!paused;
          if(paused){cancelAnimationFrame(frame);keys.clear();say('Paused · Press P or Ⅱ to resume');}
          else{last=performance.now();frame=requestAnimationFrame(tick);}
        };
        let x=180,last=performance.now(),time=0,next=0,nextCell=6,shield=1,grace=0,cells=0;
        const sky=new Image();sky.src='./assets/flight/veil.webp';
        const stars=Array.from({length:96},()=>[Math.random()*360,Math.random()*360,Math.random()*1.5+.4]);
        const sprites=Array.from({length:6},(_,i)=>{
          const rock=document.createElement('canvas');rock.width=rock.height=96;
          const a=rock.getContext('2d'),light=a.createRadialGradient(25,16,3,48,42,49);
          light.addColorStop(0,'#ffe1bc');light.addColorStop(.5,'#9c6556');light.addColorStop(1,'#1a1325');
          a.beginPath();
          for(let j=0;j<15;j++){
            const angle=j*2*Math.PI/15,r=35+9*Math.sin(j*13+i*4);
            a.lineTo(48+Math.cos(angle)*r,48+Math.sin(angle)*r);
          }
          a.closePath();a.fillStyle=light;a.fill();a.strokeStyle='#ffb779';a.lineWidth=2;a.stroke();a.clip();
          for(let j=0;j<38;j++){
            a.fillStyle='#20172755';a.strokeStyle='#fed6a848';
            a.beginPath();a.arc(Math.random()*96,Math.random()*96,Math.random()*9,0,7);a.fill();a.stroke();
          }
          return rock;
        });
        function steer(e){
          const rect=c.getBoundingClientRect();
          x=Math.max(14,Math.min(346,(e.clientX-rect.left)*360/rect.width));
        }
        c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);steer(e);};
        c.onpointermove=steer;
        window.addEventListener('helm-pad',e=>keys.add(e.detail),{signal});
        window.addEventListener('helm-release',e=>keys.delete(e.detail),{signal});
        window.addEventListener('blur',()=>keys.clear(),{signal});
        const ship=new Path2D('M0 -19 L5 -5 L14 9 L14 13 L5 9 L3 13 L-3 13 L-5 9 L-14 13 L-14 9 L-5 -5 Z');
        const cockpit=new Path2D('M0 -10 L3 4 L0 7 L-3 4 Z');
        const cell=new Path2D('M0 -9 L8 0 L0 9 L-8 0 Z');
        function tick(now){
          const dt=Math.min(.05,(now-last)/1000);time+=dt;last=now;
          if(time>=30)return finish('Flight complete! '+cells+' energy cells recovered.');
          if(time>=next){
            const power=time>=nextCell;
            if(power)nextCell+=6;
            rocks.push({x:12+Math.random()*336,y:-17,r:power?9:10+Math.random()*8,power,
              sprite:sprites[Math.floor(Math.random()*sprites.length)],spin:Math.random()*4-2});
            next=time+(easy?.56:hard?.21:.36);
          }
          x=Math.max(14,Math.min(346,x+dt*285*(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))));
          g.fillStyle='#030917';g.fillRect(0,0,360,360);
          if(sky.naturalWidth){
            g.globalAlpha=.46;g.drawImage(sky,-310-time*5,0,900,360);g.globalAlpha=1;
          }
          for(const [sx,sy,s] of stars){
            g.fillStyle=s>1?'#c2edffaa':'#c2edff66';g.fillRect(sx,(sy+time*65*s)%360,s*.7,s*2);
          }
          g.save();g.translate(x,315);
          g.shadowBlur=14;g.shadowColor='#64e8ff';g.fillStyle='#68dfff';
          g.fillRect(-2.5,10,5,11+Math.sin(time*54)*4);
          g.fillStyle='#eef6ff';g.fill(ship);g.fillStyle='#1477ac';g.fill(cockpit);
          if(shield||grace>time){
            g.strokeStyle=shield?'#66efff':'#ffbd8f';g.lineWidth=1.4;g.beginPath();g.arc(0,0,21,0,7);g.stroke();
          }
          g.restore();
          for(let j=rocks.length-1;j>=0;j--){
            const r=rocks[j];
            r.y+=dt*((easy?105:hard?205:155)+time*2);
            if(r.y>384){rocks.splice(j,1);continue;}
            g.save();g.translate(r.x,r.y);g.rotate(time*r.spin);
            if(r.power){
              g.shadowBlur=14;g.shadowColor='#00ffc6';g.fillStyle='#63ffe7';g.fill(cell);
            }else g.drawImage(r.sprite,-r.r,-r.r,r.r*2,r.r*2);
            g.restore();
            if(Math.hypot(r.x-x,r.y-315)<r.r*.86+9){
              rocks.splice(j,1);
              if(r.power){shield=1;cells++;}
              else if(time>grace){
                if(!shield)return finish(time.toFixed(1)+' seconds · Hull breached. Try a new path!');
                shield=0;grace=time+1.1;
              }
            }
          }
          g.fillStyle='#65ecff';g.fillRect(0,0,360*time/30,3);
          g.font='bold 12px monospace';g.fillStyle='#edffff';g.fillText(shield?'SHIELD ON':'SHIELD OFF',12,23);
          g.fillText('CELLS  '+cells,280,23);
          const clock=Math.ceil(30-time)+' seconds left';
          if(out.textContent!==clock)say(clock);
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
    if(key==='Pause'){
      if(togglePause)togglePause();
      else if(ui.querySelector('.game-menu'))ui.querySelector('[data-game="3"]').click();
      else if(ui.querySelector('select')){
        const level=ui.querySelector('select');
        level.selectedIndex=(level.selectedIndex+1)%level.options.length;
        level.onchange();
      }
      return;
    }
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
