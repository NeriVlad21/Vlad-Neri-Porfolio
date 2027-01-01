import {interpret} from './crew.js?v=15';
import {courses} from './orbit.js?v=11';
import {fetchWorkerTurn} from './mascot.js';
import {interview,robotPrompt,negative,hypothetical,order} from './robot-guide.js?v=15';
import {downloadNote,offlineReply,SetupError} from './local-ai.js?v=15';

const gameNames=['Tic-Tac-Toe','Connect Four','2048','Asteroid Run','Memory','Reaction Time'];
const stations = {
  projects:'Projects', 'tech-stack':'Tech stack', profile:'About Vlad', education:'Data vault',
  contact:'Contact', experience:'Media & experience', games:'Arcade', navigation:'Navigation',
  settings:'Ship controls', mango:'VLD-01', pixel:'PIXEL'
};
const routes=courses.map(([name])=>name);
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
      <div class="insignia"><svg viewBox="0 0 44 36"><path fill="#98edff" d="M0 2h10l12 20L34 2h10L22 36Z"/><path fill="white" d="M15 2h14l-7 12Z"/></svg><div>Vlad Neri<small>VLAD.OS   /   V11</small></div></div>
      <div class="tools">
        <a href="?classic">Classic portfolio ↗</a>
        <button data-action="observe" title="Panoramic view" aria-label="Panoramic view" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.5"/></svg></button>
        <button data-action="sound" aria-label="Sound" aria-pressed="false" title="Sound">${icon('sound')}</button>
        <button data-go="settings" aria-label="Ship controls" title="Ship controls">${icon('settings')}</button>
        <button data-action="fullscreen" aria-label="Fullscreen" title="Fullscreen">${icon('fullscreen')}</button>
      </div>
    </header>
    <div class="observation"><button data-action="previous" aria-label="Previous destination">‹</button><button data-action="observe">Return to desk</button><button data-action="next" aria-label="Next destination">›</button></div>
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
      <div class="terminal-box"><div class="terminal-top"><button data-go="menu">☰ Stations</button><strong id="station-name"></strong><button data-action="keys" title="Frame the monitor and keyboard together" aria-label="3D keyboard" aria-pressed="false">⌨</button><button data-action="close" aria-label="Close station">← Desk</button></div>
      <div class="readout"></div></div>
    </div>`;
  const panel=$('#terminal'), content=$('.readout'), canvas=$('#port');
  const padBar=document.createElement('div');
  padBar.className='pad-bar';
  for(const [key,label] of Object.entries({ArrowLeft:'←',ArrowUp:'↑',ArrowDown:'↓',ArrowRight:'→',Back:'B',Confirm:'A',Restart:'↻',Pause:'Ⅱ'})){
    const button=document.createElement('button');
    button.textContent=label;button.setAttribute('aria-label',key);
    button.onpointerdown=e=>{
      e.preventDefault();button.setPointerCapture(e.pointerId);pad(key);
    };
    button.onlostpointercapture=()=>pad(key,true);
    button.onclick=e=>{if(!e.detail){pad(key);pad(key,true);}};
    padBar.append(button);
  }
  panel.append(padBar);
  const certImage=$('#cert-modal-img');
  new MutationObserver(()=>certImage.classList.remove('expanded')).observe(certImage,{attributes:true,attributeFilter:['src']});
  certImage.addEventListener('click',()=>certImage.classList.toggle('expanded'));

  const prefs={motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,graphics:'Balanced',lighting:'Daylight',zoom:1,route:0,sound:false};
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
  function chirp(from=420,to=880){
    if(!prefs.sound)return;
    const o=audio.createOscillator(), gain=audio.createGain(), now=audio.currentTime;
    o.frequency.value=from; o.frequency.exponentialRampToValueAtTime(to,now+.1);
    gain.gain.value=.045; gain.gain.exponentialRampToValueAtTime(.0001,now+.16);
    o.connect(gain).connect(audio.destination); o.start(); o.stop(now+.17);
  }
  // App selection survives camera changes. Other devices retain their own inputs.
  let monitorApp='projects',projectQuery='',practiceSession;
  let workstation=false,field,shift=false;
  const keyButton=panel.querySelector('[data-action=keys]');
  function toggleKeys(on){
    workstation=on;
    shift=false;
    scene?.focus(active,panel,on);
    keyButton.setAttribute('aria-pressed',String(on));
    panel.classList.toggle('with-keys',on);
    if(field?.isConnected){
      if(!matchMedia('(pointer: coarse)').matches)field.focus({preventScroll:true});
      field.scrollIntoView({block:'nearest'});
    }
  }
  panel.addEventListener('focusin',e=>{
    if(!e.target.matches('input[type=search],input[type=text],input[type=email],textarea,.radio input,.practice input'))return;
    field=e.target;
  });
  function typeKey(key){
    scene?.press(key);
    if(key==='lights'){open('lights');return;}
    if(key==='Shift'){shift=!shift;return;}
    if(!field?.isConnected||field.readOnly||panel.querySelector('#project-modal:not([hidden])'))return;
    if(!matchMedia('(pointer: coarse)').matches)field.focus({preventScroll:true});
    if(key==='Enter'&&field.tagName!=='TEXTAREA'){
      if(field.closest('.radio'))field.form.requestSubmit();
      else if(field.type==='search')content.querySelector('.vault-card:not([hidden]) button')?.click();
      else if(field.closest('#contact'))field.form.elements.namedItem(field.name==='name'?'email':field.name==='email'?'company':'message')?.focus();
      return;
    }
    let start=field.selectionStart??field.value.length,end=field.selectionEnd??start;
    if(key.startsWith('Arrow')){
      const next=key==='ArrowUp'?0:key==='ArrowDown'?field.value.length:Math.max(0,start+(key==='ArrowLeft'?-1:1));
      if(field.type!=='email')field.setSelectionRange(next,next);
      return;
    }
    if(key==='Backspace'&&start===end)start=Math.max(0,start-1);
    const insert=key==='Backspace'?'':key==='Enter'?'\n':shift?key.toUpperCase():key;
    shift=false;
    if(field.maxLength>=0&&field.value.length-end+start+insert.length>field.maxLength)return;
    if(field.type==='email')field.value=field.value.slice(0,start)+insert+field.value.slice(end);
    else field.setRangeText(insert,start,end,'end');
    field.dispatchEvent(new Event('input',{bubbles:true}));
  }
  const mapKey=k=>({a:'ArrowLeft',d:'ArrowRight',w:'ArrowUp',s:'ArrowDown',' ':'Confirm',Enter:'Confirm',x:'Confirm',b:'Back',r:'Restart',p:'Pause'})[k]||(k.startsWith('Arrow')?k:null);
  function pad(key,release=false){
    if(!key||active!=='games')return;
    if(!release)scene?.padPress(key);
    window.dispatchEvent(new CustomEvent(release?'helm-release':'helm-pad',{detail:key}));
  }
  function hardware(e){
    if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.type==='keydown'&&workstation&&field?.isConnected&&
       (e.target===keyButton||e.target===document.body||e.target===panel.querySelector('[data-action=close]')||e.target.matches?.('[data-action=speed]'))&&
       (e.key.length===1||['Backspace','Enter'].includes(e.key))){
      e.preventDefault();typeKey(e.key);return;
    }
    if(e.type==='keydown')scene?.press(e.key);
    if(active!=='games'||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
    if(e.target.closest?.('button')&&['Enter',' '].includes(e.key)&&e.target.matches(':focus-visible')&&
       !e.target.matches('.terminal-top [data-action=close],.arcade .selected,.arcade .react'))return;
    const key=mapKey(e.key.length===1?e.key.toLowerCase():e.key);
    if(!key)return;
    e.preventDefault();e.stopPropagation();
    if(!e.repeat||key.startsWith('Arrow'))pad(key,e.type==='keyup');
  }
  document.addEventListener('keydown',hardware,true);
  document.addEventListener('keyup',hardware,true);
  function startPractice(restart=false){
    if(active!=='typing')return;
    cleanup?.();
    const phrase='pilot the ship through the quiet stars and guide the crew safely home past saturn and the moon ';
    content.innerHTML=`<div class="practice"><output></output>
      <p></p><input type="text" aria-label="Typing challenge" placeholder="Start typing to launch" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
      <button data-action="speed">Restart</button> <button data-go="projects">Projects</button></div>`;
    const out=content.querySelector('output'),line=content.querySelector('p');
    const input=field=content.querySelector('input');
    keyButton.hidden=true;
    if(restart)practiceSession=null;
    input.value=practiceSession?.value||'';
    const paused=practiceSession?.elapsed||0;
    let started=0,tick,best=0;
    const seconds=()=>Math.min(30,paused+(started?(performance.now()-started)/1000:0));
    try{best=Number(localStorage.getItem('vlad.typing.best'))||0;}catch{}
    function score(){
      const elapsed=seconds();
      const value=input.value,target=phrase.repeat(Math.ceil(value.length/phrase.length)+2);
      let correct=0;
      for(let i=0;i<value.length;i++)if(value[i]===target[i])correct++;
      const wpm=Math.round(correct*12/Math.max(1,elapsed));
      const accuracy=value.length?Math.round(correct/value.length*100):100;
      if(elapsed>=30){
        clearInterval(tick);input.readOnly=true;
        best=Math.max(best,wpm);
        try{localStorage.setItem('vlad.typing.best',best);}catch{}
      }
      out.textContent=Math.ceil(30-elapsed)+'s   ·   '+wpm+' WPM   ·   '+accuracy+'%   ·   Best '+best;
      line.textContent=input.readOnly?'Flight complete. Restart for another run.':target.slice(value.length,value.length+68).replace(/^ /,'␣');
      input.classList.toggle('miss',correct<value.length);
    }
    input.onpaste=e=>e.preventDefault();
    input.oninput=()=>{
      if(!started&&input.value){started=performance.now();tick=setInterval(score,250);}
      score();
    };
    cleanup=()=>{
      clearInterval(tick);
      practiceSession={value:input.value,elapsed:seconds()};
    };
    score();
    if(!matchMedia('(pointer: coarse)').matches)input.focus({preventScroll:true});
  }
  function clear(){
    workstation=false;shift=false;
    keyButton.setAttribute('aria-pressed','false');
    panel.classList.remove('with-keys');
    field=null;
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
  let story;
  async function biography(host){
    const timeline=document.createElement('ol');
    timeline.className='chapters';
    host.append(timeline);
    try{
      story??=fetch('./about.html').then(r=>{
        if(!r.ok)throw Error('About unavailable');
        return r.text();
      });
      const doc=new DOMParser().parseFromString(await story,'text/html');
      if(!timeline.isConnected)return;
      const art=['./profile.jpg','./media/yt-video-1.jpg',projects[0].previewImg,$('.cred-ccp-media img').getAttribute('src')];
      const steps=[...doc.querySelectorAll('.about-chapter')].map((chapter,i)=>[
        chapter.querySelector('h3').textContent,chapter.querySelector('p').textContent.trim(),art[i]
      ]);
      steps.push(['Next orbit','I want to bring my interests in accessible apps, machine learning and cloud development into a 500-hour OJT starting December 2026.',projects[1].previewImg]);
      for(const [title,copy,src] of steps){
        const item=document.createElement('li');
        item.innerHTML='<img loading="lazy" alt=""><div><h3></h3><p></p></div>';
        item.querySelector('img').src=src;
        item.querySelector('h3').textContent=title;
        item.querySelector('p').textContent=copy;
        timeline.append(item);
      }
    }catch{story=null;timeline.remove();}
  }
  function settings(){
    const select=(key,title,options)=>'<label>'+title+'<select name="'+key+'">'+options.map(v=>'<option '+(v===prefs[key]?'selected':'')+'>'+v+'</option>').join('')+'</select></label>';
    return `<button class="speed-start" data-action="speed">⌨ &nbsp; Flight Typing · 30 seconds</button><div class="switches">${select('graphics','Graphics',['High','Balanced','Lite'])}
      ${select('lighting','Cabin lights',['Daylight','Amber','Night'])}
      <label>Camera zoom<input type="range" name="zoom" min=".8" max="1.65" step=".05" value="${prefs.zoom}"></label>
      <label>Reduce motion<input type="checkbox" name="reduce" ${prefs.motion?'':'checked'}></label>
      <button data-action="sound" aria-pressed="${prefs.sound}">Ambient audio</button>
      <button data-action="fullscreen">Fullscreen</button><button data-action="reset">Reset camera</button></div>`;
  }
  // Only online turns after opt-in can enter worker history.
  const crew={mango:{},pixel:{}};
  const conversations={mango:[],pixel:[]};
  const friends={};
  const topics={};
  const apps=[
    [/cert|vault|credential|education/,'education'],[/skill|tech|tool/,'tech-stack'],
    [/project|\bwork\b|gallery/,'projects'],[/media|video|experience|tide/,'experience'],
    [/phone|contact|email/,'contact'],[/profile|about|resume|résumé|hologram/,'profile'],
    [/setting|control/,'settings'],[/orbit|navigation|destination|star chart/,'navigation'],
    [/game|arcade|console/,'games'],[/pixel/,'pixel'],[/vld|mango/,'mango']
  ];
  let observing=false;
  function observe(on){
    if(!scene)return;
    if(active)close();
    observing=on;
    root.classList.toggle('observing',on);
    root.querySelector('[aria-label="Panoramic view"]').setAttribute('aria-pressed',on);
    prefs.zoom=1;
    scene.observe(on);
    $('.target-tag').textContent='';
    say(on?'Drag to look around · Zoom to approach':'',2500);
  }
  function travel(index){
    prefs.route=index;
    $('.route span').textContent=routes[index];
    if(active)close();
    scene?.travel();say('Course set   /   '+routes[index],2200);
  }
  function chat(key){
    const mango=key==='mango';

    const memory=crew[key];
    content.innerHTML=`<div class="crew-link"><small>${mango?'VLD-01   /   HOST':'PIXEL   /   FLIGHT SYSTEMS'}</small>
      <select aria-label="Robot reply mode" data-mode><option value="auto">Auto · offline AI</option><option value="guide">Guide only</option><option value="online">Online · cloud</option></select></div>
      <div role="log" class="dialogue"></div>
      <form class="radio"><input aria-label="Message robot" maxlength="300" placeholder="Ask anything or give an order" required><button>Send</button><button type="button" data-stop hidden>Stop</button></form>
      <p class="ai-note" role="status"></p>
      <div class="crew-controls">${['Wave','Dance','Left','Right','Dock','Patrol'].map(a=>'<button data-order="'+a.toLowerCase()+'">'+a+'</button>').join('')}</div>
      <div class="station-list">${buttons(mango?['games','profile','projects']:['games','projects','tech-stack','education','navigation'])}<button data-action="talk">${mango?'Any secrets?':'Run diagnostics'}</button></div>`;
    const log=content.querySelector('.dialogue'),form=content.querySelector('form');
    const history=conversations[key];
    const mode=content.querySelector('[data-mode]'),note=content.querySelector('.ai-note');
    const stop=form.querySelector('[data-stop]'),submit=form.querySelector('button');
    mode.value=memory.mode||'auto';
    const status=content.querySelector('.crew-link small'),standby=status.textContent;
    let pending=0,controller,stream,timeout;
    function cancel(){
      pending++;
      clearTimeout(timeout);
      controller?.abort();controller=null;
      stream?.remove();stream=null;
      stop.hidden=true;submit.hidden=false;
      status.textContent=standby;
    }
    cleanup=cancel;
    function modeHint(){
      note.textContent=mode.value==='online'?'New questions and recent online replies go to Vlad’s chat service.':
        mode.value==='guide'?'Local portfolio answers and commands. No model download.':
        memory.ready?'On-device AI · Messages stay on this device.':downloadNote;
    }
    modeHint();
    stop.onclick=()=>{cancel();modeHint();};
    mode.onchange=()=>{
      cancel();
      memory.mode=mode.value;
      memory.online=mode.value==='online';
      memory.turns=[];
      memory.offer=null;
      modeHint();
    };
    function send(text,user=false,remember=true){
      if(remember){
        history.push({text,user});
        if(history.length>28)history.shift();
      }
      const line=document.createElement('p');
      line.textContent=text;
      line.classList.toggle('outgoing',user);
      log.append(line);
      if(log.childElementCount>28)log.firstChild.remove();
      log.scrollTop=log.scrollHeight;
      return line;
    }
    for(const line of history)send(line.text,line.user,false);
    if(!history.length)send(mango?'I’m VLD-01. Ask for a project recommendation, tell me to dance or challenge me to rock paper scissors.':'PIXEL ready. I handle flight and systems. Try “dim the lights”, “take us to Mars” or “scan the keyboard”.');
    const replies=mango?[
      'Look up Manga Haven in Projects. I’m still overdue on volume 42.',
      'Try the media console for TenthTide Vibes. I asked for a cameo. Apparently I blink too much.',
      'FSLAMES helps people learn Filipino Sign Language offline. No satellite required.'
    ]:['Detected '+projects.length+' builds. Search for Python on the main screen.',
      'Tap Vlad’s hologram for his résumé.','Gravity online. Everything still falls into the backlog.'];
    let index=0;
    const orders={wave:'Hello, captain!',dance:mango?'Mango tango activated.':'Calibrating my disco gyroscope.',
      left:'Moving to the port side.',right:'Moving to starboard.',
      dock:'Returning to my charger.',patrol:'I’ll resume my rounds when you leave.'};
    function answer(text){
      const q=text.toLowerCase().trim();
      const introduction=text.match(/^(?:my name is|call me|i go by)\s+([\p{L} '-]{1,30})/iu);
      if(introduction){
        friends[key]=introduction[1].trim();
        scene?.command(key,'wave');
        return 'Welcome aboard, '+friends[key]+'. I’ll remember that until this tab closes.';
      }
      const visitor=friends[key]||'Captain';
      if(/^(?:what(?: is|.s) my name|my name|(?:do you )?(?:remember|know) my name|who am i)[?!. ]*$/.test(q))return friends[key]?'You’re '+visitor+'.':'I call you Captain. Try “call me Sam” to change it.';
      if(/^(forget|clear chat)/.test(q)){
        delete friends[key];
        history.length=0;delete topics[key];log.replaceChildren();
        for(const name of Object.keys(memory))delete memory[name];
        mode.value='auto';modeHint();
        return 'Local log cleared.';
      }
      if(/^(no|nope|no thanks|never mind|stop|cancel|don.t|not now)[.!? ]*$/.test(q)){
        delete memory.proposal;delete memory.match;memory.offer=null;
        return 'Standing by. No changes made.';
      }
      const hr=interview(q,memory,key);
      if(hr){
        delete memory.proposal;memory.offer=null;
        scene?.command(key,'listen');
        return hr;
      }
      if(hypothetical(q)){
        delete memory.proposal;memory.offer=null;
        return null;
      }
      const negated=negative(q);
      if(negated&&/\b(open|launch|play|turn|dim|move|fly|go|switch|close|start|change|take|wave|dance|dock)\b/.test(q)){
        delete memory.proposal;memory.offer=null;
        if(!/^(why|how|what|when|where)\b/.test(q))return 'Standing by. No changes made.';
      }
      const command=!negated&&interpret(q,memory,{key,stations,routes,scene,prefs,apps,projects,orders,travel,observe,answer});
      if(command)return command;
      if(/^(?:thank(?:s| you)|nice job|well done|good (bot|job)|awesome)[.! ]*$/.test(q)){
        scene?.command(key,'celebrate');
        return mango?'Anytime, '+visitor+'. I’ll put that on my performance review.':'Compliment logged. Fans spinning at a perfectly normal speed.';
      }
      if(/\b(i.m|i am|feeling|feel|had a)\b.*\b(sad|tired|stressed|rough day|lonely)\b/.test(q)){
        scene?.command(key,'listen');
        return 'Sorry it’s been a rough one, '+visitor+'. Want a quieter view? Say “fly to deep space” or ask me for a joke.';
      }
      if(/how (are|r) (you|u)|how.s it going|what.s up/.test(q)){
        scene?.command(key,'wave');
        return mango?'Fully charged. PIXEL has stopped vacuuming my snacks, so things are looking up. How about you?':'Running smoothly. I found three bugs and one mango peel.';
      }
      if(/who are you|introduce yourself|your name|are you (real|ai)|what can you do|^help[.!?]*$/.test(q)){
        scene?.command(key,'wave');
        return mango?'I’m VLD-01, Vlad’s desk host. I can show you his builds or play Connect Four. Winner gets the last mango.':'PIXEL here. Flight drone, systems guide and occasional arcade rival. Try “fly to the Moon” or “play asteroid run”.';
      }
      if(/where are we|current (orbit|location)|where am i/.test(q))return 'We’re in '+routes[prefs.route]+'. Try “fly to Saturn”.';
      if(/joke|make me laugh/.test(q)){
        scene?.react(key);
        return mango?'Why did the developer leave Earth? Too many dependencies in the atmosphere.':'I told the keyboard a joke. It lost Control.';
      }
      if(!negated&&/typing (test|challenge)|practice typing|flight typing/.test(q)){
        open('typing');return 'Keyboard ready. The clock starts with your first character.';
      }
      const game=[/tic.?tac|noughts/,/connect.?(four|4)/,/2048/,/asteroid/,/memory/,/reaction/].findIndex(r=>r.test(q));
      const requested=projects.find(p=>q.includes(p.title.toLowerCase())||q.includes(p.id.replaceAll('-',' '))||q.includes(p.id));
      if(!requested&&topics[key]?.id&&/^(open|show) (it|that|that one|the project)[.!?]*$/.test(q)){
        open('projects',false,{project:topics[key]});
        return 'Opened '+topics[key].title+'.';
      }
      const launch=!negated&&order(q)&&/\b(open|show|launch|play|start|browse|load|view|pull up|bring up|take me to|go to|switch to)\b/.test(q);
      const station=game>=0?'games':requested?'projects':apps.find(([pattern])=>pattern.test(q))?.[1];
      if(launch&&station&&station!==key){
        if(requested)topics[key]=requested;
        open(station,false,{game,project:requested});
        return 'Opened '+(requested?.title||stations[station])+'.';
      }
      if(/celebrate|high five/.test(q)){scene?.react(key);return 'Victory protocol engaged!';}
      scene?.command(key,'listen');
      if(/credential|certif|cybersecurity|ccp|degree|gwa/.test(q)){
        topics[key]='education';
        return 'Vlad’s CS average is 1.77. His credentials include CCP, Cisco Data Analytics Essentials and Python, Django & AWS. Say “open vault” for the originals and CCP verification.';
      }
      if(topics[key]==='education'&&/verify|issuer|issued|which one/.test(q))return $('.cred-ccp-id').textContent.trim()+' · Say “open vault” for verification.';
      if(topics[key]==='education'&&/more|school|college|where|study|studied/.test(q))return $('.cred-school').textContent.trim()+' · '+$('.cred-degree-title').textContent.trim()+' · '+$('.cred-degree-timeline').textContent.trim();
      const prior=topics[key];
      if(requested)topics[key]=requested;
      if(prior?.id&&!requested&&/repo|github|link|demo/.test(q))return prior.liveUrl||prior.repoUrl||'Say “open it” for the project details.';
      const p=requested||(prior?.id&&(/\b(it|that|its|this project|his role)\b/.test(q)||/^(more|why|how|when|details|stack|what stack|go on|tell me more|what tools|what technologies|what was his role)[?!. ]*$/.test(q))?prior:null);
      if(p){
        if(/challenge|problem|why|solve/.test(q))return p.caseStudy?.problem||p.summary;
        if(/approach|how (did|does|was)|architecture/.test(q))return p.caseStudy?.approach||p.summary;
        if(/highlight|detail|more/.test(q))return p.highlights?.filter(x=>!x.includes('[ADD')).slice(0,2).join(' ')||p.summary;
        if(/stack|technolog|language|used|tool/.test(q))return p.title+' uses '+p.stack.join(', ')+'.';
        if(/role|when|year|contribution/.test(q))return p.title+' · '+p.year+' · '+p.role;
        return p.title+' — '+(requested?p.subtitle:p.summary)+'. Ask about the stack or Vlad’s role.';
      }
      if(/^(work|builds?)\W*$/.test(q))return answer('featured');
      if(/^(hi|hello|hey)[.!? ]*$/.test(q))return mango?'Hey! Saving a mango for you.':'Signal locked. Welcome aboard.';
      if(/^(secret|diagnostic[s]?)[.!? ]*$/.test(q))return replies[index++%replies.length];
      if(mode.value!=='guide'&&!/\b(vlad|his|him|he|portfolio|projects?|skills?|stack|contact|email|tide|resume|résumé|hire)\b/.test(q)&&!/^(\w+|tech stack)[.!?]*$/.test(q))return null;
      const technology=projects.flatMap(p=>p.stack).find(t=>t.length>2&&q.includes(t.toLowerCase()));
      if(technology){
        memory.list=projects.filter(p=>p.stack.includes(technology));memory.cursor=0;topics[key]=memory.list[0];
        return technology+' appears in '+memory.list.map(p=>p.title).join(', ')+'. Ask about one by name or position.';
      }
      if(/game|play|challenge/.test(q))return 'Select Arcade below and I’ll meet you for Tic-Tac-Toe or Connect Four.';
      if(/skill|stack|tool/.test(q))return 'Python for machine learning, Kotlin for Android and React for the web. The left monitor links tools to projects.';
      if(/video|tide|edit/.test(q))return 'Vlad edits Facebook videos and ads and runs TenthTide Vibes with 2.5K subscribers. Try the media tablet.';
      if(/contact|email|hire/.test(q))return 'Use the phone or email mereziko@gmail.com.';
      if(/about vlad|who is vlad|school|career|background|resume|résumé/.test(q)||(mode.value==='guide'&&/vlad/.test(q)))return 'Vlad studies Computer Science at PHINMA UPang College of Urdaneta. He builds apps, reviews AI datasets and edits videos. Download his résumé at the projector.';
      scene?.command(key,'listen');
      return null;
    }
    form.onsubmit=async e=>{
      e.preventDefault();
      const text=form.querySelector('input').value.trim();
      if(!text)return;
      cancel();modeHint();
      const run=pending;
      const context=history.slice(-8);
      send(text,true);form.reset();
      const reply=answer(text);
      if(reply){send(reply);return;}
      const current=()=>run===pending&&form.isConnected;
      const turns=memory.turns||[];
      const local=mode.value==='auto';
      const info={page:'desk-'+key,lastTopic:topics[key]?.title||routes[prefs.route],pendingOffer:memory.offer};
      let result;
      scene?.command(key,'listen');
      if(local||memory.online){
        stop.hidden=false;submit.hidden=true;
        status.textContent=stations[key]+' · Thinking…';
      }
      if(local){
        controller=new AbortController();
        const {signal}=controller;
        // Slow devices can keep generating while the visitor sees progress.
        // Only time out when the operation stops making progress.
        const heartbeat=()=>{
          clearTimeout(timeout);
          timeout=setTimeout(()=>controller?.abort(),150000);
        };
        heartbeat();
        try{
          const output=await offlineReply({
            prompt:robotPrompt(key,projects,topics[key],routes[prefs.route],friends[key],text),
            text,signal,
            history:context.map(line=>({role:line.user?'user':'assistant',content:line.text})),
            progress:line=>{
              if(!current())return;
              heartbeat();
              note.textContent=line;
              status.textContent=line.includes('%')?line:stations[key]+' · Thinking…';
            },
            partial:line=>{
              if(!current()||!line)return;
              heartbeat();
              if(!stream)stream=send(line,false,false);
              else stream.textContent=line;
              log.scrollTop=log.scrollHeight;
            }
          });
          if(!current())return;
          result={reply:output,source:'device'};
          memory.ready=true;
          modeHint();
        }catch(error){
          if(!current())return;
          memory.ready=false;
          note.textContent='Offline guide active. '+(error instanceof SetupError?error.message:
            signal.aborted?'AI timed out. Ask again to retry.':'Local AI could not start in this browser.');
        }
      }
      if(!result)result=await fetchWorkerTurn(text,turns,{
        ...(memory.online?{}:{apiUrl:''}),timeoutMs:8000,context:info
      });
      if(!current())return;
      cancel();
      const line=result.reply.replace(/^\s*\*[^*]+\*\s*(Translation:\s*)?/i,'').replace(/\bVLD-1\b/g,stations[key]);
      if(memory.online&&result.source==='api'){
        memory.turns=[...turns,{role:'user',content:text},{role:'assistant',content:line.slice(0,300)}].slice(-8);
      }
      memory.offer=result.pendingOffer;
      scene?.command(key,mango?'wave':'listen');
      send((memory.online&&result.source==='fallback'?'Local guide · ':'')+line);
    };
    for(const b of content.querySelectorAll('[data-order],[data-action=talk]'))b.onclick=()=>{
      cancel();modeHint();send(answer(b.dataset.order||'secret'));
    };
  }
  function open(key,instant=false,request={}){
    if(key==='observe')return observe(!observing);
    if(key?.startsWith('featured-')){
      request.project=projects.filter(p=>p.featured)[Number(key.slice(-1))];
      key='projects';
    }
    if(key==='lights'){
      prefs.lighting=({Daylight:'Amber',Amber:'Night',Night:'Daylight'})[prefs.lighting];
      scene.configure();say(prefs.lighting+' lights',1200);return;
    }
    if(key==='jump'){
      prefs.route=(prefs.route+1)%routes.length;
      $('.route span').textContent=routes[prefs.route];scene.travel();say(routes[prefs.route],1600);return;
    }
    if(!stations[key] && key!=='typing' && key!=='menu') return;
    if(panel.hidden)lastFocus=document.activeElement;
    const opponent=active==='pixel'?'pixel':'mango';
    clear(); active=key;
    if(key==='projects'||key==='typing')monitorApp=key;
    workstation=key==='typing'||!!request.keyboard;
    panel.classList.toggle('with-keys',workstation);
    const onScreen=scene?.focus(key,panel,workstation);
    panel.classList.toggle('on-screen',!!onScreen);
    panel.dataset.device=key;
    const viewer={education:'cert',experience:'video',games:'game'}[key];
    if(onScreen&&viewer){
      const layer=$('#'+viewer+'-modal');
      const back=layer.querySelector('button');
      const oldText=back.textContent;
      back.textContent='← '+(viewer==='game'?'Arcade':viewer==='video'?'Reels':'Archive');
      panel.querySelector('.terminal-box').append(layer);

      cleanup=()=>{
        if(!layer.hidden)back.click();
        certImage.classList.remove('expanded');
        back.textContent=oldText;
        document.body.append(layer);
      };
    }
    $('.target-tag').textContent='';
    say('');
    root.classList.toggle('still',!prefs.motion);
    const display=()=>{
      say('');
      panel.classList.toggle('conversation',key==='mango'||key==='pixel');
      root.classList.add('engaged');
      panel.hidden=false;
      for(const el of root.children) el.inert=el!==panel&&!(el===canvas&&onScreen);
      keyButton.setAttribute('aria-pressed',String(workstation));
      keyButton.hidden=!onScreen||!['projects','contact','pixel','mango'].includes(key);
      $('#station-name').textContent=key==='typing'?'Flight Typing':stations[key]||'All stations';
      content.scrollTop=0;
      panel.querySelector('[data-action=close]').focus({preventScroll:true});
      if(key==='menu'){
        content.innerHTML='<div class="station-list">'+buttons(Object.keys(stations))+'<a href="?classic">Classic portfolio ↗</a></div>';
      }else if(key==='profile'){
        content.innerHTML=`<div class="bio"><img src="./profile.jpg" alt="Vlad Neri"><div><h2>Mikael Vladimir M. Neri</h2><p>${$('.about-editorial-quote').textContent.trim()}</p><a href="./Neri_Vladimir_Resume.pdf" download>Download résumé ↓</a> <a href="./about.html">Full bio ↗</a></div></div>`;
        const metrics=$('.legacy-hero .metrics-strip').cloneNode(true);
        metrics.classList.add('is-revealed'); biography(content);content.append(metrics);
      }else if(key==='typing')startPractice();
      else if(key==='settings')content.innerHTML=settings();
      else if(key==='navigation'){
        content.innerHTML='<div class="course-head"><button data-action="observe">'+(observing?'Return to desk':'Panoramic view')+'</button><span>In orbit &nbsp; '+routes[prefs.route]+'</span></div>'+
          '<div class="station-list">'+routes.map((name,i)=>'<button data-route="'+i+'" aria-pressed="'+(i===prefs.route)+'"><img src="./assets/flight/course-'+i+'.webp" alt=""><span>'+name+'</span></button>').join('')+
          buttons(['settings'])+'</div><a class="map-credit" href="./assets/flight/credits.txt" target="_blank" rel="noopener">Planet maps by Solar System Scope · CC BY 4.0</a>';
      }else if(key==='pixel'||key==='mango'){
        chat(key);
      }else if(key==='games'){
        content.textContent='Opening arcade…';
        const loading=content.firstChild;
        import('./arcade.js?v=13').then(({arcade})=>{
          if(active!==key||!content.contains(loading))return;
          const release=cleanup,stop=arcade(content,scene,opponent,gameNames,{prefs,chirp,sound});
          cleanup=()=>{stop();release?.();};
          if(request.game>=0)content.querySelector('[data-game="'+request.game+'"]')?.click();
        }).catch(()=>{if(active===key)content.innerHTML='<button class="play-original">Play 2048</button>';});
      }else{
        section=document.getElementById(key);
        if(key==='contact')content.innerHTML='<div class="phone-contact"><img src="./profile.jpg" alt="" width="48" height="48"><div><strong>Vlad Neri</strong><div class="socials"><a href="https://github.com/NeriVlad21" target="_blank" rel="noopener">GitHub ↗</a> · <a href="https://www.linkedin.com/in/nerivlad21/" target="_blank" rel="noopener">LinkedIn ↗</a></div></div></div>';
        if(key==='projects'){
          content.innerHTML='<div class="monitor-tools"><input type="search" aria-label="Search projects" placeholder="Search projects…"><button class="speed-start" data-go="typing">Flight Typing ↗</button></div><p role="status"></p>';
          const details=$('#project-modal');
          if(onScreen){
            panel.querySelector('.terminal-box').append(details);
            $('#close-project-modal').textContent='← All projects';
          }
          const searchBox=field=content.querySelector('input');
          if(request.project)$('#filter-tab-all').click();
          searchBox.value=request.project?'':projectQuery;
          function search(){
            projectQuery=searchBox.value;
            const query=projectQuery.toLowerCase().trim();
            let found=0;
            for(const card of section.querySelectorAll('.vault-card')){
              const data=projects.find(item=>item.id===card.dataset.projectCardId);
              card.hidden=!JSON.stringify(data).toLowerCase().includes(query);
              if(!card.hidden) found++;
            }
            content.querySelector('p').textContent=found?'':'No matches. Try a different filter or keyword.';
          }
          searchBox.oninput=search;
          search();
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
        if(key==='experience'){
          section.prepend(section.querySelector('.reels-header'),$('#reels-strip'));
        }
        content.append(section);
        if(workstation&&!matchMedia('(pointer: coarse)').matches)field?.focus({preventScroll:true});
        if(request.project)window.__vladMascotBridge.openProject(request.project.id);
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
    if(active!=='settings'||!t.name)return;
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
    if(go)open(go,false,{keyboard:go==='projects'&&active==='typing'});
    if(route!==undefined)travel(Number(route));
    if(action==='keys'){
      if(!field?.isConnected)field=content.querySelector('input[type=search],.radio input,#contact-name,.practice input');
      toggleKeys(!workstation);
      if(!workstation&&!matchMedia('(pointer: coarse)').matches)field?.focus();
    }
    if(action==='speed'){if(active==='typing')startPractice(true);else open('typing');}
    if(action==='close')close();
    if(action==='sound')sound();
    if(action==='observe')observe(!observing);
    if(action==='previous'||action==='next')travel((prefs.route+routes.length+(action==='next'?1:-1))%routes.length);
    if(action==='reset'){
      if(observing)observe(false);
      prefs.zoom=1;scene?.reset();
      if(active==='settings'&&content.querySelector('[name=zoom]'))content.querySelector('[name=zoom]').value=1;
    }
    if(action==='fullscreen'){
      const task=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
      if(!task)say('Fullscreen unavailable on this browser.');
      task?.catch(()=>say('Fullscreen unavailable on this browser.'));
    }
    if(b.matches('.play-original'))window.openGame2048();
  });
  document.addEventListener('keydown',e=>{
    if(observing&&!active&&e.key==='Escape')return observe(false);
    if(e.key==='Escape'&&workstation&&active!=='typing'&&!panel.querySelector('#project-modal:not([hidden])')){toggleKeys(false);return;}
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
  import('./bridge.js?v=14').then(({bridge})=>{
    if(fallback)return;
    scene=bridge(canvas,prefs,(key,value)=>{
      if(key==='pad'||key==='release')return pad(value,key==='release');
      if(key==='key'){
        if(active==='projects'&&!workstation&&field?.isConnected)toggleKeys(true);
        return typeKey(value);
      }
      chirp();
      if(key==='keyboard')return open(monitorApp,false,{keyboard:true});
      open(key);
    },(key,x,y)=>{
      const tag=$('.target-tag');
      if(active)return;
      tag.textContent=key?.startsWith('featured-')?projects.filter(p=>p.featured)[Number(key.slice(-1))]?.title:key==='keyboard'?'Keyboard · '+(monitorApp==='typing'?'Flight Typing':'Projects'):key==='typing'?'Flight Typing':key==='mango'?'VLD-01 · Chat or drag':stations[key]||({lights:'Cycle cabin lighting',jump:'Jump to next orbit',observe:'Panoramic view'})[key]||'';
      tag.style.left=Math.max(8,Math.min(innerWidth-202,x+16))+'px';tag.style.top=Math.max(8,y-45)+'px';
    },offline,routes);
    clearTimeout(watchdog);
    if(!active)say(innerWidth<700?'Swipe to explore · Pinch to zoom':'Drag to look around  /  Select a device',3900);
  }).catch(offline);
}
