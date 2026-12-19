import * as T from 'three';
import { V, PI, joint, part, shadow } from './parts.js';

const ink = 0x101928, black = 0x090f18, carbon = 0x243143, slate = 0x394d64, steel = 0x63768a;
const bone = 0xf3ead2, orange = 0xff5716, amber = 0xffab16, olive = 0x7d8c48, brass = 0xe5ac4b;
const signal = new T.Color(0.08, 2.1, 3.8);
const sides = [-1, 1];

function helmet(head) {
  part(head, ({ box, cyl, tube, add }) => {
    // Sealed helmet, rear battery and a recessed breathing mask.
    box(ink, 0, 0, .003, .36, .385, .355, .11);
    box(carbon, 0, .068, .02, .413, .304, .436, .11);
    box(orange, 0, .122, .018, .414, .216, .46, .083, -.06);
    box(bone, 0, .142, .019, .085, .193, .471, .025, -.06);
    box(ink, 0, .111, .02, .033, .263, .48, .012, -.06);
    box(black, 0, .09, -.193, .39, .045, .14, .02, -.1);
    box(orange, 0, .115, -.192, .394, .044, .153, .02, -.1);
    box(ink, 0, .022, .211, .27, .113, .073, .025);
    box(steel, 0, .025, .25, .178, .052, .012, .005);
    box(signal, 0, .025, .257, .123, .017, .005);
    box(slate, 0, -.11, -.143, .252, .151, .178, .044, .18);
    box(ink, 0, -.107, -.219, .156, .116, .058, .022, .25);
    for (let j = 0; j < 4; j++) box(black, 0, -.08 - j * .02, -.254 + j * .005, .121 - j*.01, .01, .008);
    for (const s of sides) {
      box(carbon, s*.18, -.029, .012, .072, .197, .165, .026, -.18);
      cyl(ink, s*.216, -.032, .01, .088, .088, .055, 12, 0, 0, PI/2);
      cyl(orange, s*.246, -.032, .01, .069, .069, .016, 12, 0, 0, PI/2);
      cyl(ink, s*.255, -.032, .01, .05, .05, .017, 12, 0, 0, PI/2);
      cyl(steel, s*.264, -.032, .01, .028, .028, .008, 6, 0, 0, PI/2);
      tube(ink, -.19, .053, .063, .079, s*.118, -.121, 8);
      tube(amber, -.232, .042, .042, .02, s*.118, -.121, 8);
      tube(black, -.244, .03, .03, .009, s*.118, -.121, 8);
      box(ink, .143*s, .115, .206, .039, .025, .065, .004);
    }
    // Wraparound, faceted mirrored shield. Each row has a different reflection.
    const profile = [[.093, .222, ink], [.063, .237, 0x328ba6], [.041, .241, 0x63deeb],
      [.019, .245, 0x14618a], [-.044, .235, 0x082a47], [-.068, .214, 0x05162b], [-.081,.192,ink]];
    for (let i=0; i<profile.length-1; i++) {
      const [y,r,c] = profile[i], [yy,rr] = profile[i+1];
      const g = new T.CylinderGeometry(r, rr, y-yy, 12, 1, true, PI-.98, 1.96);
      add(g, c, 0, (y+yy)/2, -.009);
    }
    cyl(ink, -.206,.108,.068,.007,.011,.25,8,-.15);
    cyl(amber,-.206,.235,.048,.009,.009,.027,8);
  });
}

function armor(body) {
  part(body, ({ box, cyl, tube }) => {
    box(ink, 0, .275, 0, .43, .53, .304, .077);
    box(carbon, 0, .404, .008, .522, .304, .325, .069);
    box(slate, 0, .357, -.137, .416, .324, .139, .038, -.077);
    box(orange, 0, .415, -.213, .291, .11, .029, .017, -.077);
    box(ink, 0, .417, -.232,.132,.052,.012,.005);
    for (let i=-1; i<=1; i++) box(bone, i*.031, .418,-.24,.014,.033,.005,0,0,0,-.35);
    for (const s of sides) {
      box(ink, s*.171, .39, -.175, .076, .37, .084, .02, -.15, 0, s*.115);
      box(steel, s*.173, .366, -.222, .082, .053, .02, .006);
      box(ink, s*.173,.372,-.234,.063,.019,.009);
      for(let j=0;j<2;j++) {
        const x=s*(.056+.109*j);
        box(carbon, x,.208,-.208,.103,.174,.077,.016);
        box(slate, x,.243,-.247,.104,.08,.028,.012);
        box(ink, x,.2,-.264,.025,.086,.013);
        box(brass, x,.207,-.272,.027,.02,.005);
      }
      box(black,s*.249,.251,.019,.03,.185,.26,.012);
      for(let j=0;j<3;j++) box(slate,s*.259,.18+j*.06,.019,.023,.031,.241);
    }
    // High collar and scarf.
    cyl(ink,0,.553,0,.131,.142,.158);
    cyl(orange,0,.538,0,.218,.251,.095,10,.12,0,.1);
    cyl(0xc3370b,0,.576,-.01,.202,.234,.065,10,-.1,0,-.09);
    cyl(orange,0,.608,.003,.179,.211,.054,10,.03,0,.13);
    // Rear armour with chevrons, emergency canister and webbing.
    box(ink, 0,.324,.186,.42,.457,.174,.047);
    box(slate, 0,.348,.247,.367,.392,.12,.042);
    box(carbon, 0,.363,.299,.29,.307,.063,.025);
    box(ink, 0,.35,.33,.208,.179,.015,.009);
    for(const s of sides) {
      box(black,s*.159,.351,.287,.043,.347,.045,.012);
      box(orange,s*.159,.417,.313,.043,.125,.014,.006);
      box(steel,s*.159,.326,.316,.051,.043,.017,.005);
      for(let j=0;j<2;j++) box(j ? amber : bone, s*.04,.33+j*.054,.341,.095,.026,.007,0,0,0,-s*.47);
      box(ink,s*.077,.194,.305,.129,.072,.037,.009);
    }
    cyl(ink,-.248,.318,.194,.071,.071,.297);
    cyl(orange,-.248,.336,.194,.062,.062,.303);
    for(const y of [.22,.37,.453]) cyl(ink,-.248,y,.194,.072,.072,.032);
    cyl(steel,-.248,.494,.194,.038,.045,.025);
    tube(signal,.298,.016,.016,.023,-.248,.314);
  });
}

export function launcher(gun) {
  part(gun, ({ box, tube }) => {
    tube(ink, 0, .077, .077, 1.46);
    tube(olive,.264,.087,.087,.64);
    tube(0x9f4e25,-.039,.091,.091,.46);
    for(let i=0;i<12;i++) {
      const a=i*PI/6;
      box(0x67371e,Math.sin(a)*.09,Math.cos(a)*.09,-.04,.013,.008,.452,0,0,0,-a);
    }
    for(const z of [-.28,.176,.48,.55]) tube(ink,z,.099,.099,.043);
    tube(steel,.51,.094,.094,.026);
    tube(olive,-.496,.087,.087,.39);
    for(const z of [-.716,-.658,-.431,-.378,-.328]) tube(carbon,z,.095,.095,.03);
    tube(amber,-.689,.096,.096,.022);
    tube(carbon,.688,.078,.144,.23);
    tube(orange,.736,.117,.13,.042);
    tube(ink,.812,.151,.151,.05);
    tube(steel,.84,.143,.143,.012);
    tube(black,.849,.122,.122,.011);
    tube(0x402c26,.856,.072,.072,.01);
    tube(black,.862,.061,.061,.007);
    box(ink,0,-.104,-.355,.092,.074,.272,.015);
    for (const z of [-.261,-.542]) {
      box(black,0,-.169,z,.062,.207,.068,.013,-.13);
      box(steel,0,-.263,z+.012,.07,.027,.078,.008);
    }
    // Range sight and front post.
    box(ink,-.069,.071,-.314,.069,.094,.116,.01);
    tube(carbon,-.301,.052,.052,.194,-.073,.134);
    tube(black,-.209,.062,.062,.063,-.073,.134);
    tube(signal,-.174,.039,.039,.008,-.073,.134);
    box(carbon,0,.136,-.651,.019,.124,.029);
    box(amber,0,.196,-.651,.022,.024,.032);
  });
  return part(gun, ({ tube }) => {
    tube(ink,-.796,.062,.062,.142);
    tube(olive,-.972,.129,.063,.224);
    tube(amber,-1.084,.131,.131,.042);
    tube(0x99ae54,-1.237,.038,.13,.266);
    tube(orange,-1.378,.029,.041,.052);
    tube(ink,-1.407,.022,.029,.025);
  });
}

const down = new V(0,-1,0);
function arm(body,s) {
  const upper = part(body, ({box,cyl}) => {
    cyl(carbon,0,-.5,0,.102,.075,1);
    box(slate,s*.019,-.205,0,.226,.512,.245,.07);
    box(orange,s*.031,-.153,0,.228,.342,.249,.057);
    box(ink,s*.142,-.2,0,.016,.241,.146,.008);
    for(let i=-1;i<=1;i++) box(bone,s*.152,-.194,i*.033,.008,.133,.017,0,-.42);
    cyl(ink,0,-.58,0,.096,.09,.075);
  });
  const lower = part(body, ({box,cyl}) => {
    cyl(ink,0,-.5,0,.086,.064,1);
    box(slate,0,-.418,0,.164,.662,.179,.038);
    box(carbon,0,-.415,0,.17,.369,.185,.025);
    cyl(orange,0,-.803,0,.083,.083,.129);
    cyl(black,0,-.902,0,.076,.073,.09);
    box(carbon,0,0,.031,.159,.315,.153,.042);
  });
  const hand = part(body, ({box}) => {
    box(ink,0,0,0,.128,.147,.113,.032);
    for(let i=0;i<4;i++) box(carbon,-s*.012,.045-i*.031,-.04,.106,.027,.063,.01);
    box(ink,-s*.041,.04,.009,.063,.077,.118,.022,.42);
  });
  const a = new V(s*.261,.464,0), e = new V(), direction = new V();
  function align(mesh, start, end) {
    mesh.position.copy(start);
    mesh.scale.y = direction.subVectors(end,start).length();
    mesh.quaternion.setFromUnitVectors(down,direction.normalize());
  }
  return (gun,feed=0) => {
    hand.position.set(0,-.18,s===1 ? -.258 : -.542).applyQuaternion(gun.quaternion).add(gun.position);
    if(s<0 && feed>0) {
      hand.position.x-=.34*Math.sin(feed*PI);
      hand.position.z-=.29*feed;
      hand.position.y+=.18*feed-.21*Math.sin(PI*feed);
    }
    e.lerpVectors(a,hand.position,.47);
    e.x += s*.141;
    e.y -= s===1 ? .262 : .21;
    e.z += s===1 ? .097 : -.079;
    align(upper,a,e);
    align(lower,e,hand.position);
    hand.quaternion.copy(gun.quaternion);
  };
}

function leg(root, s) {
  const hip=joint(root,.144*s,.892,0);
  const knee=joint(hip,0,-.406,0);
  const foot=joint(knee,0,-.393,0);
  part(hip, ({cyl,box})=>{
    cyl(carbon,0,-.186,0,.138,.107,.41);
    box(slate,0,-.201,-.047,.209,.296,.168,.045,-.09);
    box(ink,s*.102,-.169,.023,.113,.223,.212,.023);
    box(carbon,s*.132,-.16,.025,.084,.193,.184,.017);
    box(steel,s*.169,-.128,.022,.024,.077,.169,.008);
    cyl(ink,0,-.293,0,.132,.126,.054);
  });
  part(knee, ({cyl,box})=>{
    cyl(ink,0,-.186,0,.115,.074,.395);
    box(slate,0,-.176,-.021,.188,.247,.173,.039,-.105);
    box(carbon,0,-.006,-.064,.21,.191,.19,.049);
    box(steel,0,-.003,-.151,.17,.149,.059,.027);
    cyl(orange,0,-.258,0,.106,.1,.046);
    cyl(carbon,0,-.308,0,.101,.093,.048);
  });
  part(foot, ({box})=>{
    box(ink,0,.021,-.028,.207,.174,.303,.049);
    box(carbon,0,-.006,-.113,.22,.121,.192,.036);
    box(black,0,-.062,-.049,.226,.066,.342,.017);
    box(steel,0,-.023,.112,.154,.064,.033,.008);
  });
  return (cycle, run, air, crouch=0, sprint=0, lateral=0) => {
    const a = cycle + (s<0 ? PI : 0);
    hip.rotation.z = .094*s;
    hip.rotation.x = .17+.103*s + run*(.22+.64*Math.cos(a)) + air*(s<0 ? .92 : .14);
    knee.rotation.x = -.295 - run*(.077+Math.max(0,Math.sin(a))*.87) - air*(s<0 ? .6 : .82);
    hip.rotation.x+=crouch*.78 + sprint*(.16+.18*Math.cos(a));
    hip.rotation.z+=lateral*.36*Math.cos(a);
    knee.rotation.x-=crouch*1.42+sprint*(.18+.28*Math.max(0,Math.sin(a)));
    hip.position.y=.892-crouch*.285;
    foot.rotation.x = -hip.rotation.x-knee.rotation.x-.19*air;
  };
}

export function makeOperator(scene) {
  const root=joint(scene);
  const body=joint(root,0,.895,0);
  const head=joint(body,-.034,.792,-.003);
  const gun=joint(body,.285,.642,0);
  const muzzle=joint(gun,0,0,-.76);
  const shade=shadow(scene,1.5,.96,.63);
  armor(body);
  helmet(head);
  const rocket=launcher(gun);
  const arms=sides.map(s=>arm(body,s));
  const legs=sides.map(s=>leg(root,s));
  part(body,({box})=>{
    box(ink,0,.017,0,.481,.214,.33,.057);
    box(black,0,.079,0,.52,.1,.359,.019);
    box(steel,0,.079,-.183,.147,.081,.023,.008);
    for(const s of sides) {
      box(slate,s*.205,.062,.157,.146,.151,.111,.015);
      box(carbon,s*.206,.088,.204,.148,.072,.041,.007);
      box(ink,s*.255,.051,-.087,.11,.15,.136,.015);
    }
  });
  let cycle=0;
  function pose(t,dt,pitch,run,air,reload,kick,menu,ground,action={}) {
    const {crouch=0,sprint=0,lateral=0,direction=1,roll=0}=action;
    const tuck=Math.sin(roll*PI);
    const bend=Math.min(1,crouch+tuck);
    const breathe=Math.sin(t*2.29);
    cycle += run * dt * (10.2+4.6*sprint)*direction;
    const bob = .009*breathe+run*.027*Math.cos(cycle*2);
    body.position.y=.894+bob-.047*air-.285*bend;
    body.rotation.set(-.056-.094*run+.052*kick-.24*bend-.139*sprint-.45*tuck, .108+run*.09*Math.sin(cycle), .016*breathe-.075*lateral);
    head.rotation.set(pitch*.49+.018*breathe, menu ? .47+.07*Math.sin(t*.9) : -.16, -.071);
    const dip=Math.sin(PI*reload);
    gun.rotation.set(pitch-body.rotation.x-.39*dip+.169*kick+.008*breathe-.25*sprint,-body.rotation.y-.28*tuck,.29*dip);
    gun.position.set(.296,.661+.014*dip,.086*kick);
    rocket.visible=reload<.27;
    rocket.position.z=-Math.min(1,reload/.27)*.29;
    for(const update of arms) update(gun,action.animated?Math.sin(PI*Math.min(1,reload*1.36)):0);
    for(const update of legs) update(cycle,run,air,bend,sprint,lateral);
    shade.position.set(root.position.x,ground+.021,root.position.z);
    shade.material.opacity=.59/(1+Math.max(0,root.position.y-ground));
  }
  return { root, muzzle, pose, body, head, gun, shade };
}
