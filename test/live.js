// Are the public relays up, and can a phone page and a telly page really talk through them?
const {chromium}=require('playwright'),mqtt=require('mqtt'),fs=require('fs');
const urls=[...fs.readFileSync('net.js','utf8').matchAll(/'(wss:[^']+)'/g)].map(m=>m[1]);
const one=u=>new Promise(r=>{const t0=Date.now(),t='goulash26/check'+Math.random(),c=mqtt.connect(u,{reconnectPeriod:0,connectTimeout:9000});const end=x=>{c.end(true);r([u,x])};
  c.on('connect',()=>c.subscribe(t,()=>c.publish(t,'hi')));c.on('message',()=>end('ok, '+(Date.now()-t0)+'ms'));c.on('error',e=>end('ERROR '+e.message));setTimeout(()=>end('TIMED OUT'),12000)});
(async()=>{for(const [u,x] of await Promise.all(urls.map(one)))console.log('RELAY',u,x);
 const b=await chromium.launch({channel:'chrome'}),site=process.env.SITE||'https://kevinwkaye.github.io/goulash/';let bad=0;
 for(const only of [null,...urls]){try{const mk=async()=>{const c=await b.newContext();if(only)await c.addInitScript(u=>{window.GOULASH_RELAYS=[u]},only);return c.newPage()};
  const tv=await mk();await tv.goto(site+'tv.html');await tv.click('#new');const code=await tv.getAttribute('.lock .flaps:nth-of-type(1) ~ .flaps','aria-label');await tv.waitForFunction(()=>!document.querySelector('.lock .err').textContent,null,{timeout:15000}).catch(()=>{});
  const p=await mk(),t0=Date.now();await p.goto(site+'index.html#'+code);await p.waitForSelector('#pw',{timeout:20000});await p.fill('#pw','wrong on purpose');await p.click('form button');await p.waitForSelector('text=not it',{timeout:20000});console.log('PHONE<->TELLY',only||'all relays','ok',Date.now()-t0+'ms');
 }catch(e){if(!only)bad=1;console.log('PHONE<->TELLY',only||'all relays','FAILED',e.message.split('\n')[0])}}
 await b.close();process.exit(bad)})();
