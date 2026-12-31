import * as T from './vendor/three/three.module.js';

// Positions are relative to the bridge. Keep the original six route indices stable.
export const courses=[
  ['Earth orbit',0x96cdff,'earth_daymap',14.6,3,-9.65],
  ['Moon',0xb7cef6,'moon',5.1,-6.4,1.9],
  ['Saturn',0xffc181,'saturn',4.5,3.8,1.65],
  ['Deep space',0x748bff],
  ['Veil nebula',0x69dbed],
  ['Hyperspace',0x6eaaff],
  ['Mars',0xff8460,'mars',7.8,5.6,-1.4],
  ['Jupiter',0xf6bd98,'jupiter',10,-4.4,-3.65],
  ['Asteroid belt',0xffac77],
  ['Black hole',0xff8642],
  ['Spiral galaxy',0xc6a0ff]
];
const loader=new T.TextureLoader();
const cache=new Map();
function load(file){
  if(!cache.has(file)){
    const map=loader.load(new URL('./flight/'+file,import.meta.url).href);
    map.colorSpace=T.SRGBColorSpace;
    map.wrapS=T.RepeatWrapping;
    map.anisotropy=4;
    cache.set(file,map);
  }
  return cache.get(file);
}
const vertexShader=`
  varying vec2 vUv;
  varying vec3 vWorld,vNormal;
  void main(){
    vWorld=(modelMatrix*vec4(position,1.)).xyz;
    vNormal=normalize(mat3(modelMatrix)*normal);
    vUv=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  }`;
const terrain=`
  varying vec2 vUv;
  varying vec3 vWorld,vNormal;
  uniform sampler2D albedo,clouds,cities;
  uniform float time;
  uniform vec3 tint;
  uniform bool earth;
  void main(){
    vec3 n=normalize(vNormal),eye=normalize(cameraPosition-vWorld);
    vec3 sun=normalize(vec3(-.89,.42,-.36));
    float mu=max(0.,dot(n,eye)),light=dot(n,sun);
    float day=smoothstep(-.12,.22,light);
    float rim=pow(1.-mu,4.);
    vec3 ground=texture2D(albedo,vUv).rgb;
    vec3 night=vec3(.003,.006,.016)+ground*.032;
    if(earth){
      vec2 p=vUv+vec2(time*.0006,0.);
      float cover=texture2D(clouds,p).r;
      float shade=texture2D(clouds,p+vec2(.0018,.0007)).r;
      float ocean=smoothstep(.016,.1,ground.b-ground.r);
      ground=mix(ground*1.3,vec3(.007,.088,.245),ocean);
      ground+=ocean*pow(max(dot(n,normalize(eye+sun)),0.),92.)*vec3(1.,.75,.54);
      ground=mix(ground*(1.-.68*shade),vec3(1.28,1.39,1.54),sqrt(cover));
      night+=texture2D(cities,vUv).rgb*vec3(3.2,1.75,.68)*(1.-cover);
      night+=vec3(.002,.013,.043)*cover;
      ground+=vec3(.02,.15,.41)*pow(1.-mu,1.8);
    }
    vec3 color=mix(night,ground*(.22+1.38*max(0.,light)),day);
    color+=tint*(.13+day*1.1)*rim+vec3(.64,.91,1.)*pow(1.-mu,16.)*(earth?1.:.06);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }`;

// Bend the distant field around a dark core. The two apparent arcs sample
// the same orbiting disc at different radii and speeds.
const cosmos=`
  varying vec3 vWorld;
  uniform sampler2D sky;
  uniform float time;
  uniform int route;
  void main(){
    vec3 dir=normalize(vWorld-cameraPosition);
    vec2 p=vec2(atan(dir.x,-dir.z),asin(dir.y));
    vec2 q=p-vec2(.039,-.033);
    float r=length(q);
    if(route==9)p-=q*.006/max(.001,r*r);
    vec2 uv=p*vec2(.54,1.35)+vec2(.56,.69);
    vec3 col=texture2D(sky,uv).rgb;
    col*=route==4?1.35:route==3?.012:route==10?.068:route==9?.19:.25;
    if(route==9){
      q=mat2(.986,.167,-.167,.986)*q;
      float lens=sqrt(max(0.,.0073-q.x*q.x));
      float d=abs(q.y)-lens;
      float a=atan(q.y,q.x)+time*.06;
      float streak=.6+.4*sin(r*1910.+5.*sin(a*7.-time)+sin(r*970.));
      float disc=exp(-abs(d)*155.)*exp(-abs(q.x)*6.)*(.5+streak);
      col*=smoothstep(.081,.084,r);
      col+=vec3(1.,.35,.07)*(disc*2.2+.18*exp(-abs(d)*28.));
      col+=vec3(1.,.78,.53)*(exp(-abs(r-.085)*840.)+exp(-abs(d)*1000.))*2.;
    }
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`;

export function universe(){
  const root=new T.Group(),world=new T.Group(),time={value:0},route={value:0};
  const sky=load('veil.webp');
  sky.wrapT=T.MirroredRepeatWrapping;
  const backdrop=new T.Mesh(new T.SphereGeometry(65,64,36),new T.ShaderMaterial({
    uniforms:{sky:{value:sky},time,route},vertexShader,fragmentShader:cosmos,side:T.BackSide,depthWrite:false
  }));
  backdrop.renderOrder=-10;
  root.add(backdrop,world);
  const uniforms={time,earth:{value:true},tint:{value:new T.Color()},
    albedo:{value:null},cities:{value:null},clouds:{value:null}};
  const globe=new T.Mesh(new T.SphereGeometry(1,128,80),new T.ShaderMaterial({vertexShader,fragmentShader:terrain,uniforms}));
  const air=new T.Mesh(globe.geometry,new T.ShaderMaterial({
    uniforms,vertexShader,transparent:true,blending:T.AdditiveBlending,side:T.BackSide,depthWrite:false,
    fragmentShader:`
      varying vec3 vNormal,vWorld;
      uniform vec3 tint;
      void main(){
        vec3 n=normalize(vNormal);
        float edge=abs(dot(n,normalize(cameraPosition-vWorld)));
        float power=exp(-max(0.,.262-edge)*21.)*clamp(.54-n.x*.6,.1,1.);
        gl_FragColor=vec4(tint,power);
        #include <colorspace_fragment>
      }`
  }));
  air.scale.setScalar(1.036);
  const band=new T.RingGeometry(1.21,2.33,192);
  const pos=band.attributes.position;
  for(let i=0;i<pos.count;i++)band.attributes.uv.setXY(i,i<=192?0:1,.5);
  const rings=new T.Mesh(band,new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,color:0xffddb4}));
  rings.rotation.x=-1.31;
  world.add(globe,air,rings);
  const flare=new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  const c=document.createElement('canvas');c.width=c.height=512;
  const g=c.getContext('2d');
  function bloom(scale,colors){
    g.save();g.translate(256,256);g.scale(1,scale);
    const grad=g.createRadialGradient(0,0,0,0,0,256);
    for(const [stop,color] of colors)grad.addColorStop(stop,color);
    g.fillStyle=grad;g.fillRect(-256,-256,512,512);g.restore();
  }
  bloom(1,[[0,'white'],[.047,'white'],[.09,'#ffdb96f0'],[.22,'#ff9f5a75'],[.6,'#e6723522'],[1,'#ff663300']]);
  bloom(.012,[[0,'white'],[1,'#ffac6e00']]);
  flare.material.map=new T.CanvasTexture(c);
  flare.material.map.colorSpace=T.SRGBColorSpace;
  flare.scale.setScalar(.77);
  flare.position.set(-.54,.862,.12);world.add(flare);
  let galaxy;
  function spiral(){
    const geom=new T.BufferGeometry(),xyz=[],rgb=[];
    let seed=13;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<32000;i++){
      const r=rand()**1.45,a=(i%4)*1.571+r*5.3+(rand()+rand()-1)*1.05;
      xyz.push(Math.sin(a)*r*12,(rand()+rand()-1)*(.45+1.2*(1-r)**6),Math.cos(a)*r*12);
      const lum=(1.2-r)*rand();
      rgb.push(lum*(1.4-r),lum*.82,lum*(.4+2*r));
    }
    geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    const disc=new T.Points(geom,new T.PointsMaterial({vertexColors:true,size:.39,map:flare.material.map,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    galaxy=new T.Group();galaxy.add(disc);
    galaxy.rotation.order='ZXY';galaxy.rotation.x=.295;galaxy.rotation.z=.24;
    galaxy.position.set(0,3.03,-28);
    const core=flare.clone();core.scale.setScalar(9);galaxy.add(core);
    root.add(galaxy);
  }
  function set(index){
    route.value=index;
    const [,tint,file,r,x,y]=courses[index];
    world.visible=!!file;
    if(index===10&&!galaxy)spiral();
    if(galaxy)galaxy.visible=index===10;
    if(!file)return;
    world.scale.setScalar(r);world.position.set(x,y,-32);
    world.rotation.z=index===2?.235:0;
    uniforms.albedo.value=load(file+'.jpg');
    uniforms.earth.value=flare.visible=index===0;
    uniforms.tint.value.set(tint);
    if(index===0){
      uniforms.cities.value=load('earth_nightmap.jpg');
      uniforms.clouds.value=load('earth_clouds.jpg');
    }
    air.visible=index===0||index===6;
    rings.visible=index===2;
    if(rings.visible)rings.material.map=load('saturn_ring_alpha.png');
  }
  function tick(t,approach){
    time.value=t;
    const index=route.value;
    globe.rotation.y=(index===0?3.95:.73)+t*.008;
    if(world.visible){
      world.position.x=courses[index][4]+Math.sin(t*.045)*.85;
      world.position.z=-32-approach*32;
      world.position.y=courses[index][5]+Math.sin(t*.071)*.19;
    }
    if(galaxy)galaxy.rotation.y=t*.036;
  }
  set(0);
  return {root,set,tick};
}
