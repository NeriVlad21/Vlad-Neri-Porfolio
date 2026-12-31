// Rebuild the original Space Desk hardware with node scripts/build-hardware.mjs.
// Model in the bridge's local units. +Z faces the viewer, +Y is up.
import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {writeFile} from 'node:fs/promises';

// Exporter only needs the binary Blob API. No browser or canvas required.
globalThis.FileReader=class{
  async readAsArrayBuffer(b){this.result=await b.arrayBuffer();this.onloadend();}
};

const scene=new T.Scene(),pi=Math.PI;
const palette=new Map();
function paint(name,color,metalness,roughness,emissive=0){
  const mat=new T.MeshStandardMaterial({name,color,metalness,roughness,emissive,vertexColors:true});
  palette.set(name,mat);
  return mat;
}
const ivory=paint('porcelain',0xf6f3e8,.22,.26),brass=paint('champagne',0xffb156,.81,.26),
  orange=paint('saffron',0xeb811a,.52,.28),alloy=paint('titanium',0x94a0ad,.87,.29),
  graphite=paint('ceramic',0x202936,.59,.29),rubber=paint('tpu',0x0c1016,.09,.61),
  lens=paint('sapphire',0x042132,.4,.12),ice=paint('polar',0x39737f,.25,.25,0x65e7ff);

let bins;
function assembly(name,model){
  bins=new Map();
  model();
  const part=new T.Group();part.name=name;scene.add(part);
  for(const [material,geos] of bins){
    const geo=mergeVertices(mergeGeometries(geos),.00001);
    part.add(new T.Mesh(geo,material));
  }
  bake(part);
}
function add(geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0){
  geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z);
  if(!bins.has(mat))bins.set(mat,[]);
  bins.get(mat).push(geo.index?geo.toNonIndexed():geo);
}
// Cross-sections are specified back to front. Rounded-rectangle loops
// can narrow, offset, or flare independently at any station along Z.
function shell(mat,x,y,z,sections,rz=0,steps=5){
  const points=[],indices=[],uv=[],count=(steps+1)*4;
  sections.forEach(([depth,w,h,r,offset=0],i)=>{
    for(let corner=0;corner<4;corner++){
      const sx=corner===0||corner===3?1:-1,sy=corner<2?1:-1;
      for(let j=0;j<=steps;j++){
        const a=(corner+j/steps)*pi/2;
        const X=sx*(w*.5-r)+r*Math.cos(a),Y=sy*(h*.5-r)+r*Math.sin(a)+offset;
        points.push(X,Y,depth);uv.push(X,Y);
      }
    }
    if(i)for(let k=0;k<count;k++){
      const a=(i-1)*count+k,b=(i-1)*count+(k+1)%count;
      indices.push(a,b,b+count,a,b+count,a+count);
    }
  });
  // Separate planar end faces keep polished lips crisp.
  for(const end of [0,sections.length-1]){
    const n=points.length/3;
    points.push(...points.slice(end*count*3,(end+1)*count*3));
    uv.push(...uv.slice(end*count*2,(end+1)*count*2));
    for(let j=1;j<count-1;j++)indices.push(...(end?[n,n+j,n+j+1]:[n,n+j+1,n+j]));
  }
  const g=new T.BufferGeometry();g.setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  add(g,mat,x,y,z,0,0,rz);
}
function cover(m,x,y,z,w,h,d,r,angle=0){
  const a=Math.min(d*.28,r*.5);
  shell(m,x,y,z,[[-d/2,w-a,h-a,r-a],[-d/2+a,w,h,r],[d/2-a,w,h,r],[d/2,w-a,h-a,r-a]],angle,3);
}
function turn(m,x,y,z,profile,axis='z',steps=32,start=0,length=pi*2){
  const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),steps,start,length);
  add(g,m,x,y,z,axis==='z'?pi/2:0,0,axis==='x'?-pi/2:0);
}
function bezel(m,x,y,z,r,b,d,axis='z',steps=32){
  turn(m,x,y,z,[[r-b,-d],[r,-d],[r,d*.5],[r-b*.35,d],[r-b,d],[r-b,-d]],axis,steps);
}
function pin(m,x,y,z,r,h,axis='z',sides=12){
  add(new T.CylinderGeometry(r,r,h,sides),m,x,y,z,axis==='z'?pi/2:0,0,axis==='x'?-pi/2:0);
}
function studs(m,x,y,z,r,n,size){
  for(let i=0;i<n;i++){
    const a=i*2*pi/n;
    pin(m,x+Math.cos(a)*r,y+Math.sin(a)*r,z,size,size*.76,'z',6);
  }
}

// Bake diffuse sky visibility by rasterizing this assembly from 24 directions.
// Only the occlusion is stored so the current destination still lights the metal.
function bake(part){
  const size=256,depth=new Float32Array(size*size);
  const bounds=new T.Box3().setFromObject(part).getBoundingSphere(new T.Sphere());
  const scale=120/bounds.radius,a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  const p=new T.Vector3(),norm=new T.Vector3();
  const buffers=part.children.map(({geometry:g})=>{
    const n=g.attributes.position.count;
    return {g,xy:new Float32Array(3*n),sum:new Float32Array(n),lit:new Float32Array(n)};
  });
  for(let k=0;k<24;k++){
    const h=(k+.5)/12-1,s=Math.sqrt(1-h*h);
    c.set(s*Math.cos(k*2.4),h,s*Math.sin(k*2.4));
    a.crossVectors(c,T.Object3D.DEFAULT_UP).normalize();b.crossVectors(c,a);
    depth.fill(-Infinity);
    for(const {g,xy} of buffers){
      const idx=g.index.array;
      for(let j=0;j<xy.length;j+=3){
        p.fromBufferAttribute(g.attributes.position,j/3).sub(bounds.center).multiplyScalar(scale);
        xy[j]=128+p.dot(a);xy[j+1]=128+p.dot(b);xy[j+2]=p.dot(c);
      }
      for(let j=0;j<idx.length;j+=3){
        const A=idx[j]*3,B=idx[j+1]*3,C=idx[j+2]*3;
        const x=xy[A],y=xy[A+1],u=xy[B]-x,v=xy[B+1]-y,w=xy[C]-x,t=xy[C+1]-y;
        const det=u*t-w*v;
        if(Math.abs(det)<.001)continue;
        const minX=Math.ceil(Math.min(x,x+u,x+w)),maxX=Math.max(x,x+u,x+w);
        const minY=Math.ceil(Math.min(y,y+v,y+t)),maxY=Math.max(y,y+v,y+t);
        for(let py=minY;py<=maxY;py++)for(let px=minX;px<=maxX;px++){
          const f=((px-x)*t-(py-y)*w)/det,l=(u*(py-y)-v*(px-x))/det;
          if(f<0||l<0||f+l>1)continue;
          const z=(1-f-l)*xy[A+2]+f*xy[B+2]+l*xy[C+2];
          depth[py*size+px]=Math.max(depth[py*size+px],z);
        }
      }
    }
    for(const {g,xy,sum,lit} of buffers)for(let i=0;i<sum.length;i++){
      const f=Math.max(0,norm.fromBufferAttribute(g.attributes.normal,i).dot(c));
      sum[i]+=f;
      if(depth[Math.round(xy[i*3+1])*size+Math.round(xy[i*3])]<xy[3*i+2]+1.35)lit[i]+=f;
    }
  }
  for(const {g,sum,lit} of buffers){
    const colors=new Uint8Array(sum.length*3);
    for(let j=0;j<sum.length;j++){
      const level=.38+.62*(lit[j]/sum[j]||0);
      colors.fill(Math.round(255*level),j*3,j*3+3);
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3,true));
    // Pack the neutral UVs into the metal's repeating surface atlas.
    const uvs=g.attributes.uv;
    for(let i=0;i<uvs.count;i++)uvs.setXY(i,.5+uvs.getX(i)*.44,.5+uvs.getY(i)*.44);
  }
}

assembly('Helmet',()=>{
  shell(ivory,0,0,0,[[-.358,.48,.36,.17],[-.326,.68,.49,.232],[-.237,.829,.596,.268],
    [-.085,.926,.652,.288],[.068,.94,.653,.285],[.206,.903,.595,.25],
    [.273,.842,.532,.218],[.294,.785,.501,.21]]);
  shell(graphite,0,.012,0,[[.212,.923,.508,.24],[.259,.925,.5,.221],
    [.318,.882,.47,.201],[.356,.828,.44,.187],[.363,.814,.418,.178]]);
  shell(lens,0,.009,0,[[.35,.818,.407,.185],[.37,.805,.391,.182],
    [.387,.77,.364,.161],[.397,.68,.318,.15]]);
  // Crown and light guide taper into the side hinges.
  shell(orange,0,.23,0,[[-.25,.586,.112,.055,-.025],[-.17,.765,.184,.091],
    [-.06,.825,.209,.099],[.123,.809,.185,.09],[.229,.714,.119,.055],[.291,.61,.056,.025]]);
  cover(ice,0,.213,.328,.513,.025,.021,.011);
  cover(graphite,0,-.243,.279,.383,.072,.044,.026);
  cover(ice,0,-.244,.303,.227,.012,.008,.005);
  for(const side of [-1,1]){
    const x=side*.157;
    bezel(alloy,x,.006,.402,.108,.021,.018);
    bezel(graphite,x,.006,.419,.092,.02,.016);
    bezel(brass,x,.006,.437,.078,.009,.005);
    pin(lens,x,.006,.433,.07,.018,'z',32);
    studs(rubber,x,.006,.423,.097,8,.006);
    for(const [d,r,m] of [[.442,.191,graphite],[.471,.18,brass],[.497,.149,orange],[.517,.128,rubber],[.532,.099,alloy],[.542,.065,graphite]]){
      pin(m,side*d,0,.006,r,.035,'x',32);
    }
    bezel(ice,side*.555,0,.006,.048,.011,.009,'x');
    const a=side*.295;
    pin(graphite,a,.3,-.054,.046,.081,'y');
    pin(brass,a,.34,-.054,.033,.039,'y');
    add(new T.CylinderGeometry(.011,.016,.167,12),alloy,a+side*.025,.426,-.054,0,0,-side*.31);
    add(new T.SphereGeometry(.036,16,10),orange,a+side*.051,.509,-.054);
    pin(ice,a+side*.051,.509,-.021,.013,.01);
    for(let i=0;i<3;i++)cover(graphite,side*(.227+i*.036),-.228+i*.009,.285,.016,.052,.024,.007,-side*.26);
  }
});
assembly('Core',()=>{
  turn(graphite,0,0,0,[[.01,.114],[.144,.114],[.21,.148],[.23,.204],
    [.243,.357],[.214,.492],[.16,.519],[.137,.58],[.129,.697]],'y');
  for(const y of [.535,.563,.591])bezel(alloy,0,y,0,.148,.021,.009,'y');
  shell(ivory,0,.353,0,[[-.225,.245,.17,.08],[-.186,.403,.292,.121],
    [-.084,.507,.341,.146],[.086,.53,.357,.127],[.182,.469,.321,.118],[.217,.372,.282,.109]]);
  for(const s of [-1,1]){
    cover(orange,s*.192,.357,.19,.083,.236,.084,.04,-s*.18);
    pin(alloy,s*.152,.452,.221,.014,.023,'z',6);
  }
  bezel(brass,0,.359,.217,.129,.026,.027);
  bezel(graphite,0,.359,.246,.108,.032,.023);
  pin(lens,0,.359,.26,.078,.02,'z',24);
  bezel(ice,0,.359,.274,.067,.009,.006);
  studs(alloy,0,.359,.272,.095,8,.009);
  bezel(brass,0,.176,0,.233,.032,.024,'y');
  bezel(ice,0,.135,0,.194,.025,.007,'y');
});
assembly('UpperArm',()=>{
  pin(graphite,.04,-.01,0,.096,.124,'x',24);
  shell(orange,.064,-.055,0,[[-.1,.102,.1,.047],[-.066,.184,.158,.066],
    [.014,.199,.172,.071],[.069,.174,.157,.062],[.092,.11,.117,.05]],.35);
  pin(alloy,.072,-.058,.091,.033,.02);
  pin(rubber,.072,-.058,.105,.017,.011,'z',6);
  add(new T.CylinderGeometry(.04,.05,.12,16),alloy,.098,-.124,0,0,0,.45);
  pin(graphite,.119,-.17,.006,.07,.125,'x',20);
});
assembly('Gauntlet',()=>{
  pin(brass,.064,0,0,.053,.019,'x',20);
  pin(rubber,.077,0,0,.029,.014,'x',6);
  cover(ivory,.012,-.097,.014,.14,.141,.132,.055,.12);
  cover(graphite,.013,-.094,.085,.084,.083,.021,.025);
  cover(ice,.013,-.091,.099,.046,.013,.008,.005);
  for(let i=-1;i<=1;i++){
    cover(graphite,.018+i*.042,-.189,.039,.036,.093,.05,.017,i*.106);
    pin(alloy,.018+i*.042,-.171,.067,.011,.008);
    cover(rubber,.018+i*.046,-.219,.059,.033,.047,.042,.013);
  }
});
assembly('Scout',()=>{
  shell(ivory,0,0,0,[[-.246,.209,.16,.078],[-.201,.392,.24,.109],[-.112,.532,.372,.17],
    [.036,.574,.431,.19],[.109,.54,.39,.173],[.156,.45,.34,.161]]);
  shell(graphite,0,0,0,[[.106,.548,.324,.152],[.161,.531,.314,.147],[.208,.377,.299,.146]]);
  for(const s of [-1,1]){
    cover(orange,s*.185,.129,.118,.135,.086,.079,.04,-s*.47);
    cover(ice,s*.195,.008,.202,.069,.015,.013,.006);
    pin(graphite,s*.126,-.185,-.042,.028,.122,'y');
    cover(rubber,s*.126,-.237,-.034,.061,.037,.18,.017);
  }
  turn(alloy,0,0,0,[[.14,.137],[.186,.175],[.19,.211],[.177,.223],[.169,.238],
    [.157,.25],[.155,.263],[.14,.272],[.14,.29],[.132,.3],[.118,.302]],'z',48);
  bezel(brass,0,0,.25,.169,.021,.011);
  bezel(graphite,0,0,.304,.139,.032,.016);
  studs(alloy,0,0,.32,.125,12,.008);
  pin(lens,0,0,.301,.119,.029,'z',40);
  bezel(ice,0,0,.317,.111,.005,.004);
});
assembly('Impeller',()=>{
  turn(graphite,0,0,0,[[.119,-.047],[.159,-.047],[.178,-.027],[.18,.021],
    [.173,.039],[.155,.05],[.128,.05],[.12,.042],[.119,-.047]],'y');
  for(let i=0;i<6;i++){
    const a=i*pi/3;
    turn(i%2?orange:alloy,0,0,0,[[.179,-.021],[.184,-.017],[.185,.021],[.174,.039],[.133,.052]],'y',8,a,.89);
  }
  bezel(ice,0,-.046,0,.164,.023,.004,'y');
  pin(alloy,0,0,0,.038,.106,'y');
  pin(orange,0,.053,0,.024,.016,'y');
});
assembly('Grip',()=>{
  shell(orange,0,0,0,[[-.17,.216,.812,.103],[-.129,.339,.932,.145],[-.058,.384,.983,.162],
    [.052,.385,.982,.158],[.105,.36,.963,.145],[.124,.321,.933,.127]]);
  shell(graphite,0,0,0,[[.117,.328,.939,.13],[.136,.319,.927,.128],[.146,.295,.898,.122]]);
  bezel(alloy,0,.18,.15,.133,.017,.012);
  bezel(ice,0,.18,.162,.113,.007,.006);
  bezel(rubber,0,-.17,.149,.144,.041,.008);
  for(let j=-2;j<=2;j++)cover(alloy,j*.03,-.388,.149,.011,.059,.009,.005);
  cover(rubber,0,.475,-.019,.232,.073,.141,.031);
});
assembly('Phone',()=>{
  shell(alloy,0,0,0,[[-.088,.845,1.433,.119],[-.072,.882,1.47,.137],[.04,.882,1.47,.137],[.069,.874,1.462,.133],[.081,.86,1.448,.133]]);
  cover(graphite,0,0,.084,.855,1.445,.045,.112);
  cover(rubber,0,.701,.108,.167,.026,.013,.012);
  pin(lens,.111,.699,.109,.017,.017);
  for(const y of [.13,.329])cover(brass,-.443,y,.001,.018,.149,.061,.009);
  cover(graphite,.443,.171,.001,.018,.201,.071,.009);
  cover(rubber,0,-.734,-.012,.127,.009,.044,.004);
  for(let j=0;j<6;j++)for(const s of [-1,1])pin(rubber,s*(.104+j*.038),-.734,-.008,.011,.009,'y');
});
assembly('Emitter',()=>{
  for(let j=0;j<12;j++){
    const a=j*pi/6;
    turn(j%3?graphite:alloy,0,0,0,[[.64,.349],[.843,.349],[.856,.362],[.851,.392],[.828,.403],[.665,.403],[.65,.389]],'y',8,a,.486);
    turn(j%3?ice:brass,0,0,0,[[.772,.402],[.798,.408],[.774,.41]],'y',8,a+.05,.358);
    pin(alloy,Math.sin(a+.24)*.709,.403,Math.cos(a+.24)*.709,.018,.017,'y',6);
  }
  bezel(graphite,0,.368,0,.635,.074,.04,'y',80);
  bezel(ice,0,.414,0,.601,.017,.006,'y',80);
  bezel(alloy,0,.405,0,.542,.014,.006,'y',80);
});
const result=await new GLTFExporter().parseAsync(scene,{binary:true});
await writeFile(new URL('../public/assets/flight/hardware.glb',import.meta.url),new Uint8Array(result));
console.log(scene.children.length+' assemblies, '+result.byteLength+' bytes');
