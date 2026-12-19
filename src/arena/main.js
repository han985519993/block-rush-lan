import {demo,landmarks} from '../demo.js';
import * as T from 'three';
import {createView} from '../rpg/world.js';
import * as audio from '../rpg/sound.js';
import {buildMap} from './holes.js';
import {colors,avatar} from './avatars.js';
import {gameplay} from './play.js';
import './style.css';

const $=id=>document.getElementById(id);
const canvas=$('view'), hostKey=location.hash.slice(1);
const lobby=()=>document.body.dataset.mode==='lobby';
const admin=!!hostKey;
const profile=$('profile');
const storage='blockrush.demo';
let style=[0,0,0], preview, angle=0, drag, view, game, arenaMap, fps=0;
let connected=false, joining=false, desired=false, wire, ping=0, nickname, sound=true;
const send=m=>{if(wire?.readyState===1)wire.send(JSON.stringify(m));};
$('type').textContent=admin?'创建房间':'加入房间';
function remember(){
  try { localStorage.setItem(storage,JSON.stringify({name:nickname||$('name').value.trim(),style})); }catch{}
}
try {
  const prefs=JSON.parse(localStorage.getItem(storage));
  if(prefs) {
    $('name').value=prefs.name||'';
    if([3,6,3].every((n,i)=>Number.isInteger(prefs.style[i])&&prefs.style[i]>=0&&prefs.style[i]<n))style=prefs.style;
  }
}catch{}
function dress(){
  if(!lobby()){remember();send({t:'style',style});return;}
  preview?.dispose();
  preview=avatar(view.scene,style);
  preview.group.position.set(0,.14,0);
}
function choices(where,options,i){
  const el=$(where);
  options.forEach((v,n)=>{
    const b=document.createElement('button');
    b.type='button';
    if(i===1) {
      b.style.setProperty('--color',v);
      b.title=['熔橙','薄荷','钴蓝','桃红','琥珀','丁香'][n];
      b.setAttribute('aria-label',b.title);
    }else b.textContent=v;
    b.classList.toggle('active',style[i]===n);
    b.onclick=()=>{
      style[i]=n;
      for(const item of el.children)item.classList.toggle('active',item===b);
      dress();audio.click();
    };
    el.append(b);
  });
}
function mute(){
  sound=!sound;
  audio.enabled(sound);
  $('sound').textContent=$('mute').textContent=sound?'音效 开':'音效 关';
}
$('sound').onclick=$('mute').onclick=mute;
function toggleFull(){
  if(document.fullscreenElement)document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(()=>{});
}
$('full').onclick=toggleFull;
window.addEventListener('keydown',e=>{if(e.code==='KeyF'&&e.target.tagName!=='INPUT'&&!e.repeat)toggleFull();});
canvas.addEventListener('pointerdown',e=>{
  if(!lobby())return;
  canvas.setPointerCapture(e.pointerId);
  drag=e.clientX;
});
canvas.addEventListener('pointermove',e=>{
  if(drag==null||!lobby())return;
  angle+=(e.clientX-drag)*.012;
  drag=e.clientX;
});
canvas.addEventListener('lostpointercapture',()=>drag=null);

function connect(){
  const socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/room');
  wire=socket;
  socket.onopen=()=>{
    let token;
    try{token=sessionStorage.getItem(storage);}catch{}
    send({t:'join',name:nickname,token,admin:hostKey,style});
  };
  socket.onmessage=e=>{
    const m=JSON.parse(e.data);
    if(m.t==='error'){
      desired=joining=false;
      $('message').textContent=m.message;
      $('go').disabled=false;
      if(!lobby()) game.notice(m.message+' 请刷新后重试。',999);
      return;
    }
    if(m.t==='welcome'){
      connected=true;
      joining=false;
      try{sessionStorage.setItem(storage,m.token);}catch{}
      if(lobby()){
        remember();
        preview.dispose();preview=null;
        document.body.dataset.mode='play';
        $('wardrobe').append($('models'),$('suits'),$('colors').parentElement);
      }
    }
    if(m.t==='pong')ping=Math.round(performance.now()-m.time);
    game.message(m);
  };
  socket.onclose=()=>{
    if(socket!==wire)return;
    connected=false;
    if(!desired)return;
    if(lobby()){
      joining=desired=false;
      $('message').textContent='房间未连接，请确认房主已启动。';
      $('go').disabled=false;
    }else{
      game.notice('连接中断，正在重新加入…',999);
      setTimeout(()=>{if(desired)connect();},1700);
    }
  };
}
setInterval(()=>{if(connected)send({t:'ping',time:performance.now()});},1300);
profile.onsubmit=e=>{
  e.preventDefault();
  nickname=$('name').value.trim();
  if(!nickname||joining||!game)return;
  desired=joining=true;
  $('message').textContent='连接中…';
  $('go').disabled=true;
  audio.enabled(sound);
  audio.click();
  connect();
};

function modelPreview(t,dt){
  const camera=view.camera;
  const vertical=camera.aspect<=1;
  const dist=vertical?Math.max(3.8,1.77/camera.aspect):Math.max(2.76,3.94/camera.aspect);
  const a=Math.PI-.12+.022*Math.sin(.5*t);
  const offset=vertical?.48:.214*2*dist*camera.aspect*Math.tan(.417);
  camera.fov=vertical?61:48;
  camera.updateProjectionMatrix();
  camera.position.set(Math.sin(a)*dist-Math.cos(a)*offset,vertical?1.21:1.26,Math.cos(a)*dist+Math.sin(a)*offset);
  camera.rotation.set(vertical?-.19:.071,a,0,'YXZ');
  preview.group.rotation.y=a+2.046+.048*Math.sin(t*.54)+angle;
  preview.animate(t,dt,.318,0,0,0,true);
}
let last=0, count=0,acc=0;
function frame(now){
  const sec=(now-last)/1e3, dt=Math.min(.074,sec), t=now/1e3;
  last=now;
  if(document.hidden){requestAnimationFrame(frame);return;}
  count++;acc+=sec;
  if(acc>.8){fps=Math.round(count/acc);acc=count=0;if(!lobby())game.adapt(fps);}
  if(lobby())modelPreview(t,dt);
  else game.update(t,dt,connected,fps,ping);
  view.render(arenaMap,t,lobby()?preview.group.position:game.position);
  if(!lobby())game.overlay();
  requestAnimationFrame(frame);
}
async function init(){
  view=createView(canvas,true);
  const gl=view.renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
  const raw=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  const gpu=raw.replace(/^ANGLE \([^,]*, /,'').replace(/ \(0x[\da-f]+\).*| Direct3D.*|, D3D11\)$/i,'');
  $('gpu').textContent=$('hardware').textContent='WebGL 2   /   '+gpu;
  if(/SwiftShader|llvmpipe|software rasterizer|Microsoft Basic Render|WARP|softpipe/i.test(raw))throw Error('当前为软件渲染，请启用硬件加速后重启。');
  choices('models',['先锋','灵狐','独眼'],0);
  choices('suits',['轻装','披风','重甲'],2);
  choices('colors',colors,1);
  dress();
  arenaMap=demo(view.scene);
  const map=buildMap(arenaMap);
  game=gameplay(view,map,send,landmarks);
  $('action').textContent=admin?'创建并进入房间':'加入房间';
  $('go').disabled=false;
  requestAnimationFrame(frame);
  if(!admin&&new URLSearchParams(location.search).get('join')==='1'){
    const id=crypto.getRandomValues(new Uint32Array(1))[0];
    $('name').value='玩家'+String(id%100000).padStart(5,'0');
    $('colors').children[id%6].click();
    profile.requestSubmit();
  }
}
init().catch(e=>{
  $('action').textContent='暂时无法进入';
  $('message').textContent=view?String(e.message).slice(0,130):'无法启动硬件加速的 WebGL 2，请检查浏览器图形加速和显卡驱动。';
  console.error(e);
});
