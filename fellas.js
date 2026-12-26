// The Flip Fella characters (Pebble, Bean, Drip) as SVG, in any colour.
const COLOURS=[['#4b57ff','#2329a8'],['#ff4f9a','#a81f5d'],['#38c6f4','#1579a0'],['#ffc93c','#b07d00'],['#a98bff','#6a4bc9'],['#ff5a36','#a82c12'],['#5fd66a','#2b8a37'],['#f3f0e8','#a39e90'],['#ff9ed2','#c25a94'],['#2fd6b5','#12806b']];
const SHAPES=['pebble','bean','drip'];
function fella(shape,col,mood){
  mood=mood||'idle';const [c,d]=COLOURS[col%COLOURS.length],I='#0b0b12';
  const body={pebble:'M100 22C146 20 176 54 174 100C172 146 140 176 98 174C54 172 24 142 26 98C28 56 58 24 100 22Z',drip:'M100 14C100 14 160 86 160 128A60 60 0 0 1 40 128C40 86 100 14 100 14Z'}[shape];
  const b=shape==='bean'
    ?`<ellipse cx="108" cy="100" rx="58" ry="72" transform="rotate(-10 108 100)" fill="none" stroke="${d}" stroke-width="5"/><ellipse cx="100" cy="92" rx="58" ry="72" transform="rotate(-10 100 92)" fill="${c}"/>`
    :(shape==='pebble'?`<path d="${body}" fill="${d}" transform="translate(7 9)"/>`:'')+`<path d="${body}" fill="${c}"/>`;
  const eyes={pebble:[[78,80,18],[122,80,18]],bean:[[82,84,14],[118,80,14]],drip:[[100,116,26]]}[shape],m={pebble:[100,120],bean:[102,118],drip:[100,160]}[shape];
  const st=`fill="none" stroke="${I}" stroke-width="6.5" stroke-linecap="round"`;
  let e='';
  for(const [x,y,r] of eyes){
    if(mood==='happy'||mood==='cheer')e+=`<path d="M${x-r*.9} ${y+6}Q${x} ${y-r*.9} ${x+r*.9} ${y+6}" ${st}/>`;
    else if(mood==='sleepy')e+=`<path d="M${x-r*.9} ${y+4}Q${x} ${y+12} ${x+r*.9} ${y+4}" ${st}/>`;
    else{const k=mood==='worried'?.28:.5;e+=`<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle class="pupil" cx="${x}" cy="${y+(mood==='worried'?5:0)}" r="${r*k}" fill="${I}"/>`}
  }
  if(mood==='worried')e+=eyes.length>1?`<path d="M62 60L88 52M138 60L112 52" ${st}/>`:`<path d="M78 82Q100 70 122 82" ${st}/>`;
  const [x,y]=m,s=shape==='drip'?.7:1;
  const mo={idle:`<path d="M${x-12*s} ${y-4}Q${x} ${y+7*s} ${x+12*s} ${y-4}" ${st}/>`,
    happy:`<path d="M${x-16*s} ${y-12*s}H${x+16*s}Q${x+14*s} ${y+14*s} ${x} ${y+14*s}Q${x-14*s} ${y+14*s} ${x-16*s} ${y-12*s}Z" fill="${I}"/><ellipse cx="${x}" cy="${y+8*s}" rx="${8*s}" ry="${5*s}" fill="#ff6b8a"/>`,
    worried:`<path d="M${x-14*s} ${y+6*s}Q${x-7*s} ${y-3*s} ${x} ${y+6*s}T${x+14*s} ${y+6*s}" ${st}/>`,sleepy:`<path d="M${x-6} ${y}h12" ${st}/>`};
  mo.cheer=mo.happy;
  return `<svg class="fella ${mood}" viewBox="0 0 200 200" aria-hidden="true">${b}<g class="face">${e}${mo[mood]}</g></svg>`;
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Strokes: [{c:colourIndex,w:width,p:[x,y,x,y...]}] in a 400 x 400 box
const INKS=['#0b0b12','#ff5a36','#4b57ff','#ffc93c'];
function strokesSVG(st){return `<svg viewBox="0 0 400 400"><rect width="400" height="400" fill="#f3f0e8"/>`+(Array.isArray(st)?st:[]).slice(0,400).map(s=>{
  const p=(s.p||[]).map(Number).filter(isFinite);if(p.length<2)return'';let d=`M${p[0]} ${p[1]}`;if(p.length===2)d+='h.1';for(let i=2;i+1<p.length;i+=2)d+=`L${p[i]} ${p[i+1]}`;
  return `<path d="${d}" fill="none" stroke="${INKS[s.c|0]||INKS[0]}" stroke-width="${Math.min(30,Math.max(2,+s.w||6))}" stroke-linecap="round" stroke-linejoin="round"/>`}).join('')+'</svg>'}
