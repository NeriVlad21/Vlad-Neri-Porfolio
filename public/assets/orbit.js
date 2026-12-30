// Original procedural window art. Bake the atmosphere and cloud layers once per jump.
export function sky(route,scale=1) {
  const canvas=document.createElement('canvas');
  canvas.width=1920*scale; canvas.height=1080*scale;
  const c=canvas.getContext('2d');
  c.scale(scale,scale);
  let seed=1789;
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const field=Float32Array.from({length:65536},rand);
  const at=(x,y)=>field[(x&255)+((y&255)<<8)];
  const fade=t=>t*t*(3-2*t);
  function noise(x,y){
    const a=Math.floor(x),b=Math.floor(y),u=fade(x-a),v=fade(y-b);
    return (at(a,b)*(1-u)+at(a+1,b)*u)*(1-v)+(at(a,b+1)*(1-u)+at(a+1,b+1)*u)*v;
  }
  function fbm(x,y){
    let a=.5,n=0;
    for(let i=0;i<8;i++){
      n+=a*noise(x,y);
      [x,y]=[x*1.79+y*.98+21,y*1.79-x*.98]; a*=.52;
    }
    return n;
  }
  function glow(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'transparent');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  c.fillStyle='#020611';c.fillRect(0,0,1920,1080);
  c.globalCompositeOperation='lighter';
  for(let i=0;i<420*Math.sqrt(scale);i++){
    const x=rand()*1920,y=540-x*.21+Math.sin(x*.008)*70+(rand()-.5)*310;
    glow(x,y,rand()*180+12,route===4?(rand()>.52?'#53105228':'#10319227'):'#14427c0f');
  }
  for(let i=0;i<3500*Math.sqrt(scale);i++){
    const x=rand()*1920,y=rand()*1080,r=rand()**9*1.7+.45;
    if(r>1.8) glow(x,y,10,'#639bfa80');
    c.fillStyle='rgba(209,235,255,'+(.13+rand()*.85)+')';c.fillRect(x,y,r,r);
  }
  c.globalCompositeOperation='source-over';
  if(route===5){
    for(let i=0;i<1200;i++){
      const a=rand()*6.283,r=rand()*1100,d=r*(1.06+rand()*.6);
      c.strokeStyle='rgba(111,219,255,'+rand()*.75+')';
      c.beginPath();c.moveTo(960+Math.cos(a)*r,420+Math.sin(a)*r);
      c.lineTo(960+Math.cos(a)*d,420+Math.sin(a)*d);c.stroke();
    }
    return canvas;
  }
  if(route>2)return canvas;
  const earth=route===0,saturn=route===2;
  const X=earth?1080:1090,Y=earth?1072:360,R=earth?810:154;
  function rings(front){
    c.save();c.translate(X,Y);c.rotate(-.24);c.scale(1,.19);
    for(let i=184;i<347;i++){
      if(i>281&&i<294)continue;
      c.strokeStyle='rgba(234,205,165,'+(rand()*.55+.12)+')';
      c.beginPath();c.arc(0,0,i,front?0:Math.PI,front?Math.PI:2*Math.PI);c.stroke();
    }c.restore();
  }
  if(saturn)rings(false);
  c.shadowColor=earth?'#288dff':'#e3d4af';c.shadowBlur=scale*(earth?72:20);
  c.beginPath();c.arc(X,Y,R,0,7);c.fillStyle='#d1efff';c.fill();c.shadowBlur=0;
  const im=c.getImageData(0,0,canvas.width,(earth&&scale<1?1080:820)*scale);
  for(let row=0;row<im.height;row++)for(let col=Math.max(0,Math.floor((X-R)*scale));col<Math.min((X+R)*scale,im.width);col++){
    const y=row/scale,x=col/scale;
    const u=(x-X)/R,v=(y-Y)/R,h=1-u*u-v*v;
    if(h<=0)continue;
    const z=Math.sqrt(h),i=(row*im.width+col)*4;
    const light=Math.max(0,.27-u*.82-v*.62-z*.43);
    const f=fbm(u*13+8,z*10+v*5);
    const rim=Math.exp(-z*13);
    if(earth){
      const cloud=Math.max(0,fbm(u*41+f*4,z*24+f*2)-.39)*355;
      const land=f>.56?21:0;
      const day=Math.min(1,Math.max(0,.16-u*2.6+noise(u*14,v*15)*.18));
      const dusk=day*day*(3-2*day);
      const coast=land&&rand()>.964&&noise(u*95,z*80)>.5?rand()*235*(1-dusk):0;
      const scatter=Math.exp(-z*6);
      im.data[i]=(5+land+cloud)*light*dusk+rim*153+coast+4;
      im.data[i+1]=(56+land+cloud)*light*dusk+rim*184+coast*.62+scatter*97+11;
      im.data[i+2]=(110+cloud)*light*dusk+rim*213+scatter*174+24;
    }else{
      const b=saturn?168+noise(4,v*54)*56+Math.sin(v*22)*18:f*240;
      im.data[i]=b*light+8;im.data[i+1]=b*light*(saturn?.81:.97)+8;im.data[i+2]=b*light*(saturn?.57:1)+14;
    }
  }
  c.putImageData(im,0,0);
  if(saturn)rings(true);
  if(earth){
    c.globalCompositeOperation='lighter';
    glow(793,315,240,'#ff90444a');glow(793,315,60,'#ffbe79ef');glow(793,315,29,'#ffffff');
    c.save();c.translate(793,315);c.scale(1,.016);glow(0,0,550,'#ffc594aa');c.restore();
  }
  return canvas;
}
