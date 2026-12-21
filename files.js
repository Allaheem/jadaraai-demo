// Attachments in the assistant chat (images and files), and files the assistant creates and edits.
// Uploads are kept in "My files"; creating or editing a file is an action, so it needs confirmation like any other.

U.att=[];
const FMAX=2*1024*1024;
const owner=()=>U.plat+':'+U.user;
const myFiles=()=>(S.files||(S.files=[])).filter(f=>f.owner===owner());
const fsize=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':n>=1024?Math.round(n/1024)+' KB':n+' B';
const isText=n=>/\.(txt|csv|md|json|html?|doc)$/i.test(n);
const fext=n=>(n.match(/\.([a-z0-9]+)$/i)||[])[1]?.toLowerCase()||'';
ICON.clip='<path d="M20 11l-8.5 8.5a5 5 0 01-7-7L13 4a3.5 3.5 0 015 5l-8.5 8.5a2 2 0 01-3-3L14 7"/>';
ICON.img='<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4"/><circle cx="15" cy="9" r="1.5"/>';
ICON.dl='<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>';

// ---------- picking files ----------
function thumb(file){return new Promise(res=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,320/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);res({src:c.toDataURL('image/jpeg',.8),w:im.width,h:im.height})};im.onerror=()=>res(null);im.src=r.result};r.onerror=()=>res(null);r.readAsDataURL(file)})}
function readText(file){return new Promise(res=>{const r=new FileReader();r.onload=()=>res(String(r.result));r.onerror=()=>res('');r.readAsText(file)})}
CHG.attach=async el=>{const list=Array.from(el.files||[]);el.value='';
 for(const f of list){if(f.size>FMAX*5){toast(tr('File is too large (max 10 MB)')+': '+f.name);continue}
  const a={id:uid('A'),name:f.name,size:f.size,type:f.type||'',img:/^image\//.test(f.type)};
  if(a.img){const t=await thumb(f);if(t){a.src=t.src;a.w=t.w;a.h=t.h}}
  else if(isText(f.name)&&f.size<FMAX)a.text=await readText(f);
  U.att.push(a)}
 drawAtt()};
function drawAtt(){const b=$('attrow');if(!b)return;b.innerHTML=U.att.map((a,i)=>'<span class="attc">'+(a.src?'<img src="'+a.src+'" alt="">':ico('file'))+'<span>'+esc(a.name)+'</span><button type="button" class="ib" data-act="unatt" data-i="'+i+'" aria-label="Remove">×</button></span>').join('');b.hidden=!U.att.length;translate(b)}
ACT.unatt=d=>{U.att.splice(+d.i,1);drawAtt()};
ACT.pick=d=>{const i=$('attin');if(i){i.accept=d.k==='img'?'image/*':'';i.click()}};

// Uploaded files go to "My files" so they can be attached to requests or edited later.
function keepUploads(att){att.forEach(a=>{if(myFiles().some(f=>f.aid===a.id))return;S.files.unshift({id:uid('F'),aid:a.id,owner:owner(),name:a.name,size:a.size,img:!!a.img,src:a.src||null,text:a.text??null,ver:1,hist:[],date:nowStr(),by:'upload'})});save()}

// ---------- message rendering ----------
function attHtml(list){return '<div class="matt">'+list.map(a=>a.src?'<img src="'+a.src+'" alt="'+esc(a.name)+'" title="'+esc(a.name)+'">':'<span class="attc">'+ico('file')+'<span>'+esc(a.name)+'</span><small>'+fsize(a.size)+'</small></span>').join('')+'</div>'}
function msgHtml(m,i){if(m.r==='a')return actCard(m,i);return '<div class="msg '+m.r+'">'+(m.att&&m.att.length?attHtml(m.att):'')+(m.t?esc(i===0?tr(m.t):m.t):'')+(m.fid?fileChip(m.fid):'')+'</div>'}
function fileChip(id){const f=(S.files||[]).find(x=>x.id===id);if(!f)return '';return '<div class="fchip">'+ico('file')+'<span><b>'+esc(f.name)+'</b><small>v'+f.ver+' · '+fsize(f.text?f.text.length:f.size||0)+'</small></span><button type="button" class="ghost sm" data-act="fdl" data-id="'+f.id+'">'+ico('dl')+esc(tr('Download'))+'</button></div>'}

// ---------- download ----------
const MIME={csv:'text/csv',txt:'text/plain',md:'text/markdown',doc:'application/msword',html:'text/html',json:'application/json'};
ACT.fdl=d=>{const f=(S.files||[]).find(x=>x.id===d.id);if(!f)return;let blob;
 if(f.text!=null){const e=fext(f.name);blob=new Blob([(e==='csv'?'\ufeff':'')+(e==='doc'?docWrap(f.name,f.text):f.text)],{type:(MIME[e]||'text/plain')+';charset=utf-8'})}
 else if(f.src){const b=atob(f.src.split(',')[1]);const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);blob=new Blob([u],{type:'image/jpeg'})}
 else{toast(tr('Only the file name is kept in this demo'));return}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=f.name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)};
function docWrap(name,text){const rtl=/[\u0600-\u06FF]/.test(text);return '<html><head><meta charset="utf-8"><title>'+esc(name)+'</title></head><body dir="'+(rtl?'rtl':'ltr')+'" style="font-family:Arial;font-size:12pt">'+text.split('\n').map(l=>l.startsWith('# ')?'<h1>'+esc(l.slice(2))+'</h1>':l.startsWith('## ')?'<h2>'+esc(l.slice(3))+'</h2>':l.startsWith('- ')?'<li>'+esc(l.slice(2))+'</li>':'<p>'+esc(l)+'</p>').join('')+'</body></html>'}

// ---------- content generators (used when the AI service is not connected) ----------
const L_=()=>LANG==='ar';
const csv=rows=>rows.map(r=>r.map(c=>{c=String(c??'');return /[",\n]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c}).join(',')).join('\n');
const tn=x=>L_()?(tr(x)||x).trim():x;
const nm=x=>L_()&&typeof arOf==='function'&&arOf(x)?arOf(x):x;
function genFile(kind,a){const T=tn;
 if(U.plat==='admin'){
  const list=S.students.filter(s=>kind==='grad'?remainingCH(s.id)<=9&&!['Graduated','Dismissed','Withdrawn'].includes(s.status):kind==='prob'?gpa(s.id)<2:kind==='bal'?balance(s.id)>0:true);
  if(kind==='letter')return {fmt:'doc',name:a.name||(L_()?'كتاب رسمي':'Official letter'),text:'# '+(a.title||T('Official letter'))+'\n'+T('Jadara University')+' · '+ymd(0)+'\n\n'+(a.body||T('To whom it may concern,'))+'\n\n'+who().name+'\n'+tn(who().role||'')};
  return {fmt:'csv',name:a.name||({grad:L_()?'الخريجين المتوقعين':'Expected graduates',prob:L_()?'الطلاب تحت الإنذار':'Students on probation',bal:L_()?'الأرصدة المستحقة':'Outstanding balances'}[kind]||(L_()?'قائمة الطلاب':'Students')),text:csv([[T('Student ID'),T('Name'),T('Program'),T('Status'),'GPA',T('Remaining hours'),T('Balance (JD)')]].concat(list.map(s=>[s.id,nm(s.name),tn(s.program),tn(s.status),fmtG(gpa(s.id)),remainingCH(s.id),balance(s.id)])))}}
 if(U.plat==='faculty'){const x=(a.section&&fSec(a.section,mySecs()))||mySecs()[0];if(!x)return null;
  if(kind==='quiz')return {fmt:'doc',name:a.name||(L_()?'أسئلة '+nm(crs(x.course).name):'Quiz '+x.course),text:'# '+(L_()?'اختبار قصير':'Quiz')+': '+nm(crs(x.course).name)+' ('+secShort(x.id)+')\n'+(L_()?'العلامة: 10':'Marks: 10')+'\n\n'+[1,2,3,4,5].map(n=>'- '+(L_()?'سؤال ':'Question ')+n+': '+(a.topic||crs(x.course).name)).join('\n')};
  if(kind==='att')return {fmt:'csv',name:a.name||(L_()?'غياب '+secShort(x.id):'Attendance '+secShort(x.id)),text:csv([[T('Student ID'),T('Name'),T('Absences'),T('Limit')]].concat(studentsIn(x.id).map(s=>[s.id,nm(s.name),absences(s.id,x.id),absLimit(x.id)])))};
  const m=S.marks[x.id]||{};return {fmt:'csv',name:a.name||(L_()?'علامات '+secShort(x.id):'Marks '+secShort(x.id)),text:csv([[T('Student ID'),T('Name'),T('First exam'),T('Second exam'),T('Coursework'),T('Final')]].concat(studentsIn(x.id).map(s=>{const r=m[s.id]||{};return [s.id,nm(s.name),r.first??'',r.second??'',r.cw??'',r.final??'']})))}}
 const s=me();
 if(kind==='sched')return {fmt:'doc',name:a.name||(L_()?'جدولي':'My timetable'),text:'# '+(L_()?'جدولي الدراسي':'My timetable')+'\n'+nm(s.name)+' · '+s.id+'\n\n'+mySecsS().map(x=>'- '+x.course+' '+nm(crs(x.course).name)+': '+x.days.map(tn).join('/')+' '+x.time+', '+x.room).join('\n')};
 if(kind==='plan')return {fmt:'doc',name:a.name||(L_()?'خطة دراسة':'Study plan'),text:'# '+(L_()?'خطة دراسة للأسبوع':'Weekly study plan')+'\n\n'+mySecsS().map(x=>'- '+nm(crs(x.course).name)+': '+(L_()?'ساعتين مراجعة + حل واجب':'2 hours review + homework')).join('\n')+'\n'+myAsg().filter(z=>z.due>=ymd(0)).map(z=>'- '+(L_()?'تسليم ':'Due ')+nm(z.title)+': '+z.due).join('\n')};
 return {fmt:'csv',name:a.name||(L_()?'علاماتي':'My grades'),text:csv([[T('Course'),T('Name'),T('Credit hours'),T('Grade')]].concat(gradesOf(s.id).map(g=>[g.code||g.course||'',nm((crs(g.code||g.course)||{}).name||''),g.ch,g.grade])))}}
function kindOf(q){const t=String(q||'').toLowerCase();const A=re=>re.test(t);
 if(U.plat==='admin')return A(/letter|كتاب|خطاب/)?'letter':A(/graduat|خريج|تخرج/)?'grad':A(/probation|انذار|إنذار/)?'prob':A(/balance|رصيد|ارصدة|أرصدة|مالي/)?'bal':'all';
 if(U.plat==='faculty')return A(/quiz|question|اسئلة|أسئلة|امتحان قصير|كويز/)?'quiz':A(/attend|غياب|حضور/)?'att':'marks';
 return A(/schedule|timetable|جدول/)?'sched':A(/plan|خطة|دراسة/)?'plan':'grades'}
const preview=t=>String(t||'').split('\n').filter(Boolean).slice(0,3).join(' | ').slice(0,180);

// Applies a change to a file's text. Returns {text, what} or {err}.
function applyEdit(f,ch,given){if(given!=null)return {text:String(given),what:ch||'Rewritten'};const q=String(ch||'');const e=fext(f.name);
 let m=q.match(/(?:rename|سم[ّ]?ي|غي[ّ]?ر اسم\S*)\s+(?:it\s+|to\s+|ل\S*\s+)?["“]?([^"”]+?)["”]?$/i);if(m)return {name:m[1].trim()+(fext(m[1])?'':'.'+e),text:f.text,what:'Renamed'};
 m=q.match(/(?:replace|استبدل|بدّل|بدل)\s+["“]?(.+?)["”]?\s+(?:with|ب|بـ)\s*["“]?(.+?)["”]?$/i);if(m){if(!f.text.includes(m[1]))return {err:'Text not found in the file: '+m[1]};return {text:f.text.split(m[1]).join(m[2]),what:'Replaced'}}
 if(e==='csv'){const rows=f.text.split('\n').map(r=>r.split(','));
  m=q.match(/(?:remove|delete|احذف|شيل)\s+(?:the\s+)?(?:column\s+|عمود\s+)?["“]?(.+?)["”]?$/i);if(m){const k=rows[0].findIndex(c=>norm(c).includes(norm(m[1]))||norm(m[1]).includes(norm(c)));if(k<0)return {err:'Column not found: '+m[1]};return {text:rows.map(r=>r.filter((_,i)=>i!==k).join(',')).join('\n'),what:'Column removed'}}
  m=q.match(/(?:sort|رتب|رتّب)\s+(?:by\s+|حسب\s+)?["“]?(.+?)["”]?$/i);if(m){const k=rows[0].findIndex(c=>norm(c).includes(norm(m[1]))||norm(m[1]).includes(norm(c)));if(k<0)return {err:'Column not found: '+m[1]};const body=rows.slice(1).sort((x,y)=>isNaN(+x[k])?String(x[k]).localeCompare(y[k]):(+y[k])-(+x[k]));return {text:[rows[0]].concat(body).map(r=>r.join(',')).join('\n'),what:'Sorted'}}
  m=q.match(/(?:add|اضف|أضف|زيد|ضيف)\s+(?:a\s+)?(?:column\s+|عمود\s+)?["“]?(.+?)["”]?$/i);if(m){const col=m[1].trim();const id=rows[0][0];const val=r=>{const s=stu(r[0]);if(!s)return '';const c=norm(col);return /gpa|معدل/.test(c)?fmtG(gpa(s.id)):/balance|رصيد/.test(c)?balance(s.id):/status|حال/.test(c)?tn(s.status):/level|مستوى/.test(c)?s.level:''};return {text:rows.map((r,i)=>r.concat(i?val(r):col).join(',')).join('\n'),what:'Column added'}}}
 m=q.match(/(?:add|append|اضف|أضف|زيد|ضيف|اكتب)\s+(.+)$/i);if(m)return {text:f.text.replace(/\s*$/,'')+'\n'+m[1].trim(),what:'Text added'};
 return {err:'Tell me what to change: add, remove, replace, sort or rename'}}

// ---------- tools ----------
const FILETOOLS=[
 {n:'create_file',l:'Create a file',d:'Create a new file and save it to My files. format: csv (opens in Excel) or doc (opens in Word). kind picks the built-in content when no content is given: admin grad|prob|bal|all|letter, faculty marks|att|quiz, student grades|sched|plan. If you write the content yourself, put it in content (CSV rows, or text lines with # headings and - bullets).',a:'{name?, kind?, format?, content?, title?, body?, section?, topic?}',ok:()=>true,
  prep(a){let g;if(a.content){g={fmt:/csv|excel|xls/i.test(a.format||'')?'csv':'doc',name:a.name||'File',text:String(a.content)}}else g=genFile(a.kind||'all',a);if(!g)return {err:'Nothing to put in the file'};
   const name=g.name.replace(/[\\/:*?"<>|]/g,'-')+(fext(g.name)?'':'.'+g.fmt);const n=g.text.split('\n').length;
   return {a:{name,text:g.text},err:myFiles().some(f=>f.name===name)?'A file with this name already exists. Ask me to edit it instead.':null,rows:[['File',name],['Format',g.fmt==='csv'?'CSV (Excel)':'Document (Word)'],['Contents',(g.fmt==='csv'?(n-1)+' '+tn('rows'):n+' '+tn('lines'))],['Preview',preview(g.text)],['Saved to','My files']]}},
  run(a){const f={id:uid('F'),owner:owner(),name:a.name,size:a.text.length,text:a.text,ver:1,hist:[],date:nowStr(),by:'AI'};S.files.unshift(f);audit('AI agent: created file '+a.name);LASTF=f.id;return tn('File created')+': '+a.name}},
 {n:'edit_file',l:'Edit a file',d:'Edit one of my files (uploaded or created). change says what to do: add a column, remove a column, sort by a column, add text, replace A with B, or rename. If you rewrite the file yourself, put the full new content in content.',a:'{file (name), change, content?}',ok:()=>true,
  prep(a){const f=findBy(myFiles(),a.file,['name'])||(!a.file&&myFiles().find(x=>x.text!=null));if(!f)return {err:'File not found in My files'+(a.file?': '+a.file:'')};if(f.text==null)return {err:'This file type cannot be edited here (only text, CSV and documents)'};
   const r=applyEdit(f,a.change,a.content);if(r.err)return {err:r.err,rows:[['File',f.name],['Change',a.change||'—']]};
   return {a:{id:f.id,text:r.text,name:r.name||f.name},rows:[['File',f.name+(r.name?' → '+r.name:'')],['Change',(a.change||r.what)],['Version','v'+f.ver+' → v'+(f.ver+1)],['After',preview(r.text)],['Undo','The previous version is kept']]}},
  run(a){const f=S.files.find(x=>x.id===a.id);f.hist.push({ver:f.ver,name:f.name,text:f.text,date:f.date});f.ver++;f.text=a.text;f.name=a.name;f.size=a.text.length;f.date=nowStr();audit('AI agent: edited file '+f.name+' (v'+f.ver+')');LASTF=f.id;return tn('File updated')+': '+f.name+' v'+f.ver}}];
let LASTF=null;
TOOLS.student.push(
 {n:'submit_with_file',l:'Submit an assignment',d:'Submit an attached file for one of my assignments.',a:'{assignment, file}',ok:()=>true,
  prep(a){const list=myAsg().filter(z=>!mySub(z.id));const x=findBy(list,a.assignment,['title','id'])||list.filter(z=>z.due>=ymd(0)).sort((p,q)=>p.due<q.due?-1:1)[0];if(!x)return {err:'No open assignment found'};const f=findBy(myFiles(),a.file,['name'])||myFiles()[0];if(!f)return {err:'Attach the file first'};
   return {a:{aid:x.id,file:f.name},err:x.due<ymd(0)?'The deadline has passed':null,rows:[['Assignment',x.title],['Course',secName(x.sec)],['Due',x.due],['File',f.name]]}},
  run(a){const r='RCPT-'+Math.random().toString(36).slice(2,7).toUpperCase();S.submissions.push({id:uid('U'),aid:a.aid,sid:U.user,file:a.file,time:nowStr(),receipt:r,score:null,feedback:''});notify('F:'+sec(asg(a.aid).sec).fac,me().name+' submitted '+asg(a.aid).title+'.');audit('AI agent: submitted '+a.file);return tn('Submitted')+' · '+r}});
TOOLS.faculty.push(
 {n:'publish_material',l:'Publish course material',d:'Publish an attached file (slides, PDF, image) as material in one of my sections.',a:'{section, file, title?, week?}',ok:()=>true,
  prep(a){const x=fSec(a.section,mySecs())||mySecs()[0];if(!x)return {err:'You have no sections'};const f=findBy(myFiles(),a.file,['name'])||myFiles()[0];if(!f)return {err:'Attach the file first'};const t=a.title||f.name.replace(/\.[^.]+$/,'');
   return {a:{sec:x.id,title:t,file:f.name,week:+a.week||Math.max(1,...S.materials.filter(m=>m.sec===x.id).map(m=>m.week))},rows:[['Section',secName(x.id)],['Title',t],['File',f.name],['Students notified',String(studentsIn(x.id).length)]]}},
  run(a){S.materials.unshift({id:uid('M'),sec:a.sec,title:a.title,type:'Lecture',week:a.week,date:ymd(0),file:a.file});studentsIn(a.sec).forEach(st=>notify('S:'+st.id,'New material in '+secShort(a.sec)+': '+a.title+'.'));audit('AI agent: published '+a.file);return 'Published'}});
['admin','faculty','student'].forEach(p=>TOOLS[p].push(...FILETOOLS));

// Excuses sent by the assistant carry the attached file.
{const t=TOOLS.student.find(x=>x.n==='submit_excuse');const p0=t.prep,r0=t.run;t.prep=a=>{const r=p0(a);const f=U._att&&U._att[0];if(f&&r.a){r.a.file=f.name;r.rows.push(['Attachment',f.name])}return r};
 t.run=a=>{const out=r0(a);if(a.file&&S.excuses[0])S.excuses[0].file=a.file;return out}}

// ---------- planner hooks ----------
const _localPlan=localPlan;
localPlan=function(q){const att=U._att||[];const t=q.toLowerCase(),A=re=>re.test(t)||re.test(q);const f=att[0];
 // edit a file
 if(A(/(edit|change|update|modify|rename|عدّل|عدل|غيّر|غير|حدّث|حدث|سمّي|سمي)/)&&(A(/file|ملف|\.csv|\.doc|\.txt/)||myFiles().some(x=>q.includes(x.name.replace(/\.[^.]+$/,''))))){
  const fl=myFiles().find(x=>q.includes(x.name)||q.includes(x.name.replace(/\.[^.]+$/,'')))||(f&&myFiles().find(x=>x.aid===f.id))||myFiles().find(x=>x.text!=null);
  const ch=q.replace(/^.*?(?:file|ملف)\S*\s*/i,'').replace(fl?fl.name:'@@','').replace(fl?fl.name.replace(/\.[^.]+$/,''):'@@','').replace(/^[\s:،,-]+/,'').replace(/^(and|و)\s*/,'');
  return {reply:'',action:{tool:'edit_file',args:{file:fl?.name,change:ch}}}}
 // create a file
 if(A(/(create|make|generate|export|prepare|اعمل|اعمللي|اعملي|سوي|سوّي|جهز|جهّز|انشئ|أنشئ|صدّر|صدر|طلّع|طلع)/)&&A(/(file|excel|word|sheet|csv|list|report|ملف|اكسل|إكسل|وورد|قائمة|كشف|تقرير|جدول|كتاب|خطة|اسئلة|أسئلة)/)){
  const fmt=A(/word|doc|وورد|كتاب|خطاب|اسئلة|أسئلة|خطة/)?'doc':A(/excel|csv|sheet|اكسل|إكسل/)?'csv':null;
  const topic=(q.match(/\b(?:on|about)\s+(.+)$/i)||q.match(/(?:عن|حول)\s+(.+)$/)||[])[1];return {reply:'',action:{tool:'create_file',args:{kind:kindOf(q),format:fmt,topic}}}}
 if(f){
  if(U.plat==='student'&&A(/excuse|عذر|تقرير طبي|medical/))return _localPlan(q);
  if(U.plat==='student'&&A(/submit|assignment|homework|سلّم|سلم|واجب|تسليم/))return {reply:'',action:{tool:'submit_with_file',args:{file:f.name}}};
  if(U.plat==='faculty'&&A(/publish|upload|material|lecture|انشر|ارفع|محاضرة|مادة|سلايد/))return {reply:'',action:{tool:'publish_material',args:{file:f.name,section:mySecs().find(x=>t.includes(x.course.toLowerCase()))?.id}}};
  if(!q.trim()||A(/^(what|شو|ما|اقرأ|read|describe|وصف)/)||q.trim().length<3){
   const T=x=>LANG==='ar'?tr(x).trim():x;
   const desc=att.map(a=>a.img?(T('Image')+': '+a.name+(a.w?' ('+a.w+'×'+a.h+')':'')):(a.text!=null?a.name+' — '+(fext(a.name)==='csv'?(a.text.split('\n').length-1)+' '+T('rows')+'. '+T('Columns')+': '+a.text.split('\n')[0]:a.text.split('\n').filter(Boolean).length+' '+T('lines')):a.name+' ('+fsize(a.size)+')')).join('\n');
   const opts={student:'I saved it to My files. I can attach it to an absence excuse, submit it for an assignment, or edit it if it is a text or CSV file.',faculty:'I saved it to My files. I can publish it as course material, or edit it if it is a text or CSV file.',admin:'I saved it to My files. I can edit it if it is a text or CSV file, or use it in a new file.'}[U.plat];
   return {reply:desc+'\n'+T(opts)}}}
 return _localPlan(q)};

const _ask=ask;
ask=async function(q){const att=U.att.splice(0);U._att=att;if(att.length)keepUploads(att);
 const k=U.plat+U.user;const h=U.chat[k];const n0=h.length;
 if(SAMPLE&&att.length){q=(q||'')+'\n[Attached: '+att.map(a=>a.name+(a.img?' (image'+(a.w?' '+a.w+'x'+a.h:'')+')':a.text!=null?' (text, starts: '+a.text.slice(0,600).replace(/\s+/g,' ')+')':'')).join('; ')+'. These are now in My files.]'}
 LASTF=null;drawAtt();await _ask(q||'');
 // show the attachments on the user's message, and keep the visible text clean
 const um=h.slice(n0).find(m=>m.r==='u');if(um){um.att=att;um.t=um.t.replace(/\n\[Attached:[\s\S]*$/,'')}
 U._att=null;render();scrollChat()};
FORM.ask=d=>{if((d.q||'').trim()||U.att.length)ask((d.q||'').trim())};

// A file created or edited by the assistant gets a download chip under the card.
const _ok=ACT.agentOk;ACT.agentOk=d=>{LASTF=null;_ok(d);if(LASTF){const h=U.chat[U.plat+U.user];h.push({r:'b',t:tr('Here is the file.'),fid:LASTF});LASTF=null;render();scrollChat()}};

// ---------- My files (classic page and side panel) ----------
function filesCard(max){const l=myFiles();return '<div class="card"><div class="row sp" style="margin-bottom:6px"><h3 style="margin:0">My files</h3><span class="small mute">'+l.length+'</span></div>'+(l.length?'<div class="list">'+l.slice(0,max||99).map(f=>'<div class="frow">'+(f.src?'<img src="'+f.src+'" alt="">':ico('file'))+'<div style="flex:1;min-width:0"><b class="small">'+esc(f.name)+'</b><div class="small mute">v'+f.ver+' · '+esc(f.by==='AI'?tr('Made by the assistant'):tr('Uploaded'))+' · '+esc(f.date)+'</div></div><button class="ib" data-act="fdl" data-id="'+f.id+'" aria-label="Download" title="Download">'+ico('dl')+'</button>'+(f.text!=null?'<button class="ghost sm" data-act="fedit" data-id="'+f.id+'">Edit</button>':'')+'</div>').join('')+'</div>':'<p class="small mute" style="margin:0">Upload a file or image in the chat, or ask the assistant to make one.</p>')+'</div>'}
ACT.fedit=d=>{const f=S.files.find(x=>x.id===d.id);if(!f)return;if(U.page!=='ai')go('ai');const i=$('askq');if(i){i.value=(LANG==='ar'?'عدّل على ملف ':'Edit file ')+f.name+': ';i.focus()}};
function filesView(){return head('My files','Files you uploaded and files the assistant made for you. Every change is a new version.')+'<div class="row" style="margin-bottom:14px"><button data-act="fup">'+ico('clip')+'Upload a file</button><input type="file" id="fupin" data-chg="fupload" multiple hidden></div>'+filesCard()+'<div class="card" style="margin-top:14px"><h3>Try asking</h3><div class="chips">'+FCHIPS[U.plat].map(c=>'<button data-act="ask" data-q="'+esc(c)+'" data-go="1">'+esc(c)+'</button>').join('')+'</div></div>'}
const FCHIPS={admin:['Make an Excel file of the expected graduates','Make an Excel file of outstanding balances','اعمللي كتاب رسمي بوورد'],faculty:['Make an Excel file of the marks of my first section','Make a quiz file on A*','اعمللي ملف غياب الشعبة'],student:['Make a file of my timetable','Make me a weekly study plan','اعمللي ملف بعلاماتي']};
{const a0=ACT.ask;ACT.ask=d=>{if(d.go&&U.page!=='ai')go('ai');a0(d)}}
['admin','faculty','student'].forEach(p=>{const nav=NAV[p];const i=nav.findIndex(n=>n[0]==='notif');nav.splice(i<0?nav.length:i,0,['files','My files',filesView]);GROUPS[p][0][1].push('files')});
PICON.files='file';
ACT.fup=()=>{const i=$('fupin');if(i)i.click()};
CHG.fupload=async el=>{const keep=U.att;U.att=[];await CHG.attach(el);const got=U.att;U.att=keep;keepUploads(got);render();toast(tr('Uploaded'))};
