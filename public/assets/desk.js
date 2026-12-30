const stations = {
  projects:'Projects', 'tech-stack':'Tech stack', profile:'About Vlad', education:'Data vault',
  contact:'Contact', experience:'Media & experience', games:'Arcade', navigation:'Navigation',
  settings:'Ship controls', mango:'MANGO-01', pixel:'PIXEL'
};
const routes = ['Earth orbit','Moon','Saturn','Deep space','Nebula','Hyperspace'];
const icons = {
  navigation:'M12 2 4 21l8-5 8 5Z', settings:'M3 6h6m4 0h8M3 18h10m4 0h4M9 3v6m8 6v6M3 12h2m4 0h12M5 9v6',
  sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  fullscreen:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  menu:'M3 5h18M3 12h18M3 19h18', reset:'M3 4v6h6M4 10a8 8 0 1 1 1 7',
  projects:'M2 5h8l2 3h10v12H2z', profile:'M8 8a4 4 0 1 1 8 0 4 4 0 1 1-8 0M4 21a8 8 0 0 1 16 0',
  contact:'M2 5h20v14H2zM2 6l10 8L22 6', games:'M3 9q1-4 5-3h8q4-1 5 3l2 9q-1 4-6-2H7q-5 6-6 2zM6 11h4m-2-2v4m7-2h1m2-2h1'
};
const icon = key => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[key]+'"/></svg>';
const buttons = keys => keys.map(key => '<button data-go="'+key+'">'+(icons[key]?icon(key):'')+stations[key]+'</button>').join('');
const $ = s => document.querySelector(s);

export function mountDesk(projects) {
  document.body.classList.add('in-flight');
  const root = document.createElement('div');
  root.id='bridge';
  document.body.append(root);
  root.innerHTML = `
    <canvas id="port" aria-label="Vlad’s interactive 3D workstation. Drag to look around or use Stations."></canvas>
    <header class="flight-bar">
      <div class="insignia"><svg viewBox="0 0 44 36"><path fill="#98edff" d="M0 2h10l12 20L34 2h10L22 36Z"/><path fill="white" d="M15 2h14l-7 12Z"/></svg><div>Vlad Neri<small>VLAD.OS   /   01</small></div></div>
      <div class="tools">
        <a href="?classic">Classic portfolio ↗</a>
        <button data-action="sound" aria-label="Sound" aria-pressed="false" title="Sound">${icon('sound')}</button>
        <button data-go="settings" aria-label="Ship controls" title="Ship controls">${icon('settings')}</button>
        <button data-action="fullscreen" aria-label="Fullscreen" title="Fullscreen">${icon('fullscreen')}</button>
      </div>
    </header>
    <div class="transmission" role="status"></div>
    <div class="target-tag"></div>
    <div class="bay-selector" role="group" aria-label="Camera views">
      <button data-bay="-1">‹ Systems</button><button data-bay="0">Center</button><button data-bay="1">Hologram ›</button>
    </div>
    <div class="flight-foot">
      <button class="route" data-go="navigation">${icon('navigation')}<span>Earth orbit</span></button>
      <nav aria-label="Workstation">${buttons(['profile','projects','contact','games'])}<button data-go="menu">${icon('menu')}Stations</button></nav>
      <div class="telemetry"><button data-action="reset" title="Reset camera" aria-label="Reset camera">${icon('reset')}</button><time></time></div>
    </div>
    <div id="terminal" role="dialog" aria-modal="true" aria-labelledby="station-name" hidden>
      <div class="terminal-box"><div class="terminal-top"><button data-go="menu">☰ Stations</button><strong id="station-name"></strong><button data-action="close" aria-label="Close station">← Desk</button></div>
      <div class="readout"></div></div>
    </div>`;
  const panel=$('#terminal'), content=$('.readout'), canvas=$('#port');
  const prefs={motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,graphics:innerWidth<700?'Lite':'Balanced',lighting:'Daylight',zoom:1,route:0,sound:false};
  let scene, active, section, cleanup, timer, messageTimer, audio, lastFocus, fallback=false;
  function say(line, duration=5100){
    clearTimeout(messageTimer);
    const t=$('.transmission');
    t.textContent=line;
    messageTimer=setTimeout(()=>t.textContent='',duration);
  }
  function clock(){
    root.querySelector('time').textContent=new Date().toLocaleTimeString('en-GB',{hour12:false});
  }
  clock(); setInterval(clock,1000);
  function sound(){
    if(!window.AudioContext) return say('Audio is unavailable in this browser.');
    if(!audio){
      audio=new AudioContext();
      const volume=audio.createGain();
      volume.gain.value=.034;
      volume.connect(audio.destination);
      for(const freq of [51,52.2,102]){
        const hum=audio.createOscillator();
        hum.frequency.value=freq; hum.connect(volume); hum.start();
      }
    }
    prefs.sound=!prefs.sound;
    if(prefs.sound) audio.resume(); else audio.suspend();
    root.querySelectorAll('[data-action=sound]').forEach(b=>b.setAttribute('aria-pressed',prefs.sound));
  }
  function chirp(){
    if(!prefs.sound)return;
    const o=audio.createOscillator(), gain=audio.createGain(), now=audio.currentTime;
    o.frequency.value=420; o.frequency.exponentialRampToValueAtTime(880,now+.1);
    gain.gain.value=.045; gain.gain.exponentialRampToValueAtTime(.0001,now+.16);
    o.connect(gain).connect(audio.destination); o.start(); o.stop(now+.17);
  }
  function clear(){
    clearTimeout(timer);
    cleanup?.(); cleanup=null;
    if(section) $('#main-content').append(section);
    section=null;
    content.replaceChildren();
  }
  function close(){
    clear(); panel.hidden=true; active=null;
    root.classList.remove('engaged');say('');
    scene?.focus(null);
    for(const el of root.children) el.inert=false;
    lastFocus?.focus({preventScroll:true});
  }
  function settings(){
    const select=(key,title,options)=>'<label>'+title+'<select name="'+key+'">'+options.map(v=>'<option '+(v===prefs[key]?'selected':'')+'>'+v+'</option>').join('')+'</select></label>';
    return `<div class="switches">${select('graphics','Graphics',['High','Balanced','Lite'])}
      ${select('lighting','Cabin lights',['Daylight','Amber','Night'])}
      <label>Camera zoom<input type="range" name="zoom" min=".8" max="1.65" step=".05" value="${prefs.zoom}"></label>
      <label>Reduce motion<input type="checkbox" name="reduce" ${prefs.motion?'':'checked'}></label>
      <button data-action="sound" aria-pressed="${prefs.sound}">Ambient audio</button>
      <button data-action="fullscreen">Fullscreen</button><button data-action="reset">Reset camera</button></div>`;
  }
  function open(key,instant=false){
    if(!stations[key] && key!=='menu') return;
    if(panel.hidden)lastFocus=document.activeElement;
    clear(); active=key;
    const onScreen=scene?.focus(key,panel);
    panel.classList.toggle('on-screen',!!onScreen);
    $('.target-tag').textContent='';
    say('');
    root.classList.toggle('still',!prefs.motion);
    const display=()=>{
      say('');
      panel.classList.toggle('conversation',key==='mango'||key==='pixel');
      root.classList.add('engaged');
      panel.hidden=false;
      for(const el of root.children) el.inert=el!==panel;
      $('#station-name').textContent=stations[key]||'All stations';
      content.scrollTop=0;
      panel.querySelector('[data-action=close]').focus({preventScroll:true});
      if(key==='menu'){
        content.innerHTML='<div class="station-list">'+buttons(Object.keys(stations))+'<a href="?classic">Classic portfolio ↗</a></div>';
      }else if(key==='profile'){
        content.innerHTML=`<div class="bio"><img src="./profile.jpg" alt="Vlad Neri"><div><h2>Mikael Vladimir M. Neri</h2><p>${$('.about-editorial-quote').textContent.trim()}</p><a href="./Neri_Vladimir_Resume.pdf" download>Download résumé ↓</a> <a href="./about.html">Full bio ↗</a></div></div>`;
        const metrics=$('.legacy-hero .metrics-strip').cloneNode(true);
        metrics.classList.add('is-revealed'); content.append(metrics);
      }else if(key==='settings') content.innerHTML=settings();
      else if(key==='navigation'){
        content.innerHTML='<div class="station-list">'+routes.map((name,i)=>'<button data-route="'+i+'" aria-pressed="'+(i===prefs.route)+'">'+name+'</button>').join('')+buttons(['settings'])+'</div>';
      }else if(key==='pixel'||key==='mango'){
        const mango=key==='mango';
        content.innerHTML='<h2>'+(mango?'MANGO-01 reporting for snack duty.':'PIXEL scan complete.')+'</h2><p>'+(mango?'Vlad builds apps, trains models and edits videos. I guard the mangoes. Want to challenge my processor?':'Main monitor for projects, left screen for tools, and the vault for credentials. I checked the air filter. Still full of CSS bugs.')+'</p><div class="station-list">'+buttons(mango?['games','profile','projects']:['projects','tech-stack','education','navigation'])+'<button data-action="talk">'+(mango?'Any secrets?':'Run diagnostics')+'</button></div>';
        const replies=mango?[
          'Look up Manga Haven in Projects. Vlad built a rental system. I’m still overdue on volume 42.',
          'Try the media console for TenthTide Vibes. I asked for a cameo. Apparently I blink too much.',
          'FSLAMES helps people learn Filipino Sign Language offline. No satellite required.'
        ]:[
          'Detected 11 builds. Try searching for Python on the center monitor.',
          'Need a résumé? Tap Vlad’s hologram and select Download résumé.',
          'Gravity online. Everything still falls into the backlog.'
        ];
        let line=0;
        content.querySelector('[data-action=talk]').onclick=()=>content.querySelector('p').textContent=replies[line++%replies.length];
      }else if(key==='games'){
        content.textContent='Opening arcade…';
        import('./arcade.js').then(({arcade})=>{
          if(active===key) cleanup=arcade(content,scene);
        }).catch(()=>{if(active===key)content.innerHTML='<button class="play-original">Play 2048</button>';});
      }else{
        section=document.getElementById(key);
        if(key==='contact')content.innerHTML='<div class="socials"><a href="https://github.com/NeriVlad21" target="_blank" rel="noopener">GitHub ↗</a> · <a href="https://www.linkedin.com/in/nerivlad21/" target="_blank" rel="noopener">LinkedIn ↗</a></div>';
        if(key==='projects'){
          content.innerHTML='<input type="search" aria-label="Search projects" placeholder="Search projects or technologies…"><p role="status"></p>';
          const details=$('#project-modal');
          if(onScreen){
            panel.querySelector('.terminal-box').append(details);
            $('#close-project-modal').textContent='← All projects';
          }
          $('#filter-tab-all').click();
          function search(){
            const query=content.querySelector('input').value.toLowerCase().trim();
            let found=0;
            for(const card of section.querySelectorAll('.vault-card')){
              const data=projects.find(item=>item.id===card.dataset.projectCardId);
              card.hidden=!JSON.stringify(data).toLowerCase().includes(query);
              if(!card.hidden) found++;
            }
            content.querySelector('p').textContent=found?'':'No matches. Try a different filter or keyword.';
          }
          content.querySelector('input').oninput=search;
          const observer=new MutationObserver(search);
          observer.observe($('#vault-grid'),{childList:true});
          cleanup=()=>{
            observer.disconnect();
            if(onScreen){
              details.hidden=true;
              document.body.append(details);
              $('#close-project-modal').textContent='×';
            }
          };
        }
        content.append(section);
        section.classList.add('is-revealed');
        window.dispatchEvent(new Event('resize'));
      }
    };
    if(onScreen||instant||!panel.hidden||!scene||!prefs.motion||key==='menu')display();
    else{
      say(stations[key],620);
      timer=setTimeout(display,535);
    }
  }
  window.addEventListener('desk-projects',()=>open('projects',true));
  root.addEventListener('input',({target:t})=>{
    if(active!=='settings')return;
    if(t.name==='reduce') prefs.motion=!t.checked;
    else prefs[t.name]=t.name==='zoom'?Number(t.value):t.value;
    scene?.configure();
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(e.target===panel&&!panel.classList.contains('on-screen'))return close();
    if(!b)return;
    const {go,action,route}=b.dataset;
    if(go||action||route)chirp();
    if(b.dataset.bay!==undefined){
      scene?.bay(Number(b.dataset.bay));say('');
    }
    if(go)open(go);
    if(route!==undefined){
      prefs.route=Number(route); $('.route span').textContent=routes[prefs.route];
      close();scene?.travel();say('Course set   /   '+routes[prefs.route],2200);
    }
    if(action==='close')close();
    if(action==='sound')sound();
    if(action==='reset'){
      prefs.zoom=1;scene?.reset();
      if(active==='settings')content.querySelector('[name=zoom]').value=1;
    }
    if(action==='fullscreen'){
      const task=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
      if(!task)say('Fullscreen unavailable on this browser.');
      task?.catch(()=>say('Fullscreen unavailable on this browser.'));
    }
    if(b.matches('.play-original'))window.openGame2048();
  });
  document.addEventListener('keydown',e=>{
    if(!active||$('.modal-overlay:not([hidden]),.game-modal-overlay:not([hidden])'))return;
    if(e.key==='Escape')close();
    if(e.key==='Tab'&&!panel.hidden){
      const controls=Array.from(panel.querySelectorAll('a[href],button,input,select,textarea,[tabindex="0"]'))
        .filter(el=>el.tabIndex>=0&&!el.disabled&&el.getClientRects().length);
      const first=controls[0],last=controls.at(-1);
      if(document.activeElement===(e.shiftKey?first:last)){
        e.preventDefault();(e.shiftKey?last:first).focus();
      }
    }
  },true);
  function offline(error){
    if(fallback)return;
    fallback=true; console.warn('Using lightweight station directory',error);
    if(active)close();
    scene?.stop();scene=null;canvas.hidden=true;
    root.insertAdjacentHTML('afterbegin','<div class="offline"><small>LIGHTWEIGHT MODE</small><h1>Vlad Neri</h1><p>Computer Science · Full-stack development · AI & data</p><div class="station-list">'+buttons(Object.keys(stations).filter(k=>!['navigation','settings'].includes(k)))+'<a href="?classic">Classic portfolio ↗</a></div></div>');
    root.classList.add('lite-fallback');
  }
  const watchdog=setTimeout(()=>offline('3D startup timed out'),10000);
  import('./bridge.js?v=monitor').then(({bridge})=>{
    if(fallback)return;
    scene=bridge(canvas,prefs,key=>{chirp();open(key);},(key,x,y)=>{
      const tag=$('.target-tag');
      if(active)return;
      tag.textContent=stations[key]||'';
      tag.style.left=Math.max(8,Math.min(innerWidth-202,x+16))+'px';tag.style.top=Math.max(8,y-45)+'px';
    },offline,projects);
    clearTimeout(watchdog);
    if(!active)say(innerWidth<700?'Swipe to explore · Pinch to zoom':'Drag to look around  /  Select a device',3900);
  }).catch(offline);
}
