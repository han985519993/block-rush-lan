import * as T from 'three';
import {V} from './parts.js';

export function skydome() {
  const material = new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,
    uniforms:{ t:{ value:0 } },
    vertexShader:`
      varying vec3 dir;
      void main() {
        dir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader:`
      varying vec3 dir;
      uniform float t;
      float hash(vec2 p) {
        vec3 v = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
        v += dot(v, v.yzx + 33.33);
        return fract((v.x + v.y) * v.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      float fbm(vec2 p) {
        mat2 m=mat2(1.7,1.2,-1.2,1.7);
        float n=0., a=.52;
        for(int i=0;i<5;i++){
          n+=a*noise(p);
          a*=.5;
          p=m*p+.5;
        }
        return n;
      }
      void main() {
        vec3 d=normalize(dir);
        float h=max(0.,d.y);
        vec3 sky=mix(vec3(.98,.9,.76),vec3(.35,.74,.93),smoothstep(0.,.285,h));
        sky=mix(sky,vec3(.035,.32,.66),smoothstep(.14,.85,h));
        if (h>.018) {
          vec2 uv=d.xz*2.1/(h+.1)+vec2(t*.013,0.);
          float cloud=fbm(uv);
          float shade=fbm(uv+vec2(.04,-.135));
          vec3 puff=mix(vec3(.72,.82,.90),vec3(1.,.983,.918),smoothstep(.12,.55,1.-shade));
          sky=mix(sky,puff,smoothstep(.48,.64,cloud)*smoothstep(.018,.17,h));
        }
        float sun=clamp(dot(d,normalize(vec3(.74,.67,-.65))),0.,1.);
        sky+=vec3(1.,.74,.42)*(.37*pow(sun,13.)+.53*pow(sun,148.)+smoothstep(.9993,.9997,sun));
        gl_FragColor=vec4(sky,1.);
      }`
  });
  const sky = new T.Mesh(new T.SphereGeometry(450,32,16),material);
  sky.frustumCulled=false;
  sky.renderOrder=10;
  return sky;
}

export function createView(canvas,hardwareRequired=false) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance',failIfMajorPerformanceCaveat:hardwareRequired});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.03;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(58,1,.055,560);
  scene.fog=new T.FogExp2(0xffebd2,.005);
  const sky=skydome();
  const sun=new T.DirectionalLight(0xffebc9,3.28);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-28,right:28,bottom:-28,top:28,near:1,far:180});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.026;
  sun.shadow.bias=-.00024;
  const rim=new T.DirectionalLight(0xd5ecff,1.68);
  rim.position.set(-5,4,3);
  scene.add(sky,sun,sun.target,rim,new T.HemisphereLight(0xd9edff,0xe5cbb7,1.3));
  function resize() {
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(2300000/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
  }
  resize();
  window.addEventListener('resize', resize);
  const lightVector=new V(74,67,-65);
  function render(arenaMap, t, player) {
    sky.position.copy(camera.position);
    sky.material.uniforms.t.value=t;
    sun.target.position.set(Math.round(player.x),0,Math.round(player.z));
    sun.position.copy(sun.target.position).add(lightVector);
    arenaMap.cull(camera);
    for(const lake of arenaMap.water) lake.material.normalMap?.offset.set(t*.019,t*.012);
    renderer.render(scene,camera);
  }
  return {scene,camera,render,renderer,sun,sky,rim};
}

