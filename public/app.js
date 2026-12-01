
{
const CH=[{k:'local',n:'Local',c:'#c8321f'},{k:'gofood',n:'GoFood',c:'#00880d'},{k:'grab',n:'GrabFood',c:'#00a35c'},{k:'shopee',n:'ShopeeFood',c:'#ee4d2d'}];
const PAY={cash:'Tunai',qris:'QRIS',tf:'Transfer'};
/* Menu, tambahan & pengaturan datang dari server (disimpan juga di perangkat untuk offline) */
let BOOT=null,M=[],MI={},CATS={},ADD=[],ADDI={};
let CFG={store_name:'THE SHAWARMA',receipt_header:[],receipt_footer:['Terima kasih!'],paper_width:58};
function applyBoot(b){
 BOOT=b;MI={};
 b.menu.forEach(x=>MI[x.id]={id:x.id,cat:x.category,name:x.name,p:{local:x.price_local,gofood:x.price_gofood,grab:x.price_grab,shopee:x.price_shopee}});
 M=b.menu.filter(x=>x.active).map(x=>MI[x.id]);
 CATS={};M.forEach(m=>CATS[m.cat]=m.cat);
 ADDI={};b.addons.forEach(a=>ADDI[String(a.id)]={k:String(a.id),n:a.name,p:a.price});
 ADD=b.addons.filter(a=>a.active).map(a=>ADDI[String(a.id)]);
 CFG={...CFG,...b.settings};CFG.paper_width=+CFG.paper_width||58;
 save('ts_boot',b);
}
const $=id=>document.getElementById(id);
const rp=n=>'Rp'+Math.round(n).toLocaleString('id-ID');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const p2=n=>String(n).padStart(2,'0');
const dk=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const today=()=>dk(new Date());
const dayShift=n=>{const d=new Date();d.setDate(d.getDate()-n);return d};
const fmtDay=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})};
const hm=ts=>new Date(ts).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});
let toastT;const toast=m=>{const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2600)};

let S={view:'kasir',ch:'local',cat:'ALL',q:'',lines:[],gd:null,edit:null};
let R={day:today(),f:'all'};
let orders=load('ts_orders',[]);let uid=1;
let outbox=new Set(load('ts_outbox',[]));
{const cut=dk(dayShift(35));orders=orders.filter(o=>o.day>=cut||outbox.has(o.id))}
const persist=()=>{save('ts_orders',orders);save('ts_outbox',[...outbox])};
const dirty=o=>{o.updated_at=Date.now();outbox.add(o.id);persist();syncSoon()};
const chObj=k=>CH.find(c=>c.k===(k||S.ch))||CH[0];
const addP=l=>l.add.reduce((s,k)=>s+(ADDI[k]||{p:0}).p,0);
const unit=l=>(MI[l.id]?MI[l.id].p[S.ch]:0)+addP(l);
const gross=l=>unit(l)*l.q;
const discAmt=(d,base)=>!d||!d.v?0:Math.min(base,d.t==='%'?base*d.v/100:d.v);
const net=l=>gross(l)-discAmt(l.d,gross(l));
const subtotal=()=>S.lines.reduce((s,l)=>s+net(l),0);
const gAmt=()=>discAmt(S.gd,subtotal());
const total=()=>Math.round(subtotal()-gAmt());
const dTxt=d=>d.t==='%'?d.v+'%':rp(d.v);
const vsHTML=()=>`<div class="seg vs">${[['kasir','Kasir'],['penjualan','Penjualan Harian'],['laporan','Laporan']].map(([k,n])=>`<button data-view="${k}" aria-pressed="${S.view===k}">${n}</button>`).join('')}</div>`;
const renderCur=()=>S.view==='penjualan'?renderPen():S.view==='laporan'?renderReport():null;

/* ---------- KASIR ---------- */
const closeSide=()=>{$('side').classList.remove('open');$('sbk').classList.remove('on')};
let sideT=null;
function sideShow(on){
 const sd=$('side'),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;clearTimeout(sideT);
 if(on){if(sd.hidden){sd.hidden=false;void sd.offsetWidth}sd.classList.add('in');document.body.classList.add('hasside')}
 else{if(sd.hidden)return;sd.classList.remove('in');document.body.classList.remove('hasside');sideT=setTimeout(()=>{if(!sd.classList.contains('in'))sd.hidden=true},reduce?0:380)}
}
function setView(v){if(v!=='kasir')S.back=v;S.view=v;$('kasir').hidden=v!=='kasir';$('bar').style.visibility=v==='kasir'?'':'hidden';$('rep').hidden=v!=='laporan';$('pen').hidden=v!=='penjualan';$('set').hidden=v!=='pengaturan';sideShow(v!=='kasir');closeSide();document.querySelectorAll('[data-nav]').forEach(b=>b.setAttribute('aria-current',b.dataset.view===v?'page':'false'));if(v==='kasir')renderStatic();else if(v==='pengaturan')openSettings();else{renderCur();v==='penjualan'?ensureRange(PJ.from,PJ.to):ensureDay(R.day)}window.scrollTo(0,0);try{history.replaceState(null,'','#'+v)}catch(e){}}
function renderStatic(){
 document.documentElement.style.setProperty('--ch',chObj().c);
 $('chname').textContent=chObj().n;
 $('chpop').innerHTML=CH.map(c=>`<button data-ch="${c.k}"><span class="dot" style="background:${c.c}"></span>${c.n}</button>`).join('');
 $('tabs').innerHTML=`<button class="tab lapbtn" data-view="penjualan"><svg class="i" viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>Penjualan</button>`+[['ALL','Semua'],...Object.entries(CATS)].map(([k,n])=>`<button class="tab" data-cat="${k}" aria-pressed="${k===S.cat}">${n}</button>`).join('')+`<input id="q" type="search" placeholder="Cari menu…" value="${esc(S.q)}">`;
 $('q').oninput=e=>{S.q=e.target.value;renderGrid()};
 renderGrid();renderBill();
}
function renderGrid(){
 const q=S.q.trim().toLowerCase();
 $('grid').innerHTML=M.filter(it=>(S.cat==='ALL'||it.cat===S.cat)&&(!q||it.name.toLowerCase().includes(q))).map(it=>{
  const n=S.lines.filter(l=>l.id===it.id).reduce((s,l)=>s+l.q,0),p=it.p[S.ch];
  return `<button class="item" data-add="${it.id}"><b>${it.name}</b><span class="p ${p?'':'free'}">${p?rp(p):'Gratis'}</span>${n?`<span class="n">${n}</span>`:''}</button>`}).join('');
}
function renderBill(){
 $('lines').innerHTML=S.lines.length?S.lines.map(l=>{
  const g=gross(l),n=net(l),ex=l.add.map(k=>(ADDI[k]||{n:k}).n).join(', ');
  return `<div class="ln"><button class="ed nm" data-edit="${l.u}">${MI[l.id].name}</button><span class="tt">${n<g?`<s>${rp(g)}</s>`:''}${unit(l)?rp(n):'Gratis'}</span><button class="ed ex" data-edit="${l.u}">${ex?`<span>+ ${esc(ex)}</span>`:''}${l.d&&l.d.v?`<span class="ds">Diskon ${dTxt(l.d)}</span>`:''}${!ex&&!(l.d&&l.d.v)?`<span class="ph">+ Tambahan</span>`:''}</button><span class="qty"><button data-dec="${l.u}" aria-label="Kurangi">−</button><span>${l.q}</span><button data-inc="${l.u}" aria-label="Tambah">+</button></span></div>`}).join(''):`<div class="empty">Ketuk menu untuk menambah</div>`;
 $('sub').textContent=rp(subtotal());
 $('gdisc').textContent=S.gd&&S.gd.v?`Diskon ${dTxt(S.gd)}`:'+ Diskon';
 $('gd').textContent=gAmt()?'−'+rp(gAmt()):'';
 $('tot').textContent=rp(total());
 const n=S.lines.reduce((s,l)=>s+l.q,0);
 $('barn').textContent=`${n} item`;$('bart').textContent=rp(total());
 $('go').disabled=!S.lines.length;
 $('go').textContent=S.edit!=null?'Simpan':'Order';
 const eb=$('editbar');eb.hidden=S.edit==null;if(S.edit!=null)$('edittxt').textContent=`Mengedit struk #${orders[S.edit].no} · ${orders[S.edit].day.split('-').reverse().join('/')}`;
}
/* diskon editor */
let D={t:'%',v:0},Dbase=0;
function discUI(){
 return `<div><div class="lbl">Diskon</div><div class="drow"><div class="seg"><button data-dt="%" aria-pressed="${D.t==='%'}">%</button><button data-dt="rp" aria-pressed="${D.t!=='%'}">Rp</button></div><input id="dv" inputmode="numeric" value="${D.v?(D.t==='%'?D.v:D.v.toLocaleString('id-ID')):''}" placeholder="0"></div><div class="chips" style="margin-top:6px">${[5,10,15,20,50].map(p=>`<button class="chip" data-dp="${p}">${p}%</button>`).join('')}</div><div class="mut" id="dprev" style="margin-top:6px"></div></div>`;
}
function bindDisc(root){
 const prev=()=>{const a=discAmt(D,Dbase);root.querySelector('#dprev').textContent=a?`−${rp(a)} → ${rp(Dbase-a)}`:''};
 root.onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.dt){D.t=b.dataset.dt;D.v=0;root.querySelectorAll('[data-dt]').forEach(x=>x.setAttribute('aria-pressed',x===b));root.querySelector('#dv').value=''}
  if(b.dataset.dp){D.t='%';D.v=+b.dataset.dp;root.querySelectorAll('[data-dt]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.dt==='%'));root.querySelector('#dv').value=D.v}
  if(b.dataset.ad){b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true')}
  prev()};
 root.querySelector('#dv').oninput=e=>{let v=+e.target.value.replace(/\D/g,'');if(D.t==='%'){v=Math.min(v,100);e.target.value=v||''}else e.target.value=v?v.toLocaleString('id-ID'):'';D.v=v;prev()};
 prev();
}
let editU=null;
function openLine(u){
 const l=S.lines.find(x=>x.u===u);if(!l)return;editU=u;D={...(l.d||{t:'%',v:0})};Dbase=gross(l);
 $('dlh').textContent=MI[l.id].name;
 $('dlb').innerHTML=`<div><div class="lbl">Tambahan</div><div class="chips">${ADD.map(a=>`<button class="chip" data-ad="${a.k}" aria-pressed="${l.add.includes(a.k)}">${a.n}${a.p?' +'+rp(a.p):''}</button>`).join('')}</div></div>`+discUI();
 bindDisc($('dlb'));$('dl').showModal();
}
$('dlok').onclick=()=>{const l=S.lines.find(x=>x.u===editU);if(l){l.add=[...$('dlb').querySelectorAll('[data-ad][aria-pressed=true]')].map(b=>b.dataset.ad);l.d=D.v?{...D}:null}$('dl').close();renderGrid();renderBill()};
$('dldel').onclick=()=>{S.lines=S.lines.filter(x=>x.u!==editU);$('dl').close();renderGrid();renderBill()};
$('gdisc').onclick=()=>{D={...(S.gd||{t:'%',v:0})};Dbase=subtotal();$('dgb').innerHTML=discUI();bindDisc($('dgb'));$('dg').showModal()};
$('dgok').onclick=()=>{S.gd=D.v?{...D}:null;$('dg').close();renderBill()};
$('dgclr').onclick=()=>{S.gd=null;$('dg').close();renderBill()};

/* pembayaran */
let P={m:'cash',cash:''};
function openPay(){const o=S.edit!=null?orders[S.edit]:null;P={m:o&&o.pm?o.pm:'cash',cash:o&&o.cash?String(o.cash):''};renderPay();$('dpay').showModal()}
function renderPay(){
 const tt=total(),local=S.ch==='local';let h=`<div class="disp"><span class="mut">Total</span><span class="big" style="color:var(--ch)">${rp(tt)}</span></div>`;
 if(!local){h+=`<p class="mut" style="margin:0">Dibayar lewat ${chObj().n}</p>`;$('dpay').classList.remove('wide');$('payb').innerHTML=h;$('payok').disabled=false;return}
 h+=`<div><div class="lbl">Metode bayar</div><div class="meth">${Object.entries(PAY).map(([m,n])=>`<button data-m="${m}" aria-pressed="${P.m===m}">${n}</button>`).join('')}</div></div>`;
 if(P.m==='cash'){
  const c=+P.cash||0,d=c-tt;
  h+=`<div class="disp"><div class="row"><span class="mut">Uang diterima</span><span class="big">${rp(c)}</span></div><div class="row"><span class="mut">Kembalian</span><span class="chg ${c&&d<0?'bad':''}">${!c?'–':d<0?'Kurang '+rp(-d):rp(d)}</span></div></div>`;
  h+=`<div class="quick"><button data-qv="${tt}">Pas</button>${[20000,50000,100000].map(v=>`<button data-qv="${v}">${v/1000}.000</button>`).join('')}</div>`;
  h=`<div class="payg"><div class="pl">${h}</div><div class="pad">${['1','2','3','4','5','6','7','8','9','000','0','⌫'].map(k=>`<button data-k="${k}">${k}</button>`).join('')}</div></div>`;
  $('payok').disabled=c<tt;
 }else $('payok').disabled=false;
 $('dpay').classList.toggle('wide',P.m==='cash');
 $('payb').innerHTML=h;
}
$('payb').onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.m){P.m=d.m;P.cash=''}
 else if(d.qv){P.cash=d.qv}
 else if(d.k){if(d.k==='⌫')P.cash=P.cash.slice(0,-1);else if(P.cash.length<10)P.cash=(P.cash+d.k).replace(/^0+/,'')}
 renderPay()};
$('payok').onclick=()=>{if($('payok').disabled)return;$('dpay').close();checkout()};

function checkout(){
 const local=S.ch==='local',now=Date.now(),old=S.edit!=null?orders[S.edit]:null,day=old?old.day:today();
 const no=old?old.no:String(orders.filter(o=>o.day===day).length+1).padStart(3,'0');
 const o={id:old?old.id:uid4(),no,day,ts:old?old.ts||now:now,time:old?old.time:new Date(now).toLocaleString('id-ID',{dateStyle:'short',timeStyle:'short'}),ch:S.ch,
  pm:local?P.m:S.ch,pay:local?PAY[P.m]:chObj().n,cash:local&&P.m==='cash'?+P.cash:0,
  lines:S.lines.map(l=>({id:l.id,n:MI[l.id].name,cat:MI[l.id].cat,q:l.q,u:unit(l),g:gross(l),ak:[...l.add],add:l.add.map(k=>(ADDI[k]||{n:k}).n),d:l.d,da:Math.round(discAmt(l.d,gross(l))),dt:l.d?dTxt(l.d):''})),
  sub:Math.round(subtotal()),gd:S.gd,ga:Math.round(gAmt()),gt:S.gd?dTxt(S.gd):'',total:total(),void:old?old.void:false};
 if(old){o.edited=now;orders[S.edit]=o}else orders.push(o);
 dirty(o);
 S.lines=[];S.gd=null;S.edit=null;$('bill').classList.remove('open');renderGrid();renderBill();
 if(PR.ch){printOrder(o).then(ok=>{if(ok)toast(`Struk #${o.no} dicetak`);else showReceipt(o)})}else showReceipt(o);
}
const RW=()=>CFG.paper_width==80?48:32;
const center=(t,w)=>{t=String(t);return t.length>=w?t:' '.repeat(Math.floor((w-t.length)/2))+t};
function receiptParts(o){
 const w=RW(),pad=(a,b)=>a+' '.repeat(Math.max(1,w-a.length-b.length))+b,hr='-'.repeat(w);
 const head=[String(CFG.store_name||'').trim(),...(CFG.receipt_header||[])].filter(Boolean);
 const body=[hr,`#${o.no}  ${o.time}`,`${chObj(o.ch).n} - ${o.pay}`];
 if(o.edited)body.push('(Diedit '+new Date(o.edited).toLocaleString('id-ID',{dateStyle:'short',timeStyle:'short'})+')');
 body.push(hr);
 o.lines.forEach(l=>{body.push(l.n);if(l.add&&l.add.length)body.push(`  + ${l.add.join(', ')}`);body.push(pad(`  ${l.q} x ${rp(l.u)}`,rp(l.g)));if(l.da)body.push(pad(`  Diskon ${l.dt}`,'-'+rp(l.da)))});
 body.push(hr,pad('Subtotal',rp(o.sub)));
 if(o.ga)body.push(pad(`Diskon ${o.gt}`,'-'+rp(o.ga)));
 const tot=pad('TOTAL',rp(o.total)),after=[];
 if(o.cash)after.push(pad('Tunai',rp(o.cash)),pad('Kembalian',rp(o.cash-o.total)));
 after.push(hr);
 return{w,head,body,tot,after,foot:(CFG.receipt_footer||[]).filter(Boolean)};
}
function receipt(o){
 const r=receiptParts(o);
 return [...r.head.map(t=>center(t,r.w)),...r.body,r.tot,...r.after,...r.foot.map(t=>center(t,r.w))].join('\n');
}
let rcO=null;
function showReceipt(o){
 rcO=o;$('rcpt').textContent=receipt(o);
 $('paper').innerHTML=`<span class="mut" style="align-self:center">${PR.ch?'Printer tersambung':'Printer belum tersambung'} · kertas ${CFG.paper_width} mm</span>`;
 $('dr').showModal();
}
$('copy').onclick=e=>{try{navigator.clipboard.writeText($('rcpt').textContent).then(()=>toast('Struk tersalin'),()=>toast('Gagal menyalin'))}catch(x){toast('Gagal menyalin')}};

/* ---------- PDF ---------- */
function savePdf(doc,filename){
 try{const a=document.createElement('a');a.href=URL.createObjectURL(doc.output('blob'));a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);toast('PDF diunduh: '+filename)}
 catch(e){toast('Gagal membuat PDF')}
}
const JS=()=>window.jspdf&&window.jspdf.jsPDF;
$('rpdf').onclick=()=>{
 if(!JS()){toast('Pustaka PDF belum termuat');return}
 const paper=CFG.paper_width,txt=receipt(rcO).split('\n'),fs=paper===58?7:10,lh=fs*.3528*1.3,m=4;
 const doc=new (JS())({unit:'mm',format:[paper,txt.length*lh+m*2+4]});
 doc.setFont('courier','normal');doc.setFontSize(fs);
 txt.forEach((t,i)=>doc.text(t,m,m+4+i*lh));
 savePdf(doc,`struk-${rcO.day}-${rcO.no}.pdf`);
};
$('prt').onclick=async()=>{
 if(!PR.ch){const ok=await prPick();if(!ok)return}
 if(await printOrder(rcO))toast(`Struk #${rcO.no} dicetak`);
};

/* ---------- PENJUALAN HARIAN ---------- */
const PMK={Tunai:'cash',QRIS:'qris',Transfer:'tf'};
const pmOf=o=>o.ch==='local'?(PAY[o.pm]?o.pm:(PMK[o.pay]||'cash')):o.ch;
const match=(o,f)=>!f||f==='all'||(f==='local'&&o.ch==='local')||(f.startsWith('local:')&&o.ch==='local'&&pmOf(o)===f.slice(6))||o.ch===f;
const fName=f=>f==='all'?'Semua faktur':f==='local'?'Local':f.startsWith('local:')?'Local · '+PAY[f.slice(6)]:chObj(f).n;
const discOf=o=>(o.ga||0)+o.lines.reduce((a,l)=>a+(l.da||0),0);
const inR=(d,r)=>typeof r==='string'?d===r:d>=r.from&&d<=r.to;
function stats(day,f){
 const os=orders.map((o,i)=>({o,i})).filter(x=>inR(x.o.day,day)&&match(x.o,f)).sort((a,b)=>a.o.ts-b.o.ts),ok=os.filter(x=>!x.o.void).map(x=>x.o),vd=os.filter(x=>x.o.void).map(x=>x.o);
 const s={os,ok,vd,omzet:0,gross:0,di:0,dg:0,items:0,ch:{},pay:{},cat:{},item:{},add:{},hour:{}};
 CH.forEach(c=>s.ch[c.k]={n:0,v:0});
 ok.forEach(o=>{
  s.omzet+=o.total;s.dg+=o.ga||0;
  s.ch[o.ch].n++;s.ch[o.ch].v+=o.total;(s.pay[o.pay]=s.pay[o.pay]||{n:0,v:0,d:0}).n++;s.pay[o.pay].v+=o.total;s.pay[o.pay].d+=discOf(o);
  if(o.ts){const h=new Date(o.ts).getHours();(s.hour[h]=s.hour[h]||{n:0,v:0}).n++;s.hour[h].v+=o.total}
  o.lines.forEach(l=>{
   s.gross+=l.g;s.di+=l.da||0;s.items+=l.q;
   const cat=l.cat||(M.find(m=>m.name===l.n)||{}).cat||'-';
   (s.cat[cat]=s.cat[cat]||{q:0,v:0}).q+=l.q;s.cat[cat].v+=l.g-(l.da||0);
   (s.item[l.n]=s.item[l.n]||{q:0,v:0}).q+=l.q;s.item[l.n].v+=l.g-(l.da||0);
   (l.add||[]).forEach(a=>s.add[a]=(s.add[a]||0)+l.q);
  })});
 return s;
}
const agg=(day,f)=>{const ok=orders.filter(o=>inR(o.day,day)&&!o.void&&match(o,f));return{n:ok.length,v:ok.reduce((a,o)=>a+o.total,0)}};
const ICON={back:'<path d="M15 18l-6-6 6-6"/>',pdf:'<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'};
const ic=k=>`<svg class="i" viewBox="0 0 24 24">${ICON[k]}</svg>`;
const SRC=[{k:'all',n:'Semua sumber',c:'#231a14'},{k:'gofood',n:'GoFood',c:'#00880d'},{k:'grab',n:'GrabFood',c:'#00a35c'},{k:'shopee',n:'ShopeeFood',c:'#ee4d2d'},{k:'local:qris',n:'QRIS',c:'#6d3fc0'},{k:'local:cash',n:'Tunai',c:'#c8321f'},{k:'local:tf',n:'Transfer',c:'#1f5fa8'}];
const srcOf=f=>SRC.find(x=>x.k===f)||{n:fName(f),c:'#231a14'};
/* Penjualan Harian: rentang tanggal (1 klik = satu hari, 2 klik = rentang, klik ke-3 = mulai lagi) */
const PJ={from:today(),to:today(),stage:2,anchor:null,f:'all',open:new Set(),cy:0,cm:0,detail:false};
{const n=new Date();PJ.cy=n.getFullYear();PJ.cm=n.getMonth()}
const MONS=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const shortDay=k=>{const [y,m,d]=k.split('-').map(Number);return `${d} ${MONS[m-1]}`};
const rangeTxt=()=>PJ.from===PJ.to?fmtDay(PJ.from):`${shortDay(PJ.from)} – ${shortDay(PJ.to)} ${PJ.to.slice(0,4)}`;
const rangeDays=()=>Math.round((new Date(PJ.to)-new Date(PJ.from))/864e5)+1;
const short=v=>v>=1e6?(v/1e6).toFixed(1).replace('.',',')+'jt':v>=1e3?Math.round(v/1e3)+'rb':String(v);
function renderPen(){
 $('pivh').dataset.f=PJ.f;
 renderPCal();renderPSum();renderPSrc();renderPInv();
 $('pen').classList.toggle('detail',PJ.detail);
}
function renderPCal(){
 const first=new Date(PJ.cy,PJ.cm,1),dim=new Date(PJ.cy,PJ.cm+1,0).getDate(),lead=(first.getDay()+6)%7,td=today(),mk=`${PJ.cy}-${p2(PJ.cm+1)}`;
 const sums={...(CSUM[mk]||{})},loc={};orders.forEach(o=>{if(!o.void&&o.day.startsWith(mk))loc[o.day]=(loc[o.day]||0)+o.total});for(const k in loc)sums[k]=Math.max(sums[k]||0,loc[k]);
 if(!(mk in CSUM))loadSummary(mk);
 const n=new Date(),atMax=PJ.cy>n.getFullYear()||(PJ.cy===n.getFullYear()&&PJ.cm>=n.getMonth());
 let h=`<div class="pc-h"><button class="pc-nav" data-pcm="-1" aria-label="Bulan sebelumnya"><svg class="i" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></button><b>${MON[PJ.cm]} ${PJ.cy}</b><button class="pc-nav" data-pcm="1" aria-label="Bulan berikutnya" ${atMax?'disabled':''}><svg class="i" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg></button></div><div class="pc-g">${['S','S','R','K','J','S','M'].map(d=>`<span class="wd">${d}</span>`).join('')}${'<span></span>'.repeat(lead)}`;
 for(let d=1;d<=dim;d++){const k=`${mk}-${p2(d)}`,v=sums[k],inr=k>=PJ.from&&k<=PJ.to,cls=[k===td?'tod':'',inr?'inr':'',k===PJ.from?'rs':'',k===PJ.to?'re':'',PJ.stage===1&&k===PJ.anchor?'anc':''].join(' ');
  h+=`<button class="pc-d ${cls}" data-pd="${k}" ${k>td?'disabled':''}><span>${d}</span><small>${v?short(v):''}</small></button>`}
 h+=`</div><div class="pc-f"><span>${PJ.stage===1?'Pilih tanggal akhir untuk rentang':'Ketuk tanggal · ketuk lagi untuk rentang'}</span><button data-ptoday>Hari ini</button></div>`;
 $('pcal').innerHTML=h;
}
function renderPSum(){
 const s=stats({from:PJ.from,to:PJ.to},'all');
 $('psum').innerHTML=`<div class="ps-range">${rangeTxt()}${PJ.from!==PJ.to?` <small>· ${rangeDays()} hari</small>`:''}</div><div class="ps-net"><span>Bersih</span><b>${rp(s.omzet)}</b></div><div class="ps-mini"><div><span>Pendapatan</span><b>${rp(s.gross)}</b></div><div><span>Diskon</span><b class="neg">${s.di+s.dg?'−'+rp(s.di+s.dg):rp(0)}</b></div><div><span>Faktur</span><b>${s.ok.length}</b>${s.vd.length?`<small>${s.vd.length} batal</small>`:''}</div></div>`;
}
function renderPSrc(){
 const A=agg({from:PJ.from,to:PJ.to},'all');
 $('psrc').innerHTML=SRC.map(x=>{const g=agg({from:PJ.from,to:PJ.to},x.k),pct=A.v?Math.round(g.v/A.v*100):0;
  return `<button class="sr ${x.k==='all'?'all':''}" data-src="${x.k}" aria-pressed="${PJ.f===x.k}" style="--c:${x.c}"><span class="dot" style="background:${x.c}"></span><span class="sn">${x.n}<small>${g.n} faktur${x.k!=='all'?` · ${pct}%`:''}</small></span><b>${rp(g.v)}</b>${x.k!=='all'?`<i style="width:${pct}%"></i>`:''}<svg class="i chev" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg></button>`}).join('');
}
function renderPInv(){
 const x=srcOf(PJ.f),s=stats({from:PJ.from,to:PJ.to},PJ.f),disc=s.di+s.dg;
 $('pivh').innerHTML=`<button class="back" data-pback aria-label="Kembali"><svg class="i" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></button><div class="ih-t"><span class="dot" style="background:${x.c}"></span><div><b>${x.n}</b><small>${rangeTxt()} · ${s.ok.length} faktur${s.vd.length?` · ${s.vd.length} batal`:''}</small></div></div><div class="ih-v"><b>${rp(s.omzet)}</b>${disc?`<small>diskon −${rp(disc)}</small>`:''}</div><button class="pdfb" data-pdf><svg class="i" viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>PDF</button>`;
 if(!s.os.length){$('pivl').innerHTML=`<div class="none">Belum ada faktur${PJ.f!=='all'?' dari '+x.n:''} pada ${PJ.from===PJ.to?'hari ini':'rentang ini'}</div>`;return}
 const byDay={};s.os.forEach(e=>(byDay[e.o.day]=byDay[e.o.day]||[]).push(e));
 const multi=Object.keys(byDay).length>1||PJ.from!==PJ.to;
 $('pivl').innerHTML=Object.keys(byDay).sort().reverse().map(day=>{
  const list=byDay[day].slice().reverse(),dt=list.filter(e=>!e.o.void).reduce((a,e)=>a+e.o.total,0);
  return (multi?`<div class="dayh"><span>${fmtDay(day)}</span><b>${rp(dt)}</b></div>`:'')+list.map(({o,i})=>{
   const c=chObj(o.ch),d=discOf(o),gross=o.lines.reduce((a,l)=>a+l.g,0),op=PJ.open.has(o.id);
   return `<article class="ivr ${o.void?'void':''} ${op?'open':''}"><button class="ivr-h" data-iv="${esc(o.id)}" aria-expanded="${op}"><span class="no">#${esc(o.no)}</span><span class="meta"><time>${o.ts?hm(o.ts):esc(o.time)}</time><span class="tag" style="--c:${c.c}">${o.ch==='local'?esc(o.pay):c.n}</span>${o.void?'<span class="vd">Dibatalkan</span>':o.edited?'<span class="ed">Diedit</span>':''}</span><span class="amt">${d?`<s>${rp(gross)}</s><small class="neg">−${rp(d)}</small>`:''}<b>${rp(o.total)}</b></span><svg class="i chev" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button>${op?`<div class="ivr-b"><table class="it">${o.lines.map(l=>`<tr><td class="q">${l.q}×</td><td>${esc(l.n)}${l.add&&l.add.length?`<em>+ ${esc(l.add.join(', '))}</em>`:''}${l.da?`<em class="neg">Diskon ${esc(l.dt)} −${rp(l.da)}</em>`:''}</td><td class="num">${rp(l.g-(l.da||0))}</td></tr>`).join('')}</table><div class="tt"><div><span>Subtotal</span><span>${rp(o.sub)}</span></div>${o.ga?`<div class="neg"><span>Diskon total ${esc(o.gt||'')}</span><span>−${rp(o.ga)}</span></div>`:''}<div class="grand"><span>Total</span><span>${rp(o.total)}</span></div>${o.cash?`<div class="mut"><span>Tunai · kembalian</span><span>${rp(o.cash)} · ${rp(o.cash-o.total)}</span></div>`:''}</div><div class="acts"><button data-rc="${i}">Struk</button>${o.void?'':`<button data-eo="${i}">Edit</button>`}<button data-void="${i}">${o.void?'Pulihkan':'Batalkan'}</button></div></div>`:''}</article>`}).join('')}).join('');
}
$('pen').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.pd){
  const k=d.pd;
  if(PJ.stage===1){PJ.from=k<PJ.anchor?k:PJ.anchor;PJ.to=k<PJ.anchor?PJ.anchor:k;PJ.stage=2;PJ.anchor=null}
  else{PJ.from=PJ.to=k;PJ.anchor=k;PJ.stage=1}
  renderPen();ensureRange(PJ.from,PJ.to);
 }
 else if(d.pcm){PJ.cm+=+d.pcm;if(PJ.cm<0){PJ.cm=11;PJ.cy--}if(PJ.cm>11){PJ.cm=0;PJ.cy++}renderPCal()}
 else if('ptoday' in d){const n=new Date();PJ.from=PJ.to=today();PJ.stage=2;PJ.anchor=null;PJ.cy=n.getFullYear();PJ.cm=n.getMonth();renderPen();ensureRange(PJ.from,PJ.to)}
 else if(d.src){PJ.f=d.src;PJ.detail=matchMedia('(max-width:760px)').matches;renderPen();if(PJ.detail)$('pright').scrollTop=0}
 else if('pback' in d){PJ.detail=false;renderPen()}
 else if(d.iv){PJ.open.has(d.iv)?PJ.open.delete(d.iv):PJ.open.add(d.iv);renderPInv()}
});
function penPdf(f='all'){
 if(!JS()){toast('Pustaka PDF belum termuat');return}
 const RG={from:PJ.from,to:PJ.to},s=stats(RG,f),doc=new (JS())({unit:'mm',format:'a4'});
 if(!doc.autoTable){toast('Pustaka tabel PDF belum termuat');return}
 const red=[200,50,31];
 doc.setFillColor(...red);doc.rect(0,0,210,34,'F');doc.setTextColor(255);
 doc.setFont('helvetica','bold');doc.setFontSize(18);doc.text('The Shawarma — Penjualan',14,14);
 doc.setFont('helvetica','normal');doc.setFontSize(11);doc.text(rangeTxt()+(f!=='all'?' · '+srcOf(f).n:''),14,21);
 doc.setFontSize(20);doc.setFont('helvetica','bold');doc.text(rp(s.omzet),196,16,{align:'right'});
 doc.setFontSize(8);doc.setFont('helvetica','normal');doc.text('Bersih',196,22,{align:'right'});doc.text('Dibuat '+new Date().toLocaleString('id-ID'),14,29);doc.setTextColor(0);
 let first=true;
 const T=(title,head,body,opt={})=>{const sy=first?46:doc.lastAutoTable.finalY+12;first=false;doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text(title,14,sy-2);
  doc.autoTable({startY:sy,head:[head],body,theme:'striped',headStyles:{fillColor:red},styles:{fontSize:9,cellPadding:2},columnStyles:Object.fromEntries(head.map((h,i)=>[i,{halign:i?'right':'left'}])),margin:{left:14,right:14},...opt})};
 T('Ringkasan',['Keterangan','Nilai'],[['Pendapatan (sebelum diskon)',rp(s.gross)],['Diskon',rp(s.di+s.dg)],['Jumlah faktur',s.ok.length],['Faktur dibatalkan',`${s.vd.length} (${rp(s.vd.reduce((a,o)=>a+o.total,0))})`],['BERSIH',rp(s.omzet)]]);
 if(f==='all'){const A=agg(RG,'all');T('Per sumber',['Sumber','Faktur','Jumlah','%'],SRC.filter(x=>x.k!=='all').map(x=>{const g=agg(RG,x.k);return[x.n,g.n,rp(g.v),A.v?Math.round(g.v/A.v*100)+'%':'0%']}).concat([['TOTAL',A.n,rp(A.v),'']]))}
 T('Daftar faktur',['Tanggal','No','Jam','Sumber','Diskon','Total','Status'],s.os.map(({o})=>[o.day.split('-').reverse().join('/'),'#'+o.no,o.ts?hm(o.ts):'',o.ch==='local'?o.pay:chObj(o.ch).n,discOf(o)?'-'+rp(discOf(o)):'',rp(o.total),o.void?'Batal':o.edited?'Diedit':'OK']),{columnStyles:{0:{halign:'left'},1:{halign:'left'},2:{halign:'left'},3:{halign:'left'},4:{halign:'right'},5:{halign:'right'},6:{halign:'left'}}});
 const pc=doc.getNumberOfPages();for(let i=1;i<=pc;i++){doc.setPage(i);doc.setFontSize(8);doc.setTextColor(120);doc.text(`Halaman ${i}/${pc}`,196,290,{align:'right'})}
 savePdf(doc,`penjualan-${PJ.from}${PJ.to!==PJ.from?'_'+PJ.to:''}${f!=='all'?'-'+f.replace(':','-'):''}.pdf`);
}
/* ---------- LAPORAN (detail) ---------- */
function renderReport(){
 const days=[0,1,2,3,4,5].map(n=>dk(dayShift(n)));
 const lbl=(k,i)=>i===0?'Hari ini':i===1?'Kemarin':String(+k.slice(8));
 const custom=!days.includes(R.day);
 $('rtop').innerHTML=`<button class="menub" data-menu aria-label="Menu"><svg class="i" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>`+days.map((k,i)=>`<button class="chip" data-day="${k}" aria-pressed="${R.day===k}">${lbl(k,i)}</button>`).join('')+`<button class="chip" data-pick aria-pressed="${custom}">${custom?R.day.split('-').reverse().join('/'):'Pilih tanggal…'}</button><span class="sp"></span><button class="pdf" data-pdf><svg class="i" viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>PDF</button>`;
 $('rtitle').textContent='Laporan '+fmtDay(R.day);
 const s=stats(R.day,'all'),avg=s.ok.length?s.omzet/s.ok.length:0;
 $('kpi').innerHTML=[['Omzet bersih',rp(s.omzet),1],['Transaksi',s.ok.length],['Rata-rata / transaksi',rp(avg)],['Item terjual',s.items],['Penjualan kotor',rp(s.gross)],['Total diskon',rp(s.di+s.dg)],['Dibatalkan',`${s.vd.length} · ${rp(s.vd.reduce((a,o)=>a+o.total,0))}`]].map(([a,b,h])=>`<div class="${h?'hi':''}"><span>${a}</span><b>${b}</b></div>`).join('');
 const tbl=(head,rows,foot)=>`<table><thead><tr>${head.map((h,i)=>`<th class="${i?'num':''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(r=>`<tr>${r.map((c,i)=>`<td class="${i?'num':''}">${c}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${head.length}" class="mut">Tidak ada data</td></tr>`}</tbody>${foot?`<tfoot><tr>${foot.map((c,i)=>`<th class="${i?'num':''}">${c}</th>`).join('')}</tr></tfoot>`:''}</table>`;
 const chRows=CH.map(c=>[`<span class="dot" style="background:${c.c};display:inline-block"></span> ${c.n}`,s.ch[c.k].n,rp(s.ch[c.k].v),s.omzet?Math.round(s.ch[c.k].v/s.omzet*100)+'%':'0%']);
 const payRows=Object.entries(s.pay).sort((a,b)=>b[1].v-a[1].v).map(([k,v])=>[esc(k),v.n,v.d?'−'+rp(v.d):rp(0),rp(v.v)]);
 const catRows=Object.entries(s.cat).sort((a,b)=>b[1].v-a[1].v).map(([k,v])=>[esc(CATS[k]||k),v.q,rp(v.v)]);
 const itemRows=Object.entries(s.item).sort((a,b)=>b[1].q-a[1].q).map(([k,v],i)=>[`${i+1}. ${esc(k)}`,v.q,rp(v.v)]);
 const addRows=Object.entries(s.add).sort((a,b)=>b[1]-a[1]).map(([k,v])=>[esc(k),v]);
 const hrs=Object.keys(s.hour).map(Number).sort((a,b)=>a-b),hmax=Math.max(1,...hrs.map(h=>s.hour[h].v));
 const hourHTML=hrs.length?hrs.map(h=>`<div class="hb"><span>${p2(h)}:00</span><i style="width:${Math.max(2,s.hour[h].v/hmax*100)}%"></i><span class="num">${s.hour[h].n}× · ${rp(s.hour[h].v)}</span></div>`).join(''):'<p class="mut">Tidak ada data</p>';
 const txRows=s.os.slice().reverse().map(({o,i})=>`<tr class="${o.void?'void':''}"><td><b>#${esc(o.no)}</b>${o.edited?' <small class="mut">(diedit)</small>':''}</td><td>${o.ts?hm(o.ts):esc(o.time)}</td><td>${chObj(o.ch).n}</td><td>${esc(o.pay)}</td><td>${o.lines.map(l=>`${l.q}× ${esc(l.n)}`).join(', ')}</td><td class="num">${discOf(o)?'−'+rp(discOf(o)):''}</td><td class="num"><b>${rp(o.total)}</b></td><td><div class="acts"><button data-rc="${i}">Struk</button>${o.void?'':`<button data-eo="${i}">Edit</button>`}<button data-void="${i}">${o.void?'Pulihkan':'Batalkan'}</button></div></td></tr>`).join('');
 $('cards').innerHTML=
  `<div class="card"><h3>Per channel</h3>${tbl(['Channel','Trx','Omzet','%'],chRows,['Total',s.ok.length,rp(s.omzet),''])}</div>`+
  `<div class="card"><h3>Metode pembayaran</h3>${tbl(['Metode','Trx','Diskon','Jumlah'],payRows,['Total',s.ok.length,(s.di+s.dg)?'−'+rp(s.di+s.dg):rp(0),rp(s.omzet)])}</div>`+
  `<div class="card"><h3>Per kategori</h3>${tbl(['Kategori','Qty','Omzet'],catRows)}</div>`+
  `<div class="card"><h3>Per jam</h3>${hourHTML}</div>`+
  `<div class="card"><h3>Item terjual</h3>${tbl(['Item','Qty','Omzet'],itemRows)}</div>`+
  `<div class="card"><h3>Tambahan &amp; diskon</h3>${tbl(['Tambahan','Qty'],addRows)}<table style="margin-top:10px"><tr><td>Diskon item</td><td class="num">${rp(s.di)}</td></tr><tr><td>Diskon total</td><td class="num">${rp(s.dg)}</td></tr></table></div>`+
  `<div class="card full"><h3>Daftar transaksi (${s.os.length})</h3><div class="scroll"><table style="min-width:760px"><thead><tr><th>No</th><th>Jam</th><th>Channel</th><th>Bayar</th><th>Item</th><th class="num">Diskon</th><th class="num">Total</th><th></th></tr></thead><tbody>${txRows||'<tr><td colspan="8" class="mut">Belum ada transaksi</td></tr>'}</tbody></table></div></div>`;
}
function reportPdf(){
 if(!JS()){toast('Pustaka PDF belum termuat');return}
 const s=stats(R.day,'all'),doc=new (JS())({unit:'mm',format:'a4'});
 if(!doc.autoTable){toast('Pustaka tabel PDF belum termuat');return}
 const red=[200,50,31];let y=16;
 doc.setFont('helvetica','bold');doc.setFontSize(18);doc.text('The Shawarma — Laporan Harian',14,y);
 doc.setFont('helvetica','normal');doc.setFontSize(11);doc.text(fmtDay(R.day),14,y+7);
 doc.setFontSize(8);doc.setTextColor(120);doc.text('Dibuat '+new Date().toLocaleString('id-ID'),14,y+12);doc.setTextColor(0);
 const T=(title,head,body,opt={})=>{const sy=(doc.lastAutoTable?doc.lastAutoTable.finalY:y+14)+9;doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text(title,14,sy-2);
  doc.autoTable({startY:sy,head:[head],body,theme:'grid',headStyles:{fillColor:red},styles:{fontSize:9,cellPadding:1.8},columnStyles:Object.fromEntries(head.map((h,i)=>[i,{halign:i?'right':'left'}])),margin:{left:14,right:14},...opt})};
 const avg=s.ok.length?s.omzet/s.ok.length:0;
 T('Ringkasan',['Keterangan','Nilai'],[['Omzet bersih',rp(s.omzet)],['Jumlah transaksi',s.ok.length],['Rata-rata per transaksi',rp(avg)],['Item terjual',s.items],['Penjualan kotor',rp(s.gross)],['Diskon item',rp(s.di)],['Diskon total',rp(s.dg)],['Transaksi dibatalkan',`${s.vd.length} (${rp(s.vd.reduce((a,o)=>a+o.total,0))})`]]);
 T('Per channel',['Channel','Transaksi','Omzet','%'],CH.map(c=>[c.n,s.ch[c.k].n,rp(s.ch[c.k].v),s.omzet?Math.round(s.ch[c.k].v/s.omzet*100)+'%':'0%']).concat([['TOTAL',s.ok.length,rp(s.omzet),'']]));
 T('Metode pembayaran',['Metode','Transaksi','Diskon','Jumlah'],Object.entries(s.pay).map(([k,v])=>[k,v.n,rp(v.d),rp(v.v)]).concat([['TOTAL',s.ok.length,rp(s.di+s.dg),rp(s.omzet)]]));
 T('Per kategori',['Kategori','Qty','Omzet'],Object.entries(s.cat).sort((a,b)=>b[1].v-a[1].v).map(([k,v])=>[CATS[k]||k,v.q,rp(v.v)]));
 T('Item terjual',['Item','Qty','Omzet'],Object.entries(s.item).sort((a,b)=>b[1].q-a[1].q).map(([k,v])=>[k,v.q,rp(v.v)]));
 if(Object.keys(s.add).length)T('Tambahan',['Tambahan','Qty'],Object.entries(s.add).map(([k,v])=>[k,v]));
 if(Object.keys(s.hour).length)T('Per jam',['Jam','Transaksi','Omzet'],Object.keys(s.hour).map(Number).sort((a,b)=>a-b).map(h=>[p2(h)+':00',s.hour[h].n,rp(s.hour[h].v)]));
 T('Daftar transaksi',['No','Jam','Channel','Bayar','Item','Total','Status'],s.os.map(({o})=>['#'+o.no,o.ts?hm(o.ts):o.time,chObj(o.ch).n,o.pay,o.lines.map(l=>`${l.q}x ${l.n}${l.add&&l.add.length?' (+'+l.add.join(', ')+')':''}`).join('\n'),rp(o.total),o.void?'Batal':o.edited?'Diedit':'OK']),{columnStyles:{0:{halign:'left'},1:{halign:'left'},2:{halign:'left'},3:{halign:'left'},4:{halign:'left',cellWidth:70},5:{halign:'right'},6:{halign:'left'}}});
 const pc=doc.getNumberOfPages();for(let i=1;i<=pc;i++){doc.setPage(i);doc.setFontSize(8);doc.setTextColor(120);doc.text(`Halaman ${i}/${pc}`,196,290,{align:'right'})}
 savePdf(doc,`laporan-the-shawarma-${R.day}.pdf`);
}
function loadForEdit(i){
 const o=orders[i];S.edit=i;S.ch=o.ch;S.gd=o.gd||null;
 S.lines=o.lines.map(l=>{let id=MI[l.id]?l.id:(M.find(m=>m.name===l.n)||{}).id;if(id==null){id='tmp'+uid;const p=Math.max(0,(l.u||0)-(l.ak||[]).reduce((s,k)=>s+(ADDI[k]||{p:0}).p,0));MI[id]={id,cat:l.cat||'-',name:l.n,p:{local:p,gofood:p,grab:p,shopee:p}}}return{u:uid++,id,q:l.q,add:(l.ak||[]).map(String),d:l.d||null}});
 setView('kasir');toast(`Mengedit struk #${o.no}`);
}
/* kalender */
let C={y:0,m:0};
const MON=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
function openCal(){const [y,m]=R.day.split('-').map(Number);C={y,m:m-1};renderCal();$('dd').showModal()}
function renderCal(){
 const first=new Date(C.y,C.m,1),dim=new Date(C.y,C.m+1,0).getDate(),lead=(first.getDay()+6)%7,td=today();
 const mk=`${C.y}-${p2(C.m+1)}`,sums={...(CSUM[mk]||{})},loc={};orders.forEach(o=>{if(!o.void&&o.day.startsWith(mk))loc[o.day]=(loc[o.day]||0)+o.total});for(const k in loc)sums[k]=Math.max(sums[k]||0,loc[k]);if(!(mk in CSUM))loadSummary(mk);
 const nowM=new Date();const atMax=C.y>nowM.getFullYear()||(C.y===nowM.getFullYear()&&C.m>=nowM.getMonth());
 let h=`<div class="cal-h"><button class="ib" data-cm="-1" aria-label="Bulan sebelumnya">${ic('back')}</button><b>${MON[C.m]} ${C.y}</b><button class="ib" data-cm="1" aria-label="Bulan berikutnya" ${atMax?'disabled':''}><svg class="i" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg></button></div><div class="cal-g">${['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(d=>`<span class="wd">${d}</span>`).join('')}${'<span></span>'.repeat(lead)}`;
 for(let d=1;d<=dim;d++){const k=`${C.y}-${p2(C.m+1)}-${p2(d)}`,fut=k>td,v=sums[k];
  h+=`<button class="cd ${k===td?'tod':''}" data-cd="${k}" aria-pressed="${k===R.day}" ${fut?'disabled':''}><span>${d}</span>${v?`<small>${v>=1e6?(v/1e6).toFixed(1).replace('.',',')+'jt':Math.round(v/1000)+'rb'}</small>`:''}</button>`}
 $('calb').innerHTML=h+'</div><p class="mut" style="margin:8px 0 0">Angka kecil = omzet hari itu (rb = ribu, jt = juta)</p>';
}
$('calb').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.cm){C.m+=+b.dataset.cm;if(C.m<0){C.m=11;C.y--}if(C.m>11){C.m=0;C.y++}renderCal()}
 else if(b.dataset.cd){R.day=b.dataset.cd;$('dd').close();renderCur();ensureDay(R.day)}};


/* ---------- SERVER & SINKRON ---------- */
const uid4=()=>(crypto.randomUUID?crypto.randomUUID():'id-'+Date.now().toString(36)+Math.random().toString(36).slice(2,10));
async function api(path,opt={}){
 const r=await fetch(path,{...opt,headers:{'content-type':'application/json',...(opt.headers||{})}});
 if(!r.ok)throw new Error((await r.json().catch(()=>({}))).error||('HTTP '+r.status));
 return r.json();
}
const toServer=o=>({id:o.id,day:o.day,no:o.no,ts:o.ts,channel:o.ch,pay_method:o.pm,cash:o.cash||0,subtotal:o.sub,item_disc:o.lines.reduce((a,l)=>a+(l.da||0),0),gdisc_type:o.gd?(o.gd.t==='%'?'%':'rp'):null,gdisc_value:o.gd?o.gd.v:null,gdisc:o.ga||0,total:o.total,status:o.void?'void':'ok',edited_at:o.edited||null,lines:o.lines,updated_at:o.updated_at||o.ts});
const fromServer=r=>{const gd=r.gdisc_value?{t:r.gdisc_type==='%'?'%':'rp',v:r.gdisc_value}:null;return{id:r.id,no:r.no,day:r.day,ts:r.ts,time:new Date(r.ts).toLocaleString('id-ID',{dateStyle:'short',timeStyle:'short'}),ch:r.channel,pm:r.pay_method,pay:r.channel==='local'?(PAY[r.pay_method]||r.pay_method):chObj(r.channel).n,cash:r.cash,lines:r.lines,sub:r.subtotal,gd,ga:r.gdisc,gt:gd?dTxt(gd):'',total:r.total,void:r.status==='void',edited:r.edited_at||null,updated_at:r.updated_at}};
let syncT=null,syncing=false,lastErr='';
const syncSoon=()=>{clearTimeout(syncT);syncT=setTimeout(syncNow,300)};
async function syncNow(){
 if(syncing){syncSoon();return}
 const list=orders.filter(o=>outbox.has(o.id));
 if(!list.length||!navigator.onLine){renderSync();return}
 syncing=true;renderSync();
 try{
  const r=await api('/api/orders/sync',{method:'POST',body:JSON.stringify({orders:list.map(toServer)})});
  r.done.forEach(id=>outbox.delete(id));persist();lastErr=r.failed.length?r.failed[0].error:'';
 }catch(e){lastErr=e.message}
 syncing=false;renderSync();
}
function renderSync(){
 const n=outbox.size,el=$('sync');if(!el)return;
 const st=!navigator.onLine?'off':syncing?'busy':n?'wait':'ok';
 el.dataset.st=st;el.querySelector('b').textContent=n||'';
 el.title=st==='off'?`Offline · ${n} faktur menunggu`:st==='wait'?`${n} faktur belum terkirim${lastErr?' ('+lastErr+')':''}`:st==='busy'?'Mengirim…':'Semua faktur tersimpan di server';
}
const DAYLOAD={};
async function ensureDay(day,force){
 if(!navigator.onLine)return;if(S.view==='penjualan'&&PJ.from===PJ.to&&PJ.from===day)RLOAD[day]=Date.now();
 if(!force&&DAYLOAD[day]&&Date.now()-DAYLOAD[day]<15000)return;
 DAYLOAD[day]=Date.now();
 try{
  const r=await api('/api/orders?day='+day);let changed=false;
  r.orders.forEach(x=>{const o=fromServer(x),i=orders.findIndex(y=>y.id===o.id);
   if(i<0){orders.push(o);changed=true}
   else if(!outbox.has(o.id)&&(o.updated_at||0)>(orders[i].updated_at||0)){orders[i]=o;changed=true}});
  if(changed){persist();if(S.view==='laporan'&&R.day===day)renderCur();if(S.view==='penjualan')renderPen()}
 }catch(e){}
}
const RLOAD={};
async function ensureRange(from,to,force){
 if(from===to)return ensureDay(from,force);
 if(!navigator.onLine)return;const key=from+'_'+to;
 if(!force&&RLOAD[key]&&Date.now()-RLOAD[key]<15000)return;RLOAD[key]=Date.now();
 try{
  const r=await api(`/api/orders?from=${from}&to=${to}`);let changed=false;
  r.orders.forEach(x=>{const o=fromServer(x),i=orders.findIndex(y=>y.id===o.id);
   if(i<0){orders.push(o);changed=true}
   else if(!outbox.has(o.id)&&(o.updated_at||0)>(orders[i].updated_at||0)){orders[i]=o;changed=true}});
  if(changed){persist();if(S.view==='penjualan')renderPen()}
 }catch(e){}
}
const CSUM={};
async function loadSummary(mk){
 CSUM[mk]={};
 try{const r=await api('/api/summary?month='+mk);r.days.forEach(d=>CSUM[mk][d.day]=d.total);if($('dd').open)renderCal();if(S.view==='penjualan')renderPCal()}catch(e){delete CSUM[mk]}
}
async function loadBoot(){
 try{const b=await api('/api/bootstrap');applyBoot(b);if(S.view==='kasir')renderStatic();else if(S.view!=='pengaturan')renderCur()}
 catch(e){if(!BOOT){$('grid').innerHTML='<div class="empty">Tidak bisa memuat menu. Periksa koneksi internet lalu muat ulang.</div>'}}
}
window.addEventListener('online',()=>{renderSync();syncNow();loadBoot()});
window.addEventListener('offline',renderSync);
setInterval(()=>{syncNow();if(S.view==='penjualan')ensureRange(PJ.from,PJ.to,true);else if(S.view==='laporan')ensureDay(R.day)},20000);

/* ---------- PRINTER BLUETOOTH (ESC/POS) ---------- */
const PR={dev:null,ch:null,wr:false,tries:0};
const BT_SVC=['000018f0-0000-1000-8000-00805f9b34fb','e7810a71-73ae-499d-8c15-faa9aef0c3f2','49535343-fe7d-4ae5-8fa9-9fafd205e455','0000ff00-0000-1000-8000-00805f9b34fb','0000ffe0-0000-1000-8000-00805f9b34fb','0000fee7-0000-1000-8000-00805f9b34fb','0000ae30-0000-1000-8000-00805f9b34fb','0000ae00-0000-1000-8000-00805f9b34fb'];
async function prConnect(dev){
 const srv=await dev.gatt.connect();let found=null;
 for(const svc of await srv.getPrimaryServices()){
  for(const c of await svc.getCharacteristics()){if(c.properties.write||c.properties.writeWithoutResponse){found=c;break}}
  if(found)break;
 }
 if(!found)throw new Error('Karakteristik tulis tidak ditemukan');
 PR.dev=dev;PR.ch=found;PR.wr=!!found.properties.write;PR.tries=0;
 if(!dev._tsListen){dev.addEventListener('gattserverdisconnected',prLost);dev._tsListen=1}
 save('ts_printer',{id:dev.id,name:dev.name});renderPr();
}
function prLost(){PR.ch=null;renderPr();if(PR.dev&&PR.tries<5){PR.tries++;setTimeout(()=>prConnect(PR.dev).catch(()=>{}),2000*PR.tries)}}
async function prPick(){
 if(!navigator.bluetooth){toast('Bluetooth tidak didukung di browser ini. Gunakan Chrome di Android.');return false}
 try{const dev=await navigator.bluetooth.requestDevice({acceptAllDevices:true,optionalServices:BT_SVC});await prConnect(dev);toast('Printer tersambung: '+(dev.name||''));return true}
 catch(e){if(e.name!=='NotFoundError')toast('Gagal menyambung printer: '+e.message);return false}
}
async function prAuto(){
 const want=load('ts_printer',null);
 if(!want||!navigator.bluetooth||!navigator.bluetooth.getDevices)return;
 try{const devs=await navigator.bluetooth.getDevices();const d=devs.find(x=>x.id===want.id)||devs.find(x=>x.name&&x.name===want.name);if(d)await prConnect(d)}catch(e){}
}
function renderPr(){const b=$('prbtn');if(!b)return;b.dataset.st=PR.ch?'ok':'off';b.title=PR.ch?'Printer tersambung: '+(PR.dev.name||''):'Printer belum tersambung'}
const asc=s=>String(s).replace(/[·•]/g,'-').replace(/[×]/g,'x').replace(/[−–—]/g,'-').normalize('NFKD').replace(/[^\x20-\x7E]/g,'');
function escpos(o){
 const r=receiptParts(o),out=[],te=new TextEncoder();
 const raw=(...b)=>out.push(...b),txt=s=>out.push(...te.encode(asc(s)+'\n'));
 raw(0x1B,0x40);raw(0x1B,0x61,1);
 r.head.forEach((t,i)=>{if(i===0){raw(0x1B,0x45,1,0x1D,0x21,0x11);txt(t);raw(0x1D,0x21,0,0x1B,0x45,0)}else txt(t)});
 raw(0x1B,0x61,0);r.body.forEach(txt);
 raw(0x1B,0x45,1);txt(r.tot);raw(0x1B,0x45,0);
 r.after.forEach(txt);
 raw(0x1B,0x61,1);r.foot.forEach(txt);raw(0x1B,0x61,0);
 raw(0x1B,0x64,4);
 return new Uint8Array(out);
}
async function prSend(bytes){
 const c=PR.ch,n=PR.wr?180:20;
 for(let i=0;i<bytes.length;i+=n){
  const part=bytes.slice(i,i+n);
  if(PR.wr&&c.writeValueWithResponse)await c.writeValueWithResponse(part);
  else if(c.writeValueWithoutResponse){await c.writeValueWithoutResponse(part);await new Promise(r=>setTimeout(r,15))}
  else await c.writeValue(part);
 }
}
async function printOrder(o){
 if(!PR.ch)return false;
 try{await prSend(escpos(o));return true}
 catch(e){
  if(PR.wr){PR.wr=false;try{await prSend(escpos(o));return true}catch(x){}}
  toast('Gagal mencetak: '+e.message);return false}
}
$('prbtn').onclick=()=>{renderPrDlg();$('dprn').showModal()};
function renderPrDlg(){
 const nav=!!navigator.bluetooth;
 $('prnb').innerHTML=`<div class="disp"><span class="mut">Status</span><b style="font-size:18px">${PR.ch?'Tersambung · '+esc(PR.dev.name||'Printer'):'Belum tersambung'}</b></div>`+
 (nav?`<p class="mut" style="margin:0">Struk dicetak otomatis setiap selesai order selama printer tersambung. Kertas ${CFG.paper_width} mm (ubah di Pengaturan).</p>`:`<p class="mut" style="margin:0">Browser ini tidak mendukung Bluetooth. Buka aplikasi ini di <b>Chrome</b> pada tablet Android.</p>`);
 $('prnf').innerHTML=(PR.ch?`<button id="prtest">Tes cetak</button><button id="proff">Putuskan</button>`:'')+(nav?`<button class="pri" id="prpick">${PR.ch?'Ganti printer':'Sambungkan printer'}</button>`:'');
}
$('dprn').onclick=async e=>{const b=e.target.closest('button');if(!b)return;
 if(b.id==='prpick'){await prPick();renderPrDlg()}
 else if(b.id==='prtest'){const t={no:'TES',time:new Date().toLocaleString('id-ID',{dateStyle:'short',timeStyle:'short'}),ch:'local',pay:'Tunai',lines:[{n:'Tes printer',q:1,u:1000,g:1000,add:[]}],sub:1000,ga:0,total:1000,cash:0};if(await printOrder(t))toast('Tes cetak terkirim')}
 else if(b.id==='proff'){const d=PR.dev;PR.dev=null;PR.ch=null;save('ts_printer',null);try{d.gatt.disconnect()}catch(x){}renderPr();renderPrDlg()}};

/* ---------- PENGATURAN (gaya spreadsheet) ---------- */
const SET={tab:'menu',menu:[],addons:[],cfg:{},dirty:false};
function openSettings(){
 if(!SET.dirty&&BOOT){SET.menu=BOOT.menu.map(x=>({...x}));SET.addons=BOOT.addons.map(x=>({...x}));SET.cfg={store_name:CFG.store_name,receipt_header:[...(CFG.receipt_header||[])],receipt_footer:[...(CFG.receipt_footer||[])],paper_width:CFG.paper_width}}
 renderSet();
}
const num=v=>v?Number(v).toLocaleString('id-ID'):'0';
function renderSet(){
 $('stabs').innerHTML=[['menu','Menu'],['addons','Tambahan'],['struk','Struk']].map(([k,n])=>`<button data-stab="${k}" aria-pressed="${SET.tab===k}">${n}</button>`).join('');
 $('setstat').textContent=!BOOT?'Memuat…':SET.dirty?'Belum disimpan':'Tersimpan';
 $('setstat').dataset.dirty=SET.dirty?1:0;
 $('setsave').disabled=!SET.dirty;
 const cats=[...new Set(SET.menu.map(m=>m.category).filter(Boolean))];
 if(SET.tab==='menu'){
  $('sheet').innerHTML=`<datalist id="catlist">${cats.map(c=>`<option value="${esc(c)}">`).join('')}</datalist><div class="gs-wrap"><table class="gs"><thead><tr><th class="rn"></th><th>A<br><span>Kategori</span></th><th>B<br><span>Nama</span></th><th>C<br><span>Local</span></th><th>D<br><span>GoFood</span></th><th>E<br><span>GrabFood</span></th><th>F<br><span>ShopeeFood</span></th><th>G<br><span>Aktif</span></th><th></th></tr></thead><tbody>${SET.menu.map((m,i)=>`<tr class="${m.active?'':'off'}"><td class="rn">${i+1}<span class="mv"><button data-mv="${i}:-1" aria-label="Naik">▲</button><button data-mv="${i}:1" aria-label="Turun">▼</button></span></td><td><input data-r="${i}" data-k="category" list="catlist" value="${esc(m.category)}"></td><td><input data-r="${i}" data-k="name" value="${esc(m.name)}" class="wide"></td>${['price_local','price_gofood','price_grab','price_shopee'].map(k=>`<td><input data-r="${i}" data-k="${k}" class="n" inputmode="numeric" value="${num(m[k])}"></td>`).join('')}<td class="c"><input type="checkbox" data-r="${i}" data-k="active" ${m.active?'checked':''}></td><td class="c"><button class="rm" data-rm="${i}" aria-label="Hapus baris">×</button></td></tr>`).join('')}</tbody></table></div><div class="gs-actions"><button data-addrow>+ Tambah baris</button><button data-autofill title="GoFood = Local × 1,75 · GrabFood & ShopeeFood = Local × 1,625">Isi harga online otomatis</button></div>`;
 }else if(SET.tab==='addons'){
  $('sheet').innerHTML=`<div class="gs-wrap"><table class="gs"><thead><tr><th class="rn"></th><th>A<br><span>Nama tambahan</span></th><th>B<br><span>Harga</span></th><th>C<br><span>Aktif</span></th><th></th></tr></thead><tbody>${SET.addons.map((a,i)=>`<tr class="${a.active?'':'off'}"><td class="rn">${i+1}</td><td><input data-r="${i}" data-k="name" value="${esc(a.name)}" class="wide"></td><td><input data-r="${i}" data-k="price" class="n" inputmode="numeric" value="${num(a.price)}"></td><td class="c"><input type="checkbox" data-r="${i}" data-k="active" ${a.active?'checked':''}></td><td class="c"><button class="rm" data-rm="${i}" aria-label="Hapus baris">×</button></td></tr>`).join('')}</tbody></table></div><div class="gs-actions"><button data-addrow>+ Tambah baris</button></div>`;
 }else{
  const c=SET.cfg;
  $('sheet').innerHTML=`<div class="stk"><div class="stk-form"><label>Nama toko<input data-c="store_name" value="${esc(c.store_name||'')}"></label><label>Baris atas struk <small>(satu baris per info: alamat, WhatsApp, Instagram…)</small><textarea data-c="receipt_header" rows="4">${esc((c.receipt_header||[]).join('\n'))}</textarea></label><label>Baris bawah struk<textarea data-c="receipt_footer" rows="3">${esc((c.receipt_footer||[]).join('\n'))}</textarea></label><label>Lebar kertas<select data-c="paper_width"><option value="58" ${c.paper_width==58?'selected':''}>58 mm (32 huruf)</option><option value="80" ${c.paper_width==80?'selected':''}>80 mm (48 huruf)</option></select></label></div><div><div class="lbl">Pratinjau</div><div class="rcpt" id="stkprev"></div></div></div>`;
  stkPrev();
 }
}
function stkPrev(){
 const keep=CFG;CFG={...CFG,...SET.cfg,paper_width:+SET.cfg.paper_width||58};
 const o={no:'001',time:new Date().toLocaleString('id-ID',{dateStyle:'short',timeStyle:'short'}),ch:'local',pay:'Tunai',lines:[{n:'Box Chicken',q:1,u:60000,g:60000,add:['Pedas']},{n:'Nipis Madu',q:2,u:4500,g:9000,add:[]}],sub:69000,ga:0,total:69000,cash:100000};
 $('stkprev').textContent=receipt(o);CFG=keep;
}
const setDirty=()=>{SET.dirty=true;$('setstat').textContent='Belum disimpan';$('setstat').dataset.dirty=1;$('setsave').disabled=false};
$('sheet').addEventListener('input',e=>{
 const t=e.target;
 if(t.dataset.c){const k=t.dataset.c;SET.cfg[k]=k.startsWith('receipt_')?t.value.split('\n').map(x=>x.trim()).filter(Boolean):k==='paper_width'?+t.value:t.value;setDirty();stkPrev();return}
 if(t.dataset.r==null)return;
 const rows=SET.tab==='menu'?SET.menu:SET.addons,row=rows[+t.dataset.r],k=t.dataset.k;
 if(t.type==='checkbox'){row[k]=t.checked?1:0;t.closest('tr').classList.toggle('off',!t.checked)}
 else if(t.classList.contains('n')){const v=+t.value.replace(/\D/g,'')||0;row[k]=v;const pos=t.value.length-t.selectionStart;t.value=v?v.toLocaleString('id-ID'):'';try{t.setSelectionRange(t.value.length-pos,t.value.length-pos)}catch(x){}}
 else row[k]=t.value;
 setDirty();
});
$('sheet').addEventListener('change',e=>{if(e.target.dataset.c==='paper_width'){SET.cfg.paper_width=+e.target.value;setDirty();stkPrev()}});
$('sheet').addEventListener('keydown',e=>{
 const t=e.target;if(t.tagName!=='INPUT'||t.dataset.r==null||e.key!=='Enter')return;
 e.preventDefault();const nx=$('sheet').querySelector(`input[data-r="${+t.dataset.r+1}"][data-k="${t.dataset.k}"]`);if(nx){nx.focus();nx.select()}
});
$('set').addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.stab){SET.tab=d.stab;renderSet()}
 else if('addrow' in d){if(SET.tab==='menu'){const last=SET.menu[SET.menu.length-1];SET.menu.push({category:last?last.category:'',name:'',price_local:0,price_gofood:0,price_grab:0,price_shopee:0,active:1})}else SET.addons.push({name:'',price:0,active:1});setDirty();renderSet();const ins=$('sheet').querySelectorAll('tbody tr:last-child input');if(ins[0])ins[0].focus()}
 else if(d.rm!=null){const rows=SET.tab==='menu'?SET.menu:SET.addons;rows.splice(+d.rm,1);setDirty();renderSet()}
 else if(d.mv){const [i,dir]=d.mv.split(':').map(Number),j=i+dir;if(j<0||j>=SET.menu.length)return;[SET.menu[i],SET.menu[j]]=[SET.menu[j],SET.menu[i]];setDirty();renderSet()}
 else if('autofill' in d){SET.menu.forEach(m=>{m.price_gofood=Math.round(m.price_local*1.75);m.price_grab=Math.round(m.price_local*1.625);m.price_shopee=Math.round(m.price_local*1.625)});setDirty();renderSet();toast('Harga online diisi dari harga Local')}
 else if(b.id==='setsave'){
  if(!navigator.onLine){toast('Offline: sambungkan internet untuk menyimpan');return}
  const bad=SET.menu.find(m=>!String(m.name).trim());if(bad){toast('Ada baris menu tanpa nama');return}
  b.disabled=true;$('setstat').textContent='Menyimpan…';
  try{
   const [m,a,s]=await Promise.all([api('/api/menu',{method:'PUT',body:JSON.stringify({items:SET.menu})}),api('/api/addons',{method:'PUT',body:JSON.stringify({items:SET.addons.filter(x=>String(x.name).trim())})}),api('/api/settings',{method:'PUT',body:JSON.stringify(SET.cfg)})]);
   applyBoot({menu:m.menu,addons:a.addons,settings:s.settings});SET.dirty=false;openSettings();toast('Pengaturan tersimpan')
  }catch(x){toast('Gagal menyimpan: '+x.message);b.disabled=false;$('setstat').textContent='Belum disimpan'}
 }
});

/* ---------- EVENTS ---------- */
const pops=()=>$('chpop').classList.remove('on');
document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!e.target.closest('.bh'))pops();
 if(!b)return;const d=b.dataset;
 if(b.closest('dialog')&&!('close' in d))return;
 if('menu' in d){$('side').classList.add('open');$('sbk').classList.add('on')}
 else if(d.view){setView(d.view)}
 else if(d.ch){S.ch=d.ch;pops();renderStatic()}
 else if(d.cat){S.cat=d.cat;renderStatic()}
 else if(d.add!==undefined){const id=+d.add;let l=S.lines.find(x=>x.id===id&&!x.add.length&&!x.d);if(l)l.q++;else S.lines.push({u:uid++,id,q:1,add:[],d:null});renderGrid();renderBill()}
 else if(d.inc){S.lines.find(x=>x.u==d.inc).q++;renderGrid();renderBill()}
 else if(d.dec){const l=S.lines.find(x=>x.u==d.dec);l.q--;if(l.q<=0)S.lines=S.lines.filter(x=>x!==l);renderGrid();renderBill()}
 else if(d.edit){openLine(+d.edit)}
 else if(d.day){R.day=d.day;renderCur();ensureDay(R.day)}
 else if('pick' in d){openCal()}
 else if('pdf' in d){S.view==='penjualan'?penPdf(PJ.f):reportPdf()}
 else if(d.rc){showReceipt(orders[+d.rc])}
 else if(d.eo){loadForEdit(+d.eo)}
 else if(d.void){const o=orders[+d.void];o.void=!o.void;dirty(o);renderCur();toast(o.void?`#${o.no} dibatalkan`:`#${o.no} dipulihkan`)}
 else if('close' in d){b.closest('dialog').close()}
});
$('sbk').onclick=closeSide;
$('chbtn').onclick=e=>{e.stopPropagation();$('chpop').classList.toggle('on')};
$('clr').onclick=()=>{S.lines=[];S.gd=null;renderGrid();renderBill()};
$('editcancel').onclick=()=>{S.edit=null;S.lines=[];S.gd=null;renderGrid();renderBill();setView(S.back||'penjualan')};
$('go').onclick=openPay;
$('bar').onclick=()=>$('bill').classList.add('open');
$('hide').onclick=()=>$('bill').classList.remove('open');
const mq=matchMedia('(max-width:820px)');const mqf=()=>$('hide').style.display=mq.matches?'grid':'none';mq.addEventListener('change',mqf);mqf();
$('sync').onclick=()=>{syncNow();toast($('sync').title)};
{const b=load('ts_boot',null);if(b)applyBoot(b)}
setView(['laporan','penjualan','pengaturan'].includes(location.hash.slice(1))?location.hash.slice(1):'kasir');
renderSync();renderPr();loadBoot();ensureDay(today());syncNow();prAuto();
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
}
