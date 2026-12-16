import { useEffect, useRef } from 'react';
import * as THREE from 'three';

// All energy is rendered in real time, separately from the video.
const noise = `
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float n=0.,a=.5;for(int i=0;i<4;i++){n+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return n;}
`;
const fragment = `
precision highp float;
varying vec2 vUv;
uniform float uTime,uAspect,uPower,uAmbient,uPulse,uMode;
uniform vec3 uA,uB;
${noise}
void main(){
 vec2 p=(vUv-.5)*vec2(uAspect,1.); float t=uTime;
 float centerMask=smoothstep(.12,.37,length(p*vec2(1.,.83)));
 float fog=fbm(p*4.+vec2(t*.10,-t*.08));
 float mist=pow(fog,3.)*(.3+.7*centerMask);
 vec3 col=mix(uA,uB,smoothstep(-.35,.35,p.x));
 float energy=0.;
 if(uMode<.5){
   vec2 q=p-vec2(0.,-.17); float r=length(q*vec2(1.,1.7)); float a=atan(q.y*1.7,q.x);
   for(int j=0;j<4;j++){float k=float(j);float wave=sin(a*2.+r*9.-t*(.75+k*.15)+k*1.57+fbm(q*5.+t*.12)*1.7);energy+=exp(-abs(wave)*17.)*exp(-abs(r-(.35+k*.18))*2.9)*.14;}
   energy*=centerMask;
   float shock=exp(-abs(r-(.12+uPulse*1.5))*25.)*sin(uPulse*3.14159);energy+=shock*.28;
   col=mix(uA,uB,.5+.5*sin(a*2.+r*4.-t));
 }else if(uMode<1.5){
   float side=sign(p.x); vec2 q=p-vec2(side*.52,0.);float r=length(q);float a=atan(q.y,q.x);
   float stream=sin(a*3.+r*12.+side*t*1.4+fbm(q*6.+t*.09)*2.4);
   energy=exp(-abs(stream)*15.)*exp(-abs(r-.40)*4.5)*.38*centerMask;
   float seam=exp(-abs(p.x+.045*sin(p.y*9.+t))*43.)*smoothstep(.07,.40,abs(p.y));
   energy+=seam*.13*(.6+.4*sin(t*2.));
   col=mix(uA,uB,smoothstep(-.10,.10,p.x));
 }else{energy=0.;}
 float a=clamp((energy*uPower+mist*(uPower*.31+uAmbient*.16)),0.,.44);
 gl_FragColor=vec4(col,a);
}`;
const smooth = (a,b,x) => {const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k);};

export default function CinematicParticles({ config, phase, progress }) {
  const host = useRef(null);
  const state = useRef({ phase, progress });
  useEffect(() => { state.current = { phase, progress }; }, [phase, progress]);
  useEffect(() => {
    const el = host.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ alpha:true, antialias:false, powerPreference:'high-performance' }); } catch { return; }
    renderer.setClearColor(0,0); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth<700?1:1.5));
    el.appendChild(renderer.domElement);
    const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(46,1,.1,70); camera.position.z=15;
    const palette=config.colors.map(c=>new THREE.Color(c));
    const effectGain=config.custom ? .48 : (config.effectGain ?? 1);
    const mode=config.mode==='converge'?0:config.mode==='duality'?1:2;
    const low=innerWidth<700;
    const count=low?850:2300;
    const positions=new Float32Array(count*3), colors=new Float32Array(count*3), sizes=new Float32Array(count);
    const seeds=Array.from({length:count},(_,i)=>({a:Math.random()*Math.PI*2,r:.6+Math.random()*10,h:(Math.random()-.5)*8,z:(Math.random()-.5)*12,s:.12+Math.random()*.55,side:i%2?1:-1,phase:Math.random()*6.28}));
    seeds.forEach((s,i)=>{palette[mode===1?(s.side<0?0:1):i%palette.length].toArray(colors,i*3);sizes[i]=.55+Math.pow(Math.random(),3)*2.5;});
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexColors:true,uniforms:{uOpacity:{value:0},uScale:{value:renderer.getPixelRatio()},uTime:{value:0}},
      vertexShader:`attribute float aSize;varying vec3 vColor;varying float vTwinkle;varying vec2 vScreen;uniform float uScale,uTime;void main(){vColor=color;vTwinkle=.65+.35*sin(uTime*1.8+position.x*5.+position.y*3.);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;vScreen=gl_Position.xy/gl_Position.w;gl_PointSize=clamp(aSize*33./max(2.,-p.z)*uScale,1.,12.);}`,
      fragmentShader:`varying vec3 vColor;varying float vTwinkle;varying vec2 vScreen;uniform float uOpacity;void main(){float d=length(gl_PointCoord-.5);float glow=exp(-d*d*15.)*(1.-smoothstep(.29,.5,d));float core=exp(-d*d*100.);gl_FragColor=vec4(mix(vColor,vec3(1.),core*.65),glow*uOpacity*vTwinkle*mix(.27,1.,smoothstep(.18,.65,length((vScreen-vec2(0.,.18))*vec2(1.6,1.)))));}`});
    const points=new THREE.Points(geo,mat);points.frustumCulled=false;scene.add(points);
    // Long, curved energy filaments in actual 3D space.
    const ribbons=[];
    const ribbonCount=mode===2?0:low?8:16;
    for(let i=0;i<ribbonCount;i++){
      const g=new THREE.BufferGeometry();const arr=new Float32Array(81*3);g.setAttribute('position',new THREE.BufferAttribute(arr,3).setUsage(THREE.DynamicDrawUsage));
      const m=new THREE.LineBasicMaterial({color:palette[i%2],transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});const line=new THREE.Line(g,m);line.frustumCulled=false;scene.add(line);ribbons.push({g,m,arr,seed:i*2.39996});
    }
    const fogScene=new THREE.Scene(), fogCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,2);fogCamera.position.z=1;
    const fogGeo=new THREE.PlaneGeometry(2,2),fogMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime:{value:0},uAspect:{value:1},uPower:{value:0},uAmbient:{value:0},uPulse:{value:1},uMode:{value:mode},uA:{value:palette[0]},uB:{value:palette[1]}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:fragment});fogScene.add(new THREE.Mesh(fogGeo,fogMat));
    renderer.autoClear=false;
    const resize=()=>{const w=el.clientWidth||1,h=el.clientHeight||1;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();fogMat.uniforms.uAspect.value=w/h;};
    const observer=new ResizeObserver(resize);observer.observe(el);resize();
    let raf,previous=0,level=0,motion=0;const start=performance.now();
    const render=(now)=>{
      raf=requestAnimationFrame(render);const {phase:current,progress:p}=state.current;const intro=current==='intro';
      if(document.hidden||(!intro&&now-previous<48))return; const dt=Math.min(.1,(now-(previous||now))/1000);previous=now;const t=(now-start)/1000;
      const gather=smooth(.06,.55,p),release=smooth(.56,.83,p);const burst=Math.exp(-Math.pow((p-.62)/.14,2));
      const strength=intro?(.25+.62*gather+.35*burst)*(1-.65*smooth(.78,1,p)):0;
      level+=(strength*effectGain-level)*(1-Math.exp(-dt*5));
      mat.uniforms.uOpacity.value=.075*effectGain+level*.54;mat.uniforms.uTime.value=t;
      fogMat.uniforms.uTime.value=t;fogMat.uniforms.uPower.value=level;fogMat.uniforms.uAmbient.value=(intro?.2:.42)*effectGain;fogMat.uniforms.uPulse.value=intro?release:1;
      motion+=dt*(intro?1:.18);
      for(let i=0;i<count;i++){
        const s=seeds[i],j=i*3,a=s.a+motion*s.s*(mode===1?s.side:1);let radius=s.r;
        if(mode===0){radius*=intro?1-.67*gather+.72*release:.9;positions[j]=Math.cos(a)*radius;positions[j+1]=-.9+s.h*.45+Math.sin(a)*radius*.30;positions[j+2]=Math.sin(a)*radius*.75+s.z*.25;}
        else if(mode===1){const k=intro?1-.26*gather+.32*release:1;positions[j]=s.side*(2.8+Math.cos(a)*radius*.42*k);positions[j+1]=Math.sin(a)*radius*.6*k+s.h*.24;positions[j+2]=s.z+Math.cos(a)*1.6;}
        else {positions[j]=Math.cos(a)*radius;positions[j+1]=s.h+Math.sin(a)*.4;positions[j+2]=s.z;}
      }
      geo.attributes.position.needsUpdate=true;
      ribbons.forEach(({g,m,arr,seed},i)=>{m.opacity=level*(.12+.06*Math.sin(t+seed));for(let k=0;k<=80;k++){const u=k/80,a=seed+u*2.0+t*.23*(mode===1&&i%2?-1:1);const r=(2.0+u*6.5)*(1-.25*gather+.20*release);const side=i%2?1:-1;arr[k*3]=mode===0?Math.cos(a)*r:side*(2.7+Math.cos(a)*r*.66);arr[k*3+1]=Math.sin(a)*r*(mode===0?.29:.62)-.8+Math.sin(u*8.+seed+t*.5)*.32;arr[k*3+2]=Math.sin(a)*r*.72;}g.attributes.position.needsUpdate=true;});
      camera.position.x=intro?Math.sin(p*Math.PI*2)*.22:0;camera.lookAt(0,0,0);renderer.clear();renderer.render(fogScene,fogCamera);renderer.clearDepth();renderer.render(scene,camera);
    };
    raf=requestAnimationFrame(render);
    return()=>{cancelAnimationFrame(raf);observer.disconnect();geo.dispose();mat.dispose();fogGeo.dispose();fogMat.dispose();ribbons.forEach(({g,m})=>{g.dispose();m.dispose();});renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();};
  },[config]);
  return <div className="nc-particles" ref={host} aria-hidden="true"/>;
}
