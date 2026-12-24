// Live data: the screens and the assistant work on the full system (study plans of the Faculty of Science & IT,
// 100 students, sections, marks, fees), which runs in the browser on SQLite (WebAssembly).
// Loaded after files.js and before boot.js.
const JAI_READY=(function(){
 const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)});
 return load('engine/sql-wasm.js').then(()=>load('engine/engine.js?v=9')).then(()=>JadarEngine.init('engine/sql-wasm.wasm'))})();
const LOGKEY='jai_demo_log_v1';
const logLen=()=>{try{return (JSON.parse(localStorage.getItem(LOGKEY)||'[]')||[]).length}catch(e){return 0}};

// State of the screens: built from the system's database; kept between visits until the assistant changes the database.
load=function(){try{const t=localStorage.getItem(KEY);if(t){const o=JSON.parse(t);if(o&&o.v===3&&o._log===logLen())return o}}catch(e){}const s=JadarEngine.classicState();s._log=logLen();return s};
function rebuild(){const files=S.files;S=JadarEngine.classicState();if(files)S.files=files;S._log=logLen();save()}
ACT.reset=()=>{JadarEngine.reset();try{localStorage.removeItem(KEY)}catch(e){}location.reload()};
// GPA as the system computes it: each course's own credit hours.
gradesOf=function(st){const list=(S.completed[st]||[]).filter(([c,g])=>g!=='P'&&crs(c).gpa!==false).map(([c,g])=>({code:c,grade:g,ch:crs(c).ch}));Object.entries(S.published).forEach(([sid,map])=>{if(map[st])list.push({code:sec(sid).course,grade:map[st],ch:crs(sec(sid).course).ch,cur:true})});return list};

// Arabic names of the people, courses and programs.
let NEWMAP=new Map(),NEWRE=null;
JAI_READY.then(()=>{const l=JadarEngine.classicNames().filter(([e,a])=>e&&a&&e!==a);NEWMAP=new Map(l);NEWMAP.set('Awaiting approval','بانتظار الاعتماد');const ks=l.map(x=>x[0]).sort((a,b)=>b.length-a.length);
 NEWRE=new RegExp('(^|[^A-Za-z])('+ks.map(e=>e.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')(?![A-Za-z])','g')}).catch(()=>{});
{const _tr=tr;tr=function(s){if(LANG!=='ar')return s;const k=String(s).trim();if(NEWMAP.has(k))return String(s).replace(k,NEWMAP.get(k));let o=_tr(s);if(NEWRE&&/[A-Za-z]{2}/.test(o))o=o.replace(NEWRE,(m,p,w)=>p+NEWMAP.get(w));return o}}

// ---------- assistant on the system's tools ----------
Object.defineProperty(AGCHIPS,'student',{get:()=>LANG==='ar'?['بدي أرفع معدلي، شو أنسب مواد أنزلها؟','شو أسهل مادة إجباري جامعة ضايلة علي؟','قديش لازم أجيب لأوصل معدل 2.5؟','متى بتخرج؟','كيف أدائي؟']:['I want to raise my GPA. Which courses should I take?','Which university course left is the easiest?','What do I need to reach a 2.5 GPA?','When will I graduate?','How am I doing?']});
Object.defineProperty(AGCHIPS,'faculty',{get:()=>LANG==='ar'?['مين الطلاب المعرضين للخطر عندي؟','حلل نتائج شعبي','شو أنصح الطلاب اللي بأرشدهم؟','قارن نتائجي بالفصول السابقة']:['Which of my students are at risk?','Analyse the results of my sections','What should I advise my advisees?','Compare my results across past semesters']});
Object.defineProperty(AGCHIPS,'admin',{get:()=>LANG==='ar'?['شو الحالات اللي لازم أنتبهلها اليوم؟','مين الطلاب المتعثرين؟','شو أصعب المواد؟','كم شعبة لازم نفتح الفصل الجاي؟','مين رح يتخرج؟']:['Which cases need my attention today?','Which students are struggling?','Which courses are the hardest?','How many sections should we open next semester?','Who will graduate?']});

const ENGCONV={};
async function engSignIn(){try{if(SAMPLE&&!window.__jaiSample)window.__jaiSample=p=>SAMPLE(p,{modelTier:'quick'})}catch(e){}
 await JAI_READY;await JadarEngine.signInAs(U.plat,U.user,U.plat)}
const _engFileAsk=ask;
ask=async function(q){
 if(U.att&&U.att.length)return _engFileAsk(q);
 const k=U.plat+U.user;const h=U.chat[k];h.push({r:'u',t:q});const ph={r:'b',t:LANG==='ar'?'لحظة…':'Thinking…'};h.push(ph);render();scrollChat();
 try{await engSignIn();const r=await JadarEngine.handle('POST','/chat',{message:q,conversation_id:ENGCONV[k]||null,lang:LANG},U.plat);const b=r.body||{};
  if(r.status!==200)throw new Error(b.error||'Error');
  ENGCONV[k]=b.conversation_id;ph.t=b.reply||'';ph.md=true;ph.files=b.files||[];
  (b.actions||[]).forEach(a=>h.push({r:'a',eng:true,id:a.id,tool:a.label||a.tool,rows:a.rows||[],state:a.status==='pending'?'pending':a.status==='done'?'done':'cancelled',result:a.result||'',err:a.status==='failed'?a.result:null}));
 }catch(e){ph.t=String(e.message||e)}
 render();scrollChat()};
const _engOk=ACT.agentOk,_engNo=ACT.agentNo;
ACT.agentOk=async d=>{const m=U.chat[U.plat+U.user]?.[+d.i];if(!m||!m.eng)return _engOk(d);if(m.state!=='pending'||m.busy)return;m.busy=true;
 try{await engSignIn();const r=await JadarEngine.handle('POST','/actions/'+m.id+'/confirm',{lang:LANG},U.plat);const b=r.body||{};
  if(b.status==='done'){m.state='done';m.result=b.result||''}else{m.err=b.result||b.error||'Error'}rebuild()}catch(e){m.err=String(e.message||e)}
 m.busy=false;closeModal();render();scrollChat();if(m.state==='done')toast(m.result||'Done')};
ACT.agentNo=async d=>{const m=U.chat[U.plat+U.user]?.[+d.i];if(!m||!m.eng)return _engNo(d);try{await engSignIn();await JadarEngine.handle('POST','/actions/'+m.id+'/cancel',{lang:LANG},U.plat)}catch(e){}m.state='cancelled';render();scrollChat()};

// Answers in Markdown: short paragraphs, lists and tables.
function mdInline(s){return esc(s).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/`([^`]+)`/g,'<code>$1</code>')}
function mdHtml(src){const out=[];const lines=String(src||'').split('\n');let i=0;
 while(i<lines.length){const l=lines[i];
  if(/^\s*\|/.test(l)){const rows=[];while(i<lines.length&&/^\s*\|/.test(lines[i])){rows.push(lines[i].trim().replace(/^\||\|$/g,'').split('|').map(c=>c.trim()));i++}
   const body=rows.filter((r,j)=>j>0&&!r.every(c=>/^:?-{3,}:?$/.test(c)));out.push(table(rows[0],body.map(r=>r.map(mdInline)),'md'));continue}
  if(/^\s*[-*] /.test(l)){const it=[];while(i<lines.length&&/^\s*[-*] /.test(lines[i])){it.push('<li>'+mdInline(lines[i].replace(/^\s*[-*] /,''))+'</li>');i++}out.push('<ul>'+it.join('')+'</ul>');continue}
  if(l.trim())out.push('<p>'+mdInline(l)+'</p>');i++}
 return out.join('')}
const _engMsgHtml=msgHtml;
msgHtml=function(m,i){if(!m.md)return _engMsgHtml(m,i);
 return '<div class="msg b md">'+mdHtml(m.t)+(m.files||[]).map(f=>'<a class="attc" href="'+esc(JadarEngine.fileUrl(f.id))+'" download="'+esc(f.name)+'">'+ico('file')+' '+esc(f.name)+'</a>').join('')+'</div>'};

// The administration's smart insights come from the system's own rules, so the side card and the assistant agree.
const ENGINS={};
async function loadEngIns(){try{await JAI_READY;await JadarEngine.signInAs('admin','A1','admin');
 for(const l of ['en','ar']){const r=await JadarEngine.handle('POST','/read/smart_insights',{input:{},lang:l},'admin');if(Array.isArray(r.body))ENGINS[l]=r.body.map(x=>({sev:x.severity==='high'?2:x.severity==='medium'?1:0,t:x.title+(x.student?': '+x.student:''),d:x.detail||'',act:null})).sort((a,b)=>b.sev-a.sev)}
 if(U.plat==='admin')render()}catch(e){}}
loadEngIns();
{const _engIns=insights;insights=function(){return U.plat==='admin'&&ENGINS[LANG]?ENGINS[LANG]:_engIns()}}
{const _r=rebuild;rebuild=function(){_r();loadEngIns()}}
