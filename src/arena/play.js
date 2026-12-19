import {mobile,touch} from './touch.js';
import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {effects} from '../rpg/effects.js';
import {handView} from '../sandbox/rpg.js';
import {avatar} from './avatars.js';
import {debris} from './debris.js';
import * as audio from '../rpg/sound.js';
const V=T.Vector3, $=id=>document.getElementById(id);
const up=new V(0,1,0), clamp=T.MathUtils.clamp;
const tools=['','单栋拆解','共振连环拆','RPG-7'];
const profiles=['流畅','均衡','高清','极致'];

export function gameplay(view,map,send,landmarks){
  const {scene,camera,renderer,sun,rim,sky}=view;
  const canvas=renderer.domElement;
  const rubble=debris(scene), fx=effects(scene,32), hands=handView();
  const actors=new Map(),pos=new V(),dir=new V(),axis=new V(),side=new V(),eye=new V(),aim=new V(),from=new V(),tmp=new V();
  const orbit=new OrbitControls(camera,canvas);
  orbit.enabled=false;orbit.enableDamping=true;orbit.maxPolarAngle=Math.PI*.49;orbit.minDistance=8;orbit.maxDistance=700;
  const orbitRay=new T.Raycaster();
  const held=new Set();
  let me=0,host=false,duel=true,epoch,rev=0,connected=false,quality=touch?0:2,day=0;
  let hp=100,yaw=0,pitch=0,vy=0,grounded=true,tool=3,flags=0;
  let first=false,zoom=0,blend=0,stance=0,roll=0,speed=0,turn=0,strafing=0,back=false,runDir=new V();
  let fire=false,press=false,scope=false,manual=touch,drag=null,down=null,waiting=false;
  let kick=0,shake=0,cool=0,hit=0,hurt=0,toast=0,lastSend=0,lastHud=0;
  let overhead=false,oldView,ratio=1,drops=0,rewind=0,death=0;
  const menu=() => !$('menu').hidden;
  const allowed=()=>me&&!menu()&&hp>0&&connected;
  const k=code=>held.has(code);
  const damp=(x,v,dt,s=14)=>T.MathUtils.damp(x,v,s,dt);

  function notice(msg,duration=2){
    $('notice').textContent=msg;toast=duration;
  }
  function setQuality(){
    $('quality').textContent='画质 · '+profiles[quality];
    const budget=[1050000,1660000,2500000,4200000][quality];
    renderer.setPixelRatio(Math.min(devicePixelRatio*[.86,1,1.15,1.4][quality],Math.sqrt(budget/innerWidth/innerHeight))*ratio);
    renderer.setSize(innerWidth,innerHeight,false);
    renderer.shadowMap.enabled=quality>0;
    camera.far=[360,490,650,980][quality];
    camera.updateProjectionMatrix();
  }
  function adapt(fps){
    if(menu())return;
    if(fps<43)drops++;else if(fps>=58)drops--;else drops=0;
    if(drops>=2||drops<=-5){
      const next=clamp(ratio+(drops>0?-.09:.045),.67,1);
      drops=0;
      if(next!==ratio){ratio=next;setQuality();}
    }
  }
  function setLight(){
    const [title,col,intensity,other,fog,exp,skyCol]=[
      ['午后',0xffebc9,3.28,1.68,0xffebd2,1.03,0x74bbff],
      ['黄昏',0xff9046,3.5,.65,0xffb097,.89,0xf59761],
      ['夜景',0x7ea9f6,.67,.4,0x12214a,.57,0x07152c],
      ['清晨',0xfff4dc,2.9,1.6,0xbedff6,1.12,0xaddbfb]
    ][day];
    sun.color.setHex(col);sun.intensity=intensity;rim.intensity=other;
    scene.fog.color.setHex(fog);renderer.toneMappingExposure=exp;
    scene.background=new T.Color(skyCol);sky.visible=day===0;
    $('day').textContent=title;
  }
  setQuality();
  addEventListener('resize',setQuality);
  $('day').onclick=()=>{day=(day+1)%4;setLight();};
  $('quality').onclick=()=>{quality=(quality+1)%4;ratio=1;setQuality();};
  $('clear').onclick=()=>{rubble.reset();fx.reset();notice('本地碎片已清理');};
  $('reset').onclick=()=>{if(host)send({t:'reset'});};
  $('duel').onclick=()=>{if(host)send({t:'duel'});};
  $('outfit').onclick=()=>$('wardrobe').hidden=!$('wardrobe').hidden;
  $('travel').add(new Option('选择地标…',''));
  landmarks.forEach((lm,i)=>$('travel').add(new Option(lm.name,i)));
  $('travel').onchange=()=>{
    const index=Number($('travel').value);
    if(overhead)toggleOrbit();
    send({t:'jumpTo',index});$('travel').selectedIndex=0;
    resume();
  };
  function clear(){
    held.clear();scope=press=fire=false;down=drag=null;
    $('ranking').hidden=true;
  }
  function pause(){
    if(!me)return;
    clear();$('menu').hidden=false;
    if(document.pointerLockElement)document.exitPointerLock();
    orbit.enabled=false;
  }
  function request(){
    if(overhead||document.pointerLockElement||manual)return;
    function fallback(){manual=true;notice('按住右键拖动转向，左键发射',4);}
    try{
      if(!canvas.requestPointerLock)fallback();
      else canvas.requestPointerLock()?.catch(fallback);
    }catch{fallback();}
  }
  function resume(){
    $('menu').hidden=true;
    orbit.enabled=overhead;
    request();
  }
  $('resume').onclick=resume;
  function toggleOrbit(){
    if(!host){notice('仅房主可航拍');return;}
    clear();overhead=!overhead;
    if(overhead){
      oldView=[yaw,pitch];
      orbit.target.copy(pos).y+=2;
      camera.position.copy(pos).add(new V(67,78,94));
      orbit.update();
      if(document.pointerLockElement)document.exitPointerLock();
    }else{
      [yaw,pitch]=oldView;
      if(!menu())request();
    }
    orbit.enabled=overhead&&!menu();
    $('focus').hidden=overhead;
    $('orbit').textContent=overhead?'V · 回到地面':'V · 航拍';
    $('target').textContent='';
  }
  $('orbit').onclick=toggleOrbit;
  $('camera').onclick=()=>{if(overhead)toggleOrbit();first=!first;$('camera').textContent=first?'C · 第一人称':'C · 肩后视角';};
  function setTool(n){
    tool=n;
    $('tool').textContent=tools[tool];
    send({t:'tool',n});
    clear();
  }
  document.addEventListener('pointerlockchange',()=>{
    if(!document.pointerLockElement&&me&&!overhead&&!menu())pause();
  });
  addEventListener('blur',()=>{if(me)pause();});
  addEventListener('keydown',e=>{
    if(!me||e.repeat)return;
    if(e.code==='Escape'||e.code==='KeyP'){if(menu())resume();else pause();return;}
    if(menu())return;
    if(['Space','Tab','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();
    held.add(e.code);
    if(e.code==='Tab')$('ranking').hidden=false;
    if(e.code==='KeyC')$('camera').click();
    if(e.code==='KeyV')toggleOrbit();
    if(e.code==='KeyR')host?send({t:'reset'}):notice('请房主复原地图');
    if(/^Digit[123]$/.test(e.code))setTool(Number(e.code.slice(-1)));
    if(!allowed()||overhead)return;
    if(e.code==='Space'&&grounded&&roll<=0){vy=7.3;grounded=false;}
    if(e.code==='KeyX'&&grounded&&roll<=0){
      roll=.64;
      runDir.set(-Math.sin(yaw),0,-Math.cos(yaw));
    }
  });
  addEventListener('keyup',e=>{held.delete(e.code);if(e.code==='Tab')$('ranking').hidden=true;});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('mousedown',e=>{
    if(!allowed())return;
    if(overhead){if(!e.button)down=[e.clientX,e.clientY];return;}
    if(!document.pointerLockElement&&!manual){request();return;}
    if(e.button===2){scope=true;drag=[e.clientX,e.clientY];}
    if(e.button===0)fire=press=true;
  });
  addEventListener('mouseup',e=>{
    if(e.button===2){scope=false;drag=null;}
    if(!e.button) {
      fire=false;
      if(allowed()&&overhead&&down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<6){
        orbitRay.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera);
        launch(orbitRay.ray.origin,orbitRay.ray.direction);
      }
      down=null;
    }
  });
  addEventListener('mousemove',e=>{
    if(!allowed()||overhead)return;
    const sensitivity=scope?.0012:.00228;
    if(document.pointerLockElement){
      yaw-=e.movementX*sensitivity;pitch-=e.movementY*sensitivity;
    }else if(drag){
      yaw-=(e.clientX-drag[0])*.003;pitch-=(e.clientY-drag[1])*.003;drag=[e.clientX,e.clientY];
    }
    pitch=clamp(pitch,-1.28,1.37);
  });
  mobile({canvas,held,active:()=>allowed()&&!overhead,pause,
    look(dx,dy){yaw-=dx*.005;pitch=clamp(pitch-dy*.005,-1.28,1.37);},
    trigger(on){fire=on;if(on)press=true;},
    jump(){if(allowed()&&grounded&&!overhead){vy=7.3;grounded=false;}}
  });
  function move(dt){
    const x=Number(k('KeyD')||k('ArrowRight'))-Number(k('KeyA')||k('ArrowLeft'));
    const z=Number(k('KeyW')||k('ArrowUp'))-Number(k('KeyS')||k('ArrowDown'));
    yaw+=1.86*dt*(Number(k('KeyQ'))-Number(k('KeyE')));
    const moving=!!(x||z), crouch=k('ControlLeft')||k('ControlRight')||k('KeyZ');
    const sprint=moving&&!crouch&&!scope&&(k('ShiftLeft')||k('ShiftRight'));
    const rolling=roll>0;
    roll=Math.max(0,roll-dt);
    stance=damp(stance,crouch||rolling?1:0,dt);
    speed=damp(speed,moving?(crouch?2.4:sprint?11.4:5.3)*(scope?.53:1):0,dt);
    if(moving)turn=Math.atan2(x,z);
    strafing=x;back=z<0;
    dir.set(-Math.sin(yaw-turn),0,-Math.cos(yaw-turn)).multiplyScalar(speed);
    if(rolling)dir.copy(runDir).multiplyScalar(8.3);
    const steps=Math.max(1,Math.ceil(dt/.017)),h=dt/steps;
    for(let j=0;j<steps;j++){
      for(const coord of ['x','z']){
        const diff=dir[coord]*h;
        if(Math.abs(diff)<1e-6)continue;
        axis.set(0,0,0)[coord]=Math.sign(diff);
        eye.copy(pos).y+=crouch?.69:1.03;
        if(!map.trace(eye,axis,Math.abs(diff)+.36,true))pos[coord]+=diff;
      }
      pos.x=clamp(pos.x,-127,127);pos.z=clamp(pos.z,-127,127);
      vy-=20*h;pos.y+=vy*h;
      const floor=map.floor(pos);
      if(pos.y<=floor){vy=0;pos.y=floor;grounded=true;}else grounded=false;
    }
    flags=Number(moving)+(grounded?0:2)+(crouch?4:0)+(rolling?8:0)+(sprint?16:0);
  }
  function transmit(){send({t:'move',epoch,p:pos.toArray(),yaw,pitch,flags});}
  const ray=new T.Ray(), sphere=new T.Sphere(), impact=new V();
  function aimAt(){
    camera.getWorldDirection(dir);
    const contact=map.trace(camera.position,dir,450);
    ray.set(camera.position,dir);
    let length=contact?.distance??400;
    let text=contact?.code?contact.code+'　破损 '+map.buildings.get(contact.code).damage+'%':'';
    for(const [id,a] of actors) {
      if(id===me||!a.player.hp)continue;
      sphere.center.copy(a.model.group.position).y+=(a.player.flags&12)?.73:1.08;
      sphere.radius=.79;
      if(ray.intersectSphere(sphere,impact)&&impact.distanceTo(camera.position)<length){
        length=impact.distanceTo(camera.position);
        text=a.player.name+'　'+a.player.hp+' HP';
      }
    }
    $('target').textContent=text;
    ray.at(length,aim);
  }
  function launch(source,vector){
    if(cool>.001||rewind>0||roll>0||!allowed())return;
    transmit();
    send({t:'shot',from:source.toArray(),dir:vector.toArray(),orbit:overhead,rev});
    cool=tool===3?1.12:.4;
    if(tool===3){kick=1;audio.fire();}else audio.click();
  }
  function control(t,dt,a){
    if(allowed()&&!overhead)move(dt);else flags=0;
    zoom=damp(zoom,scope?1:0,dt);
    blend=damp(blend,first?1:0,dt,10);
    const root=a.model.group;
    root.position.copy(pos);root.rotation.y=yaw;
    a.model.animate(t,dt,pitch,flags,tool===3?cool/1.12:0,kick,false,strafing,back);
    if(overhead){
      root.visible=hp>0;orbit.update();
    }else{
      const offset=1-blend;
      eye.copy(pos).y+=1.65-.44*stance;
      camera.rotation.set(pitch+.026*kick,yaw,shake*(Math.random()-.5)*.023,'YXZ');
      camera.getWorldDirection(dir);
      side.set(Math.cos(yaw),0,-Math.sin(yaw));
      camera.position.copy(eye).addScaledVector(side,(1.14-zoom*.48)*offset).addScaledVector(dir,-(4.3-zoom*1.93)*offset);
      camera.position.y+=(.29-.12*zoom)*offset+shake*.04*(Math.random()-.5);
      camera.position.y=Math.max(.28,camera.position.y);
      axis.subVectors(camera.position,eye);
      const dist=axis.length();
      if(dist>.12){
        const wall=map.trace(eye,axis.normalize(),dist+.11);
        if(wall)camera.position.copy(eye).addScaledVector(axis,Math.max(.02,wall.distance-.16));
      }
      const room=camera.position.distanceTo(eye);
      root.visible=room>.82&&hp>0;
      a.hands=hp>0&&tool===3?clamp((1.25-room)/.72,0,1):0;
      camera.fov=58-zoom*20+kick*1.6;
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
      aimAt();
      if(press||fire){
        if(root.visible)a.model.muzzle.getWorldPosition(from);
        else from.copy(eye).addScaledVector(side,.17);
        axis.subVectors(aim,from);
        launch(from,axis.dot(dir)>0?axis.normalize():dir);
      }
    }
    press=false;
    if(t-lastSend>.045&&connected){transmit();lastSend=t;}
  }

  function roster(players){
    for(const [id,a] of actors)if(!players.some(p=>p.id===id)){
      a.model.dispose();a.label.remove();actors.delete(id);
    }
    for(const p of players){
      let a=actors.get(p.id);
      if(!a){
        const label=document.createElement('div'), name=document.createElement('span'),bar=document.createElement('i');
        label.append(name,bar);$('labels').append(label);
        a={label,name,bar,chest:new V(),kick:0,cool:0,point:new V()};
        actors.set(p.id,a);
      }
      if(a.model?.style!==p.style.join()){
        a.model?.dispose();a.model=avatar(scene,p.style);
        a.model.group.position.fromArray(p.pos);
      }
      a.point.fromArray(p.pos);
      a.player=p;
      a.label.hidden=p.id===me||!p.hp;
      a.name.textContent=p.name+'   '+p.hp;
      a.bar.style.width=p.hp+'%';
      if(p.id===me){
        if(p.hp<hp)hurt=1;
        hp=p.hp;death=p.respawn;
        $('player').textContent=p.name;
        $('hp').textContent=hp;
        $('life').style.transform='scaleX('+hp/100+')';
        $('protect').textContent=p.shield>0?'保护中　'+Math.ceil(p.shield/1000)+' 秒':host?'房主':'队员';
        $('respawn').hidden=!!hp;
        if(!hp){$('respawn').textContent=Math.ceil(death/1000)+' 秒后重新加入';clear();}
      }
    }
    $('count').textContent=players.length+' / 8 人';
    $('rules').textContent=duel?'好友对战':'自由拆解';
    $('duel').textContent=duel?'关闭对战':'开启对战';
    if(!$('ranking').hidden){
      $('scores').replaceChildren(...players.sort((a,b)=>b.score-a.score).map(p=>{
        const el=document.createElement('div');el.className='line';
        for(const value of [p.name,p.hp+' HP',p.score+' 分']){
          const cell=document.createElement('span');cell.textContent=value;el.append(cell);
        }
        return el;
      }));
    }
  }
  function message(m){
    switch(m.t){
      case 'welcome':
        me=m.id;host=m.host;rev=m.rev;duel=m.duel;
        $('reset').disabled=$('duel').disabled=$('orbit').disabled=!host;
        $('ip').textContent=host?'房主地址　'+(m.ips.map(ip=>ip+':'+m.port).join('　')||'本机测试'):'已连接　'+location.host;
        map.reset();fx.reset();rubble.reset();rewind=0;
        for(const e of m.history)map.damage(e);
        clear();cool=0;
        setTool(tool);
        if(!waiting){resume();waiting=true;}
        notice(host?'房间已创建 · Esc 查看加入地址':'已加入房间',2.4);
        break;
      case 'place':
        epoch=m.epoch;pos.fromArray(m.player.pos);yaw=m.player.yaw;pitch=m.player.pitch;
        vy=roll=speed=0;clear();break;
      case 'state':duel=m.duel;roster(m.players);break;
      case 'shot':{
        fx.launch(new V(...m.p),new V(...m.dir),{speed:m.speed,range:1800,id:m.id});
        const a=actors.get(m.owner);
        if(a){a.kick=1;a.cool=1.12;}
        break;
      }
      case 'impact':{
        const at=new V(...m.p),d=camera.position.distanceTo(at);
        fx.stop(m.id);
        fx.blast(at,clamp(1+d*.011,1,2.3),m.ground?up:null);
        shake=Math.max(shake,Math.min(1,12/(1+d)));
        audio.boom(d*.72);
        if(m.owner===me&&m.hit.length){hit=.42;audio.score(m.hit.length);notice('命中 '+m.hit.length+' 人　每人 −10 HP',1.1);}
        break;
      }
      case 'break':{
        if(rewind>0){map.reset();rewind=0;}
        const fallen=map.damage(m),house=map.buildings.get(m.code);
        rubble.burst(m,house,fallen,quality);
        if(m.level===100)fx.blast(house.mid,2.5);
        notice(m.code+(m.level===100?(m.depth?'　连环重构':'　积木倒塌'):'　局部破损 '+m.level+'%'),1.4);
        break;
      }
      case 'reset':
        rev=m.rev;rewind=.66;cool=kick=0;clear();fx.reset();rubble.reset(true);
        audio.end();notice('房主已复原地图',1.8);break;
    }
  }
  function update(t,dt,online,fps,ping){
    connected=online;
    if(rewind>0){rewind-=dt;if(rewind<=0)map.reset();}
    if(toast>0){toast-=dt;if(toast<=0)$('notice').textContent='';}
    if(cool>0){cool=Math.max(0,cool-dt);if(!cool&&tool===3)audio.ready();}
    shake*=Math.exp(-dt*8);kick*=Math.exp(-dt*10);hurt*=Math.exp(-dt*4);hit=Math.max(0,hit-dt);
    $('hurt').style.opacity=hurt;
    $('hitmark').style.opacity=hit*3;
    const a=actors.get(me);
    if(!a)return;
    control(t,dt,a);
    for(const [id,r] of actors) {
      if(id===me)continue;
      const root=r.model.group,p=r.player;
      root.visible=p.hp>0;
      if(!root.visible)continue;
      if(root.position.distanceTo(r.point)>7)root.position.copy(r.point);
      else root.position.lerp(r.point,1-Math.exp(-dt*19));
      root.rotation.y+=Math.atan2(Math.sin(p.yaw-root.rotation.y),Math.cos(p.yaw-root.rotation.y))*(1-Math.exp(-dt*14));
      r.kick*=Math.exp(-dt*10);r.cool=Math.max(0,r.cool-dt);
      r.model.animate(t,dt,p.pitch,p.flags,r.cool/1.12,r.kick);
      r.chest.copy(root.position).y+=p.flags&12?1.9:2.35;
      tmp.subVectors(r.chest,camera.position);
      const dist=tmp.length();
      r.label.hidden=dist>95||!!map.trace(camera.position,tmp.normalize(),dist,true);
      r.chest.project(camera);
      if(r.chest.z>1||r.chest.z< -1||Math.abs(r.chest.x)>1)r.label.hidden=true;
      if(!r.label.hidden)r.label.style.transform='translate('+((1+r.chest.x)*innerWidth/2)+'px,'+((1-r.chest.y)*innerHeight/2)+'px) translate(-50%,-100%)';
    }
    fx.update(dt,camera.position,()=>null,()=>{});
    rubble.update(dt);
    $('charge').style.transform='scaleX('+(1-cool/(tool===3?1.12:.4))+')';
    $('ammo').textContent=cool?'00':'01';
    $('reload').textContent=cool?'装填中':overhead?'航拍 · 点击使用':'就绪';
    if(t-lastHud>.24){lastHud=t;$('perf').textContent=fps+' FPS　'+ping+' ms　'+rubble.count+' 碎块';}
  }
  function overlay(){
    const a=actors.get(me);
    if(a?.hands&&!overhead)hands(renderer,camera.aspect,zoom,cool/1.12,kick,Math.sin(performance.now()*.01)*.004,a.hands);
  }
  return {update,message,notice,overlay,adapt,position:pos};
}
