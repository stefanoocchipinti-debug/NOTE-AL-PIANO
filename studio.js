'use strict';
const Studio=(()=>{
const $=id=>document.getElementById(id);
const el=(tag,attr={},...kids)=>{const e=document.createElement(tag);for(const k in attr)k.startsWith('on')?e[k]=attr[k]:e.setAttribute(k,attr[k]);e.append(...kids);return e};
const sel=(label,opts,on)=>{const s=el('select',{'aria-label':label});opts.forEach(o=>s.add(new Option(Array.isArray(o)?o[1]:o,Array.isArray(o)?o[0]:o)));if(on)s.onchange=on;return s};
const btn=(t,on)=>el('button',{onclick:on},t);
const KEYS=['C','F','B♭','E♭','A♭','D♭','G♭','B','E','A','D','G'];
const rootOf=k=>{const l=L.indexOf(k[0]);return{l,p:(PC[l]+(k[1]==='♭'?11:k[1]==='♯'?1:0))%12}};
const up=(r,dl,st)=>({l:(r.l+dl)%7,p:(r.p+st)%12});
// formule: [gradi (lettera), semitoni]
const F=s=>s.split(' ').map(x=>{const a=(x.match(/[b#]*/)[0]),n=+x.slice(a.length),base=[0,2,4,5,7,9,11][(n-1)%7];return[(n-1)%7,(base+[...a].reduce((t,c)=>t+(c==='b'?-1:1),0)+12)%12]});
const spell=(r,f)=>F(f).map(([dl,st])=>up(r,dl,st));
function store(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}}
const today=()=>new Date().toLocaleDateString('sv');
function logResult(name,errors,count){const all=store('log')||[];all.push({d:today(),name,errors,count});store('log',all.slice(-400))}

// ---------- rigo doppio scorrevole, usato da tutte le sezioni ----------
// battuta: {name, label, treble:[{notes:[{m,n}],dur}], bass:[...]}
function Sheet(box){
 const clefs=el('div',{class:'sclef'}),roll=el('div',{class:'sroll'});box.classList.add('sheet');box.replaceChildren(clefs,roll);
 let last=null,lastCur=-1,marks=[],left=0;
 const VF=()=>Vex.Flow;
 function ctxFor(node,w){const R=new (VF().Renderer)(node,VF().Renderer.Backends.SVG);R.resize(w,235);const c=R.getContext();c.setFillStyle('#1d1d22');c.setStrokeStyle('#1d1d22');return c}
 function drawClefs(){clefs.innerHTML='';const c=ctxFor(clefs,58),t=new (VF().Stave)(8,25,50).addClef('treble'),b=new (VF().Stave)(8,115,50).addClef('bass');
  [t,b].forEach(s=>s.setEndBarType(VF().Barline.type.NONE).setContext(c).draw());new (VF().StaveConnector)(t,b).setType('singleLeft').setContext(c).draw()}
 function note(clef,ev){
  const dotted=sn=>{for(let d=(ev.dur.match(/d/g)||[]).length;d>0;d--)VF().Dot.buildAndAttach([sn],{all:true});return sn};
  if(!ev.notes.length)return ev.rest?dotted(new (VF().StaveNote)({clef,keys:[clef==='bass'?'d/3':'b/4'],duration:ev.dur+'r'})):new (VF().GhostNote)({duration:ev.dur});
  const d=ev.notes.map(q=>{let n=q.n;while(acc(n).length>2)n={l:(n.l+(acc(n)[0]==='♯'?1:6))%7,p:n.p};const a=acc(n).replace(/♯/g,'#').replace(/♭/g,'b'),al=a.length*(a[0]==='b'?-1:1);return{key:L[n.l].toLowerCase()+'/'+(Math.floor((q.m-al)/12)-1),a}});
  const sn=new (VF().StaveNote)({clef,keys:d.map(x=>x.key),duration:ev.dur});d.forEach((x,j)=>{if(x.a)sn.addModifier(new (VF().Accidental)(x.a),j)});
  if(ev.finger){const a=new (VF().Annotation)(String(ev.finger));a.setVerticalJustification(clef==='bass'?VF().Annotation.VerticalJustify.BOTTOM:VF().Annotation.VerticalJustify.TOP);sn.addModifier(a,0)}
  return dotted(sn)}
 function draw(list,cur){
  roll.innerHTML='';marks=[];
  const from=Math.max(0,cur-2),part=list.slice(from,cur+14),widths=part.map(m=>Math.max(150,Math.max(m.treble.length,m.bass.length)*36+48,(m.label||'').length*7+24));
  const total=60+widths.reduce((a,b)=>a+b,0),ctx=ctxFor(roll,total+(box.clientWidth||800));let x=60;
  part.forEach((m,j)=>{
   const w=widths[j],st={treble:new (VF().Stave)(x,25,w),bass:new (VF().Stave)(x,115,w)};
   ctx.setFillStyle('#1d1d22');ctx.setStrokeStyle('#1d1d22');st.treble.setContext(ctx).draw();st.bass.setContext(ctx).draw();
   const groups=[];
   const voice=t=>new (VF().Voice)({num_beats:4,beat_value:4}).setMode(VF().Voice.Mode.SOFT).addTickables(t);
   if(m.join){const t=['treble','bass'].map(c=>m[c].map(ev=>note(c,ev))),tuplets=['treble','bass'].flatMap((c,k)=>groupsOf(m[c].map(ev=>[0,0,ev.fig])).map(g=>new (VF().Tuplet)(t[k].slice(g.from,g.to),{num_notes:g.n,notes_occupied:g.k}))),vs=t.map(voice),f=new (VF().Formatter)();vs.forEach(v=>f.joinVoices([v]));
    const beams=t.map(tick=>VF().Beam.generateBeams(tick));
    f.format(vs,w-44);
    t.forEach((tick,k)=>{const clef=k?'bass':'treble';tick.forEach((sn,z)=>{const g=ctx.openGroup();sn.setStave(st[clef]).setContext(ctx).draw();ctx.closeGroup();const at=m[clef][z].z;(groups[at]=groups[at]||[]).push(g)});tick.forEach((sn,z)=>m[clef][z].notes.forEach((q,x)=>{if(!q.tie)return;const before=z?m[clef][z-1].notes.findIndex(y=>y.m===q.m):-1;if(z&&before<0)return;new (VF().StaveTie)({first_note:z?tick[z-1]:null,last_note:sn,first_indices:[z?before:x],last_indices:[x]}).setContext(ctx).draw()}));beams[k].forEach(b=>b.setContext(ctx).draw())});tuplets.forEach(u=>u.setContext(ctx).draw())}
   else for(const clef of ['treble','bass']){
    if(!m[clef].length)continue;const tick=m[clef].map(ev=>note(clef,ev));
    const v=new (VF().Voice)({num_beats:4,beat_value:4}).setMode(VF().Voice.Mode.SOFT).addTickables(tick);
    let tup=null;if(m.triplets&&clef==='treble')tup=[0,3,6,9].map(k=>new (VF().Tuplet)(tick.slice(k,k+3)));
    new (VF().Formatter)().joinVoices([v]).format([v],w-28);
    tick.forEach((sn,z)=>{const g=ctx.openGroup();if(!(sn instanceof VF().GhostNote))sn.setStave(st[clef]).setContext(ctx).draw();ctx.closeGroup();(groups[z]=groups[z]||[]).push(g)});
    if(tup)tup.forEach(t=>t.setContext(ctx).draw());
   }
   ctx.setFont('Arial',18,'bold');ctx.fillText(m.name||'',x+10,22);ctx.setFont('Arial',12);ctx.fillText(m.label||'',x+10,228);
   marks[from+j]={x,groups};x+=w});
 }
 return{show(list,cur,ev=-1){
  if(!list.length)return;cur=Math.max(0,Math.min(cur,list.length-1));
  if(!clefs.firstChild)drawClefs();
  const moved=list!==last||cur!==lastCur;if(moved){draw(list,cur);last=list;lastCur=cur}
  marks[cur].groups.forEach((gs,z)=>gs&&gs.forEach(g=>g.querySelectorAll('*').forEach(e=>{const col=ev<0||z===ev?'#c2540a':z<ev?'#b9b2a4':'';e.style.fill=col;e.style.stroke=col})));
  if(moved)roll.scrollLeft=marks[cur].x-62;
 }};
}
// mani: chiave di violino = destra (R), chiave di basso = sinistra (L)
let hand=store('hand')||'both';
const active=h=>hand==='both'||hand===h;
const single=q=>[{m:q.m,n:q.n,h:'R'},{m:q.m-12,n:q.n,h:'L'}];
function chord(root,upper){let low=36+root.p;if(low<43)low+=12;return[{m:low,n:root,h:'L'},...place(upper,60).map(q=>({...q,h:'R'}))]}
function hands(steps){const dur=steps.length===1?'w':'q',side=h=>steps.map(s=>({notes:s.filter(q=>q.h===h),dur}));return{treble:side('R'),bass:side('L')}}
// accende i tasti scritti: arancione destra, verde sinistra
function light(step,map=keys,match){const old=match?match.kept(step):new Set;Object.values(map).forEach(k=>k.classList.remove('target','keep'));step.forEach(q=>{const k=map[q.m];if(k&&active(q.h))k.classList.add('target',...(old.has(q.m)?['keep']:[]))})}
// giudica un tasto: serve la nota scritta, nell'ottava scritta.
// Un tasto tenuto dal passo precedente vale già, purché resti giù e ci sia almeno una nota nuova.
function matcher(){const got=new Set,tapped=new Set;let prev={s:[],t:0},carry=new Set,live=new Set;
 const kept=step=>{const want=step.filter(q=>active(q.h)),k=want.filter(q=>q.tie!==false&&carry.has(q.m)&&live.has(q.m)).map(q=>q.m);return new Set(k.length<want.length?k:[])};
 return{got,tapped,kept,reset(){got.clear();tapped.clear();carry=new Set;prev={s:[],t:0}},
 next(down){got.clear();tapped.clear();live=down;carry=new Set(down)},
 press(step,m,screen,down){live=down;const want=step.filter(q=>active(q.h));
  if(!want.some(q=>q.m===m))return step.some(q=>q.m===m)||(performance.now()-prev.t<400&&prev.s.includes(m))?'skip':'bad';
  got.add(m);if(screen)tapped.add(m);const chordal=step.together||want.length>1,old=screen&&step.together?new Set(want.filter(q=>q.tie).map(q=>q.m)):kept(step);
  if(!want.every(q=>(got.has(q.m)||old.has(q.m))&&(screen||!chordal||down.has(q.m))))return'good';
  got.clear();tapped.clear();carry=new Set(down);prev={s:step.filter(q=>!active(q.h)).map(q=>q.m),t:performance.now()};return'done'}}}
function handBar(change){const bar=el('div',{class:'bar hands',role:'group','aria-label':'Quale mano'});
 bar.paint=()=>[...bar.children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.h===hand));
 [['R','Mano destra'],['L','Mano sinistra'],['both','Entrambe']].forEach(([h,t])=>{const b=el('button',{'data-h':h},t);b.onclick=()=>{hand=h;store('hand',h);bar.paint();change()};bar.append(b)});
 bar.paint();return bar}


// ---------- campioni di pianoforte (Salamander Grand Piano, A. Holm, CC BY 3.0), per il browser ----------
const SMP={},SOUNDING=[];let loading=false;
function loadPiano(c){if(loading)return;loading=true;for(let m=21;m<=108;m+=3){const f='piano/'+['C','Ds','Fs','A'][m%12/3]+(Math.floor(m/12)-1)+'v8.mp3';
 fetch(f).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>c.decodeAudioData(b)).then(b=>SMP[m]=b).catch(()=>{})}}
function webPiano(c,freq,t,dur,vol){const m=Math.round(69+12*Math.log2(freq/440)),base=Object.keys(SMP).map(Number).sort((a,b)=>Math.abs(a-m)-Math.abs(b-m))[0];if(base===undefined)return false;
 const s=c.createBufferSource(),g=c.createGain(),v=vol>=.2?.7:.4;s.buffer=SMP[base];s.playbackRate.value=2**((m-base)/12);g.gain.setValueAtTime(v,t);g.gain.setValueAtTime(v,t+dur);g.gain.linearRampToValueAtTime(0,t+dur+.2);s.connect(g).connect(c.destination);s.start(t);s.stop(t+dur+.22);SOUNDING.push(s);s.onended=()=>{const i=SOUNDING.indexOf(s);if(i>=0)SOUNDING.splice(i,1)};return true}

// ---------- metronomo ----------
const M={bpm:80,mode:'all',swing:true,on:false,ctx:null,beat:0,next:0,timer:null,t0:0,hook:null,
 audio(){this.ctx=this.ctx||new (window.AudioContext||window.webkitAudioContext)();this.ctx.resume();if(!window.NativeAudio)loadPiano(this.ctx);return this.ctx},
 tone(freq,t,dur,vol,type='sine'){const c=this.audio();if(window.NativeAudio)return NativeAudio.tone(freq,Math.max(0,t-c.currentTime),dur,vol,type);if(type!=='square'&&window.midiSend&&midiSend(freq,Math.max(0,t-c.currentTime),dur,vol))return;if(type!=='square'&&webPiano(c,freq,t,dur,vol))return;const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(c.destination);o.start(t);o.stop(t+dur+.02)},
 start(){this.stop();const c=this.audio();this.on=true;this.beat=0;this.t0=this.next=c.currentTime+.15;
  this.timer=setInterval(()=>{while(this.next<c.currentTime+.12){const b=this.beat%4,play=this.mode==='all'||(this.mode==='24'&&(b===1||b===3))||(this.mode==='1'&&b===0);
   if(play)this.tone(b===0&&this.mode==='all'?1600:1100,this.next,.05,.35,'square');
   if(this.hook)this.hook(this.beat,this.next);this.beat++;this.next+=60/this.bpm}},25)},
 stop(){clearInterval(this.timer);this.on=false;this.hook=null}};
function reveal(cell){const g=cell.closest('.chart,.ireal');if(!g)return;const r=cell.parentNode.getBoundingClientRect(),o=g.getBoundingClientRect();
 if(r.top<o.top)g.scrollTop-=o.top-r.top+4;else if(r.bottom>o.bottom)g.scrollTop+=r.bottom-o.bottom+4}
function metroBar(){
 const out=el('b',{},M.bpm+' bpm');
 const r=el('input',{type:'range',min:40,max:240,value:M.bpm,'aria-label':'Velocità'});r.oninput=()=>{M.bpm=+r.value;out.textContent=M.bpm+' bpm'};
 const mode=sel('Click',[['all','Click su tutti i tempi'],['24','Solo 2 e 4'],['1','Solo sull’1']],()=>M.mode=mode.value);mode.value=M.mode;
 const b=btn('▶ Metronomo',()=>{M.on?M.stop():M.start();b.textContent=M.on?'■ Ferma':'▶ Metronomo'});
 return el('div',{class:'bar'},b,r,out,mode);
}

// ---------- tastiera ----------
let keys={},handler=null,held=new Set;
function keyboard(){
 const kb=el('div',{class:'kb'});keys={};let w=0;
 for(let m=21;m<=108;m++){const black=[1,3,6,8,10].includes(m%12),k=el('button',{class:black?'b':'w','aria-label':'tasto '+m});
  if(black){k.style.left=(w-.3)*100/52+'%';k.style.width=60/52+'%'}else w++;
  k.onpointerdown=()=>{on(m,true);};kb.append(k);keys[m]=k}
 return kb;
}
function flash(m,cls){const k=keys[m];if(!k)return;k.classList.add(cls);setTimeout(()=>k.classList.remove(cls),250)}
function on(m,screen){stopListen();activity();if(!screen)held.add(m);if(recorder)recorder.on(m,screen);else if($('studio').dataset.mode==='setup')return;if(handler)handler(m,screen)}
const off=m=>{held.delete(m);if(recorder)recorder.off(m)};
const place=(notes,low)=>{let prev=low-1;return notes.map(n=>{let m=36+n.p;while(m<=prev)m+=12;prev=m;return{m,n}})};

// ---------- esercizi (esame e tecniche) ----------
const SCALES=[['Scala maggiore','1 2 3 4 5 6 7'],['Minore naturale','1 2 b3 4 5 b6 b7'],['Minore armonica','1 2 b3 4 5 b6 7'],['Minore melodica','1 2 b3 4 5 6 7']];
const TRIADS=[['Triade maggiore','1 3 5'],['Triade minore','1 b3 5'],['Triade aumentata','1 3 #5'],['Triade diminuita','1 b3 b5'],['sus2','1 2 5'],['sus4','1 4 5']];
const QUADS=[['maj7','1 3 5 7'],['-7','1 b3 5 b7'],['7','1 3 5 b7'],['°7','1 b3 b5 bb7'],['-7(♭5)','1 b3 b5 b7'],['7sus4','1 4 5 b7'],['6','1 3 5 6'],['-6','1 b3 5 6']];
const TECH=[['Struttura 1-2-3-5 (maggiore)','1 2 3 5'],['Struttura 1-♭3-4-5 (minore)','1 b3 4 5'],['Pentatonica maggiore','1 2 3 5 6'],['Pentatonica minore','1 b3 4 5 b7'],['Scala blues','1 b3 4 b5 5 b7'],['Scala soul (blues maggiore)','1 2 b3 3 5 6'],['Bebop maggiore','1 2 3 4 5 b6 6 7'],['Bebop dominante','1 2 3 4 5 6 b7 7'],
 ['Approccio cromatico (maj7)','a'],['Accerchiamento (maj7)','e'],['Motivo 1-2-3-5 sui gradi','m']];
const ALL=[...SCALES,...TRIADS,...QUADS,...TECH];
function sequence(type,form,key){
 const r=rootOf(key),f=ALL.find(x=>x[0]===type)[1];
 if(f==='a'||f==='e'){const sc=spell(r,'1 2 3 4 5 6 7');let q=[];
  place(spell(r,'1 3 5 7'),60).forEach(({m,n},k)=>{
   const below={m:m-1,n:{l:(n.l+6)%7,p:(n.p+11)%12}};
   if(f==='e'){const d=sc[([0,2,4,6][k]+1)%7];let am=m+1;while(am%12!==d.p)am++;q.push({m:am,n:d})}
   q.push(below,{m,n})});return q.map(x=>[x])}
 if(f==='m'){const sc=place(spell(r,'1 2 3 4 5 6 7'),55),all=sc.concat(sc.map(x=>({m:x.m+12,n:x.n})));let q=[];for(let d=0;d<7;d++)[0,1,2,4].forEach(s=>q.push([all[d+s]]));return q}
 let notes=place(spell(r,f),55);
 const inv=k=>notes.slice(k).concat(notes.slice(0,k).map(x=>({m:x.m+12,n:x.n})));
 if(SCALES.some(x=>x[0]===type)||TECH.some(x=>x[0]===type)){const s=notes.concat({m:notes[0].m+12,n:notes[0].n});return s.concat(s.slice(0,-1).reverse()).map(x=>[x])}
 if(form==='arp'){const s=notes.concat({m:notes[0].m+12,n:notes[0].n});return s.concat(s.slice(0,-1).reverse()).map(x=>[x])}
 if(form==='rivarp')return notes.flatMap((_,k)=>inv(k).map(x=>[x]));
 return notes.map((_,k)=>inv(k));
}
function exam(box){
 const type=sel('Esercizio',[],null),form=sel('Forma',[['arp','Arpeggio su e giù'],['rivarp','Rivolti arpeggiati'],['block','Rivolti in accordo']]),key=sel('Tonalità',[['all','12 tonalità per quarte'],...KEYS]);
 [['Scale',SCALES],['Triadi',TRIADS],['Quadriadi',QUADS],['Tecniche di improvvisazione',TECH]].forEach(([g,list])=>{const o=el('optgroup',{label:g});list.forEach(x=>o.append(new Option(x[0])));type.append(o)});
 const title=el('h2'),now=el('div',{class:'big'}),info=el('p'),kb=keyboard(),page=el('div'),sheet=Sheet(page);
 let steps,i,err,times,bars,where;const match=matcher();
 const start=()=>{const ks=key.value==='all'?KEYS:[key.value];steps=ks.flatMap(k=>sequence(type.value,form.value,k).map(s=>({k,s:s.length===1?single(s[0]):chord(rootOf(k),s.map(q=>q.n))})));i=0;err=0;match.reset();times=[];
  bars=[];where=[];let group=[];steps.forEach((st,k)=>{group.push(st);where.push([bars.length,group.length-1]);const nxt=steps[k+1];
   if(group.length===8||!nxt||nxt.k!==st.k){bars.push({name:st.k,label:type.value,...hands(group.map(g=>g.s))});group=[]}});
  form.hidden=![...TRIADS,...QUADS].some(x=>x[0]===type.value);show()};
 function show(){const c=steps[i];if(!c){title.textContent='Finito!';now.textContent='Bravo!';light([]);info.textContent=i+' / '+steps.length+' · errori: '+err;return}
  sheet.show(bars,...where[i]);
  title.textContent=c.k+' · '+type.value;now.textContent=c.s.filter(x=>active(x.h)).map(x=>nm(x.n)).join(' ');light(c.s,keys,match);
  let t=i+' / '+steps.length+' · errori: '+err;
  if(times.length>3){const d=times.slice(-12),beat=60/M.bpm,dev=d.reduce((a,x)=>{const u=x/(beat);const q=Math.max(1,Math.round(u*2))/2;return a+Math.abs(u-q)},0)/d.length;t+=' · regolarità a '+M.bpm+' bpm: '+Math.max(0,Math.round(100-dev*400))+'%'}
  info.textContent=t}
 let last=0;
 handler=(m,screen)=>{const c=steps[i];if(!c)return;const r=match.press(c.s,m,screen,held);if(r==='skip')return;flash(m,r==='bad'?'bad':'good');if(r==='bad')err++;
  if(r==='done'){const t=performance.now()/1000;if(M.on&&last&&t-last<4)times.push(t-last);last=t;i++;if(i===steps.length)logResult(type.value,err,steps.length)}
  show()};
 type.onchange=form.onchange=key.onchange=start;
 listen=()=>source(steps.length,i,k=>({notes:sounding(steps[k].s),dur:steps[k].s.length>2?2:1}),k=>{i=k;show()});
 box.append(metroBar(),el('div',{class:'bar'},type,form,key,btn('Ricomincia',()=>start())),handBar(()=>{match.reset();show()}),title,now,kb,page,info);start();
}

// ---------- accordi e progressioni ----------
const Q={'maj7':{t:'1 3 5 7',s:'1 2 3 4 5 6 7',avoid:[0,5],ra:'3 5 7 9'},
 '-7':{t:'1 b3 5 b7',s:'1 2 b3 4 5 6 b7',avoid:[9],ra:'b3 5 b7 9'},
 '7':{t:'1 3 5 b7',s:'1 2 3 4 5 6 b7',avoid:[5],ra:'3 6 b7 9'},
 '-7(♭5)':{t:'1 b3 b5 b7',s:'1 b2 b3 4 b5 b6 b7',avoid:[1],ra:'b3 b5 b7 1'},
 '7(♭9)':{t:'1 3 5 b7',s:'1 b2 3 4 5 b6 b7',avoid:[5],ra:'3 b6 b7 b9'},
 '-maj7':{t:'1 b3 5 7',s:'1 2 b3 4 5 6 7',avoid:[],ra:'b3 5 7 9'}};
// ogni battuta: accordi scritti come semitoni.lettere.tipo
const P={
 'II–V–I maggiore':['2.1.-7','7.4.7','0.0.maj7','0.0.maj7'],
 'II–V–I minore':['2.1.-7(♭5)','7.4.7(♭9)','0.0.-maj7','0.0.-maj7'],
 'I–VI–II–V':['0.0.maj7','9.5.-7','2.1.-7','7.4.7'],
 'Turnaround':['0.0.maj7','9.5.7','2.1.-7','7.4.7'],
 'Blues a 12 battute':'0.0.7 5.3.7 0.0.7 0.0.7 5.3.7 5.3.7 0.0.7 0.0.7 7.4.7 5.3.7 0.0.7 7.4.7'.split(' ')};
const A=['0.0.maj7 9.5.7','2.1.-7 7.4.7','4.2.-7 9.5.7','2.1.-7 7.4.7','7.4.-7 0.0.7','5.3.maj7 5.3.-7','4.2.-7 9.5.7','2.1.-7 7.4.7'];
const B=['4.2.7','4.2.7','9.5.7','9.5.7','2.1.7','2.1.7','7.4.7','7.4.7'];
P['Rhythm changes']=[...A,...A,...B,...A];
function chart(name,key){const k=rootOf(key);return P[name].flatMap((bar,b)=>{const cs=bar.split(' ');return cs.map((c,j)=>{const[st,dl,...q]=c.split('.'),type=q.join('.'),r=up(k,+dl,+st);return{bar:b,beats:4/cs.length,start:b*4+j*4/cs.length,r,type,name:L[r.l]+acc(r)+type}})})}
const usual=n=>n.startsWith('Blues')?'F':n.startsWith('Rhythm')?'B♭':'C';
function voicing(c,v){const q=Q[c.type],t=q.t.split(' ');
 const f=v==='sh137'?[t[1],t[3]]:v==='sh173'?[t[3],t[1]]:v==='rA'?q.ra.split(' '):v==='rB'?[...q.ra.split(' ').slice(2),...q.ra.split(' ').slice(0,2)]:t.slice(1);
 return chord(c.r,spell(c.r,f.join(' ')))}
function prog(box){
 const name=sel('Progressione',Object.keys(P)),key=sel('Tonalità',KEYS),v=sel('Voicing',[['sh137','Shell 1-3-7'],['sh173','Shell 1-7-3'],['rA','Senza fondamentale A'],['rB','Senza fondamentale B'],['full','Accordo completo']]);
 const grid=el('div',{class:'chart'}),now=el('div',{class:'big'}),info=el('p'),kb=keyboard(),page=el('div'),sheet=Sheet(page);let list,i,err,cells,staff;const match=matcher();
 const start=()=>{list=chart(name.value,key.value);i=0;err=0;match.reset();const bars=[];cells=list.map(c=>{const s=el('span',{},c.name);(bars[c.bar]=bars[c.bar]||el('div')).append(s);return s});grid.replaceChildren(...bars);
  staff=list.map(c=>({name:c.name,label:'battuta '+(c.bar+1),...hands([voicing(c,v.value)])}));show()};
 function show(){cells.forEach((s,k)=>s.className=k===i?'cur':k<i?'done':'');const c=list[i];
  if(!c){now.textContent='Bravo!';light([]);info.textContent=i+' / '+list.length+' · errori: '+err;return}const vs=voicing(c,v.value);sheet.show(staff,i);now.textContent=c.name+': '+vs.filter(x=>active(x.h)).map(x=>nm(x.n)).join(' ');light(vs,keys,match);info.textContent=i+' / '+list.length+' · errori: '+err;reveal(cells[i])}
 handler=(m,screen)=>{const c=list[i];if(!c)return;const r=match.press(voicing(c,v.value),m,screen,held);if(r==='skip')return;flash(m,r==='bad'?'bad':'good');if(r==='bad')err++;
  if(r==='done'){i++;if(i===list.length)logResult(name.value,err,list.length)}show()};
 key.onchange=v.onchange=start;name.onchange=()=>{key.value=usual(name.value);start()};
 listen=()=>source(list.length,i,k=>({notes:sounding(voicing(list[k],v.value)),dur:list[k].beats}),k=>{i=k;show()});
 box.append(el('p',{},'Suona ogni accordo con la disposizione indicata: l’app avanza quando è giusto.'),el('div',{class:'bar'},name,key,v,btn('Ricomincia',()=>start())),handBar(()=>{match.reset();show()}),now,grid,kb,page,info);start();
}

// ---------- improvvisazione ----------
const LEVELS=[['1. Note dell’accordo','Usa solo 1, 3, 5 e 7. Inizia a ottavi sugli arpeggi, poi cambia ordine e nota di partenza.','chord'],
 ['2. Note guida','Sul primo tempo di ogni accordo arriva sulla 3ª o sulla 7ª e collegale con il movimento più piccolo.','guide'],
 ['3. Note di passaggio','Collega le note dell’accordo per grado. Accordali in battere, passaggi in levare.','strong'],
 ['4. Approcci e accerchiamenti','Arriva sulle note dell’accordo da un semitono sotto, o circondale: scala sopra, semitono sotto, nota.','appr'],
 ['5. Pentatoniche e blues','Sul blues usa pentatonica minore e scala blues della tonalità. Ripeti e varia brevi frasi.','penta'],
 ['6. Scale bebop','Aggiungi il cromatismo (♭6 su maj7, 7 maggiore sulla dominante) per tenere in battere le note dell’accordo.','bebop'],
 ['7. Sviluppo del motivo','Inventa 3 o 4 note: ripetile, spostale sul nuovo accordo, cambia il ritmo, lascia pause.','free']];
function classify(c,pc,level,key){
 const rel=(pc-c.r.p+12)%12,q=Q[c.type],tones=F(q.t).map(x=>x[1]),scale=F(q.s).map(x=>x[1]);
 if(tones.includes(rel))return['chord','nota dell’accordo'];
 if(level==='penta'&&[0,3,5,6,7,10].includes((pc-rootOf(key).p+12)%12))return['ok','nota blues'];
 if(level==='bebop'&&((c.type==='maj7'&&rel===8)||(c.type==='7'&&rel===11)))return['ok','cromatismo bebop'];
 if(scale.includes(rel))return q.avoid.includes(rel)?['pass','da usare di passaggio']:['ok','estensione o passaggio'];
 return['out','fuori scala: risolvi di semitono'];
}
function impro(box){ /* note proposte: il tasto premuto resta visibile in blu */
 const level=sel('Livello',LEVELS.map((x,k)=>[k,x[0]])),name=sel('Base',Object.keys(P)),key=sel('Tonalità',KEYS);
 const comp=sel('Accompagnamento',[['full','Accordi'],['none','Solo metronomo']]);
 const tip=el('p',{class:'tip'}),grid=el('div',{class:'chart'}),now=el('div',{class:'big'}),fb=el('p',{class:'fb'}),info=el('p'),kb=keyboard(),page=el('div'),sheet=Sheet(page);
 let staff,list,cells,cur=0,s,timers=[],prev=null;
 const zero=()=>({n:0,chord:0,out:0,strong:0,strongOk:0,appr:0,encl:0,guide:0,arrivi:0});
 const freq=m=>440*Math.pow(2,(m-69)/12);
 function material(c){
  const lv=LEVELS[level.value][2],k=rootOf(key.value),shell=chord(c.r,spell(c.r,Q[c.type].t.split(' ').filter((_,j)=>j===1||j===3).join(' ')));
  let f=Q[c.type].t;if(lv==='guide'){const t=f.split(' ');f=t[1]+' '+t[3]}else if(lv==='strong'||lv==='free')f=Q[c.type].s;
  let notes=place(spell(c.r,f),60);
  if(lv==='penta')notes=place(spell(k,'1 b3 4 b5 5 b7'),60);
  if(lv==='bebop')notes=place(spell(c.r,c.type==='maj7'?'1 2 3 4 5 b6 6 7':c.type==='7'?'1 2 3 4 5 6 b7 7':Q[c.type].s),60);
  if(lv==='appr')notes=notes.flatMap(q=>[{m:q.m-1,n:{l:(q.n.l+6)%7,p:(q.n.p+11)%12}},q]);
  const dur=notes.length>4?'8':'q',low=shell.map(q=>q.h==='L'?q:{m:q.m-12,n:q.n,h:'L'});
  return{name:c.name,label:'proposta',step:[...notes.map(q=>({...q,h:'R'})),...low],treble:notes.map(q=>({notes:[q],dur})),bass:[{notes:low,dur:'w'}]}}
 function paint(k){cur=k;sheet.show(staff,k);const c=list[k];cells.forEach((x,j)=>x.className=j===k?'cur':'');reveal(cells[k]);now.textContent=c.name;light(staff[k].step)}
 function build(){stop();list=chart(name.value,key.value);const bars=[];cells=list.map(c=>{const x=el('span',{},c.name);(bars[c.bar]=bars[c.bar]||el('div')).append(x);return x});grid.replaceChildren(...bars);staff=list.map(material);s=zero();tip.textContent=LEVELS[level.value][1];fb.textContent='Premi Suona: c’è una battuta a vuoto, poi parti.';info.textContent='';paint(0)}
 function stop(){M.stop();timers.forEach(clearTimeout);timers=[];play.textContent='▶ Suona'}
 function run(){build();s=zero();prev=null;const total=P[name.value].length*4;M.start();play.textContent='■ Ferma';
  M.hook=(beat,t)=>{const b=beat-4;if(b<0)return;const pos=b%total,c=list.findIndex(x=>pos>=x.start&&pos<x.start+x.beats),ch=list[c],spb=60/M.bpm,inb=pos-ch.start;
   const delay=(t-M.ctx.currentTime)*1000;timers.push(setTimeout(()=>{paint(c);if(pos===0&&b>0)report()},delay));
   if(comp.value==='full'&&inb===0)voicing(ch,'rA').slice(1).forEach(x=>M.tone(freq(x.m),t,spb*ch.beats*.9,.12,'triangle'))}}
 function report(){if(!s.n)return;const pc=(a,b)=>b?Math.round(a*100/b):0,lv=LEVELS[level.value][2];
  let t='Giro: '+s.n+' note · '+pc(s.chord,s.n)+'% dell’accordo · '+pc(s.n-s.out,s.n)+'% nella scala · in battere '+pc(s.strongOk,s.strong)+'% sull’accordo';
  if(lv==='appr')t+=' · '+s.appr+' approcci, '+s.encl+' accerchiamenti';if(lv==='guide')t+=' · arrivi su 3ª/7ª: '+s.guide+' su '+s.arrivi;
  info.textContent=t;logResult('Impro '+LEVELS[level.value][0],s.out,s.n);s=zero()}
 let lastChord=-1,hist=[];
 handler=m=>{if(staff[cur].step.some(q=>q.h==='L'&&q.m===m))return flash(m,'good');if(m<48)return;const c=list[cur],lv=LEVELS[level.value][2],[cls,txt]=classify(c,m%12,lv,key.value);s.n++;if(cls==='chord')s.chord++;if(cls==='out')s.out++;
  let extra='';
  if(M.on){const u=(M.ctx.currentTime-M.t0)*M.bpm/60,near=Math.round(u);if(Math.abs(u-near)<.2&&near%2===0){s.strong++;if(cls==='chord')s.strongOk++}}
  if(cur!==lastChord){lastChord=cur;s.arrivi++;const rel=(m-c.r.p+120)%12,t=F(Q[c.type].t);if(rel===t[1][1]||rel===t[3][1]){s.guide++;extra=' · arrivo su nota guida ✓'}}
  if(cls==='chord'&&hist.length){const a=hist[hist.length-1],b=hist[hist.length-2];if(Math.abs(a-m)===1){s.appr++;extra=' · approccio ✓';if(b!==undefined&&(b-m)*(a-m)<0&&Math.abs(b-m)<=2){s.encl++;extra=' · accerchiamento ✓'}}}
  hist.push(m);hist=hist.slice(-2);
  fb.textContent=txt+extra;fb.dataset.c=cls;flash(m,cls==='out'?'bad':cls==='pass'?'warn':'good')};
 const play=btn('▶ Suona',()=>M.on?(report(),stop()):run());
 level.onchange=key.onchange=build;name.onchange=()=>{key.value=usual(name.value);build()};
 const bar=metroBar();bar.firstChild.remove();
 listen=()=>{stop();const ev=list.flatMap((c,k)=>{const line=staff[k].treble;return line.map((x,j)=>({k,dur:c.beats/line.length,notes:x.notes.map(q=>({...q})).concat(j?[]:voicing(c,'rA').slice(1).map(q=>({m:q.m,len:c.beats})))}))});
  return{count:ev.length,from:ev.findIndex(e=>e.k===cur),at:j=>ev[j],show:j=>{if(ev[j].k!==cur||!j)paint(ev[j].k)},done:()=>paint(cur)}};
 kb.classList.add('free');box.append(el('div',{class:'bar'},level,name,key,comp),el('div',{class:'bar'},play),handBar(()=>paint(cur)),bar,tip,now,fb,kb,page,grid,info);build();
}

// ---------- ritmo ----------
const R={'Quarti: tutti i tempi':[0,1,2,3],'Sul 2 e 4':[1,3],'Ottavi swing':[0,.5,1,1.5,2,2.5,3,3.5],'Levare (swing)':[.5,1.5,2.5,3.5],'Charleston':[0,1.5],'Anticipo sul levare del 4':[3.5],'Terzine':[0,1/3,2/3,1,4/3,5/3,2,7/3,8/3,3,10/3,11/3],'Sincope':[0,.5,1.5,2.5,3]};
const at=(x,swing)=>swing&&Math.abs(x%1-.5)<.01?Math.floor(x)+2/3:x;
const FIG={'Quarti: tutti i tempi':'q q q q','Sul 2 e 4':'qr q qr q','Ottavi swing':'8 8 8 8 8 8 8 8','Levare (swing)':'8r 8 8r 8 8r 8 8r 8','Charleston':'qd 8 hr','Anticipo sul levare del 4':'hr qr 8r 8','Terzine':'8 8 8 8 8 8 8 8 8 8 8 8','Sincope':'8 q q 8 q'};
function figure(name){const C=(m)=>({m,n:{l:0,p:0}});const bar={name:'',label:name,triplets:name==='Terzine',
  treble:FIG[name].split(' ').map(d=>d.endsWith('r')?{notes:[],rest:true,dur:d.slice(0,-1)}:{notes:[C(72)],dur:d}),bass:[0,1,2,3].map(()=>({notes:[C(48)],dur:'q'}))};
 return Array.from({length:64},(_,k)=>({...bar,name:'battuta '+(k+1)}))}
function rhythm(box){
 const ex=sel('Figura',Object.keys(R)),lat=el('input',{type:'range',min:-200,max:200,value:store('lat')||0,'aria-label':'Compensazione ritardo'}),latv=el('span'),sw=sel('Swing',[['1','Swing'],['0','Ottavi uguali']]);
 const dots=el('div',{class:'dots'}),now=el('div',{class:'big'}),info=el('p'),kb=keyboard(),page=el('div'),sheet=Sheet(page);let res=[],staff,shown=-1,timer;
 const follow=()=>{if(!page.isConnected)return clearInterval(timer);const b=M.on?Math.max(0,Math.floor((M.ctx.currentTime-M.t0)*M.bpm/240)):0;if(b!==shown){shown=b;sheet.show(staff,b%64)}};
 const draw=()=>{staff=figure(ex.value);shown=-1;follow();dots.replaceChildren(...R[ex.value].map(x=>{const d=el('i');d.style.left=at(x,sw.value==='1')*25+'%';return d}),...[0,1,2,3].map(b=>{const u=el('u',{},String(b+1));u.style.left=b*25+'%';return u}));res=[];now.textContent='';info.textContent='Ascolta il metronomo e suona un tasto qualsiasi sui punti indicati.'};
 lat.oninput=()=>{store('lat',+lat.value);latv.textContent='Ritardo audio: '+lat.value+' ms'};lat.oninput();
 handler=m=>{flash(m,'good');if(!M.on){now.textContent='Avvia il metronomo';return}
  const spb=60/M.bpm,t=M.ctx.currentTime-lat.value/1000-M.t0,pos=((t/spb)%4+4)%4;let best=9;
  R[ex.value].forEach(x=>{let d=pos-at(x,sw.value==='1');d-=4*Math.round(d/4);if(Math.abs(d)<Math.abs(best))best=d});
  const ms=Math.round(best*spb*1000),ok=Math.abs(ms)<=60;res.push(ok);res=res.slice(-32);now.textContent=ok?'A tempo ✓':ms<0?'In anticipo di '+-ms+' ms':'In ritardo di '+ms+' ms';
  info.textContent=res.filter(Boolean).length+' a tempo sugli ultimi '+res.length;if(res.length===32){logResult('Ritmo '+ex.value,res.filter(x=>!x).length,32);res=[]}};
 ex.onchange=sw.onchange=draw;
 listen=()=>{M.stop();const hits=R[ex.value].map(x=>at(x,sw.value==='1')),marks=[...new Set([0,1,2,3,...hits])].sort((a,b)=>a-b),ev=[];
  for(let b=0;b<4;b++)marks.forEach((t,z)=>ev.push({dur:(marks[z+1]??4)-t,click:t%1===0,notes:hits.includes(t)?[{m:72}]:[],bar:b}));
  return source(ev.length,0,k=>ev[k],k=>sheet.show(staff,ev[k]?ev[k].bar:0))};
 box.append(metroBar(),el('div',{class:'bar'},ex,sw),el('div',{class:'bar'},latv,lat),dots,now,kb,page,info);draw();timer=setInterval(follow,100);
}

// ---------- routine ----------
const PLAN=[['Scale in 12 tonalità',10,'exam'],['Triadi, quadriadi e rivolti',10,'exam'],['Ritmo con il metronomo',5,'rhythm'],['Accordi sulle progressioni',10,'prog'],['Improvvisazione (un livello alla volta)',15,'impro'],['Trascrivi o impara una frase da un disco',10,null]];
function routine(box){
 const done=store('done-'+today())||[];
 box.append(el('p',{},'Il piano di oggi. Studia lentamente e insisti su ciò che non ti riesce.'));
 PLAN.forEach(([t,min,go],k)=>{const c=el('input',{type:'checkbox','aria-label':t});c.checked=done[k];c.onchange=()=>{done[k]=c.checked;store('done-'+today(),done)};
  box.append(el('div',{class:'row'},c,el('span',{},t+' · '+min+' min'),go?btn('Apri',()=>open(go)):''))});
 const log=(store('log')||[]).slice(-15).reverse();
 box.append(el('h3',{},'Ultimi risultati'),...(log.length?log.map(x=>el('p',{},x.d.split('-').reverse().join('/')+' · '+x.name+' · '+x.count+' note o accordi · errori: '+x.errors)):[el('p',{},'Ancora nessun risultato.')]));
}

// ---------- brani e griglie (stile iReal) ----------
// Lettura del formato irealb:// adattata dal pacchetto ireal-reader
function unscramble(s){let r='';while(s.length>50){const p=s.slice(0,50);s=s.slice(50);if(s.length<2)r+=p;else{const a=p.split('');for(const[from,to]of[[0,5],[10,24]])for(let i=from;i<to;i++){a[49-i]=p[i];a[i]=p[49-i]}r+=a.join('')}}return r+s}
function parseMusic(data){
 const s=unscramble(data).replace(/Kcl/g,'| x ').replace(/LZ/g,' |').replace(/XyQ/g,'   ');
 const re=/<[^>]*>|\([^)]*\)|T\d\d|\*\w|N\d|[A-G][#b]?[\-\+\^\dhob#suadlt]*(?:\/[A-G][#b]?)?|[{}\[\]|Zxrn]/g;
 const bars=[];let cur=[],start=0,first=-1,x;
 const push=()=>{if(cur.length){bars.push(cur);cur=[]}};
 while((x=re.exec(s))){const t=x[0];
  if(t[0]==='<'||t[0]==='('||t[0]==='T'||t[0]==='*'||t==='n')continue;
  if(t==='{'){push();start=bars.length;first=-1}
  else if(t==='}'){push();const end=bars.length;bars.push(...bars.slice(start,first<0?end:first));first=-1}
  else if(t[0]==='N'){if(t==='N1')first=bars.length}
  else if('|[]Z'.includes(t))push();
  else if(t==='x'){if(bars.length)cur=bars[bars.length-1].slice()}
  else if(t==='r'){const two=bars.slice(-2);push();bars.push(...two.map(b=>b.slice()))}
  else cur.push(t)}
 push();return bars;
}
function parseIreal(text){
 const m=/irealb:\/\/([^"'<>\s][^"<>]*)/.exec(text);if(!m)return[];
 let d;try{d=decodeURIComponent(m[1].trim())}catch(e){return[]}
 return d.split('===').map(x=>{const parts=x.split(/=+/).filter(Boolean),k=parts.findIndex(p=>p.startsWith('1r34LbKcu7'));
  if(k<0)return null;const rest=parts.slice(k+1),bpm=rest.map(Number).find(n=>n>=40&&n<=400);
  return{title:parts[0],bpm,bars:parseMusic(parts[k].slice(10))}}).filter(s=>s&&s.bars.length);
}
function parseXml(text){
 const doc=new DOMParser().parseFromString(text,'application/xml'),part=doc.querySelector('part');if(!part)return[];
 const KIND={major:'',minor:'-',augmented:'+',diminished:'o',dominant:'7','major-seventh':'^7','minor-seventh':'-7','diminished-seventh':'o7','augmented-seventh':'+7','half-diminished':'h7','major-minor':'-^7','major-sixth':'6','minor-sixth':'-6','dominant-ninth':'9','major-ninth':'^9','minor-ninth':'-9','dominant-11th':'11','minor-11th':'-11','dominant-13th':'13','major-13th':'^13','minor-13th':'-13','suspended-second':'sus2','suspended-fourth':'sus','power':''};
 const al=n=>n>0?'#'.repeat(n):'b'.repeat(-n);let last=[];
 const bars=[...part.querySelectorAll('measure')].map(ms=>{const cs=[...ms.querySelectorAll('harmony')].map(h=>{const g=q=>(h.querySelector(q)||{}).textContent;if(!g('root-step'))return null;
   let k=KIND[g('kind')]??'';h.querySelectorAll('degree').forEach(d=>{const v=+d.querySelector('degree-value').textContent,a=+((d.querySelector('degree-alter')||{}).textContent||0);if(a)k+=al(a)+v});
   return g('root-step')+al(+g('root-alter')||0)+k+(g('bass-step')?'/'+g('bass-step')+al(+g('bass-alter')||0):'')}).filter(Boolean);
  if(cs.length)last=[cs[cs.length-1]];return cs.length?cs:last.slice()}).filter(b=>b.length);
 const t=doc.querySelector('work-title, movement-title');
 return bars.length?[{title:t?t.textContent:'Brano MusicXML',bars}]:[];
}
const parseText=t=>{let last=[];return t.split(/[|\n]+/).map(b=>b.trim().split(/\s+/).filter(Boolean)).filter(b=>b.length).map(b=>b[0]==='%'?last.slice():(last=b))};

// sigla -> gradi
function formula(q){
 q=q.replace(/♭/g,'b').replace(/♯/g,'#').replace(/Δ|maj|M(?=7|9|13)/g,'^').replace(/min|m(?!\^)/g,'-').replace(/m(?=\^)/g,'-').replace(/dim|°/g,'o').replace(/ø/g,'h').replace(/aug/g,'+').replace(/[()]/g,'');
 const half=/^h|-7b5/.test(q),dimi=/^o/.test(q),minor=/^-/.test(q),major=/\^/.test(q),alt=/alt/.test(q),sus=/sus|^11/.test(q);
 let third=minor||half||dimi?'b3':'3',fifth=half||dimi?'b5':'5',seventh=null,sixth=null,nine=null,thirteen=null,extra=[];
 if(sus)third=/sus2/.test(q)?'2':'4';
 if(/b5/.test(q))fifth='b5';if(/\+|#5/.test(q))fifth='#5';
 if(half)seventh='b7';else if(dimi)seventh=/7/.test(q)?'bb7':null;else if(major)seventh=/7|9|13|\^$/.test(q)?'7':null;else if(/^[-+]?(7|9|11|13)|sus.*(7|9|13)|(7|9|13)sus|alt|h/.test(q))seventh='b7';
 if(/6/.test(q)&&!seventh)sixth='6';
 if(/b9/.test(q))nine='b9';else if(/#9/.test(q))nine='#9';else if(/9|11|13/.test(q))nine='9';
 if(/#11/.test(q))extra.push('#11');else if(/11/.test(q))extra.push('11');if(/13/.test(q)&&!/b13/.test(q))thirteen='13';if(/b13/.test(q))thirteen='b13';
 if(alt){third='3';fifth='b13';seventh='b7';nine='#9'}
 const dom=seventh==='b7'&&third!=='b3'&&!half&&!alt;
 return{third,fifth,seventh,sixth,top:seventh||sixth||'1',dom,
  nine:nine||(half?'1':dom&&fifth==='5'&&thirteen==='b13'?'b9':'9'),thirteen:alt?'b13':thirteen||'13',given:[nine,...extra,thirteen].filter(Boolean)};
}
const SHAPES=[['137','1 – 3 – 7'],['173','1 – 7 – 3'],['37','Solo 3 e 7'],['135','Triade 1 – 3 – 5'],['r0','Stato fondamentale'],['r1','Primo rivolto'],['r2','Secondo rivolto'],['r3','Terzo rivolto'],['drop2','Drop 2'],['rA','Senza fondamentale A (3-5-7-9)'],['rB','Senza fondamentale B (7-9-3-5)'],['full','Accordo con tutte le tensioni']];
function shape(sym_,v){
 const m=/^([A-G])([#b♯♭]?)([^\/]*)(?:\/([A-G][#b♯♭]?))?/.exec(sym_);if(!m)return null;
 const rt=k=>({l:L.indexOf(k[0]),p:(PC[L.indexOf(k[0])]+(/[b♭]/.test(k.slice(1))?11:/[#♯]/.test(k.slice(1))?1:0))%12});
 const r=rt(m[1]+m[2]),f=formula(m[3]),bass=m[4]?rt(m[4]):null;
 const five=f.dom&&f.fifth==='5'?f.thirteen:f.fifth,base=['1',f.third,f.fifth,f.top];
 let d;
 if(v==='137')d=['1',f.third,f.top];else if(v==='173')d=['1',f.top,f.third];else if(v==='37')d=[f.third,f.top];else if(v==='135')d=['1',f.third,f.fifth];
 else if(v==='rA')d=[f.third,five,f.top,f.nine];else if(v==='rB')d=[f.top,f.nine,f.third,five];
 else if(v==='drop2')d=[f.fifth,'1',f.third,f.top];else if(v==='full')d=base.concat(f.given);
 else{const tones=f.top==='1'?base.slice(0,3):base,k=+v[1]%tones.length;d=tones.slice(k).concat(tones.slice(0,k))}
 d=d.filter((x,k)=>d.indexOf(x)===k);
 let notes=spell(r,d.join(' '));
 if(bass){const k=notes.findIndex(n=>n.p===bass.p);if(v==='137'||v==='173')notes[0]=bass;else if(k<0)notes.unshift(bass);else notes=notes.slice(k).concat(notes.slice(0,k))}
 return{root:r,notes,placed:arrange(notes,bass||r,v)};
}
// sinistra: fondamentale (o basso della sigla); destra: l'accordo scelto
const arrange=(notes,low,v)=>chord(low,v==='137'||v==='173'||v==='full'?notes.slice(1):notes);
const transpose=(chord,st)=>st?chord.replace(/(^|\/)([A-G][#b♯♭]?)/g,(_,a,k)=>{const n=rootOf(k[0]+(/[b♭]/.test(k.slice(1))?'♭':/[#♯]/.test(k.slice(1))?'♯':'')),p=(n.p+st)%12;return a+['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'][p]}):chord;
const pretty=c=>c.replace(/\^/g,'Δ').replace(/h7?/,'ø7').replace(/o(?=7|$)/,'°').replace(/b/g,'♭').replace(/#/g,'♯').replace(/\/(.)♭/,'/$1♭');
const twelve=minor=>({title:minor?'II–V–i in 12 tonalità minori':'II–V–I in 12 tonalità maggiori',bpm:100,bars:KEYS.flatMap(k=>{const r=rootOf(k),n=(dl,st)=>{const x=up(r,dl,st);return L[x.l]+acc(x).replace(/♭/g,'b').replace(/♯/g,'#')};
 const c=minor?[n(1,2)+'h7',n(4,7)+'7b9',n(0,0)+'-^7']:[n(1,2)+'-7',n(4,7)+'7',n(0,0)+'^7'];return[[c[0]],[c[1]],[c[2]],[c[2]]]})});

function songs(box){
 const saved=store('songs')||[];
 const all=()=>[...saved,twelve(false),twelve(true),...Object.keys(P).map(n=>({title:n,bars:(()=>{const out=[];chart(n,usual(n)).forEach(c=>(out[c.bar]=out[c.bar]||[]).push(c.name.replace(/♭/g,'b').replace(/♯/g,'#').replace('maj7','^7').replace('-7(b5)','h7').replace('7(b9)','7b9').replace('-maj7','-^7')));return out})()}))];
 let list=all();
 setTimeout(()=>{staffKey='';show()});
 const pick=sel('Brano',list.map((s,k)=>[k,s.title]),()=>{store('song',list[pick.value].title);start()}),
  v={value:store('shape')||'137'},chips=el('div',{class:'chips',role:'group','aria-label':'Tipo di accordo'}),
  NAMES=['1·3·7','1·7·3','3·7','Triade','Fondamentale','1° rivolto','2° rivolto','3° rivolto','Drop 2','Tipo A','Tipo B','Tensioni'],tr=sel('Trasporto',[...Array(12)].map((_,k)=>[k,k?'+'+k+' semitoni':'Tonalità originale']),()=>start()),rep=sel('Ripetizioni',[['1','1x'],['2','2x'],['3','3x']],()=>start()),
  back=sel('Base',[['full','Accordi'],['none','Solo metronomo']]);
 const grid=el('div',{class:'ireal'}),now=el('div',{class:'now'}),info=el('p'),msg=el('p',{class:'fb'}),kb=keyboard(),page=el('div'),sheet=Sheet(page);let staff=[],staffKey='';
 let steps,cells,i,err,hits,done,playing=false,timers=[];const match=matcher();
 const freq=m=>440*Math.pow(2,(m-69)/12);
 function stop(){if(playing){M.stop();timers.forEach(clearTimeout);timers=[];playing=false;playBtn.textContent='▶ Suona a tempo'}}
 function start(){stop();unarm();del.hidden=+pick.value>=saved.length;const s=list[pick.value],bars=Array.from({length:+rep.value},()=>s.bars).flat();steps=[];cells=[];
  grid.replaceChildren(...bars.map((bar,b)=>{const same=b&&bar.join()===bars[b-1].join(),box_=el('div');
   bar.forEach((c,j)=>{const name=transpose(c,+tr.value),span=el('span',{},same?(j?'':'%'):pretty(name)),k=steps.length;span.onclick=()=>{stop();i=k;match.reset();show()};cells.push(span);box_.append(span);steps.push({name,bar:b,start:b*4+j*4/bar.length,beats:4/bar.length})});return box_}));
  i=0;err=0;hits=0;done=false;match.reset();msg.textContent='';show()}
 function show(){cells.forEach((c,k)=>c.className=k===i?'cur':'');const c=steps[i];
  const key_=v.value+'|'+steps.length+'|'+tr.value+'|'+pick.value+'|'+rep.value;if(key_!==staffKey){staffKey=key_;staff=steps.map(x=>{const sh=shape(x.name,v.value),n=sh?sh.placed:[];return{name:pretty(x.name),label:'battuta '+(x.bar+1),...hands([n])}})}if(c)sheet.show(staff,i);
  if(!c){now.textContent='Bravo!';light([]);info.textContent=steps.length+' / '+steps.length+' · errori: '+err;return}
  const s=shape(c.name,v.value);now.textContent=pretty(c.name);light(s&&!(playing&&done)?s.placed:[],keys,match);
  info.textContent=(s?s.placed.filter(x=>active(x.h)).map(x=>nm(x.n)).join(' – '):'sigla non riconosciuta')+' · '+(i+1)+' / '+steps.length+(playing?' · presi: '+hits:' · errori: '+err);
  reveal(cells[i])}
 handler=(m,screen)=>{const c=steps[i];if(!c)return;const s=shape(c.name,v.value);if(!s)return;const r=match.press(s.placed,m,screen,held);if(r==='skip')return;flash(m,r==='bad'?'bad':'good');
  if(r==='bad'){err++;return show()}
  if(r==='done'){if(playing&&pace.value==='wait'){if(back.value==='full')playSeq([[s.placed.filter(x=>x.h==='R').map(x=>x.m),c.beats]]);hits++;msg.textContent='✓';i++;if(i===steps.length){logResult(list[pick.value].title,err,steps.length);stop();msg.textContent='Finito!'}}
   else if(playing){if(!done){done=true;hits++;msg.textContent='✓'}}else{i++;if(i===steps.length)logResult(list[pick.value].title,err,steps.length)}}
  show()};
 function play(){if(playing){stop();return show()}start();playing=true;playBtn.textContent='■ Ferma';
  if(pace.value==='wait'){msg.textContent='Vado avanti quando prendi l’accordo.';return}M.start();
  const total=steps[steps.length-1].start+steps[steps.length-1].beats;
  M.hook=(beat,t)=>{const b=beat-4;if(b<0)return;const spb=60/M.bpm,wait=(t-M.ctx.currentTime)*1000;
   if(b>=total){timers.push(setTimeout(()=>{logResult(list[pick.value].title,steps.length-hits,steps.length);msg.textContent='Finito: '+hits+' accordi presi su '+steps.length;stop()},wait));M.hook=null;return}
   for(let q=b;q<b+1;q+=.5){const k=steps.findIndex(x=>Math.abs(x.start-q)<.01);if(k>=0)timers.push(setTimeout(()=>{i=k;done=false;match.next(held);msg.textContent='';show()},wait+(q-b)*spb*1000))}
   const c=steps.find(x=>b>=x.start-.01&&b<x.start+x.beats);if(!c||back.value==='none')return;const s=shape(c.name,'rA');if(!s)return;
   if(Math.round(b-c.start)===0)s.placed.filter(x=>x.h==='R').forEach(x=>M.tone(freq(x.m),t,spb*c.beats*.9,.12,'triangle'))}}
 const playBtn=btn('▶ Suona a tempo',play),pace=sel('Avanzamento',[['time','A tempo'],['wait','Aspettami']],()=>{stop();show();store('pace',pace.value)});pace.value=store('pace')||'time';
 listen=()=>{stop();return source(steps.length,i,k=>{const sh=shape(steps[k].name,v.value);return{notes:sh?sounding(sh.placed):[],dur:steps[k].beats}},k=>{i=k;done=false;show()})};
 function add(found){if(!found.length){msg.textContent='Non ho riconosciuto il file o il testo.';return}
  saved.push(...found);store('songs',saved);refill(saved.length-found.length);panel.hidden=true;file.value='';area.value='';title.value='';store('song',list[pick.value].title);if(found[0].bpm){M.bpm=found[0].bpm}start();msg.textContent='Importati: '+found.length}
 const file=el('input',{type:'file','aria-label':'File da importare'});
 file.onchange=async()=>{const f=file.files[0];if(!f)return;msg.textContent='Leggo il file…';try{
  if(/\.html?$|\.txt$/i.test(f.name)){add(parseIreal(await f.text()));return}
  const r=await importScore(f),chords=!r.xml?[]:r.xml.includes('irealb://')?parseIreal(r.xml):parseXml(r.xml);
  if(chords.length)add(chords);if(r.title){open('tunes');$('studio').querySelector('.imported').textContent=r.message+(chords.length?' Gli accordi sono in Brani e griglie.':'')}else if(!chords.length)add([])
 }catch(e){msg.textContent='Non riesco a leggere il file: '+e.message}};
 const area=el('textarea',{rows:3,placeholder:'Incolla un link irealb://… oppure scrivi: D-7 | G7 | C^7 | %','aria-label':'Testo da importare'}),title=el('input',{type:'text',placeholder:'Titolo (per accordi scritti)','aria-label':'Titolo'});
 const refill=k=>{list=all();pick.replaceChildren(...list.map((s,n)=>new Option((n<saved.length?'★ ':'')+s.title,n)));pick.value=k};
 const panel=el('div',{class:'panel'},el('p',{},'Scegli un file iReal Pro (.html), MusicXML, MXL o MIDI, oppure incolla il testo.'),file,area,title,
  btn('Aggiungi il testo',()=>{const t=area.value.trim();if(!t)return;const bars=parseText(t);add(t.includes('irealb://')?parseIreal(t):bars.length?[{title:title.value||'Il mio brano',bars}]:[])}));
 panel.hidden=true;
 let armed=0;const unarm=()=>{clearTimeout(armed);armed=0;del.textContent='Togli brano'};
 const del=btn('Togli brano',()=>{const k=+pick.value;if(k>=saved.length)return;if(!armed){del.textContent='Tocca ancora per togliere';armed=setTimeout(unarm,4000);return}
  saved.splice(k,1);store('songs',saved);refill(0);store('song',list[0].title);msg.textContent='Brano tolto.';const m=msg.textContent;start();msg.textContent=m});
 NAMES.forEach((n,k)=>{const id=SHAPES[k][0],c=btn(n,()=>{v.value=id;store('shape',id);paint();start()});c.dataset.v=id;c.title=SHAPES[k][1];chips.append(c)});
 const paint=()=>[...chips.children].forEach(c=>c.setAttribute('aria-pressed',c.dataset.v===v.value));paint();
 const more=el('div',{class:'bar'},tr,rep,back);more.hidden=true;
 const metro=metroBar(),click=metro.lastChild;metro.firstChild.remove();more.append(click);
 metro.prepend(playBtn,pace,btn('Da capo',()=>start()));metro.append(handBar(()=>{match.reset();show()}));metro.append(btn('Opzioni',()=>{more.hidden=!more.hidden}));
 box.classList.add('songs');
 box.append(el('div',{class:'bar'},pick,btn('＋ Importa brano',()=>{panel.hidden=!panel.hidden}),del),panel,chips,metro,more,msg,grid,now,kb,page,info);
 refill(Math.max(0,list.findIndex(s=>s.title===store('song'))));start();
}

// scala della tonalità scelta nel circolo, da suonare con il piano
let circleType=0;
function circle(box,major,minor){
 const TYPES=[['maggiore','1 2 3 4 5 6 7'],['minore naturale','1 2 b3 4 5 b6 b7'],['minore armonica','1 2 b3 4 5 b6 7'],['minore melodica','1 2 b3 4 5 6 7']];
 const pick=sel('Scala da suonare',TYPES.map((t,k)=>[k,(k?minor:major)+' '+t[0]]),()=>{circleType=+pick.value;circle(box,major,minor)});pick.value=circleType;
 const [kind,f]=TYPES[circleType],key=circleType?minor:major;
 handler=null;const r=rootOf(key),up_=place(spell(r,f),55),match=matcher();up_.push({m:up_[0].m+12,n:up_[0].n});
 const seq=up_.concat(up_.slice(0,-1).reverse()),kb=keyboard(),page=el('div'),sheet=Sheet(page),info=el('p'),bars=[];
 for(let k=0;k<seq.length;k+=8)bars.push({name:key+' '+kind,label:k?'scendendo':'salendo',...hands(seq.slice(k,k+8).map(single))});
 let i=0;const show=()=>{if(i<seq.length){sheet.show(bars,Math.floor(i/8),i%8);light(single(seq[i]),keys,match);info.textContent='Suona: '+nm(seq[i].n)+' · scala '+up_.slice(0,7).map(q=>nm(q.n)).join(' ')}else{light([]);info.textContent='Bravo! Scala completata.'}};
 stopListen();
 box.replaceChildren(el('div',{class:'bar'},pick,listenButton(()=>source(seq.length,i,k=>({notes:sounding(single(seq[k])),dur:1}),k=>{i=k;show()}))),handBar(()=>{match.reset();show()}),kb,page,info,el('div',{class:'bar'},btn('Ricomincia',()=>{i=0;match.reset();show()})));
 handler=(m,screen)=>{if(i>=seq.length)return;const r=match.press(single(seq[i]),m,screen,held);if(r==='skip')return;flash(m,r==='bad'?'bad':'good');if(r==='done')i++;show()};show();
}
// ---------- due mani: cinque dita per mano ----------
const LEVELS2=[['w','w'],['h','w'],['w','h'],['h','h'],['q','w'],['w','q'],['q','h'],['h','q'],['q','q'],['8','h'],['h','8'],['8','q'],['q','8'],['8','8']];
const VALUE={w:['semibrevi',4],h:['minime',2],q:['semiminime',1],'8':['crome',.5]};
// otto battute per gradi (o salti di terza) dentro le cinque note; l'ultima chiude sulla tonica
function fiveLine(dur){const n=4/VALUE[dur][1];let p=0;const bars=[];
 for(let b=0;b<32;b++){if(b%8===7){bars.push([{d:0,dur:'w'}]);p=0;continue}const bar=[];
  for(let k=0;k<n;k++){if(b||k){const step=Math.random()<.78?1:2;let q=p+(Math.random()<.5?step:-step);if(q<0)q=p+step;if(q>4)q=p-step;p=q}bar.push({d:p,dur})}
  bars.push(bar)}
 return bars}
function two(box){
 const level=sel('Livello',LEVELS2.map(([r,l],k)=>[k,(k+1)+'. Destra '+VALUE[r][0]+', sinistra '+VALUE[l][0]]),()=>fresh()),
  pos=sel('Posizione',[['C','Do'],['G','Sol'],['D','Re'],['A','La'],['E','Mi'],['B','Si'],['F♯','Fa♯'],['D♭','Re♭'],['F','Fa'],['B♭','Si♭'],['E♭','Mi♭'],['A♭','La♭'],['G♭','Sol♭']].map(([k,t])=>[k,'Posizione di '+t]),()=>fresh()),
  mode=sel('Modo',[['1 2 3 4 5','Maggiore'],['1 2 b3 4 5','Minore']],()=>fresh());
 level.value=store('two')||0;
 const title=el('h2'),info=el('p'),kb=keyboard(),page=el('div'),sheet=Sheet(page),match=matcher();
 let lines,steps,bars,i,err;
 const fresh=()=>{store('two',+level.value);const [r,l]=LEVELS2[level.value];lines={R:fiveLine(r),L:fiveLine(l)};start()};
 function start(){
  const minor=mode.value.includes('b3'),key=minor&&{'D♭':'C♯','G♭':'F♯','A♭':'G♯'}[pos.value]||pos.value,five=spell(rootOf(key),mode.value),right=place(five,60),drop=right[0].m-12>=55?24:12,notes={R:right,L:right.map(q=>({m:q.m-drop,n:q.n}))};
  steps=[];bars=[];
  for(let b=0;b<32;b++){
   const timed={},onsets=new Set;
   for(const h of ['R','L']){let t=0;timed[h]=lines[h][b].map(x=>{const q={...notes[h][x.d],h,dur:x.dur,at:t,end:t+VALUE[x.dur][1],finger:h==='R'?x.d+1:5-x.d};t=q.end;if(active(h))onsets.add(q.at);return q})}
   const times=[...onsets].sort((a,c)=>a-c);
   times.forEach((t,z)=>{const s=['R','L'].filter(active).map(h=>{const q=timed[h].find(x=>x.at<=t&&t<x.end);return{...q,tie:q.at<t}});s.together=true;s.bar=b;s.z=z;s.lead=z?0:t;s.dur=(times[z+1]??4)-t;s.forEach(q=>q.len=q.end-t);s.other=new Set(['R','L'].filter(h=>!active(h)).flatMap(h=>timed[h].map(q=>q.m)));steps.push(s)});
   const side=h=>timed[h].map(q=>({notes:[q],dur:q.dur,finger:q.finger,z:times.filter(t=>t<=q.at).length-1}));
   bars.push({name:'',label:'',join:true,treble:side('R'),bass:side('L')})}
  i=0;err=0;match.reset();show()}
 function show(){const s=steps[i],[r,l]=LEVELS2[level.value];
  title.textContent=s?'Battuta '+(s.bar+1)+' di 32':'Bravo!';
  info.textContent=(s?'':'Errori: '+err+' · ')+'Destra: '+VALUE[r][0]+' · Sinistra: '+VALUE[l][0]+(s?' · errori: '+err:'');
  light(s||[],keys,match);sheet.show(bars,s?s.bar:31,s?s.z:99)}
 handler=(m,screen)=>{const s=steps[i];if(!s)return;if(s.other&&s.other.has(m)&&!s.some(q=>q.m===m))return;const r=match.press(s,m,screen,held);if(r==='skip')return;flash(m,r==='bad'?'bad':'good');if(r==='bad')err++;
  if(r==='done'){i++;if(i===steps.length)logResult('Due mani '+(+level.value+1),err,steps.length)}show()};
 listen=()=>source(steps.length,i,k=>({notes:sounding(steps[k]).filter(q=>!q.tie),dur:steps[k].dur,lead:steps[k].lead}),k=>{i=k;show()});
 box.append(metroBar(),el('div',{class:'bar'},level,pos,mode),
  el('div',{class:'bar'},btn('Nuovo esercizio',()=>fresh()),btn('Da capo',()=>start()),btn('Livello successivo ▶',()=>{level.value=Math.min(LEVELS2.length-1,+level.value+1);fresh()}),handBar(()=>start())),
  title,kb,page,info);
 fresh();
}

const TUNES=`
# livello|titolo|quarti per battuta|accordi|melodia
1|A mezzanotte sai (Au clair de la lune)|4|C C C G C|C C C D|Eh Dh|C E D D|Cw|C C C D
1|Alle meine Entchen|4|C C F C G C|C D E F|Gh Gh|A A A A|Gw|F F F F|Eh Eh
1|Alouette|4|C G C C|Cq. De E E|De Ce De Ee C G,|Cq. De E E|De Ce De Ee C C
1|Aura Lee|4|C D7 G7 C|C F E F|G D Gh|F E D E|Fw
1|Fra Martino|4|C C C C C C C C|C D E C|C D E C|E F Gh|E F Gh|Ge Ae Ge Fe E C|Ge Ae Ge Fe E C|C G, Ch|C G, Ch
1|Girogirotondo|4|C C G C|G G A G|E G Gh|F F G F|D F Fh
1|Hot Cross Buns|4|C C C C|E D Ch|E D Ch|Ce Ce Ce Ce De De De De|E D Ch
1|Inno alla gioia|4|C G C G C G C C G C G G C G C G+C|E E F G|G F E D|C C D E|Eq. De Dh|E E F G|G F E D|C C D E|Dq. Ce Ch|D D E C|D Ee Fe E C|D Ee Fe E D|C D G,h|E E F G|G F E D|C C D E|Dq. Ce Ch
1|Jingle Bells (ritornello)|4|C C C F F G G C C C C F F C G7 C C C C C F C D7 G C C C C F C G7 C|G, E D C|G,h. G,e G,e|G, E D C|A,w|A, F E D|B,w|G G F D|Ew|G, E D C|G,w|G, E D C|A,w|A, F E D|G G G G|A G F D|Ch Gh|E E Eh|E E Eh|E G Cq. De|Ew|F F Fq. Fe|F E E Ee Ee|E D D E|Dh Gh|E E Eh|E E Eh|E G Cq. De|Ew|F F Fq. Fe|F E E Ee Ee|G G F D|Cw
1|Mary aveva un agnellino|4|C C G C C C G C|E D C D|E E Eh|D D Dh|E G Gh|E D C D|E E E E|D D E D|Cw
1|Stella stellina (Twinkle)|4|C F+C F+C G+C C+F C+G C+F C+G|C C G G|A A Gh|F F E E|D D Ch|G G F F|E E Dh|G G F F|E E Dh
1|When the Saints|4|C C C C C C C G7|z C E F|Gw|z C E F|Gw|z C E F|Gh Eh|Ch Eh|Dw
1|Sul ponte di Avignone|4|C G C G|C C Ch|D D Dh|E F G C|D E Dh
1|Hänschen klein|4|C C G C G G C C|G E Eh|F D Dh|C D E F|G G Gh|G E Eh|F D Dh|C E G G|Cw
1|Jolly Old Saint Nicholas|4|C G Am Em F C D7 G|E E E E|D D Dh|C C C C|Eh Gh|A, A, A, A,|G, G, Ch|D D D D|Dw
1|Kumbaya|4|- C F C F C G C C|z z C E|G G Gh|A A Gh|z z C E|G G Gh|F E Dh|z z C E|G G Gh|F E Dh
1|Go Tell Aunt Rhody|4|C G C G|Eh D C|Ch D D|F E D C|Gh Gh
1|London Bridge|4|C C G C C C G C|G A G F|E F Gh|D E Fh|E F Gh|G A G F|E F Gh|Dh Gh|E C Ch
1|Ten Little Indians|4|C C G C|C Ce Ce C C|C E G G|D De De D D|B, D G, G,
1|This Old Man|4|C C F G C G C C|G E Gh|G E Gh|A G F E|D E Fh|E F G C|C C C C|C D E F|G D Dh
2|Amazing Grace|3|- C C F C C C G G C C F C C G7 C|G,|Ch Ee Ce|Eh D|Ch A,|G,h G,|Ch Ee Ce|Eh D|Gh.|Gh E|Gq. Ee Ge Ee|Ch G,|A,q. Ce Ce A,e|G,h G,|Ch Ee Ce|Eh D|Ch.
2|Auld Lang Syne|4|- C G C F C G F+G C|z z z G,|Cq. Ce C E|Dq. Ce D E|Cq. Ce E G|Ah. A|Gq. Ee E C|Dq. Ce D E|Cq. A,e A, G,|Ch.
2|Away in a Manger|3|- C F C G C F G C|G|G Fq E|E D C|C B, A,|G,h G|G A G|G E C|D E F|Eh.
2|Baa Baa Black Sheep|4|C F+C F+C G+C|C C G G|Ae Be ce Ae Gh|F F E E|D D Ch
2|Bella ciao|2|- Am Am Am Am Am Am Am Am Dm Dm Dm Am Am Am E7 E7 Am|E,e A,e B,e|C A,|ze E,e A,e B,e|C A,|ze E,e A,e B,e|C B,e A,e|C B,e A,e|E E|E De Ee|F F|F z|ze Fe Ee De|F E|E z|ze Ee De Ce|B, E|B, C|A,h
2|Buon compleanno|3|- C G7 G7 C C F C+G7 C|Ge Ge|A G c|Bh Ge Ge|A G d|ch Ge Ge|g e c|B A fe fe|e c d|ch
2|Clementine|3|- C C C G7 G7 C G7 C|Ce Ce|C G, Ee Ee|E C Ce Ee|G G Fe Ee|Dh De Ee|F F Ee De|E C Ce Ee|D G, B,e De|Ch
2|Deck the Halls|4|C C G C C C G C G C G G C C G C|Gq. Fe E D|C D E C|De Ee Fe De Eq. De|C B, Ch|Gq. Fe E D|C D E C|De Ee Fe De Eq. De|C B, Ch|Dq. Ee F D|Eq. Fe G D|Ee F#e G Ae Be c|B A Gh|Gq. Fe E D|C D E C|De Ee Fe De Eq. De|C B, Ch
2|Funiculì funiculà (ritornello)|3|C C G7 C|G G G|G E G|F F F|F D F
2|Kalinka|2|Am E7 Am E7|Eq. Ce|De Ce B,e Ce|Dq. B,e|Ce B,e A,e E,e
2|Michael Row the Boat|4|C F C Em Dm C G7 C|C E Gq. Ee|G A Gh|E G Aq. Ge|Gh z z|E G Gq. Ee|F E Dh|C D Eq. De|D C Ch
2|Nella vecchia fattoria|4|C F+C C+G C C F+C C+G C|C C C G,|A, A, G,h|E E D D|Ch. z|C C C G,|A, A, G,h|E E D D|Cw
2|Oh Susanna|2|- C C C G7 C C C+G7 C|Ce De|E G|Gq. Ae|G E|Cq. De|E E|D C|Dh|Ce De
2|O Tannenbaum|3|- C C Dm G7|G,|Ce. Cs Cq. De|Ee. Es Eq. Ee|D E F|B, D C
2|Pop Goes the Weasel|3|C C G7 C|C Ce D De|E Ge Eq Ce|C Ce D De|Eq. Ce z
2|Red River Valley|4|- C C C G7 C C C7 F G7 C|z z G, C|E E E E|D C Eh|z G, C E|G F Eh|Dh z z|G F E E|D C D E|G F A, A,|G, B, C D|Cw
2|Row Your Boat|3|C C C C G7 C|Cq. Cq.|Cq De Eq.|Eq De Eq Fe|Gh.|ce ce ce Ge Ge Ge|Ee Ee Ee Ce Ce Ce
2|Santa Lucia|3|C G7 G7 C|G G c|Bh B|F F A|Gh G
2|Silent Night|3|C C C C G G C C F F C C F F C C G G C C C G C C|Gq. Ae G|Eh.|Gq. Ae G|Eh.|dh d|Bh.|ch c|Gh.|Ah A|cq. Be A|Gq. Ae G|Eh.|Ah A|cq. Be A|Gq. Ae G|Eh.|dh d|fq. de Bq|ch.|eh.|c G E|Gq. Fe D|Ch.|Ch.
2|Skip to My Lou|4|C C G7 G7 C C G7 C|E E C C|E E Gh|D D B, B,|D D Fh|E E C C|E E Gh|D E F D|Ch Ch
2|Swing Low, Sweet Chariot|4|C F C G7|Eh Ch|Ee Ce C C A,|Ce Ce Ce Ee Gq. Ge|Ge Eh.
2|Tu scendi dalle stelle|3|C C G7 C|G G A|G G E|F F G|Fh E
2|We Wish You a Merry Christmas|3|- C F D7 G E7 Am F+G7 C|G,|C Ce De Ce B,e|A, A, A,|D De Ee De Ce|B, G, G,|E Ee Fe Ee De|C A, G,e G,e|A, D B,|Ch
2|Yankee Doodle|4|C+G C+G C+F G+C|C C D E|C E Dh|C C D E|Ch B,h
2|Molly Malone|3|- G Em Am D7|D|G G G|Gh A|B B B|Bh d
2|Camptown Races|4|C C C G7 C C G7 C|G G E G|A G Eh|z E Dh|z E Dh|G G E G|A G Eh|Dq. Ee Fe Ee D|Ch. z
2|She'll Be Coming Round|4|- C C C C C C G7|z z G, A,|C C C C|A, G, E, G,|Ch. z|z z C D|E E E E|G E D C|Dh. z
2|Sakura|4|Am Am Dm Am Am Am Dm E|A A Bh|A A Bh|A B c B|A Be Ae Fh|E C E F|E Ee Ce B,h|A B c B|A Be Ae Fh
2|Joy to the World|2|C C G7 C F G C|cq Be. As|Gq. Fe|E D|Cq. Ge|Aq Aq|Bq. Be|cq z
3|Adeste fideles|4|- C G C G Am+G C+G G|z z z C|Ch G, C|Dh G,h|E D E F|Eh D C|Ch B, A,|B, C D E|B,h A,e G,q.
3|Angels We Have Heard on High|4|C G C C|E E E G|Gq. Fe Eh|E D E G|Eq. De Ch
3|God Rest Ye Merry Gentlemen|4|- Am E7 Am E7|z z z A,|A, E E D|C B, A, G,|A, B, C D|Eh. A,
3|God Save the King|3|C F+G C+Am Dm+G C G+C|C C D|B,q. Ce D|E E F|Eq. De C|D C B,|Ch.
3|Good King Wenceslas|4|C F C+G C|C C C D|C C G,h|A, G, A, B,|Ch Ch
3|Greensleeves|3|- Am G Am E7 Am G Am+E7 Am C C G E7 Am Am E7 E7 C C G E7 Am E7 Am Am|A|ch d|eq. fe e|dh B|Gq. Ae B|ch A|Aq. G#e A|Bh G#|Eh.|gh.|gq. f#e e|dh B|Gq. Ae B|ch A|Aq. G#e A|Bh G#|Eh.|gh.|gq. f#e e|dh B|Gq. Ae B|cq. Be A|G#q. F#e G#|Ah.|Ah.
3|Hava Nagila|4|E E Am E|Eh. G#e Fe|E G#h z|G#q. A#e G# F|E Ah z
3|Il Danubio blu|3|- C C C G7 G7 G7 G7 C|C|C E G|G g g|z e e|C C E|G G g|g f f|z B, B,|B, D A
3|La donna è mobile|3|C G7 G7 C|G G G|Bq. Ae F|F F F|Aq. Ge E
3|La marsigliese (inizio)|4|- G G C D7|z z De. Ds De|G G A A|dq. Be Ge. Gs Be. Gs|Eh cq. Ae|Gw
3|La primavera (Vivaldi)|4|- C C C C C G|z z z C|E E E De Ce|G z z Ge Fe|E E E De Ce|G z z Ge Fe|E F G F|E Dh C
3|La sorpresa (Haydn)|2|C G7 F+C G7|Ce Ce Ee Ee|Ge Ge Eq|Fe Fe De De|B,e B,e G,q
3|Largo (Dal Nuovo Mondo)|4|C C F+G C C C F+G C|Eq. Ge Gh|Eq. De Ch|Dq. Ee G E|Dw|Eq. Ge Gh|Eq. De Ch|Dq. Ee Dq. Ce|Cw
3|Lago dei cigni|4|Am Am F+Dm Am|eh Ae Be ce de|eq. ce eq. ce|eq. Ae ce Ae Fe ce|Ah. z
3|Libiamo ne' lieti calici|3|- F F C7 F|C|A A A|Ah G|F F F|Fh E
3|Marcia nuziale (Wagner)|2|- C C F C|G,|Cq Ce. Cs|Ch|G,q De. B,s|Ch
3|Marcia di Radetzky|2|C C G7 C|z Ge Ge|Gq Ge Ge|Gq Ge Ge|cq Gq
3|Mattino (Grieg)|3|C C C G|Ge Ee De Ce De Ee|Ge Ee De Ce Ds Es Ds Es|Ge Ee Ge Ae Ee Ae|Ge Ee De Ce z
3|Minuetto in Sol (Bach/Petzold)|3|G C C G C G D7 G|d Ge Ae Be ce|d G G|e ce de ee f#e|g G G|c de ce Be Ae|B ce Be Ae Ge|F# Ge Ae Be Ge|Ah.
3|Scarborough Fair|3|Am Am G Am C Am D Am|A, A,h|E Eh|B,q. Ce B,|A,h.|z E G|A G E|F# D E|Eh.
3|The House of the Rising Sun|3|- Am C D F Am C E7 E7|A,|A,h B,|Ch E|Dh C|A,h.|A,h A|Gh E|Eh.|Eh
3|Toreador (Carmen)|4|C G7 F C|G Ae. Gs E E|Ee. Ds E Fq. Ee|A, D Ch|Cw
3|What Child Is This|3|- Am G Am E7|A,|Ch D|Eq. Fe E|Dh B,|G,q. A,e B,
3|Valzer della bella addormentata|3|C C G7 C|c Bq A#|Bh A|G F# G|Eh.
3|Swanee River (Old Folks)|4|C F C G7|Eh D C|E D C c|A ch.|Gh. z
3|Danny Boy (Londonderry Air)|4|- C F C G7|z B,e C D|Eq. De E A|G E D C|A,h z C|Dq. Ce D E
3|Can-can|2|C G7 C C G7|Ch|De Fe Ee De|Gq Gq|Ge Ae Ee Fe|Dq Dq
3|Guglielmo Tell|2|C C G7 C|Ge Gs Gs Ge Gs Gs|Ge Gs Gs cq|Ge Gs Gs Ge Gs Gs|ce de eq
4|Canone (Pachelbel)|4|C G Am Em F C F G|e c d e|d B c d|c A B c|B G A B|A F G A|G E G F|A c B A|B c d B
4|Eine kleine Nachtmusik|4|G G D7 D7|Gq ze De Gq ze De|Ge De Ge Be dq z|cq ze Ae cq ze Ae|ce Ae F#e Ae D z
4|Für Elise|3|- Am Am E Am Am Am E Am|ee d#e|ee d#e ee Be de ce|Aq ze Ce Ee Ae|Bq ze Ee G#e Be|cq ze Ee ee d#e|ee d#e ee Be de ce|Aq ze Ce Ee Ae|Bq ze Ee ce Be|Ah
4|Habanera (Carmen)|2|Dm Dm A7 Dm|de c#e|ce ce Be A#e|Ae Ae G#e Ge|Fe Ee Fe Ge
4|Marcia alla turca (Mozart)|2|- Am Am C Am|Bs As G#s As|cq ds cs Bs cs|eq fs es d#s es|bs as g#s as bs as g#s as|c'h
4|Nel castello del re della montagna|4|Am Am Am Am|A,e B,e Ce De Ee Ce Eq|D#e B,e D#q De A#,e Dq|A,e B,e Ce De Ee Ce Ee Ae|Ge Ee Ce Ee Gh
4|Sinfonia n. 40 (Mozart)|4|- Gm Gm Cm D7|ebe de|d ebe de d ebe de|d bbq z bbe ae|g ge fe eb ebe de|c cq z z
4|Sonata facile K545 (Mozart)|4|C G7 C F+C|ch e G|Bq. cs ds ch|ah g c'|g fe es fs eh
4|The Entertainer|4|- C C+F C+G7 C|De D#e|Ee cq Ee cq Ee ce|ch ze ce de d#e|ee ce de eq Be dq|cw
4|Gymnopédie n. 1|3|G D G D|z f# a|g f# c#|B c# d|Ah.
4|Il barbiere di Siviglia (Largo al factotum)|3|C C G7 C|ce ce ce ce ce ce|eq ce eq ce|de de de de de de|fq de fq de
1|Three Blind Mice|3|C G7 C C G7 C|Eq. Dq.|Ch.|Eq. Dq.|Ch.|Gq. Fq Fe|Eh.
1|Humpty Dumpty|3|C G7 C G7|E G F|A G Ge Ge|c B A|Gh.
1|Itsy Bitsy Spider|3|- C G7 C C|G,|C Ce C De|Eq. Eq Ee|Dq Ce Dq Ee|Cq. z
1|Fuchs, du hast die Gans gestohlen|4|C C F C|C D E F|G G Gh|A F c A|Gh Gh
1|Kuckuck, Kuckuck|3|C C G7 C|G Eh|G Eh|D C D|Ch.
1|Summ, summ, summ|4|C G C C|G F Eh|D E F D|E F G E|D E Ch
1|Il était un petit navire|2|C G7 C C|Ce Ce Ce De|Eq Cq|De De De Ee|Ch
1|Ihr Kinderlein kommet|4|- C C G7 C|z z z G|G E G G|E G F E|D F F D|E C Ch
2|Ninna nanna (Brahms)|3|- C C C G7 G7 G7 G7 C|Ee Ee|Gq. Ee Eq|G z Ee Ge|c Bq. Ae|A G De Ee|F D De Ee|F z De Fe|Be Ae G B|ch.
2|My Bonnie|3|- C F C G7|G,|E D C|D C A,|G, E,h|z z G,
2|Hush, Little Baby|4|C G7 G7 C|G,e Eq Ee Fe Ee D|Dh. z|G,e Dq De Ee De C|Ch. z
2|What Shall We Do with the Drunken Sailor|2|Dm Dm C C Dm Dm C Dm|Ae Ae As Ae As|Ae De Fe Ae|Ge Ge Gs Ge Gs|Ge Ce Ee Ge|Ae Ae As Ae As|Ae Be ce de|ce Ae Ge Ee|Dq Dq
2|Morning Has Broken|3|C Dm G7 F+C|C E G|ch.|dh.|Bq Ae G
2|Il contadinello allegro (Schumann)|4|- C F C G7|C|Fh A c|fh. e|d c Bh|ch. z
3|Ding Dong Merrily on High|4|C F+G C G7|c c de ce Be Ae|Gq. Ae G E|E A G F|Eh Eh
3|Hark! The Herald Angels Sing|4|- C C+G C G|G,|C Cq. B,e C|E E D z|G G Gq. Fe|E D Eh
3|Home on the Range|3|- C F C D7|G,|G, C D|Eh Ce B,e|A, F F|Fh Fe Fe
3|Loch Lomond|4|- F Dm Bb C7|C|Fq. Fe F Ge Ae|G F D C|D Fq. Fe G|Ah.
3|Humoresque (Dvořák, inizio)|2|C G7 C G7|Ce. Ds Ce. Ds|Ee. Gs Ae. Gs|ce. ds ce. ds|ee. gs gq
3|Ave Maria (Schubert, inizio)|4|C Am F C|Eh. De Ee|Gh. z|Fq. Ee D Ce De|Ew
`;
// ---------- canzoni a due mani (pubblico dominio) ----------
const TIERS=['Facilissime','Facili','Medie','Difficili'];
const DUR={'4':'w','3':'hd','2':'h','1.5':'qd','1':'q','0.75':'8d','0.5':'8','0.25':'16'};
function parseBar(text){return text.trim().split(/\s+/).map(t=>{const k=t.match(/^([A-Ga-gz])(#|b(?=[b,']?[whqes]?\.?$)|)([,']?)([whqes]?)(\.?)$/);
 const beats={w:4,h:2,'':1,q:1,e:.5,s:.25}[k[4]]*(k[5]?1.5:1);if(k[1]==='z')return{rest:true,beats};
 const l=L.indexOf(k[1].toUpperCase()),a=k[2]==='#'?1:k[2]?-1:0,p=(PC[l]+a+12)%12;
 return{beats,n:{l,p},m:(k[1]===k[1].toLowerCase()?72:60)+PC[l]+a+(k[3]===','?-12:k[3]?12:0)}})}
// sinistra costruita dagli accordi, più mossa al crescere della difficoltà
function leftHand(chords,beats,tier,low){
 const out=[],parts=chords.split('+');
 parts.forEach(c=>{const k=c.match(/^([A-G])([#b]?)(m?)(7?)/),l=L.indexOf(k[1]),a=k[2]==='#'?1:k[2]?-1:0;
  let root=low+((PC[l]+a+12)%12);if(PC[l]>=7&&root-12>=36)root-=12;
  const tone=(dl,st)=>({m:root+st,n:{l:(l+dl)%7,p:(PC[l]+a+st+12)%12}}),
   one=tone(0,0),three=tone(2,k[3]?3:4),five=tone(4,7),b=beats/parts.length,
   put=(q,d)=>{for(const v of [4,3,2,1.5,1,.75,.5,.25])while(d>=v-.001){out.push({...q,beats:v});d-=v}};
  if(tier===1||b<1.5){if(DUR[b])put(one,b);else{put(one,1);put(five,b-1)}}
  else if(tier===2){if(b===3){put(one,2);put(five,1)}else{put(one,b/2);put(five,b/2)}}
  else{const d=tier===3?1:.5,pat=b===3&&tier===3?[one,five,three]:b===3?[one,five,three,five,three,five]:[one,five,three,five];
   for(let t=0,n=0;t<b-.001;t+=d,n++)put(pat[n%pat.length],d)}});
 return out}
const rests=len=>{const out=[];for(const b of [4,3,2,1.5,1,.5,.25])while(len>=b-.001){out.push({rest:true,beats:b});len-=b}return out};
let TUNE_LIST;
function tuneList(){return TUNE_LIST||(TUNE_LIST=TUNES.trim().split('\n').filter(r=>r[0]!=='#').map(r=>{const [tier,title,beats,chords,...bars]=r.split('|');return{tier:+tier,title,beats:+beats,chords:chords.split(' '),bars}}).sort((a,b)=>a.tier-b.tier||a.title.localeCompare(b.title,'it')))}
function tuneBars(s){const right=s.bars.map(parseBar),len=b=>b.reduce((t,q)=>t+q.beats,0),low=Math.min(...right.flat().filter(q=>!q.rest).map(q=>q.m))<60?36:48;
 return right.map((r,k)=>({R:r,L:s.chords[k]==='-'?rests(len(r)):len(r)<s.beats&&k===right.length-1?leftHand(s.chords[k].split('+')[0],len(r)>=1?len(r):1,1,low):leftHand(s.chords[k],s.beats,s.tier,low)}))}
// dalle note di ogni mano ai passi da suonare e alle battute da disegnare
function fullSong(s){const one=tuneBars(s),len=b=>b.R.reduce((t,q)=>t+q.beats,0);let out=one.slice(),times=1;
 while(out.length<30){const last=out[out.length-1],join=len(last)<s.beats&&len(last)+len(one[0])<=s.beats;
  if(join)out[out.length-1]={R:last.R.concat(one[0].R),L:last.L.concat(one[0].L)};
  out=out.concat(one.slice(join?1:0));times++}
 return{bars:out,times}}
function together(barsIn){const steps=[],bars=[];
 barsIn.forEach((bar,b)=>{const timed={},onsets=new Set,other=new Set;
  for(const h of ['R','L']){let t=0;timed[h]=bar[h].map(x=>{const q={...x,h,at:t,end:t+x.beats,notes:x.notes||(x.rest?[]:[x])};q.rest=!q.notes.length;t=q.end;if(!q.rest){if(!active(h))q.notes.forEach(n=>other.add(n.m));else if(q.notes.some(n=>!n.tie))onsets.add(q.at)}return q})}
  const times=[...onsets].sort((a,c)=>a-c),first=steps.length;
  times.forEach((t,z)=>{const s=['R','L'].filter(active).flatMap(h=>{const q=timed[h].find(x=>x.at<=t+.001&&t<x.end-.001);return q?q.notes.map(n=>({...n,h,tie:n.tie||q.at<t-.001,len:q.end-t})):[]});s.lead=z?0:t;s.dur=(times[z+1]??Math.max(...['R','L'].map(h=>timed[h].length?timed[h][timed[h].length-1].end:0)))-t;s.together=true;s.bar=b;s.z=z;s.other=other;steps.push(s)});
  const side=h=>timed[h].map(q=>({notes:q.notes,rest:q.rest,dur:q.fig?q.fig.c+'d'.repeat(q.fig.o):DUR[q.beats],fig:q.fig,finger:q.finger,z:Math.max(0,times.filter(t=>t<=q.at+.001).length-1)}));
  bars.push({name:'',label:'battuta '+(b+1),join:true,treble:side('R'),bass:side('L')})});
 return{steps,bars}}
function tunes(box){
 const list=tuneList().concat(mine().map(x=>({title:x.title,tier:0,own:x.bars})));
 const level=sel('Difficoltà',(list.some(s=>!s.tier)?[[0,'I miei brani ('+list.filter(s=>!s.tier).length+')']]:[]).concat(TIERS.map((t,k)=>[k+1,t+' ('+list.filter(s=>s.tier===k+1).length+')'])),()=>{fill();start()}),
  pick=sel('Canzone',[],()=>start());
 let shown,song,steps,bars,i,err;
 const title=el('h2'),info=el('p'),kb=keyboard(),page=el('div'),sheet=Sheet(page),match=matcher();
 const fill=()=>{shown=list.filter(s=>s.tier===+level.value);pick.replaceChildren(...shown.map((s,k)=>new Option(s.title,k)));pick.value=0};
 function start(){song=shown[pick.value];store('tune',song.title);({steps,bars}=together(song.own?song.own.map(fromMine):fullSong(song).bars));del.hidden=!song.own;i=0;err=0;match.reset();loop=null;rep.textContent='🔁 Ripeti battute';for(const x of [from,to]){x.replaceChildren(...bars.map((_,n)=>new Option('batt. '+(n+1),n)))}from.value=0;to.value=Math.min(1,bars.length-1);tip.textContent='';show()}
 function show(){const s=steps[i];title.textContent=song.title+(s?'':' · Bravo!');
  info.textContent=s?'Battuta '+(s.bar+1)+' di '+bars.length+' · errori: '+err:'Errori: '+err;
  light(s||[],keys,match);sheet.show(bars,s?s.bar:bars.length-1,s?s.z:99)}
 handler=(m,screen)=>{const s=steps[i];if(!s)return;if(s.other.has(m)&&!s.some(q=>q.m===m))return;const r=match.press(s,m,screen,held);if(r==='skip')return;flash(m,r==='bad'?'bad':'good');if(r==='bad')err++;
  if(r==='done'){if(loop&&!loop.t0)loop.t0=performance.now();i++;if(loop&&(i>loop.last))pass();else if(i===steps.length)logResult(song.title,err,steps.length)}show()};
 // tratto da ripetere: pulito = nessun errore e a tempo (entro il 25%)
 let loop=null;const from=sel('Dalla battuta',[],()=>loop&&begin()),to=sel('Alla battuta',[],()=>loop&&begin()),tip=el('p',{class:'fb'});
 function begin(){const a=+from.value,z=Math.max(a,+to.value);to.value=z;const first=steps.findIndex(s=>s.bar>=a);let last=first;steps.forEach((s,n)=>{if(s.bar<=z)last=n});
  loop={first,last,t0:0,err};i=first;match.reset();tip.textContent='Battute '+(a+1)+'–'+(z+1)+' a '+M.bpm+' bpm: suonale a tempo e senza errori.';show()}
 function pass(){const beats=steps.slice(loop.first,loop.last).reduce((s,x)=>s+x.dur+(x.lead||0),0),limit=beats*60/M.bpm*1.25+.6,took=(performance.now()-loop.t0)/1000,wrong=err-loop.err;
  logResult(song.title+' (tratto)',wrong,loop.last-loop.first+1);let text;
  if(wrong)text='Con '+wrong+' errori: si resta a '+M.bpm+' bpm.';else if(took>limit)text='Note giuste ma lente: si resta a '+M.bpm+' bpm.';else{M.bpm=Math.min(240,M.bpm+4);text='Pulito! Ora '+M.bpm+' bpm.';box.querySelector('[aria-label="Velocità"]').value=M.bpm;box.querySelector('[aria-label="Velocità"]').oninput()}
  loop.t0=0;loop.err=err;i=loop.first;match.reset();tip.textContent=text}
 const rep=btn('🔁 Ripeti battute',()=>{if(loop){loop=null;rep.textContent='🔁 Ripeti battute';tip.textContent='';return}rep.textContent='■ Fine ripetizione';M.bpm=Math.min(M.bpm,60);const r=box.querySelector('[aria-label="Velocità"]');r.value=M.bpm;r.oninput();begin()});
 const msg=el('p'),file=el('input',{type:'file','aria-label':'Spartito da importare'}),panel=el('div',{class:'panel'},el('p',{},'Scegli uno spartito MusicXML, MXL o MIDI.'),file);panel.hidden=true;
 const reload=m=>{open('tunes');$('studio').querySelector('.imported').textContent=m};
 file.onchange=async()=>{const f=file.files[0];if(!f)return;msg.textContent='Leggo il file…';try{const r=await importScore(f);if(r.title)reload(r.message);else msg.textContent=r.error||'In questo file non ho trovato note.'}catch(e){msg.textContent='Non riesco a leggere il file: '+e.message}file.value=''};
 let armed=0;const del=btn('Togli brano',()=>{if(!armed){del.textContent='Tocca ancora per togliere';armed=setTimeout(()=>{armed=0;del.textContent='Togli brano'},4000);return}
  clearTimeout(armed);store('mine',mine().filter(x=>x.title!==song.title));store('tune','');reload('Brano tolto.')});
 msg.className='imported';
 const go=d=>{pick.value=(+pick.value+d+shown.length)%shown.length;start()};
 listen=()=>source(steps.length,i,k=>({notes:sounding(steps[k]).filter(q=>!q.tie),dur:steps[k].dur,lead:steps[k].lead}),k=>{i=k;show()});
 box.append(metroBar(),el('div',{class:'bar'},level,pick,btn('＋ Importa spartito',()=>{panel.hidden=!panel.hidden}),del),panel,msg,
  el('div',{class:'bar'},btn('◀ Precedente',()=>go(-1)),btn('Da capo',()=>start()),btn('Successiva ▶',()=>go(1)),handBar(()=>start())),
  el('div',{class:'bar'},rep,from,to),tip,title,kb,page,info);
 const last=list.find(s=>s.title===store('tune'));level.value=last?last.tier:1;fill();if(last)pick.value=shown.indexOf(last);start();
}

// ---------- importazione di spartiti: MusicXML, MXL, MIDI ----------
// ogni lettura produce note {h:'R'|'L', t, end, m, l, p} con il tempo in quarti, e le lunghezze delle battute
const GRID=.25,snap=x=>Math.round(x/GRID)*GRID;
async function unzipMxl(buf){
 const v=new DataView(buf),u=new Uint8Array(buf),dec=new TextDecoder();let e=u.length-22;
 while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw Error('file .mxl non valido');
 const files={};let p=v.getUint32(e+16,true);
 for(let k=v.getUint16(e+10,true);k>0;k--){const method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),off=v.getUint32(p+42,true),name=dec.decode(u.subarray(p+46,p+46+nl)),
  start=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true);files[name]={method,data:u.subarray(start,start+size)};p+=46+nl+v.getUint16(p+30,true)+v.getUint16(p+32,true)}
 const read=async n=>{const f=files[n];if(!f)throw Error('file .mxl incompleto');return f.method===0?dec.decode(f.data):await new Response(new Blob([f.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()};
 const meta=files['META-INF/container.xml']&&(await read('META-INF/container.xml')).match(/full-path="([^"]+)"/);
 return read(meta?meta[1]:Object.keys(files).find(n=>/\.(musicxml|xml)$/i.test(n)&&!n.startsWith('META')))}
function scoreXml(text){
 const doc=new DOMParser().parseFromString(text,'application/xml'),parts=[...doc.querySelectorAll('score-partwise > part')];if(!parts.length)return null;
 const txt=(n,q)=>{const x=n.querySelector(q);return x?x.textContent:''};
 const staves=p=>+txt(p,'attributes > staves')||1;
 const piano=parts.find(p=>staves(p)>1),use=piano?[piano]:parts.slice(0,2);
 const notes=[],lens=[];
 // ordine di esecuzione con i ritornelli e le caselle 1 e 2
 const first=[...use[0].querySelectorAll(':scope > measure')],order=[];let back=0,pass=1;const done=new Set;
 for(let k=0;k<first.length&&order.length<600;k++){const ms=first[k],fwd=ms.querySelector('barline > repeat[direction=forward]'),end=ms.querySelector('barline > ending[type=start]');
  if(fwd&&back!==k){back=k;pass=1}
  if(end&&!end.getAttribute('number').split(/[, ]+/).includes(String(pass))){while(k<first.length-1&&!first[k].querySelector('barline > ending[type=stop], barline > ending[type=discontinue]'))k++;continue}
  order.push(k);
  if(ms.querySelector('barline > repeat[direction=backward]')&&!done.has(k)){done.add(k);pass=2;k=back-1}}
 use.forEach((part,pi)=>{const ms=[...part.querySelectorAll(':scope > measure')];let div=1,beats=4,type=4,at=0,clefs={};const state=ms.map(m=>{const s={};const d=txt(m,'attributes > divisions');if(d)div=+d;const b=txt(m,'time > beats');if(b){beats=+b;type=+txt(m,'time > beat-type')}m.querySelectorAll('clef').forEach(c=>clefs[c.getAttribute('number')||1]=txt(c,'sign'));return{div,full:beats*4/type}});
  order.forEach((k,oi)=>{const m=ms[k];if(!m)return;const{div,full}=state[k];let t=0,prev=0,max=0;
   for(const n of m.children){const dur=+txt(n,':scope > duration')/div||0;
    if(n.nodeName==='backup'){t-=dur;continue}if(n.nodeName==='forward'){t+=dur;max=Math.max(max,t);continue}
    if(n.nodeName!=='note'||n.querySelector('grace')||n.querySelector('cue'))continue;
    const chord=!!n.querySelector('chord'),start=chord?prev:t;if(!chord){prev=t;t+=dur;max=Math.max(max,t)}
    const step=txt(n,'pitch > step');if(!step)continue;
    const alter=Math.round(+txt(n,'pitch > alter')||0),oct=+txt(n,'pitch > octave'),staff=+txt(n,':scope > staff')||1;
    const h=use.length>1?(pi?'L':'R'):staves(part)>1?(staff>1?'L':'R'):(clefs[1]==='F'?'L':'R');
    notes.push({h,t:at+start,end:at+start+dur,m:12*(oct+1)+PC['CDEFGAB'.indexOf(step)]+alter,l:'CDEFGAB'.indexOf(step),p:(PC['CDEFGAB'.indexOf(step)]+alter+12)%12,tie:!!n.querySelector('tie[type=stop]')})}
   const len=m.getAttribute('implicit')==='yes'||max>full?max||full:full;
   if(!pi){lens.push(len)}at+=lens[oi]||len})});
 const title=txt(doc,'work-title')||txt(doc,'movement-title');
 return{title,notes,lens}}
function scoreMidi(buf){
 const u=new Uint8Array(buf),v=new DataView(buf);if(u.length<14||v.getUint32(0)!==0x4d546864)return null;
 const div=v.getUint16(12);if(div&0x8000)throw Error('MIDI con tempo in SMPTE non supportato');
 let p=8+v.getUint32(4),sf=0;const tracks=[],sigs=[];
 while(p+8<=u.length){const id=v.getUint32(p),end=Math.min(u.length,p+8+v.getUint32(p+4));p+=8;
  if(id===0x4d54726b){let t=0,status=0;const notes=[],open={};
   const vl=()=>{let x=0,c;do{c=u[p++];x=x*128+(c&127)}while(c&128&&p<end);return x};
   while(p<end){t+=vl()/div;if(u[p]&128)status=u[p++];
    if(status===255){const type=u[p++],len=vl();if(type===0x58)sigs.push({t,full:u[p]*4/2**u[p+1]});if(type===0x59)sf=u[p]<<24>>24;p+=len;status=0}
    else if(status===240||status===247){const len=vl();p+=len;status=0}
    else{const kind=status&240,a=u[p++],b=kind===192||kind===208?0:u[p++],ch=status&15,key=ch*128+a;
     if(ch===9)continue;
     if((kind===144&&b===0)||kind===128){const n=open[key]&&open[key].shift();if(n)n.end=t}
     else if(kind===144){const n={t,end:t+1,m:a};(open[key]=open[key]||[]).push(n);notes.push(n)}}}
   if(notes.length)tracks.push(notes)}
  p=end}
 if(!tracks.length)return null;
 const avg=a=>a.reduce((s,n)=>s+n.m,0)/a.length;
 if(tracks.length>1){const two=tracks.slice().sort((a,c)=>c.length-a.length).slice(0,2).sort((a,c)=>avg(c)-avg(a));two[0].forEach(n=>n.h='R');two[1].forEach(n=>n.h='L');tracks.length=0;tracks.push(...two)}
 else tracks[0].forEach(n=>n.h=n.m<60?'L':'R');
 const notes=tracks.flat(),names=(sf<0?'0 1b 1 2b 2 3 4b 4 5b 5 6b 6':'0 0# 1 1# 2 3 3# 4 4# 5 5# 6').split(' ');
 notes.forEach(n=>{const x=names[n.m%12];n.l=+x[0];n.p=n.m%12});
 const stop=Math.max(...notes.map(n=>n.end)),lens=[];sigs.sort((a,c)=>a.t-c.t);
 for(let at=0;at<stop-.2&&lens.length<600;){let full=4;sigs.forEach(s=>{if(s.t<=at+.01)full=s.full});lens.push(full);at+=full}
 return{title:'',notes,lens}}
// note -> battute fatte di tratti consecutivi per ogni mano
function toBars(score){
 const notes=score.notes;let rough=0,moved=0;
 notes.forEach(n=>{const a=snap(n.t);let b=snap(n.end);if(Math.abs(a-n.t)>.06)rough++;if(b<=a)b=a+GRID;n.t=a;n.end=b;
  while(n.m<21){n.m+=12;moved++}while(n.m>108){n.m-=12;moved++}});
 for(const h of ['R','L']){const mine=notes.filter(n=>n.h===h).sort((a,c)=>a.t-c.t),on=[...new Set(mine.map(n=>n.t))];
  // toglie le piccole sovrapposizioni e i vuoti da esecuzione legata o staccata
  let k=0;mine.forEach(n=>{while(k<on.length&&on[k]<=n.t)k++;const next=on[k];if(next!==undefined&&Math.abs(next-n.end)<=GRID)n.end=next})}
 let at=0;const bars=score.lens.map(len=>{const L2=snap(len)||4,a=at,z=a+L2;at=z;const bar={};
  for(const h of ['R','L']){const mine=notes.filter(n=>n.h===h&&n.t<z&&n.end>a),cuts=[...new Set([a,z,...mine.flatMap(n=>[n.t,n.end]).filter(x=>x>a&&x<z)])].sort((x,y)=>x-y),out=[];
   for(let c=0;c+1<cuts.length;c++){const s=cuts[c];let rest=cuts[c+1]-s,done=0;
    while(rest>.001){const d=[4,3,2,1.5,1,.75,.5,.25].find(x=>x<=rest+.001),from=s+done,seen=new Set;
     const sound=mine.filter(n=>n.t<=from+.001&&n.end>from+.001).sort((x,y)=>x.m-y.m).filter(n=>!seen.has(n.m)&&seen.add(n.m));
     out.push([d,sound.map(n=>[n.m,n.l,n.p,n.t<from-.001||n.tie?1:0])]);done+=d;rest-=d}}
   bar[h]=out}
  return bar});
 while(bars.length&&['R','L'].every(h=>bars[bars.length-1][h].every(x=>!x[1].length)))bars.pop();
 return{bars,rough,moved}}
const mine=()=>store('mine')||[];
const fromMine=bar=>{const o={};for(const h of ['R','L'])o[h]=bar[h].map(([beats,n,fig])=>({beats,fig,rest:!n.length,notes:n.map(([m,l,p,tie])=>({m,n:{l,p},tie:!!tie}))}));return o};
// legge il file; restituisce il messaggio e il titolo salvato, oppure null se non contiene note
async function importScore(file){
 const name=file.name.replace(/\.[^.]+$/,'');let score,xml='';
 if(/\.midi?$/i.test(file.name))score=scoreMidi(await file.arrayBuffer());
 else{xml=/\.mxl$/i.test(file.name)?await unzipMxl(await file.arrayBuffer()):await file.text();if(xml.includes('irealb://'))return{xml};score=scoreXml(xml)}
 if(!score||!score.notes.length)return{xml};
 const{bars,rough,moved}=toBars(score),title=(score.title||name).trim()||'Brano importato',all=mine().filter(s=>s.title!==title);
 all.push({title,bars});all.sort((a,c)=>a.title.localeCompare(c.title,'it'));store('mine',all);
 if(!mine().some(s=>s.title===title))return{xml,error:'Memoria piena: togli un brano importato e riprova.'};
 store('tune',title);
 return{xml,title,message:'Importato: '+title+', '+bars.length+' battute.'+(rough?' Alcuni ritmi (terzine o esecuzione libera) sono stati semplificati.':'')+(moved?' Alcune note sono state spostate di ottava.':'')}}

// ---------- ascolto: suona le note mostrate, mentre tastiera e spartito le seguono ----------
// sorgente: {from, count, at(k)->{notes:[{m,len?}],dur,lead?,click?}, show(k), done(k)}   (durate in quarti)
let player=null,listen=null;
const hz=m=>440*2**((m-69)/12);
function quiet(){if(window.midiStop)midiStop();if(window.NativeAudio&&NativeAudio.stop)NativeAudio.stop();SOUNDING.splice(0).forEach(s=>{try{s.stop()}catch(e){}})}
function stopListen(hush=true){if(!player)return;const p=player;player=null;clearTimeout(p.timer);p.b.textContent='🔊 Ascolta';if(hush)quiet();p.restore()}
function listenButton(get){
 const b=btn('🔊 Ascolta',()=>{if(player)return stopListen();const src=get();if(!src||!src.count)return;const orig=src.from;let k=orig<src.count?orig:0;
  player={b,timer:0,restore:()=>src.done(orig)};b.textContent='■ Ferma';
  const step=()=>{if(!b.isConnected||!b.getClientRects().length||k>=src.count)return stopListen(false);
   src.show(k);const ev=src.at(k),spb=60/M.bpm,c=M.audio(),lead=(ev.lead||0)*spb,vol=ev.notes.length>2?.12:.2;
   ev.notes.forEach(q=>M.tone(hz(q.m),c.currentTime+lead,(q.len||ev.dur)*spb*.95,vol,'triangle'));
   if(ev.click)M.tone(1100,c.currentTime,.05,.35,'square');
   player.timer=setTimeout(()=>{k++;step()},ev.dur*spb*1000+lead*1000)};
  step()});
 b.className='listen';return b}
// qualsiasi altro comando ferma l'ascolto (tranne il cursore del tempo)
for(const type of ['click','change'])document.addEventListener(type,e=>{if(player&&e.target!==player.b&&e.target.type!=='range')stopListen()},true);
// sorgente comune: elenco di passi e funzione per mostrare il passo k
const source=(count,from,at,go)=>({count,from,at,show:go,done:go});
const sounding=list=>list.filter(q=>active(q.h));

// ---------- registra e trascrivi ----------
// recorder riceve i tasti (on/off) mentre si registra; i tempi sono in quarti dal primo battito dopo il conto
let recorder=null;
function makeRecorder(bpm){
 const r={bpm,t0:null,notes:[],open:{},
  now:()=>(performance.now()-r.t0)*bpm/60000,
  on(m,screen){if(r.t0===null){if(!r.free)return;r.t0=performance.now()}const b=r.now();if(b<-.35)return;const n={m,start:Math.max(0,b),end:null,v:screen?null:velocity};r.notes.push(n);if(screen)n.end=n.start+1;else{r.off(m);r.open[m]=n}},
  off(m){const n=r.open[m];if(n){n.end=Math.max(n.start+.05,r.now());delete r.open[m]}},
  close(){Object.keys(r.open).forEach(m=>r.off(+m))}};
 return r}
// figure automatiche: tutto in tick (24 per quarto); ogni battito prende la suddivisione più semplice che spiega quello che è stato suonato
function swung(take){const f=take.notes.map(n=>n.start%1),off=f.filter(x=>x>.5&&x<.85).sort((a,b)=>a-b);
 if(off.length<3)return false;const med=off[off.length>>1];return med>.57&&med<.72&&f.filter(x=>x>.18&&x<.45).length<=off.length/4}
function transcribeNotes(take,split){
 const swing=swung(take),even=x=>{const i=Math.floor(x),f=x-i;return swing&&f>.42&&f<.85?i+.5:x};
 const raw=take.notes.map(n=>({m:n.m,h:split&&n.m<60?'L':'R',s:even(n.start),e:even(n.end??n.start+1)})).sort((a,b)=>a.s-b.s);
 raw.forEach(n=>n.s0=n.s);
 // un ritardo uguale su tutte le note (riflessi, audio del dispositivo) non deve cambiare le figure
 let x=0,y=0;raw.forEach(n=>{x+=Math.cos(n.s*4*Math.PI);y+=Math.sin(n.s*4*Math.PI)});
 const late=Math.atan2(y,x)/(4*Math.PI);
 if(raw.length>3&&Math.hypot(x,y)/raw.length>.85&&Math.abs(late)<.18)raw.forEach(n=>{n.s=Math.max(0,n.s-late);n.e-=late});
 const near=Math.max(.06,Math.min(.09,.045*take.bpm/60)),notes=[],spans={R:[],L:[]};
 for(const h of ['R','L']){const mine=raw.filter(n=>n.h===h);if(!mine.length)continue;
  const groups=[];mine.forEach(n=>{const g=groups[groups.length-1];if(g&&n.s-g.s<=near)g.list.push(n);else groups.push({s:n.s,list:[n]})});
  const step=new Map,end=groups[groups.length-1].s+1;
  // terzine di minime (4 battiti) e di semiminime (2 battiti)
  for(const len of [4,2])for(let b=0;b<end;b+=len){if([...Array(len).keys()].some(k=>step.has(b+k)))continue;
   const inside=groups.filter(o=>o.s>=b-.07&&o.s<b+len-.07),at=inside.map(o=>Math.round((o.s-b)*3/len));
   if(at.includes(1)&&at.includes(2)&&new Set(at).size===at.length&&inside.every((o,k)=>at[k]<3&&Math.abs(o.s-b-at[k]*len/3)<=.07)){
    for(let k=0;k<len;k++)step.set(b+k,{g:len*8,from:b*24});spans[h].push({from:b*24,len:len*24,num:3,occ:2})}}
  const beats=new Map;groups.forEach(o=>{const b=Math.floor(o.s+.06);if(!step.has(b)){if(!beats.has(b))beats.set(b,[]);beats.get(b).push(o)}});
  beats.forEach((list,b)=>{
   const err=g=>{const at=list.map(o=>Math.round((o.s-b)*24/g));const after=at.includes(24/g)&&groups.some(o=>o.s>=b+.94&&o.s<b+1.1&&!list.includes(o));
    return new Set(at).size<at.length||after?9:Math.max(...list.map((o,k)=>Math.abs(o.s-b-at[k]*g/24)))};
   const best=(gs,tol)=>gs.map(g=>[err(g),g]).sort((a,c)=>a[0]-c[0]).filter(x=>x[0]<=tol).map(x=>x[1])[0];
   // semiminima, crome, terzine o semicrome, sestine o biscrome
   const g=err(24)<=.2?24:err(12)<=.15&&err(12)<=err(8)+.07?12:best([8,6],.11)||best([4,3],.07)||(err(12)<=.15?12:3);
   step.set(b,{g,from:b*24});if(g===8||g===4)spans[h].push({from:b*24,len:24,num:g===8?3:6,occ:g===8?2:4})});
  const grid=tick=>step.get(Math.floor(tick/24))||{g:12,from:Math.floor(tick/24)*24},place=(tick,q)=>q.from+Math.round((tick-q.from)/q.g)*q.g;
  const part=[];groups.forEach(o=>{const q=step.get(Math.floor(o.s+.06)),t=place(o.s*24,q);
   o.list.forEach(n=>part.push({h,t,end:Math.max(t+q.g,place(n.e*24,grid(n.e*24))),m:n.m,p:n.m%12,raw:n.e*24,dev:n.s0-t/24}))});
  const on=[...new Set(part.map(n=>n.t))].sort((a,b)=>a-b);
  part.forEach(n=>{const next=on.find(v=>v>n.t),stop=next??Math.ceil(n.raw/24-.1)*24,early=stop-n.raw<=(stop-n.t)*.2+.01&&n.raw<=stop+6;
   // le note lunghe lasciate un po' prima arrivano fino all'attacco successivo (o al battito dopo, se è l'ultima)
   if(next===undefined){if(early)n.end=Math.max(n.end,stop)}else if(early||Math.abs(next-n.end)<=12)n.end=next;
   notes.push(n)})}
 return{notes,spans,swing}}
// figure dalla più lunga alla più breve: [tick, figura, punti]
const FIGS=[[96,'w',0],[84,'h',2],[72,'h',1],[48,'h',0],[42,'q',2],[36,'q',1],[24,'q',0],[21,'8',2],[18,'8',1],[12,'8',0],[9,'16',1],[6,'16',0],[3,'32',0]];
// battute scritte: per ogni mano [[quarti,[[midi,lettera,classe,legata]],{c:figura,o:punti,t,n,k gruppo irregolare}]]
function notate(r){
 const count=Math.max(1,Math.ceil(Math.max(0,...r.notes.map(n=>n.end))/96));
 return Array.from({length:count},(_,bar)=>{const a=bar*96,out={};
  for(const h of ['R','L']){const mine=r.notes.filter(n=>n.h===h&&n.t<a+96&&n.end>a),cuts=[a,a+96,...mine.flatMap(n=>[n.t,n.end]).filter(v=>v>a&&v<a+96)];
   const tup=r.spans[h].filter(s=>s.from>=a&&s.from<a+96&&cuts.some(c=>c>s.from&&c<s.from+s.len));
   const edges=[...new Set([...cuts,...tup.flatMap(s=>[s.from,s.from+s.len])])].sort((x,y)=>x-y),list=[];
   for(let e=0;e+1<edges.length;e++){let pos=edges[e];const to=edges[e+1],seen=new Set,span=tup.find(s=>pos>=s.from&&pos<s.from+s.len);
    const sound=mine.filter(n=>n.t<=pos&&n.end>pos).sort((x,y)=>x.m-y.m).filter(n=>!seen.has(n.m)&&seen.add(n.m)),rest=!sound.length;
    while(pos<to){const f=span?span.num/span.occ:1,p=Math.round((pos-(span?span.from:a))*f);let max=Math.round((to-pos)*f);
     if(!span){const off=p%24;if(off&&(off!==12||rest))max=Math.min(max,24-off);else if(off)max=Math.min(max,48);else if(rest&&p%48)max=Math.min(max,36)}
     const v=FIGS.find(v=>v[0]<=max&&!(rest&&v[2]>1))||FIGS[FIGS.length-1],fig={c:v[1],o:v[2]};if(span)Object.assign(fig,{t:span.from+1,n:span.num,k:span.occ});
     list.push([v[0]/f/24,sound.map(n=>[n.m,n.l,n.p,n.t<pos?1:0]),fig]);pos+=Math.round(v[0]/f)}}
   out[h]=list}
  return out})}
function transcribe(take,fifths){const r=transcribeNotes(take,true);r.notes.forEach(n=>n.l=spellIn(n.p,fifths));return notate(r)}
function toMidi(take){
 const ev=[];take.notes.forEach(n=>{const a=Math.round(n.start*480),b=Math.max(a+1,Math.round((n.end??n.start+1)*480));ev.push([a,1,0x90,n.m,80],[b,0,0x80,n.m,0])});
 ev.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const vl=n=>{const o=[n&127];while(n>>=7)o.unshift(n&127|128);return o},us=Math.round(6e7/take.bpm);
 let last=0;const body=[0,255,81,3,us>>16&255,us>>8&255,us&255,0,255,88,4,4,2,24,8];
 ev.forEach(([t,,s,m,v])=>{body.push(...vl(t-last),s,m,v);last=t});body.push(0,255,47,0);
 const n=body.length;return new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,n>>>24,n>>16&255,n>>8&255,n&255,...body])}
function saveFile(name,mime,bytes){
 let bin='';bytes.forEach(b=>bin+=String.fromCharCode(b));
 if(window.NativeAudio&&NativeAudio.save)return NativeAudio.save(name,mime,btoa(bin));
 const a=el('a',{href:'data:'+mime+';base64,'+btoa(bin),download:name});document.body.append(a);a.click();a.remove()}
function analyse(take){
 const spb=60000/take.bpm,dev=transcribeNotes(take,false).notes.map(n=>n.dev*spb);
 const avg=a=>a.reduce((s,x)=>s+x,0)/a.length,abs=Math.round(avg(dev.map(Math.abs))),early=dev.filter(x=>x<-40).length,late=dev.filter(x=>x>40).length;
 let text='Tempo: scarto medio '+abs+' ms · in anticipo '+early+' · in ritardo '+late+' (su '+dev.length+' note)';
 for(const[name,test]of[['destra',n=>n.m>=60],['sinistra',n=>n.m<60]]){const v=take.notes.filter(n=>test(n)&&n.v!=null).map(n=>n.v);if(v.length<3)continue;
  const m=avg(v),spread=Math.sqrt(avg(v.map(x=>(x-m)**2)));text+=' · Tocco '+name+': forza media '+Math.round(m)+' su 127, '+(spread<8?'molto uniforme':spread<16?'abbastanza uniforme':'irregolare')}
 return text}
// ---------- parti per gli strumenti: trasporto, armatura, rigo e MusicXML ----------
// d,c: quanto la parte scritta sta sopra il suono reale (gradi, semitoni); lo,hi: estensione reale
const INST=[['Pianoforte',0,0,'G',21,108],['Flauto',0,0,'G',60,96],['Ottavino',-7,-12,'G',74,108],['Oboe',0,0,'G',58,91],['Fagotto',0,0,'F',34,75],
['Clarinetto in Si♭',1,2,'G',50,94],['Clarinetto in La',2,3,'G',49,93],['Clarinetto basso in Si♭',8,14,'G',38,77],
['Sax soprano in Si♭',1,2,'G',56,88],['Sax contralto in Mi♭',5,9,'G',49,81],['Sax tenore in Si♭',8,14,'G',44,76],['Sax baritono in Mi♭',12,21,'G',36,69],
['Tromba in Si♭',1,2,'G',52,84],['Flicorno in Si♭',1,2,'G',52,82],['Tromba in Do',0,0,'G',54,86],['Corno in Fa',4,7,'G',35,77],
['Trombone',0,0,'F',40,72],['Trombone in Si♭ (chiave di violino)',8,14,'G',40,72],['Euphonium',0,0,'F',38,70],['Tuba',0,0,'F',26,65],
['Violino',0,0,'G',55,100],['Viola',0,0,'C',48,88],['Violoncello',0,0,'F',36,76],['Contrabbasso',7,12,'F',28,60],
['Chitarra',7,12,'G',40,83],['Basso elettrico',7,12,'F',28,67],['Voce',0,0,'G',48,84],['Vibrafono',0,0,'G',53,89],['Glockenspiel',-14,-24,'G',79,108]];
const POLY=['Pianoforte','Chitarra','Vibrafono'];
const MAJ=['Do♭','Sol♭','Re♭','La♭','Mi♭','Si♭','Fa','Do','Sol','Re','La','Mi','Si','Fa♯','Do♯'],MIN=['La♭','Mi♭','Si♭','Fa','Do','Sol','Re','La','Mi','Si','Fa♯','Do♯','Sol♯','Re♯','La♯'];
const keyName=(f,minor)=>(minor?MIN:MAJ)[f+7]+(minor?' minore':' maggiore');
const VFKEY=['Cb','Gb','Db','Ab','Eb','Bb','F','C','G','D','A','E','B','F#','C#'];
const keyAlter=(l,f)=>f>0?([3,0,4,1,5,2,6].indexOf(l)<f?1:0):([6,2,5,1,4,0,3].indexOf(l)<-f?-1:0);
// nome della nota nella tonalità: prima le note della scala, poi il bequadro, poi diesis o bemolle
function spellIn(m,f){const pc=m%12;for(let l=0;l<7;l++)if((PC[l]+keyAlter(l,f)+12)%12===pc)return l;const n=PC.indexOf(pc);if(n>=0)return n;return PC.indexOf((pc+(f<0?1:11))%12)}
// tonalità scritta per lo strumento (fra 6 bemolli e 6 diesis) e intervallo di trasporto
function written(inst,f){const c=inst[2];let k=f+((c*7%12)+12)%12;if(k>6)k-=12;if(k<-6)k+=12;return{fifths:k}}
// battute della parte, a suono reale (il pianoforte ha due mani, gli altri strumenti solo la prima)
function partBars(take,inst,octave){
 const t=transcribeNotes({...take,notes:take.notes.map(n=>({...n,m:n.m+12*octave}))},inst[0]==='Pianoforte');
 if(!POLY.includes(inst[0])){t.notes.sort((a,b)=>a.t-b.t||b.m-a.m);const line=t.notes.filter((n,k)=>!k||n.t!==t.notes[k-1].t);line.forEach((n,k)=>{if(line[k+1])n.end=Math.min(n.end,line[k+1].t)});t.notes=line}
 return{bars:notate(t),swing:t.swing}}
// ottava che lascia meno note fuori estensione (a parità, quella suonata)
const fitOctave=(take,inst)=>[0,-1,1,-2,2].map(o=>[o,take.notes.filter(n=>n.m+12*o<inst[4]||n.m+12*o>inst[5]).length]).sort((a,b)=>a[1]-b[1])[0][0];
// gruppi irregolari (terzine, sestine) di un rigo
function groupsOf(seg){const out=[];seg.forEach(([,,g],z)=>{if(!g||!g.t)return;const last=out[out.length-1];if(last&&last.t===g.t&&last.to===z)last.to++;else out.push({t:g.t,n:g.n,k:g.k,from:z,to:z+1})});return out}
// una nota a suono reale diventa scritta: {l, alter, octave}
function writeNote(m,inst,fifths){const c=inst[2],w=m+c,f=written(inst,fifths).fifths,l=spellIn(((w%12)+12)%12,f),alter=(w%12-PC[l]+18)%12-6;return{w,l,alter,octave:Math.floor((w-alter)/12)-1}}
// righi di uno strumento: il pianoforte ne ha due, divisi al Do centrale
function stavesOf(part){const name=part.inst;if(name!=='Pianoforte')return[{clef:INST.find(x=>x[0]===name)[3],segs:part.bars.map(b=>b.R)}];
 return[['G','R'],['F','L']].map(([clef,h])=>({clef,segs:part.bars.map(b=>b[h])}))}
const TYPES={w:'whole',h:'half',q:'quarter',8:'eighth',16:'16th',32:'32nd'};
const CLEF={G:['G',2],F:['F',4],C:['C',3]};
function scoreOut(parts,fifths,minor,bpm,title){
 const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;'),count=Math.max(...parts.map(p=>p.bars.length));
 return`<?xml version="1.0" encoding="UTF-8"?>\n<score-partwise version="3.1"><work><work-title>${esc(title)}</work-title></work><part-list>${parts.map((p,n)=>`<score-part id="P${n+1}"><part-name>${p.inst}</part-name></score-part>`).join('')}</part-list>`+
 parts.map((p,n)=>{const inst=INST.find(x=>x[0]===p.inst),staves=stavesOf(p),kf=written(inst,fifths).fifths,c=inst[2],
   // gradi di trasporto coerenti con l'armatura scritta
   steps=((kf-fifths)*4%7+7)%7,dia=steps+7*Math.round((c*7/12-steps)/7),oct=Math.trunc(-c/12),
   transpose=c?`<transpose><diatonic>${-dia-7*oct}</diatonic><chromatic>${-c-12*oct}</chromatic>${oct?`<octave-change>${oct}</octave-change>`:''}</transpose>`:'';
  return`<part id="P${n+1}">`+Array.from({length:count},(_,k)=>{
   const head=k?'':`<attributes><divisions>24</divisions><key><fifths>${kf}</fifths><mode>${minor?'minor':'major'}</mode></key><time><beats>4</beats><beat-type>4</beat-type></time>${staves.length>1?'<staves>2</staves>':''}${staves.map((s,x)=>`<clef number="${x+1}"><sign>${CLEF[s.clef][0]}</sign><line>${CLEF[s.clef][1]}</line></clef>`).join('')}${transpose}</attributes>${n?'':`<direction><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${bpm}</per-minute></metronome></direction-type><sound tempo="${bpm}"/></direction>${parts.some(q=>q.swing)?'<direction placement="above"><direction-type><words>Swing</words></direction-type></direction>':''}`}`;
   return`<measure number="${k+1}">${head}`+staves.map((s,x)=>{const seg=s.segs[k]||[[4,[],{c:'w',o:0}]],after=s.segs[k+1],groups=groupsOf(seg);
     return seg.map(([d,list,f],z)=>{const dur=Math.round(d*24),g=groups.find(g=>z>=g.from&&z<g.to),mod=g?`<time-modification><actual-notes>${g.n}</actual-notes><normal-notes>${g.k}</normal-notes></time-modification>`:'',
       marks=g?(z===g.from?'<tuplet type="start"/>':'')+(z===g.to-1?'<tuplet type="stop"/>':''):'',tail=`<voice>${x*4+1}</voice><type>${TYPES[f.c]}</type>${'<dot/>'.repeat(f.o)}${mod}${staves.length>1?`<staff>${x+1}</staff>`:''}`;
      if(!list.length)return`<note><rest/><duration>${dur}</duration>${tail}${marks?`<notations>${marks}</notations>`:''}</note>`;
      const next=seg[z+1]||(after&&after[0]);
      return list.map(([m,,,tie],j)=>{const w=writeNote(m,inst,fifths),go=next&&next[1].some(y=>y[0]===m&&y[3]),ties=(tie?['stop']:[]).concat(go?['start']:[]);
       return`<note>${j?'<chord/>':''}<pitch><step>${'CDEFGAB'[w.l]}</step>${w.alter?`<alter>${w.alter}</alter>`:''}<octave>${w.octave}</octave></pitch><duration>${dur}</duration>${ties.map(t=>`<tie type="${t}"/>`).join('')}${tail}${ties.length||(marks&&!j)?`<notations>${ties.map(t=>`<tied type="${t}"/>`).join('')}${j?'':marks}</notations>`:''}</note>`}).join('')}).join('')}).join('<backup><duration>96</duration></backup>')+'</measure>'}).join('')+'</part>'}).join('')+'</score-partwise>'}
// disegna la parte scritta, fino a quattro battute per riga (meno se le figure sono fitte)
function drawPart(box,part,fifths){
 box.replaceChildren();const V=Vex.Flow,inst=INST.find(x=>x[0]===part.inst),staves=stavesOf(part),key=VFKEY[written(inst,fifths).fifths+7],clefName={G:'treble',F:'bass',C:'alto'};
 const width=Math.max(900,box.clientWidth||900),base=(width-90)/4,rows=[[]];let used=0;
 part.bars.forEach((_,k)=>{const w=Math.max(base,Math.max(...staves.map(s=>s.segs[k].length))*30+40),row=rows[rows.length-1];
  if(row.length&&(row.length===4||used+w>width-90)){rows.push([{k,w}]);used=w}else{row.push({k,w});used+=w}});
 const h=staves.length*100+30,total=Math.max(width,...rows.map(r=>r.reduce((a,b)=>a+b.w,90)));
 const r=new V.Renderer(box,V.Renderer.Backends.SVG);r.resize(total,rows.length*h+20);const ctx=r.getContext();
 rows.forEach((bars,row)=>{let x=10;bars.forEach(({k,w:bw},pos)=>{const first=!pos,w=bw+(first?70:0);
   staves.forEach((s,si)=>{const stave=new V.Stave(x,row*h+10+si*100,w);if(first)stave.addClef(clefName[s.clef]).addKeySignature(key);if(!k)stave.addTimeSignature('4/4');stave.setContext(ctx).draw();
    const seg=s.segs[k],notes=seg.map(([,list,f])=>{const rest=!list.length;
     const keys=rest?[{G:'b/4',F:'d/3',C:'c/4'}[s.clef]]:list.map(([m])=>{const n=writeNote(m,inst,fifths);return'cdefgab'[n.l]+(n.alter<0?'b'.repeat(-n.alter):'#'.repeat(n.alter))+'/'+n.octave});
     const sn=new V.StaveNote({clef:clefName[s.clef],keys,duration:f.c+'d'.repeat(f.o)+(rest?'r':''),auto_stem:true});for(let d=0;d<f.o;d++)V.Dot.buildAndAttach([sn],{all:true});return sn});
    const tuplets=groupsOf(seg).map(g=>new V.Tuplet(notes.slice(g.from,g.to),{num_notes:g.n,notes_occupied:g.k}));
    const voice=new V.Voice({num_beats:4,beat_value:4}).setMode(V.Voice.Mode.SOFT).addTickables(notes);V.Accidental.applyAccidentals([voice],key);
    const beams=V.Beam.generateBeams(notes);
    new V.Formatter().joinVoices([voice]).format([voice],Math.max(40,w-(stave.getNoteStartX()-x)-12));voice.draw(ctx,stave);beams.forEach(b=>b.setContext(ctx).draw());tuplets.forEach(t=>t.setContext(ctx).draw());
    notes.forEach((sn,z)=>seg[z][1].forEach(([m,,,tie],j)=>{if(!tie)return;const prev=z?seg[z-1][1].findIndex(y=>y[0]===m):-1;if(z&&prev<0)return;new V.StaveTie({first_note:z?notes[z-1]:null,last_note:sn,first_indices:[z?prev:j],last_indices:[j]}).setContext(ctx).draw()}))});
   x+=w})})}

function recPage(box){
 let score=store('score'),cur=0,steps=[],bars=[],raw=[],i=0,timers=[],recInst='';const match=matcher();
 if(!score){const old=store('lastrec');score=old&&old.notes.length?{bpm:old.bpm,title:'',parts:[{inst:store('inst')||'Pianoforte',octave:0,take:old}]}:{bpm:0,title:'',parts:[]}}
 if(score.parts.length)M.bpm=score.bpm;
 const msg=el('p',{class:'fb'}),info=el('p'),report=el('p',{class:'report'}),kb=keyboard(),page=el('div'),sheet=Sheet(page),result=el('div');
 const who=sel('Strumento',INST.map(x=>x[0])),mode=sel('Modo',[['0','maggiore'],['1','minore']]),tone=sel('Tonalità del brano (suono reale)',[]),octave=sel('Ottava',[['-2','2 ottave sotto'],['-1','1 ottava sotto'],['0','Ottava come suonata'],['1','1 ottava sopra'],['2','2 ottave sopra']]);
 const fillTone=()=>{const v=tone.value||'0';tone.replaceChildren(...[0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6,7,-7].map(f=>new Option(keyName(f,mode.value==='1'),f)));tone.value=v};fillTone();
 who.value=store('inst')||'Pianoforte';mode.value=store('mode')||'0';fillTone();tone.value=store('tone')||'0';
 const partInfo=el('p',{class:'fb'}),partBox=el('div',{class:'part'}),chips=el('div',{class:'chips'});partBox.style.cssText='background:#faf6ea;border-radius:14px;overflow:auto;margin:8px 0';
 const title=el('input',{type:'text','aria-label':'Titolo della registrazione',placeholder:'Titolo del brano'});title.value=score.title||'';title.oninput=()=>{score.title=title.value;store('score',score)};
 const name=()=>title.value.trim()||'Registrazione '+new Date().toLocaleString('it-IT',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'});
 const file=()=>name().replace(/[^\p{L}\p{N} ._-]+/gu,'-');
 const instOf=n=>INST.find(x=>x[0]===n);
 const build=p=>({inst:p.inst,...partBars(p.take,instOf(p.inst),p.octave)});
 function show(){const s=steps[i];light(s||[],keys,match);if(bars.length)sheet.show(bars,s?s.bar:bars.length-1,s?s.z:99)}
 function render(){const n=score.parts.length;result.hidden=page.hidden=copy.hidden=!n;if(!n){steps=[];bars=[];light([]);return}
  cur=Math.min(cur,n-1);const p=score.parts[cur],inst=instOf(p.inst),f=+tone.value,minor=mode.value==='1',part=build(p);
  chips.replaceChildren(...score.parts.map((q,k)=>{const b=btn(q.inst,()=>{stopListen();cur=k;render()});b.setAttribute('aria-pressed',k===cur);return b}));
  octave.value=p.octave;out.textContent='⬇ Esporta partitura ('+n+(n>1?' strumenti)':' strumento)');
  const notes=part.bars.flatMap(b=>[...b.R,...b.L].flatMap(s=>s[1].filter(x=>!x[3]).map(x=>x[0]))),bad=notes.filter(m=>m<inst[4]||m>inst[5]).length;
  partInfo.textContent=p.inst+': brano in '+keyName(f,minor)+', parte scritta in '+keyName(written(inst,f).fifths,minor)+(part.swing?' · swing':'')+(bad?' · '+bad+' note fuori estensione: cambia ottava':'');
  drawPart(partBox,part,f);
  raw=transcribe(p.take,f);({steps,bars}=together(raw.map(fromMine)));i=0;match.reset();
  info.textContent=bars.length+' battute a '+score.bpm+' bpm';report.textContent=analyse(p.take);show()}
 function put(inst,take,done){if(!score.parts.length)score.bpm=take.bpm;const k=score.parts.findIndex(q=>q.inst===inst),p={inst,take,octave:fitOctave(take,instOf(inst))};
  if(k>=0)score.parts[k]=p;else score.parts.push(p);cur=k>=0?k:score.parts.length-1;store('score',score);
  msg.textContent=(k>=0?'Ho rifatto la parte di '+inst:done+inst)+'. Per un altro strumento sceglilo qui sopra.';render()}
 function finish(){const r=recorder;recorder=null;timers.forEach(clearTimeout);M.stop();rb.textContent='● Registra';r.close();
  if(!r.notes.length){msg.textContent='Non ho ricevuto note: controlla il cavo e suona dopo il conto.';return render()}
  put(recInst,{bpm:r.bpm,notes:r.notes},'Trascritta la parte di ')}
 function record(){if(recorder)return finish();stopListen();light([]);page.hidden=result.hidden=true;recInst=who.value;
  if(score.parts.length){const s=box.querySelector('input[aria-label="Velocità"]');s.value=score.bpm;s.oninput()}
  const r=recorder=makeRecorder(M.bpm);rb.textContent='■ Stop';msg.textContent='Conto…';M.start();
  M.hook=(beat,t)=>{const wait=(t-M.ctx.currentTime)*1000;if(beat===0)r.t0=performance.now()+wait+4*60000/r.bpm;
   if(beat<=4)timers.push(setTimeout(()=>msg.textContent=beat<4?'Conto: '+(beat+1):'● '+recInst+': suona, poi premi Stop',wait))}}
 const rb=btn('● Registra',record),copy=btn('⧉ Usa la stessa musica',()=>{if(recorder||!score.parts.length)return;stopListen();
  if(score.parts.some(q=>q.inst===who.value)){msg.textContent=who.value+' c’è già: scegli un altro strumento.';return}put(who.value,score.parts[cur].take,'Aggiunto ')});
 handler=(m,screen)=>{if(recorder)return;const s=steps[i];if(!s)return;const r=match.press(s,m,screen,held);if(r==='skip')return;flash(m,r==='bad'?'bad':'good');if(r==='done')i++;show()};
 tone.onchange=()=>{store('tone',tone.value);render()};
 mode.onchange=()=>{store('mode',mode.value);fillTone();render()};
 who.onchange=()=>store('inst',who.value);
 octave.onchange=()=>{score.parts[cur].octave=+octave.value;store('score',score);render()};
 listen=()=>recorder||!score.parts.length?null:source(steps.length,i,k=>({notes:sounding(steps[k]).filter(q=>!q.tie),dur:steps[k].dur,lead:steps[k].lead}),k=>{i=k;show()});
 const keep=()=>{const t=name(),all=mine().filter(s=>s.title!==t);all.push({title:t,bars:raw});all.sort((a,b)=>a.title.localeCompare(b.title,'it'));store('mine',all);
  if(!mine().some(s=>s.title===t)){msg.textContent='Memoria piena: togli un brano salvato e riprova.';return false}store('tune',t);msg.textContent='Salvato in Canzoni › I miei brani: '+t;return true};
 const out=btn('⬇ Esporta partitura',()=>saveFile(file()+'.musicxml','application/vnd.recordare.musicxml+xml',new TextEncoder().encode(scoreOut(score.parts.map(build),+tone.value,mode.value==='1',score.bpm,name()))));
 let sure=0;const fresh=btn('Nuovo brano',()=>{if(recorder)return;if(!sure){fresh.textContent='Confermi? Cancella tutte le parti';sure=setTimeout(()=>{sure=0;fresh.textContent='Nuovo brano'},4000);return}
  clearTimeout(sure);sure=0;fresh.textContent='Nuovo brano';stopListen();score={bpm:0,title:'',parts:[]};title.value='';store('score',score);store('lastrec',null);msg.textContent='Brano nuovo: scegli lo strumento e premi Registra.';render()});
 result.append(el('p',{},'Parti nella partitura:'),chips,el('div',{class:'bar'},title,out),partInfo,el('div',{class:'bar'},octave,btn('Togli questa parte',()=>{stopListen();score.parts.splice(cur,1);cur=0;store('score',score);if(!score.parts.length)store('lastrec',null);msg.textContent='Parte tolta.';render()})),partBox,
  el('div',{class:'bar'},btn('Salva',keep),btn('Studia',()=>{if(keep())open('tunes')}),btn('Esporta MIDI',()=>saveFile(file()+'.mid','audio/midi',toMidi(score.parts[cur].take))),fresh),info,report);
 box.append(el('p',{},'Scegli tonalità e velocità, poi premi Inizia. Registra uno strumento alla volta: le parti si aggiungono alla stessa partitura. Le figure e lo swing si ricavano da come suoni sul metronomo.'),
  el('div',{class:'bar'},el('label',{},'Tonalità ',tone),mode),metroBar(),el('div',{class:'ens'},el('div',{class:'bar'},el('label',{},'Strumento ',who),rb,copy),msg,result),kb,page);render();
}

// ---------- aiuti comuni ----------
const FLAT='0 1b 1 2b 2 3 4b 4 5b 5 6b 6'.split(' ').map((x,p)=>({l:+x[0],p}));
let keepHand=null,velocity=80,lastTick=0;
const bothHands=()=>{keepHand=hand;hand='both'};
// conta i minuti di studio: somma gli intervalli fra un tasto e l'altro sotto il minuto
function activity(){const now=Date.now(),gap=now-lastTick;lastTick=now;if(gap<60000){const d=store('diary')||{};d[today()]=(d[today()]||0)+gap/1000;store('diary',d)}}
// sequenza [[note midi],quarti] -> battute di una mano (formato dei brani salvati)
function lineBars(seq){const bars=[];let cur=[],room=4;
 seq.forEach(([ms,beats])=>{let tie=0;while(beats>.001){const d=[4,3,2,1.5,1,.75,.5,.25].find(x=>x<=Math.min(beats,room)+.001);cur.push([d,ms.map(m=>[m,FLAT[m%12].l,m%12,tie])]);beats-=d;room-=d;tie=1;if(room<.001){bars.push(cur);cur=[];room=4}}});
 if(cur.length){while(room>.001){const d=[4,3,2,1.5,1,.75,.5,.25].find(x=>x<=room+.001);cur.push([d,[]]);room-=d}bars.push(cur)}
 return bars}
const restBar=()=>[[4,[]]];
const twoHands=(r,l)=>Array.from({length:Math.max(r.length,l.length)},(_,k)=>({R:r[k]||restBar(),L:l[k]||restBar()}));
const pickOne=a=>a[Math.floor(Math.random()*a.length)];
const playSeq=events=>{quiet();const c=M.audio(),spb=60/M.bpm;let t=c.currentTime+.05;events.forEach(([ms,d])=>{ms.forEach(m=>M.tone(hz(m),t,d*spb*.95,ms.length>2?.12:.2,'triangle'));t+=d*spb})};

// ---------- ear training ----------
const EAR={'Intervalli facili':{iv:[2,3,4,5,7,12]},'Tutti gli intervalli':{iv:[1,2,3,4,5,6,7,8,9,10,11,12]},
 'Triadi':{ch:{'maggiore':[0,4,7],'minore':[0,3,7],'diminuita':[0,3,6],'aumentata':[0,4,8]}},
 'Quadriadi':{ch:{'maj7':[0,4,7,11],'7':[0,4,7,10],'-7':[0,3,7,10],'-7(♭5)':[0,3,6,10],'°7':[0,3,6,9]}},
 'Fondamentali di una progressione':{prog:true}};
const IV=['','2ª minore','2ª maggiore','3ª minore','3ª maggiore','4ª giusta','tritono','5ª giusta','6ª minore','6ª maggiore','7ª minore','7ª maggiore','ottava'];
const PCN=['Do','Re♭','Re','Mi♭','Mi','Fa','Sol♭','Sol','La♭','La','Si♭','Si'];
function ear(box){bothHands();
 const level=sel('Esercizio',Object.keys(EAR),()=>next()),match=matcher(),kb=keyboard(),now=el('div',{class:'big'}),info=el('p'),fb=el('p',{class:'fb'});
 let q,k,right=0,total=0,clean;
 const note=m=>({m,h:m<60?'L':'R'});
 function make(){const e=EAR[level.value],root=55+Math.floor(Math.random()*12);
  if(e.iv){const d=pickOne(e.iv);return{ref:[root],play:[[[root],1],[[root+d],2]],steps:[[note(root+d)]],ask:'Ascolta e suona la seconda nota (la prima è in giallo).',answer:IV[d]+' · '+PCN[root%12]+' → '+PCN[(root+d)%12]}}
  if(e.ch){const [name,iv]=pickOne(Object.entries(e.ch)),ms=iv.map(x=>root+x);return{ref:[root],play:[[ms,3]],steps:[ms.map(note)],ask:'Suona tutto l’accordo (la fondamentale è in giallo).',answer:PCN[root%12]+' '+name}}
  const DEG={I:[0,[0,4,7]],II:[2,[0,3,7]],IV:[5,[0,4,7]],V:[7,[0,4,7]],VI:[9,[0,3,7]]},list=['I'];while(list.length<4)list.push(pickOne(Object.keys(DEG).filter(x=>x!==list[list.length-1])));
  return{ref:[48],play:list.map(x=>[[48+DEG[x][0],...DEG[x][1].map(y=>60+DEG[x][0]+y)],2]),steps:list.map(x=>[note(48+DEG[x][0])]),ask:'In Do: suona in ordine le 4 fondamentali, nell’ottava che inizia dal Do in giallo.',answer:list.join(' – ')}}
 const lit=()=>light(q&&k===0?q.ref.map(note):[],keys);
 function next(){q=make();k=0;clean=true;match.reset();held.clear();now.textContent='?';fb.textContent=q.ask;lit();score();playSeq(q.play)}
 const score=()=>info.textContent='Indovinati al primo colpo: '+right+' su '+total;
 function done(shown){total++;if(clean&&!shown)right++;now.textContent=q.answer;fb.textContent=shown?'Ecco la soluzione.':'Giusto ✓';light(q.steps.flat(),keys);q.over=true;score();if(total%10===0)logResult('Ear training · '+level.value,total-right,total)}
 handler=(m,screen)=>{if(!q||q.over)return;const r=match.press(q.steps[k],m,screen,held);if(r==='skip')return;flash(m,r==='bad'?'bad':'good');
  if(r==='bad'){clean=false;fb.textContent='Non è quella: riascolta.'}if(r==='done'&&++k>=q.steps.length)done();else if(r==='done')lit()};
 box.append(el('p',{},'Ascolta, poi rispondi sul piano.'),metroBar(),el('div',{class:'bar'},level,btn('▶ Nuova domanda',next),btn('🔊 Ripeti',()=>q&&playSeq(q.play)),btn('Mostra soluzione',()=>q&&!q.over&&done(true))),now,fb,kb,info);
 score();fb.textContent='Premi “Nuova domanda”.';
}

// ---------- frasi in 12 tonalità ----------
const LICKS=[{name:'II–V–I: arpeggio e scala',key:'C',notes:[[62,.5],[65,.5],[69,.5],[72,.5],[71,.5],[69,.5],[67,.5],[65,.5],[64,2]]},
 {name:'Accerchiamento sulla 3ª',key:'C',notes:[[65,.5],[63,.5],[64,.5],[67,.5],[71,.5],[74,.5],[72,1]]},
 {name:'Scala bebop di dominante',key:'F',notes:[[72,.5],[70,.5],[69,.5],[67,.5],[65,.5],[64,.5],[63,.5],[62,.5],[60,2]]}];
function licks(box){bothHands();
 const match=matcher(),kb=keyboard(),page=el('div'),sheet=Sheet(page),now=el('div',{class:'big'}),info=el('p'),msg=el('p',{class:'fb'});
 let list,steps=[],bars=[],i=0,k=0,err=0;
 const pick=sel('Frase',[],()=>{k=0;msg.textContent='';start()}),key=sel('Tonalità della frase registrata',KEYS),title=el('input',{type:'text',placeholder:'Nome della nuova frase','aria-label':'Nome della frase'});
 const fill=v=>{list=LICKS.concat(store('licks')||[]);pick.replaceChildren(...list.map((x,n)=>new Option(x.name,n)));pick.value=v||0;store('lick',pick.value)};
 function start(){const x=list[pick.value];let shift=(k*5)%12;if(shift>6)shift-=12;
  const seq=x.notes.map(([m,d])=>[[m+shift],d]),low=seq.reduce((a,n)=>a+n[0][0],0)/seq.length<60,line=lineBars(seq);
  ({steps,bars}=together((low?twoHands([],line):twoHands(line,[])).map(fromMine)));del.hidden=+pick.value<LICKS.length;i=0;err=0;match.reset();store('lick',pick.value);
  now.textContent=KEYS[(KEYS.indexOf(x.key)+k)%12]+' · '+(k+1)+' di 12';show()}
 function show(){const s=steps[i];light(s||[],keys,match);sheet.show(bars,s?s.bar:bars.length-1,s?s.z:99);info.textContent='Errori: '+err}
 handler=(m,screen)=>{if(recorder)return;const s=steps[i];if(!s)return;const r=match.press(s,m,screen,held);if(r==='skip')return;flash(m,r==='bad'?'bad':'good');if(r==='bad')err++;
  if(r==='done'&&++i>=steps.length){logResult('Frase '+list[pick.value].name,err,steps.length);if(k<11){k++;msg.textContent='✓ Prossima tonalità';return start()}msg.textContent='Fatte tutte le 12 tonalità!'}show()};
 const rb=btn('● Registra frase',()=>{stopListen();
  if(!recorder){recorder=makeRecorder(M.bpm);recorder.free=true;rb.textContent='■ Fine frase';msg.textContent='Suona la frase, una nota alla volta, poi premi Fine.';light([]);return}
  const r=recorder;recorder=null;r.close();rb.textContent='● Registra frase';
  const played=r.notes.slice().sort((a,b)=>a.start-b.start);if(!played.length){msg.textContent='Non ho ricevuto note.';return start()}
  const half=x=>Math.round(x*2)/2,notes=played.map((n,z)=>[n.m,Math.min(4,Math.max(.5,half(z+1<played.length?half(played[z+1].start)-half(n.start):(n.end??n.start+1)-n.start)))]);
  const own=(store('licks')||[]).concat({name:title.value.trim()||'Frase '+((store('licks')||[]).length+1),key:key.value,notes});store('licks',own);title.value='';k=0;fill(LICKS.length+own.length-1);start();msg.textContent='Frase salvata.'});
 const del=btn('Togli frase',()=>{const own=store('licks')||[];own.splice(+pick.value-LICKS.length,1);store('licks',own);k=0;fill();start();msg.textContent='Frase tolta.'});
 listen=()=>recorder?null:source(steps.length,i,z=>({notes:steps[z].filter(q=>!q.tie),dur:steps[z].dur,lead:steps[z].lead}),z=>{i=z;show()});
 box.append(metroBar(),el('div',{class:'bar'},pick,btn('◀ Tonalità',()=>{k=(k+11)%12;start()}),btn('Tonalità ▶',()=>{k=(k+1)%12;start()}),del),
  el('div',{class:'bar'},title,el('span',{},'in'),key,rb),now,msg,kb,page,info);fill(store('lick'));start();
}

// ---------- lettura a prima vista ----------
const SIGHT=[['1. Mano destra, cinque note',{R:[60,67],beats:[1,1,2]}],['2. Mano sinistra, cinque note',{L:[48,55],beats:[1,1,2]}],
 ['3. Destra, un’ottava',{R:[60,72],beats:[1,1,.5,.5,2]}],['4. Due mani insieme',{R:[60,67],L:[48,55],beats:[1,1,2]}],
 ['5. Due mani, più estese',{R:[60,76],L:[41,57],beats:[1,.5,.5,1,2]}],['6. Con diesis e bemolli',{R:[58,77],L:[43,58],beats:[1,.5,.5,1],chrom:true}]];
function sightLine([lo,hi],beats,chrom){const scale=[];for(let m=lo;m<=hi;m++)if([0,2,4,5,7,9,11].includes(m%12))scale.push(m);
 let at=Math.floor(Math.random()*scale.length);const seq=[];
 for(let bar=0;bar<4;bar++){let room=4;while(room>0){let d=pickOne(beats.filter(x=>x<=room))||room;if(d===.5&&room>=1){for(let j=0;j<2;j++)seq.push([[step()],.5]);room-=1;continue}seq.push([[step()],d]);room-=d}}
 function step(){at=Math.max(0,Math.min(scale.length-1,at+pickOne([-2,-1,-1,1,1,2])));return scale[at]+(chrom&&Math.random()<.18?pickOne([-1,1]):0)}
 return lineBars(seq)}
function sight(box){bothHands();
 const level=sel('Livello',SIGHT.map((x,n)=>[n,x[0]]),()=>start()),match=matcher(),kb=keyboard(),page=el('div'),sheet=Sheet(page),now=el('div',{class:'big'}),info=el('p');
 let steps,bars,i,err,t0,help;
 function start(){const o=SIGHT[level.value][1];const r=o.R?sightLine(o.R,o.beats,o.chrom):[],l=o.L?sightLine(o.L,o.R?[4,2,2]:o.beats,o.chrom):[];
  ({steps,bars}=together(twoHands(r,l).map(fromMine)));i=0;err=0;t0=0;help=false;match.reset();now.textContent='Leggi e suona';store('sight',level.value);show()}
 function show(){const s=steps[i];light(help&&s?s:[],keys,match);sheet.show(bars,s?s.bar:3,s?s.z:99);info.textContent='Note lette: '+i+' di '+steps.length+' · errori: '+err}
 handler=(m,screen)=>{const s=steps[i];if(!s)return;const r=match.press(s,m,screen,held);if(r==='skip')return;flash(m,r==='bad'?'bad':'good');if(!t0)t0=performance.now();if(r==='bad')err++;
  if(r==='done'){help=false;if(++i>=steps.length){now.textContent='Fatto in '+Math.round((performance.now()-t0)/1000)+' secondi';logResult('Lettura '+SIGHT[level.value][0],err,steps.length)}}show()};
 box.append(el('p',{},'I tasti non si illuminano: leggi il rigo. Non fermarti a correggere con lo sguardo sulle mani.'),el('div',{class:'bar'},level,btn('Nuovo esercizio',start),btn('Aiuto: mostra il tasto',()=>{help=true;show()})),now,kb,page,info);
 level.value=store('sight')||0;start();
}

// ---------- diario di studio ----------
function diary(box){
 const d=store('diary')||{},log=store('log')||[],min=s=>Math.round((s||0)/60);
 let streak=0;for(let k=0;k<400;k++){const day=new Date(Date.now()-k*864e5).toLocaleDateString('sv');if(d[day]>=60)streak++;else if(k)break}
 const days=Array.from({length:14},(_,k)=>new Date(Date.now()-k*864e5).toLocaleDateString('sv')),max=Math.max(10,...days.map(x=>min(d[x])));
 const by={};log.forEach(x=>{const o=by[x.name]=by[x.name]||{e:0,n:0};o.e+=x.errors;o.n+=x.count});
 const weak=Object.entries(by).filter(([,o])=>o.n>=5&&o.e>0).sort((a,b)=>b[1].e/b[1].n-a[1].e/a[1].n).slice(0,5);
 box.append(el('div',{class:'big'},'Oggi: '+min(d[today()])+' min'),el('p',{},'Giorni di fila: '+streak),el('h3',{},'Ultimi 14 giorni'),
  ...days.map(x=>{const bar=el('i');bar.style.cssText='display:inline-block;height:10px;border-radius:5px;background:#ffd21f;margin:0 8px;width:'+Math.round(min(d[x])/max*50)+'%';return el('div',{},x.split('-').reverse().slice(0,2).join('/'),bar,min(d[x])+' min')}),
  el('h3',{},'Da ripassare'),...(weak.length?weak.map(([n,o])=>el('p',{},n+' · '+Math.round(o.e/o.n*100)+' errori ogni 100 note')):[el('p',{},'Ancora nessun punto debole registrato.')]),
  el('p',{},'I minuti si contano mentre suoni: le pause oltre un minuto non valgono.'));
}

const PAGES={ear:['Ear training',ear],licks:['Frasi in 12 tonalità',licks],sight:['Lettura a prima vista',sight],diary:['Diario di studio',diary],rec:['Registra e trascrivi',recPage],tunes:['Canzoni a due mani',tunes],two:['Due mani, cinque dita',two],songs:['Brani e griglie',songs],exam:['Esame e tecniche',exam],prog:['Progressioni',prog],impro:['Improvvisazione',impro],rhythm:['Ritmo',rhythm],routine:['Routine di studio',routine]};
function close(){stopListen();quiet();recorder=null;if(keepHand){hand=keepHand;keepHand=null}listen=null;M.stop();handler=null;held.clear()}
function open(id){close();const box=$('studio');box.className='';box.replaceChildren(el('button',{class:'home',onclick:()=>goBack()},'← Menu'),el('h2',{},PAGES[id][0]));
 ['menu','app','guide','circ'].forEach(x=>$(x).hidden=true);box.hidden=false;sec='st';PAGES[id][1](box);if(listen)box.querySelector('h2').after(el('div',{class:'bar'},listenButton(listen)));scrollTo(0,0)}
return{open,close,on,off,activity,setVelocity:v=>{velocity=v},listenButton,stopListen,active,Sheet,hands,single,chord,light,matcher,handBar,circle,parseIreal,parseXml,shape,SHAPES};
})();

// ---------- prima le scelte, poi "Inizia": in lezione restano solo tastiera, spartito e comandi utili ----------
(()=>{
 const LESSON='.ens,.kb,#kb,.sheet,#wrap,#flow,.ireal,.chart,.dots,.now,.big,.part,#note,#next,#all,#score,.report';
 // comandi che servono mentre si studia; il resto sta nella schermata delle scelte
 const USE=/Ricomincia|Da capo|Ascolta|Ferma|Suona|Metronomo|Nuovo esercizio|Aiuto|Nuova domanda|Ripeti$|Mostra soluzione|Tonalità ▶|◀ Tonalità|● Registra$|■ Stop|Salva|Studia|Esporta|Aggiungi alla|Svuota/;
 const BOTH=/Registra frase|Fine frase/;
 const style=document.createElement('style');
 style.textContent=`[data-mode=lesson] .setup-only{display:none!important}
 [data-mode=setup] .lesson-only{visibility:hidden!important;position:absolute!important;left:-100000px;width:100%}
 [data-mode=setup] .leave,[data-mode=lesson] .go,.no-lesson .go,.no-lesson .leave{display:none!important}
 button.go{font-size:1.25rem;padding:14px 46px;margin:12px auto;display:block;background:#ffd21f!important;border-color:#ffd21f!important;color:#1b1b1b!important;font-weight:700}
 button.leave{margin:4px;display:inline-block}
 [data-mode=lesson]>.bar{display:inline-flex;vertical-align:middle;margin:4px}`;
 document.head.append(style);
 const roots=()=>['studio','app','circ'].map(id=>document.getElementById(id)).filter(Boolean);
 function mark(root){
  const board=root.querySelector('.kb,#kb');root.classList.toggle('no-lesson',!board);
  const after=e=>board&&!!(board.compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING);
  const title=root.querySelector('h2');
  // restituisce 'setup', 'lesson' oppure '' (sempre visibile)
  const visit=e=>{let kind='';
   if(e.matches('.go,.leave'))return'';
   if(!board)kind='';
   else if(e.matches(LESSON))kind='lesson';
   else if(e.matches('button')){const t=e.textContent.trim();kind=BOTH.test(t)?'':USE.test(t)&&!e.closest('#chords,.chips,.hands')?'lesson':'setup'}
   else if(e.matches('input[aria-label="Titolo della registrazione"]'))kind='lesson';
   else if(e.matches('select,input,textarea,svg,#status,#cinfo,b,span'))kind='setup';
   else if(e.matches('h2'))kind=e===title?'setup':'lesson';
   else if(e.matches('.fb,.tip'))kind='';
   else if(e.matches('p'))kind=after(e)?'lesson':'setup';
   else if(e.children.length){const set=new Set([...e.children].map(visit));kind=set.size===1?[...set][0]:''}
   e.classList.toggle('setup-only',kind==='setup');e.classList.toggle('lesson-only',kind==='lesson');return kind};
  [...root.children].forEach(visit);
 }
 function set(root,mode){root.dataset.mode=mode;window.scrollTo(0,0)}
 function addButtons(root){
  if(root.querySelector(':scope > .go'))return;
  const go=document.createElement('button'),leave=document.createElement('button');
  go.className='go';go.textContent='▶ Inizia';leave.className='leave';leave.textContent='← Scelte';
  go.onclick=()=>{set(root,'lesson');const q=[...root.querySelectorAll('button')].find(b=>b.textContent==='▶ Nuova domanda');if(q)q.click()};
  leave.onclick=()=>{Studio.stopListen();const b=[...root.querySelectorAll('button')].find(x=>/^■ (Ferma|Stop)/.test(x.textContent)&&!x.matches('.listen'));if(b)b.click();set(root,'setup')};
  const first=root.querySelector(':scope > h2')||root.firstElementChild;
  root.prepend(leave);if(first)first.after(go);else root.append(go);
 }
 const shown=new Map,observer=new MutationObserver(()=>refresh());
 const watch=()=>observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','style']});
 function refresh(){observer.disconnect();
  for(const root of roots()){const visible=root.getClientRects().length>0;
   if(visible){const fresh=!shown.get(root)||!root.querySelector(':scope > .go');addButtons(root);mark(root);if(fresh)set(root,'setup')}
   shown.set(root,visible)}
  watch()}
 refresh();
})();
