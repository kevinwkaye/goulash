/* The phone. Shows whatever screen the telly sends and sends answers back until the telly says it's got them. */
class Phone{
  constructor(el,net,pid,o){Object.assign(this,{el,net,pid,o:o||{},v:null,last:0,n:0});net.onMsg(m=>this.hear(m));this.send({t:'hi'});
    this.beat=setInterval(()=>{this.send({t:'hi'});if(this.out)this.send(this.out);if(Date.now()-this.last>12000)this.lost()},3000);
    this.wake=()=>{if(!document.hidden){net.wake();setTimeout(()=>this.send({t:'hi'}),400);this.lock()}};document.addEventListener('visibilitychange',this.wake)}
  stop(){clearInterval(this.beat);document.removeEventListener('visibilitychange',this.wake)}
  lock(){try{navigator.wakeLock&&navigator.wakeLock.request('screen').catch(()=>{})}catch(e){}}
  send(m){this.net.send('tv',{pid:this.pid,...m})}
  lost(){const b=this.el.querySelector('.lost');if(b)b.hidden=false;else if(!this.v)this.page('<div class="mid"><h1>Can\u2019t find the telly</h1><p>Check the code, and that the telly is showing the lobby. I\u2019ll keep trying.</p><a class="btn" href="./" id="back">Try another code</a></div>');this.net.wake()}
  hear(m){this.last=Date.now();const b=this.el.querySelector('.lost');if(b)b.hidden=true;const o=this.v;
    if(o&&o.sid===m.sid&&m.v<o.v)return;if(o&&o.type==='join'&&m.type==='join'&&!m.err&&JSON.stringify(o.names)===JSON.stringify(m.names))return;const same=o&&o.sid===m.sid&&o.v===m.v;
    if(same&&m.flush&&!m.got&&!this.flushed){this.flushed=true;this.v=m;return this.submit(true)}
    if(same&&m.err&&m.errn===this.n&&!m.got&&this.out){this.out=null;this.v=m;const e=this.el.querySelector('.err');if(e)e.textContent=m.err;this.el.querySelectorAll('button.sub,.opts button').forEach(b=>b.disabled=false);return}
    const chg=!same||o.got!==m.got||o.vip!==m.vip||o.isPaused!==m.isPaused||o.phase!==m.phase;
    this.v=m;if(!same){this.out=null;this.flushed=false;this.draft=null}if(m.got)this.out=null;
    // never redraw a screen someone is typing or drawing on
    if(same&&!m.got&&(m.type==='text'||m.type==='draw'||m.type==='join'||m.type==='choose'))return;
    if(chg)this.render(!same)}
  answer(val){this.n++;this.out={t:'ans',v:this.v.v,n:this.n,val};this.send(this.out);if(navigator.vibrate)try{navigator.vibrate(15)}catch(e){}}
  submit(auto){const t=this.v.type;if(t==='text')this.answer([...this.el.querySelectorAll('textarea')].map(i=>i.value));else if(t==='draw')this.answer(this.strokes||[]);if(!auto){this.el.querySelectorAll('button.sub').forEach(b=>b.disabled=true);const e=this.el.querySelector('.err');if(e)e.textContent=''}}
  page(h){this.el.innerHTML=`<div class="phone">${h}<p class="lost" hidden>Lost the telly. Trying again.</p></div>`}
  bar(){const m=this.v.me;return m?`<header class="top">${fella(m.shape,m.col)}<b>${esc(m.name)}</b><em>${m.score}</em></header>`:''}
  vipBar(){return this.v.vip&&this.v.phase==='game'?`<div class="ladle"><button data-c="pause">${this.v.isPaused?'Carry on':'Pause'}</button><button data-c="skip">Skip</button></div>`:''}
  render(fresh){const v=this.v,el=this.el;el.style.setProperty('--bg',v.bg||'#050505');el.style.setProperty('--on',v.ink||'#f3f0e8');
    const type=v.got?'wait':v.type;
    if(type==='join'){const typed=el.querySelector('#nm')?.value||'',s=this.shape||(this.shape=SHAPES[Math.random()*3|0]);
      this.page(`<div class="mid"><h1>Who are you?</h1><p class="err">${esc(v.err||'')}</p><div class="names">${v.names.map(n=>`<button data-g="${esc(n.id)}" ${n.taken?'disabled':''}>${esc(n.name)}</button>`).join('')}</div><form class="other"><label for="nm">Someone else</label><div><input id="nm" maxlength="12" autocomplete="off" placeholder="Your name"><button>Go</button></div></form></div>`);
      el.querySelector('#nm').value=typed;const go=x=>{this.lock();this.send({t:'join',shape:s,...x})};el.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>go({gid:b.dataset.g}));el.querySelector('form').onsubmit=e=>{e.preventDefault();const n=el.querySelector('input').value.trim();if(n)go({name:n})}}
    else if(type==='pass'){this.page(`<div class="mid"><h1>The telly\u2019s locked</h1><p>Type the password and it\u2019ll remember it.</p><form class="other"><label for="pw">Password</label><div><input id="pw" autocomplete="off" autocapitalize="none" spellcheck="false"><button>Go</button></div></form><p class="err">${esc(v.err||'')}</p></div>`);
      el.querySelector('form').onsubmit=e=>{e.preventDefault();const w=el.querySelector('#pw').value;if(w.trim()){el.querySelector('.err').textContent='Checking';this.send({t:'pw',pw:w})}}}
    else if(type==='lobby'){this.page(`<div class="mid"><div class="me">${fella(v.me.shape,v.me.col,'happy')}</div><h1>${esc(v.me.name)}</h1><div class="pair"><button id="shape">Change fella</button><button id="col">Change colour</button></div>${v.vip?`<p>You\u2019ve got the ladle. Wait until everyone\u2019s in.</p><button class="btn" data-len="full">Start the full goulash<small>${this.o.demo?'All six rounds, cut short':'Six rounds, about 40 minutes'}</small></button><button class="btn two" data-len="small">Start a small bowl<small>${this.o.demo?'Four rounds, cut short':'Four rounds, about 25 minutes'}</small></button>`:'<p>You\u2019re in the pot. Watch the telly.</p>'}</div>`);
      el.querySelector('#shape').onclick=()=>this.send({t:'look',shape:SHAPES[(SHAPES.indexOf(v.me.shape)+1)%3]});el.querySelector('#col').onclick=()=>this.send({t:'look',col:1});el.querySelectorAll('[data-len]').forEach(b=>b.onclick=()=>{this.lock();this.send({t:'cmd',c:'start',len:b.dataset.len})})}
    else if(type==='choose'){this.page(`${this.bar()}<div class="body"><h2>${esc(v.q)}</h2><p class="err"></p><div class="opts ${v.opts.every(o=>o.label.length<15)?'two':''}">${v.opts.map((o,i)=>`<button data-i="${i}">${esc(o.label)}</button>`).join('')}</div></div>`);
      el.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{el.querySelectorAll('.opts button').forEach(x=>{x.disabled=true;x.classList.toggle('on',x===b)});this.answer(v.opts[+b.dataset.i].id)})}
    else if(type==='text'){this.page(`${this.bar()}<form class="body">${v.items.map((it,i)=>`<label for="t${i}">${esc(it.q).replace('____','<u></u>')}</label><textarea id="t${i}" rows="2" maxlength="${it.max|0}" placeholder="${esc(it.ph||'')}" autocapitalize="sentences" enterkeyhint="${i<v.items.length-1?'next':'send'}"></textarea>`).join('')}<p class="err"></p><button class="btn sub">Send it</button></form>`);
      const T=[...el.querySelectorAll('textarea')];T.forEach((t,i)=>t.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();T[i+1]?T[i+1].focus():this.submit()}});el.querySelector('form').onsubmit=e=>{e.preventDefault();this.submit()}}
    else if(type==='draw')this.canvas(v);
    else if(type==='end'){const l=v.rank===v.of;this.page(`<div class="mid"><div class="me">${fella(v.me.shape,v.me.col,v.rank===1?'cheer':l?'worried':'happy')}</div><h1>${v.rank===1?'You won':l?'You\u2019re washing up':'You came '+['','first','second','third'][v.rank]||''}${v.rank>3&&!l?'number '+v.rank:''}</h1><p>${v.me.score} points</p>${v.vip?'<button class="btn" data-c="again">Back to the lobby</button>':''}${this.eggB()}</div>`);this.wire()}
    else{this.page(`${this.bar()}<div class="mid"><h1>${esc(v.got?'Sent. Too late now.':v.msg||'Watch the telly')}</h1>${this.eggB()}</div>${this.vipBar()}`);this.wire()}
    if(fresh&&!v.got&&['choose','text','draw'].includes(type)&&navigator.vibrate)try{navigator.vibrate([30,40,30])}catch(e){}
  }
  eggB(){return `<button class="egg" aria-label="Throw an egg at the telly"><svg viewBox="0 0 100 120"><path d="M50 6C76 6 94 48 94 74A44 42 0 0 1 6 74C6 48 24 6 50 6Z" fill="#f3f0e8"/><path d="M26 52Q32 32 44 24" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg><span>Throw an egg</span></button>`}
  wire(){const e=this.el.querySelector('.egg');if(e)e.onclick=()=>{if(e.disabled)return;this.send({t:'egg'});e.disabled=true;setTimeout(()=>e.disabled=false,2700)};this.el.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>this.send({t:'cmd',c:b.dataset.c}))}
  canvas(v){this.strokes=[];let ink=0,w=7;
    this.page(`${this.bar()}<div class="body dr"><h2>${esc(v.q)}</h2><div class="pad"><canvas width="800" height="800" aria-label="Drawing pad"></canvas></div><div class="tools">${INKS.map((c,i)=>`<button class="ink ${i?'':'on'}" data-k="${i}" style="--c:${c}" aria-label="${['Black','Red','Blue','Yellow'][i]}"></button>`).join('')}<button id="fat">Thick</button><button id="undo">Undo</button></div><p class="err"></p><button class="btn sub">Hang it up</button></div>`);
    const c=this.el.querySelector('canvas'),x=c.getContext('2d'),S=this.strokes;x.lineCap=x.lineJoin='round';
    const line=s=>{x.strokeStyle=INKS[s.c];x.lineWidth=s.w*2;x.beginPath();x.moveTo(s.p[0]*2,s.p[1]*2);for(let i=2;i<s.p.length;i+=2)x.lineTo(s.p[i]*2,s.p[i+1]*2);if(s.p.length===2)x.lineTo(s.p[0]*2+.1,s.p[1]*2);x.stroke()};
    const all=()=>{x.fillStyle='#f3f0e8';x.fillRect(0,0,800,800);S.forEach(line)};all();let cur=null;
    const at=e=>{const r=c.getBoundingClientRect();return[Math.round((e.clientX-r.left)/r.width*400),Math.round((e.clientY-r.top)/r.height*400)]};
    c.onpointerdown=e=>{e.preventDefault();c.setPointerCapture(e.pointerId);if(S.length>=300)return;cur={c:ink,w,p:at(e)};S.push(cur);line(cur)};
    c.onpointermove=e=>{if(!cur)return;for(const q of e.getCoalescedEvents?e.getCoalescedEvents().concat(e):[e]){const [a,b]=at(q),n=cur.p.length;if(Math.hypot(a-cur.p[n-2],b-cur.p[n-1])>=3)cur.p.push(a,b)}line(cur)};
    c.onpointerup=c.onpointercancel=()=>{cur=null};
    this.el.querySelectorAll('.ink').forEach(b=>b.onclick=()=>{ink=+b.dataset.k;this.el.querySelectorAll('.ink').forEach(y=>y.classList.toggle('on',y===b))});
    const f=this.el.querySelector('#fat');f.onclick=()=>{w=w===7?20:7;f.classList.toggle('on',w===20)};this.el.querySelector('#undo').onclick=()=>{S.pop();all()};this.el.querySelector('.sub').onclick=()=>this.submit()}
}
