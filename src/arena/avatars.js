import * as T from 'three';
import {makeOperator} from '../rpg/operator.js';
import {joint,part,PI} from '../rpg/parts.js';
export const colors=['#ff621f','#0ee3cd','#448dff','#fd4381','#fcd246','#c097ff'];
const dark=0x1b2636, white=0xfff1d7, accent=0xff5716;
const light=new T.Color(.28,2.2,3);

function headgear(head,model) {
  if(model===1) {
    part(head,({box,cyl,tube})=>{
      box(dark,0,0,.01,.424,.372,.422,.074);
      box(accent,0,.092,0,.453,.234,.434,.06);
      box(0x0a1825,0,.022,-.041,.429,.183,.413,.056);
      for(const s of [-1,1]) {
        cyl(accent,s*.172,.252,.044,.012,.117,.241,4,.02,PI/4,-s*.21);
        cyl(dark,s*.17,.259,-.011,.008,.074,.184,4,.21,PI/4,-s*.21);
        box(light,s*.087,.018,-.25,.127,.035,.02,.009,0,0,s*.24);
        box(white,s*.168,-.079,-.168,.128,.105,.101,.026,0,s*.34,s*.4);
        tube(dark,-.004,.071,.071,.151,s*.202,-.029);
      }
      box(white,0,-.119,-.202,.203,.108,.126,.038,.29);
      box(dark,0,-.082,-.269,.075,.041,.035,.011);
    });
  } else if(model===2){
    part(head,({box,tube,cyl})=>{
      box(white,0,.012,0,.455,.412,.427,.099);
      box(dark,0,-.035,-.045,.451,.268,.42,.095);
      tube(0x080e1c,-.207,.157,.17,.138,0,.008);
      tube(accent,-.28,.135,.136,.035,0,.008);
      tube(0x143146,-.298,.109,.11,.021,0,.008);
      tube(light,-.31,.075,.093,.029,0,.008);
      box(accent,0,.175,.006,.145,.098,.436,.032);
      for(const s of [-1,1]){
        cyl(dark,s*.237,0,.046,.119,.119,.104,10,0,0,PI/2);
        cyl(accent,s*.279,0,.046,.082,.082,.038,10,0,0,PI/2);
        box(dark,s*.094,.123,.212,.078,.055,.047);
        box(light,s*.094,.123,.237,.045,.021,.008);
      }
    });
  }
}
function suit(body,style) {
  if(style===1)part(body,({box,cyl})=>{
    cyl(accent,0,.483,0,.25,.331,.171,10);
    for(const s of [-1,1]){
      box(accent,s*.21,.25,.302,.21,.64,.073,.028,.22,0,s*.2);
      box(white,s*.25,.091,.387,.187,.049,.043,0,.22,0,s*.2);
      box(dark,s*.201,.411,-.2,.064,.221,.085,.016,0,0,s*.51);
    }
  });
  if(style===2)part(body,({box,cyl})=>{
    box(white,0,.359,-.221,.408,.217,.114,.04,-.065);
    box(accent,0,.36,-.283,.264,.07,.024,.008);
    for(const s of [-1,1]){
      box(white,s*.28,.482,.021,.218,.196,.362,.058,0,0,-s*.19);
      cyl(white,s*.233,.317,.26,.093,.093,.48);
      cyl(accent,s*.233,.36,.26,.096,.096,.221);
      box(dark,s*.232,.135,.251,.163,.076,.196,.015);
    }
  });
}
export function avatar(scene,style){
  const group=joint(scene), pivot=joint(group), rig=makeOperator(pivot);
  group.add(rig.shade);
  rig.root.position.y=-.88;
  const [model,color,clothing]=style;
  if(model) {
    for(const obj of [...rig.head.children]) {obj.geometry.dispose();rig.head.remove(obj);}
    headgear(rig.head,model);
  }
  suit(rig.body,clothing);
  const original=new T.Color(accent), picked=new T.Color(colors[color]);
  const shade=new T.Color(0x394d64), cloth=new T.Color([0x3b5268,0x385d5a,0x7b8995][clothing]);
  const rgb=new T.Color();
  rig.root.traverse(node=>{
    const attr=node.geometry?.attributes.color;
    if(!attr)return;
    for(let j=0;j<attr.count;j++) {
      rgb.fromBufferAttribute(attr,j);
      if(Math.abs(rgb.r-original.r)+Math.abs(rgb.g-original.g)+Math.abs(rgb.b-original.b)<.003)attr.setXYZ(j,picked.r,picked.g,picked.b);
      if(Math.abs(rgb.r-shade.r)+Math.abs(rgb.g-shade.g)+Math.abs(rgb.b-shade.b)<.003)attr.setXYZ(j,cloth.r,cloth.g,cloth.b);
    }
  });
  let run=0,air=0,sprint=0,crouch=0,roll=0,rolling=false;
  function animate(time,dt,pitch,flags,reload,kick,menu=false,strafe=0,reverse=false){
    const smooth=(v,to)=>T.MathUtils.damp(v,to?1:0,14,dt);
    if((flags&8)&&!rolling)roll=.00001;
    rolling=!!(flags&8);
    if(roll){roll+=dt/.62;if(roll>=1)roll=0;}
    run=smooth(run,flags&1);
    air=smooth(air,flags&2);
    crouch=smooth(crouch,flags&4);
    sprint=smooth(sprint,flags&16);
    pivot.position.y=.88-.17*Math.sin(PI*roll);
    pivot.rotation.x=-2*PI*roll;
    rig.pose(time,dt,pitch,run,air,reload,kick,menu,0,{roll,crouch,sprint,lateral:strafe,direction:reverse?-1:1,animated:true});
    rig.shade.position.set(0,.023,0);
  }
  function dispose(){
    group.removeFromParent();
    rig.root.traverse(n=>n.geometry?.dispose());
    rig.shade.material.dispose();
  }
  return {group,animate,dispose,style:style.join(),muzzle:rig.muzzle,pivot};
}
