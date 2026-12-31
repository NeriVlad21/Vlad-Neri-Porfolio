
import {mergeDeck} from './merge-deck.js?v=13';

const hints=['Line up three Xs','Drop four in a row','Swipe to merge tiles','Dodge for 30 seconds','Find the matching orbits','Tap on green'];
const accents=['#6feeff','#ffc461','#fc84ed','#76ceff','#9bffe2','#bcff61'];
const cards=['Earth','Moon','Saturn','Deep space','Veil nebula','Hyperspace','Mars','Jupiter','Asteroids','Black hole','Galaxy','Starfighter'];
const rand=items=>items[Math.floor(Math.random()*items.length)];

export function arcade(host,scene,opponent,names,{prefs,chirp,sound}){
  const name=opponent==='pixel'?'PIXEL':'VLD-01';
  let cancel=()=>{},difficulty='Normal',index=0,gameKey;
  const scores=[[0,0],[0,0]];
  const ui=document.createElement('div');
  ui.className='arcade';
  host.replaceChildren(ui);
  const top=host.previousElementSibling;
  const audio=document.createElement('button');
  audio.className='game-sound';
  function showSound(){
    audio.textContent=prefs.sound?'Sound on':'Sound off';
    audio.setAttribute('aria-pressed',prefs.sound);
  }
  showSound();
  audio.onclick=()=>{sound();showSound();chirp();};
  top.insertBefore(audio,top.lastElementChild);
  function record(key,value,lower=false){
    try{
      const id='vlad.arcade.'+key,prior=Number(localStorage.getItem(id))||0;
      if(value&&(!prior||(lower?value<prior:value>prior))){
        localStorage.setItem(id,value);return value;
      }
      return prior;
    }catch{return value||0;}
  }
  function choose(button){
    ui.querySelector('.selected')?.classList.remove('selected');
    button?.classList.add('selected');
  }
  function menu(){
    cancel();gameKey=null;ui.classList.remove('paused','complete');
    ui.dataset.title='library';
    ui.innerHTML='<div class="library"><div class="covers">'+names.map((title,i)=>
      '<button data-game="'+i+'" style="--accent:'+accents[i]+';--x:'+(i%2)*100+'%;--y:'+Math.floor(i/2)*50+'%"><span class="cover"></span><strong>'+title+'</strong></button>'
    ).join('')+'</div><div class="preview"><span></span><b>Ⓐ Play</b></div></div>';
    const buttons=[...ui.querySelectorAll('[data-game]')];
    function preview(i){
      index=i;
      choose(buttons[i]);
      ui.style.setProperty('--accent',accents[i]);
      ui.querySelector('.preview span').textContent=hints[i]+(i<2?' vs '+name:'');
    }
    buttons.forEach((b,i)=>{
      b.onclick=()=>{index=i;start(i);};
      b.onpointerenter=e=>{if(e.pointerType==='mouse')preview(i);};
      b.onfocus=()=>preview(i);
    });
    preview(index);
    gameKey=key=>{
      if(key==='Confirm')return buttons[index].click();
      if(key==='Pause')return buttons[3].click();
      const cols=getComputedStyle(buttons[0].parentNode).gridTemplateColumns.split(' ').length;
      const step=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols})[key];
      if(step){
        preview((index+step+6)%6);
        if(ui.contains(document.activeElement))buttons[index].focus({preventScroll:true});
        chirp(310,510);
      }
    };
  }
  function start(i){
    cancel();
    const controller=new AbortController(),signal=controller.signal;
    let timeout,frame,done=false,paused=false,deadline,remaining,task,onPause,onResume,onKey;
    const later=(fn,ms)=>{
      clearTimeout(timeout);task=fn;deadline=performance.now()+ms;
      timeout=setTimeout(()=>{task=null;fn();},ms);
    };
    cancel=()=>{clearTimeout(timeout);cancelAnimationFrame(frame);controller.abort();};
    ui.dataset.title=String(i);
    ui.style.setProperty('--accent',accents[i]);
    ui.style.setProperty('--x',i%2*100+'%');
    ui.style.setProperty('--y',Math.floor(i/2)*50+'%');
    ui.classList.remove('paused','complete');
    ui.innerHTML='<div class="session"><div class="score-panel"><h2>'+names[i]+'</h2>'+
      '<strong class="tally"></strong><output aria-live="polite"></output>'+
      (i!==2&&i!==5?'<select aria-label="Difficulty"><option>Easy</option><option>Normal</option><option>Hard</option></select>':'')+
      '<div class="game-tools"><button data-home aria-label="All games" title="All games (B)">‹ Games</button><button data-pause title="Pause (P)" aria-label="Pause">Ⅱ</button><button data-new title="Restart (R)" aria-label="Restart">↻</button></div></div>'+
      '<div class="stage"><div class="arena"></div><button class="resume" hidden>▶ Resume</button></div></div>';
    const out=ui.querySelector('output'),play=ui.querySelector('.arena'),level=ui.querySelector('select');
    const tally=ui.querySelector('.tally'),pause=ui.querySelector('[data-pause]'),resume=ui.querySelector('.resume');
    const newGame=ui.querySelector('[data-new]');
    ui.querySelector('[data-home]').onclick=menu;
    newGame.onclick=()=>start(i);
    if(level){level.value=difficulty;level.onchange=()=>{difficulty=level.value;start(i);};}
    const hard=difficulty==='Hard',easy=difficulty==='Easy';
    const say=line=>out.textContent=line;
    function togglePause(){
      if(done)return;
      paused=!paused;
      ui.classList.toggle('paused',paused);
      play.inert=paused;resume.hidden=!paused;
      pause.textContent=paused?'▶':'Ⅱ';
      pause.ariaLabel=pause.title=paused?'Resume':'Pause';
      if(paused){
        clearTimeout(timeout);cancelAnimationFrame(frame);
        remaining=Math.max(0,deadline-performance.now());
        onPause?.();
      }else{
        if(task)later(task,remaining);
        onResume?.();
      }
    }
    pause.onclick=resume.onclick=togglePause;
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused)togglePause();},{signal});
    function finish(line,won=true){
      done=true;clearTimeout(timeout);cancelAnimationFrame(frame);
      pause.disabled=true;
      if(won){ui.classList.add('complete');scene?.react(opponent);chirp(490,1390);}
      else chirp(290,90);
      say(line);
    }
    gameKey=key=>{
      if(key==='Back')return menu();
      if(key==='Restart')return start(i);
      if(key==='Pause'||(paused&&key==='Confirm'))return togglePause();
      if(paused)return;
      if(done){if(key==='Confirm')newGame.click();return;}
      onKey?.(key);
    };
    function grid(cols,n,move){
      play.classList.add('matrix');
      play.style.setProperty('--cols',cols);
      play.style.setProperty('--rows',n/cols);
      const cells=Array.from({length:n},(_,k)=>{
        const b=document.createElement('button');b.ariaLabel='Cell '+(k+1);
        b.onclick=()=>{if(!done&&!paused){choose(b);move(k);}};
        play.appendChild(b);return b;
      });
      choose(cells[i===1?3:0]);
      onKey=key=>{
        const pos=Math.max(0,cells.findIndex(b=>b.classList.contains('selected')));
        if(key==='Confirm')return cells[pos].click();
        const step=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols})[key];
        if(step){
          const next=cells[(pos+step+n)%n];
          choose(next);
          if(play.contains(document.activeElement))next.focus({preventScroll:true});
        }
      };
      return cells;
    }
    if(i<2){
      const cols=i?7:3,rows=i?6:3,total=cols*rows,run=i?4:3;
      const board=Array(total).fill(0),score=scores[i];
      let locked=false;
      function showScore(){tally.textContent='You '+score[0]+'   ·   '+name+' '+score[1];}
      const cells=grid(cols,total,k=>{
        if(locked)return;
        const m=i?drop(k%cols):k;
        if(m<0||board[m])return;
        if(place(m,1))return;
        locked=true;say(name+' is thinking…');
        later(()=>{
          const options=moves();
          const win=options.find(m=>line(m,2)),block=options.find(m=>line(m,1));
          const best=()=>hard?options.sort((a,b)=>evaluate(b)-evaluate(a))[0]:rand(options);
          locked=false;place(easy?rand(options):(win??block??best()),2);
        },i?610:430);
      });
      function drop(col){
        for(let k=total-cols+col;k>=0;k-=cols)if(!board[k])return k;
        return -1;
      }
      function moves(){return i?Array.from({length:cols},(_,j)=>drop(j)).filter(k=>k>=0):board.map((v,j)=>v?-1:j).filter(j=>j>=0);}
      function line(k,player){
        for(const [dx,dy] of [[1,0],[0,1],[1,1],[-1,1]]){
          const chain=[k];
          for(const s of [-1,1]){
            let x=k%cols+s*dx,y=Math.floor(k/cols)+s*dy;
            while(x>=0&&x<cols&&y>=0&&y<rows&&board[y*cols+x]===player){chain.push(y*cols+x);x+=s*dx;y+=s*dy;}
          }
          if(chain.length>=run)return chain;
        }
      }
      // Perfect play on the small board. Cache states for this match only.
      const cache=new Map();
      function minimax(player){
        const key=board.join('')+player;
        if(cache.has(key))return cache.get(key);
        const options=moves();
        if(!options.length)return 0;
        let best=-Infinity;
        for(const k of options){
          if(line(k,player)){best=options.length;break;}
          board[k]=player;
          best=Math.max(best,-minimax(3-player));
          board[k]=0;
        }
        cache.set(key,best);
        return best;
      }
      function evaluate(k){
        board[k]=2;
        const replies=moves();
        const val=i?replies.filter(m=>line(m,2)).length*4-replies.filter(m=>line(m,1)).length*10-Math.abs(k%cols-3):-minimax(1);
        board[k]=0;return val;
      }
      function place(k,player){
        board[k]=player;
        const cell=cells[k];
        cell.dataset.bot=player===2;
        cell.ariaLabel=(player===2?name:'You')+' · '+(k+1);
        cell.style.setProperty('--drop',-(1+Math.floor(k/cols))*116+'%');
        cell.innerHTML='<i class="'+(i?'token':player===1?'cross':'circle')+'"></i>';
        chirp(player===1?430:300,i?120:780);
        const chain=line(k,player);
        if(chain){
          score[player-1]++;showScore();
          chain.forEach(j=>cells[j].classList.add('winner'));
          finish(player===1?'You win! Play again?':name+' wins. Rematch?',player===1);
        }else if(!moves().length)finish('Draw. Split the mango?',false);
        else say(i?'Your turn · Drop a red token':'Your turn · You’re X');
        return done;
      }
      showScore();
      say(i?'You’re red · Pick a column':'You’re X · '+name+' is O');
    }else if(i===2){
      onKey=mergeDeck({play,say,tally,record,finish,signal,chirp,motion:prefs.motion});
    }else if(i===4){
      const pairs=easy?4:hard?12:8;
      const deck=[...cards.slice(0,pairs),...cards.slice(0,pairs)];
      for(let k=deck.length-1;k>0;k--){
        const j=Math.floor(Math.random()*(k+1));[deck[j],deck[k]]=[deck[k],deck[j]];
      }
      let first=null,matches=0,turns=0,locked=false;
      const update=()=>tally.textContent=matches+' / '+pairs+' pairs · '+turns+' turns';
      const cells=grid(hard?6:4,deck.length,k=>{
        const b=cells[k];
        if(locked||b.classList.contains('flipped'))return;
        b.classList.add('flipped');b.ariaLabel=deck[k];chirp(320,590);
        if(first===null){first=k;return;}
        turns++;
        if(deck[first]===deck[k]){
          for(const j of [first,k])cells[j].classList.add('matched');
          matches++;first=null;chirp(540,1060);
        }else{
          locked=true;
          later(()=>{
            for(const j of [first,k]){cells[j].classList.remove('flipped');cells[j].ariaLabel='Hidden card '+(j+1);}
            first=null;locked=false;
          },870);
        }
        update();
        if(matches===pairs){
          const best=record('memory.'+pairs,turns,true);
          finish('Cleared in '+turns+' turns · Best '+best);
          if(!hard){
            newGame.textContent='Next ›';newGame.ariaLabel=newGame.title='Next level';
            newGame.onclick=()=>{difficulty=easy?'Normal':'Hard';start(i);};
          }
        }
      });
      cells.forEach((b,j)=>{
        b.ariaLabel='Hidden card '+(j+1);
        const id=cards.indexOf(deck[j]);
        b.innerHTML='<span class="card"><i></i><b></b></span>';
        const face=b.querySelector('b');
        if(id===11)face.className='cover fighter';
        else face.style.backgroundImage='url(./assets/flight/course-'+id+'.webp)';
      });
      update();say('Find matching pairs');
    }else if(i===5){
      play.innerHTML='<button class="react"><span>Wait</span></button>';
      const btn=play.firstChild;
      let ready=0;
      const best=record('reaction');
      tally.textContent=best?'Best '+best+' ms':'First attempt';
      function arm(){
        ready=0;btn.classList.remove('go');btn.firstChild.textContent='Wait';
        say('Tap or press A on green');
        later(()=>{
          frame=requestAnimationFrame(()=>{
            btn.classList.add('go');btn.firstChild.textContent='Tap!';
            ready=performance.now();
          });
        },1200+Math.random()*3200);
      }
      onPause=()=>{task=null;};
      onResume=arm;
      function hit(at){
        if(done||paused)return;
        const ms=Math.round(at-ready);
        if(!ready||ms<0){
          btn.firstChild.textContent='Early';
          finish('Too soon · Try again',false);
        }else{
          const result=record('reaction',Math.max(1,ms),true);
          btn.firstChild.textContent=ms+' ms';tally.textContent='Best '+result+' ms';
          finish(!best||ms<best?'New personal best!':'Press A to retry');
        }
        btn.disabled=true;
      }
      btn.onpointerdown=e=>{if(e.button===0)hit(e.timeStamp);};
      btn.onclick=e=>{if(!e.detail)hit(e.timeStamp);};
      onKey=key=>{if(key==='Confirm')hit(performance.now());};
      arm();
    }else{
      say('Drag or steer with ← →. Collect cyan cells to recharge.');
      const best=record('run.'+difficulty);
      tally.textContent=best?'Best '+best+' pts':'Survive 30 seconds';
      play.innerHTML='<button class="launch"><span class="cover"></span><strong>▶ Launch</strong></button>';
      onKey=key=>{if(key==='Confirm')play.querySelector('button')?.click();};
      play.firstChild.onclick=()=>{
        play.innerHTML='<canvas width="900" height="900" aria-label="Asteroid run"></canvas>';
        const c=play.firstChild,g=c.getContext('2d'),rocks=[],keys=new Set();
        g.scale(2.5,2.5);
        let x=180,target=x,last=performance.now(),time=0,next=0,nextCell=6,shield=1,grace=0,cells=0;
        onPause=()=>{keys.clear();target=x;};
        onResume=()=>{last=performance.now();frame=requestAnimationFrame(tick);};
        onKey=key=>{
          if(!keys.has(key)&&(key==='ArrowLeft'||key==='ArrowRight')){
            // Even a press and release between frames should steer the ship.
            target=Math.max(14,Math.min(346,x+(key==='ArrowLeft'?-12:12)));
            keys.add(key);
          }
        };
        const points=()=>Math.floor(time*10)+cells*50;
        function land(won){
          const value=points(),best=record('run.'+difficulty,value);
          tally.textContent=value+' pts · Best '+best;
          finish(won?'Flight complete! '+cells+' cells recovered.':'Hull breached at '+time.toFixed(1)+' s · A to retry',won);
        }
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
          target=Math.max(14,Math.min(346,(e.clientX-rect.left)*360/rect.width));
        }
        c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);steer(e);};
        c.onpointermove=e=>{if(e.pointerType==='mouse'||c.hasPointerCapture(e.pointerId))steer(e);};
        window.addEventListener('helm-release',e=>keys.delete(e.detail),{signal});
        window.addEventListener('blur',()=>keys.clear(),{signal});
        const ship=new Path2D('M0 -19 L5 -5 L14 9 L14 13 L5 9 L3 13 L-3 13 L-5 9 L-14 13 L-14 9 L-5 -5 Z');
        const cockpit=new Path2D('M0 -10 L3 4 L0 7 L-3 4 Z');
        const cell=new Path2D('M0 -9 L8 0 L0 9 L-8 0 Z');
        function tick(now){
          const dt=Math.min(.05,(now-last)/1000);time+=dt;last=now;
          if(time>=30)return land(true);
          if(time>=next){
            const power=time>=nextCell;
            if(power)nextCell+=6;
            rocks.push({x:12+Math.random()*336,y:-17,r:power?9:10+Math.random()*8,power,
              sprite:sprites[Math.floor(Math.random()*sprites.length)],spin:Math.random()*4-2});
            next=time+(easy?.56:hard?.21:.36);
          }
          const axis=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
          if(axis)target=Math.max(14,Math.min(346,x+dt*285*axis));
          const previousX=x;
          x+=Math.max(-dt*610,Math.min(dt*610,target-x));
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
            const previousY=r.y;
            r.y+=dt*((easy?105:hard?205:155)+time*2);
            if(r.y>384){rocks.splice(j,1);continue;}
            g.save();g.translate(r.x,r.y);g.rotate(time*r.spin);
            if(r.power){
              g.shadowBlur=14;g.shadowColor='#00ffc6';g.fillStyle='#63ffe7';g.fill(cell);
            }else g.drawImage(r.sprite,-r.r,-r.r,r.r*2,r.r*2);
            g.restore();
            // Swept tests along the nose, fuselage and wings prevent tunnelling on slow frames.
            const dx=x-previousX,dy=previousY-r.y,travel=dx*dx+dy*dy;
            const touches=(ox,oy,radius)=>{
              const a=previousX+ox-r.x,b=315+oy-previousY;
              const u=travel?Math.max(0,Math.min(1,-(a*dx+b*dy)/travel)):0;
              return (a+dx*u)**2+(b+dy*u)**2<(r.r*.8+radius)**2;
            };
            if(touches(0,-10,4)||touches(0,2,7)||touches(-9,9,5)||touches(9,9,5)){
              rocks.splice(j,1);
              if(r.power){shield=1;cells++;chirp(540,1300);}
              else if(time>grace){
                if(!shield)return land(false);
                chirp(240,65);
                shield=0;grace=time+1.1;
              }
            }
          }
          g.fillStyle='#65ecff';g.fillRect(0,0,360*time/30,3);
          g.font='bold 12px monospace';g.fillStyle='#edffff';g.fillText(shield?'SHIELD ON':'SHIELD OFF',12,23);
          g.fillText('CELLS  '+cells,280,23);
          const clock=Math.ceil(30-time)+' seconds left';
          if(out.textContent!==clock)say(clock);
          const value=points()+' pts';if(tally.textContent!==value)tally.textContent=value;
          frame=requestAnimationFrame(tick);
        }
        tick(last);
      };
    }
  }
  function control({detail:key}){
    gameKey?.(key);
  }
  window.addEventListener('helm-pad',control);
  menu();
  return ()=>{window.removeEventListener('helm-pad',control);cancel();audio.remove();};
}
