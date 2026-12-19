import './touch.css';

export const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;

export function mobile({canvas,held,active,look,trigger,pause,jump}){
  if(!touch)return;
  document.body.classList.add('touch');
  const panel=document.createElement('section');
  panel.id='mobile';
  panel.innerHTML='<div id="pad" aria-label="移动"><i></i></div><button id="shoot">发射</button><button id="hop">跳</button><button id="config">菜单</button>';
  document.getElementById('hud').append(panel);
  const pad=panel.querySelector('#pad'),knob=pad.querySelector('i');
  function track(element,begin,move,end){
    let owner=null;
    const finish=event=>{
      if(owner!==event.pointerId)return;
      owner=null;end();
    };
    element.addEventListener('pointerdown',e=>{
      if(e.pointerType==='mouse'&&element===canvas)return;
      if(owner!=null||!active())return;
      e.preventDefault();
      owner=e.pointerId;element.setPointerCapture(owner);begin(e);
    });
    element.addEventListener('pointermove',e=>{if(owner===e.pointerId&&active())move(e);});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])element.addEventListener(type,finish);
  }
  const keys=['KeyA','KeyD','KeyW','KeyS'];
  function steer(e){
    const box=pad.getBoundingClientRect();
    const x=e.clientX-box.left-box.width/2,y=e.clientY-box.top-box.height/2;
    const k=Math.min(1,box.width*.32/Math.max(1,Math.hypot(x,y)));
    knob.style.transform='translate('+x*k+'px,'+y*k+'px)';
    [-x,x,-y,y].forEach((v,i)=>v>10?held.add(keys[i]):held.delete(keys[i]));
  }
  track(pad,steer,steer,()=>{knob.style.transform='';keys.forEach(k=>held.delete(k));});
  let x=0,y=0;
  track(canvas,e=>{x=e.clientX;y=e.clientY;},e=>{
    look(e.clientX-x,e.clientY-y);
    x=e.clientX;y=e.clientY;
  },()=>{});
  track(panel.querySelector('#shoot'),()=>trigger(true),()=>{},()=>trigger(false));
  panel.querySelector('#hop').onclick=jump;
  panel.querySelector('#config').onclick=pause;
}
