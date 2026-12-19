// Short, locally synthesised effects. Create the audio graph only on a user gesture.
let ctx, output, noise;
export function unlock() {
  if(!window.AudioContext) return;
  if(!ctx) {
    ctx=new AudioContext();
    output=ctx.createGain();
    output.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
  }
  if(ctx.state==='suspended') ctx.resume().catch(()=>{});
}
export function enabled(on) {
  unlock();
  if(output) output.gain.value=on ? .76 : 0;
}

function note(freq,end,volume,duration,delay=0,type='sine') {
  if(!ctx || !output.gain.value) return;
  const t=ctx.currentTime+delay;
  const amp=ctx.createGain();
  const source=type==='noise' ? ctx.createBufferSource() : ctx.createOscillator();
  let filter;
  if(type==='noise') {
    source.buffer=noise;
    filter=ctx.createBiquadFilter();
    filter.type='lowpass';
    source.connect(filter).connect(amp);
  } else {
    source.type=type;
    source.connect(amp);
  }
  const pitch=(filter||source).frequency;
  pitch.setValueAtTime(freq,t);
  pitch.exponentialRampToValueAtTime(end,t+duration);
  amp.gain.setValueAtTime(.001,t);
  amp.gain.exponentialRampToValueAtTime(volume,t+.006);
  amp.gain.exponentialRampToValueAtTime(.0001,t+duration);
  amp.connect(output);
  source.start(t);
  source.stop(t+duration+.01);
}

export function click(){ note(640,920,.09,.09); }
export function ready(){
  note(2450,1180,.19,.076,0,'noise');
  note(621,413,.074,.11,.065,'triangle');
}
export function fire() {
  note(178,41,.49,.32);
  note(6700,362,.96,.38,0,'noise');
  note(1270,290,.62,.87,.045,'noise');
}
export function boom(distance) {
  const v=Math.min(1,22/(distance+2));
  note(116,25,.8*v,1.05);
  note(1820,118,2.1*v,1.38,0,'noise');
  note(525,56,1.64*v,1.69,.096,'noise');
}
export function score(combo){
  const f=630+Math.min(8,combo)*86;
  note(f,f*1.12,.106,.21,.07,'triangle');
  note(f*1.6,f*1.7,.08,.18,.148);
}
export function end() {
  [392,523,659,784].forEach((freq,i)=>note(freq,freq,.13,.59,i*.123,'triangle'));
}
