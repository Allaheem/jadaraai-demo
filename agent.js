// AI agent: understands requests, prepares real actions within the platform's permissions,
// asks for confirmation, runs them, and computes rule-based insights.

// ---------- lookups ----------
const norm=x=>String(x??'').toLowerCase().replace(/^dr\.?\s*/,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/^د\.?\s*/,'').trim();
const arOf=en=>(typeof ENTMAP!=='undefined'&&ENTMAP.get(en))||'';
function findBy(list,x,keys){if(x==null||x==='')return null;const q=norm(x);if(!q)return null;
 let hit=list.find(o=>keys.some(k=>norm(o[k])===q||norm(arOf(o[k]))===q));if(hit)return hit;
 hit=list.find(o=>keys.some(k=>norm(o[k]).includes(q)||(arOf(o[k])&&norm(arOf(o[k])).includes(q))));if(hit)return hit;
 return list.find(o=>keys.some(k=>q.includes(norm(o[k]))||(arOf(o[k])&&q.includes(norm(arOf(o[k]))))))||null}
const fStu=x=>findBy(S.students,x,['id','name']);
const fFac=x=>findBy(S.faculty,x,['id','name']);
const fCrs=x=>findBy(S.courses,x,['code','name']);
function fSec(x,pool){pool=pool||S.sections;if(!x)return null;const q=String(x).toUpperCase().replace(/\s+/g,'');
 let s=pool.find(s=>s.id===x||(s.course+'-'+s.no)===q);if(s)return s;
 const m=q.match(/([A-Z]{2,4}\d{3})(?:-?S?(\d))?/);if(m){const c=pool.filter(s=>s.course===m[1]);return (m[2]?c.find(s=>s.no==m[2]):c[0])||null}
 const c=fCrs(x);return c?pool.find(s=>s.course===c.code)||null:null}
const remainingCH=id=>Math.max(0,S.planReq-(S.priorCH[id]||0));
const regCH=id=>secsOf(id).reduce((a,s)=>a+crs(s.course).ch,0);
const STATUSES=['Regular','Academic probation','Expected graduate','Suspended','Dismissed','Postponed','Withdrawn','Graduated'];
const rolesOf=()=>U.plat==='admin'?({A1:'registrar',A2:'dean',A3:'head'}[U.user]||'registrar'):U.plat;
function freeSlot(facId,cap){const D=[['Sun','Tue'],['Mon','Wed'],['Sun','Tue','Thu'],['Thu']];const T=['08:30','10:00','11:00','12:00','13:30','15:00'];
 for(const days of D)for(const time of T)for(const room of S.rooms){if(!clash(days,time,room,facId))return {days,time,room}}return null}

// ---------- tools ----------
// Each tool: n name, l label, d description for the model, a args, ok(roles) permission, prep(a) -> {rows, err, a}, run(a) -> result text
const TOOLS={admin:[
 {n:'set_status',l:'Change academic status',d:'Change a student status: dismiss (Dismissed), suspend, put on probation, mark expected graduate or graduated.',a:'{student, status: one of '+STATUSES.join('|')+', reason}',ok:r=>r!=='head',
  prep(a){const s=fStu(a.student);if(!s)return {err:'Student not found: '+(a.student||'—')};const st=STATUSES.find(x=>norm(x)===norm(a.status))||a.status;if(!STATUSES.includes(st))return {err:'Unknown status: '+a.status};
   let err=null;if(st==='Graduated'&&remainingCH(s.id)>0)err='Not eligible to graduate: '+remainingCH(s.id)+' credit hours remaining';
   const eff=st==='Dismissed'||st==='Withdrawn'?'Current registrations are cancelled and instructors are notified':st==='Suspended'?'Access to registration is blocked':'Student is notified';
   return {a:{sid:s.id,st,reason:a.reason||''},err,rows:[['Student',s.name+' ('+s.id+')'],['Current status',s.status],['New status',st],['Reason',a.reason||'—'],['Effect',eff]]}},
  run(a){const s=stu(a.sid);s.status=a.st;if(a.st==='Dismissed'||a.st==='Withdrawn'){secsOf(s.id).forEach(x=>notify('F:'+x.fac,s.name+' was removed from '+secShort(x.id)+' ('+a.st+').'));S.enroll=S.enroll.filter(e=>e[0]!==s.id)}
   notify('S:'+s.id,'Your academic status changed to: '+a.st+(a.reason?' ('+a.reason+')':'')+'.');audit('AI agent: status of '+s.name+' → '+a.st);return s.name+': '+a.st}},
 {n:'open_section',l:'Open a new section',d:'Open a new section of a course. Missing instructor, days, time or room are filled with a free, clash-free slot.',a:'{course, instructor?, days? (e.g. ["Sun","Tue"]), time? (HH:MM), room?, capacity?}',ok:r=>r!=='dean',
  prep(a){const c=fCrs(a.course);if(!c)return {err:'Course not found: '+(a.course||'—')};const f=a.instructor?fFac(a.instructor):S.faculty.slice().sort((x,y)=>facSecs(x.id).length-facSecs(y.id).length)[0];if(!f)return {err:'Instructor not found: '+a.instructor};
   let days=Array.isArray(a.days)?a.days:a.days?String(a.days).split(/[,\/ ]+/).filter(Boolean):null,time=a.time||null,room=a.room||null;
   if(!days||!time||!room){const fs=freeSlot(f.id);if(!fs)return {err:'No free slot found'};days=days||fs.days;time=time||fs.time;room=room||fs.room}
   const cl=clash(days,time,room,f.id);const cap=+a.capacity||30;
   return {a:{course:c.code,fac:f.id,days,time,room,cap},err:cl?'Clash with '+secShort(cl.id)+' ('+(cl.room===room?'same room':'same instructor')+')':null,rows:[['Course',c.code+' '+c.name],['Instructor',f.name],['Days & time',days.join('/')+' '+time],['Room',room],['Capacity',String(cap)],['Checked','No room or instructor clashes']]}},
  run(a){FORM.addSection({course:a.course,fac:a.fac,days:a.days.join(','),time:a.time,room:a.room,cap:a.cap});audit('AI agent: opened '+a.course+' section');return a.course+' section opened'}},
 {n:'fee_adjust',l:'Financial adjustment',d:'Deduct an amount from a student balance (discount) or add a charge or fine.',a:'{student, amount (JD), kind: discount|charge, reason}',ok:r=>r==='registrar',
  prep(a){const s=fStu(a.student);if(!s)return {err:'Student not found: '+(a.student||'—')};const amt=Math.abs(+a.amount||0);if(!amt)return {err:'Amount is missing'};const kind=/charge|fine|غرام|رسوم/i.test(a.kind||'')?'charge':'discount';const b=balance(s.id);const nb=kind==='charge'?b+amt:b-amt;
   return {a:{sid:s.id,amt,kind,reason:a.reason||(kind==='charge'?'Administrative charge':'Administrative deduction')},rows:[['Student',s.name+' ('+s.id+')'],['Type',kind==='charge'?'Add a charge':'Deduct from balance'],['Amount',amt+' JD'],['Reason',a.reason||'—'],['Balance',b+' JD → '+nb+' JD']]}},
  run(a){S.fin[a.sid].charges.push([a.reason,a.kind==='charge'?a.amt:-a.amt]);notify('S:'+a.sid,(a.kind==='charge'?'A charge of ':'A deduction of ')+a.amt+' JD was applied to your account: '+a.reason+'. New balance: '+balance(a.sid)+' JD.');audit('AI agent: '+a.kind+' '+a.amt+' JD for '+a.sid);return 'New balance '+balance(a.sid)+' JD'}},
 {n:'record_payment',l:'Record a payment',d:'Record a payment received from a student.',a:'{student, amount}',ok:r=>r==='registrar',
  prep(a){const s=fStu(a.student);if(!s)return {err:'Student not found'};const amt=+a.amount||0;if(!amt)return {err:'Amount is missing'};return {a:{sid:s.id,amt},rows:[['Student',s.name],['Amount',amt+' JD'],['Balance',balance(s.id)+' JD → '+(balance(s.id)-amt)+' JD']]}},
  run(a){FORM.finAct({kind:'pay',sid:a.sid,amt:a.amt,note:''});return 'Payment recorded'}},
 {n:'set_scholarship',l:'Set a scholarship',d:'Apply a scholarship percentage to a student.',a:'{student, percent, name}',ok:r=>r==='registrar',
  prep(a){const s=fStu(a.student);if(!s)return {err:'Student not found'};const p=Math.min(100,+a.percent||0);if(!p)return {err:'Percentage is missing'};return {a:{sid:s.id,p,name:a.name||'Scholarship'},rows:[['Student',s.name],['Scholarship',(a.name||'Scholarship')+' '+p+'%']]}},
  run(a){FORM.finAct({kind:'sch',sid:a.sid,amt:a.p,note:a.name});return 'Scholarship applied'}},
 {n:'set_hold',l:'Financial hold',d:'Place or release a financial hold on a student.',a:'{student, on: true|false}',ok:r=>r==='registrar',
  prep(a){const s=fStu(a.student);if(!s)return {err:'Student not found'};const on=a.on!==false&&a.on!=='false';return {a:{sid:s.id,on},err:S.fin[s.id].hold===on?'Already '+(on?'on hold':'without a hold'):null,rows:[['Student',s.name],['Action',on?'Place hold':'Release hold'],['Balance',balance(s.id)+' JD'],['Effect',on?'Registration and documents are blocked':'Registration and documents are allowed']]}},
  run(a){ACT.hold({id:a.sid});return a.on?'Hold placed':'Hold released'}},
 {n:'registration_window',l:'Registration window',d:'Open or close a window: reg (registration), addDrop, withdraw.',a:'{window: reg|addDrop|withdraw, open: true|false}',ok:r=>r==='registrar',
  prep(a){const k=/drop|سحب و|اضاف/i.test(a.window||'')?'addDrop':/withdraw|انسحاب/i.test(a.window||'')?'withdraw':'reg';const open=a.open!==false&&a.open!=='false';const l={reg:'Registration',addDrop:'Add/drop',withdraw:'Withdrawal'}[k];return {a:{k,open},err:S.semester[k]===open?l+' is already '+(open?'open':'closed'):null,rows:[['Window',l],['Action',open?'Open':'Close'],['Effect','All students are notified']]}},
  run(a){ACT.win({k:a.k});return 'Done'}},
 {n:'announce',l:'Publish an announcement',d:'Publish an announcement to All, Students, Faculty, L3, L4 or Probation.',a:'{title, body, audience}',ok:()=>true,
  prep(a){const aud=['All','Students','Faculty','L3','L4','Probation'].find(x=>norm(x)===norm(a.audience))||'All';if(!a.title)return {err:'Title is missing'};return {a:{title:a.title,body:a.body||a.title,aud},rows:[['Title',a.title],['Text',a.body||'—'],['Audience',aud]]}},
  run(a){FORM.announce(a);return 'Published'}},
 {n:'issue_document',l:'Issue an official document',d:'Issue an enrolment certificate, official transcript, graduation letter or good conduct letter.',a:'{student, type}',ok:r=>r==='registrar',
  prep(a){const s=fStu(a.student);if(!s)return {err:'Student not found'};const T=['Enrolment certificate','Transcript (official)','Graduation letter','Good conduct letter'];const t=T.find(x=>norm(x).includes(norm(a.type||'').split(' ')[0]))||T[0];
   return {a:{sid:s.id,type:t},err:S.fin[s.id].hold?s.name+' has a financial hold':(t==='Graduation letter'&&s.status!=='Graduated'?'Graduation letter needs status Graduated':null),rows:[['Student',s.name],['Document',t],['Verification','QR code']]}},
  run(a){FORM.issueDoc(a);return 'Issued'}},
 {n:'approve_grades',l:'Approve final grades',d:'Advance a section\'s final grades one step: department head, then dean, then Registrar publishes.',a:'{section}',ok:()=>true,
  prep(a){const s=fSec(a.section);if(!s)return {err:'Section not found'};const st=S.gradeStatus[s.id];const need={Submitted:'head','Dept approved':'dean','Dean approved':'registrar'}[st];const nx=CHAIN[CHAIN.indexOf(st)+1];
   const who={head:'department head',dean:'dean',registrar:'Registrar'}[need];return {a:{id:s.id},err:!need?'Nothing to approve (status: '+st+')':need!==rolesOf()?'This step needs the '+who:null,rows:[['Section',secShort(s.id)+' '+crs(s.course).name],['Current step',st],['Next step',nx||'—']]}},
  run(a){ACT.gNext(a);return 'Approved'}},
 {n:'register_student',l:'Special registration',d:'Register a student in a section as an override.',a:'{student, section, reason}',ok:r=>r==='registrar',
  prep(a){const s=fStu(a.student),x=fSec(a.section);if(!s||!x)return {err:'Student or section not found'};const busy=secsOf(s.id).find(y=>y.time===x.time&&y.days.some(d=>x.days.includes(d)));
   return {a:{sid:s.id,sec:x.id,why:a.reason||'Approved by Registrar'},err:S.enroll.some(e=>e[0]===s.id&&e[1]===x.id)?'Already registered':busy?'Time clash with '+secShort(busy.id):null,rows:[['Student',s.name],['Section',secShort(x.id)+' '+crs(x.course).name],['Hours after',(regCH(s.id)+crs(x.course).ch)+' credit hours'],['Reason',a.reason||'—']]}},
  run(a){FORM.override(a);return 'Registered'}},
 {n:'assign_instructor',l:'Assign an instructor',d:'Assign an instructor to a section.',a:'{section, instructor}',ok:r=>r!=='registrar',
  prep(a){const x=fSec(a.section),f=fFac(a.instructor);if(!x||!f)return {err:'Section or instructor not found'};const c=clash(x.days,x.time,'__',f.id,x.id);return {a:{id:x.id,fac:f.id},err:c?f.name+' already teaches '+secShort(c.id)+' at that time':null,rows:[['Section',secShort(x.id)],['From',fac(x.fac).name],['To',f.name]]}},
  run(a){CHG.secFac({dataset:{id:a.id},value:a.fac});return 'Assigned'}}],
faculty:[
 {n:'create_assignment',l:'Create an assignment',d:'Create and publish an assignment in one of my sections.',a:'{section, title, marks, due (YYYY-MM-DD), ai: None|Hints only|Guided|Full explanation, description}',ok:()=>true,
  prep(a){const x=fSec(a.section,mySecs())||mySecs()[0];if(!x)return {err:'You have no sections'};if(!a.title)return {err:'Title is missing'};const ai=['None','Hints only','Guided','Full explanation'].find(v=>norm(v)===norm(a.ai))||'Hints only';const due=/^\d{4}-\d\d-\d\d$/.test(a.due||'')?a.due:ymd(7);
   return {a:{sec:x.id,title:a.title,marks:String(+a.marks||10),due,ai,late:'Not allowed',types:'pdf,docx,jpg,png,zip',desc:a.description||a.title},rows:[['Section',secName(x.id)],['Title',a.title],['Marks',String(+a.marks||10)],['Due',due],['AI help',ai],['Students notified',String(studentsIn(x.id).length)]]}},
  run(a){FORM.newAsg(a);return 'Published'}},
 {n:'extend_deadline',l:'Change a deadline',d:'Change the due date of one of my assignments.',a:'{assignment (title), due (YYYY-MM-DD)}',ok:()=>true,
  prep(a){const x=findBy(S.assignments.filter(z=>mySecIds().includes(z.sec)),a.assignment,['title','id']);if(!x)return {err:'Assignment not found'};const due=/^\d{4}-\d\d-\d\d$/.test(a.due||'')?a.due:null;if(!due)return {err:'New date is missing'};return {a:{id:x.id,due},rows:[['Assignment',x.title],['Due',x.due+' → '+due],['Students notified',String(studentsIn(x.sec).length)]]}},
  run(a){const x=asg(a.id);const old=x.due;x.due=a.due;studentsIn(x.sec).forEach(st=>notify('S:'+st.id,'Deadline changed for '+x.title+': '+old+' → '+a.due+'.'));audit('AI agent: deadline of '+x.title+' → '+a.due);return 'Deadline updated'}},
 {n:'remind',l:'Remind non-submitters',d:'Send a reminder to students who have not submitted an assignment.',a:'{assignment}',ok:()=>true,
  prep(a){const mine=S.assignments.filter(z=>mySecIds().includes(z.sec));const x=findBy(mine,a.assignment,['title','id'])||mine.filter(z=>z.due>=ymd(0)).sort((p,q)=>p.due<q.due?-1:1)[0];if(!x)return {err:'Assignment not found'};const miss=studentsIn(x.sec).filter(st=>!S.submissions.some(u=>u.aid===x.id&&u.sid===st.id));
   return {a:{id:x.id},err:miss.length?null:'Everyone has submitted',rows:[['Assignment',x.title+' (due '+x.due+')'],['Recipients',miss.map(s=>s.name).join(', ')||'—']]}},
  run(a){ACT.remind(a);return 'Reminder sent'}},
 {n:'announce_section',l:'Announcement to a section',d:'Send an announcement to students of one of my sections.',a:'{section, title, body}',ok:()=>true,
  prep(a){const x=fSec(a.section,mySecs())||mySecs()[0];if(!x)return {err:'You have no sections'};if(!a.title)return {err:'Title is missing'};return {a:{aud:x.id,title:a.title,body:a.body||a.title},rows:[['Section',secName(x.id)],['Title',a.title],['Text',a.body||'—'],['Recipients',studentsIn(x.id).length+' students']]}},
  run(a){S.announcements.unshift({id:uid('N'),from:who().name,aud:a.aud,title:a.title,body:a.body,date:ymd(0)});studentsIn(a.aud).forEach(s=>notify('S:'+s.id,who().name+': '+a.title));audit('AI agent: announcement to '+secShort(a.aud));return 'Sent'}},
 {n:'set_mark',l:'Enter a mark',d:'Enter a mark for a student: component first (/20), second (/20), cw (/20) or final (/40).',a:'{student, section?, component, value}',ok:()=>true,
  prep(a){const s=fStu(a.student);if(!s)return {err:'Student not found'};const x=fSec(a.section,mySecs())||mySecs().find(y=>studentsIn(y.id).some(z=>z.id===s.id));if(!x||!mySecIds().includes(x.id))return {err:'This student is not in your sections'};
   const k=/sec|ثان/i.test(a.component)?'second':/final|نهائ/i.test(a.component)?'final':/cw|course|واجب|فصل/i.test(a.component)?'cw':'first';const max=k==='final'?40:20;const v=+a.value;const lock=!['Not submitted','Returned'].includes(S.gradeStatus[x.id]);
   return {a:{sid:s.id,sec:x.id,k,v},err:lock?'Grades are locked (submitted for approval)':isNaN(v)||v<0||v>max?'Mark must be between 0 and '+max:null,rows:[['Student',s.name],['Section',secShort(x.id)],['Component',{first:'First exam',second:'Second exam',cw:'Coursework',final:'Final'}[k]+' /'+max],['Mark',String(a.value)]]}},
  run(a){const m=(S.marks[a.sec]||(S.marks[a.sec]={}));const r=m[a.sid]||(m[a.sid]={first:null,second:null,cw:null,final:null});r[a.k]=a.v;audit('AI agent: mark '+a.k+'='+a.v+' for '+a.sid);return 'Saved'}},
 {n:'excuse_decision',l:'Decide on an absence excuse',d:'Accept or reject a pending absence excuse.',a:'{student, decision: Accepted|Rejected}',ok:()=>true,
  prep(a){const pend=S.excuses.filter(e=>mySecIds().includes(e.sec)&&e.status==='Pending');const s=fStu(a.student);const e=(s&&pend.find(x=>x.sid===s.id))||(!a.student&&pend[0]);if(!e)return {err:'No pending excuse found'};const v=/rej|رفض/i.test(a.decision)?'Rejected':'Accepted';
   return {a:{id:e.id,v},rows:[['Student',stu(e.sid).name],['Section',secShort(e.sec)],['Date',e.date],['Reason',e.reason],['Decision',v]]}},
  run(a){ACT.exc(a);return a.v}},
 {n:'add_office_hour',l:'Add an office hour',d:'Add an office-hour slot.',a:'{day: Sun|Mon|Tue|Wed|Thu, time HH:MM, mode: On campus|Online}',ok:()=>true,
  prep(a){const day=DAYS.find(d=>norm(a.day||'').startsWith(d.toLowerCase()))||'Mon';const time=/^\d\d:\d\d$/.test(a.time||'')?a.time:'11:00';return {a:{day,time,mode:a.mode||'On campus ('+who().office+')'},rows:[['Day',day],['Time',time],['Mode',a.mode||'On campus']]}},
  run(a){FORM.addSlot(a);return 'Slot added'}},
 {n:'submit_grades',l:'Submit final grades',d:'Submit the final grades of one of my sections for approval.',a:'{section}',ok:()=>true,
  prep(a){const x=fSec(a.section,mySecs());if(!x)return {err:'Section not found in your sections'};const miss=studentsIn(x.id).filter(s=>S.marks[x.id]?.[s.id]?.final==null);
   return {a:{id:x.id},err:!['Not submitted','Returned'].includes(S.gradeStatus[x.id])?'Already submitted':miss.length?'Final mark missing for: '+miss.map(s=>s.name).join(', '):null,rows:[['Section',secName(x.id)],['Students',String(studentsIn(x.id).length)],['Next','Department head → Dean → Registrar']]}},
  run(a){ACT.doSubmitGb(a);return 'Submitted'}}],
student:[
 {n:'register',l:'Register in a course',d:'Register me in a section of a course (checks prerequisites, clashes, holds and hour limits).',a:'{section or course}',ok:()=>true,
  prep(a){const x=fSec(a.section||a.course);if(!x){const c=fCrs(a.section||a.course);return {err:c?'No section of '+c.name+' is offered this semester':'Tell me which course'}}const why=regCheck(x.id);const c=crs(x.course);return {a:{id:x.id},err:why||null,rows:[['Course',c.code+' '+c.name],['Section',secShort(x.id)],['Time',x.days.join('/')+' '+x.time],['Instructor',fac(x.fac).name],['Fee added',c.ch*65+' JD'],['New total',(myCH()+c.ch)+' credit hours']]}},
  run(a){ACT.doAdd(a);return 'Registered'}},
 {n:'drop',l:'Drop a course',d:'Drop one of my registered courses during add/drop.',a:'{section or course}',ok:()=>true,
  prep(a){const x=fSec(a.section||a.course,mySecsS());if(!x)return {err:'You are not registered in that course'};const c=crs(x.course);return {a:{id:x.id},err:!S.semester.addDrop?'Add/drop is closed':null,rows:[['Course',c.code+' '+c.name],['Refund',c.ch*65+' JD'],['New total',(myCH()-c.ch)+' credit hours']]}},
  run(a){ACT.drop(a);return 'Dropped'}},
 {n:'submit_excuse',l:'Submit an absence excuse',d:'Send an absence excuse to the instructor.',a:'{section or course, date (YYYY-MM-DD), reason}',ok:()=>true,
  prep(a){const x=fSec(a.section||a.course,mySecsS());if(!x)return {err:'Course not found in your registration'};const date=/^\d{4}-\d\d-\d\d$/.test(a.date||'')?a.date:ymd(-1);return {a:{sec:x.id,date,reason:a.reason||'—'},rows:[['Course',secName(x.id)],['Date',date],['Reason',a.reason||'—'],['Sent to',fac(x.fac).name]]}},
  run(a){S.excuses.unshift({id:uid('E'),sid:U.user,sec:a.sec,date:a.date,reason:a.reason,file:'—',status:'Pending'});notify('F:'+sec(a.sec).fac,'New absence excuse from '+me().name+' ('+secShort(a.sec)+', '+a.date+').');audit('AI agent: excuse '+secShort(a.sec));return 'Sent'}},
 {n:'request_service',l:'Submit a request',d:'Submit an official request: '+Object.keys(OFFICE).join(', ')+'.',a:'{type, details}',ok:()=>true,
  prep(a){const t=Object.keys(OFFICE).find(k=>norm(k)===norm(a.type))||Object.keys(OFFICE).find(k=>norm(a.type||'').includes(norm(k).split(' ')[0]))||'Enrolment certificate';
   return {a:{type:t,details:a.details||'—'},err:/certificate|Transcript/.test(t)&&S.fin[U.user].hold?'Blocked by a financial hold. Pay your balance first.':null,rows:[['Request',t],['Details',a.details||'—'],['Goes to',OFFICE[t]]]}},
  run(a){FORM.req(a);return 'Sent'}},
 {n:'book_office_hour',l:'Book an office hour',d:'Book the next free office-hour slot of an instructor (default: my adviser).',a:'{instructor?, topic}',ok:()=>true,
  prep(a){const f=a.instructor?fFac(a.instructor):fac(me().adviser);if(!f)return {err:'Instructor not found'};const o=S.office.find(x=>x.fac===f.id&&!x.booked);return {a:{id:o?.id,topic:a.topic||'General question'},err:o?null:'No free slots for '+f.name,rows:[['Instructor',f.name],['Slot',o?o.day+' '+o.time:'—'],['Topic',a.topic||'General question']]}},
  run(a){const o=S.office.find(x=>x.id===a.id);o.booked=U.user;o.topic=a.topic;notify('F:'+o.fac,me().name+' booked your office hour '+o.day+' '+o.time+': '+o.topic+'.');audit('AI agent: booked office hour');return 'Booked'}},
 {n:'pay',l:'Pay fees',d:'Pay an amount toward my balance (demo payment).',a:'{amount}',ok:()=>true,
  prep(a){const b=balance(U.user);const amt=+a.amount||b;if(amt<=0)return {err:'Nothing to pay'};return {a:{amt},rows:[['Amount',amt+' JD'],['Balance',b+' JD → '+(b-amt)+' JD']]}},
  run(a){FORM.pay(a);return 'Paid'}}]};

// ---------- insights (rules) ----------
function insights(){const out=[],add=(sev,t,d,act)=>out.push({sev,t,d,act});
 if(U.plat==='admin'){
  S.students.forEach(s=>{const rem=remainingCH(s.id),reg=regCH(s.id),g=gpa(s.id),nm=s.name;
   if(['Dismissed','Withdrawn','Graduated'].includes(s.status))return;
   if(rem>0&&rem<=9){const short=Math.max(0,rem-reg);add(1,'Expected graduate: '+nm,rem+' credit hours remaining, '+reg+' registered this semester. '+(short?'Needs '+short+' more hours to graduate this semester.':'Graduates at the end of this semester if all courses are passed.'),s.status!=='Expected graduate'?{tool:'set_status',args:{student:s.id,status:'Expected graduate',reason:rem+' hours remaining'},label:'Mark as expected graduate'}:null)}
   if(rem>0&&rem<=9&&rem>reg){const need=S.courses.slice().sort((p,q)=>(/499$/.test(q.code))-(/499$/.test(p.code))).find(c=>c.pre.every(p=>(S.completed[s.id]||[]).some(x=>x[0]===p&&x[1]!=='F'))&&!(S.completed[s.id]||[]).some(x=>x[0]===c.code)&&!secsOf(s.id).some(x=>x.course===c.code)&&S.sections.some(x=>x.course===c.code&&!clash(x.days,x.time,'__','__')&&!secsOf(s.id).some(y=>y.time===x.time&&y.days.some(dd=>x.days.includes(dd)))));if(need){const x=S.sections.find(y=>y.course===need.code);add(1,'Graduation plan: '+nm,'Register '+need.code+' '+need.name+' to complete the remaining hours this semester.',{tool:'register_student',args:{student:s.id,section:x.id,reason:'Expected graduate'},label:'Register '+need.code})}}
   if(rem===0)add(1,'Eligible to graduate: '+nm,'All '+S.planReq+' credit hours completed.',{tool:'set_status',args:{student:s.id,status:'Graduated'},label:'Mark as graduated'});
   if(g<2&&s.status==='Regular')add(2,'Probation required: '+nm,'Cumulative GPA '+fmtG(g)+' is under 2.00.',{tool:'set_status',args:{student:s.id,status:'Academic probation',reason:'GPA '+fmtG(g)},label:'Put on probation'});
   if(g<2&&s.status==='Academic probation')add(2,'Dismissal review: '+nm,'Still under 2.00 (GPA '+fmtG(g)+') while on probation. University rules require a committee review before dismissal.',null);
   if(g>=3.5&&reg>=12)add(0,"Dean's list: "+nm,'GPA '+fmtG(g)+' with a full load.',null);
   secsOf(s.id).forEach(x=>{const ab=absences(s.id,x.id),lim=absLimit(x.id);if(ab>=lim)add(2,'Attendance ban: '+nm,secShort(x.id)+': '+ab+' absences, limit '+lim+'. Barred from the final exam.',null);else if(ab>=lim-1)add(1,'Absence warning: '+nm,secShort(x.id)+': '+ab+' of '+lim+' allowed absences.',null)});
   const b=balance(s.id);if(b>=300&&!S.fin[s.id].hold)add(1,'Unpaid balance: '+nm,b+' JD outstanding with no hold.',{tool:'set_hold',args:{student:s.id,on:true},label:'Place hold'});
   if(!secsOf(s.id).length&&s.status==='Regular')add(1,'Not registered: '+nm,'No courses this semester.',null)});
  S.sections.forEach(x=>{const n=studentsIn(x.id).length;if(n===0)add(0,'Low enrolment: '+secShort(x.id),n+' of '+x.cap+' seats filled. Consider merging or closing.',null)});
  const days=Math.round((new Date(S.semester.gradeDeadline)-new Date(ymd(0)))/864e5);const ns=S.sections.filter(x=>['Not submitted','Returned'].includes(S.gradeStatus[x.id]));if(ns.length)add(days<=7?2:0,ns.length+' sections have not submitted grades',days+' days to the grade deadline.',null);
  S.requests.filter(r=>!/Closed|Rejected|Ready/.test(r.status)&&(new Date(ymd(0))-new Date(r.created))/864e5>=3).forEach(r=>add(1,'Overdue request '+r.id,r.type+' from '+stu(r.sid).name+', open for '+Math.round((new Date(ymd(0))-new Date(r.created))/864e5)+' days.',null));
 }else if(U.plat==='faculty'){
  mySecs().forEach(x=>{studentsIn(x.id).forEach(s=>{const m=S.marks[x.id]?.[s.id]||{};const ab=absences(s.id,x.id),lim=absLimit(x.id);
    if(m.first!=null&&m.first<10)add(2,'At risk: '+s.name,secShort(x.id)+': first exam '+m.first+'/20.',{tool:'announce_section',args:{section:x.id,title:'Extra help session this week'},label:'Offer a help session'});
    if(ab>=lim-1)add(1,'Absence warning: '+s.name,secShort(x.id)+': '+ab+' of '+lim+' allowed.',null)});
   S.assignments.filter(a=>a.sec===x.id&&a.due>=ymd(0)).forEach(a=>{const miss=studentsIn(x.id).filter(st=>!S.submissions.some(u=>u.aid===a.id&&u.sid===st.id));if(miss.length)add(1,miss.length+' not submitted: '+a.title,'Due '+a.due+'.',{tool:'remind',args:{assignment:a.id},label:'Send reminder'})})});
  S.excuses.filter(e=>mySecIds().includes(e.sec)&&e.status==='Pending').forEach(e=>add(1,'Excuse waiting: '+stu(e.sid).name,e.reason+' ('+e.date+').',{tool:'excuse_decision',args:{student:e.sid,decision:'Accepted'},label:'Accept'}));
 }else{
  const s=me(),rem=remainingCH(s.id),reg=regCH(s.id);
  add(0,rem<=9?'Expected graduate':'Graduation progress',rem+' credit hours remaining, '+reg+' registered now.'+(rem<=9?(rem-reg>0?' Register '+(rem-reg)+' more hours to graduate this semester.':' You graduate at the end of this semester if you pass.'):' About '+Math.ceil(Math.max(0,rem-reg)/15)+' more semesters at 15 hours.'),null);
  secsOf(s.id).forEach(x=>{const ab=absences(s.id,x.id),lim=absLimit(x.id);if(ab>=lim-1)add(2,'Absence warning: '+crs(x.course).name,ab+' of '+lim+' allowed absences.',{tool:'submit_excuse',args:{section:x.id,reason:'Medical'},label:'Send an excuse'})});
  myAsg().filter(a=>a.due>=ymd(0)&&!mySub(a.id)).forEach(a=>add(1,'Not submitted: '+a.title,'Due '+a.due+'.',null));
  const b=balance(s.id);if(b>0)add(S.fin[s.id].hold?2:1,'Balance: '+b+' JD',S.fin[s.id].hold?'A financial hold blocks registration and documents.':'Pay before the deadline to avoid a hold.',{tool:'pay',args:{amount:b},label:'Pay now'});
  if(gpa(s.id)<2)add(2,'GPA under 2.00','You are at risk of academic probation. Book your adviser.',{tool:'book_office_hour',args:{topic:'Academic probation plan'},label:'Book adviser'});
 }
 return out.sort((a,b)=>b.sev-a.sev)}

let INS=[];
// ---------- chat + agent ----------
const AGCHIPS={admin:['Who are the expected graduates?','Open a new section of Computer Vision','Deduct 50 JD from Hamza Qasem as a late-fee waiver','Put a financial hold on Sara Obeidat','افصل الطالب علي الشديفات'],
 faculty:['Who is at risk in my sections?','Remind students who have not submitted Homework 2','Move the Homework 2 deadline to '+ymd(10),'Create a 10-mark assignment on potential fields','أعطِ لينا المصري 18 في الامتحان الثاني'],
 student:['How many hours until I graduate?','Register me in Robot Path Planning','Request an enrolment certificate','Book an office hour with my adviser','بدي أدفع رصيدي']};
function insightCard(list,max){INS=list;const sevL=['Info','Attention','Urgent'];return '<div class="card"><div class="row sp" style="margin-bottom:6px"><h3 style="margin:0">Smart insights</h3><span class="small mute">'+list.length+' found by rules</span></div><div class="list">'+(list.length?list.slice(0,max||99).map((x,i)=>'<div><div class="row sp" style="align-items:start;flex-wrap:nowrap;gap:10px"><div><span class="pill '+['info','warn','bad'][x.sev]+'">'+sevL[x.sev]+'</span> <b>'+esc(x.t)+'</b><div class="small mute" style="margin-top:4px">'+esc(x.d)+'</div></div>'+(x.act?'<button class="ghost sm" style="flex:none" data-act="insAct" data-i="'+i+'">'+esc(x.act.label)+'</button>':'')+'</div></div>').join(''):'<div class="mute">Nothing needs attention.</div>')+'</div></div>'}
function chatView(title,sub){
 const k=U.plat+U.user;const h=U.chat[k]||(U.chat[k]=[{r:'b',t:'Hello '+who().name.split(' ').slice(0,2).join(' ')+'. Ask me anything about your '+(U.plat==='student'?'courses, deadlines, grades, fees or university procedures':U.plat==='faculty'?'sections, students, submissions or grading':'university data, requests and reports')+', in Arabic or English.'}]);
 INS=insights();const tools=TOOLS[U.plat].filter(t=>t.ok(rolesOf()));
 return head(title,U.plat==='admin'?'An agent that works inside the system, within the permissions of '+who().role:'An agent that works inside the system, within your permissions')+
 '<div class="agrid"><div class="card"><div class="chat" id="chatbox">'+h.map((m,i)=>msgHtml(m,i)).join('')+'</div><div class="chips" style="margin:12px 0">'+AGCHIPS[U.plat].map(c=>'<button data-act="ask" data-q="'+esc(c)+'">'+esc(c)+'</button>').join('')+'</div><div class="attrow" id="attrow" hidden></div><input type="file" id="attin" data-chg="attach" multiple hidden><form data-form="ask" class="row askbar"><button type="button" class="ghost mic" data-act="pick" data-k="file" aria-label="Attach a file" title="Attach a file or image">'+ico('clip')+'</button><button type="button" class="ghost mic" data-act="mic" aria-label="Voice input" title="Voice input">'+ico('mic')+'</button><input name="q" id="askq" placeholder="Type or speak a request… (Arabic or English)" autocomplete="off" style="flex:1 1 200px"><button>Send</button></form><p class="small mute" style="margin:8px 0 0">Nothing changes until you confirm. Every action is checked against your permissions and written to the audit log. The classic pages are still in the menu.</p></div>'+
 '<div class="aside">'+insightCard(INS,8)+filesCard(6)+'<div class="card"><h3>What the agent can do here</h3><div class="list">'+tools.map(t=>'<div class="small"><b>'+esc(t.l)+'</b><div class="mute">'+esc(t.d)+'</div></div>').join('')+'</div></div></div></div>'}
function actCard(m,i){const t=TOOLS[U.plat].find(x=>x.n===m.tool);const st=m.err&&m.state==='pending'?pill('Cannot run','bad'):m.state==='pending'?pill('Awaiting your confirmation','warn'):m.state==='done'?pill('Done','ok'):pill('Cancelled','');return '<div class="acard'+(m.state!=='pending'?' done':'')+'"><div class="row sp" style="align-items:center"><div class="small mute">Action prepared by the AI agent</div>'+st+'</div><b>'+esc(t?t.l:m.tool)+'</b>'+table(['Field','Value'],(m.rows||[]).map(r=>[esc(r[0]),esc(r[1])]),'')+
 (m.err?'<div class="note small" style="margin-top:8px"><b>Cannot run:</b> '+esc(m.err)+'</div>':'')+
 (m.state==='pending'&&!m.err?'<div class="row" style="margin-top:10px"><button class="sm" data-act="agentOk" data-i="'+i+'">Confirm and run</button><button class="ghost sm" data-act="agentNo" data-i="'+i+'">Cancel</button></div>':'')+
 (m.state==='done'?'<div class="small" style="margin-top:8px;color:var(--ok,#15803d)">'+esc(tr(m.result||'Done'))+'</div>':'')+'</div>'}
function propose(tool,args){const k=U.plat+U.user;const t=TOOLS[U.plat].find(x=>x.n===tool);
 if(!t){U.chat[k].push({r:'b',t:'That action is not available on this platform.'});return}
 if(!t.ok(rolesOf())){U.chat[k].push({r:'a',tool,rows:[['Your role',U.plat==='admin'?who().role:U.plat]],err:'Your role does not have permission for this action',state:'pending'});return}
 let p;try{p=t.prep(args||{})}catch(e){p={err:e.message}}
 U.chat[k].push({r:'a',tool,args:p.a,rows:p.rows||[],err:p.err||null,state:'pending'})}
ACT.agentOk=d=>{const k=U.plat+U.user;const m=U.chat[k][+d.i];if(!m||m.state!=='pending'||m.err)return;const t=TOOLS[U.plat].find(x=>x.n===m.tool);const keep=U.page;
 const _r=render,_t=toast;let msg='';render=()=>{};toast=x=>{msg=x};try{m.result=t.run(m.args);m.state='done'}catch(e){m.err=e.message}finally{render=_r;toast=_t}
 if(msg)m.result=msg;save();closeModal();U.page=keep;render();scrollChat();toast(tr(m.result||'Done'))};
ACT.agentNo=d=>{const m=U.chat[U.plat+U.user][+d.i];if(m){m.state='cancelled';render();scrollChat()}};
ACT.insAct=d=>{const x=INS[+d.i];if(!x||!x.act)return;if(U.page!=='ai')go('ai');propose(x.act.tool,x.act.args);render();scrollChat()};

// Planner: the language model (when available) picks a tool and arguments; otherwise local rules.
async function ask(q){
 const k=U.plat+U.user;const h=U.chat[k];h.push({r:'u',t:q});const ph={r:'b',t:'Thinking…'};h.push(ph);render();scrollChat();
 let plan=null;
 if(SAMPLE){try{const tools=TOOLS[U.plat].filter(t=>t.ok(rolesOf())).map(t=>({name:t.n,does:t.d,args:t.a}));
  const r=await SAMPLE('You are JadarAI, the AI agent inside the '+PLAT[U.plat].name+' platform of a university system. You can answer questions and you can prepare actions with the tools below; the user confirms every action before it runs. '+(LANG==='ar'?'The interface is in Arabic: write "reply" in Arabic, keeping course codes and technical terms in English.':'Write "reply" in the language of the user message (Arabic or English).')+' Use only the data below. Names may be written in Arabic: match them to the English names in the data.\nReturn ONLY JSON: {"reply": "short answer or what you prepared", "action": null or {"tool": "<name>", "args": {...}}}. Use ids or exact names from the data in args. Use at most one action.\n\nToday: '+ymd(0)+' ('+today()+'). User: '+who().name+(U.plat==='admin'?' ('+who().role+')':'')+'.\nTools: '+JSON.stringify(tools)+'\nRule-based insights: '+JSON.stringify(insights().map(x=>x.t+' — '+x.d))+'\nData: '+JSON.stringify(AICTX[U.plat]())+'\n\nUser message: '+q,{modelTier:'quick'});
  const j=r.text.match(/\{[\s\S]*\}/);if(j)plan=JSON.parse(j[0])}catch(e){plan=null}}
 if(!plan)plan=localPlan(q);
 ph.t=plan.reply||'';if(!ph.t)h.splice(h.indexOf(ph),1);
 if(plan.action&&plan.action.tool)propose(plan.action.tool,plan.action.args);
 render();scrollChat()}

// Offline fallback: rules for common requests in English and Arabic.
function pickName(q,list){return list.find(o=>norm(q).includes(norm(o.name))||(arOf(o.name)&&norm(q).includes(norm(arOf(o.name))))||norm(q).includes(norm(o.name.split(' ')[0]))||(arOf(o.name)&&norm(q).includes(norm(arOf(o.name).split(' ')[0]))))}
function localPlan(q){q=q.replace(/[\u064B-\u0652]/g,'');const T=x=>LANG==='ar'?tr(x).trim():x;const t=q.toLowerCase(),A=(re)=>re.test(t)||re.test(q);const num=(q.match(/\d+(\.\d+)?/)||[])[0];const date=(q.match(/\d{4}-\d\d-\d\d/)||[])[0];const s=pickName(q,S.students);const f=pickName(q,S.faculty);const c=S.courses.find(c=>t.includes(c.code.toLowerCase())||t.includes(c.name.toLowerCase())||(arOf(c.name)&&q.includes(arOf(c.name))));
 const ins=()=>insights();const L=LANG==='ar';
 if(U.plat==='admin'){
  if(A(/graduat|خريج|تخرج/)&&!A(/mark|letter|كتاب/))return {reply:(()=>{const g=ins().filter(x=>/graduate/i.test(x.t));return g.length?g.map(x=>'• '+T(x.t)+' — '+T(x.d)).join('\n'):T('No students within 9 hours of graduation.')})()};
  if(A(/dismiss|expel|فصل|افصل/))return {reply:'',action:{tool:'set_status',args:{student:s?.id,status:'Dismissed',reason:'Decision of the disciplinary committee'}}};
  if(A(/suspend|ايقاف|أوقف|اوقف/))return {reply:'',action:{tool:'set_status',args:{student:s?.id,status:'Suspended'}}};
  if(A(/probation|انذار|إنذار/)&&s)return {reply:'',action:{tool:'set_status',args:{student:s.id,status:'Academic probation'}}};
  if(A(/open.*section|new section|افتح شعب|فتح شعب|شعبة جديدة/))return {reply:'',action:{tool:'open_section',args:{course:c?.code,instructor:f?.id}}};
  if(A(/deduct|discount|waive|خصم|اخصم|إعفاء/))return {reply:'',action:{tool:'fee_adjust',args:{student:s?.id,amount:num,kind:'discount',reason:L?'خصم إداري':'Administrative deduction'}}};
  if(A(/fine|charge|غرامة|رسوم اضافية/))return {reply:'',action:{tool:'fee_adjust',args:{student:s?.id,amount:num,kind:'charge',reason:L?'غرامة إدارية':'Administrative charge'}}};
  if(A(/release.*hold|فك.*حجز|فكّ/))return {reply:'',action:{tool:'set_hold',args:{student:s?.id,on:false}}};
  if(A(/hold|حجز/))return {reply:'',action:{tool:'set_hold',args:{student:s?.id,on:true}}};
  if(A(/payment|دفعة/))return {reply:'',action:{tool:'record_payment',args:{student:s?.id,amount:num}}};
  if(A(/scholarship|منحة/))return {reply:'',action:{tool:'set_scholarship',args:{student:s?.id,percent:num}}};
  if(A(/(open|close|افتح|سكّر|سكر|اغلق|أغلق).*(registration|add|drop|withdraw|التسجيل|السحب|الانسحاب)/))return {reply:'',action:{tool:'registration_window',args:{window:A(/drop|السحب/)?'addDrop':A(/withdraw|الانسحاب/)?'withdraw':'reg',open:!A(/close|سكر|سكّر|اغلق|أغلق/)}}};
  if(A(/certificate|transcript|شهادة|كشف/))return {reply:'',action:{tool:'issue_document',args:{student:s?.id,type:A(/transcript|كشف/)?'Transcript':'Enrolment'}}};
  if(A(/approve|اعتمد/)){const x=S.sections.find(x=>t.includes(secShort(x.id).toLowerCase()))||S.sections.find(x=>/Submitted|approved/.test(S.gradeStatus[x.id]));return {reply:'',action:{tool:'approve_grades',args:{section:x?.id}}}}
  if(A(/announce|اعلان|إعلان|أعلن|اعلن/))return {reply:'',action:{tool:'announce',args:{title:q.replace(/^.*?(announce|أعلن|اعلن|إعلان|اعلان)\s*/i,'').slice(0,80)||'Announcement',audience:'All'}}};
 }else if(U.plat==='faculty'){
  const mine=S.assignments.filter(a=>mySecIds().includes(a.sec));const a=mine.find(a=>t.includes(a.title.toLowerCase().split(':')[0])||(arOf(a.title)&&q.includes(arOf(a.title).split(':')[0])))||(A(/homework 2|الواجب 2|واجب 2/)?mine.find(x=>/Homework 2/.test(x.title)):null);
  if(A(/risk|خطر/))return {reply:(()=>{const r=ins().filter(x=>/risk|Absence/.test(x.t));return r.length?r.map(x=>'• '+T(x.t)+' — '+T(x.d)).join('\n'):T('No students at risk right now.')})()};
  if(A(/remind|ذكر|ذكّر/))return {reply:'',action:{tool:'remind',args:{assignment:a?.id}}};
  if(A(/deadline|move|extend|مدد|أجل|اجل|موعد/))return {reply:'',action:{tool:'extend_deadline',args:{assignment:a?.id,due:date||ymd(10)}}};
  if(A(/assignment|واجب/))return {reply:'',action:{tool:'create_assignment',args:{section:mySecs()[0]?.id,title:(q.match(/on (.+)$/i)||q.match(/عن (.+)$/)||[])[1]||'New assignment',marks:num||10}}};
  if(A(/excuse|عذر/))return {reply:'',action:{tool:'excuse_decision',args:{student:s?.id,decision:A(/reject|رفض|ارفض/)?'Rejected':'Accepted'}}};
  if(A(/submit.*grades|ارسل العلامات|سلّم العلامات/))return {reply:'',action:{tool:'submit_grades',args:{section:mySecs()[0]?.id}}};
  if(s&&num)return {reply:'',action:{tool:'set_mark',args:{student:s.id,component:A(/second|الثاني/)?'second':A(/final|النهائي/)?'final':A(/coursework|الأعمال/)?'cw':'first',value:num}}};
  if(A(/office|ساعة مكتبية|ساعات مكتبية/))return {reply:'',action:{tool:'add_office_hour',args:{day:'Mon',time:'11:00'}}};
  if(A(/announce|اعلان|إعلان/))return {reply:'',action:{tool:'announce_section',args:{section:mySecs()[0]?.id,title:'Announcement'}}};
 }else{
  if(A(/graduat|تخرج|خريج|hours until|ساعة/)&&!A(/register|سجل/)){const x=ins()[0];return {reply:T(x.t)+' — '+T(x.d)}}
  if(A(/drop|اسحب/))return {reply:'',action:{tool:'drop',args:{course:c?.code}}};
  if(A(/register|سجلني|سجّلني|سجل/))return {reply:'',action:{tool:'register',args:{course:c?.code}}};
  if(A(/excuse|عذر/))return {reply:'',action:{tool:'submit_excuse',args:{course:c?.code||mySecsS()[0]?.id,date,reason:L?'مرضي':'Medical'}}};
  if(A(/certificate|transcript|شهادة|كشف|request|طلب/))return {reply:'',action:{tool:'request_service',args:{type:A(/transcript|كشف/)?'Transcript (official)':'Enrolment certificate'}}};
  if(A(/office|book|احجز|موعد|المرشد/))return {reply:'',action:{tool:'book_office_hour',args:{instructor:f?.id,topic:L?'استشارة أكاديمية':'Academic advice'}}};
  if(A(/pay|ادفع|أدفع|دفع/))return {reply:'',action:{tool:'pay',args:{amount:num}}};
 }
 return {reply:localAnswer(q,AICTX[U.plat]())}}

// Voice input (Web Speech API): Arabic uses ar-JO, English en-US.
let REC=null;
const VMSG={blocked:'The microphone is blocked here. Allow it in the browser (the lock icon next to the address), or press Win+H on Windows and speak.',net:'Speech recognition is not available in this app or browser. Open the link in Chrome or Edge, or press Win+H on Windows to dictate.',nomic:'No microphone was found on this device.',none:'I did not hear anything. Press the mic and speak right away.'};
function vmsg(k){const m=tr(VMSG[k]);toast(m);const h=U.chat&&U.chat[U.plat+U.user];if(h&&U.page==='ai'){h.push({r:'b',t:m});render();scrollChat()}}
ACT.mic=()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){vmsg('net');return}
 if(REC){REC.stop();return}
 const r=new SR();r.lang=LANG==='ar'?'ar-JO':'en-US';r.interimResults=true;r.maxAlternatives=1;REC=r;
 const b=document.querySelector('[data-act="mic"]');if(b)b.classList.add('rec');const i=$('askq');if(i)i.placeholder=tr('Listening…');
 let txt='',err='';r.onresult=e=>{txt=Array.from(e.results).map(x=>x[0].transcript).join(' ');const q=$('askq');if(q)q.value=txt};
 // "network" is what the Claude desktop app and some Chromium builds return: the API exists but has no speech service behind it.
 r.onerror=e=>{err=e.error||'error'};
 r.onend=()=>{REC=null;const b=document.querySelector('[data-act="mic"]');if(b)b.classList.remove('rec');const q=$('askq');if(q)q.placeholder=tr('Type or speak a request… (Arabic or English)');
  if(txt.trim()){ask(txt.trim());return}
  vmsg({'not-allowed':'blocked','service-not-allowed':'blocked',network:'net','audio-capture':'nomic','language-not-supported':'net'}[err]||'none')};
 try{r.start()}catch(e){REC=null;if(b)b.classList.remove('rec');vmsg('net')}};
