/* The telly. It runs the whole game; phones only show what it tells them to. */
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/\b(a|an|the)\b/g,'').replace(/\s+/g,'');
const clean=(s,n)=>String(s==null?'':s).replace(/\s+/g,' ').trim().slice(0,n);
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};

const ROUNDS={
  quotes:{title:'Chat Crimes',col:'#4b57ff',ink:'#fff',how:'Somebody typed this into the group. Work out who. Failing to recognise your own words costs you.'},
  facts:{title:'Porky Pies',col:'#ff4f9a',ink:'#0b0b12',how:'Fill the gap with a convincing lie, then find the truth. You get points for every mate you fool.'},
  quips:{title:'Quips and Chips',col:'#38c6f4',ink:'#0b0b12',how:'Two people, one prompt. Everyone else picks the better answer.'},
  draw:{title:'Crude Effigies',col:'#ffc93c',ink:'#0b0b12',how:'Draw who you\u2019re given. The better the likeness, the more points you both get.'},
  likely:{title:'Finger of Blame',col:'#a98bff',ink:'#0b0b12',how:'Point at the guilty party. You score when you\u2019re in the majority, so think like the mob.'},
  news:{title:'Front Page Forecast',col:'#ff5a36',ink:'#0b0b12',how:'Write next year\u2019s headline about a mate. Every vote is worth a thousand.'}
};
const MENUS={full:['quotes','facts','quips','draw','likely','news'],small:['quotes','quips','draw','news']};

class Sound{
  constructor(){this.on=true;this.voice=true}
  start(){try{this.c=this.c||new (window.AudioContext||window.webkitAudioContext)();this.c.resume()}catch(e){}}
  tone(f,t,d,type,g){const c=this.c;if(!c||!this.on)return;const o=c.createOscillator(),v=c.createGain();o.type=type||'triangle';o.frequency.value=f;v.gain.setValueAtTime(g||.12,c.currentTime+t);v.gain.exponentialRampToValueAtTime(.0008,c.currentTime+t+d);o.connect(v).connect(c.destination);o.start(c.currentTime+t);o.stop(c.currentTime+t+d)}
  noise(t,d,f,g){const c=this.c;if(!c||!this.on)return;const n=c.sampleRate*d|0,b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n);const s=c.createBufferSource(),q=c.createBiquadFilter(),v=c.createGain();s.buffer=b;q.type='bandpass';q.frequency.value=f;v.gain.value=g;s.connect(q).connect(v).connect(c.destination);s.start(c.currentTime+t)}
  clack(n){for(let i=0;i<(n||1);i++)this.noise(i*.045,.03,1800+Math.random()*900,.35)}
  pop(){this.tone(520,0,.09,'square',.05);this.tone(780,.06,.12,'square',.05)}
  good(){[523,659,784].forEach((f,i)=>this.tone(f,i*.08,.3))}
  bad(){this.tone(196,0,.25,'sawtooth',.06);this.tone(147,.18,.45,'sawtooth',.06)}
  tick(){this.noise(0,.02,2600,.25)}
  splat(){this.noise(0,.22,420,.8);this.tone(120,0,.15,'sine',.2)}
  fanfare(){[392,523,659,784,659,784,1046].forEach((f,i)=>this.tone(f,i*.13,.45,'square',.06))}
  intro(){[196,247,294,392].forEach((f,i)=>this.tone(f,i*.11,.4,'sawtooth',.05))}
  hush(){try{if(window.GoulashApp)GoulashApp.hush();else if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}}
  say(t){if(!this.on||!this.voice)return;if(window.GoulashApp){try{GoulashApp.say(t)}catch(e){}return}if(!window.speechSynthesis)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='en-GB';u.rate=.95;const v=speechSynthesis.getVoices().find(v=>/en[-_]GB/i.test(v.lang));if(v)u.voice=v;speechSynthesis.speak(u)}catch(e){}}
}

const flaps=(t,cls)=>`<span class="flaps ${cls||''}" role="text" aria-label="${esc(t)}">`+esc(t).split(' ').map(w=>`<span class="word" aria-hidden="true">${(w.match(/&[^;]+;|./gu)||[]).map(c=>`<i style="--i:${Math.random()*8|0}">${c}</i>`).join('')}</span>`).join('')+'</span>';

class Telly{
  constructor(el,net,pack,o){
    Object.assign(this,{el,net,pack,o:o||{},players:[],seq:Date.now()%1e9,sid:Math.random().toString(36).slice(2,8),phase:'lobby',rest:[],eggs:0});
    this.snd=new Sound();if(this.o.quiet)this.snd.on=false;
    el.innerHTML=`<div class="tv"><div class="screen"><main></main><div class="timer" hidden></div><footer></footer><div class="splats"></div><div class="paused" hidden>${flaps('Paused')}<p>Somebody needs a wee.</p></div><div class="midnight" hidden></div><p class="net" hidden></p></div></div>`;
    const $=s=>el.querySelector(s);this.main=$('main');this.foot=$('footer');this.timer=$('.timer');this.splats=$('.splats');this.screen=$('.screen');this.mid=$('.midnight');
    const fit=()=>{const r=el.firstChild.getBoundingClientRect(),k=Math.min(r.width/1600,r.height/900);this.screen.style.transform=`translate(-50%,-50%) scale(${k})`};
    this.ro=new ResizeObserver(fit);this.ro.observe(el.firstChild);fit();
    net.onMsg(m=>this.hear(m));net.stat=n=>{const p=$('.net');p.hidden=n>0;p.textContent='Lost the connection. Trying again. Check the wifi.'};
    this.beat=setInterval(()=>this.pulse(),2500);this.tick=setInterval(()=>this.clock(),200);
  }
  // ---- players and phones
  active(){return this.players.filter(p=>!p.away)}
  vip(){return this.active()[0]||this.players[0]}
  by(id){return this.players.find(p=>p.id===id)}
  show(p,view){p.view={...view,v:++this.seq};this.push(p)}
  showAll(f){for(const p of this.players)this.show(p,typeof f==='function'?f(p):f)}
  push(p){this.net.send(p.id,{sid:this.sid,...p.view,me:{name:p.name,shape:p.shape,col:p.col,score:p.score},vip:this.vip()===p,phase:this.phase,isPaused:!!this.paused,bg:this.bg||'#050505',ink:this.ink||'#f3f0e8'})}
  pulse(){const now=Date.now();let ch=false;for(const p of this.players){const a=now-p.seen>16000;if(a!==p.away){p.away=a;ch=true}this.push(p)}if(ch){this.crowd();if(this.phase==='lobby')this.lobby();this.checkDone()}}
  hear(m){
    if(!m||typeof m.pid!=='string'||m.pid.length>24||/\W/.test(m.pid))return;
    let p=this.by(m.pid);
    if(!p){
      if(m.t==='join'&&this.players.length<10){
        const g=this.pack.gang.find(g=>g.id===m.gid),name=g?g.name:clean(m.name,12);
        const old=g&&this.players.find(q=>q.gid===g.id);
        if(old&&old.away){old.id=m.pid;p=old}          // same person, new phone
        else if(!name||old||this.players.some(q=>norm(q.name)===norm(name)))return this.greet(m.pid,'That name\u2019s taken.');
        else{p={id:m.pid,gid:g?g.id:'g_'+m.pid,name,line:g?g.line:'Nobody knows who invited them.',shape:SHAPES[this.players.length%3],col:COLOURS.findIndex((_,i)=>!this.players.some(q=>q.col===i)),score:0,st:{fool:0,dupe:0,egg:0,right:0,blame:0,art:0}};this.players.push(p)}
        p.seen=Date.now();p.away=false;this.snd.pop();
        if(this.phase==='lobby'){this.lobby(p);this.show(p,{type:'lobby'})}else{this.crowd();this.show(p,{type:'wait',msg:'You\u2019re in. You\u2019ll get the next one.'})}
        return;
      }
      return this.greet(m.pid,this.players.length>9?'The pot is full. Ten is plenty.':'');
    }
    p.seen=Date.now();if(p.away){p.away=false;this.crowd();if(this.phase==='lobby')this.lobby()}
    if(m.t==='hi')return this.push(p);
    if(m.t==='look'&&this.phase==='lobby'){if(SHAPES.includes(m.shape))p.shape=m.shape;if(m.col!=null){for(let i=1;i<COLOURS.length;i++){const c=(p.col+i)%COLOURS.length;if(!this.players.some(q=>q.col===c)){p.col=c;break}}}this.lobby();return this.show(p,{type:'lobby'})}
    if(m.t==='egg')return this.egg(p);
    if(m.t==='cmd'&&this.vip()===p)return this.cmd(m);
    if(m.t==='ans'&&this.job&&p.view.v===m.v&&!p.view.got){
      const e=this.job.check?this.job.check(p,m.val):'';
      if(e){if(!p.view.flush){p.view.err=e;p.view.errn=m.n}return this.push(p)}
      p.view.got=true;p.view.err='';this.job.res.set(p.id,m.val);this.push(p);this.snd.pop();this.crowd();
      if(this.job.on)this.job.on(p,m.val);this.checkDone();
    }
  }
  greet(pid,err){this.net.send(pid,{sid:this.sid,v:++this.seq,type:'join',err,names:this.pack.gang.map(g=>{const q=this.players.find(q=>q.gid===g.id);return{id:g.id,name:g.name,taken:!!q&&!q.away}})})}
  cmd(m){
    if(m.c==='start'&&this.phase==='lobby'){if(this.active().length>=3)this.play(MENUS[m.len]?m.len:'full')}
    else if(m.c==='skip')this.skip();
    else if(m.c==='pause')this.pause();
    else if(m.c==='again'&&this.phase==='end'){for(const p of this.players){p.score=0;p.st={fool:0,dupe:0,egg:0,right:0,blame:0,art:0}}this.phase='lobby';this.bg=null;this.ink=null;this.lobby();this.showAll({type:'lobby'})}
    else if(m.c==='midnight'){this.midOff=true;this.mid.hidden=true;this.midRun=false}
  }
  pause(){this.paused=!this.paused;this.el.querySelector('.paused').hidden=!this.paused;this.players.forEach(p=>this.push(p))}
  skip(){if(this.midRun){this.midOff=true;this.midRun=false;this.mid.hidden=true;return}if(this.paused)this.pause();if(this.job)this.end(this.job);else if(this.nap)this.nap.left=0}
  egg(p){const n=Date.now();if(n-(p.lastEgg||0)<2500)return;p.lastEgg=n;p.st.egg++;const s=document.createElement('div');s.className='splat';s.style.cssText=`left:${8+Math.random()*80}%;top:${6+Math.random()*60}%;--r:${Math.random()*360|0}deg`;s.innerHTML='<svg viewBox="0 0 200 200"><path d="M100 20C130 10 140 45 165 50C200 60 180 95 188 118C195 150 160 150 146 172C130 200 105 170 82 182C50 195 50 160 28 148C0 130 25 108 20 84C14 52 50 60 62 40C72 24 84 26 100 20Z" fill="#fff"/><circle cx="104" cy="100" r="36" fill="#ffc93c"/><path d="M84 92Q92 76 108 76" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".8"/></svg>';this.splats.append(s);this.snd.splat();setTimeout(()=>s.remove(),2400)}
  // ---- time
  clock(){
    this.checkMidnight();if(this.paused||this.midRun)return;
    if(this.nap){this.nap.left-=200;if(this.nap.left<=0){const r=this.nap.r;this.nap=null;r()}}
    const j=this.job;if(j&&!j.flushing){const a=Math.ceil(j.left/1000);j.left-=200;const b=Math.max(0,Math.ceil(j.left/1000));if(a!==b){this.drawTimer(b);if(b<=5&&b>0)this.snd.tick()}
      if(j.left<=0){j.flushing=true;let any=false;for(const p of this.players)if(p.view&&j.ids.has(p.id)&&!p.view.got&&p.view.type!=='choose'){p.view.flush=true;this.push(p);any=true}setTimeout(()=>this.end(j),any?2200:0)}}
  }
  sleep(ms){return new Promise(r=>{this.nap={left:ms*(this.o.fast||1),r}})}
  drawTimer(n){this.timer.hidden=n==null;if(n!=null)this.timer.innerHTML=flaps(String(n).padStart(2,'0'),n<=5?'hot':'')}
  // Ask some phones something. view(p) returns a screen, or null to leave them watching.
  ask({view,secs,idle,check,on}){
    return new Promise(r=>{const ids=new Set(),j=this.job={res:new Map(),left:secs*1000*(this.o.slow||1),ids,check,on,r};
      for(const p of this.players){const v=view(p);if(v){ids.add(p.id);this.show(p,v)}else this.show(p,{type:'wait',msg:idle||'Watch the telly.'})}
      this.drawTimer(Math.ceil(j.left/1000));this.crowd();if(!ids.size)this.end(j)})
  }
  checkDone(){const j=this.job;if(!j||j.closing)return;const left=this.active().filter(p=>j.ids.has(p.id)&&!j.res.has(p.id));if(!left.length&&j.res.size){j.closing=true;setTimeout(()=>this.end(j),700)}}
  end(j){if(this.job!==j)return;this.job=null;this.drawTimer(null);this.snd.hush();this.crowd();j.r(j.res)}
  // ---- drawing the telly
  scene(html,cls){this.main.className=cls||'';this.main.innerHTML=html}
  flood(r){const c=ROUNDS[r];this.bg=c?c.col:'#050505';this.ink=c?c.ink:'#f3f0e8';this.screen.style.setProperty('--bg',this.bg);this.screen.style.setProperty('--on',this.ink)}
  crowd(moods,pts){
    const j=this.job,show=this.phase!=='lobby'&&this.phase!=='end';this.foot.hidden=!show;if(!show)return;
    this.foot.innerHTML=this.players.map(p=>{const up=j&&j.res.has(p.id),m=p.away?'sleepy':moods&&moods.get(p.id)||(up?'happy':'idle'),d=pts&&pts.get(p.id);
      return `<div class="seat ${up?'up':''} ${j&&j.ids.has(p.id)&&!up?'busy':''}">${d?`<b class="pts ${d<0?'neg':''}">${d>0?'+':''}${d}</b>`:''}${fella(p.shape,p.col,m)}<span>${esc(p.name)}</span><em>${p.score}</em></div>`}).join('');
  }
  pay(pts){const moods=new Map;let up=0;for(const p of this.players){const d=pts.get(p.id)||0;p.score=Math.max(0,p.score+d);moods.set(p.id,d>0?'cheer':d<0?'worried':'idle');if(d>0)up++}this.crowd(moods,pts);up?this.snd.good():this.snd.bad();for(const p of this.players)this.show(p,{type:'wait',msg:pts.get(p.id)?`${pts.get(p.id)>0?'+':''}${pts.get(p.id)} points`:'You get nowt'})}
  chips(ids){return `<span class="chips">${ids.map(id=>{const p=this.by(id);return p?`<span>${fella(p.shape,p.col,'happy')}</span>`:''}).join('')}</span>`}
  // ---- lobby
  lobby(fresh){
    this.phase='lobby';this.flood();this.crowd();const n=this.active().length,v=this.vip();
    this.scene(`<div class="join"><h1>${flaps('Goulash','big')}</h1>${this.o.url?`<div class="code"><div class="qr">${this.o.qr||''}</div><div><p>Point your phone at the square, or go to</p><strong>${esc(this.o.url)}</strong><p>and type in</p>${flaps(this.o.code,'mid')}</div></div>`:`<div class="code plain"><p>Practice pot. The others are bots, and none of tonight\u2019s real questions are in here.</p></div>`}</div>
    <div class="pot"><div class="gang">${this.players.map(p=>`<div class="mate ${p===fresh?'new':''} ${p.away?'gone':''}">${fella(p.shape,p.col,p.away?'sleepy':p===fresh?'cheer':'idle')}<b>${esc(p.name)}</b><span>${esc(p.line)}</span></div>`).join('')||'<p class="empty">Nobody\u2019s here yet. Typical.</p>'}</div>
    <svg class="pan" viewBox="0 0 800 210" preserveAspectRatio="none"><path d="M0 60H800V210H0Z" fill="#1b1b1b"/><path d="M0 30Q40 14 80 30T160 30T240 30T320 30T400 30T480 30T560 30T640 30T720 30T800 30V80H0Z" fill="#ff5a36"/><path d="M0 74H800" stroke="#252525" stroke-width="10"/></svg>
    <p class="go">${n<3?`Needs ${3-n} more to start`:`${esc(v.name)} has the ladle. Press start on your phone.`}</p></div><div class="toNye"></div>`,'lobby');this.nye();
  }
  nye(){const e=this.main.querySelector('.toNye');if(!e)return;const d=Math.max(0,this.newYear()-Date.now()),h=d/36e5|0;if(h>99){e.innerHTML='';return}const t=[h,d/6e4%60|0,d/1e3%60|0].map(x=>String(x).padStart(2,'0'));if(!e.firstChild)e.innerHTML=`<span>Until midnight</span><div>${t.map(x=>`<b>${x}</b>`).join('')}</div>`;else e.querySelectorAll('b').forEach((b,i)=>{if(b.textContent!==t[i]){b.textContent=t[i]}})}
  newYear(){if(this.o.midnight)return this.o.midnight;const d=new Date();return +new Date(d.getMonth()===0&&d.getDate()===1&&d.getHours()<1?d.getFullYear():d.getFullYear()+1,0,1)}
  checkMidnight(){
    if(this.phase==='lobby')this.nye();if(this.midOff)return;const d=this.newYear()-Date.now(),y=this.o.midnight?new Date().getFullYear()+1:new Date(this.newYear()).getFullYear();
    if(d>60000||d<-120000){if(this.midRun){this.midRun=false;this.mid.hidden=true}return}
    const s=Math.ceil(d/1000);if(s===this.midS)return;this.midS=s;const first=!this.midRun;this.midRun=true;this.mid.hidden=false;
    if(first)this.players.forEach(p=>this.push(p));
    if(s>0){this.mid.innerHTML=`<p>Down tools. Go and get</p><div class="rit">${this.pack.ritual.map(r=>flaps(r)).join('')}</div>${flaps(String(s).padStart(2,'0'),'huge '+(s<=10?'hot':''))}`;s<=10?this.snd.pop():this.snd.tick()}
    else if(!this.newed){this.newed=true;this.snd.fanfare();this.mid.innerHTML=`<div class="bits">${Array.from({length:70},(_,i)=>`<i style="left:${Math.random()*100}%;background:${COLOURS[i%10][0]};animation-delay:${Math.random()*3}s;animation-duration:${2.5+Math.random()*2.5}s"></i>`).join('')}</div><p>Happy New Year, you handsome lot</p>${flaps(String(y),'huge')}<div class="rit fellas">${this.players.map(p=>fella(p.shape,p.col,'cheer')).join('')}</div>`}
  }
  // ---- the game
  pick(kind,list,n,tag){const used=this.o.demo?[]:store.get('goulash-used-'+kind,[]);const id=x=>norm(Array.isArray(x)?x.join(' '):x).slice(0,60);
    let pool=shuffle(list.filter(x=>!used.includes(id(x))));if(pool.length<n+3){pool=pool.concat(shuffle(list.filter(x=>used.includes(id(x)))));store.set('goulash-used-'+kind,[])}
    const out=[];for(const x of pool){const t=tag&&tag(x);if(t&&this.tags.has(t))continue;if(t)this.tags.add(t);out.push(x);if(out.length>=n)break}
    if(!this.o.demo)store.set('goulash-used-'+kind,[...store.get('goulash-used-'+kind,[]),...out.map(id)]);return out}
  save(){if(this.o.demo)return;store.set('goulash-save',{at:Date.now(),code:this.o.code,rest:this.rest,players:this.players.map(({view,...p})=>p)})}
  resume(s){this.players=s.players.map(p=>({...p,seen:Date.now(),away:false,view:{type:'wait',msg:'Back in a second.',v:++this.seq}}));this.rest=s.rest;this.tags=new Set;this.run()}
  async play(len){this.rest=[...(this.o.menu||MENUS[len])];this.tags=new Set;await this.run()}
  async run(){
    this.phase='game';
    while(this.rest.length){const r=this.rest[0];this.save();this.flood(r);this.crowd();this.showAll({type:'wait',msg:ROUNDS[r].title});this.snd.intro();this.snd.clack(12);
      this.scene(`<div class="title">${flaps(ROUNDS[r].title,'big')}<p>${esc(ROUNDS[r].how)}</p></div>`,'intro');await this.sleep(7500);
      if(this.active().length>=2)await this[r]();
      this.rest.shift();if(this.rest.length){this.save();await this.table()}}
    store.del('goulash-save');await this.finish();
  }
  async table(){this.flood();const s=[...this.players].sort((a,b)=>b.score-a.score),top=Math.max(1,s[0].score);this.crowd();this.foot.hidden=true;this.showAll({type:'wait',msg:'Scores are on the telly.'});
    this.scene(`<h2>How it\u2019s going</h2><div class="table ${s.length>8?'many':''}">${s.map((p,i)=>`<div style="--i:${i}"><span class="pic">${fella(p.shape,p.col,i===0?'cheer':i===s.length-1?'worried':'idle')}</span><b>${esc(p.name)}</b><div class="bar"><i style="width:${p.score/top*100}%;background:${COLOURS[p.col][0]}"></i></div><em>${p.score}</em></div>`).join('')}</div>`,'scores');await this.sleep(7000)}

  async quotes(){
    const names=Object.fromEntries(this.pack.gang.map(g=>[g.id,g.name])),who=[...new Set(this.pack.quotes.map(q=>q[0]))];
    const qs=this.pick('quotes',this.pack.quotes,this.o.demo?2:6,q=>q[2]);
    for(const [a,q] of qs){
      this.scene(`<p class="lead">Who typed this?</p><blockquote>${esc(q)}</blockquote><div class="grid six">${who.map(w=>`<div class="card">${esc(names[w])}</div>`).join('')}</div>`,'quote');this.snd.clack(6);this.snd.say(q);
      const order=[];const res=await this.ask({secs:25,view:()=>({type:'choose',q:'Who typed it?',opts:who.map(w=>({id:w,label:names[w]}))}),check:(p,v)=>who.includes(v)?'':'Pick someone.',on:(p,v)=>{if(v===a)order.push(p.id)}});
      const pts=new Map;let own='';for(const p of this.players){const v=res.get(p.id);if(v===undefined)continue;if(v===a){pts.set(p.id,order[0]===p.id?700:500);p.st.right++}else{p.st.dupe++;if(p.gid===a){pts.set(p.id,-200);own=p.name}}}
      this.scene(`<p class="lead">It was</p>${flaps(names[a],'big')}<blockquote class="small">${esc(q)}</blockquote><p class="note">${own?`${esc(own)} didn\u2019t recognise ${esc(own)}. Daft sod.`:!order.length?'Nobody got it. Useless, the lot of you.':''}</p><div class="grid six">${who.map(w=>`<div class="card ${w===a?'win':'dim'}">${esc(names[w])}${this.chips([...res].filter(([,v])=>v===w).map(([id])=>id))}</div>`).join('')}</div>`,'quote');this.snd.clack(8);this.pay(pts);await this.sleep(6500);
    }
  }
  async facts(){
    const fs=this.pick('facts',this.pack.facts,this.o.demo?1:4,f=>f[3]);
    const gap=(q,a)=>esc(q).replace('____',a?`<mark>${esc(a)}</mark>`:'<u></u>');
    for(const [q,a,alts] of fs){
      const truth=new Set([a,...alts].map(norm));
      this.scene(`<p class="lead">Write a lie that fits the gap</p><div class="fact">${gap(q)}</div>`,'fib');this.snd.clack(6);
      const lies=await this.ask({secs:75,view:()=>({type:'text',items:[{q,max:40,ph:'Your lie'}]}),check:(p,v)=>{const s=clean(v&&v[0],40);return !s?(p.view.flush?'':'Write something.'):truth.has(norm(s))?'That\u2019s the truth, annoyingly. Write a lie.':''}});
      const opts=[{id:'T',label:a,by:[]}];for(const p of this.players){const s=clean(lies.get(p.id)&&lies.get(p.id)[0],40);if(!s)continue;const o=opts.find(o=>norm(o.label)===norm(s));o?o.by.push(p.id):opts.push({id:'L'+opts.length,label:s.replace(/\.$/,''),by:[p.id]})}
      for(const h of shuffle(this.pack.facts.filter(f=>f[1]!==a)).slice(0,Math.max(0,4-opts.length)))if(!opts.some(o=>norm(o.label)===norm(h[1])))opts.push({id:'H'+opts.length,label:h[1],by:[],house:true});
      const mix=shuffle(opts);const lab=s=>s.toLowerCase();
      const grid=(f,c)=>`<div class="grid ${mix.length>6?'lots':'three'}">${mix.map(o=>`<div class="card ${c?c(o):''}">${esc(lab(o.label))}${f?f(o):''}</div>`).join('')}</div>`;
      this.scene(`<p class="lead">One of these is true</p><div class="fact small">${gap(q)}</div>${grid()}`,'fib');this.snd.clack(10);
      const res=await this.ask({secs:35,view:p=>({type:'choose',q:'Which one\u2019s true?',opts:mix.filter(o=>!o.by.includes(p.id)).map(o=>({id:o.id,label:lab(o.label)}))}),check:(p,v)=>{const o=mix.find(o=>o.id===v);return !o||o.by.includes(p.id)?'Pick one.':''}});
      const votes=o=>[...res].filter(([,v])=>v===o.id).map(([id])=>id),pts=new Map,add=(id,n)=>pts.set(id,(pts.get(id)||0)+n);
      for(const o of mix.filter(o=>o.id!=='T'&&votes(o).length)){const by=o.by.map(i=>this.by(i).name).join(' and ');
        this.scene(`<p class="lead">${votes(o).length===1?'One person':votes(o).length+' people'} fell for</p><div class="card giant">${esc(lab(o.label))}</div>${this.chips(votes(o))}<p class="note">${o.house?'None of you even wrote that one.':`A lie by ${esc(by)}`}</p>`,'fib reveal');this.snd.bad();
        for(const id of votes(o))this.by(id).st.dupe++;for(const id of o.by){add(id,500*votes(o).length);this.by(id).st.fool+=votes(o).length}await this.sleep(4200)}
      const T=mix.find(o=>o.id==='T');for(const id of votes(T)){add(id,1000);this.by(id).st.right++}
      this.scene(`<p class="lead">The truth</p><div class="fact">${gap(q,a)}</div>${this.chips(votes(T))}<p class="note">${votes(T).length?'':'Nobody got it. You were all there.'}</p>`,'fib reveal');this.pay(pts);await this.sleep(6500);
    }
  }
  async quips(){
    const ps=shuffle(this.active()),n=ps.length,ok=this.pack.quips.filter(q=>!q[1]||ps.some(p=>p.gid===q[1]));
    const qs=this.pick('quips',ok,n,q=>q[2]);const M=qs.map((q,i)=>({q:q[0],ps:[ps[i],ps[(i+1)%n]],a:['','']}));
    this.scene(`<div class="title"><p class="lead">Look at your phone</p>${flaps('Be funny','big')}<p>Two prompts each. Ninety seconds.</p></div>`,'intro');
    const res=await this.ask({secs:95,idle:'The others are trying to be funny. Bless them.',view:p=>{const it=M.filter(m=>m.ps.includes(p)).map(m=>({q:m.q,max:70,ph:'Your answer'}));return it.length?{type:'text',items:it}:null},check:(p,v)=>!Array.isArray(v)?'Try again.':p.view.flush||v.some(x=>clean(x,70))?'':'Write something.'});
    for(const p of ps){let k=0;for(const m of M)for(let s=0;s<2;s++)if(m.ps[s]===p){m.a[s]=clean((res.get(p.id)||[])[k++],70)}}
    for(const m of shuffle(M)){if(!m.a[0]&&!m.a[1])continue;const o=Math.random()<.5?[0,1]:[1,0];
      const duel=(f,c)=>`<div class="duel">${o.map(s=>`<div class="card ${c?c(s):''}"><q>${esc(m.a[s]||'(said nothing)')}</q>${f?f(s):''}</div>`).join('')}</div>`;
      this.scene(`<h2>${esc(m.q)}</h2>${duel()}`,'quip');this.snd.clack(8);const pts=new Map;let sc=[0,0],V=[[],[]];
      if(m.a[0]&&m.a[1]){this.snd.say(m.q);const r=await this.ask({secs:25,idle:'You\u2019re in this one. Look innocent.',view:p=>m.ps.includes(p)?null:{type:'choose',q:m.q,opts:o.map(s=>({id:String(s),label:m.a[s]}))},check:(p,v)=>/^[01]$/.test(v)?'':'Pick one.'});
        for(const [id,v] of r)V[+v].push(id);const t=r.size;if(t)sc=V.map(x=>Math.round(x.length/t*100)*10+(t>1&&x.length===t?250:0))}
      else{sc[m.a[0]?0:1]=500;await this.sleep(3000)}
      m.ps.forEach((p,s)=>sc[s]&&pts.set(p.id,sc[s]));const w=sc[0]===sc[1]?-1:sc[0]>sc[1]?0:1;
      this.scene(`<h2>${esc(m.q)}</h2>${duel(s=>`<p class="by">${fella(m.ps[s].shape,m.ps[s].col,w===s?'cheer':w<0?'idle':'worried')}<b>${esc(m.ps[s].name)}</b></p>${this.chips(V[s])}`,s=>w===s?'win':w<0?'':'dim')}`,'quip');this.pay(pts);await this.sleep(5500);
    }
  }
  async draw(){
    const ps=shuffle(this.active()),sc=this.pick('draw',this.pack.draw,ps.length);
    const pool=[...ps.map(p=>({id:p.gid,name:p.name})),...(this.pack.extras||[])],used={};
    const jobs=ps.map((p,i)=>{const t=shuffle(pool).filter(x=>x.id!==p.gid).sort((a,b)=>(used[a.id]||0)-(used[b.id]||0)+(Math.random()-.5)*1.4)[0];used[t.id]=(used[t.id]||0)+1;return{p,t,s:sc[i%sc.length]}});
    const opts=[...pool];for(const g of shuffle(this.pack.gang))if(opts.length<4&&!opts.some(o=>o.id===g.id))opts.push({id:g.id,name:g.name});
    this.scene(`<div class="title"><p class="lead">Look at your phone</p>${flaps('Draw','big')}<p>No writing names on it. Everyone will know.</p></div>`,'intro');
    const okS=v=>Array.isArray(v)&&v.length&&v.some(s=>s&&Array.isArray(s.p)&&s.p.length>1);
    const res=await this.ask({secs:100,idle:'The others are drawing you, probably.',view:p=>{const j=jobs.find(j=>j.p===p);return j?{type:'draw',q:`Draw ${j.t.name} ${j.s}`}:null},check:(p,v)=>p.view.flush||okS(v)?'':'Draw something first.'});
    const done=jobs.filter(j=>okS(res.get(j.p.id))).map(j=>({...j,d:strokesSVG(res.get(j.p.id))}));if(!done.length)return;
    for(const j of done){
      this.scene(`<div class="art"><div class="frame">${j.d}</div><div><p class="lead">Who is this meant to be?</p><p class="big2">${esc(j.p.name)} drew this. On purpose.</p></div></div>`,'gallery');this.snd.clack(5);
      const r=await this.ask({secs:22,idle:'Say nothing. Let it speak for itself.',view:p=>p===j.p?null:{type:'choose',q:'Who is it?',opts:opts.map(o=>({id:o.id,label:o.name}))},check:(p,v)=>opts.some(o=>o.id===v)?'':'Pick someone.'});
      const pts=new Map;let n=0;for(const [id,v] of r)if(v===j.t.id){pts.set(id,500);n++;this.by(id).st.right++}if(n)pts.set(j.p.id,250*n);j.p.st.art+=n;
      this.scene(`<div class="art"><div class="frame">${j.d}</div><div><p class="lead">It\u2019s</p>${flaps(j.t.name,'mid')}<p class="big2">${esc(j.s)}</p>${this.chips([...r].filter(([,v])=>v===j.t.id).map(([id])=>id))}<p class="note">${n?'':'Nobody had a clue.'}</p></div></div>`,'gallery');this.pay(pts);await this.sleep(5200);
    }
    if(done.length>2){this.scene(`<h2>Best in show</h2><div class="wall n${done.length>6?'10':'6'}">${done.map(j=>`<div class="frame">${j.d}<b>${esc(j.p.name)}</b></div>`).join('')}</div>`,'gallery');
      const r=await this.ask({secs:22,view:p=>({type:'choose',q:'Which one deserves a frame?',opts:done.filter(j=>j.p!==p).map(j=>({id:j.p.id,label:`${j.p.name}\u2019s ${j.t.name}`}))}),check:(p,v)=>v!==p.id&&done.some(j=>j.p.id===v)?'':'Pick one.'});
      const c=j=>[...r.values()].filter(v=>v===j.p.id).length,best=Math.max(...done.map(c)),W=best?done.filter(j=>c(j)===best):[],pts=new Map(W.map(j=>[j.p.id,750]));
      if(W.length){this.scene(`<div class="art"><div class="frame gold">${W[0].d}</div><div><p class="lead">Best in show</p>${flaps(W.map(j=>j.p.name).join(' & '),'mid')}<p class="big2">${esc(W[0].t.name)} ${esc(W[0].s)}</p></div></div>`,'gallery');this.pay(pts);await this.sleep(5500)}}
  }
  async likely(){
    const qs=this.pick('likely',this.pack.likely,this.o.demo?2:6);
    for(const [q,title] of qs){const ps=this.active();
      this.scene(`<p class="lead">Who\u2019s most likely to</p><h2 class="huge">${esc(q)}?</h2>`,'blame');this.snd.clack(6);this.snd.say('Who is most likely to '+q);
      const r=await this.ask({secs:22,view:()=>({type:'choose',q:`Most likely to ${q}?`,opts:ps.map(p=>({id:p.id,label:p.name}))}),check:(p,v)=>ps.some(q=>q.id===v)?'':'Pick someone.'});
      const c=p=>[...r.values()].filter(v=>v===p.id).length,best=Math.max(...ps.map(c)),W=best>1?ps.filter(p=>c(p)===best):[],pts=new Map;
      for(const [id,v] of r)if(W.some(w=>w.id===v))pts.set(id,300);for(const w of W){pts.set(w.id,(pts.get(w.id)||0)+200);w.st.blame++}
      this.scene(W.length?`<p class="lead">The new ${esc(title)} is</p><div class="crown">${W.map(w=>`<div>${fella(w.shape,w.col,'worried')}${flaps(w.name,'mid')}</div>`).join('')}</div><p class="note">${best} vote${best>1?'s':''} to ${esc(q)}</p>`:`<h2 class="huge">No agreement whatsoever</h2><p class="note">Nobody scores.</p>`,'blame');this.pay(pts);await this.sleep(5200);
    }
  }
  async news(){
    const ps=shuffle(this.active()),hooks=this.pick('news',this.pack.news,ps.length),yr=new Date(Date.now()+6048e5).getFullYear(),jobs=ps.map((p,i)=>({p,t:ps[(i+1)%ps.length],h:hooks[i%hooks.length]}));
    this.scene(`<div class="title"><p class="lead">Look at your phone</p>${flaps('Stop press','big')}<p>You\u2019ve got a mate, a rule and a front page to fill.</p></div>`,'intro');
    const res=await this.ask({secs:85,view:p=>{const j=jobs.find(j=>j.p===p);return j?{type:'text',items:[{q:`Write a ${yr} headline about ${j.t.name}. Rule: ${j.h}.`,max:90,ph:'Your headline'}]}:null},check:(p,v)=>clean(v&&v[0],90)||p.view.flush?'':'Write something.'});
    const done=jobs.map(j=>({...j,x:clean((res.get(j.p.id)||[])[0],90)})).filter(j=>j.x);if(!done.length)return;
    const paper=(j,c)=>`<article class="paper ${c||''}"><header>The Goulash Gazette <span>${yr}</span></header><h3>${esc(j.x)}</h3><div class="col"><div class="mug">${fella(j.t.shape,j.t.col,'worried')}</div><p>${esc(j.h)}.</p><i></i><i></i><i></i></div></article>`;
    this.showAll({type:'wait',msg:'Read all about it.'});for(const j of done){this.scene(paper(j,'lone'),'press');this.snd.clack(5);this.snd.say(j.x);await this.sleep(6000)}
    if(done.length<2)return;
    this.scene(`<h2>Pick the front page</h2><div class="stand n${done.length>6?'10':'6'}">${done.map(j=>paper(j)).join('')}</div>`,'press');
    const r=await this.ask({secs:30,view:p=>({type:'choose',q:'Which one makes the front page?',opts:done.filter(j=>j.p!==p).map(j=>({id:j.p.id,label:j.x}))}),check:(p,v)=>v!==p.id&&done.some(j=>j.p.id===v)?'':'Pick one.'});
    const pts=new Map;for(const j of done){const n=[...r.values()].filter(v=>v===j.p.id).length;if(n)pts.set(j.p.id,1000*n)}
    this.scene(`<h2>The votes are in</h2><div class="stand n${done.length>6?'10':'6'}">${[...done].sort((a,b)=>(pts.get(b.p.id)||0)-(pts.get(a.p.id)||0)).map((j,i)=>`<div class="by2 ${i?'':'first'}">${paper(j)}<p>${esc(j.p.name)} <b>${pts.get(j.p.id)?'+'+pts.get(j.p.id):'0'}</b></p></div>`).join('')}</div>`,'press');this.pay(pts);await this.sleep(8000);
  }
  async finish(){
    const s=[...this.players].sort((a,b)=>b.score-a.score),w=s[0],l=s[s.length-1];this.phase='end';this.flood();this.crowd();
    this.showAll({type:'wait',msg:'Drum roll.'});this.scene(`<div class="title"><p class="lead">In last place, and washing the pan up</p>${flaps(l.name,'big')}</div>`,'intro');this.snd.bad();await this.sleep(5000);
    this.scene(`<div class="title"><p class="lead">And the winner is</p></div>`,'intro');for(let i=0;i<10;i++){this.snd.tick();await wait(160)}
    const best=(k,min)=>{const m=Math.max(...s.map(p=>p.st[k]));return m>=(min||1)?s.find(p=>p.st[k]===m):null},aw=[[best('fool'),'Lying Git','fooled people',' times','fool'],[best('dupe',2),'Falls For Owt','wrong',' times','dupe'],[best('right',2),'Smart Arse','right',' times','right'],[best('art'),'Can Nearly Draw','recognised',' times','art'],[best('blame'),'It Was Them','blamed',' times','blame'],[best('egg'),'Egg Hooligan','threw',' eggs','egg']].filter(a=>a[0]);
    this.snd.fanfare();this.scene(`<div class="won"><div class="champ">${fella(w.shape,w.col,'cheer')}</div><div><p class="lead">Gets the last of the goulash</p>${flaps(w.name,'big')}<p class="big2">${w.score} points</p><ol>${s.slice(1).map(p=>`<li>${fella(p.shape,p.col,p===l?'worried':'happy')}<b>${esc(p.name)}</b><em>${p.score}</em></li>`).join('')}</ol></div></div><div class="awards">${aw.map(a=>`<div class="card"><b>${a[1]}</b><span>${esc(a[0].name)}, ${a[2]} ${a[0].st[a[4]]}${a[0].st[a[4]]===1?a[3].slice(0,-1):a[3]}</span></div>`).join('')}</div>`,'end');
    this.showAll(p=>({type:'end',rank:s.indexOf(p)+1,of:s.length}));if(this.o.onEnd)this.o.onEnd();
  }
}
