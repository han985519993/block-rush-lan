import * as T from 'three';
import {V,halo} from '../rpg/parts.js';

export function debris(scene){
  const worker=new Worker(new URL('./debris.worker.js',import.meta.url),{type:'module'});
  const bricks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.76}),360);
  const glass=new T.InstancedMesh(new T.TetrahedronGeometry(1),new T.MeshStandardMaterial({
    color:0x76daf8,emissive:0x245570,metalness:.19,roughness:.1,transparent:true,opacity:.79
  }),176);
  bricks.count=glass.count=0;
  bricks.frustumCulled=glass.frustumCulled=false;
  bricks.receiveShadow=true;
  scene.add(bricks,glass);
  const mat=new T.SpriteMaterial({map:halo([[0,'#ffffffff'],[.52,'#fff9'],[1,'#fff0']]),color:0xd2b492,transparent:true,depthWrite:false});
  const dust=Array.from({length:32},()=>{
    const s=new T.Sprite(mat.clone());s.visible=false;scene.add(s);return s;
  });
  const colors=[0xdda46c,0x436596,0xff7534,0x9dd9fb,0xf9e8c2].map(c=>new T.Color(c));
  const tmp=new T.Object3D(),home=new V(),shards=[];
  let gen=0, next=0, packed=null, reverse=0,dirty=false;
  worker.onerror=e=>console.error('碎片模拟加载失败',e.message||e.type);
  worker.onmessage=({data})=>{if(data.gen===gen&&!reverse){packed=data.a;dirty=true;}};
  function burst(event,house,fallen,quality){
    const full=event.level===100;
    if(reverse){bricks.count=0;packed=null;reverse=0;}
    worker.postMessage({point:event.point,full,mid:house.mid.toArray(),size:house.box.getSize(new V()).toArray(),
      fallen,cap:[90,150,240,350][quality]});
    const p=new V(...event.point);
    for(let i=0;i<12;i++){
      const s=dust[next++%dust.length];
      s.visible=true;s.position.copy(p);s.userData={life:0,v:new V(Math.random()-.5,.14,Math.random()-.5).multiplyScalar(full?18:8)};
    }
    for(let i=0;i<51;i++)shards.push({p:p.clone(),v:new V(Math.random()-.5,Math.random()-.24,Math.random()-.5).multiplyScalar(22),age:0});
    if(shards.length>176)shards.splice(0,shards.length-176);
  }
  function reset(animate=false){
    ++gen;
    worker.postMessage({reset:true,gen});
    shards.length=glass.count=0;
    for(const s of dust)s.visible=false;
    reverse=animate?.65:0;
    if(!animate){bricks.count=0;packed=null;}
  }
  function update(dt){
    if(packed&&(reverse||dirty)){
      dirty=false;
      bricks.count=packed.length/14;
      for(let i=0;i<bricks.count;i++){
        const j=i*14;
        tmp.position.fromArray(packed,j);
        tmp.quaternion.fromArray(packed,j+3);
        tmp.scale.fromArray(packed,j+7);
        if(reverse){
          const f=1-reverse/.65;
          tmp.scale.multiplyScalar(1-f*f*f);
          tmp.position.lerp(home.fromArray(packed,j+11),f*f*(3-2*f));
          tmp.position.y+=Math.sin(f*Math.PI)*2.6;
        }
        tmp.updateMatrix();bricks.setMatrixAt(i,tmp.matrix);bricks.setColorAt(i,colors[packed[j+10]]);
      }
      if(bricks.count){bricks.instanceColor.needsUpdate=bricks.instanceMatrix.needsUpdate=true;}
    }
    if(reverse>0){
      reverse=Math.max(0,reverse-dt);
      if(!reverse){bricks.count=0;packed=null;}
    }
    for(const s of dust)if(s.visible){
      const k=(s.userData.life+=dt)/2;
      s.position.addScaledVector(s.userData.v,dt);
      s.material.opacity=.45*(1-k);
      s.scale.setScalar(2+9*k); s.visible=k<1;
    }
    for(let i=shards.length-1;i>=0;i--){
      const s=shards[i];s.age+=dt;
      s.v.y-=22*dt;s.p.addScaledVector(s.v,dt);
      if(s.p.y<.15||s.age>2)shards.splice(i,1);
    }
    glass.count=shards.length;
    shards.forEach(({p,age},i)=>{
      tmp.position.copy(p);tmp.rotation.set(i,age*12,age*9);tmp.scale.set(.16,.31,.035);
      tmp.updateMatrix();glass.setMatrixAt(i,tmp.matrix);
    });
    glass.instanceMatrix.needsUpdate=true;
  }
  return {update,burst,reset,get count(){return bricks.count;}};
}
