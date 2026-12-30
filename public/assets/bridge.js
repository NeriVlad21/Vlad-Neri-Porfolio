import * as T from './vendor/three/three.module.js';
import {sky} from './orbit.js';

export function bridge(canvas,prefs,select,hover,offline,projects){
  const renderer=new T.WebGLRenderer({canvas,antialias:prefs.graphics!=='Lite',powerPreference:'high-performance'});
  canvas.addEventListener('webglcontextlost',offline,{once:true});
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(43,1,.08,100);
  scene.background=new T.Color(0x020611);
  const V=T.Vector3, devices={}, targets=[], materials=new Map(), cube=new T.BoxGeometry();
  const luminous=color=>new T.MeshBasicMaterial({color});
  const ice=luminous(0x74edff), white=luminous(0xe9feff), gold=luminous(0xffad45);
  const steel=0x495a70, black=0x0b1521, shell=0x243143, orange=0xff8919;
  function put(parent,o,x,y,z){
    parent.add(o);o.position.set(x,y,z);return o;
  }
  function device(id,x,y,z,rotation=0){
    const g=put(scene,new T.Group(),x,y,z);
    g.rotation.y=rotation;g.name=id;devices[id]=g;targets.push(g);return g;
  }
  function mesh(parent,geometry,color,x,y,z){
    if(typeof color==='number'){
      if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,metalness:.36,roughness:.43}));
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
    return mesh(p,new T.ExtrudeGeometry(s,{depth:d,bevelThickness:.018,bevelSize:.014,bevelSegments:2,curveSegments:5}),m,x,y,z-d/2);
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
  const windowArt=surface(scene,0,-3.6,-19,47,26.44,texture(sky(prefs.route)));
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
    const stone=mesh(scene,new T.DodecahedronGeometry(.04+(i%5)*.055,0),0x615d5c,-13+i*1.6,3.3+Math.sin(i*23)*2,-7-i%4);
    stone.scale.y=.65;stone.rotation.z=i;rocks.push(stone);
  }
  const ambient=new T.HemisphereLight(0xcbe9ff,0x595675,1.75);
  scene.add(ambient);
  const sun=put(scene,new T.DirectionalLight(0xffdfb8,2.8),-5,7,-4);
  const fill=put(scene,new T.DirectionalLight(0x9bcaff,1.3),3,5,5);
  const lamp=(x,y,z,c,power)=>put(scene,new T.PointLight(c,power,6),x,y,z);
  lamp(-3,1.25,1,0x28cfff,4);lamp(3.1,1.3,.9,0x42dfff,6);lamp(0,1,1.3,0xff9335,2);
  // Window ribs, inset rails and instrument deck
  box(scene,0,-2.5,1,32,4.96,9,shell);
  box(scene,0,.001,1,16,.02,8.4,0x17222e);
  box(scene,0,.25,-2.6,29,.7,.7,steel);
  box(scene,0,.64,-2.55,28,.05,.36,ice);
  box(scene,0,.84,-2.8,29,.24,.52,black);
  for(const side of [-1,1]){
    const rib=put(scene,new T.Group(),side*7.22,4,-2.65);
    rib.rotation.z=.32*side;
    box(rib,0,0,0,.88,12,1.1,steel);
    box(rib,0,0,.55,.62,12,.25,black);
    box(rib,side*.39,0,.58,.042,12,.04,ice);
    for(let i=-4;i<6;i++)box(rib,0,i,.7,.52,.06,.1,i%3?steel:gold);
    box(scene,side*5.4,.035,1,.04,.03,7,ice);
    box(scene,side*5.5,.035,1,.07,.03,7,black);
    box(scene,side*2,.03,3.63,3.9,.03,.03,steel);
    box(scene,side*2,.03,3.69,3.9,.03,.02,ice);
    box(scene,side*2.22,.03,1.9,.025,.03,3.4,steel);
    const slots=Array.from({length:30},(_,i)=>[side*4.88,.04,-1+i*.14,.56,.025,.064]);
    batch(scene,slots,black);
    box(scene,side*9.4,1,-2.55,3,3,.6,shell);
    box(scene,side*9,1.55,-2.23,2.6,.08,.08,gold);
    box(scene,side*6.6,4,-2.6,.12,12,.3,black).rotation.z=.32*side;
    for(let j=0;j<4;j++){
      box(scene,side*(4.2+j*.32),.04,3.21,.19,.05,.44,j===0?orange:steel);
      box(scene,side*(4.2+j*.32),.08,3.1,.12,.018,.05,j===0?gold:ice);
    }
  }
  box(scene,0,6.34,-2.5,26,1.2,1.3,black);
  box(scene,0,5.78,-1.8,16,.18,.36,steel);
  box(scene,0,5.7,-1.6,8,.026,.05,ice);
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
    mesh(scene,new T.PlaneGeometry(w,d),shadowMat,x,.057,z).rotation.x=-Math.PI/2;
  }
  function display(p,w,h,title,accent,draw){
    const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);
    const g=c.getContext('2d'),map=texture(c);
    const bg=g.createLinearGradient(0,0,980,c.height);
    bg.addColorStop(0,'#14314b');bg.addColorStop(1,'#030a17');
    g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
    function text(s,x,y,size,color='#f0f9ff',font='bold'){
      g.fillStyle=color;g.font=font+' '+size+'px Arial';g.fillText(s,x,y);
    }
    text('V N    /    '+title.toUpperCase(),44,60,25,accent);
    text('●   ONLINE',830,60,23,accent);
    g.fillStyle='#90d9ff44';g.fillRect(42,90,940,2);
    draw(g,text,map,c.height);
    surface(p,0,0,.111,w,h,map);
  }
  function monitor(id,x,y,z,w,h,angle){
    const p=device(id,x,y,z,angle);
    shadow(x,z,3,1.6);
    cylinder(p,0,-y+.13,0,.72,.17,black);
    cylinder(p,0,-y+.22,0,.62,.025,ice);
    cylinder(p,0,-y+.24,0,.59,.03,shell);
    box(p,0,-y/2,-.1,.35,y-.23,.27,steel);
    rounded(p,0,0,-.03,w+.18,h+.2,.21,.09,black);
    box(p,0,-h/2-.05,.105,w*.3,.015,.02,ice);
    return p;
  }
  const main=monitor('projects',0,1.68,-.25,4.14,2.26,0);
  display(main,4.14,2.26,'Portfolio archive','#77e7ff',(g,text,map)=>{
    text('Projects',45,197,90);text(projects.length+'  /  BUILDS',780,189,29,'#ffbf79');
    projects.filter(p=>p.featured).slice(0,3).forEach((project,i)=>{
      const img=new Image(),x=44+i*318;
      img.onload=()=>{g.drawImage(img,x,238,300,174);map.needsUpdate=true;};
      img.src=project.previewImg;
      text(['FSLAMES','Jonathan Studio','Food AI'][i],x,455,29);
    });
    text('EXPLORE ARCHIVE    →',45,526,26,'#91edff');
  });
  const skills=monitor('tech-stack',-3.65,1.48,.27,2.74,1.93,.43);
  display(skills,2.74,1.93,'Systems','#7afaff',(g,text)=>{
    text('Tech stack',50,235,107);
    ['Python   /   ML','React   /   Web','SQL   /   Data','Kotlin   /   Mobile'].forEach((line,i)=>{
      text('0'+(i+1),53,340+i*90,36,'#6adced');text(line,153,340+i*90,49);
      for(let j=0;j<8;j++){g.fillStyle=j===i?'#ffb55d':'#48ccef';g.fillRect(706+j*33,310+i*90,24,30);}
    });
  });
  const deck=device('settings',0,.14,2.26);
  shadow(0,2.26,4.4,2.2);
  box(deck,0,0,0,3.25,.16,1.25,black);
  box(deck,0,.023,.629,3.19,.02,.01,ice);
  const keys=[];
  for(let row=0;row<5;row++)for(let col=0;col<15;col++){
    if(row===4&&col>=4&&col<=10)continue;
    keys.push([(col-7)*.21,.126,(row-2)*.239,.184,.112,.20]);
  }
  batch(deck,keys,0x455970);
  batch(deck,keys.map(([x,y,z],i)=>[x,y+.057,z,.042+i%3*.013,.002,.014]),ice);
  box(deck,0,.127,.478,1.433,.12,.20,steel);
  box(deck,1.47,.135,.478,.19,.13,.21,orange);
  const nav=device('navigation',0,.42,.95);
  rounded(nav,0,0,-.055,2.64,.62,.26,.055,black);
  nav.rotation.x=-.69;
  display(nav,2.45,.53,'Course','#7ffaff',(g,text)=>text('NAVIGATION     /     SELECT ORBIT   →',46,182,43));
  function tablet(id,x,z,w,h,angle,title,color){
    const p=device(id,x,.24,z,angle);
    shadow(x,z,w*1.6,h*1.75);
    const face=put(p,new T.Group(),0,.12,0);face.rotation.x=-1.12;
    rounded(face,0,0,-.04,w+.16,h+.16,.23,.09,black);
    display(face,w,h,'Interface',color,(g,text,map,H)=>{
      text(title,52,H*.59,113,color);
      for(let i=0;i<25;i++){
        g.fillStyle=i%4?color:'#426074';
        g.fillRect(56+i*36,H*.85,22,-15-Math.sin(i*45)*13);
      }
    });
    return p;
  }
  tablet('experience',-3.42,2.43,1.94,1.08,.22,'TenthTide ▶','#ffbd76');
  tablet('contact',2.22,2.25,.87,1.44,-.12,'COMMS','#80f5ff');
  const game=tablet('games',3.94,2.32,1.23,.84,-.22,'Arcade','#ffd889');
  for(const s of [-1,1]){
    const pad=rounded(game,s*.81,.12,0,.36,.97,.22,.12,orange);pad.rotation.x=-1.12;
    cylinder(game,s*.83,.31,0,.138,.115,black);
    cylinder(game,s*.83,.38,0,.077,.03,steel);
  }
  const vault=device('education',-2.08,.23,1.13,.19);
  for(let i=0;i<3;i++){
    box(vault,0,i*.122,0,1.13,.112,.68,i===2?steel:black);
    box(vault,0,i*.122,.35,.93,.021,.03,i===2?gold:ice);
  }
  shadow(-2.08,1.13,1.7,1.2);
  const hologram=device('profile',3.46,.18,.04);
  shadow(3.46,.04,3.4,2.7);
  for(let i=0;i<4;i++)cylinder(hologram,0,i*.085,0,1.14-i*.078,.09,[black,ice,steel,ice][i]);
  const holo=new T.Group();put(hologram,holo,0,1.47,0);
  mesh(hologram,new T.CylinderGeometry(1.28,.8,2.22,48,1,true),new T.MeshBasicMaterial({color:0x66eaff,transparent:true,opacity:.055,depthWrite:false}),0,1.41,0);
  cylinder(hologram,0,.32,0,.83,.04,black);
  cylinder(hologram,0,.35,0,.6,.04,ice);
  const scan=cylinder(hologram,0,.55,0,1.05,.013,new T.MeshBasicMaterial({color:0x85ffff,transparent:true,opacity:.27}));
  const photo=new T.TextureLoader().load('./profile.jpg');
  const badge=surface(holo,0,0,0,1.8,1.8,photo);
  badge.material.color.set(0x73dafa);
  import('./vendor/three/PLYLoader.js').then(({PLYLoader})=>{
    new PLYLoader().load('./assets/vlad_point_cloud.ply',geometry=>{
      geometry.center();geometry.setIndex(null);
      const color=geometry.getAttribute('color');
      if(color)for(let i=0;i<color.count;i++){
        const a=Math.min(1,.024+color.getX(i)*1.15);
        color.setXYZ(i,a*.53,a*.92,a);
      }
      const cloud=new T.Points(geometry,new T.PointsMaterial({size:.009,vertexColors:!!color,color:0xc4faff}));
      cloud.raycast=()=>{}; // The surrounding projection volume is already pickable.
      cloud.scale.setScalar(1.23);holo.add(cloud);badge.visible=false;
    });
  });
  // MANGO's enamel shell, articulated arms, leaf and visor
  const mango=device('mango',-2.06,.61,1.23,.22);
  const head=put(mango,new T.Group(),0,.62,0);
  rounded(head,0,0,0,.75,.58,.48,.19,orange);
  rounded(head,0,0,.25,.61,.38,.086,.14,black);
  const eyes=[-.137,.137].map(x=>ball(head,x,.02,.31,.056,ice));
  eyes.forEach(e=>e.scale.y=1.7);
  const leaf=ball(head,.058,.36,0,.102,0x60ce49);leaf.scale.set(1.7,.55,.72);leaf.rotation.z=.48;
  ball(mango,0,.24,0,.30,orange);
  for(const s of [-1,1])ball(mango,s*.17,.012,.07,.127,black).scale.z=1.5;
  const arm=put(mango,new T.Group(),-.26,.32,0);
  ball(arm,-.1,-.09,0,.112,steel).scale.y=1.55;
  ball(mango,.34,.23,0,.115,steel).scale.y=1.58;
  const drone=device('pixel',5,2.75,.26);
  ball(drone,0,0,0,.245,steel);
  ball(drone,0,0,.15,.169,black);ball(drone,0,0,.275,.081,gold);
  for(const s of [-1,1]){
    box(drone,s*.32,0,0,.26,.087,.23,steel);
    cylinder(drone,s*.43,0,0,.15,.076,black);cylinder(drone,s*.43,-.044,0,.124,.016,ice);
  }
  const beam=mesh(drone,new T.CylinderGeometry(.024,.34,1.95,16,1,true),new T.MeshBasicMaterial({transparent:true,opacity:.087,color:0x77eeff,depthWrite:false}),0,-1.1,0);
  const pointer=new T.Vector2(),ray=new T.Raycaster(),look=new V(0,1.55,0),goal=new V();
  const start=new V(0,4,10),aim=new V(),pan=new T.Vector2();
  camera.position.copy(start);
  let focus=null,drag=null,frame,previous=0,time=0,wave=3,jump=0,hovered='',pending=false,focusTime=0;
  function resize(){
    camera.aspect=canvas.clientWidth/canvas.clientHeight;
    const ratio=prefs.graphics==='High'?Math.max(1.35,devicePixelRatio):devicePixelRatio;
    renderer.setPixelRatio(Math.min(ratio,{High:2,Balanced:1.35,Lite:1}[prefs.graphics]));
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
    camera.updateProjectionMatrix();
  }
  function configure(){
    resize();
    const mode=prefs.lighting;
    ambient.intensity=mode==='Night'?.46:1.75;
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
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,pan:pan.clone(),moved:false};
  };
  canvas.onpointermove=e=>{
    if(drag){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.hypot(dx,dy)>5)drag.moved=true;
      pan.set(T.MathUtils.clamp(drag.pan.x-dx*10/innerWidth,-4.75,4.75),T.MathUtils.clamp(drag.pan.y+dy*7/innerHeight,-1.7,2.7));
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
  canvas.onpointercancel=()=>drag=null;
  canvas.onpointerup=e=>{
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
    const behindPanel=focus&&now-focusTime>800;
    if(document.hidden||elapsed<(behindPanel?80:!prefs.motion?65:prefs.graphics==='Lite'?32:15))return;
    previous=now;
    const dt=Math.min(.08,elapsed/1000),motion=prefs.motion;
    if(motion)time+=dt;
    const t=time;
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
    dust.material.size=.026+warp*.08;
    dust.scale.set(1+warp*2,1+warp*2,1);
    for(const [i,r] of rocks.entries()){
      r.position.x=-13+i*1.6+Math.sin(t*.11+i)*.82;r.rotation.x=t*.1+i;
    }
    holo.rotation.y=Math.sin(t*.65)*.24-.16;
    holo.position.y=1.47+Math.sin(t*1.7)*.036;
    scan.position.y=1.48+Math.sin(t*1.75)*1.06;
    head.rotation.y=motion?pointer.x*.5-.14:0;
    head.rotation.x=motion?-pointer.y*.24-.18:0;
    head.position.y=.62+Math.sin(t*2.5)*.023;
    eyes.forEach(eye=>eye.scale.y=motion&&t%4.5<.14?.14:1.7);
    arm.rotation.z=motion&&(t<wave||hovered==='mango')?-1.9+Math.sin(t*11)*.46:0;
    drone.position.set(4.75*Math.cos(t*.29),3.25+Math.sin(t*1.95)*.165,.2+Math.sin(t*.29)*.42);
    drone.rotation.z=Math.sin(t*2)*.14;
    beam.visible=motion&&Math.sin(t*1.22)>.4;
    const mobile=camera.aspect<.9;
    const damp=motion?1-Math.exp(-dt*6):1;
    if(focus){
      aim.copy(focus.position);
      if(focus===hologram)aim.y+=1.35;
      if(focus===mango)aim.y+=.45;
      goal.set(aim.x*.85,aim.y+(aim.y<.65?3:1),aim.z+(mobile?6:4.6));
    }else{
      aim.set(pan.x,1.55+pan.y,0);
      goal.copy(start);
      goal.x=pan.x*.72+(motion?pointer.x*.24:0);
      goal.y+=motion?pointer.y*.12:0;
    }
    camera.position.lerp(goal,damp);look.lerp(aim,damp);camera.lookAt(look);
    const fov=mobile?Math.min(69,51/camera.aspect):Math.max(41,Math.min(54,66/camera.aspect));
    camera.fov+=((fov+warp*22)/(focus?1:prefs.zoom)-camera.fov)*damp;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  animate(performance.now());
  return {
    configure,
    focus(id){focus=devices[id];focusTime=performance.now();if(id==='mango')wave=time+3;},
    reset(){pan.set(0,0);pointer.set(0,0);},
    travel(){if(prefs.motion)jump=1.2;else swapSky();},
    react(){wave=time+3;},
    stop(){cancelAnimationFrame(frame);window.removeEventListener('resize',resize);renderer.dispose();}
  };
}
