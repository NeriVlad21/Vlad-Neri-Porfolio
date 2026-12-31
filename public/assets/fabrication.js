import * as T from './vendor/three/three.module.js';

// Packed maps use height / roughness / metalness in R / G / B.
export function finish(name,repeat,color,roughness,bumpScale){
  const map=new T.TextureLoader().load(new URL('./flight/'+name+'.webp',import.meta.url).href);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(...repeat);
  map.anisotropy=8;
  return new T.MeshStandardMaterial({color,metalness:.94,roughness,bumpScale,
    bumpMap:map,roughnessMap:map,metalnessMap:map});
}

// Sweep a closed section along an arbitrary rail. Duplicate the surface
// at hard breaks so the thin chamfers catch light independently.
function loft(steps,section){
  const vertices=[],uv=[],indices=[];
  let prev=section(0);
  for(let i=1;i<=steps;i++){
    const next=section(i/steps);
    for(let j=0;j<prev.length;j++){
      const k=(j+1)%prev.length,n=vertices.length/3;
      vertices.push(...prev[j],...next[j],...next[k],...prev[k]);
      uv.push((i-1)/steps,j/8,i/steps,j/8,i/steps,(j+1)/8,(i-1)/steps,(j+1)/8);
      indices.push(n,n+1,n+2,n,n+2,n+3);
    }
    prev=next;
  }
  // Close both ends of the convex profile with flat, independent normals.
  for(const side of [0,1]){
    const end=section(side),n=vertices.length/3;
    if(side===1)end.reverse();
    for(let j=0;j<end.length;j++){
      vertices.push(...end[j]);uv.push(j/end.length,side);
      if(j>1)indices.push(n,n+j-1,n+j);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

export function curve(w,x){
  return (w>3?.32:.154)*(2*x/w)**2;
}
export function glassPanel(w,h){
  const panel=new T.PlaneGeometry(w,h,64);
  const p=panel.attributes.position;
  for(let i=0;i<p.count;i++)p.setZ(i,curve(w,p.getX(i)));
  panel.computeVertexNormals();
  return panel;
}

export function chassis(p,w,h,{mesh,box,rounded,batch,black,trim,steel,bezel,gold,ice}){
  const radius=h/2+.061;
  // Die-cast magnesium back, recessed seal, and polished perimeter.
  const section=(width,height,front,rear,bevel)=>loft(80,u=>{
    const x=(u-.5)*width,z=curve(w,x);
    const edge=T.MathUtils.smoothstep(Math.abs(x),width*.5-.085,width*.5);
    const a=height-Math.min(.06,height*.12)*edge,b=bevel;
    const f=z+front-edge*b*.5,r=z+rear+edge*b*.5;
    return [[x,-a+b,f],[x,a-b,f],[x,a,f-b],[x,a,r+b],[x,a-b,r],
      [x,-a+b,r],[x,-a,r+b],[x,-a,f-b]];
  });
  mesh(p,section(w+.125,radius,.061,-.117,.023),bezel,0,0,0);
  mesh(p,section(w+.082,radius-.015,.102,.046,.01),black,0,0,0);
  for(const s of [-1,1]){
    rounded(p,s*(w/2+.039),0,curve(w,w/2+.039)-.021,.019,h-.03,.105,.009,trim);
    const y=s*(h/2+.051);
    mesh(p,section(w-.13,.0035,.071,.052,.002),s<0?ice:steel,0,y,0);
    const x=s*(w/2-.38);
    const holes=Array.from({length:18},(_,i)=>{
      const a=x+(i-8.5)*.027;
      return [a,-h/2-.032,.105+curve(w,a),.012,.012,.005];
    });
    batch(p,holes,trim);
  }
  // Slotted die-cast spine, flared feet and isolating rubber pads.
  const base=-p.position.y+.106,top=-h/2+.155;
  const spine=new T.Shape();
  spine.moveTo(-.214,base);spine.lineTo(-.148,top);spine.lineTo(.148,top);
  spine.lineTo(.214,base);spine.closePath();
  const slot=new T.Path(),cy=(top+base)/2;
  slot.absellipse(0,cy,.073,(top-base)*.31,0,Math.PI*2,true);
  spine.holes.push(slot);
  const cast=new T.ExtrudeGeometry(spine,{depth:.108,bevelThickness:.015,bevelSize:.014,bevelSegments:3,curveSegments:10});
  mesh(p,cast,bezel,0,0,-.163);
  for(const side of [-1,1]){
    const foot=loft(18,u=>{
      const x=side*(.008+u*w*.206),z=-.08+u*.49;
      const y=base-.008-.041*u,f=.124-.056*u;
      const contour=[[-f,0],[-f+.017,.016],[f-.017,.016],[f,0],[f,-.028],[f-.016,-.042],[-f,-.042]];
      if(side>0)contour.reverse();
      return contour.map(([dz,dy])=>[x,y+dy,z+dz]);
    });
    mesh(p,foot,bezel,0,0,0);
    box(p,side*(w*.206-.049),base-.096,.381,.122,.022,.104,black);
  }
}

export function outfit({scene,put,mesh,rounded,box,ring,batch,cylinder,halo,texture,surface,
    black,trim,steel,bezel,gold,ice,warm,nav,deck,hologram,head,rotors,targets}){
  const copper=new T.MeshStandardMaterial({color:0xd69755,metalness:.91,roughness:.28});
  const dark=new T.MeshStandardMaterial({color:0x1b242c,metalness:.52,roughness:.38});
  const screws=[],fans=[],switches=[];
  const marks=document.createElement('canvas');marks.width=512;marks.height=1024;
  const ink=marks.getContext('2d');
  ink.strokeStyle='#909caa69';ink.lineWidth=2;
  ink.beginPath();ink.roundRect(12,14,488,996,39);ink.stroke();
  ink.fillStyle='#f7d49e';ink.font='bold 52px monospace';
  ink.fillText('VX   /   11',81,147);
  ink.font='25px monospace';ink.fillStyle='#beddff';
  ink.fillText('AUX. POWER BUS',82,207);
  for(let i=0;i<42;i++)ink.fillRect(75+i*8.5,257,2+((i*31)%5),46);
  for(let i=0;i<8;i++){
    ink.fillStyle=i<6?'#d99b55':'#8190a0';
    ink.beginPath();
    const x=70+i*45;
    ink.moveTo(x,906);ink.lineTo(x+20,906);ink.lineTo(x+40,861);ink.lineTo(x+20,861);ink.fill();
  }
  const stamp=texture(marks);
  const vent=new T.BoxGeometry(1,1,1);
  vent.rotateX(.28);
  const feet=new T.CylinderGeometry(1,1,1,6);
  const bolt=(x,y,z)=>screws.push([x,y,z,.031,.014,.031]);
  // Mirrored swept command banks flank the slate. The inner edge tracks
  // the wrist rest and opens around the handheld console.
  for(const s of [-1,1]){
    const pod=put(scene,new T.Group(),0,0,0);
    pod.name=s<0?'settings':'navigation';
    targets.push(pod);
    const rail=(u,a,b,h,d)=>{
      const z=-2+u*6.52,x=5.98+.34*Math.sin(u*3.5)-.36*u;
      const t=T.MathUtils.smoothstep(u,.89,1);
      const y=h+.076*(1-u)-t*.15;
      const profile=[[a+.07,y],[b-.07,y],[b,y-.055],[b,y-d+.04],[b-.05,y-d],
        [a+.04,y-d],[a,y-d+.04],[a,y-.055]];
      if(s<0)profile.reverse();
      return profile.map(([dx,dy])=>[s*(x+dx),dy,z]);
    };
    for(const [a,b,y,d,m] of [[-.51,.99,.29,.34,dark],[-.49,.95,.36,.14,bezel],
        [-.42,.86,.395,.09,black],[-.37,.82,.421,.084,trim]]){
      mesh(pod,loft(48,u=>rail(u,a,b,y,d)),m,0,0,0);
    }
    for(const [dx,m] of [[-.368,warm],[.745,copper]]){
      mesh(pod,loft(48,u=>{
        const x=5.98+.34*Math.sin(u*3.5)-.36*u+dx;
        const y=.427+.076*(1-u)-T.MathUtils.smoothstep(u,.89,1)*.15;
        const line=[[x,y],[x+.029,y],[x+.029,y-.02],[x,y-.02]];
        if(s<0)line.reverse();
        return line.map(([a,b])=>[s*a,b,-2+u*6.52]);
      }),m,0,0,0);
    }
    const flank=put(pod,new T.Group(),s*6.017,.413,3.357);
    flank.rotation.y=-s*.21;flank.rotation.x=.028;
    rounded(flank,0,0,0,.943,1.476,.045,.078,dark).rotation.x=-Math.PI/2;
    const plate=surface(flank,0,.043,0,.849,1.396,stamp);
    plate.rotation.x=-Math.PI/2;plate.material.transparent=true;
    batch(flank,Array.from({length:10},(_,j)=>[0,.054,-.155+j*.055,.598,.024,.023]),black,vent);
    batch(flank,[-1,1].flatMap(a=>[-1,1].map(b=>[a*.376,.05,b*.587,.029,.01,.029])),steel,feet);
    const fascia=put(pod,new T.Group(),s*6.18,.475,1.34);
    fascia.rotation.y=-s*.093;fascia.rotation.x=.012;
    rounded(fascia,0,0,0,.914,3.21,.05,.115,black).rotation.x=-Math.PI/2;
    batch(fascia,Array.from({length:19},(_,j)=>[0,.063,-1.43+j*.055,.73,.046,.025]),bezel);
    const knob=cylinder(fascia,0,.119,.028,.331,.192,dark);
    knob.userData.control=s<0?'lights':'jump';
    const ribs=Array.from({length:52},(_,i)=>{
      const a=i*Math.PI/26;
      return [.33*Math.sin(a),.131,.028+.33*Math.cos(a),.013,.119,.013];
    });
    batch(fascia,ribs,trim,feet).userData.control=knob.userData.control;
    const collar=ring(fascia,0,.205,.028,.322,.018,copper);collar.rotation.x=Math.PI/2;
    cylinder(fascia,0,.235,.028,.273,.046,bezel).userData.control=knob.userData.control;
    for(const radius of [.188,.214,.24]){
      const groove=ring(fascia,0,.259,.028,radius,.004,black);
      groove.rotation.x=Math.PI/2;groove.userData.control=knob.userData.control;
    }
    box(fascia,0,.265,-.174,.028,.009,.126,ice).userData.control=knob.userData.control;
    const label=document.createElement('canvas');label.width=384;label.height=92;
    const g=label.getContext('2d');g.fillStyle='#121922';g.fillRect(0,0,384,92);
    g.fillStyle='#ffda96';g.font='bold 42px monospace';g.textAlign='center';
    g.fillText(s<0?'CABIN  /  LUX':'NAV  /  JUMP',192,61);
    surface(fascia,0,.055,.534,.795,.19,texture(label)).rotation.x=-Math.PI/2;
    for(let j=0;j<3;j++){
      const x=(j-1)*.254;
      const action=(s<0?['lights','settings','observe']:['navigation','jump','observe'])[j];
      const rocker=rounded(fascia,x,.111,.914,.17,.354,.076,.039,dark);
      rocker.rotation.x=-1.34;rocker.userData.control=action;
      const light=box(fascia,x,.206,1.038,.098,.014,.028,j===1?gold:ice);
      light.userData.control=action;
      switches.push(rocker);
    }
    batch(fascia,Array.from({length:11},(_,i)=>[(i-5)*.065,.058,1.354,.032,.016,.088]),s<0?ice:gold);
    halo(fascia,0,.115,1.354,1.1,.27,s<0?0x59dfff:0xff813b,.35);
    for(let j=0;j<3;j++){
      const x=s*(4.57+j*.335);
      bolt(x,.023,4.275);
      box(scene,x,.018,4.368,.17,.012,.025,copper);
    }
    // Machined airflow slots and shallow tie-down tracks along the desk lip.
    const lip=put(scene,new T.Group(),s*3.48,.012,4.45);
    rounded(lip,0,0,0,1.73,.217,.01,.098,black).rotation.x=-Math.PI/2;
    batch(lip,Array.from({length:31},(_,i)=>[(i-15)*.051,.035,0,.022,.022,.142]),trim);
    const x=s*1.647;
    box(deck,x,.058,0,.029,.016,1.104,copper);
    box(deck,s*.99,-.005,.697,1.21,.02,.01,ice);
    const bank=put(nav,new T.Group(),s*1.28,0,.187);
    // Radial index marks around each rotary encoder.
    const ticks=[];
    for(let j=-12;j<=12;j++){
      const a=j*.19;
      ticks.push([Math.sin(a)*.145,Math.cos(a)*.145,0,.009,j%4?.009:.019,.006]);
    }
    batch(bank,ticks,ice).raycast=()=>{};
    const fan=put(rotors,new T.Group(),s*.456,0,0);
    fans.push(fan);
    for(let j=0;j<3;j++)box(fan,0,0,0,.208,.012,.029,steel).rotation.y=j*Math.PI/3;
    const ear=ring(head,s*.512,0,0,.073,.008,ice);ear.rotation.y=Math.PI/2;
    cylinder(head,s*.516,0,0,.053,.02,bezel).rotation.z=Math.PI/2;
  }
  batch(scene,screws,steel,feet);
  // Turned projector body, stepped shoulders and recessed contact pins.
  const housing=[[.99,-.038],[1.051,-.015],[1.046,.027],[1.019,.047],[1.019,.061],
    [1.001,.074],[.998,.121],[.966,.139],[.954,.165],[.934,.179],[.923,.231],[.874,.262]]
    .map(([r,y])=>new T.Vector2(r,y));
  mesh(hologram,new T.LatheGeometry(housing,80),bezel,0,0,0);
  ring(hologram,0,.062,0,1.016,.009,copper).rotation.x=Math.PI/2;
  const pins=Array.from({length:72},(_,i)=>{
    const a=i*Math.PI/36;
    return [Math.sin(a)*.977,.145,Math.cos(a)*.977,.012,.009,.012];
  });
  batch(hologram,pins,black,feet);
  const emitter=put(hologram,new T.Group(),0,.34,0);
  for(let j=0;j<6;j++){
    const arc=mesh(emitter,new T.TorusGeometry(.873,.014,8,30,.78),j%2?ice:copper,0,0,0);
    arc.rotation.order='YXZ';arc.rotation.set(Math.PI/2,j*Math.PI/3,0);
  }
  return (t,hovered)=>{
    emitter.rotation.y=t*.19;
    fans.forEach((f,i)=>f.rotation.y=t*(i?27:-27));
    switches.forEach(k=>k.rotation.x=hovered===k.userData.control?-1.67:-1.34);
  };
}
