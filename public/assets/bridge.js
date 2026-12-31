import {installHardware,keyboard} from './hardware.js?v=12';
import {MEDIA_SHOWCASE,TECH_STACK_NODES} from './portfolio-logic.js';
import * as T from './vendor/three/three.module.js';
import {universe,courses} from './orbit.js?v=11';
import {chassis,curve,finish,glassPanel,outfit} from './fabrication.js?v=12';

export function bridge(canvas,prefs,select,hover,offline,projects,gameNames,routes){
  const renderer=new T.WebGLRenderer({canvas,antialias:prefs.graphics!=='Lite',powerPreference:'high-performance'});
  canvas.addEventListener('webglcontextlost',offline,{once:true});
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(43,1,.08,100);
  scene.background=new T.Color(0x020611);
  const V=T.Vector3, devices={}, targets=[], materials=new Map(), cube=new T.BoxGeometry();
  const luminous=color=>new T.MeshBasicMaterial({color});
  const ice=luminous(0x98dded), white=luminous(0xe9feff), gold=luminous(0xffad45);
  const steel=0x717982, black=0x10151b, shell=0x2c3641, orange=0xd77a27;
  const bezel=finish('titanium',[2,1],0x82909b,.44,.003);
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
  const barrel=new T.CylinderGeometry(1,1,1,48);
  const spheres=new Map();
  function sphereOf(r){
    if(!spheres.has(r))spheres.set(r,new T.SphereGeometry(r,r>.18?40:20,r>.18?28:12));
    return spheres.get(r);
  }
  function cylinder(p,x,y,z,r,h,m){
    const part=mesh(p,barrel,m,x,y,z);
    part.scale.set(r,h,r);
    return part;
  }
  function ball(p,x,y,z,r,m){
    // Keep local scale available for the non-uniform robot body shapes.
    return mesh(p,sphereOf(r),m,x,y,z);
  }
  function batch(p,items,color,geometry=cube){
    const set=new T.InstancedMesh(geometry,typeof color==='number'?new T.MeshStandardMaterial({color}):color,items.length);
    items.forEach(([x,y,z,w,h,d],i)=>set.setMatrixAt(i,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z)));
    p.add(set);return set;
  }
  function texture(c){
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
  }
  function surface(p,x,y,z,w,h,map){
    return mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z);
  }
  // Panoramic viewport and flight paths
  const cosmos=universe();
  scene.add(cosmos.root);
  const stars=new T.BufferGeometry();
  const starPos=Float32Array.from({length:2700},(_,i)=>i%3===2?-4-Math.random()*12:(Math.random()-.5)*36);
  stars.setAttribute('position',new T.BufferAttribute(starPos,3));
  const dust=new T.Points(stars,new T.PointsMaterial({size:.019,color:0xe2f9ff,transparent:true,opacity:.59,depthWrite:false}));
  scene.add(dust);
  const streaks=new T.BufferGeometry(),paths=[];
  for(let i=0;i<520;i++){
    const a=i*2.4,r=.9+Math.random()*16;
    const x=Math.cos(a)*r,y=Math.sin(a)*r;
    paths.push(x,y,0,x*1.45,y*1.45,0);
  }
  streaks.setAttribute('position',new T.Float32BufferAttribute(paths,3));
  const warpField=put(scene,new T.LineSegments(streaks,new T.LineBasicMaterial({color:0x98edff,transparent:true})),0,2,-8);
  // Displace each outcrop along its surface normal before computing facet lighting.
  const rocks=[];
  function loadBelt(){
    const ore=new T.MeshStandardMaterial({color:0x776662,roughness:.93,
      bumpMap:new T.TextureLoader().load('./assets/flight/moon.jpg'),bumpScale:.045});
    for(let i=0;i<44;i++){
      const geo=new T.IcosahedronGeometry(1,3),points=geo.attributes.position;
      for(let j=0;j<points.count;j++){
        const x=points.getX(j),y=points.getY(j),z=points.getZ(j);
        const r=1+.14*Math.cos(5*x+i)*Math.sin(6*z-4*y)+.09*Math.sin(15*(x+y-z));
        points.setXYZ(j,x*r,y*r*.79,z*r*.86);
      }
      geo.computeVertexNormals();
      const stone=mesh(scene,geo,ore,0,3.3+Math.sin(i*23)*3,-7-i%10);
      stone.rotation.z=i;rocks.push(stone);
    }
  }
  // Off-axis window glints sit on a separate depth plane from the sky.
  const glazing=new T.MeshPhysicalMaterial({color:0x8097a9,transparent:true,opacity:.024,
    roughness:.14,metalness:.51,depthWrite:false});
  mesh(scene,new T.PlaneGeometry(16.2,6.1),glazing,0,3.23,-4.69);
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
  function glowMap(){
    const c=document.createElement('canvas');c.width=c.height=96;
    const g=c.getContext('2d'),grad=g.createRadialGradient(48,48,0,48,48,48);
    grad.addColorStop(0,'white');grad.addColorStop(.3,'#ffffff68');grad.addColorStop(1,'#ffffff00');
    g.fillStyle=grad;g.fillRect(0,0,96,96);
    return texture(c);
  }
  const falloff=glowMap();
  const flash=halo(scene,0,3.6,-5.6,34,18,0x93d9ff,0);
  function halo(parent,x,y,z,w,h,color,opacity){
    const sprite=put(parent,new T.Sprite(new T.SpriteMaterial({map:falloff,color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false})),x,y,z);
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
  const windowFrame=put(scene,new T.Group(),0,3.37,-4.35);
  windowFrame.scale.set(1.22,1.24,1);
  frameRing(windowFrame,14.65,6.64,1.88,.83,0,.48,shell);
  frameRing(windowFrame,13.19,5.21,1.19,.13,.19,.32,titanium);
  frameRing(windowFrame,12.94,4.97,1.06,.20,-.15,.51,black);
  frameRing(windowFrame,12.55,4.59,.87,.038,-.2,.35,trim);
  frameRing(windowFrame,13.38,5.4,1.28,.042,.492,.02,warm);
  box(scene,0,7.52,0,34,1.45,18,shell);
  box(scene,0,-.8,-4,25,2.6,1.3,black);
  for(const side of [-1,1]){
    const wing=put(scene,new T.Group(),side*9.95,3.37,-2.24);
    wing.rotation.y=-side*.82;wing.scale.y=1.24;
    frameRing(wing,5.9,6.7,1.1,.93,0,.38,shell);
    frameRing(wing,4.14,4.98,.5,.11,.14,.28,steel);
    frameRing(wing,3.95,4.76,.41,.13,-.13,.35,black);
    box(wing,side*4,0,0,2.7,8,1.5,black);
    const pillar=put(scene,new T.Group(),side*8.16,3.37,-3.42);
    pillar.scale.y=1.22;pillar.rotation.z=side*.084;pillar.rotation.y=-side*.42;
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
    const bus=put(pillar,new T.Group(),0,-.92,.626);
    rounded(bus,0,0,0,.377,1.33,.056,.056,bezel);
    rounded(bus,0,.133,.049,.29,.879,.036,.062,black);
    batch(bus,Array.from({length:11},(_,j)=>[0,.47-j*.051,.088,.223,.015,.012]),trim);
    for(const offset of [-.095,.095]){
      cylinder(bus,offset,-.443,.092,.052,.037,black).rotation.x=Math.PI/2;
      cylinder(bus,offset,-.443,.112,.032,.01,steel).rotation.x=Math.PI/2;
    }
    halo(bus,0,-.19,.115,.68,.3,0x7dc9ff,.21);
    box(bus,0,-.19,.09,.16,.033,.018,ice);
    for(let j=0;j<6;j++)box(pillar,(j-2.5)*.065,.18,.62,.034,.065,.03,j<4?ice:steel);
    for(const offset of [-.29,.29]){
      cylinder(pillar,offset,-1.16,.573,.032,1.69,bezel);
      cylinder(pillar,offset,-1.52,.573,.059,1.02,black);
    }
    for(let i=0;i<3;i++){
      box(scene,side*(1.9+i*2.9),6.74,1,.09,.18,11,black);
    }
  }
  // The overhead circular light well is visible from below and when looking up.
  for(const [r,y,material] of [[5.3,5.49,black],[5.13,5.43,trim],[4.87,5.39,black],[4.62,5.37,warm],[4.55,5.345,shell],[4.24,5.31,black],[4.14,5.29,steel]]){
    cylinder(scene,0,y+1.16,1.68,r,.094,material);
  }
  // Fine brushed texture and recessed work surface.
  const alloy=finish('titanium',[4,2],0x46505d,.59,.009);
  box(scene,0,-2.54,1,32,4.96,11,black);
  const top=mesh(scene,new T.PlaneGeometry(20,10),alloy,0,0,1);
  top.rotation.x=-Math.PI/2;
  rounded(scene,0,.012,2.76,8.9,2.94,.03,.37,0x111821).rotation.x=-Math.PI/2;
  for(const s of [-1,1]){
    box(scene,s*4.9,.02,3.59,.026,.012,4.72,trim);
    box(scene,s*2.72,.02,4.65,5.4,.03,.035,black);
    box(scene,s*2.72,.02,4.72,5.4,.03,.014,steel);
  }
  // A stitched non-metallic inset separates the work mat from the alloy desk.
  const mat=finish('twill',[.72,.72],0x19222d,.87,.004);
  rounded(scene,0,.039,2.76,8.81,2.86,.012,.35,mat).rotation.x=-Math.PI/2;
  batch(scene,Array.from({length:144},(_,i)=>[-3.99+i*.056,.064,4.13,.033,.004,.009]),0x425059);
  // Braided power runs follow the tabletop behind the instruments.
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const x=side*(5.45+i*.18);
      cylinder(scene,x,.015,3.56,.053,.025,trim);
      box(scene,x,.029,3.56,.071,.004,.012,black).rotation.y=i*.7;
    }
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
  // Let a thin dielectric reflection travel over the screen as the eye moves.
  const displayGlass=new T.MeshStandardMaterial({color:0x859eb5,metalness:.91,roughness:.15,
    transparent:true,opacity:.065,depthWrite:false});
  displayGlass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a *= .52 + 3.1*pow(1.-abs(dot(normal, normalize(vViewPosition))), 2.);\n#include <opaque_fragment>');
  };
  const screens=new Map(),monitors=[],retire=[];
  function fallbackParts(parent){
    const group=put(parent,new T.Group(),0,0,0);
    retire.push(group);return group;
  }
  function display(p,w,h,title,accent,draw){
    const monitor=p.name==='projects'||p.name==='tech-stack';
    const density=monitor&&prefs.graphics!=='Lite'?2:1;
    const c=document.createElement('canvas');c.width=1024*density;c.height=Math.round(1024*h/w)*density;
    const g=c.getContext('2d'),map=texture(c);
    g.scale(density,density);
    g.imageSmoothingQuality='high';
    const bg=g.createLinearGradient(0,0,980,c.height/density);
    bg.addColorStop(0,accent+'4a');
    bg.addColorStop(.57,'#0a1624');bg.addColorStop(1,'#030711');
    g.fillStyle='#030910';g.fillRect(0,0,1024,c.height/density);
    g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
    function text(s,x,y,size,color='#f0f9ff',weight=500,width=1024){
      g.fillStyle=color;g.font=weight+' '+size+'px Arial';g.fillText(s,x,y,width);
    }
    text('VLAD.OS    /    '+title.toUpperCase(),44,60,28,accent,600);
    text('●',937,58,24,accent);
    g.fillStyle='#90d9ff44';g.fillRect(42,90,940,2);
    draw(g,text,map,c.height/density);
    const glass=monitor?glassPanel(w,h):new T.PlaneGeometry(w,h);
    const screen=mesh(p,glass,new T.MeshBasicMaterial({map}),0,0,.111);
    if(monitor){
      screen.material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
          'diffuseColor *= texture2D(map, vMapUv, -.48);');
      };
    }
    screen.material.transparent=true;screen.material.opacity=.96;
    const cover=mesh(p,glass,displayGlass,0,0,.114);
    cover.renderOrder=1;
    if(p.name==='projects')cover.userData.launcher=true;
    if(monitor)monitors.push(p);
    // The DOM uses the chord joining the four physical screen corners.
    const plane=monitor?put(p,new T.Object3D(),0,0,.111+curve(w,w/2)):screen;
    screens.set(p.parent===scene?p:p.parent,{screen,plane,w,h});
  }
  function monitor(id,x,y,z,w,h,angle){
    const p=device(id,x,y,z,angle);
    shadow(x,z,2.8,1.62);
    shadow(x,z,2.12,1.15);
    halo(p,0,-h/2-.067,-.01,w*.83,.28,0x49baff,.14);
    chassis(p,w,h,{mesh,box,rounded,batch,black,trim,steel,bezel,gold,ice});
    box(p,0,-h/2-.028,.105,.25,.007,.011,steel);
    const edge=curve(w,w/2-.1);
    ball(p,w/2-.1,-h/2-.028,.104+edge,.011,ice);
    p.userData.led=halo(p,w/2-.1,-h/2-.028,.122+edge,.29,.14,0x6adfff,.18);
    return p;
  }
  const main=monitor('projects',0,1.68,-.62,4.85,2.18,0);
  display(main,4.85,2.18,'Featured work','#9bc7dd',(g,text,map)=>{
    text('Projects',42,178,72,'#f6f6f5',600);
    g.fillStyle='#263e50';g.beginPath();g.roundRect(630,110,350,76,14);g.fill();
    text('Flight Typing  ↗',673,161,38,'#ffcf94',600);
    projects.filter(p=>p.featured).slice(0,3).forEach((project,i)=>{
      const img=new Image(),x=44+i*318;
      img.onload=()=>{
        g.save();g.beginPath();g.roundRect(x,210,294,160,12);g.clip();
        g.drawImage(img,x,210,294,160);g.restore();
        g.strokeStyle='#ecf7ff3d';g.lineWidth=2;g.stroke();map.needsUpdate=true;
      };
      img.src=project.previewImg;
      const short=project.title.replace(' Photography System',' Photography').replace('Filipino Food Recommender','Food Recommender');
      text(short,x,423,31,'#fff',600,296);
    });
  });
  const skills=monitor('tech-stack',-3.94,1.5,.16,2.59,1.8,.48);
  display(skills,2.59,1.8,'Systems','#abcdda',(g,text)=>{
    text('Tech stack',44,212,91,'#f1f6fa',600);
    TECH_STACK_NODES.filter(n=>['Python','React','MySQL','Kotlin'].includes(n.name)).forEach(({name:line},i)=>{
      const y=325+i*100;
      g.fillStyle='#91b5ca33';g.fillRect(42,y+33,938,2);
      text('0'+(i+1),46,y,31,'#fac389');text(line,151,y,51);
      text(({Python:'Machine learning',React:'Web interfaces',MySQL:'Databases',Kotlin:'Android'})[line],550,y,43,'#a5c2d2');
    });
  });
  const deck=device('settings',0,.14,2.87);
  shadow(0,2.87,4.5,2.3);
  rounded(deck,0,-.013,0,3.38,1.36,.103,.108,trim).rotation.x=-Math.PI/2;
  rounded(deck,0,.043,0,3.24,1.22,.024,.061,black).rotation.x=-Math.PI/2;
  const kb=keyboard(deck);
  function press(key){
    actionTime=performance.now();
    kb.press(key,actionTime);
  }
  // All key meshes stay in desk coordinates. Only the camera changes for typing.
  let workstation=false,actionTime=0;
  const workEye=new V(),workTarget=new V();
  let workFov=0;
  function frameWorkstation(){
    const aspect=camera.aspect;
    const tall=T.MathUtils.smoothstep(1.15-aspect,0,.55);
    workEye.set(0,3.8+tall*1.55,10.5+tall*1.5);
    const top=Math.atan2(workEye.y-main.position.y-1.2,workEye.z-main.position.z-.431);
    const bottom=Math.atan2(workEye.y-deck.position.y,workEye.z-deck.position.z-.71);
    const pitch=(top+bottom)/2;
    workTarget.set(0,workEye.y-Math.tan(pitch)*workEye.z,0);
    const reach=(z,y)=>(workEye.z-z)*Math.cos(pitch)+(workEye.y-y)*Math.sin(pitch);
    const halfWidth=Math.max(2.59/reach(main.position.z+.431,main.position.y+1.26),
      1.8/reach(deck.position.z+.71,deck.position.y+.18));
    const tangent=Math.max(Math.tan((bottom-top)*.58),halfWidth/aspect);
    workFov=2*T.MathUtils.radToDeg(Math.atan(tangent));
    return canvas.clientHeight/(2*tangent*reach(main.position.z+.111,main.position.y));
  }
  const nav=device('navigation',0,.37,.97);
  shadow(0,.97,3.6,1.9);
  rounded(nav,0,0,-.055,2.92,.64,.26,.065,black);
  nav.rotation.x=-.69;
  let showCourse;
  display(nav,2.21,.5,'Navigation','#b6dcea',(g,text,map)=>{
    showCourse=()=>{
      g.fillStyle='#0d1a29';g.fillRect(0,96,1024,136);
      text(routes[prefs.route],44,181,68,'#fff',600,585);
      text('Change course  →',667,174,34,'#b6dcea');
      map.needsUpdate=true;
    };
    showCourse();
  });
  for(const side of [-1,1]){
    cylinder(nav,side*1.28,0,.105,.12,.12,steel).rotation.x=Math.PI/2;
    const dial=cylinder(nav,side*1.28,0,.176,.101,.025,black);
    dial.rotation.x=Math.PI/2;dial.userData.control=side<0?'lights':'jump';
    const mark=box(nav,side*1.28,.059,.193,.013,.057,.01,gold);
    mark.userData.control=dial.userData.control;
    ring(nav,side*1.28,0,.16,.126,.007,steel).userData.control=dial.userData.control;
  }
  function tablet(id,x,z,w,h,angle,title,color){
    const p=device(id,x,.129,z,angle);
    shadow(x,z,w*1.88,h*1.93);
    const face=put(p,new T.Group(),0,.13,0);face.rotation.x=-1.28;
    const frame=id==='contact'?fallbackParts(face):face;
    rounded(frame,0,0,-.025,w+.159,h+.164,.156,.1,steel);
    rounded(frame,0,0,.058,w+.133,h+.144,.041,.093,black);
    // Machined chassis seam, port and speaker perforations.
    box(frame,0,-h/2-.098,-.026,.159,.006,.047,black);
    for(const side of [-1,1]){
      batch(frame,Array.from({length:5},(_,i)=>[side*(.14+i*.037),-h/2-.098,-.026,.017,.005,.018]),black);
    }
    display(face,w,h,id==='contact'?'Comms':id==='games'?'Games':'Media',color,(g,text,map,H)=>{
      if(id!=='contact')text(title,47,H*.55,116,'white',600);
      if(id==='contact'){
        const halo=g.createRadialGradient(508,623,50,508,623,455);
        halo.addColorStop(0,'#3ab9d98e');halo.addColorStop(1,'#05172400');
        g.fillStyle=halo;g.fillRect(0,100,1024,1060);
        const avatar=new Image();
        avatar.onload=()=>{
          g.save();g.beginPath();g.arc(512,566,245,0,2*Math.PI);g.clip();
          g.drawImage(avatar,267,321,490,490);g.restore();map.needsUpdate=true;
        };
        avatar.src='./profile.jpg';
        g.strokeStyle='#96eaff';g.lineWidth=6;g.beginPath();g.arc(512,566,263,0,Math.PI*2);g.stroke();
        g.textAlign='center';
        text('Contact',512,1067,157,'#ffffff',600);
        text(document.querySelector('#contact [data-copy-value]').dataset.copyValue,512,1204,61,'#abd5ea');
        g.fillStyle='#85deec';g.beginPath();g.roundRect(120,1394,784,170,85);g.fill();
        text('New message  ↗',512,1505,70,'#061323',600);
        g.fillStyle='#d9faff';g.fillRect(354,H-63,316,12);
      }else if(id==='experience'){
        MEDIA_SHOWCASE.forEach(({poster},i)=>{
          const img=new Image();
          img.onload=()=>{
            const crop=Math.min(img.width,img.height);
            g.drawImage(img,(img.width-crop)/2,(img.height-crop)/2,crop,crop,50+i*232,355,210,210);
            map.needsUpdate=true;
          };
          img.src=poster;
        });
      }else{
        const art=new Image();
        art.onload=()=>{
          g.save();
          g.drawImage(art,629,420,622,412,0,0,1024,H);
          const shade=g.createLinearGradient(0,0,400,H);
          shade.addColorStop(0,'#00051233');shade.addColorStop(1,'#000512e8');
          g.fillStyle=shade;g.fillRect(0,0,1024,H);
          text('Arcade',48,H*.72,148,'white',750);
          text('0'+gameNames.length+' GAMES    /    PLAY   →',52,H*.91,54,color);
          g.restore();map.needsUpdate=true;
        };
        art.src='./assets/flight/arcade.webp';
        text(String(gameNames.length).padStart(2,'0')+' GAMES   /   PLAY   →',52,H*.75,52,color);
        text(gameNames.slice(0,3).join('  ·  '),52,H*.91,41,'#cee1f1');
      }
    });
    return face;
  }
  tablet('experience',-3.32,3.06,1.83,1.06,.17,'TenthTide','#f8bc77');
  const phone=tablet('contact',2.37,2.84,.78,1.37,-.14,'Contact','#99def9');
  const phoneTrim=fallbackParts(phone);
  rounded(phoneTrim,0,.727,.096,.148,.015,.004,.007,trim);
  ball(phoneTrim,.125,.728,.105,.018,new T.MeshStandardMaterial({color:0x14273c,roughness:.09,metalness:.89}));

  for(const y of [.14,.33])box(phoneTrim,-.49,y,0,.016,.14,.05,trim);
  const pads=[],sticks=[];
  function legend(parent,label){
    const c=document.createElement('canvas');c.width=c.height=64;
    const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.textAlign='center';
    ctx.font='bold 46px Arial';ctx.fillText(label,32,48);
    const mark=surface(parent,0,0,.028,.064,.064,texture(c));
    mark.material.transparent=true;
  }
  const game=tablet('games',4.28,2.89,1.29,.81,-.19,'Arcade','#ffd68d');
  for(const s of [-1,1]){
    rounded(fallbackParts(game),s*.846,0,0,.35,.964,.23,.13,0x95542d);
    cylinder(game,s*.848,s*.18,.157,.11,.067,black).rotation.x=Math.PI/2;
    const stick=mesh(game,new T.LatheGeometry([[0,-.062],[.047,-.062],[.046,-.026],[.093,-.013],
      [.099,.003],[.097,.027],[.091,.032],[.08,.029],[.066,.021],[0,.012]]
      .map(([x,y])=>new T.Vector2(x,y)),36),0x252c32,s*.848,s*.18,.223);
    stick.rotation.x=Math.PI/2;
    const rim=ring(stick,0,.03,0,.082,.0035,steel);
    rim.rotation.x=Math.PI/2;
    stick.userData.origin=stick.position.clone();sticks.push(stick);
    for(let j=0;j<4;j++){
      const x=s*.85+.092*Math.sin(j*Math.PI/2), y=-s*.17+.092*Math.cos(j*Math.PI/2);
      const button=s<0?box(game,x,y,.179,j%2?.092:.07,j%2?.07:.092,.058,black):
        mesh(game,new T.LatheGeometry([[.043,-.034],[.046,.007],[.041,.024],[.032,.027],[0,.027]]
          .map(([a,b])=>new T.Vector2(a,b)),24).rotateX(Math.PI/2),[trim,0xb44230,0x387780,black][j],x,y,.181);
      button.userData.action=(s<0?['ArrowUp','ArrowRight','ArrowDown','ArrowLeft']:['Restart','Back','Confirm','Pause'])[j];
      if(s>0)legend(button,['↻','B','A','Ⅱ'][j]);
      button.userData.rest=button.position.z;
      pads.push(button);
    }
  }
  for(const side of [-1,1]){

    batch(fallbackParts(game),Array.from({length:6},(_,i)=>[side*(.76+i*.034),-.396,.136,.014,.045,.009]),black);
  }
  const vault=device('education',-4.55,.19,1.52,.25);
  for(let i=0;i<3;i++){
    rounded(vault,0,i*.122,0,1.12,.105,.66,.04,i===2?trim:black);
    box(vault,.355,i*.122,.351,.151,.018,.019,i===2?gold:ice);
  }
  const vaultTag=document.createElement('canvas');vaultTag.width=384;vaultTag.height=108;
  const print=vaultTag.getContext('2d');print.fillStyle='#192330';print.fillRect(0,0,384,108);
  print.fillStyle='#f4cf96';print.font='bold 49px monospace';print.fillText('DATA VAULT',36,55);
  print.font='24px monospace';
  print.fillText(document.querySelectorAll('#education [data-cert-src] img').length+' CERTIFICATES',40,92);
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
  const scan=ring(hologram,0,.432,0,.45,.006,new T.MeshBasicMaterial({
    color:0x88efff,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  scan.rotation.x=Math.PI/2;
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    box(hologram,.687*Math.sin(a),.352,.687*Math.cos(a),.045,.011,.029,i%4?trim:ice);
  }
  // Key only the white studio background. The original photograph supplies all facial detail.
  const source=document.querySelector('.point-hero-fallback');
  const photo=new T.Texture(source);
  photo.colorSpace=T.SRGBColorSpace;
  const projection=mesh(holo,new T.PlaneGeometry(2.34,2.34),new T.ShaderMaterial({
    transparent:true,depthWrite:false, uniforms:{clock,photo:{value:photo}},
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;
      uniform sampler2D photo;
      uniform float clock;
      void main(){
        vec3 rgb=texture2D(photo,v).rgb;
        float mask=1.-smoothstep(.77,.95,min(rgb.r,min(rgb.g,rgb.b)));
        float light=dot(rgb,vec3(.299,.587,.114));
        vec3 tint=vec3(.007,.046,.077)+vec3(.82,1.42,1.64)*pow(light,.78);
        float scan=.965+.035*sin(v.y*810.-clock*2.);
        float sweep=1.-smoothstep(0.,.075,abs(v.y-fract(clock*.14)));
        float fade=smoothstep(.01,.17,v.y)*smoothstep(0.,.15,min(v.x,1.-v.x));
        gl_FragColor=vec4(tint+.052*sweep,.94*mask*fade*scan);
        #include <colorspace_fragment>
      }`
  }),0,0,0);
  projection.renderOrder=2;
  projection.visible=false;
  function revealPortrait(){
    photo.needsUpdate=true;
    projection.visible=true;
  }
  if(source.complete&&source.naturalWidth)revealPortrait();
  else source.addEventListener('load',revealPortrait,{once:true});
  halo(holo,0,0,-.13,2.45,2.85,0x37ceff,.22);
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
  const base=device('base',-2.91,.13,1.53,.28);
  base.name='mango';
  const mango=device('mango',-2.91,.13,1.53,.28);
  shadow(-2.91,1.53,1.95,1.5);dock(base,.56);
  const head=put(mango,new T.Group(),0,.94,0);
  const shellHead=fallbackParts(head);
  ball(shellHead,0,0,0,.439,enamel).scale.set(1.12,.89,.85);
  mesh(shellHead,new T.SphereGeometry(.446,48,20,0,Math.PI*2,0,1.14),orange,0,0,0).scale.set(1.12,.89,.85);
  ring(shellHead,0,.163,0,.45,.012,black).rotation.x=Math.PI/2;
  rounded(shellHead,0,0,.285,.763,.389,.134,.18,trim);
  rounded(shellHead,0,0,.353,.728,.36,.075,.17,glass);
  const eyes=[-.157,.157].map(x=>{
    const eye=put(head,new T.Group(),x,.006,.449);
    ring(eye,0,0,0,.048,.011,ice);
    const glint=ball(eye,.011,.014,.002,.012,white);
    eye.userData.glint=glint;
    return eye;
  });
  for(const x of [-.157,.157]){
    halo(head,x,0,.433,.28,.31,0x55ddff,.57);

  }
  cylinder(head,.083,.375,0,.013,.122,trim);
  const leaf=ball(head,.085,.439,0,.084,0x75a939);
  leaf.scale.set(1.64,.41,.8);leaf.rotation.z=.47;
  const torso=fallbackParts(mango);
  cylinder(torso,0,.515,0,.152,.31,black);
  ball(torso,0,.349,0,.258,enamel).scale.set(1.08,1.04,1);
  cylinder(torso,0,.187,0,.216,.079,trim);
  ring(torso,0,.368,.254,.072,.018,black);
  ring(torso,0,.368,.268,.056,.009,gold);
  const arms=[];
  for(const s of [-1,1]){
    for(const [x,r,color] of [[.439,.159,trim],[.47,.122,black],[.487,.091,orange]]){
      cylinder(shellHead,x*s,0,0,r,.044,color).rotation.z=Math.PI/2;
    }
    const pivot=put(mango,new T.Group(),s*.268,.448,0);
    arms.push(pivot);
    const limb=fallbackParts(pivot);
    ball(limb,0,0,0,.089,black);
    cylinder(limb,s*.06,-.071,0,.058,.18,steel).rotation.z=s*.64;
    ball(limb,s*.117,-.156,0,.091,orange);
    ball(limb,s*.142,-.233,.038,.08,trim).scale.y=1.34;
    for(const finger of [-1,0,1])ball(limb,s*.15+finger*.044,-.314,.099,.022,black).scale.y=2;
  }
  const arm=arms[0];
  const smile=mesh(head,new T.TorusGeometry(.064,.008,8,28,Math.PI),ice,0,-.066,.416);
  smile.rotation.z=Math.PI;
  const pad=device('droneDock',4.98,.13,1.22);
  pad.name='pixel';dock(pad,.42);shadow(4.98,1.22,1.2,.91);
  const drone=device('pixel',5,2.75,.26);
  const rotors=put(drone,new T.Group(),0,0,0);
  const hull=fallbackParts(drone);
  ball(hull,0,0,0,.251,enamel).scale.x=1.12;
  ball(hull,0,0,.128,.196,glass);
  ring(hull,0,0,.286,.119,.019,steel);
  const iris=ring(drone,0,0,.326,.085,.012,gold);
  const pupil=ball(drone,0,0,.33,.039,gold);
  halo(drone,0,0,.369,.41,.41,0xffa443,.64);
  for(const s of [-1,1]){
    cylinder(rotors,s*.314,.014,0,.041,.26,trim).rotation.z=Math.PI/2;
    const duct=fallbackParts(rotors);
    ring(duct,s*.456,0,0,.141,.042,black).rotation.x=Math.PI/2;
    ring(duct,s*.456,-.033,0,.149,.009,ice).rotation.x=Math.PI/2;
    cylinder(duct,s*.456,0,0,.041,.092,steel);
    halo(rotors,s*.456,-.04,0,.31,.105,0x7beaff,.52);
  }
  const beam=mesh(drone,new T.CylinderGeometry(.012,.27,1.99,24,1,true),new T.MeshBasicMaterial({transparent:true,opacity:.049,color:0x77eeff,depthWrite:false}),0,-1.16,0);
  beam.raycast=()=>{};
  // Retractable instrument displays and projected companion readouts.
  function readout(owner,w,h,x,y,z,tilt,side=false){
    const frame=put(owner,new T.Group(),x,y,z);
    frame.rotation.x=tilt;
    if(!side){
      rounded(frame,0,0,-.077,w+.1,h+.11,.09,.045,bezel);
      rounded(frame,0,0,-.03,w+.044,h+.048,.018,.025,black);
      cylinder(frame,0,-h/2-.025,-.07,.05,w*.89,steel).rotation.z=Math.PI/2;
    }
    const screen=put(frame,new T.Object3D(),0,0,.003);
    frame.visible=false;
    screens.set(owner,{screen,w,h,frame,side});
  }
  readout(vault,1.6,1,0,.89,-.12,-.34);

  readout(nav,2.15,1.15,0,.89,0,.25);
  for(const unit of [mango,drone,hologram])readout(unit,1.6,1.68,0,0,0,0,true);
  const pilots=[mango,drone];
  for(const unit of pilots){
    unit.userData.mode='patrol';
    unit.userData.until=0;
    unit.userData.shade=mesh(scene,new T.PlaneGeometry(1.44,.93),shadowMat.clone(),0,.072,0);
    unit.userData.shade.rotation.x=-Math.PI/2;
  }
  function command(id,action){
    const unit=devices[id];
    if(!pilots.includes(unit))return;
    if(['dock','patrol','left','right'].includes(action))unit.userData.mode=action;
    if(action.startsWith('at:')){
      const station=devices[action.slice(3)];
      if(!station)return;
      const point=station.position.clone();
      point.z+=station===main?1.92:.63;
      point.y=unit===drone?Math.max(1.42,point.y+1.6):.59;
      if(station===hologram)point.x-=1.14;
      if(station===deck){
        point.x=unit===drone?1.89:-2.12;
        point.y=unit===drone?.96:.31;
        point.z=2.26;
      }
      unit.userData.station=action;
      unit.userData.point=point;
      unit.userData.mode='manual';
    }
    unit.userData.emotion=action;
    unit.userData.until=time+2.65;
    if(unit===mango)wave=action==='listen'?0:time+2.4;
  }
  const destination=new V();
  function pilot(unit,t,dt,motion){
    const data=unit.userData,isDrone=unit===drone;
    const mode=data.mode,home=isDrone?pad:base;
    const docked=mode==='dock';
    const side=mode==='left'?-1:mode==='right'?1:0;
    if(docked)destination.copy(home.position).y+=isDrone?.36:0;
    else if(isDrone){
      destination.set(side?side*3.74:4.88*Math.cos(t*.18),3.42+.11*Math.sin(t*2),.85+.36*Math.sin(t*.29));
    }else{
      destination.set(side?side*1.75:-2.91+.29*Math.sin(t*.43),.25+.05*Math.sin(t*2),side?1.82:1.53+.28*Math.sin(t*.55));
    }
    const directed=mode!=='patrol';
    if(mode==='manual')destination.copy(data.point);
    const frozen=(focus===unit&&!directed)||hovered===unit.name||(focus&&focus!==unit&&isDrone&&!docked);
    if(!frozen||directed){
      // Lift above the console while crossing the desk.
      if(!isDrone&&Math.abs(unit.position.x-destination.x)>.54)destination.y+=.56;
      if(isDrone&&docked&&Math.abs(unit.position.x-home.position.x)>.38)destination.y=3.44;
      if(isDrone&&!docked&&mode!=='manual'&&unit.position.y<3.08)destination.x=home.position.x;
      unit.position.lerp(destination,motion?1-Math.exp(-dt*1.8):1);
    }
    data.shade.position.set(unit.position.x,.072,unit.position.z);
    data.shade.material.opacity=Math.min(.85,.43/unit.position.y);
    return motion&&t<data.until?data.emotion||'':'';
  }
  const mechanics=outfit({scene,put,mesh,rounded,box,ring,batch,cylinder,halo,texture,surface,
    black,trim,steel,bezel,gold,ice,warm,nav,deck,hologram,head:shellHead,rotors,targets});
  let elbows=[];
  installHardware({head,mango,drone,rotors,arms,phone,game,hologram,bezel,renderer,retire})
    .then(parts=>{elbows=parts;})
    .catch(error=>console.warn('Using built-in hardware',error));
  // Static key-light pass. Moving parts retain local contact shadows.
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-8,right:8,top:7,bottom:-7,near:.2,far:21});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.setScalar(Math.min(1536,renderer.capabilities.maxTextureSize));
  sun.shadow.normalBias=.014;
  sun.shadow.radius=3;
  scene.traverse(obj=>{
    if(obj.isMesh&&obj.material.isMeshStandardMaterial)obj.receiveShadow=true;
  });
  for(const root of targets){
    if(root===drone||root===mango)continue;
    root.traverse(obj=>{if(obj.isMesh&&obj.material.isMeshStandardMaterial)obj.castShadow=true;});
  }
  const pointer=new T.Vector2(),ray=new T.Raycaster(),look=new V(0,1.55,0),goal=new V();
  const start=new V(0,4.88,12.45),aim=new V(),pan=new T.Vector2();
  camera.position.copy(start);
  let observing=false,approach=0;
  let focus=null,drag=null,frame,previous=0,time=0,wave=3,jump=0,hovered='',pending=false,focusTime=0;
  // Transform a live DOM surface from its top-left pixel to the projected screen plane.
  // Keeping the perspective divisor lets the browser hit-test the tilted display.
  const clip=new T.Matrix4(),local=new T.Matrix4(),viewport=new T.Matrix4();
  const fromPosition=new V(),fromAim=new V();
  const fromUp=new V(),up=new V(),shift=new V();
  let fromFov,screenElement,screenView;
  function sizeView(){
    if(!screenView)return;
    if(screenView.side){
      const tall=camera.aspect<1.08;
      const scale=focus===hologram?1.65:1;
      screenView.h=(tall?1.62:1.86)*scale;
      screenView.w=(tall?Math.min(2.55,camera.aspect*3.4):Math.min(2.84,camera.aspect*1.26))*scale;
      screenView.frame.position.set(tall?0:screenView.w/2+.84*scale,
        (focus===hologram?1.46:focus===mango?.74:0)-(tall?1.62*scale:0),(tall?1.06:.52)*scale);
      screenView.frame.userData.tilt=new T.Quaternion().setFromAxisAngle(new V(1,0,0),tall?-.24:-.08);
    }
    const {w,h}=screenView;
    const aspect=camera.aspect;
    // On tall phones the display extends beyond the sides. Reflow the app
    // into the central visible area instead of scaling all the text down.
    const portrait=!screenView.side&&focus!==devices.contact&&aspect<w/h*.88;
    const narrowPhone=focus===devices.contact&&canvas.clientWidth<460;
    const touchPad=focus===devices.games&&matchMedia('(max-aspect-ratio:61/50),(max-width:850px)').matches;
    const fit=workstation?frameWorkstation():touchPad?canvas.clientHeight*.91/h:screenView.side?canvas.clientHeight*(aspect<1.08?.455:.706)/h:
      narrowPhone?Math.min(canvas.clientHeight*.84/h,canvas.clientWidth*.91/w):portrait?canvas.clientHeight*.81/h:Math.min(canvas.clientWidth*(focus===devices.games?.525:.88)/w,canvas.clientHeight*.8/h);
    screenView.width=(portrait||touchPad)&&!workstation?Math.min(canvas.clientWidth,Math.round(w*fit)):Math.round(w*fit);
    screenView.height=Math.round(h*fit);
    screenView.units=1/fit;
    screenElement.style.width=screenView.width+'px';
    screenElement.style.height=screenView.height+'px';
  }
  function projectScreen(){
    const {plane:screen=screenView.screen,width,height,units}=screenView;
    const x=canvas.clientWidth/2,y=canvas.clientHeight/2;
    local.makeScale(units,-units,1).setPosition(-width*units/2,height*units/2,0);
    viewport.set(x,0,0,x, 0,-y,0,y, 0,0,1,0, 0,0,0,1);
    clip.copy(viewport).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
      .multiply(screen.matrixWorld).multiply(local);
    const m=clip.elements;
    m[2]=m[6]=m[14]=0;
    m[10]=1;
    clip.multiplyScalar(1/m[15]);
    const transform='matrix3d('+m.join(',')+')';
    if(screenView.lastTransform!==transform){
      screenElement.style.transform=transform;
      screenView.lastTransform=transform;
    }
  }
  // Sample sustained frame cost only in the moving overview. Never downscale the DOM glass.
  let budget=0,samples=0,total=0,graphicsMode;
  function applyDetail(){
    const sparse=budget>0||prefs.graphics==='Lite';
    stars.setDrawRange(0,sparse?440:900);
    streaks.setDrawRange(0,sparse?380:1040);
    if(prefs.route===8&&!rocks.length)loadBelt();
    rocks.forEach((r,i)=>{
      r.visible=prefs.route===8;
      r.scale.setScalar(.17+(i%7)**2*.023);
    });
    sparks.visible=true;
    glazing.visible=!sparse;
  }
  function measure(ms){
    if(focus||jump||!prefs.motion||prefs.graphics==='Lite'||ms>500)return;
    total+=ms;
    if(++samples<75)return;
    const mean=total/samples;
    const next=T.MathUtils.clamp(budget+(mean>26?1:mean<19?-1:0),0,3);
    total=samples=0;
    if(next===budget)return;
    budget=next;applyDetail();resize();
  }
  function resize(){
    if(!canvas.clientWidth||!canvas.clientHeight)return;
    camera.aspect=canvas.clientWidth/canvas.clientHeight;
    const ceiling={High:2.5,Balanced:1.75,Lite:1}[prefs.graphics];
    const pixels={High:5200000,Balanced:3300000,Lite:1700000}[prefs.graphics];
    const maxRatio=Math.sqrt(pixels/(canvas.clientWidth*canvas.clientHeight));
    const native=Math.max(prefs.graphics==='High'?1.65:1.25,devicePixelRatio);
    const ratio=Math.min(native,ceiling,maxRatio);
    const adjusted=budget<2?ratio:Math.min(ratio,Math.max(1,ratio*(budget===2?.92:.82)));
    if(Math.abs(renderer.getPixelRatio()-adjusted)>.01)renderer.setPixelRatio(adjusted);
    if(canvas.width!==Math.floor(canvas.clientWidth*renderer.getPixelRatio())||
       canvas.height!==Math.floor(canvas.clientHeight*renderer.getPixelRatio())){
      renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
    }
    sizeView();
    camera.updateProjectionMatrix();
  }
  function configure(){
    if(graphicsMode!==prefs.graphics){
      graphicsMode=prefs.graphics;budget=samples=total=0;
    }
    resize();
    renderer.shadowMap.enabled=prefs.graphics!=='Lite';
    renderer.shadowMap.needsUpdate=true;
    const mode=prefs.lighting;
    const light=courses[prefs.route][1];
    ambient.color.set(light).lerp(new T.Color(0xe4ecff),.44);
    scene.environmentIntensity=mode==='Night'?.21:.68;
    ambient.intensity=mode==='Night'?.28:.91;
    sun.color.set(mode==='Amber'?0xff8936:light);
    sun.intensity=mode==='Night'?.42:prefs.route===3?1.1:3.75;
    fill.intensity=mode==='Night'?.4:mode==='Amber'?.8:1.3;
    fill.color.set(mode==='Amber'?0xffbd71:light).lerp(new T.Color(0xffedd4),.32);
    applyDetail();
  }
  function track(e){
    if(focus===mango||focus===drone)pointer.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight);
  }
  window.addEventListener('pointermove',track);
  configure();
  const viewportObserver=new ResizeObserver(resize);
  viewportObserver.observe(canvas);
  let control;
  function pick(e){
    pointer.set(e.clientX/canvas.clientWidth*2-1,1-2*e.clientY/canvas.clientHeight);
    ray.setFromCamera(pointer,camera);
    ray.params.Points.threshold=.04;
    const hit=ray.intersectObjects(targets,true).find(({object})=>{
      for(let node=object;node;node=node.parent)if(!node.visible)return false;
      return true;
    });
    let obj=hit?.object;
    control=obj?.userData.control;
    // Match the launcher bounds in the main display's 1024 × 460 artwork.
    if(obj?.userData.launcher){
      const x=hit.uv.x*1024,y=(1-hit.uv.y)*460;
      if(x>630&&x<980&&y>110&&y<186)control='typing';
      const i=Math.floor((x-44)/318);
      if(i>=0&&i<3&&y>210&&y<436&&x-44-i*318<294)control='featured-'+i;
    }
    while(obj&&obj.parent!==scene)obj=obj.parent;
    if(obj===deck&&!control)control='keyboard';
    if(obj?.name==='settings'&&obj!==deck&&!control)control='settings';
    return obj?.name;
  }
  const fingers=new Map();
  let span=0;
  function pinchDistance(){
    const [a,b]=fingers.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  // Hardware input is raycast against the same moving parts that are drawn.
  const held=new Map();
  const padParts=[...pads,...sticks];
  function keyAt(){return kb.at(ray);}
  function moveStick(e,held){
    const dx=e.clientX-held.x,dy=e.clientY-held.y;
    if(Math.hypot(dx,dy)<5){
      if(held.key)select('release',held.key);
      held.key=null;return;
    }
    const next=Math.abs(dx)>Math.abs(dy)?dx>0?'ArrowRight':'ArrowLeft':dy>0?'ArrowDown':'ArrowUp';
    if(next===held.key)return;
    if(held.key)select('release',held.key);
    held.key=next;select('pad',next);
  }
  function release(id){
    if(id===undefined){for(const pointerId of held.keys())release(pointerId);return;}
    const key=held.get(id)?.key;
    held.delete(id);
    if(key&&![...held.values()].some(p=>p.key===key))select('release',key);
  }
  function padPress(key){
    actionTime=performance.now();
    for(const b of pads)if(b.userData.action===key)b.userData.until=actionTime+170;
    for(const stick of sticks)stick.userData.key=key.startsWith('Arrow')?key:null;
  }
  canvas.onpointerdown=e=>{
    if(screenView){
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      pointer.set(e.clientX/canvas.clientWidth*2-1,1-2*e.clientY/canvas.clientHeight);
      ray.setFromCamera(pointer,camera);
      const key=(workstation||focus===main)&&keyAt();
      if(key){select('key',key);return;}
      if(focus!==devices.games)return;
      const part=ray.intersectObjects(padParts,false)[0]?.object;
      if(!part)return;
      held.set(e.pointerId,{x:e.clientX,y:e.clientY,stick:sticks.includes(part),key:part.userData.action});
      if(part.userData.action)select('pad',part.userData.action);
      return;
    }
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(fingers.size===2)span=pinchDistance();
    canvas.setPointerCapture(e.pointerId);
    const selected=observing?null:pick(e);
    if(selected==='settings'&&control==='keyboard'){
      const key=keyAt();
      if(key)control=key==='lights'?'lights':'keyboard';
    }
    drag={x:e.clientX,y:e.clientY,pan:pan.clone(),moved:false,selected,control,
      origin:selected==='mango'?mango.position.clone():null};
  };
  canvas.onpointermove=e=>{
    if(screenView){const grip=held.get(e.pointerId);if(grip?.stick)moveStick(e,grip);return;}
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
      if(drag.origin){
        if(!drag.moved)return;
        const unit=2*camera.position.distanceTo(drag.origin)*Math.tan(camera.fov*Math.PI/360)/canvas.clientHeight;
        const x=T.MathUtils.clamp(drag.origin.x+dx*unit,-3.5,3.5);
        const z=T.MathUtils.clamp(drag.origin.z+dy*unit*2.4,1.42,1.94);
        mango.userData.point=new V(x,Math.abs(x)<1.65?.51:.26,z);
        delete mango.userData.station;
        mango.userData.mode='manual';
        hover(null,0,0);return;
      }
      pan.set(T.MathUtils.clamp(drag.pan.x-dx*10/innerWidth,-4.15,4.15),T.MathUtils.clamp(drag.pan.y+dy*5/innerHeight,-1.32,1.9));
      hover(null,0,0);return;
    }
    if(pending||focus||observing)return;
    pending=true;
    requestAnimationFrame(()=>{
      pending=false;
      if(focus)return;
      hovered=pick(e);hover(control||hovered,e.clientX,e.clientY);
      canvas.style.cursor=hovered?'pointer':'grab';
    });
  };
  canvas.onpointerleave=()=>{hovered='';hover(null,0,0);pointer.set(0,0);};
  canvas.onlostpointercapture=e=>release(e.pointerId);
  canvas.onpointercancel=e=>{release(e.pointerId);fingers.delete(e.pointerId);drag=null;};
  canvas.onpointerup=e=>{
    if(screenView){release(e.pointerId);return;}
    if(fingers.size>1)drag=null;
    fingers.delete(e.pointerId);
    if(drag&&!drag.moved&&drag.selected)select(drag.control||drag.selected);
    drag=null;
  };
  canvas.onwheel=e=>{
    if(screenView)return;
    e.preventDefault();
    prefs.zoom=T.MathUtils.clamp(prefs.zoom-e.deltaY*.0009,.8,1.65);
  };
  function swapSky(){
    showCourse();
    cosmos.set(prefs.route);
    approach=prefs.motion?1:0;
    configure();
  }
  function animate(now){
    if(document.hidden)return;
    frame=requestAnimationFrame(animate);
    const elapsed=now-previous;
    const firstFrame=previous===0;
    const companion=focus===mango||focus===drone;
    const behindPanel=!held.size&&now-actionTime>300&&focus&&!companion&&focus!==hologram&&now-focusTime>850;
    if(document.hidden||(!firstFrame&&elapsed<(behindPanel?80:!prefs.motion?65:prefs.graphics==='Lite'?32:15)))return;
    measure(elapsed);
    kb.tick(now,prefs.motion);
    const spring=prefs.motion?1-Math.exp(-elapsed*.031):1;
    const presses=held.size?[...held.values()]:null;
    for(const b of pads){
      const down=now<b.userData.until||presses?.some(p=>p.key===b.userData.action);
      b.position.z+=(b.userData.rest-(down?.024:0)-b.position.z)*spring;
    }
    for(const stick of sticks){
      const key=presses?.find(p=>p.key?.startsWith('Arrow'))?.key||(now-actionTime<160?stick.userData.key:null);
      const dx=key==='ArrowLeft'?-1:key==='ArrowRight'?1:0;
      const dy=key==='ArrowDown'?-1:key==='ArrowUp'?1:0;
      const origin=stick.userData.origin;
      stick.position.x+=(origin.x+dx*.029-stick.position.x)*spring;
      stick.position.y+=(origin.y+dy*.029-stick.position.y)*spring;
      stick.rotation.x+=(Math.PI/2-dy*.235-stick.rotation.x)*spring;
      stick.rotation.z+=(-dx*.235-stick.rotation.z)*spring;
    }
    previous=now;
    const dt=Math.min(.1,elapsed/1000),motion=prefs.motion;
    if(motion)time+=dt;
    const t=time;
    for(const monitor of monitors){
      const led=monitor.userData.led.material;
      led.opacity+=((!focus&&hovered===monitor?.9:.18)-led.opacity)*(motion?1-Math.exp(-dt*12):1);
    }
    mechanics(t,hovered?control:null);
    if(jump){
      const next=motion?Math.max(0,jump-elapsed/1000):0;
      if(jump>1.2&&next<=1.2)swapSky();
      jump=next;
    }
    const warp=Math.sin(jump*Math.PI/2.4);
    flash.visible=warp>.45;
    flash.material.opacity=.94*warp**10;
    warpField.visible=warp>.01||(prefs.motion&&prefs.route===5);
    warpField.material.opacity=.72*warp+(prefs.route===5?.42:0);
    warpField.scale.setScalar(1+warp*1.5+(time*1.8)%1);
    approach=motion?approach*Math.exp(-dt*1.85):0;
    cosmos.tick(t,approach);
    dust.rotation.z=t*.002;
    dust.position.x=Math.sin(t*.058)*.8;
    dust.position.y=Math.cos(t*.09)*.12;
    dust.position.z=Math.sin(t*.13)*.51;

    dust.material.size=.017+warp*.08;
    dust.scale.set(1+warp*2,1+warp*2,1);
    if(prefs.route===8)for(const [i,r] of rocks.entries()){
      r.position.x=((i*7.23+t*.48)%34)-17;r.rotation.x=t*.1+i;
    }
    holo.rotation.y=Math.sin(t*.65)*.24-.16;
    holo.position.y=1.47+Math.sin(t*1.7)*.036;
    clock.value=t;emitter.material.opacity=.8+.09*Math.sin(t*2);
    if(motion&&prefs.graphics!=='Lite'&&(!focus||focus===hologram))projectDust(t);
    sparks.rotation.y=t*.085;
    const phase=(t*.49)%1;
    scan.position.y=.435+.39*phase;
    scan.scale.setScalar(.92+phase*.42);
    scan.material.opacity=.48*(1-phase);
    const mood=pilot(mango,t,dt,motion),pulse=pilot(drone,t,dt,motion);
    const listening=mood==='listen'||mood.startsWith('at:');
    const dance=mood==='dance'||mood==='celebrate';
    const follow=motion?1-Math.exp(-dt*7):1;
    const greeting=!focus&&Math.abs(drone.position.x-mango.position.x)<.76&&drone.position.y>2.9;
    head.rotation.y+=((motion?(greeting?drone.position.x-mango.position.x:pointer.x*.49-.14):0)-head.rotation.y)*follow;
    head.rotation.x+=((motion?-pointer.y*.24-(greeting?.56:.18):0)-head.rotation.x)*follow;
    head.rotation.z+=((listening?-.21:dance?Math.sin(t*9)*.27:hovered==='mango'?.13:0)-head.rotation.z)*follow;
    head.position.y=.94+Math.sin(t*2.5)*.023+(dance?.08*Math.abs(Math.sin(t*8)):0);
    const blink=1-.94*Math.max(0,1-Math.abs(t%4.5-.11)/.1);
    eyes.forEach((eye,i)=>{
      const lookAt=motion?pointer.x*.014+.005*Math.sin(t*1.8):0;
      eye.position.x=(i?.157:-.157)+lookAt;
      eye.position.y=.006+(motion?pointer.y*.009:0);
      eye.scale.y=blink*(dance?.48:listening?(i?1.17:.74):1.06);
      eye.userData.glint.position.x=.008+lookAt*.44;
    });
    leaf.rotation.z=.47+.13*Math.sin(3*t);
    elbows.forEach((joint,i)=>{
      joint.rotation.x+=((!motion?0:dance?-.76+.62*Math.cos(t*9+i*Math.PI):i===0&&t<wave?-.69:
        -.24-.13*Math.sin(2.15*t+i))-joint.rotation.x)*follow;
    });
    smile.scale.y=listening?.05:dance?1.2:mood?.8:.36;
    const waveAngle=motion&&(t<wave||greeting||hovered==='mango')?-1.84+Math.sin(t*10)*.4:0;
    arm.rotation.z+=(waveAngle-arm.rotation.z)*follow;
    arms[1].rotation.z+=((dance?1.7+.42*Math.cos(t*10):0)-arms[1].rotation.z)*follow;
    const spinning=pulse==='dance'||pulse==='celebrate';
    rotors.rotation.z=spinning?.46*Math.sin(t*9):pulse==='wave'?.28*Math.sin(t*8):focus===drone?0:Math.sin(t*1.4)*.09;
    drone.rotation.z+=((motion?-.082*Math.sin(t*.97)+.035*Math.cos(t*2):0)-drone.rotation.z)*follow;
    drone.rotation.x+=((motion?(pulse?.19:.06)+Math.sin(t*1.56)*.05-pointer.y*.18:0)-drone.rotation.x)*follow;
    drone.rotation.y+=((focus===drone?0:Math.sin(t*.67)*.19+pointer.x*.23)-drone.rotation.y)*follow;
    iris.scale.y=pulse==='listen'?.46:motion&&t%3.2<.12?.15:pulse?.72:1;
    pupil.position.x=.028*pointer.x;
    pupil.position.y=.028*pointer.y;
    iris.rotation.x=spinning?Math.sin(t*10):0;
    beam.visible=motion&&drone.position.y>2&&(pulse||greeting||Math.sin(t*1.22)>.4);
    const tallView=1-T.MathUtils.smoothstep(camera.aspect,.52,1.15);
    const damp=motion?1-Math.exp(-dt*(drag?16:5.8)):1;
    if(screenView){
      const {plane:screen=screenView.screen,units,side,frame}=screenView;
      if(side){
        frame.quaternion.copy(focus.quaternion).invert().multiply(frame.userData.tilt);
      }
      if(frame&&!side)frame.scale.y=motion?.01+.99*T.MathUtils.smoothstep(now-focusTime,40,595):1;
      screen.getWorldPosition(aim);
      up.set(0,1,0).transformDirection(screen.matrixWorld);
      if(side){
        if(camera.aspect<1.08)aim.addScaledVector(up,screenView.h*.55);
        else aim.addScaledVector(shift.set(1,0,0).transformDirection(screen.matrixWorld),-screenView.w*.5);
      }
      const distance=canvas.clientHeight*units/(2*Math.tan(Math.PI/6));
      screen.getWorldDirection(goal).multiplyScalar(distance).add(aim);
      if(workstation){
        goal.copy(workEye);
        aim.copy(workTarget);
        up.set(0,1,0);
      }
    }else{
      aim.set(pan.x,1.82+pan.y,0);
      goal.copy(start);
      // Keep the eye below the overhead light well, including pointer sway.
      goal.z-=tallView*1.05;
      goal.y-=tallView*.65;
      aim.y-=tallView*.09;
      goal.x=pan.x*.72+(motion?pointer.x*.24:0);
      goal.y+=motion?pointer.y*.12:0;
      if(observing){
        goal.set(pan.x*.48,3.78,-1.61);
        aim.set(pan.x,3.12+pan.y,-8.8);
      }else{
        goal.z-=warp*3.85;
        aim.y+=warp*1.74;
      }
    }
    const fov=observing?T.MathUtils.clamp(54/camera.aspect,36,65):T.MathUtils.clamp(69/camera.aspect,36,52)-tallView*4+
      T.MathUtils.clamp((.46-camera.aspect)*90,0,13);
    if(screenView){
      const progress=motion?Math.min(1,Math.max(0,(now-focusTime)/820)):1;
      const ease=progress**3*(10+progress*(-15+6*progress));
      camera.position.lerpVectors(fromPosition,goal,ease);
      look.lerpVectors(fromAim,aim,ease);
      camera.fov=T.MathUtils.lerp(fromFov,workstation?workFov:60,ease);
      camera.up.lerpVectors(fromUp,up,ease).normalize();
      const blend=T.MathUtils.smoothstep(progress,.63,.94);
      screenElement.style.opacity=String(blend);
      if(!screenView.frame)screenView.screen.material.opacity=.96*(1-blend);
      screenElement.style.pointerEvents=progress>.8?'auto':'none';
    }else{
      camera.up.lerp(up.set(0,1,0),firstFrame?1:damp).normalize();
      camera.position.lerp(goal,firstFrame?1:damp);look.lerp(aim,firstFrame?1:damp);
      camera.fov+=((fov+warp*7)/(focus?1:prefs.zoom)-camera.fov)*(firstFrame?1:damp);
    }
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    if(screenView)projectScreen();
  }
  function resume(){
    cancelAnimationFrame(frame);
    if(!document.hidden){previous=performance.now();frame=requestAnimationFrame(animate);}
  }
  document.addEventListener('visibilitychange',resume);
  animate(performance.now());
  return {
    configure,press,padPress,
    locate(id){
      const {mode,station}=devices[id].userData;
      return mode==='manual'&&station?station:mode;
    },
    observe(on){observing=on;pan.set(0,0);pointer.set(0,0);},
    focus(id,element,includeKeys=false){
      release();
      workstation=includeKeys;
      if(screenView){
        if(screenView.frame)screenView.frame.visible=false;
        else screenView.screen.material.opacity=.96;
      }
      hovered='';
      screenElement?.removeAttribute('style');
      focus=workstation||id==='typing'||id==='settings'?main:devices[id];focusTime=performance.now();if(id==='mango')wave=time+3;
      screenView=screens.get(focus);
      applyDetail();
      screenElement=screenView?element:null;
      if(screenView){
        screenView.lastTransform=null;
        if(screenView.frame)screenView.frame.visible=true;
        fromUp.copy(camera.up);
        fromPosition.copy(camera.position);fromAim.copy(look);fromFov=camera.fov;
        screenElement.style.opacity='0';
        sizeView();
      }
      return Boolean(screenView);
    },
    bay(side){pan.set(side*3.72,0);pointer.set(0,0);},
    reset(){pan.set(0,0);pointer.set(0,0);},
    travel(){if(prefs.motion)jump=2.4;else swapSky();},
    command,react(id='mango'){command(id,'celebrate');},
    stop(){document.removeEventListener("visibilitychange",resume);window.removeEventListener("pointermove",track);cancelAnimationFrame(frame);viewportObserver.disconnect();renderer.dispose();}
  };
}
