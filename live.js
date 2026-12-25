// Live data: the screens and the assistant work on the full system (study plans of the Faculty of Science & IT,
// 100 students, sections, marks, fees), which runs in the browser on SQLite (WebAssembly).
// Loaded after files.js and before boot.js.
const JAI_READY=(function(){
 const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)});
 return load('engine/sql-wasm.js').then(()=>load('engine/engine.js?v=12')).then(()=>JadarEngine.init('engine/sql-wasm.wasm'))})();
const LOGKEY='jai_demo_log_v1';
const logLen=()=>{try{return (JSON.parse(localStorage.getItem(LOGKEY)||'[]')||[]).length}catch(e){return 0}};

// State of the screens: built from the system's database; kept between visits until the assistant changes the database.
load=function(){try{const t=localStorage.getItem(KEY);if(t){const o=JSON.parse(t);if(o&&o.v===4&&o._log===logLen())return o}}catch(e){}const s=JadarEngine.classicState();s._log=logLen();return s};
function rebuild(){const files=S.files;S=JadarEngine.classicState();if(files)S.files=files;S._log=logLen();save()}
ACT.reset=()=>{JadarEngine.reset();try{localStorage.removeItem(KEY)}catch(e){}location.reload()};
// GPA as the system computes it: each course's own credit hours.
gradesOf=function(st){const list=(S.completed[st]||[]).filter(([c,g])=>g!=='P'&&crs(c).gpa!==false).map(([c,g])=>({code:c,grade:g,ch:crs(c).ch}));Object.entries(S.published).forEach(([sid,map])=>{if(map[st])list.push({code:sec(sid).course,grade:map[st],ch:crs(sec(sid).course).ch,cur:true})});return list};

// Arabic names of the people, courses and programs.
const EXTRA_AR=[['Awaiting approval','بانتظار الاعتماد'],['Username','اسم المستخدم'],['Password','كلمة المرور'],['Sign in to the web portal','دخول بوابة الويب'],['Sign in to the mobile app','دخول تطبيق الموبايل'],['Wrong username or password','اسم المستخدم أو كلمة المرور غير صحيحة'],['Demo accounts','حسابات تجريبية'],
 ['This account belongs to another platform','هذا الحساب يتبع منصة أخرى'],['Conversations','المحادثات'],['New chat','محادثة جديدة'],['No earlier conversations yet.','ما في محادثات سابقة لهلأ.'],['Read answers aloud','قراءة الأجوبة بالصوت'],
 ['Put on probation','إنذار أكاديمي'],['Add a hold','حجز مالي'],['Open record','فتح السجل'],['Review queue','مراجعة الطلبات'],['View list','عرض القائمة'],['Exercises','تمارين'],['Sick leave','إجازة مرضية'],['Death in the family','وفاة بالعائلة'],['Medical report','تقرير طبي'],
 ['(Dr. Omar Khalil): Assignments, create one for one of his sections.','(د. عمر خليل): من الواجبات، أنشئ واجبًا لإحدى شعبه.'],['(Lina Al-Masri): the notification arrives; submit a file and get a receipt.','(لينا المصري): بيوصلها الإشعار، بتسلّم ملف وبتاخذ إيصال.'],
 [': Grading, mark and release; Gradebook, submit final grades.',': من التصحيح صحّح وانشر العلامة، ومن سجل العلامات سلّم العلامات النهائية.'],[': Grade approval by department head, dean, then Registrar.',': اعتماد العلامات من رئيس القسم، ثم العميد، ثم المسجل.'],[': Grades shows the final grade and updated GPA.',': صفحة العلامات بتعرض العلامة النهائية والمعدل الجديد.'],
 ['About this demo','عن هذه النسخة'],['The full system runs in this browser: the official study plans of the Faculty of Science & IT, 100 fictional students and 22 instructors, with advice computed from past results. Here the three platforms read one copy of the data instead of three databases behind API gateways, and questions are understood by three small models trained for this project (100,000 generated questions per system) instead of the AI model of the installed system.','النظام كامل شغال داخل المتصفح: الخطط الدراسية الرسمية لكلية العلوم وتكنولوجيا المعلومات، و100 طالب و22 مدرّس ببيانات تجريبية، والنصائح محسوبة من النتائج السابقة. هون المنصات الثلاث بتقرأ من نسخة وحدة من البيانات بدل ثلاث قواعد بيانات وبوابات API، وفهم الأسئلة بثلاث نماذج صغيرة مدرّبة لهالمشروع (100 ألف سؤال مولّد لكل نظام) بدل نموذج الذكاء الاصطناعي اللي بالنظام المثبّت.']];
let NEWMAP=new Map(EXTRA_AR),NEWRE=null;
JAI_READY.then(()=>{const l=JadarEngine.classicNames().filter(([e,a])=>e&&a&&e!==a);NEWMAP=new Map(l);EXTRA_AR.forEach(([e,a])=>NEWMAP.set(e,a));const ks=l.map(x=>x[0]).sort((a,b)=>b.length-a.length);
 NEWRE=new RegExp('(^|[^A-Za-z])('+ks.map(e=>e.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')(?![A-Za-z])','g')}).catch(()=>{});
{const _tr=tr;tr=function(s){if(LANG!=='ar')return s;const k=String(s).trim();if(NEWMAP.has(k))return String(s).replace(k,NEWMAP.get(k));let o=_tr(s);if(NEWRE&&/[A-Za-z]{2}/.test(o))o=o.replace(NEWRE,(m,p,w)=>p+NEWMAP.get(w));return o.replace(/^Lecture (\d+): /,'المحاضرة $1: ').replace(/^Practice sheet: /,'ورقة تمارين: ')}}

// ---------- assistant on the system's tools ----------
Object.defineProperty(AGCHIPS,'student',{get:()=>LANG==='ar'?['بدي أرفع معدلي، شو أنسب مواد أنزلها؟','شو أسهل مادة إجباري جامعة ضايلة علي؟','قديش لازم أجيب لأوصل معدل 2.5؟','متى بتخرج؟','كيف أدائي؟']:['I want to raise my GPA. Which courses should I take?','Which university course left is the easiest?','What do I need to reach a 2.5 GPA?','When will I graduate?','How am I doing?']});
Object.defineProperty(AGCHIPS,'faculty',{get:()=>LANG==='ar'?['مين الطلاب المعرضين للخطر عندي؟','حلل نتائج شعبي','شو أنصح الطلاب اللي بأرشدهم؟','قارن نتائجي بالفصول السابقة']:['Which of my students are at risk?','Analyse the results of my sections','What should I advise my advisees?','Compare my results across past semesters']});
Object.defineProperty(AGCHIPS,'admin',{get:()=>LANG==='ar'?['شو الحالات اللي لازم أنتبهلها اليوم؟','مين الطلاب المتعثرين؟','شو أصعب المواد؟','كم شعبة لازم نفتح الفصل الجاي؟','مين رح يتخرج؟']:['Which cases need my attention today?','Which students are struggling?','Which courses are the hardest?','How many sections should we open next semester?','Who will graduate?']});

const ENGCONV={};
async function engSignIn(){try{if(SAMPLE&&!window.__jaiSample)window.__jaiSample=p=>SAMPLE(p,{modelTier:'quick'})}catch(e){}
 await JAI_READY;await JadarEngine.signInAs(U.plat,U.user,U.plat)}
const _engFileAsk=ask;
ask=async function(q,shown){
 if(U.att&&U.att.length)return _engFileAsk(q);
 const k=U.plat+U.user;const h=U.chat[k];h.push({r:'u',t:shown||q});const ph={r:'b',t:LANG==='ar'?'لحظة…':'Thinking…'};h.push(ph);render();scrollChat();
 try{await engSignIn();const r=await JadarEngine.handle('POST','/chat',{message:q,conversation_id:ENGCONV[k]||null,lang:LANG},U.plat);const b=r.body||{};
  if(r.status!==200)throw new Error(b.error||'Error');
  ENGCONV[k]=b.conversation_id;ph.t=b.reply||'';ph.md=true;ph.files=b.files||[];
  speakText(b.reply);(b.actions||[]).forEach(a=>h.push({r:'a',eng:true,id:a.id,tool:a.label||a.tool,rows:a.rows||[],state:a.status==='pending'?'pending':a.status==='done'?'done':'cancelled',result:a.result||'',err:a.status==='failed'?a.result:null}));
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

// ---------- sign-in with the system's accounts ----------
{const _engLogin=loginView;loginView=function(){
 const ex={admin:'registrar · dean · head',faculty:'omar · rana · ahmad',student:'202310002 · 202310001 · 202210005'};
 return _engLogin().replace(/<label style="margin:0">Demo account<select id="u-(\w+)">[\s\S]*?<\/select><\/label><div class="row"><button style="flex:1" data-act="enter" data-k="\w+">Open web portal<\/button><button class="ghost" style="flex:1" data-act="enter" data-k="\w+" data-m="1">Mobile app<\/button><\/div>/g,(m,k)=>
  '<form data-form="login" data-k="'+k+'" class="lform"><label style="margin:0">Username<input name="u" id="u-'+k+'" autocomplete="username" required></label><label style="margin:0">Password<input name="p" id="p-'+k+'" type="password" autocomplete="current-password" required></label>'+
  '<p class="small lerr" id="e-'+k+'" hidden></p><div class="row"><button style="flex:1" data-act="enter" data-k="'+k+'">Open web portal</button><button class="ghost" style="flex:1" data-act="enter" data-k="'+k+'" data-m="1">Mobile app</button></div>'+
  '<p class="small mute" style="margin:0"><span>Demo accounts</span>: <span data-noi18n>'+ex[k]+'</span> · <code data-noi18n>Jadara@2026</code></p></form>')
  .replace('Reset sample data</button><p class="small mute">All people and records are fictional sample data, saved in this browser only.</p>','Reset sample data</button><p class="small mute">All people and records are fictional sample data, saved in this browser only.</p><details class="small mute"><summary>About this demo</summary><p>The full system runs in this browser: the official study plans of the Faculty of Science & IT, 100 fictional students and 22 instructors, with advice computed from past results. Here the three platforms read one copy of the data instead of three databases behind API gateways, and questions are understood by three small models trained for this project (100,000 generated questions per system) instead of the AI model of the installed system.</p></details>')
  .replace('Assignments, create one for RAI301-1.','Assignments, create one for one of his sections.')}}
async function engLogin(k,mobile){
 const u=($('u-'+k)||{}).value||'',p=($('p-'+k)||{}).value||'',err=$('e-'+k);
 const show=t=>{if(err){err.textContent=tr(t);err.hidden=false}};
 if(!u||!p){show('Wrong username or password');return}
 await JAI_READY;const r=await JadarEngine.handle('POST','/login',{username:u.trim(),password:p},k);
 if(r.status===403){show('This account belongs to another platform');return}
 if(r.status!==200){show('Wrong username or password');return}
 const row=JadarEngine.query('SELECT person_id FROM users WHERE username=? COLLATE NOCASE',u.trim())[0];
 U.plat=k;U.user=row.person_id;U.page='ai';U.mobile=!!mobile;U.menu=false;U.chat={};render();window.scrollTo(0,0);snap()}
ACT.enter=d=>engLogin(d.k,d.m);
FORM.login=(d,f)=>engLogin(f.dataset.k,false);
{const _engLogout=ACT.logout;ACT.logout=()=>{try{JadarEngine.handle('POST','/logout',{},U.plat)}catch(e){}_engLogout()}}

// ---------- smart-insight buttons ----------
const INSACT={'Needs academic probation':['Put on probation',id=>'حط إنذار أكاديمي على '+id],'Unpaid balance without hold':['Add a hold',id=>'حط حجز مالي على '+id],
 'Attendance ban':['Open record',id=>'سجل الطالب '+id],'Dismissal review (committee)':['Open record',id=>'سجل الطالب '+id],'Absence warning':['Open record',id=>'سجل الطالب '+id],
 'Final grades in the approval queue':['Review queue',()=>'شو العلامات اللي بتستنى اعتمادي؟'],'Overdue request':['Review queue',()=>'شو الطلبات المفتوحة؟'],'Expected graduate':['View list',()=>'مين رح يتخرج؟']};
loadEngIns=async function(){try{await JAI_READY;await JadarEngine.signInAs('admin','A1','admin');
 const get=async l=>{const r=await JadarEngine.handle('POST','/read/smart_insights',{input:{},lang:l},'admin');return Array.isArray(r.body)?r.body:null};
 const en=await get('en'),ar=await get('ar');if(!en)return;
 const acts=en.map(x=>{const a=INSACT[x.title];const id=(String(x.student||'').match(/\b20\d{7}\b/)||[])[0];return a&&(id||!/^(Open record|Put on probation|Add a hold)$/.test(a[0]))?{label:a[0],q:a[1](id)}:null});
 const map=(list)=>list.map((x,i)=>({sev:x.severity==='high'?2:x.severity==='medium'?1:0,t:x.title+(x.student?': '+x.student:''),d:x.detail||'',act:acts[i]})).map((x,i)=>[x,i]).sort((a,b)=>b[0].sev-a[0].sev||a[1]-b[1]).map(a=>a[0]);
 ENGINS.en=map(en);if(ar&&ar.length===en.length)ENGINS.ar=map(ar);
 if(U.plat==='admin')render()}catch(e){}};
loadEngIns();
{const _engIns=ACT.insAct;ACT.insAct=d=>{const x=INS[+d.i];if(x&&x.act&&x.act.q){if(U.page!=='ai')go('ai');ask(x.act.q,tr(x.act.label)+': '+x.t);return}_engIns(d)}}

// ---------- conversations and reading answers aloud ----------
let CONVS=[];
async function loadConvs(){try{await engSignIn();const r=await JadarEngine.handle('GET','/conversations',undefined,U.plat);CONVS=Array.isArray(r.body)?r.body:[]}catch(e){CONVS=[]}}
function convCard(){const k=U.plat+U.user;const cur=ENGCONV[k];return '<div class="card"><div class="row sp" style="margin-bottom:6px"><h3 style="margin:0">Conversations</h3><button class="ghost sm" data-act="newChat">New chat</button></div>'+
 (CONVS.length?'<div class="list">'+CONVS.slice(0,8).map(c=>'<div><button class="linkish'+(c.id===cur?' on':'')+'" data-act="openConv" data-id="'+esc(c.id)+'" data-noi18n>'+esc(c.title||'…')+'</button></div>').join('')+'</div>':'<div class="small mute">No earlier conversations yet.</div>')+'</div>'}
{const _engChat=chatView;chatView=function(t,s){const html=_engChat(t,s);const sp=localStorage.getItem('jai_speak')==='1';
 return html.replace('<div class="aside">','<div class="aside">'+convCard()).replace('<button type="button" class="ghost mic" data-act="mic"','<button type="button" class="ghost mic'+(sp?' on':'')+'" data-act="speak" aria-label="Read answers aloud" title="Read answers aloud">'+SPK+'</button><button type="button" class="ghost mic" data-act="mic"')}}
const SPK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg>';
ACT.newChat=()=>{const k=U.plat+U.user;delete ENGCONV[k];delete U.chat[k];render();scrollChat()};
ACT.openConv=async d=>{const k=U.plat+U.user;await engSignIn();const r=await JadarEngine.handle('GET','/conversations/'+encodeURIComponent(d.id),undefined,U.plat);if(r.status!==200)return;
 ENGCONV[k]=d.id;const h=U.chat[k]=[];delete U.chat[k];chatView('','');const first=U.chat[k]?U.chat[k][0]:null;const list=U.chat[k]=first?[first]:[];
 r.body.forEach(it=>{if(it.kind==='user')list.push({r:'u',t:it.text});else if(it.kind==='assistant')list.push({r:'b',t:it.text,md:true,files:it.files||[]});else if(it.kind==='files')list.push({r:'b',t:'',md:true,files:it.files});else if(it.kind==='action'){const a=it.action;list.push({r:'a',eng:true,id:a.id,tool:a.label||a.tool,rows:a.rows||[],state:a.status==='pending'?'pending':a.status==='done'?'done':'cancelled',result:a.result||'',err:a.status==='failed'?a.result:null})}});
 render();scrollChat()};
ACT.speak=()=>{const on=localStorage.getItem('jai_speak')!=='1';localStorage.setItem('jai_speak',on?'1':'0');if(!on)try{speechSynthesis.cancel()}catch(e){}render()};
function speakText(md){if(localStorage.getItem('jai_speak')!=='1'||!window.speechSynthesis)return;try{const t=String(md||'').split('\n').filter(l=>!/^\s*\|/.test(l)).join(' ').replace(/[*`#]/g,'').slice(0,600);
 const u=new SpeechSynthesisUtterance(t);u.lang=/[\u0600-\u06FF]/.test(t)?'ar-JO':'en-US';speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}}
{const _engAsk2=ask;ask=async function(q,shown){await _engAsk2(q,shown);await loadConvs();if(U.page==='ai')render(),scrollChat()}}
{const _engGo=go;go=function(p){_engGo(p);if(p==='ai')loadConvs().then(()=>{if(U.page==='ai'){render();scrollChat()}})}}
