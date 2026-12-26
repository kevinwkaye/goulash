/* Messages between the TV and the phones.
   Everything goes through four free public MQTT relays at once, so three can be down. Contents are encrypted with a key
   made from the room code. Nothing is stored: the TV resends each phone's screen every few seconds, and phones
   resend answers until the TV shows it has them, so a dropped message or a locked phone sorts itself out. */
const RELAYS=window.GOULASH_RELAYS||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://mqtt.eclipseprojects.io:443/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const enc=new TextEncoder(),dec=new TextDecoder();
async function roomKeys(code){
  const b=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveBits','deriveKey']);
  const o=s=>({name:'PBKDF2',salt:enc.encode('goulash-'+s),iterations:120000,hash:'SHA-256'});
  const key=await crypto.subtle.deriveKey(o('key'),b,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const id=[...new Uint8Array(await crypto.subtle.deriveBits(o('topic'),b,96))].map(x=>x.toString(16).padStart(2,'0')).join('');
  return {key,base:'goulash26/'+id};
}
class RelayNet{
  constructor(code,me){this.me=me;this.fn=()=>{};this.stat=()=>{};this.cs=[];this.ready=this.open(code)}
  async open(code){
    const {key,base}=await roomKeys(code);this.key=key;this.base=base;
    this.cs=RELAYS.map(url=>{
      const c=mqtt.connect(url,{clientId:'gg'+Math.random().toString(36).slice(2,12),clean:true,keepalive:20,reconnectPeriod:1500,connectTimeout:8000,queueQoSZero:false});
      c.on('connect',()=>{c.subscribe(base+'/'+this.me);this.stat(this.up())});
      c.on('close',()=>this.stat(this.up()));c.on('error',()=>{});
      c.on('message',async(t,m)=>{try{m=unb64(m.toString());const iv=m.slice(0,12),d=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,m.slice(12));this.fn(JSON.parse(dec.decode(d)))}catch(e){}});
      return c});
  }
  up(){return this.cs.filter(c=>c.connected).length}
  async send(to,obj){await this.ready;const iv=crypto.getRandomValues(new Uint8Array(12)),d=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},this.key,enc.encode(JSON.stringify(obj))));
    const m=new Uint8Array(12+d.length);m.set(iv);m.set(d,12);const t=b64(m);for(const c of this.cs)if(c.connected)c.publish(this.base+'/'+to,t)}
  onMsg(f){this.fn=f}
  wake(){for(const c of this.cs)if(!c.connected)try{c.reconnect()}catch(e){}}
}
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
// Same thing inside one page, for the practice game
class LocalNet{constructor(bus,me){this.bus=bus;this.me=me;bus[me]=this;this.fn=()=>{};this.stat=()=>{};this.ready=Promise.resolve()}
  up(){return 2}wake(){}onMsg(f){this.fn=f}send(to,o){const n=this.bus[to],s=JSON.stringify(o);if(n)setTimeout(()=>n.fn(JSON.parse(s)),20)}}
