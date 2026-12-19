import * as T from 'three';
import { V, PI, part, joint, glow, halo, texture } from './parts.js';

const rand=()=>Math.random()-.5;
const axis=new V(0,0,1);
const up=new V(0,1,0);
const heat=new T.Color(),temp=new T.Object3D();
const smoke=texture((ctx,n)=>{
  for(let i=0;i<110;i++){
    const a=Math.random()*2*PI, r=Math.random()*.315*n;
    const x=n/2+r*Math.cos(a), y=n/2+r*Math.sin(a);
    const col=ctx.createRadialGradient(x,y,0,x,y,n*.19);
    col.addColorStop(0,'#ffffff96');
    col.addColorStop(.48,'#fcfcfc66');
    col.addColorStop(1,'#a5a5a500');
    ctx.fillStyle=col;
    ctx.fillRect(0,0,n,n);
  }
},128);

// Camera-facing particles are batched so the cost stays bounded through a chain reaction.
function billboards(scene, max) {
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry());
  const center=new T.InstancedBufferAttribute(new Float32Array(max*4),4);
  const tint=new T.InstancedBufferAttribute(new Float32Array(max*4),4);
  geometry.setAttribute('centerSize',center);
  geometry.setAttribute('tint',tint);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{ sprite:{value:smoke} },
    vertexShader:`
      attribute vec4 centerSize, tint;
      varying vec2 vUv;
      varying vec4 color;
      void main() {
        vec4 p=viewMatrix*vec4(centerSize.xyz,1.);
        p.xy+=position.xy*centerSize.w;
        gl_Position=projectionMatrix*p;
        vUv=uv; color=tint;
      }`,
    fragmentShader:`
      uniform sampler2D sprite;
      varying vec2 vUv;
      varying vec4 color;
      void main(){
        gl_FragColor=texture2D(sprite,vUv)*color;
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  mesh.renderOrder=2;
  geometry.instanceCount=0;
  scene.add(mesh);
  return particles=>{
    for(let i=0;i<particles.length;i++) {
      const {p,age,life,size,trail}=particles[i], f=age/life;
      const scale=trail ? .26+f : .21+Math.sqrt(Math.min(1,f*3))+.3*f;
      center.setXYZW(i,p.x,p.y,p.z,size*scale);
      if(trail) heat.setRGB(.91,.88,.81).lerp(dust,f);
      else if(f<.16) heat.setRGB(3,2.5,.86).lerp(warm,f/.16);
      else if(f<.39) heat.copy(warm).lerp(ash,Math.pow((f-.16)/.23,.68));
      else heat.copy(ash).lerp(dust,(f-.39)/.61);
      tint.setXYZW(i,heat.r,heat.g,heat.b,(trail ? .78 : 1)*Math.min(1,1.54*(1-f)));
    }
    geometry.instanceCount=particles.length;
    center.needsUpdate=tint.needsUpdate=true;
  };
}
const warm=new T.Color(1.5,.25,.008),ash=new T.Color(.066,.051,.046),dust=new T.Color(.32,.313,.34);
const scorch=halo([[0,'#ffffffde'],[.35,'#fffd'],[.74,'#fff5'],[1,'#fff0']]);

function missile() {
  const root=new T.Group();
  part(root,({box,tube})=>{
    tube(0x738141,-.09,.064,.127,.31);
    tube(0xffb225,.083,.131,.131,.074);
    tube(0x242331,.18,.123,.064,.133);
    tube(0x444854,.36,.07,.07,.279);
    box(0x282831,0,0,.414,.31,.017,.173);
    box(0x282831,0,0,.414,.017,.31,.173);
    tube(new T.Color(5,1,.09),.79,.117,0,.63);
  });
  glow(root,0xff7813,1.73).position.z=.764;
  glow(root,0xffed92,.92).position.z=.605;
  return root;
}

export function effects(scene,capacity=6) {
  const root=joint(scene);
  const rockets=[], particles=[], pieces=[];
  const max=320, drawSmoke=billboards(root,max);
  const bits=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({toneMapped:false}),max);
  bits.count=0;
  bits.frustumCulled=false;
  root.add(bits);
  const base=missile();
  for(let i=0;i<capacity;i++){
    const mesh=base.clone();
    root.add(mesh);
    mesh.visible=false;
    rockets.push({mesh,dir:new V(),distance:0});
  }
  const flashes=Array.from({length:8},()=>{
    const g=joint(root);
    const ring=new T.Mesh(new T.RingGeometry(.946,1,64),new T.MeshBasicMaterial({
      color:0xffe19c,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending
    }));
    g.add(ring);
    const light=glow(g,0xff881c,6);
    light.renderOrder=3;
    g.visible=false;
    return {g,ring,light,age:0};
  });
  const marks=Array.from({length:14},()=>{
    const m=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
      map:scorch,color:0x21171a,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2
    }));
    root.add(m);
    m.visible=false;
    return m;
  });
  const light=new T.PointLight(0xff7615,0,12,1.7);
  root.add(light);
  let cursor=0,mark=0;
  const addCloud=(p,v,size,life,trail=false)=>{
    if(particles.length===max) particles.shift();
    particles.push({p,v,size,age:0,life,trail});
  };

  function blast(point,scale=1,normal=null) {
    const {g,ring,light:shine}=flashes[cursor++%flashes.length];
    g.visible=true;
    g.position.copy(point);
    g.scale.setScalar(scale);
    g.userData.time=0;
    ring.quaternion.setFromUnitVectors(axis,normal || up);
    if(normal) {
      g.position.addScaledVector(normal,.13);
      const stain=marks[mark++%marks.length];
      stain.visible=true;
      stain.userData.age=0;
      stain.quaternion.copy(ring.quaternion);
      stain.position.copy(point).addScaledVector(normal,.036);
      stain.scale.setScalar(5.1*scale);
    }
    shine.material.opacity=1;
    light.position.copy(g.position).y+=.84;
    light.intensity=54*scale;
    for(let i=0;i<29;i++) {
      const dir=new V(rand(),rand()+.18,rand()).normalize();
      const p=g.position.clone().addScaledVector(dir,.26*scale);
      addCloud(p,dir.multiplyScalar((2.6+Math.random()*7.4)*scale),(.95+Math.random()*2.63)*scale,.75+Math.random()*1.33);
    }
    for(let i=0;i<63;i++) {
      const v=new V(rand(),rand()+.2,rand()).normalize().multiplyScalar((6+Math.random()*23)*scale);
      if(pieces.length===max) pieces.shift();
      pieces.push({p:g.position.clone(),v,age:0,life:.32+Math.random()*.73,chunk:i%4===0});
    }
  }
  function launch(origin,dir,{speed=57,range=290,id=0}={}) {
    const shot=rockets.find(s=>!s.mesh.visible);
    if(!shot) return false;
    shot.speed=speed;
    shot.id=id;
    shot.range=range;
    shot.mesh.position.copy(origin);
    shot.mesh.quaternion.setFromUnitVectors(temp.position.copy(axis).negate(),dir);
    shot.mesh.visible=true;
    shot.dir.copy(dir);
    shot.distance=0;
    light.intensity=3.6;
    light.position.copy(origin);
    for(let i=0;i<5;i++) addCloud(origin.clone(),new V(rand(),rand(),rand()),.39,.24,true);
    return true;
  }
  function update(dt,eye,hitTest,hit) {
    for(const shot of rockets) {
      if(!shot.mesh.visible) continue;
      const p=shot.mesh.position, dir=shot.dir;
      const length=Math.min(dt*shot.speed,shot.range-shot.distance), contact=hitTest(p,dir,length);
      const step=contact?.distance ?? length;
      for(let d=0;d<step;d+=Math.max(.42,step/12)) {
        const cloud=p.clone().addScaledVector(dir,d);
        addCloud(cloud,new V(rand()*.54,Math.random()*.65,rand()*.54),.58+Math.random()*.29,.47+Math.random()*.34,true);
      }
      p.addScaledVector(dir,step);
      shot.distance+=step;
      if(contact || shot.distance>=shot.range) {
        shot.mesh.visible=false;
        const normal=contact?.face?.normal.clone();
        if(normal && normal.dot(dir)>0) normal.negate();
        hit(p,normal,contact);
      }
    }
    light.intensity*=Math.exp(-dt*10);
    for(const {g,ring,light:shine} of flashes) {
      if(!g.visible)continue;
      const age=g.userData.time+=dt;
      shine.scale.setScalar(5.3+age*15);
      shine.material.opacity=Math.max(0,1.14-age*2.69);
      ring.scale.setScalar(1+Math.sqrt(age)*8.9);
      ring.material.opacity=Math.max(0,.87-age*1.48);
      g.visible=age<.61;
    }
    for(const stain of marks) {
      if(!stain.visible) continue;
      stain.userData.age+=dt;
      stain.material.opacity=Math.min(.81,18-stain.userData.age);
      stain.visible=stain.userData.age<18;
    }
    for(let i=particles.length-1;i>=0;i--) {
      const p=particles[i];
      p.age+=dt;
      if(p.age>=p.life) { particles.splice(i,1);continue; }
      p.p.addScaledVector(p.v,dt);
      p.v.multiplyScalar(Math.exp(-dt*(p.trail?1:3.5)));
      if(!p.trail) p.v.y+=dt*5.1;
      p.distance=p.p.distanceToSquared(eye);
    }
    particles.sort((a,b)=>b.distance-a.distance);
    drawSmoke(particles);
    for(let i=pieces.length-1;i>=0;i--) {
      const f=pieces[i];
      f.age+=dt;
      if(f.age>f.life) {pieces.splice(i,1);continue;}
      f.p.addScaledVector(f.v,dt);
      f.v.y-=dt*21;
      f.v.multiplyScalar(Math.exp(-dt*1.38));
    }
    pieces.forEach(({p,v,age,life,chunk},i)=>{
      const k=1-age/life;
      temp.position.copy(p);
      if(chunk) {
        temp.rotation.set(i+age*14,age*11,i);
        temp.scale.set(.135,.19,.196).multiplyScalar(Math.sqrt(k));
        heat.setRGB(.047,.032,.028);
      } else {
        temp.quaternion.setFromUnitVectors(axis,temp.position.copy(v).normalize());
        temp.position.copy(p);
        temp.scale.set(.043,.043,.13+v.length()*.034).multiplyScalar(Math.sqrt(k));
        heat.setRGB(2,.16+k*.79,.29*k);
      }
      temp.updateMatrix();
      bits.setMatrixAt(i,temp.matrix);
      bits.setColorAt(i,heat);
    });
    bits.count=pieces.length;
    bits.instanceMatrix.needsUpdate=true;
    if(bits.instanceColor) bits.instanceColor.needsUpdate=true;
  }
  function reset() {
    for(const {mesh} of rockets) mesh.visible=false;
    for(const {g} of flashes) g.visible=false;
    for(const m of marks) m.visible=false;
    particles.length=pieces.length=bits.count=light.intensity=0;
    drawSmoke(particles);
  }
  function stop(id) {
    const shot=rockets.find(s=>s.id===id);
    if(shot) shot.mesh.visible=false;
  }
  return {launch,blast,update,reset,stop};
}
