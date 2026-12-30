import * as T from './vendor/three/three.module.js';
import {PLYLoader} from './vendor/three/PLYLoader.js';
import {sky} from './orbit.js?v=cabin';

export function bridge(canvas,prefs,select,hover,offline,projects){
  const renderer=new T.WebGLRenderer({canvas,antialias:prefs.graphics!=='Lite',powerPreference:'high-performance'});
  // Start the scan transfer before baking the window and building the cabin.
  const portrait=new PLYLoader().loadAsync('./assets/vlad_point_cloud.ply');
  canvas.addEventListener('webglcontextlost',offline,{once:true});
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(43,1,.08,100);
  scene.background=new T.Color(0x020611);
  const V=T.Vector3, devices={}, targets=[], materials=new Map(), cube=new T.BoxGeometry();
  const luminous=color=>new T.MeshBasicMaterial({color});
  const ice=luminous(0x98dded), white=luminous(0xe9feff), gold=luminous(0xffad45);
  const steel=0x717982, black=0x10151b, shell=0x2c3641, orange=0xd77a27;
  const bezel=new T.MeshStandardMaterial({color:0x475460,metalness:.83,roughness:.23});
  function put(parent,o,x,y,z){
    parent.add(o);o.position.set(x,y,z);return o;
  }
  function device(id,x,y,z,rotation=0){
    const g=put(scene,new T.Group(),x,y,z);
    g.rotation.y=rotation;g.name=id;devices[id]=g;targets.push(g);return g;
  }
  function mesh(parent,geometry,color,x,y,z){
    if(typeof color==='number'){
      if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,metalness:.64,roughness:.31}));
      color=materials.get(color);
    }
    return put(parent,new T.Mesh(geometry,color),x,y,z);
  }
  function box(p,x,y,z,w,h,d,m){
    const b=mesh(p,cube,m,x,y,z); b.scale.set(w,h,d);return b;
  }
  function rounded(p,x,y,z,w,h,d,r,m){
    const s=new T.Shape(),a=w/2,b=h/2;
    s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);
    s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);
    s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
    const shape=new T.ExtrudeGeometry(s,{depth:d,bevelThickness:.018,bevelSize:.014,bevelSegments:2,curveSegments:5});
    // Rotate around the physical center so inset details stay above their housings.
    shape.translate(0,0,-d/2);
    return mesh(p,shape,m,x,y,z);
  }
  function cylinder(p,x,y,z,r,h,m){
    return mesh(p,new T.CylinderGeometry(r,r,h,40),m,x,y,z);
  }
  function ball(p,x,y,z,r,m){
    return mesh(p,new T.SphereGeometry(r,24,14),m,x,y,z);
  }
  function batch(p,items,color){
    const set=new T.InstancedMesh(cube,typeof color==='number'?new T.MeshStandardMaterial({color}):color,items.length);
    items.forEach(([x,y,z,w,h,d],i)=>set.setMatrixAt(i,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z)));
    p.add(set);
  }
  function texture(c){
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
  }
  function surface(p,x,y,z,w,h,map){
    return mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z);
  }
  // Panoramic viewport and flight paths
  const windowArt=surface(scene,0,-3.6,-19,52,29.25,texture(sky(prefs.route)));
  const stars=new T.BufferGeometry();
  const starPos=Float32Array.from({length:2700},(_,i)=>i%3===2?-4-Math.random()*12:(Math.random()-.5)*36);
  stars.setAttribute('position',new T.BufferAttribute(starPos,3));
  const dust=new T.Points(stars,new T.PointsMaterial({size:.026,color:0xe2f9ff}));
  scene.add(dust);
  const streaks=new T.BufferGeometry(),paths=[];
  for(let i=0;i<520;i++){
    const a=i*2.4,r=.9+Math.random()*16;
    const x=Math.cos(a)*r,y=Math.sin(a)*r;
    paths.push(x,y,0,x*1.45,y*1.45,0);
  }
  streaks.setAttribute('position',new T.Float32BufferAttribute(paths,3));
  const warpField=put(scene,new T.LineSegments(streaks,new T.LineBasicMaterial({color:0x98edff,transparent:true})),0,2,-8);
  const rocks=[];
  for(let i=0;i<17;i++){
    const stone=mesh(scene,new T.IcosahedronGeometry(.015+(i%5)*.018,1),0x615d5c,-13+i*1.6,3.3+Math.sin(i*23)*2,-7-i%4);
    stone.scale.y=.65;stone.rotation.z=i;rocks.push(stone);
  }
  const ambient=new T.HemisphereLight(0xcbe9ff,0x595675,1.75);
  scene.add(ambient);
  const sun=put(scene,new T.DirectionalLight(0xffdfb8,2.8),-5,7,-4);
  const fill=put(scene,new T.DirectionalLight(0x9bcaff,1.3),3,5,5);
  const lamp=(x,y,z,c,power)=>put(scene,new T.PointLight(c,power,6),x,y,z);
  // Softboxes in a small environment map give the brushed edges actual moving reflections.
  const studio=document.createElement('canvas');
  studio.width=512;studio.height=256;
  const paint=studio.getContext('2d');
  paint.fillStyle='#101722';paint.fillRect(0,0,512,256);
  paint.fillStyle='#779aba';paint.fillRect(0,84,512,50);
  paint.fillStyle='#f7e1c2';
  for(const x of [20,162,288,428])paint.fillRect(x,12,38,103);
  paint.fillStyle='#eefbff';paint.fillRect(0,55,512,12);
  const environment=texture(studio);
  environment.mapping=T.EquirectangularReflectionMapping;
  scene.environment=environment;
  lamp(-5.35,1.75,1,0xffac60,12);
  lamp(3.8,.92,-.25,0x64c6ff,4);
  lamp(5.65,1.6,1,0xffae67,10);
  lamp(0,1.25,.35,0x8bb9ff,2);
  const titanium=0x899098, trim=0x49515a;
  const warm=luminous(0xffdfb3);
  function halo(parent,x,y,z,w,h,color,opacity){
    const c=document.createElement('canvas');c.width=c.height=96;
    const g=c.getContext('2d'),grad=g.createRadialGradient(48,48,0,48,48,48);
    grad.addColorStop(0,'white');grad.addColorStop(.3,'#ffffff68');grad.addColorStop(1,'#ffffff00');
    g.fillStyle=grad;g.fillRect(0,0,96,96);
    const sprite=put(parent,new T.Sprite(new T.SpriteMaterial({map:texture(c),color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false})),x,y,z);
    sprite.scale.set(w,h,1);sprite.raycast=()=>{};
    return sprite;
  }
  // Nested machined frames with chamfered shoulders and rounded corners.
  function aperture(w,h,bevel){
    const s=new T.Shape(),x=w/2,y=h/2,k=bevel;
    s.moveTo(-x+k,y);s.lineTo(x-k,y);
    s.quadraticCurveTo(x-k*.37,y,x-k*.29,y-k*.54);
    s.lineTo(x,-y+k);s.quadraticCurveTo(x,-y,x-k,-y);
    s.lineTo(-x+k,-y);s.quadraticCurveTo(-x,-y,-x,-y+k);
    s.lineTo(-x+k*.29,y-k*.54);s.quadraticCurveTo(-x+k*.37,y,-x+k,y);
    return s;
  }
  function frameRing(parent,width,height,corners,band,z,depth,mat){
    const s=aperture(width,height,corners);
    s.holes.push(aperture(width-band*2,height-band*2,Math.max(.12,corners-band)));
    const geo=new T.ExtrudeGeometry(s,{depth,bevelThickness:.012,bevelSize:.009,bevelSegments:2,curveSegments:10});
    return mesh(parent,geo,mat,0,0,z);
  }
  const windowFrame=put(scene,new T.Group(),0,2.91,-4.35);
  frameRing(windowFrame,14.65,6.64,1.88,.83,0,.48,shell);
  frameRing(windowFrame,13.19,5.21,1.19,.13,.19,.32,titanium);
  frameRing(windowFrame,12.94,4.97,1.06,.20,-.15,.51,black);
  frameRing(windowFrame,12.55,4.59,.87,.038,-.2,.35,trim);
  frameRing(windowFrame,13.38,5.4,1.28,.042,.492,.02,warm);
  box(scene,0,6.36,0,34,1.45,18,shell);
  box(scene,0,-.8,-4,25,2.6,1.3,black);
  for(const side of [-1,1]){
    const wing=put(scene,new T.Group(),side*8.55,2.9,-2.24);
    wing.rotation.y=-side*.82;
    frameRing(wing,5.9,6.7,1.1,.93,0,.38,shell);
    frameRing(wing,4.14,4.98,.5,.11,.14,.28,steel);
    frameRing(wing,3.95,4.76,.41,.13,-.13,.35,black);
    box(wing,side*4,0,0,2.7,8,1.5,black);
    const pillar=put(scene,new T.Group(),side*6.76,2.9,-3.42);
    pillar.rotation.z=side*.084;pillar.rotation.y=-side*.42;
    rounded(pillar,0,0,0,1.08,6.4,.9,.22,trim);
    rounded(pillar,0,0,.46,.85,5.98,.13,.15,black);
    rounded(pillar,0,.5,.54,.63,2.9,.12,.14,shell);
    box(pillar,-side*.398,.05,.55,.035,3.52,.04,warm);
    halo(pillar,-side*.4,.05,.61,.74,5.2,0xffab51,.56);
    batch(pillar,Array.from({length:15},(_,i)=>[0,1.78-i*.075,.614,.49,.037,.032]),black);
    for(const j of [-1,1]){
      rounded(pillar,0,j*2.27,.56,.68,.47,.05,.05,steel);
      for(const offset of [-.21,.21])ball(pillar,offset,j*2.27,.61,.05,black);
    }
    box(pillar,0,.32,.62,.33,.04,.026,gold);
    for(let j=0;j<6;j++)box(pillar,(j-2.5)*.065,.18,.62,.034,.065,.03,j<4?ice:steel);
    const sill=put(scene,new T.Group(),side*6.43,.085,-.4);
    sill.rotation.y=-side*.13;
    rounded(sill,0,.01,0,.73,4.7,.27,.16,shell).rotation.x=-Math.PI/2;
    box(sill,0,.163,0,.48,.04,3.95,black);
    batch(sill,Array.from({length:26},(_,j)=>[0,.19,j*.14-1.78,.4,.032,.066]),trim);
    box(sill,side*.32,.169,0,.019,.018,3.95,warm);
    for(let i=0;i<3;i++){
      box(scene,side*(1.9+i*2.9),5.56,1,.09,.18,11,black);
    }
  }
  // The overhead circular light well is visible from below and when looking up.
  for(const [r,y,material] of [[5.3,5.49,black],[5.13,5.43,trim],[4.87,5.39,black],[4.62,5.37,warm],[4.55,5.345,shell],[4.24,5.31,black],[4.14,5.29,steel]]){
    cylinder(scene,0,y,1.68,r,.094,material);
  }
  // Fine brushed texture and recessed work surface.
  const grain=document.createElement('canvas');grain.width=1024;grain.height=512;
  const brush=grain.getContext('2d');
  brush.fillStyle='#343a42';brush.fillRect(0,0,1024,512);
  for(let i=0;i<18000;i++){
    brush.fillStyle=i%2?'#ffffff09':'#0000002a';
    brush.fillRect(Math.random()*1100-76,Math.random()*512,Math.random()*80,.58);
  }
  const alloy=new T.MeshStandardMaterial({map:texture(grain),metalness:.72,roughness:.4});
  box(scene,0,-2.54,1,32,4.96,11,black);
  const top=mesh(scene,new T.PlaneGeometry(20,10),alloy,0,0,1);
  top.rotation.x=-Math.PI/2;
  rounded(scene,0,.012,2.76,8.9,2.94,.03,.37,0x111821).rotation.x=-Math.PI/2;
  for(const s of [-1,1]){
    box(scene,s*4.9,.02,3.59,.026,.012,4.72,trim);
    box(scene,s*2.72,.02,4.65,5.4,.03,.035,black);
    box(scene,s*2.72,.02,4.72,5.4,.03,.014,steel);
  }
  // Braided power runs follow the tabletop behind the instruments.
  for(const side of [-1,1]){
    const cable=new T.CatmullRomCurve3([[side*3,.22,.2],[side*2.75,.09,-.46],[side*1.14,.09,-.8],[0,.24,-.42]].map(v=>new V(...v)));
    mesh(scene,new T.TubeGeometry(cable,32,.048,8),black,0,0,0);
  }
  // Contact shadows below each appliance
  const shade=document.createElement('canvas');shade.width=shade.height=128;
  const ctx=shade.getContext('2d'),gradient=ctx.createRadialGradient(64,64,4,64,64,64);
  gradient.addColorStop(0,'#000e');gradient.addColorStop(.65,'#0009');gradient.addColorStop(1,'#0000');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  const shadowMat=new T.MeshBasicMaterial({map:texture(shade),transparent:true,depthWrite:false});
  function shadow(x,z,w,d){
    mesh(scene,new T.PlaneGeometry(w,d),shadowMat,x,.067,z).rotation.x=-Math.PI/2;
  }
  const monitors=new Map();
  function display(p,w,h,title,accent,draw){
    const monitor=p.name==='projects'||p.name==='tech-stack';
    const density=monitor&&prefs.graphics!=='Lite'?2:1;
    const c=document.createElement('canvas');c.width=1024*density;c.height=Math.round(1024*h/w)*density;
    const g=c.getContext('2d'),map=texture(c);
    g.scale(density,density);
    g.imageSmoothingQuality='high';
    const bg=g.createLinearGradient(0,0,980,c.height/density);
    bg.addColorStop(0,'#172e3d');bg.addColorStop(.47,'#0d1a29');bg.addColorStop(1,'#050c17');
    g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
    function text(s,x,y,size,color='#f0f9ff',weight=500){
      g.fillStyle=color;g.font=weight+' '+size+'px Arial';g.fillText(s,x,y);
    }
    text('VLAD.OS   /   '+title.toUpperCase(),44,60,27,accent,600);
    text('●',937,58,24,accent);
    g.fillStyle='#90d9ff44';g.fillRect(42,90,940,2);
    draw(g,text,map,c.height/density);
    const screen=surface(p,0,0,.111,w,h,map);
    screen.material.transparent=true;screen.material.opacity=.96;
    if(monitor)monitors.set(p,{screen,w,h});
  }
  function monitor(id,x,y,z,w,h,angle){
    const p=device(id,x,y,z,angle);
    shadow(x,z,2.8,1.62);
    shadow(x,z,2.12,1.15);
    rounded(p,0,-y+.112,0,1.53,.84,.086,.16,trim).rotation.x=-Math.PI/2;
    rounded(p,0,-y+.52,-.09,.38,.92,.18,.07,steel);
    rounded(p,0,0,-.048,w+.172,h+.192,.204,.098,bezel);
    rounded(p,0,0,.058,w+.131,h+.15,.05,.08,black);
    box(p,0,-h/2-.044,.105,.25,.009,.02,steel);
    ball(p,w/2-.1,-h/2-.043,.104,.011,ice);
    const led=halo(p,w/2-.1,-h/2-.043,.122,.29,.14,0x6adfff,.18);
    p.userData.led=led;
    batch(p,Array.from({length:15},(_,i)=>[-w/2+.12+i*.032,-h/2-.045,.103,.015,.017,.008]),trim);
    return p;
  }
  const main=monitor('projects',0,1.72,-.58,4.32,2.32,0);
  display(main,4.32,2.32,'Work archive','#9bc7dd',(g,text,map)=>{
    text('Projects',42,189,80,'#f6f6f5',600);
    text('VIEW ALL   /   '+projects.length+'   ↗',756,182,26,'#ffca88');
    projects.filter(p=>p.featured).slice(0,3).forEach((project,i)=>{
      const img=new Image(),x=44+i*318;
      img.onload=()=>{
        g.save();g.beginPath();g.roundRect(x,235,294,166,12);g.clip();
        g.drawImage(img,x,235,294,166);g.restore();
        g.strokeStyle='#ecf7ff3d';g.lineWidth=2;g.stroke();map.needsUpdate=true;
      };
      img.src=project.previewImg;
      text(['FSLAMES','Jonathan Studio','Food AI'][i],x,458,35,'#fff',600);
      text(['AI  /  MOBILE','FULL STACK','DATA SCIENCE'][i],x,501,21,'#9ac0d0');
    });
  });
  const skills=monitor('tech-stack',-3.85,1.47,.02,2.59,1.8,.43);
  display(skills,2.59,1.8,'Systems','#abcdda',(g,text)=>{
    text('Tech stack',44,212,91,'#f1f6fa',600);
    ['Python','React','SQL','Kotlin'].forEach((line,i)=>{
      const y=325+i*100;
      g.fillStyle='#91b5ca33';g.fillRect(42,y+33,938,2);
      text('0'+(i+1),46,y,31,'#fac389');text(line,151,y,51);
      text(['Machine learning','Web interfaces','Databases','Android'][i],550,y,43,'#a5c2d2');
    });
  });
  const deck=device('settings',0,.14,2.87);
  shadow(0,2.87,4.5,2.3);
  rounded(deck,0,-.013,0,3.38,1.36,.103,.108,trim).rotation.x=-Math.PI/2;
  rounded(deck,0,.043,0,3.24,1.22,.024,.061,black).rotation.x=-Math.PI/2;
  const keys=[], legends=document.createElement('canvas');legends.width=1500;legends.height=500;
  const ink=legends.getContext('2d');
  ink.fillStyle='#edf6fa';ink.textAlign='center';ink.font='500 33px monospace';
  const rows=['~1234567890-+=←','  QWERTYUIOP[]','  ASDFGHJKL; ↵','  ZXCVBNM,./ ↑',' fn         ←↓→'];
  for(let row=0;row<5;row++)for(let col=0;col<15;col++){
    if(row===4&&col>=4&&col<=10)continue;
    keys.push([(col-7)*.21,.126,(row-2)*.239,.184,.112,.20]);
    ink.fillText(rows[row][col]||'',col*100+50,row*100+61);
  }
  batch(deck,keys,0x343e48);
  const keyMap=surface(deck,0,.184,0,3.15,1.195,texture(legends));
  keyMap.material.transparent=true;keyMap.rotation.x=-Math.PI/2;
  box(deck,0,.127,.478,1.433,.12,.20,trim);
  box(deck,-1.47,.13,-.478,.19,.12,.21,orange);
  const nav=device('navigation',0,.37,.97);
  shadow(0,.97,3.6,1.9);
  rounded(nav,0,0,-.055,2.92,.64,.26,.065,black);
  nav.rotation.x=-.69;
  display(nav,2.21,.5,'Navigation','#b6dcea',(g,text)=>text('Set destination    →',46,183,62));
  for(const side of [-1,1]){
    cylinder(nav,side*1.28,0,.105,.12,.12,steel).rotation.x=Math.PI/2;
    cylinder(nav,side*1.28,0,.176,.101,.025,black).rotation.x=Math.PI/2;
    box(nav,side*1.28,.059,.193,.013,.057,.01,gold);
  }
  function tablet(id,x,z,w,h,angle,title,color){
    const p=device(id,x,.129,z,angle);
    shadow(x,z,w*1.88,h*1.93);
    const face=put(p,new T.Group(),0,.13,0);face.rotation.x=-1.28;
    rounded(face,0,0,-.025,w+.159,h+.164,.156,.1,steel);
    rounded(face,0,0,.058,w+.133,h+.144,.041,.093,black);
    display(face,w,h,id==='contact'?'Comms':id==='games'?'Games':'Media',color,(g,text,map,H)=>{
      text(title,47,H*.55,id==='contact'?169:116,'white',600);
      if(id==='contact'){
        text('New message ↗',54,H*.68,94,color);
        text('✉',54,H*.36,342,color);
      }else if(id==='experience'){
        for(let i=0;i<102;i++){
          const size=9+Math.abs(Math.sin(i*19)*Math.sin(i*.15))*95;
          g.fillStyle=color;g.fillRect(56+i*9,H*.78-size*.5,5,size);
        }
      }else text('06   /   PLAY     →',52,H*.79,57,color);
    });
    return face;
  }
  tablet('experience',-3.32,3.06,1.83,1.06,.17,'TenthTide','#f8bc77');
  tablet('contact',2.37,2.84,.78,1.37,-.14,'Contact','#99def9');
  const game=tablet('games',4.28,2.89,1.29,.81,-.19,'Arcade','#ffd68d');
  for(const s of [-1,1]){
    rounded(game,s*.846,0,0,.35,.964,.23,.13,0x95542d);
    cylinder(game,s*.848,s*.18,.158,.119,.1,black).rotation.x=Math.PI/2;
    cylinder(game,s*.848,s*.18,.221,.09,.04,trim).rotation.x=Math.PI/2;
    for(let j=0;j<4;j++)ball(game,s*.85+.086*Math.sin(j*1.57),-s*.17+.086*Math.cos(j*1.57),.14,.04,black);
  }
  const vault=device('education',-4.55,.19,1.52,.25);
  for(let i=0;i<3;i++){
    rounded(vault,0,i*.122,0,1.12,.105,.66,.04,i===2?trim:black);
    box(vault,.355,i*.122,.351,.151,.018,.019,i===2?gold:ice);
  }
  const vaultTag=document.createElement('canvas');vaultTag.width=384;vaultTag.height=108;
  const print=vaultTag.getContext('2d');print.fillStyle='#192330';print.fillRect(0,0,384,108);
  print.fillStyle='#f4cf96';print.font='bold 49px monospace';print.fillText('DATA VAULT',36,71);
  surface(vault,0,.328,0,.94,.328,texture(vaultTag)).rotation.x=-Math.PI/2;
  shadow(-4.55,1.52,1.8,1.3);
  const hologram=device('profile',3.76,.105,-.09);
  shadow(3.76,-.09,3.4,2.7);
  for(let i=0;i<4;i++)cylinder(hologram,0,i*.085,0,1.03-i*.065,.09,[black,trim,black,steel][i]);
  const holo=new T.Group();put(hologram,holo,0,1.47,0);
  mesh(hologram,new T.CylinderGeometry(1.28,.8,2.22,48,1,true),new T.MeshBasicMaterial({color:0x66eaff,transparent:true,opacity:.055,depthWrite:false}),0,1.41,0);
  cylinder(hologram,0,.32,0,.83,.04,black);
  cylinder(hologram,0,.35,0,.58,.04,0x0a1928);
  const emitter=halo(hologram,0,.47,.16,2.55,.51,0x74edff,.88);
  const clock={value:0};
  // Sparse motes rise from the emitter independently of the facial scan.
  const motes=new T.BufferGeometry(), particles=new Float32Array(96*3);
  motes.setAttribute('position',new T.BufferAttribute(particles,3));
  const sparks=put(hologram,new T.Points(motes,new T.PointsMaterial({
    size:.025,color:0x9ae4ff,transparent:true,opacity:.49,depthWrite:false,blending:T.AdditiveBlending
  })),0,.38,0);
  sparks.raycast=()=>{};
  function projectDust(t){
    for(let i=0;i<96;i++){
      const y=(i*.618034+t*.095)%1;
      const r=(.5+.48*Math.sin(i*17)**2)*(1-.28*y);
      particles[i*3]=Math.cos(i*2.4+t*.15)*r;
      particles[i*3+1]=y*2.14;
      particles[i*3+2]=Math.sin(i*2.4+t*.15)*r;
    }
    motes.attributes.position.needsUpdate=true;
  }
  projectDust(0);
  for(const r of [.25,.48,.78])ring(hologram,0,.379,0,r,.008,ice).rotation.x=Math.PI/2;
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    box(hologram,.687*Math.sin(a),.352,.687*Math.cos(a),.045,.011,.029,i%4?trim:ice);
  }
  portrait.then(geometry=>{
      geometry.center();geometry.setIndex(null);
      const color=geometry.getAttribute('color');
      if(color)for(let i=0;i<color.count;i++){
        const a=Math.min(1,.024+color.getX(i)*1.15);
        color.setXYZ(i,a*.53,a*.92,a);
      }
      // Retain the scan coordinates. Modulate transmitted light across local height.
      const cloud=new T.Points(geometry,new T.ShaderMaterial({
        uniforms:{clock},transparent:true,depthWrite:false,vertexColors:true,
        vertexShader:`
          varying vec3 tint;
          varying float height;
          void main(){
            height=position.y;
            tint=color;
            vec4 eye=modelViewMatrix*vec4(position,1.);
            gl_Position=projectionMatrix*eye;
            gl_PointSize=clamp(15./-eye.z,1.,3.5);
          }`,
        fragmentShader:`
          varying vec3 tint;
          varying float height;
          uniform float clock;
          void main(){
            float scan=.78+.22*cos(height*205.-clock*2.);
            float light=pow(tint.g,.78);
            float sweep=exp(-50.*pow(abs(height-.8*sin(clock*.78)),2.));
            float alpha=(.17+.30*light)*scan*smoothstep(-.89,-.62,height);
            gl_FragColor=vec4(vec3(.055,.21,.32)+vec3(.59,.73,.82)*light+.12*sweep,alpha);
          }`
      }));
      cloud.raycast=()=>{}; // The surrounding projection volume is already pickable.
      cloud.scale.setScalar(1.23);holo.add(cloud);
  }).catch(()=>{
    const map=new T.TextureLoader().load('./profile.jpg');
    map.colorSpace=T.SRGBColorSpace;
    mesh(holo,new T.CircleGeometry(.88,64),new T.MeshBasicMaterial({
      map,color:0x9dddfc,transparent:true,opacity:.72
    }),0,0,0);
  });
  // Enamel housings, lens stacks and induction docks
  const enamel=new T.MeshStandardMaterial({color:0xe4dfd3,roughness:.24,metalness:.22});
  const glass=new T.MeshStandardMaterial({color:0x020914,roughness:.24,metalness:.19});
  function ring(parent,x,y,z,r,thick,material){
    return mesh(parent,new T.TorusGeometry(r,thick,8,40),material,x,y,z);
  }
  function dock(p,r){
    cylinder(p,0,0,0,r,.09,black);
    cylinder(p,0,.052,0,r*.96,.04,trim);
    cylinder(p,0,.078,0,r*.81,.03,glass);
    ring(p,0,.099,0,r*.68,.009,ice).rotation.x=Math.PI/2;
    box(p,0,.011,r,.11,.017,.009,gold);
  }
  const mango=device('mango',-2.49,.13,1.53,.28);
  shadow(-2.49,1.53,1.95,1.5);dock(mango,.56);
  const head=put(mango,new T.Group(),0,.94,0);
  ball(head,0,0,0,.439,enamel).scale.set(1.12,.89,.85);
  mesh(head,new T.SphereGeometry(.446,48,20,0,Math.PI*2,0,1.14),orange,0,0,0).scale.set(1.12,.89,.85);
  ring(head,0,.163,0,.45,.012,black).rotation.x=Math.PI/2;
  rounded(head,0,0,.285,.763,.389,.134,.18,trim);
  rounded(head,0,0,.353,.728,.36,.075,.17,glass);
  const eyes=[-.157,.157].map(x=>ring(head,x,.006,.414,.054,.013,ice));
  for(const x of [-.157,.157]){
    halo(head,x,0,.433,.28,.31,0x55ddff,.57);
    ball(head,x+.009,.014,.421,.014,white);
  }
  const leaf=ball(head,.085,.439,0,.084,0x75a939);
  leaf.scale.set(1.64,.41,.8);leaf.rotation.z=.47;
  cylinder(mango,0,.515,0,.152,.31,black);
  ball(mango,0,.349,0,.258,enamel).scale.set(1.08,1.04,1);
  cylinder(mango,0,.187,0,.216,.079,trim);
  ring(mango,0,.368,.254,.072,.018,black);
  ring(mango,0,.368,.268,.056,.009,gold);
  const arms=[];
  for(const s of [-1,1]){
    for(const [x,r,color] of [[.439,.159,trim],[.47,.122,black],[.487,.091,orange]]){
      cylinder(head,x*s,0,0,r,.044,color).rotation.z=Math.PI/2;
    }
    const pivot=put(mango,new T.Group(),s*.268,.448,0);
    arms.push(pivot);
    ball(pivot,0,0,0,.089,black);
    cylinder(pivot,s*.06,-.071,0,.058,.18,steel).rotation.z=s*.64;
    ball(pivot,s*.117,-.156,0,.091,orange);
    ball(pivot,s*.142,-.233,.038,.08,trim).scale.y=1.34;
    for(const finger of [-1,0,1])ball(pivot,s*.15+finger*.044,-.314,.099,.022,black).scale.y=2;
  }
  const arm=arms[0];
  const pad=device('droneDock',4.98,.13,1.22);
  pad.name='pixel';dock(pad,.42);shadow(4.98,1.22,1.2,.91);
  const drone=device('pixel',5,2.75,.26);
  ball(drone,0,0,0,.251,enamel).scale.x=1.12;
  ball(drone,0,0,.128,.196,glass);
  ring(drone,0,0,.286,.119,.019,steel);
  ring(drone,0,0,.316,.085,.012,gold);
  ball(drone,0,0,.318,.039,gold);
  halo(drone,0,0,.369,.41,.41,0xffa443,.64);
  for(const s of [-1,1]){
    cylinder(drone,s*.314,.014,0,.041,.26,trim).rotation.z=Math.PI/2;
    ring(drone,s*.456,0,0,.141,.042,black).rotation.x=Math.PI/2;
    ring(drone,s*.456,-.033,0,.149,.009,ice).rotation.x=Math.PI/2;
    cylinder(drone,s*.456,0,0,.041,.092,steel);
    halo(drone,s*.456,-.04,0,.31,.105,0x7beaff,.52);
  }
  const beam=mesh(drone,new T.CylinderGeometry(.012,.27,1.99,24,1,true),new T.MeshBasicMaterial({transparent:true,opacity:.049,color:0x77eeff,depthWrite:false}),0,-1.16,0);
  beam.raycast=()=>{};
  // Static key-light pass. Moving parts retain local contact shadows.
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-8,right:8,top:7,bottom:-7,near:.2,far:21});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.setScalar(innerWidth<700?512:1024);
  sun.shadow.normalBias=.018;
  sun.shadow.radius=3;
  scene.traverse(obj=>{
    if(obj.isMesh&&obj.material.isMeshStandardMaterial)obj.receiveShadow=true;
  });
  for(const root of targets){
    if(root===drone||root===mango)continue;
    root.traverse(obj=>{if(obj.isMesh&&obj.material.isMeshStandardMaterial)obj.castShadow=true;});
  }
  const pointer=new T.Vector2(),ray=new T.Raycaster(),look=new V(0,1.55,0),goal=new V();
  const start=new V(0,4.95,12.45),aim=new V(),pan=new T.Vector2();
  camera.position.copy(start);
  let focus=null,drag=null,frame,previous=0,time=0,wave=3,jump=0,hovered='',pending=false,focusTime=0;
  // Transform a live DOM surface from its top-left pixel to the projected screen plane.
  // Keeping the perspective divisor lets the browser hit-test the tilted display.
  const clip=new T.Matrix4(),local=new T.Matrix4(),viewport=new T.Matrix4();
  const fromPosition=new V(),fromAim=new V();
  let fromFov,screenElement,screenView;
  function sizeView(){
    if(!screenView)return;
    const {w,h}=screenView;
    const aspect=camera.aspect;
    // On tall phones the display extends beyond the sides. Reflow the app
    // into the central visible area instead of scaling all the text down.
    const portrait=aspect<w/h*.86;
    const fit=portrait?canvas.clientHeight*.86/h:Math.min(canvas.clientWidth*.91/w,canvas.clientHeight*.86/h);
    screenView.width=portrait?canvas.clientWidth:Math.round(w*fit);
    screenView.height=Math.round(h*fit);
    screenView.units=1/fit;
    screenElement.style.width=screenView.width+'px';
    screenElement.style.height=screenView.height+'px';
  }
  function projectScreen(){
    const {screen,width,height,units}=screenView;
    const x=canvas.clientWidth/2,y=canvas.clientHeight/2;
    local.makeScale(units,-units,1).setPosition(-width*units/2,height*units/2,0);
    viewport.set(x,0,0,x, 0,-y,0,y, 0,0,1,0, 0,0,0,1);
    clip.copy(viewport).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
      .multiply(screen.matrixWorld).multiply(local);
    const m=clip.elements;
    m[2]=m[6]=m[14]=0;
    m[10]=1;
    clip.multiplyScalar(1/m[15]);
    screenElement.style.transform='matrix3d('+m.join(',')+')';
  }
  function resize(){
    camera.aspect=canvas.clientWidth/canvas.clientHeight;
    const ratio=prefs.graphics==='High'?Math.max(1.35,devicePixelRatio):devicePixelRatio;
    renderer.setPixelRatio(Math.min(ratio,{High:2,Balanced:1.35,Lite:1}[prefs.graphics]));
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
    sizeView();
    camera.updateProjectionMatrix();
  }
  function configure(){
    resize();
    renderer.shadowMap.enabled=prefs.graphics!=='Lite';
    renderer.shadowMap.needsUpdate=true;
    const mode=prefs.lighting;
    scene.environmentIntensity=mode==='Night'?.16:.55;
    ambient.intensity=mode==='Night'?.28:.91;
    sun.color.set(mode==='Amber'?0xff8936:0xffdfb8);
    sun.intensity=mode==='Night'?.35:2.8;
    fill.intensity=mode==='Night'?.4:mode==='Amber'?.8:1.3;
    fill.color.set(mode==='Amber'?0xffbd71:0x9bcaff);
    rocks.forEach((r,i)=>r.visible=prefs.route!==5&&(prefs.graphics!=='Lite'||i%3===0));
  }
  configure();window.addEventListener('resize',resize);
  function pick(e){
    pointer.set(e.clientX/canvas.clientWidth*2-1,1-2*e.clientY/canvas.clientHeight);
    ray.setFromCamera(pointer,camera);
    ray.params.Points.threshold=.04;
    let obj=ray.intersectObjects(targets,true).find(hit=>hit.object.visible)?.object;
    while(obj&&obj.parent!==scene)obj=obj.parent;
    return obj?.name;
  }
  const fingers=new Map();
  let span=0;
  function pinchDistance(){
    const [a,b]=fingers.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  canvas.onpointerdown=e=>{
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(fingers.size===2)span=pinchDistance();
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,pan:pan.clone(),moved:false};
  };
  canvas.onpointermove=e=>{
    if(fingers.has(e.pointerId))fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(fingers.size>=2){
      const next=pinchDistance();
      prefs.zoom=T.MathUtils.clamp(prefs.zoom*next/Math.max(1,span),.8,1.65);
      span=next;
      drag=null;return;
    }
    if(drag){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.hypot(dx,dy)>5)drag.moved=true;
      pan.set(T.MathUtils.clamp(drag.pan.x-dx*10/innerWidth,-4.15,4.15),T.MathUtils.clamp(drag.pan.y+dy*5/innerHeight,-1.32,1.9));
      hover(null,0,0);return;
    }
    if(pending)return;
    pending=true;
    requestAnimationFrame(()=>{
      pending=false;
      hovered=pick(e);hover(hovered,e.clientX,e.clientY);
      canvas.style.cursor=hovered?'pointer':'grab';
    });
  };
  canvas.onpointerleave=()=>{hovered='';hover(null,0,0);pointer.set(0,0);};
  canvas.onpointercancel=e=>{fingers.delete(e.pointerId);drag=null;};
  canvas.onpointerup=e=>{
    if(fingers.size>1)drag=null;
    fingers.delete(e.pointerId);
    if(drag&&!drag.moved){const id=pick(e);if(id)select(id);}
    drag=null;
  };
  canvas.onwheel=e=>{
    e.preventDefault();
    prefs.zoom=T.MathUtils.clamp(prefs.zoom-e.deltaY*.0009,.8,1.65);
  };
  function swapSky(){
    const old=windowArt.material.map;
    windowArt.material.map=texture(sky(prefs.route));old.dispose();configure();
  }
  function animate(now){
    frame=requestAnimationFrame(animate);
    const elapsed=now-previous;
    const firstFrame=previous===0;
    const companion=focus===mango||focus===drone;
    const behindPanel=focus&&!companion&&now-focusTime>850;
    if(document.hidden||elapsed<(behindPanel?80:!prefs.motion?65:prefs.graphics==='Lite'?32:15))return;
    previous=now;
    const dt=Math.min(.08,elapsed/1000),motion=prefs.motion;
    if(motion)time+=dt;
    const t=time;
    for(const monitor of monitors.keys()){
      const led=monitor.userData.led.material;
      led.opacity+=((!focus&&hovered===monitor?.9:.18)-led.opacity)*(motion?1-Math.exp(-dt*12):1);
    }
    if(jump){
      const next=motion?Math.max(0,jump-dt):0;
      if(jump>.6&&next<=.6)swapSky();
      jump=next;
    }
    const warp=Math.sin(jump*Math.PI/1.2);
    warpField.visible=warp>.01||(prefs.motion&&prefs.route===5);
    warpField.material.opacity=.72*warp+(prefs.route===5?.42:0);
    warpField.scale.setScalar(1+warp*1.5+(time*1.8)%1);
    windowArt.material.color.setScalar(1-warp*.85);
    dust.rotation.z=t*.002;
    dust.position.x=Math.sin(t*.058)*.8;
    windowArt.position.x=Math.sin(t*.032)*.46;
    dust.material.size=.026+warp*.08;
    dust.scale.set(1+warp*2,1+warp*2,1);
    for(const [i,r] of rocks.entries()){
      r.position.x=-13+i*1.6+Math.sin(t*.11+i)*.82;r.rotation.x=t*.1+i;
    }
    holo.rotation.y=Math.sin(t*.65)*.24-.16;
    holo.position.y=1.47+Math.sin(t*1.7)*.036;
    clock.value=t;emitter.material.opacity=.8+.09*Math.sin(t*2);
    if(motion&&prefs.graphics!=='Lite')projectDust(t);
    sparks.rotation.y=t*.085;
    head.rotation.y=motion?pointer.x*.5-.14:0;
    head.rotation.x=motion?-pointer.y*.24-.18:0;
    head.position.y=.94+Math.sin(t*2.5)*.023;
    eyes.forEach(eye=>eye.scale.y=motion?1.33-1.2*Math.max(0,1-Math.abs(t%4.5-.11)/.1):1.33);
    const waveAngle=motion&&(t<wave||hovered==='mango')?-1.84+Math.sin(t*10)*.4:0;
    arm.rotation.z+=(waveAngle-arm.rotation.z)*(1-Math.exp(-dt*12));
    if(focus!==drone&&hovered!=='pixel'){
      const drift=1-Math.exp(-dt*3.6);
      drone.position.x+=(4.88*Math.cos(t*.18)-drone.position.x)*drift;
      drone.position.y+=(3.49+Math.sin(t*1.95)*.112-drone.position.y)*drift;
      drone.position.z+=(.2+Math.sin(t*.29)*.42-drone.position.z)*drift;
    }
    drone.rotation.z=Math.sin(t*1.4)*.09;
    drone.rotation.y=Math.sin(t*.67)*.19;
    beam.visible=motion&&Math.sin(t*1.22)>.4;
    const mobile=camera.aspect<.9;
    const damp=motion?1-Math.exp(-dt*(drag?16:5.8)):1;
    if(screenView){
      const {screen,units}=screenView;
      screen.getWorldPosition(aim);
      const distance=canvas.clientHeight*units/(2*Math.tan(Math.PI/5));
      screen.getWorldDirection(goal).multiplyScalar(distance).add(aim);
    }else if(focus){
      aim.copy(focus.position);
      if(focus===hologram)aim.y+=1.35;
      if(focus===mango)aim.y+=.62;
      const tabletop=aim.y<.65;
      const distance=focus===main?5.45:companion?3.6:4;
      goal.set(aim.x*.78,aim.y+(tabletop?3.75:1),aim.z+(tabletop?2.48:distance)*(mobile?1.6:1));
      if(companion){
        if(mobile)aim.y-=1.56;
        else aim.x+=Math.min(camera.aspect,2.1)*.62;
      }
    }else{
      aim.set(pan.x,1.53+pan.y,0);
      goal.copy(start);
      if(mobile){
        goal.z=11.65;
        goal.y=5.5;
        aim.y=1.48;
        aim.y+=pan.y;
      }
      goal.x=pan.x*.72+(motion?pointer.x*.24:0);
      goal.y+=motion?pointer.y*.12:0;
    }
    const fov=mobile?Math.min(55,42/camera.aspect):Math.max(39,Math.min(54,66/camera.aspect));
    if(screenView){
      const progress=motion?Math.min(1,Math.max(0,(now-focusTime)/820)):1;
      const ease=progress*progress*(3-2*progress);
      camera.position.lerpVectors(fromPosition,goal,ease);
      look.lerpVectors(fromAim,aim,ease);
      camera.fov=T.MathUtils.lerp(fromFov,72,ease);
      const blend=T.MathUtils.smoothstep(progress,.63,.94);
      screenElement.style.opacity=String(blend);
      screenView.screen.material.opacity=.96*(1-blend);
      screenElement.style.pointerEvents=progress>.8?'auto':'none';
    }else{
      camera.position.lerp(goal,firstFrame?1:damp);look.lerp(aim,firstFrame?1:damp);
      camera.fov+=((fov+warp*22)/(focus?1:prefs.zoom)-camera.fov)*(firstFrame?1:damp);
    }
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    if(screenView)projectScreen();
  }
  animate(performance.now());
  return {
    configure,
    focus(id,element){
      if(screenView)screenView.screen.material.opacity=.96;
      hovered='';
      screenElement?.removeAttribute('style');
      focus=devices[id];focusTime=performance.now();if(id==='mango')wave=time+3;
      screenView=monitors.get(focus);
      screenElement=screenView?element:null;
      if(screenView){
        fromPosition.copy(camera.position);fromAim.copy(look);fromFov=camera.fov;
        screenElement.style.opacity='0';
        sizeView();
      }
      return Boolean(screenView);
    },
    bay(side){pan.set(side*3.72,0);pointer.set(0,0);},
    reset(){pan.set(0,0);pointer.set(0,0);},
    travel(){if(prefs.motion)jump=1.2;else swapSky();},
    react(){wave=time+3;},
    stop(){cancelAnimationFrame(frame);window.removeEventListener('resize',resize);renderer.dispose();}
  };
}
