import * as T from './vendor/three/three.module.js';
import {GLTFLoader} from './vendor/three/GLTFLoader.js';

// Preserve interaction roots, poses, UV targets and independent animation tracks.
// All replacements are validated before any of the fallback shells are removed.
export async function installHardware({head,mango,drone,rotors,arms,phone,game,hologram,bezel,renderer,retire}){
  const {scene}=await new GLTFLoader().loadAsync(new URL('./flight/hardware.glb',import.meta.url).href);
  const parts=new Map(scene.children.map(part=>[part.name,part]));
  const mounts=[];
  function mount(name,parent,x=0,y=0,z=0,mirror=1){
    const part=parts.get(name)?.clone();
    if(!part)throw Error('Missing hardware assembly '+name);
    part.position.set(x,y,z);
    part.scale.x=mirror;
    part.traverse(node=>{
      if(!node.isMesh)return;
      const m=node.material;
      if(['champagne','titanium','saffron'].includes(m.name)){
        m.roughnessMap=bezel.roughnessMap;
        m.bumpMap=bezel.bumpMap;
        m.bumpScale=.0006;
        m.roughness=.52;
      }
      node.receiveShadow=true;
      node.castShadow=parent===phone||parent===game||parent===hologram;
    });
    mounts.push([parent,part]);
    return part;
  }
  mount('Helmet',head);
  mount('Core',mango);
  mount('Scout',drone);
  mount('Phone',phone);
  mount('Emitter',hologram);
  const elbows=[];
  for(const [i,side] of [-1,1].entries()){
    mount('UpperArm',arms[i],0,0,0,side);
    elbows.push(mount('Gauntlet',arms[i],side*.119,-.17,.006,side));
    mount('Impeller',rotors,side*.456,0,0);
    const grip=mount('Grip',game,side*.848,0,0);
    if(side<0)grip.rotation.z=Math.PI;
  }
  for(const old of retire)old.removeFromParent();
  retire.length=0;
  for(const [parent,part] of mounts)parent.add(part);
  renderer.shadowMap.needsUpdate=true;
  return elbows;
}

// One indexed keycap and one legend atlas for the entire keyboard.
// Legend transforms follow each moving key, including the wide spacebar.
export function keyboard(deck){
  const rows=['☀1234567890-+=⌫','@~QWERTYUIOP[]\\',"⇧$ASDFGHJKL;':↵",'⇧%ZXCVBNM,./_↑?','!&#        *←↓→'];
  const special={'☀':'lights','⇧':'Shift','⌫':'Backspace','↵':'Enter','←':'ArrowLeft','↓':'ArrowDown','↑':'ArrowUp','→':'ArrowRight'};
  const keyAt=(row,col)=>special[rows[row][col]]||rows[row][col].toLowerCase();
  const atlas=document.createElement('canvas');atlas.width=1536;atlas.height=512;
  const ink=atlas.getContext('2d');
  ink.textAlign='center';ink.textBaseline='middle';ink.fillStyle='#efffff';
  ink.font='bold 55px "Segoe UI Symbol", Arial';
  const keys=[],keyPatch=[];
  for(let row=0;row<5;row++)for(let col=0;col<15;col++){
    const space=row===4&&col===3;
    if(row===4&&col>3&&col<11)continue;
    const label=keyAt(row,col);
    const color=label==='lights'?0xf39036:label==='Enter'||label.startsWith('Arrow')?0x217488:
      label.length>1?0x566573:0x343d49;
    keys.push({label,x:space?-.105:(col-7)*.21,z:(row-2)*.239,w:space?1.647:.185,color:new T.Color(color)});
    if(space)ink.fillRect((col+.5)*100-17,row*100+49,34,5);
    else ink.fillText(rows[row][col],col*100+50,row*100+52);
    keyPatch.push(col*100/atlas.width,1-(row+1)*100/atlas.height);
  }
  // Stepped skirt, radiused upper edges and a concave finger well.
  const geo=new T.BoxGeometry(1,1,1,6,3,6),v=geo.attributes.position;
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i),rise=y+.5;
    const border=Math.max(Math.abs(x),Math.abs(z));
    const corner=Math.max(0,Math.abs(x)+Math.abs(z)-.88);
    const taper=1-.16*rise**2-corner*.73;
    const dish=(1-4*x*x)*(1-4*z*z);
    v.setXYZ(i,x*taper,y-rise**4*(.086*dish+.082*Math.max(0,(border-.4)*10)),z*taper);
  }
  geo.computeVertexNormals();
  const count=keys.length,capMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.41,metalness:.21});
  const caps=new T.InstancedMesh(geo,capMat,count);
  caps.receiveShadow=true;caps.castShadow=true;
  const map=new T.CanvasTexture(atlas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  plane.setAttribute('keyPatch',new T.InstancedBufferAttribute(new Float32Array(keyPatch),2));
  const legends=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
  legends.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 keyPatch;\n'+shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nvMapUv=keyPatch+uv*vec2(100./1536.,100./512.);');
  };
  const glyphs=new T.InstancedMesh(plane,legends,count);
  const base=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0x397c88}),count);
  const transform=new T.Matrix4(),tint=new T.Color(0x67edff),current=new T.Color(),pressed=new Map();
  function update(i,depth){
    const {x,z,w,color}=keys[i],y=.142-depth*.039;
    caps.setMatrixAt(i,transform.makeScale(w,.124,.207).setPosition(x,y,z));
    caps.setColorAt(i,current.copy(color).lerp(tint,depth*.85));
    glyphs.setMatrixAt(i,transform.makeScale(w*.84,1,.171).setPosition(x,y+.063,z));
  }
  keys.forEach(({x,z,w},i)=>{
    update(i,0);
    base.setMatrixAt(i,transform.makeScale(w+.009,.023,.216).setPosition(x,.088,z));
  });
  deck.add(caps,base,glyphs);
  // A transparent hit plane keeps the original UV layout between tapered keys.
  const hit=new T.Mesh(new T.PlaneGeometry(3.15,1.195),new T.MeshBasicMaterial({visible:false}));
  hit.rotation.x=-Math.PI/2;hit.position.y=.207;deck.add(hit);
  return {
    at(ray){
      const uv=ray.intersectObject(hit)[0]?.uv;
      return uv?keyAt(Math.min(4,Math.floor((1-uv.y)*5)),Math.min(14,Math.floor(uv.x*15))):null;
    },
    press(key,now){
      const label=key.length===1?key.toLowerCase():key;
      const i=label===' '?keys.findIndex(k=>k.w>1):keys.findIndex(k=>k.label===label);
      if(i>=0)pressed.set(i,now);
    },
    tick(now,motion){
      if(!pressed.size)return;
      for(const [i,start] of pressed){
        const age=now-start;
        const depth=motion?T.MathUtils.smoothstep(age,0,44)*(1-T.MathUtils.smoothstep(age,79,204)):Number(age<160);
        update(i,depth);
        if(age>=204)pressed.delete(i);
      }
      caps.instanceMatrix.needsUpdate=caps.instanceColor.needsUpdate=glyphs.instanceMatrix.needsUpdate=true;
    }
  };
}
