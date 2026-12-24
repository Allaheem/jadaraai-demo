// Core: state, helpers, rendering shell, events, AI assistant.
const KEY='jadarai-proto-v2';
let S, U={plat:null,user:null,page:'dash',mobile:false,menu:false,sel:{},chat:{}};
function load(){try{const t=localStorage.getItem(KEY);if(t){const o=JSON.parse(t);if(o&&o.v===2)return o}}catch(e){}return seed()}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>document.getElementById(id);
const uid=p=>p+Math.random().toString(36).slice(2,7).toUpperCase();
const nowStr=()=>{const d=new Date();return ymd(0)+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const today=()=>DAYS[new Date().getDay()];
const stu=id=>S.students.find(s=>s.id===id);
const fac=id=>S.faculty.find(f=>f.id===id);
const crs=c=>S.courses.find(x=>x.code===c)||{code:c,name:c,ch:3,pre:[]};
const sec=id=>S.sections.find(s=>s.id===id);
const secName=id=>{const s=sec(id);return s?crs(s.course).name+' ('+s.course+'-'+s.no+')':id};
const secShort=id=>{const s=sec(id);return s?s.course+'-'+s.no:id};
const studentsIn=sid=>S.enroll.filter(e=>e[1]===sid).map(e=>stu(e[0])).filter(Boolean);
const secsOf=st=>S.enroll.filter(e=>e[0]===st).map(e=>sec(e[1])).filter(Boolean);
const facSecs=f=>S.sections.filter(s=>s.fac===f);
const W={first:20,second:20,cw:20,final:40};
const total=m=>m?['first','second','cw','final'].reduce((a,k)=>a+(+m[k]||0),0):0;
// Jadara University letter grades for bachelor students (since 2020/2021).
const SCALE=[[95,'A+',4.2],[90,'A',4],[86,'A-',3.75],[81,'B+',3.5],[76,'B',3.25],[73,'B-',3],[69,'C+',2.75],[65,'C',2.5],[61,'C-',2.25],[57,'D+',2],[53,'D',1.75],[50,'D-',1.5],[0,'F',0.5]];
const letter=t=>SCALE.find(x=>t>=x[0])[1];
const pts=l=>(SCALE.find(x=>x[1]===l)||[0,0,0])[2];
function gradesOf(st){const list=(S.completed[st]||[]).map(([c,g])=>({code:c,grade:g,ch:3}));Object.entries(S.published).forEach(([sid,map])=>{if(map[st])list.push({code:sec(sid).course,grade:map[st],ch:crs(sec(sid).course).ch,cur:true})});return list}
function gpa(st){const g=gradesOf(st);const ch=g.reduce((a,x)=>a+x.ch,0);return ch?(g.reduce((a,x)=>a+pts(x.grade)*x.ch,0)/ch):0}
const fmtG=n=>n.toFixed(2);
function absences(st,sid){return S.attendance.filter(a=>a.sec===sid&&a.rec[st]==='A').length}
function absLimit(sid){const s=sec(sid);return Math.round(s.days.length*16*0.15)}
function balance(st){const f=S.fin[st];if(!f)return 0;const c=f.charges.reduce((a,x)=>a+x[1],0);const d=f.sch?Math.round(c*f.sch[1]/100):0;return c-d-f.pay.reduce((a,x)=>a+x[1],0)}
function notify(to,text){S.notif.unshift({to,text,date:ymd(0),read:false})}
function audit(action){S.audit.unshift([nowStr(),who().name,action])}
function who(){if(U.plat==='admin')return S.admins.find(a=>a.id===U.user)||S.admins[0];if(U.plat==='faculty')return fac(U.user);return stu(U.user)}
const myKey=()=>U.plat==='admin'?'A':U.plat==='faculty'?'F:'+U.user:'S:'+U.user;
const myNotif=()=>S.notif.filter(n=>n.to===myKey());
function ini(name){const n=String(name||'');if(typeof LANG!=='undefined'&&LANG==='ar'){const a=tr(n).replace(/^د\.\s*/,'').trim();return a[0]||''}return n.replace(/^Dr\.\s*/,'').split(' ').map(x=>x[0]||'').slice(0,2).join('')}
const person=(name,sub)=>{const n=String(name||'');const ini_=ini(n);return '<span class="person"><i data-noi18n>'+esc(ini_)+'</i><span><b>'+esc(n)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span></span>'};
const pill=(t,k)=>'<span class="pill '+(k||'')+'">'+esc(t)+'</span>';
function stPill(s){const m={Approved:'ok',Published:'ok','Ready for collection':'ok',Closed:'ok',Accepted:'ok',Submitted:'info','Under review':'warn',Pending:'warn','Pending adviser':'warn','Recommended by instructor':'warn','Dept approved':'info','Dean approved':'info',Rejected:'bad',Returned:'bad','Needs information':'warn','Not submitted':'',Graded:'ok',Late:'bad',Missing:'bad'};return pill(s,m[s]||'')}
function table(cols,rows,cls){return '<div class="scroll"><table class="'+(cls??'stack')+'"><thead><tr>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map(r=>'<tr>'+r.map((c,i)=>'<td data-l="'+esc(cols[i])+'">'+c+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+cols.length+'" class="empty">'+ico('inbox')+'<span>Nothing here yet.</span></td></tr>')+'</tbody></table></div>'}
const opts=(arr,sel)=>arr.map(o=>{const [v,l]=Array.isArray(o)?o:[o,o];return '<option value="'+esc(v)+'"'+(String(v)===String(sel)?' selected':'')+'>'+esc(l)+'</option>'}).join('');
const head=(t,sub,right)=>'<div class="ptitle"><div><h1>'+esc(t)+'</h1>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>'+(right||'')+'</div>';
const kpi=(v,l)=>'<div class="card"><div class="kpi">'+esc(v)+'</div><div>'+esc(l)+'</div></div>';
const bar=(p,c)=>'<div class="bar"><i style="width:'+Math.max(0,Math.min(100,p))+'%'+(c?';background:'+c:'')+'"></i></div>';
function qr(text,size){let h=0;for(const c of text)h=(h*31+c.charCodeAt(0))>>>0;const n=21,cell=(size||120)/n;let r='';const rnd=()=>{h^=h<<13;h>>>=0;h^=h>>17;h^=h<<5;h>>>=0;return h%100};for(let y=0;y<n;y++)for(let x=0;x<n;x++){const f=(x<7&&y<7)||(x>13&&y<7)||(x<7&&y>13);let on;if(f){const fx=x>13?x-14:x,fy=y>13?y-14:y;on=fx===0||fy===0||fx===6||fy===6||(fx>1&&fx<5&&fy>1&&fy<5)}else on=rnd()<48;if(on)r+='<rect x="'+(x*cell).toFixed(2)+'" y="'+(y*cell).toFixed(2)+'" width="'+cell.toFixed(2)+'" height="'+cell.toFixed(2)+'"/>'}return '<svg viewBox="0 0 '+(size||120)+' '+(size||120)+'" width="'+(size||120)+'" height="'+(size||120)+'" style="background:#fff;padding:6px;border-radius:8px;box-sizing:content-box" fill="#14161a" role="img" aria-label="QR code '+esc(text)+'">'+r+'</svg>'}
function toast(t){const e=$('toast');e.textContent=tr(String(t));e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,3200)}
function modal(html){$('mbody').innerHTML=html;translate($('mbody'));$('modal').hidden=false}
function closeModal(){$('modal').hidden=true;$('modal').classList.remove('cmdm')}
const ACT={},FORM={},CHG={};
const NAV={};const PLAT={
 admin:{name:'Administration',color:'#111',users:()=>S.admins.map(a=>[a.id,a.name+' — '+a.role])},
 faculty:{name:'Faculty',color:'#111',users:()=>S.faculty.map(f=>[f.id,f.name])},
 student:{name:'Student',color:'#111',users:()=>S.students.map(s=>[s.id,s.name+' ('+s.id+')'])}};
const ICON={mic:'<path d="M12 3a3 3 0 013 3v6a3 3 0 01-6 0V6a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v3"/>',search:'<path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4"/>',filter:'<path d="M4 5h16l-6 8v6l-4-2v-4z"/>',home:'<path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/>',book:'<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 21V5M8 7h7"/>',task:'<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h3"/>',bell:'<path d="M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4"/>',more:'<path d="M4 6h16M4 12h16M4 18h16"/>',chat:'<path d="M4 5h16v11H9l-5 4z"/>',chart:'<path d="M5 20V11M12 20V4M19 20v-7"/>',check:'<path d="M4 12l5 5L20 6"/>',
users:'<path d="M16 20v-1a4 4 0 00-4-4H6a4 4 0 00-4 4v1M9 11a4 4 0 100-8 4 4 0 000 8zM22 20v-1a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8"/>',cal:'<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>',clip:'<path d="M9 3h6v3H9zM7 4.5H5V21h14V4.5h-2M9 14l2 2 4-4"/>',pen:'<path d="M4 20h4L20 8l-4-4L4 16zM14 6l4 4"/>',shield:'<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6zM9 12l2 2 4-4"/>',lock:'<path d="M5 11h14v10H5zM8 11V8a4 4 0 018 0v3"/>',wallet:'<path d="M3 7h18v13H3zM3 7l13-4v4M16 13.5h2"/>',inbox:'<path d="M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5"/>',file:'<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',cap:'<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5M22 9v6"/>',brief:'<path d="M3 8h18v12H3zM9 8V5h6v3M3 13h18"/>',mega:'<path d="M3 10v4h4l9 5V5l-9 5zM19 9a4 4 0 010 6"/>',spark:'<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 3v4M17 5h4"/>',layers:'<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>',upload:'<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',table:'<path d="M3 4h18v16H3zM3 10h18M3 15h18M9 4v16"/>',qr:'<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM20 14v6h-3M14 20h0"/>',clock:'<path d="M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2"/>',compass:'<path d="M12 21a9 9 0 100-18 9 9 0 000 18zM15.5 8.5l-2 5-5 2 2-5z"/>',id:'<path d="M3 5h18v14H3zM8.5 12a2 2 0 100-4 2 2 0 000 4zM5.5 16c.5-1.7 1.5-2.5 3-2.5s2.5.8 3 2.5M14 9h4M14 13h4"/>',plus:'<path d="M4 4h16v16H4zM12 8v8M8 12h8"/>',route:'<path d="M6 21a2 2 0 100-4 2 2 0 000 4zM18 7a2 2 0 100-4 2 2 0 000 4zM6 17V9a4 4 0 014-4h6M18 7v8a4 4 0 01-4 4H8"/>',star:'<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4l-5.5 2.9 1-6.2L3 9.7l6.2-.9z"/>',xfile:'<path d="M6 3h8l4 4v14H6zM14 3v4h4M10 12l4 4M14 12l-4 4"/>',phone:'<path d="M8 2h8a1 1 0 011 1v18a1 1 0 01-1 1H8a1 1 0 01-1-1V3a1 1 0 011-1zM11 18h2"/>',exit:'<path d="M14 4h6v16h-6M10 8l-4 4 4 4M6 12h10"/>',monitor:'<path d="M3 4h18v12H3zM8 20h8M12 16v4"/>',grad:'<path d="M5 20V4h14v16zM9 8h6M9 12h6M9 16h2"/>',bank:'<path d="M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/>'};
const PICON={dash:'home',students:'users',structure:'book',timetable:'cal',registration:'clip',exams:'pen',grades:'shield',finance:'wallet',requests:'inbox',documents:'file',graduation:'cap',staff:'brief',announce:'mega',security:'lock',ai:'spark',notif:'bell',sections:'layers',content:'upload',assign:'task',grading:'check',gradebook:'table',attendance:'qr',excuses:'xfile',office:'clock',advising:'compass',messages:'chat',analytics:'chart',schedule:'cal',frequests:'inbox',profile:'id',register:'plus',courses:'book',plan:'route',services:'inbox',eval:'star'};
const ico=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+(ICON[k]||ICON.more)+'</svg>';
const PLATICO={admin:'bank',faculty:'brief',student:'cap'};

function render(){
 const app=$('app');
 if(!U.plat){app.innerHTML=loginView();translate(app);return}
 const P=PLAT[U.plat];
 const nav=NAV[U.plat];const item=nav.find(n=>n[0]===U.page)||nav[0];U.page=item[0];
 let body;try{body=item[2]()}catch(e){console.error(e);body='<div class="note">This screen hit an error: '+esc(e.message)+'</div>'}
 const nUnread=myNotif().filter(n=>!n.read).length;
 const me=who();
 const initials=ini(me.name);
 const sub=U.plat==='admin'?me.role:U.plat==='faculty'?me.rank+', '+me.dept:me.program+' · '+me.id;
 const tm=(()=>{const d=new Date();return d.getHours()+':'+String(d.getMinutes()).padStart(2,'0')})();
 if(U.mobile){
  const mk=nav.filter(n=>n[3]).slice(0,4);
  app.innerHTML='<div class="phonewrap"><div class="viewbar"><button class="ghost sm" data-act="toggleMobile">'+'Back to web portal</button><button class="ghost sm" data-act="logout">Switch platform</button>'+langBtn('ghost sm')+'<span class="small mute">'+esc(P.name)+' mobile app · '+esc(me.name)+'</span></div><div class="phone"><div class="sbar"><span>'+tm+'</span><span>5G <i></i></span></div><div class="mtop"><div class="brand"><i></i>JadarAI</div><button class="ib" data-act="go" data-p="notif" aria-label="Notifications">'+ico('bell')+(nUnread?'<span class="badge">'+nUnread+'</span>':'')+'</button></div><div class="content">'+body+'</div><nav class="mnav">'+mk.map(n=>'<button data-act="go" data-p="'+n[0]+'" class="'+(n[0]===U.page?'on':'')+'">'+ico(n[3])+esc(n[4]||n[1])+'</button>').join('')+'<button data-act="mmenu" class="'+(U.menu?'on':'')+'">'+ico('more')+'More</button></nav>'+(U.menu?'<div class="mmenu"><div class="row sp" style="margin-bottom:8px"><h2 style="margin:0">All services</h2><button class="ghost sm" data-act="mmenu">Close</button></div>'+nav.map(n=>'<button data-act="go" data-p="'+n[0]+'">'+ico(PICON[n[0]])+'<span>'+esc(n[1])+'</span></button>').join('')+'</div>':'')+'</div></div>';
 }else{
  app.innerHTML='<div class="shell"><aside class="side"><div class="brand"><i></i>JadarAI</div><div class="seg" role="tablist" aria-label="Platform">'+Object.keys(PLAT).map(k=>'<button data-act="plat" data-noi18n data-k="'+k+'" class="'+(k===U.plat?'on':'')+'">'+(LANG==='ar'?{admin:'الإدارة',faculty:'المدرّس',student:'الطالب'}[k]:(k==='admin'?'Admin':PLAT[k].name))+'</button>').join('')+'</div><select class="navsel" data-chg="navsel" aria-label="Go to">'+opts(nav.map(n=>[n[0],n[1]]),U.page)+'</select><button class="sbtn" data-act="cmdk">'+ico('search')+'<span>Search</span><kbd data-noi18n>Ctrl K</kbd></button>'+navGroups(nav).map(([g,items])=>'<div class="slab">'+esc(g)+'</div>'+items.map(n=>'<button data-act="go" data-p="'+n[0]+'" class="'+(n[0]===U.page?'on':'')+'">'+ico(PICON[n[0]])+'<span>'+esc(n[1])+'</span>'+(n[5]&&n[5]()?'<span class="badge">'+n[5]()+'</span>':'')+'</button>').join('')).join('')+'<div class="sfoot"><div class="av" data-noi18n>'+esc(initials)+'</div><div><b>'+esc(me.name)+'</b><span>'+esc(sub)+'</span></div></div></aside><div class="main"><div class="top"><div class="crumb">'+esc(P.name)+' / <b>'+esc(item[1])+'</b></div><div class="tools"><div class="whobox"><div class="av" data-noi18n>'+esc(initials)+'</div><select data-chg="switchUser" aria-label="Signed in as" title="'+esc(sub)+'">'+opts(P.users(),U.user)+'</select></div>'+langBtn()+'<button class="ib" data-act="go" data-p="notif" aria-label="Notifications" title="Notifications">'+ico('bell')+(nUnread?'<span class="badge">'+nUnread+'</span>':'')+'</button><button class="ib" data-act="toggleMobile" aria-label="Mobile app view" title="Mobile app view">'+ico('phone')+'</button><button class="ib" data-act="logout" aria-label="Back to start" title="Back to start">'+ico('exit')+'</button></div></div><div class="content">'+body+'</div></div></div>';
 }
 translate(app);
 if(U.page==='notif'){myNotif().forEach(n=>n.read=true);save()}
}
const GROUPS={
 admin:[['Assistant',['ai']],['Overview',['dash','notif']],['Academic affairs',['students','structure','timetable','registration','exams','grades','graduation']],['Finance & services',['finance','requests','documents']],['Administration',['staff','announce','security']]],
 faculty:[['Assistant',['ai']],['Overview',['dash','schedule','notif','frequests']],['Teaching',['sections','content','assign','grading','gradebook','attendance','excuses']],['Students',['advising','office','messages','analytics']]],
 student:[['Assistant',['ai']],['Overview',['dash','profile','notif']],['Study',['register','timetable','courses','assign','grades','attendance','plan']],['Services',['finance','services','office','eval']]]};
function navGroups(nav){const g=GROUPS[U.plat];if(!g)return [['',nav]];const used=new Set();const out=g.map(([l,ks])=>[l,ks.map(k=>nav.find(n=>n[0]===k)).filter(Boolean)]).filter(x=>x[1].length);out.forEach(x=>x[1].forEach(n=>used.add(n[0])));const rest=nav.filter(n=>!used.has(n[0]));if(rest.length)out.push(['More',rest]);return out}
const cnorm=x=>String(x??'').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي');
function cmdItems(q){q=cnorm(q||'').trim();const nav=NAV[U.plat];const it=nav.map(n=>({t:tr(n[1]),s:tr('Page'),a:'go',d:'data-p="'+n[0]+'"',i:PICON[n[0]]}));
 if(U.plat==='admin'){S.students.forEach(s=>it.push({t:tr(s.name)+' · '+s.id,s:tr('Student file'),a:'stFile',d:'data-id="'+s.id+'"',i:'users'}));}
 if(U.plat!=='student'){S.courses.forEach(c=>it.push({t:c.code+' '+tr(c.name),s:tr('Course'),a:'go',d:'data-p="'+(U.plat==='admin'?'structure':'sections')+'"',i:'book'}))}
 else{secsOf(U.user).forEach(x=>{const c=crs(x.code);it.push({t:c.code+' '+tr(c.name),s:tr('My course'),a:'go',d:'data-p="courses"',i:'book'})})}
 return it.filter(x=>!q||cnorm(x.t+' '+x.s+' '+x.d).includes(q)).slice(0,9)}
function cmdList(q){return cmdItems(q).map(x=>'<button class="cmdi" data-act="cmdGo" data-a="'+x.a+'" '+x.d+'>'+ico(x.i)+'<span data-noi18n>'+esc(x.t)+'</span><small data-noi18n>'+esc(x.s)+'</small></button>').join('')||'<p class="mute small" style="padding:12px">'+esc(tr('No results.'))+'</p>'}
ACT.cmdk=()=>{modal('<div class="cmd"><input id="cmdq" placeholder="Search pages, students, courses…" autocomplete="off"><div id="cmdr">'+cmdList('')+'</div><p class="small mute" style="margin:8px 4px 0">Enter to open · Esc to close</p></div>');$('modal').classList.add('cmdm');const i=$('cmdq');i.focus();i.oninput=()=>{$('cmdr').innerHTML=cmdList(i.value)};i.onkeydown=e=>{if(e.key==='Enter'){const b=document.querySelector('#cmdr .cmdi');if(b)b.click()}}};
ACT.cmdGo=d=>{closeModal();if(d.a==='go')go(d.p);else ACT[d.a](d)};
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&U.plat){e.preventDefault();ACT.cmdk()}if(e.key==='Escape'&&!$('modal').hidden)closeModal()});
function go(p){U.page=p;U.menu=false;render();const c=document.querySelector('.content');if(c)c.scrollTop=0;window.scrollTo(0,0);snap()}
function snap(){try{window.claude?.hot?.snapshot(()=>({plat:U.plat,user:U.user,page:U.page,mobile:U.mobile}))}catch(e){}}

function loginView(){
 const card=(k,desc,items)=>{const P=PLAT[k];return '<div class="lcard"><div class="ltop">'+ico(PLATICO[k])+'<h2>'+P.name+'</h2><p>'+desc+'</p></div><ul>'+items.map(i=>'<li>'+i+'</li>').join('')+'</ul><label style="margin:0">Demo account<select id="u-'+k+'">'+opts(P.users())+'</select></label><div class="row"><button style="flex:1" data-act="enter" data-k="'+k+'">Open web portal</button><button class="ghost" style="flex:1" data-act="enter" data-k="'+k+'" data-m="1">Mobile app</button></div></div>'};
 const hero='<div class="hero" aria-hidden="true"><div class="win"><div class="wbar"><i></i><i></i><i></i><span>JadarAI</span></div><div class="wbody"><div class="wside"><b>JadarAI</b><span class="on">Dashboard</span><span>Students</span><span>Sections</span><span>Registration</span><span>Grade approval</span><span>Finance</span><span>Requests</span></div><div class="wmain"><h4>University dashboard</h4><div class="wk"><div><b>1,284</b>Students</div><div><b>87%</b>Attendance</div><div><b>3</b>Grades to approve</div></div><div class="wl"><div>AI for Robotics<i style="--w:82%"></i></div><div>Computer Vision<i style="--w:64%"></i></div><div>Robot Kinematics<i style="--w:71%"></i></div><div>Machine Learning<i style="--w:90%"></i></div><div>Robot Path Planning<i style="--w:45%"></i></div></div></div></div></div><div class="ph"><div><h5>Hello, Lina</h5><div class="c"><b>3.75</b>Cumulative GPA</div><div class="c"><b>2</b>Assignments due</div><div class="c k"><b>Homework 2: A*</b>Due Monday</div></div></div></div>';
 return '<div class="login"><header class="lhead"><div class="lin"><div class="ltxt"><div class="lbar"><div class="logo"><i></i>Jadara University</div>'+langBtn('lang dark')+'</div><h1>JadarAI</h1><p>Three connected university platforms, each with a web portal and a mobile app, sharing one data layer and one bilingual AI assistant.</p><div class="flow"><div><b>Administration</b>opens sections, approves grades</div><div><b>Faculty</b>teaches, publishes, grades</div><div><b>Students</b>register, learn, submit, request</div></div></div>'+hero+'</div></header><main class="lcards">'+
 card('admin','Registrar, deans, department heads, finance, exams, student affairs',['Dashboard and AI reports','Student records and admission','Courses, study plans, timetable and rooms','Registration windows and overrides','Exams and make-up approvals','Grade approval chain','Finance, holds, scholarships','Requests, documents with QR, graduation audit','Staff, announcements, roles and audit log'])+
 card('faculty','Instructors, lab supervisors and academic advisers',['My sections and class lists','Publish content with AI drafts','Assignments and deadlines','Submissions and AI-assisted grading','Gradebook with CSV validation','Attendance with live QR','Excuses, make-ups, office hours, advising','Analytics, schedule, messages, leave'])+
 card('student','Undergraduate students',['Dashboard and digital ID','Registration with prerequisite and clash checks','Timetable and exams','Courses with AI summaries and practice','Assignment submission with receipt','Grades, GPA calculator, attendance','Study plan, finance and payments','Services, office hours, course evaluation'])+
 '</main><section class="tryit"><div class="card"><div><h2>Try the linked flow</h2><p class="small mute" style="margin:0 0 14px">One assignment travels through all three platforms in about two minutes.</p><button class="ghost sm" data-act="reset">Reset sample data</button><p class="small mute">All people and records are fictional sample data, saved in this browser only.</p></div><ol><li><b>Faculty</b> (Dr. Omar Khalil): Assignments, create one for RAI301-1.</li><li><b>Student</b> (Lina Al-Masri): the notification arrives; submit a file and get a receipt.</li><li><b>Faculty</b>: Grading, mark and release; Gradebook, submit final grades.</li><li><b>Administration</b>: Grade approval by department head, dean, then Registrar.</li><li><b>Student</b>: Grades shows the final grade and updated GPA.</li></ol></div></section><footer class="lfoot"><div>JadarAI, graduation project, Department of Robotics and Artificial Intelligence, Jadara University. Team: Abdulrahman Samir Al-Salem (202220408), Qusai Kamal Haddad (202311212), Mohammad Hani Al-Hajji (202310140). Supervisor: Dr. Omran Al-Jarrah.</div></footer></div>'
}

ACT.enter=d=>{U.plat=d.k;U.user=$('u-'+d.k).value;U.page='ai';U.mobile=!!d.m;U.menu=false;render();window.scrollTo(0,0);snap()};
ACT.plat=d=>{U.plat=d.k;U.user=PLAT[d.k].users()[0][0];U.page='ai';U.chat={};render();window.scrollTo(0,0);snap()};
ACT.lang=()=>setLang(LANG==='ar'?'en':'ar');
ACT.logout=()=>{U.plat=null;U.mobile=false;render();snap()};
ACT.go=d=>go(d.p);
ACT.toggleMobile=()=>{U.mobile=!U.mobile;U.menu=false;render();snap()};
ACT.mmenu=()=>{U.menu=!U.menu;render()};
ACT.closeModal=closeModal;
ACT.reset=()=>{S=seed();save();U.chat={};toast('Sample data restored.');render()};
ACT.tab=d=>{U.sel[d.g]=d.v;render()};
CHG.switchUser=el=>{U.user=el.value;U.chat={};render();snap()};
CHG.navsel=el=>go(el.value);
CHG.sel=el=>{U.sel[el.dataset.g]=el.value;render()};

document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;if(b.dataset.act==='closeModal'||e.target.id==='modal'){closeModal();return}const f=ACT[b.dataset.act];if(f){e.preventDefault();f(b.dataset,b)}});
document.addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});
document.addEventListener('submit',e=>{const f=e.target.closest('[data-form]');if(!f)return;e.preventDefault();const fn=FORM[f.dataset.form];if(!fn)return;const data=Object.fromEntries(new FormData(f));fn(data,f)});
document.addEventListener('change',e=>{const el=e.target.closest('[data-chg]');if(el&&CHG[el.dataset.chg])CHG[el.dataset.chg](el)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document,{childList:true,subtree:true});

// Notifications page (shared)
function notifView(){const n=myNotif();return head('Notifications',n.length+' notifications')+'<div class="card list">'+(n.length?n.map(x=>'<div><div>'+esc(x.text)+'</div><div class="small mute">'+esc(x.date)+'</div></div>').join(''):'<div class="mute">No notifications.</div>')+'</div>'}

// AI assistant (shared). Uses the language model through the page's sample capability when available; otherwise a local rule-based answer.
let SAMPLE=null;
(async()=>{try{SAMPLE=await window.claude?.use?.('sample')}catch(e){SAMPLE=null}})();
function chatView(title,sub,chips){
 const h=U.chat[U.plat+U.user]||(U.chat[U.plat+U.user]=[{r:'b',t:'Hello '+who().name.split(' ').slice(0,2).join(' ')+'. Ask me anything about your '+(U.plat==='student'?'courses, deadlines, grades, fees or university procedures':U.plat==='faculty'?'sections, students, submissions or grading':'university data, requests and reports')+', in Arabic or English.'}]);
 return head(title,sub)+'<div class="card"><div class="chat" id="chatbox">'+h.map((m,i)=>'<div class="msg '+m.r+'">'+esc(i===0?tr(m.t):m.t)+'</div>').join('')+'</div><div class="chips" style="margin:12px 0">'+chips.map(c=>'<button data-act="ask" data-q="'+esc(c)+'">'+esc(c)+'</button>').join('')+'</div><form data-form="ask" class="row"><input name="q" id="askq" placeholder="Type a question or a task… (Arabic or English)" autocomplete="off" style="flex:1 1 200px"><button>Send</button></form><p class="small mute" style="margin:8px 0 0">'+(SAMPLE?'Answers come from the AI using only your own data shown in this platform.':'Offline demo answers; live AI answers appear when the AI service is connected.')+'</p></div>'}
ACT.ask=d=>ask(SAMPLE&&LANG==='ar'?tr(d.q):d.q);FORM.ask=d=>{if(d.q.trim())ask(d.q.trim())};
async function ask(q){
 const k=U.plat+U.user;const h=U.chat[k];h.push({r:'u',t:q});const ph={r:'b',t:'Thinking…'};h.push(ph);render();scrollChat();
 const ctx=AICTX[U.plat]();
 if(SAMPLE){try{const r=await SAMPLE('You are JadarAI, the bilingual university assistant inside the '+PLAT[U.plat].name+' platform of a university system. '+(LANG==='ar'?'The interface is in Arabic: answer in Arabic (Jordanian-friendly Modern Standard Arabic), keeping English technical terms and course codes.':'Answer in the language of the question (Arabic or English; keep English technical terms).')+' Be concise and specific, use only the data below, and say when something is not in it. If the user asks you to perform an action (submit, publish, approve), explain the exact steps in this platform and that a confirmation screen will appear; do not claim it is done.\n\nToday: '+ymd(0)+' ('+today()+').\nUser data (JSON):\n'+JSON.stringify(ctx)+'\n\nQuestion: '+q,{modelTier:'quick',onText:({text})=>{ph.t=text;const el=document.querySelector('#chatbox .msg:last-child');if(el)el.textContent=text}});ph.t=r.text}catch(e){ph.t=localAnswer(q,ctx)}}
 else ph.t=localAnswer(q,ctx);
 render();scrollChat();
}
function scrollChat(){const c=$('chatbox');if(c)c.scrollTop=c.scrollHeight;const i=$('askq');if(i)i.focus()}
const AICTX={};const LOCAL={};
function localAnswer(q,ctx){const f=LOCAL[U.plat];return (f&&f(q.toLowerCase(),ctx))||'In the full system I would answer this with live data. In this offline demo I can answer questions about today, deadlines, grades, attendance, fees and requests. Try one of the suggestions.'}
