// Only the visitor's own words reach this command interpreter. Online replies
// are displayed as text and cannot operate the ship.
const destinations=[/earth|home planet/,/moon|luna\b/,/saturn|ringed planet/,/deep space|void/,/nebula|veil/,/hyper ?space|warp speed/,/mars|red planet/,/jupiter|gas giant/,/asteroid (belt|field)|asteroids/,/black hole|singularity/,/spiral|galax/];
const notes=[
  'Watch the city lights on the night side. The clouds move separately from the surface.',
  'Look along the edge of the shadow for lunar craters.',
  'Try the panoramic view to see the gaps in the rings.',
  'This is the quietest course on our chart.',
  'Look for the dark dust lanes cutting through the bright gas.',
  'The streaks fan out from our flight path.',
  'Iron-rich dust gives Mars its rusty color.',
  'Look for the cloud bands on the largest planet in our solar system.',
  'Rocks pass at different depths. Try “play asteroid run” to dodge them.',
  'The bright arcs show how light from an orbiting disk bends around a black hole.',
  'Look for spiral arms around the bright nucleus.'
];
const gestures=[
  [/\b(dance|groove|spin)\b/,'dance'],[/\b(wave|salute)\b/,'wave'],[/\b(patrol|roam|resume (patrol|rounds))\b/,'patrol'],
  [/\b(left|port)\b/,'left'],[/\b(right|starboard)\b/,'right'],[/\b(dock|recharge|charge|home)\b/,'dock']
];

export function interpret(q,m,{key,stations,routes,scene,prefs,apps,projects,orders,travel,observe,answer}){
  const mango=key==='mango';
  const yes=/^(yes|yeah|yep|ok(ay)?|sure|please|do it|let.s go|go ahead|sige|oo)\b/.test(q);
  const proposal=m.proposal;
  delete m.proposal;
  if(yes&&proposal)return answer(proposal);
  const offer=m.offer;
  if(yes&&offer){
    m.offer=null;
    const command=({show_projects:'projects',open_project:'projects',open_tech:'skills',open_certs:'certificates',open_contact:'contact',open_resume:'profile',open_about:'profile',open_game:'2048',tell_joke:'joke'})[offer.type];
    if(command)return answer('open '+command);
  }
  const challenge=/\brock[\s,/-]+paper\b|\bplay (?:a game of )?(?:rock|rps)\b/.test(q);
  if(challenge||
     /^(?:(?:i )?(?:choose|pick|throw|play|go with) )?(rock|paper|scissors)[.!?]*$/.test(q)){
    const choices=['rock','paper','scissors'];
    if(!m.match||challenge){
      m.match=[0,0];
      return 'First to three. Choose rock, paper or scissors.';
    }
    const pick=choices.findIndex(x=>q.includes(x)),bot=Math.floor(Math.random()*3);
    const draw=pick===bot,win=(pick-bot+3)%3===1;
    if(!draw)m.match[win?0:1]++;
    const [you,me]=m.match,end=Math.max(you,me)===3;
    if(end)delete m.match;
    scene?.command(key,end?'celebrate':draw?'listen':'wave');
    return 'I chose '+choices[bot]+'. '+(draw?'Draw.':win?'You win this round.':'My point.')+' You '+you+' – '+me+' '+stations[key]+(end?(you>me?' · You won!':' · Match to me!'):' · Again?');
  }
  const route=destinations.findIndex(r=>r.test(q));
  const fly=/\b(jump|travel|go|take|fly|set|warp|visit|switch|head|bring|plot|navigate|cruise|show|explore|orbit|transport|launch|land)\b/.test(q);
  const question=/^(?:please )?(?:how|why|what|when|where|which|is|does|do|would it|tell me|explain|describe)\b/.test(q);
  const there=route<0&&/there|that one|that planet|that destination/.test(q)?m.course:route;
  if(there>=0&&fly&&!question&&!/play|game/.test(q)){
    if(!scene)return 'Navigation needs the 3D desk.';
    m.course=there;
    travel(there);
    return (mango?'Buckle up! ':'Course locked. ')+routes[there]+'.';
  }
  if(route>=0&&!/play|game/.test(q)){
    if(m.mode!=='guide'&&question)return null;
    m.course=route;m.proposal='fly there';
    return routes[route]+' · '+notes[route]+' Shall I set a course?';
  }
  if(/panoram|look outside|observation (mode|deck)|window view/.test(q)&&scene){
    observe(true);return 'Enjoy the view.';
  }
  if(/next (stop|planet|destination|orbit)|surprise me/.test(q)&&scene){
    m.course=(prefs.route+1)%routes.length;
    travel(m.course);return 'Next stop, '+routes[m.course]+'.';
  }
  if(/\b(lights?|lighting|dim|bright|night mode|day mode|amber|darker|warmer|daylight)\b/.test(q)&&scene&&!question){
    const mode=/night|dim|dark|off|lower/.test(q)?'Night':/warm|amber|orange|gold/.test(q)?'Amber':
      /bright|day|white|on\b|restore|normal/.test(q)?'Daylight':null;
    if(!mode)return 'Try “dim the lights”, “warm lighting” or “daylight”.';
    prefs.lighting=mode;scene.configure();scene.command(key,'wave');
    return mango?({Night:'Lights low. Best seats in the galaxy.',Amber:'A little sunset for the cabin.',Daylight:'Good morning, captain!'})[mode]:'Cabin lighting set to '+mode.toLowerCase()+'.';
  }
  const who=/pixel/.test(q)?'pixel':/vld|mango/.test(q)?'mango':/\b(it|them|him|her)\b/.test(q)?m.unit||key:key;
  const move=/\b(move|hover|scan|inspect|stand|park|sit|float|go|head|fly|stay|come|send|position)\b/.test(q);
  const target=/keyboard|keys/.test(q)?'settings':apps.find(([test,id])=>!['mango','pixel'].includes(id)&&test.test(q))?.[1];
  if(move&&target&&scene&&!question&&!/open|launch|show|(?:go|take me) to /.test(q)){
    scene.command(who,'at:'+target);m.unit=who;
    return stations[who]+' moving to '+(target==='settings'?'the keyboard':stations[target])+'.';
  }
  if(scene&&/where (is|did)|locate/.test(q)&&/pixel|mango|vld/.test(q)){
    const place=scene.locate(who);
    return stations[who]+' is '+(place.startsWith('at:')?'by '+(place==='at:settings'?'the keyboard':stations[place.slice(3)]):
      ({manual:'at the spot you picked',left:'on the port side',right:'on the starboard side',patrol:'on patrol',dock:'at the charging dock'})[place])+'.';
  }
  const intent=gestures.find(([test])=>test.test(q))?.[1];
  const direct=move||/^(?:(?:hey |please |can you |could you |both |pixel |mango |vld-?01 |go |turn |return |back |to the )+)?(?:left|right|port|starboard|home|charge)\b/.test(q);
  if(intent&&!question&&(direct||!['left','right','dock'].includes(intent)||/\b(dock|recharge)\b/.test(q))&&!/open|show|play|launch|right now|all right|right\?/.test(q)){
    m.unit=who;
    scene?.command(who,intent);
    if(/both|together/.test(q))scene?.command(who==='pixel'?'mango':'pixel',intent);
    return who===key?orders[intent]:stations[who]+' received your order to '+intent+'.';
  }
  const rank=/\b(first|second|third|last|next|another)\b/.exec(q)?.[1];
  if(m.list?.length&&rank&&(/\b(one|project|build|item|open|show|about|another)\b/.test(q)||q.replace(/[.!?]/g,'')===rank)){
    const n=({first:0,second:1,third:2,last:m.list.length-1})[rank]??(m.cursor+1)%m.list.length;
    const chosen=m.list[n];
    if(!chosen)return 'I found only '+m.list.length+' in this group.';
    m.cursor=n;
    return answer((/open|launch|show/.test(q)?'open ':'tell me about ')+chosen.title);
  }
  const term=projects.flatMap(p=>p.stack).filter(t=>t.length>2&&q.includes(t.toLowerCase())).sort((a,b)=>b.length-a.length)[0];
  const recommendation=/recommend|suggest/.test(q)&&
    (term||/\b(projects?|builds?|portfolio|vlad|web|android|mobile|ai|machine learning)\b/.test(q)||/^(recommend|suggest)( one| something)?[.!?]*$/.test(q));
  const shortlist=recommendation||/which projects|showcase|featured|portfolio tour|best work|list (the |your |his )?projects|^projects?$/.test(q);
  if((shortlist||(term&&/projects?|built with|uses?/.test(q)))&&!projects.some(p=>q.includes(p.title.toLowerCase()))){
    const interest=/machine learning|\bai\b/.test(q)?/tensorflow|python|mediapipe/i:
      /android|mobile/.test(q)?/kotlin|android|flutter/i:/web/.test(q)?/html|react|javascript/i:null;
    m.list=projects.filter(p=>term?p.stack.includes(term):interest?p.stack.some(t=>interest.test(t)):p.featured);
    if(!m.list.length)return 'I couldn’t find that stack in the project archive. Try Python or React.';
    m.cursor=0;m.proposal='open first';
    return (mango?'I’d start with ':'Top match · ')+m.list.map(p=>p.title).join(' · ')+'. Open the first one?';
  }
}
