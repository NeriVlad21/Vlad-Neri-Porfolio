// Map each tile to its destination before the new tile appears. Game rules
// and the score remain in the existing Classic engine.
export function paths(before,dir){
  const incoming=new Map();
  const vertical=dir==='up'||dir==='down',reverse=dir==='down'||dir==='right';
  for(let lane=0;lane<4;lane++){
    const indices=[0,1,2,3].map(k=>vertical?k*4+lane:lane*4+k);
    if(reverse)indices.reverse();
    const occupied=indices.filter(k=>before[k]);
    for(let i=0,j=0;i<occupied.length;i++,j++){
      const from=occupied[i],sources=[from];
      if(before[from]===before[occupied[i+1]])sources.push(occupied[++i]);
      incoming.set(indices[j],sources);
    }
  }
  return incoming;
}

export function mergeDeck({play,say,tally,record,finish,signal,chirp,motion}){
  play.classList.add('tiles');
  const slots=Array.from({length:16},()=>play.appendChild(document.createElement('div')));
  let before,score=0,contact;
  const tile=value=>{
    const el=document.createElement('b');
    el.style.setProperty('--hue',[190,320,265,37,170,4,220,50,333,155,44][Math.log2(value)-1]??180);
    el.textContent=value;
    el.dataset.digits=String(value).length;
    return el;
  };
  function render(values,total,dir){
    const tracks=dir?paths(before,dir):new Map();
    for(const slot of slots)slot.replaceChildren();
    values.forEach((val,k)=>{
      if(!val)return;
      const dest=slots[k],sources=tracks.get(k)||[],merge=sources.length===2;
      const final=dest.appendChild(tile(val));
      if(!motion)return;
      for(const from of sources){
        if(!merge&&from===k)continue;
        const el=merge?dest.appendChild(tile(before[from])):final;
        const x=slots[from].offsetLeft-dest.offsetLeft,y=slots[from].offsetTop-dest.offsetTop;
        const slide=el.animate([{transform:'translate('+x+'px,'+y+'px)'},{transform:'none'}],
          {duration:112,easing:'cubic-bezier(.17,.68,.36,1)'});
        if(merge)slide.onfinish=()=>el.remove();
      }
      if(merge||!sources.length)final.animate([{transform:'scale(0)'},{transform:'scale(1.13)'},{transform:'none'}],
        {delay:dir?105:0,duration:142,fill:'backwards'});
    });
    const gained=total-score;
    score=total;before=values;
    tally.textContent=total+' pts';
    if(gained){
      chirp(340,730);
      const delta=document.createElement('small');
      delta.textContent=' +'+gained;tally.append(delta);
      if(motion)delta.animate([{opacity:1},{opacity:0,transform:'translateY(-18px)'}],600).onfinish=()=>delta.remove();
    }else if(dir)chirp(170,240);
    const best=record('2048',total);
    say((best?'Best '+best+' · ':'')+'Swipe or use arrows');
  }
  window.addEventListener('game2048',({detail:{type,value}})=>{
    if(type==='gameover')finish('Out of moves · A to retry',false);
    if(type==='win'||type==='milestone'){
      say(value+' tile! Keep merging.');chirp(500,1500);
      if(type==='win')play.classList.add('victory');
    }
  },{signal});
  const game=window.__vladMascotBridge.mount2048(render);
  signal.addEventListener('abort',game.close,{once:true});
  play.onpointerdown=e=>{contact=e;play.setPointerCapture(e.pointerId);};
  play.onpointerup=e=>{
    if(contact?.pointerId!==e.pointerId||play.inert)return;
    const dx=e.clientX-contact.clientX,dy=e.clientY-contact.clientY;
    contact=null;
    if(Math.max(Math.abs(dx),Math.abs(dy))<15)return;
    game.move(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');
  };
  return key=>{if(key.startsWith('Arrow'))game.move(key.slice(5).toLowerCase());};
}
