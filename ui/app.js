// JadarAI screens, part 3: the shell. Routing, sign-in state, one handler for every button, and live refresh.
(function () {
'use strict';
const UI = window.UI, C = window.JCORE, { L, esc, ic, say } = UI, $ = (s, r = document) => r.querySelector(s);
const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem('jui_' + k); localStorage.setItem('jui_' + k, v); } catch { /* storage is off */ } return null; }; UI.keep = keep;
const PORTS = ['admin', 'faculty', 'student'], FIRST = { admin: ['dash', 'requests', 'ai', 'students'], faculty: ['dash', 'attendance', 'ai', 'grading'], student: ['dash', 'courses', 'ai', 'register'] };

// ---------- names inside stored titles ----------
let names = null; const KIND = { Homework: 'الواجب', Quiz: 'اختبار', Lecture: 'محاضرة' };
UI.loc = (t) => { if (UI.lang !== 'ar' || !t) return t || ''; if (!names && UI.S?.courses) names = Object.fromEntries(Object.values(UI.S.courses).map((c) => [c.name, c.ar])); return String(t).replace(/\b(Homework|Quiz|Lecture) (\d+): ([^:،()]+(?:\([^)]*\))?)/g, (m, k, n, r) => `${KIND[k]} ${n}: ${names?.[r.trim()] || r}`).replace(/Course outline: (.+)/, 'خطة المادة: $1').replace(/([\d,.]+) JD\b/g, '$1 دينار').replace(/ → /g, ' ← '); };
const loc0 = UI.loc, dated = (t) => String(t).replace(/\b(20\d\d-\d\d-\d\d)\b/g, (d) => UI.date(d).replace(/<[^>]+>/g, '')); UI.loc = (t) => dated(loc0(t));

// ---------- messages ----------
let tt = 0;
UI.toast = (m, o = {}) => { const t = $('#toast'); t.className = 'toast ' + (o.bad ? 'bad' : ''); t.innerHTML = `<div>${o.bad ? ic('x') : ic('check')}<b>${esc(typeof m === 'string' ? m : say(m))}</b></div>${o.more || ''}`; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, o.long ? 9000 : o.bad ? 6500 : 4200); };
// After an operation: what came back, who was told, and where the result can be seen.
const told = (r) => { const l = [['student', 'student', 'students', 'طالب واحد', 'طالبين', 'طلاب', 'طالب'], ['faculty', 'instructor', 'instructors', 'مدرّس واحد', 'مدرّسين اثنين', 'مدرّسين', 'مدرّس'], ['admin', 'office', 'offices', 'جهة إدارية وحدة', 'جهتين إداريتين', 'جهات إدارية', 'جهة إدارية']].filter(([k]) => r.told?.[k]).map(([k, e1, e2, a1, a2, a3, a4]) => { const n = r.told[k]; return L(`${n} ${n === 1 ? e1 : e2}`, n === 1 ? a1 : n === 2 ? a2 : n < 11 ? `${n} ${a3}` : `${n} ${a4}`); }); return l.join(L(', ', '، ')); };
UI.receipt = (r) => { const o = C.OPS.get(r.op), who = told(r), next = [r.next && !String(r.next).includes('/') ? UI.portal + '/' + r.next : r.next, ...(o?.shows || [])].filter(Boolean).find((q) => q.startsWith(UI.portal + '/') && q !== UI.portal + '/' + UI.page && C.pageOpen(UI.S?.user, UI.portal, q.split('/')[1])); UI.toast(r.msg, { long: !!(who || next), more: who || next ? `<div class="tmore">${who ? `<span>${ic('bell')}${esc(L('Notified: ', 'وصل إشعار: ') + who)}</span>` : ''}${next ? UI.go(next.split('/')[1], L('See it in: ', 'شوفها بـ: ') + say(C.PAGES[UI.portal][next.split('/')[1]][2]), 'ghost sm') : ''}</div>` : '' }); };
UI.modal = (html, cls) => { const m = $('#modal'); m.innerHTML = `<div class="mbox ${cls || ''}" role="dialog" aria-modal="true">${UI.view('close', L('Close', 'إغلاق'), null, 'x', 'x')}<div id="mbody">${html}</div></div>`; m.hidden = false; const f = $('#mbody input:not([type=hidden]),#mbody select,#mbody textarea,#mbody button', m) || $('.x', m); if (f) f.focus(); };
UI.shut = () => { $('#modal').hidden = true; $('#modal').innerHTML = ''; UI.modalKey = null; if (UI.camera) UI.camera(); };
// What a button is linked to, as a card. The same facts are in the system map and in the documentation.
UI.linkCard = (name) => {
  const r = C.mapRows().find((q) => q.name === name); if (!r) return ''; const pg = (l) => l.map((ref) => { const [p, id] = ref.split('/'); return p === UI.portal && C.pageOpen(UI.S?.user, p, id) ? UI.go(id, say(C.PAGES[p][id][2]), 'ghost sm') : `<span class="pill">${esc(say(C.pageTitle(ref)))}</span>`; }).join(' ');
  return `<ol class="chain">${[[L('Who presses it', 'مين بضغطه'), esc(say(r.who))], [L('Where it is', 'وين موجود'), pg(r.at)], [L('What it needs', 'شو بده'), esc(r.needs.map(say).join(L(', ', '، '))) || L('Nothing', 'ولا إشي')], r.does && [L('What it changes', 'شو بغيّر'), esc(say(r.does))], [L('What you get back', 'شو برجعلك'), esc(say(r.gives))], r.kind === 'op' && [L('Who is told', 'مين بوصله إشعار'), r.tells.length ? r.tells.map((t) => `<span class="pill">${esc(say(C.PORTALS[t]))}</span>`).join(' ') : L('No one; it concerns you only', 'ولا حدا؛ بخصك إنت بس')], r.shows.length && [L('Where it leads', 'لوين بودّي'), pg(r.shows)], r.kind === 'op' && [L('Written to', 'وين بنكتب'), L('The university database, and one row in the audit log', 'قاعدة بيانات الجامعة، وسطر بسجل العمليات')]].filter(Boolean).map(([k, v]) => `<li><b>${esc(k)}</b><div>${v}</div></li>`).join('')}</ol>`;
};

// ---------- routing ----------
const parse = () => { const [p, q, ...a] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/'); return PORTS.includes(p) ? { portal: p, page: q || 'dash', arg: a } : { portal: 'public', page: C.PAGES.public[p] ? p : 'home', arg: [q, ...a].filter(Boolean) }; };
UI.to = (portal, page, arg) => { const h = '#/' + (portal === 'public' ? [page] : [portal, page]).concat(arg || []).join('/'); if (location.hash === h) route(); else location.hash = h; };
UI.goPage = (page, sel) => { Object.assign(UI.sel, sel || {}); UI.shut(); UI.menu = false; UI.to(UI.portal, page); };
let last = '';
async function route() {
  const r = parse(), moved = r.portal !== UI.portal; UI.shut(); UI.menu = false;
  if (moved) { UI.S = null; UI.data = {}; UI.sel = {}; names = null; UI.link.listen(null); }
  Object.assign(UI, r); if (r.portal !== 'public' && !UI.S) { try { await UI.refresh(true); } catch (e) { if (e.status !== 401) UI.toast(e, { bad: true }); UI.want = r; UI.portal = 'public'; UI.page = 'home'; UI.arg = []; UI.sel.portal = r.portal; history.replaceState(null, '', '#/home'); } }
  if (UI.portal !== 'public') { UI.want = null; if (!C.pageOpen(UI.S.user, UI.portal, UI.page) || !UI.pages[UI.portal][UI.page]) UI.page = 'dash'; }
  UI.every = null; const key = UI.portal + '/' + UI.page; UI.data = {}; render(); if (key !== last) { last = key; const c = $('.content'); if (c && UI.phone()) c.scrollTop = 0; window.scrollTo(0, 0); const h = $('.content h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
}
UI.refresh = async (first) => { const s = await UI.link.call(UI.portal, 'state'); UI.S = s; names = null; if (first) UI.link.listen(UI.portal, onLive, signedOut); };
let busyLive = false, again = false;
async function onLive(e) {
  if (e && e.mine) return; if (busyLive) { again = true; return; } busyLive = true;
  try { const old = UI.S?.unread || 0; await UI.refresh(); render(); if (e && e.told && UI.S.unread > old) { const n = UI.S.notifs[0]; if (n) UI.toast(UI.loc(L(n.text, n.ar || n.text)), { long: true, more: n.page && C.PAGES[UI.portal][n.page] ? `<div class="tmore">${UI.go(n.page, L('Open', 'افتح'), 'ghost sm')}</div>` : '' }); } } catch (x) { if (x.status === 401) signedOut(); } finally { busyLive = false; if (again) { again = false; onLive(e); } }
}
const signedOut = () => { UI.S = null; UI.link.listen(null); UI.toast({ en: 'Your session has ended. Sign in again', ar: 'انتهت الجلسة. سجّل دخولك من جديد' }, { bad: true }); UI.to('public', 'home'); };

// ---------- drawing: half-written forms and the cursor stay where they were ----------
const fkey = (f) => f.dataset.op + '|' + f.dataset.in, dirty = new Map();
const remember = () => { document.querySelectorAll('form[data-dirty]').forEach((f) => { const v = {}; [...f.elements].forEach((e) => { if (e.name && e.type !== 'file') v[e.name + '|' + (e.dataset.list || e.type === 'radio' ? e.value : '')] = e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value; }); const files = [...f.querySelectorAll('input[type=file]')].filter((i) => i.files.length); dirty.set(fkey(f), { v, files }); }); };
const restore = () => document.querySelectorAll('form[data-op]').forEach((f) => { const d = dirty.get(fkey(f)); if (!d) return; f.dataset.dirty = '1'; [...f.elements].forEach((e) => { const k = e.name + '|' + (e.dataset.list || e.type === 'radio' ? e.value : ''); if (e.name && e.type !== 'file' && k in d.v) { if (e.type === 'checkbox' || e.type === 'radio') e.checked = d.v[k]; else e.value = d.v[k]; } }); d.files.forEach((i) => { const n = f.querySelector(`input[type=file][name="${i.name}"]`); if (n) { i.id = n.id; n.replaceWith(i); i.parentElement.querySelector('em').textContent = i.files[0].name; } }); });
UI.phone = () => UI.mobile || innerWidth <= 760;
function render() {
  const a = document.activeElement, live = a && a.dataset ? a.dataset.live : null, fk = a && a.form && a.form.dataset.op ? [fkey(a.form), a.name] : null, pos = a && 'selectionStart' in a && /^(text|search|textarea|tel|url|password)$/.test(a.type) ? a.selectionStart : null; remember(); dirty.forEach((d, k) => { if (d.page && d.page !== UI.portal + UI.page) dirty.delete(k); else d.page = UI.portal + UI.page; });
  const c = $('.content'), top = c ? c.scrollTop : 0, side = $('.side')?.scrollTop; document.documentElement.lang = UI.lang; document.documentElement.dir = UI.lang === 'ar' ? 'rtl' : 'ltr'; document.title = (UI.portal === 'public' ? '' : say(C.PAGES[UI.portal][UI.page][2]) + ' · ') + 'JadarAI'; document.body.classList.toggle('explaining', UI.explain);
  let html; try { html = UI.pages[UI.portal][UI.page](); } catch (e) { console.error(e); html = UI.empty(L('This page could not be drawn. Reload it', 'ما قدرت أرسم الصفحة. حدّثها')); }
  $('#app').innerHTML = UI.portal === 'public' ? html : shell(html); const n = $('.content'); if (n && top) n.scrollTop = top; if (side) { const q = $('.side'); if (q) q.scrollTop = side; } restore();
  let f = null; if (live) f = $(`[data-live="${CSS.escape(live)}"]`); else if (fk) f = [...document.querySelectorAll('form[data-op]')].find((q) => fkey(q) === fk[0])?.elements[fk[1]]; if (f && f.focus) { f.focus({ preventScroll: true }); if (pos != null) try { f.setSelectionRange(pos, pos); } catch { /* not a text field */ } }
  const h = UI.after[UI.portal + '/' + UI.page]; if (h) h(); UI.flash();
}
UI.render = render;

const unreadMsgs = () => (UI.S.threads || []).reduce((s, t) => s + t.unread, 0);
const badge = (id) => (id === 'notif' ? UI.S.unread : id === 'messages' ? unreadMsgs() : UI.S.todo.filter((t) => t.page === id && t.level !== 'info').length);
const nav = () => Object.entries(C.PAGES[UI.portal]).filter(([id]) => C.pageOpen(UI.S.user, UI.portal, id));
const item = (id, p) => { const b = badge(id); return `<button type="button" class="${UI.page === id ? 'on' : ''}"${UI.page === id ? ' aria-current="page"' : ''} data-do="go" data-to="${id}">${ic(p[1])}<span>${esc(say(p[2]))}</span>${b ? `<span class="badge">${b}</span>` : ''}</button>`; };
const groups = (each) => { let g = ''; return nav().map(([id, p]) => { const h = p[0].en !== g ? `<div class="slab">${esc(say(p[0]))}</div>` : ''; g = p[0].en; return h + each(id, p); }).join(''); };
const seg = () => `<div class="seg" role="group" aria-label="${esc(L('Platform', 'المنصة'))}">${PORTS.map((p) => `<button type="button" class="${UI.portal === p ? 'on' : ''}" data-do="portal" data-portal="${p}">${esc(L({ admin: 'Admin', faculty: 'Faculty', student: 'Student' }[p], { admin: 'الإدارة', faculty: 'الهيئة', student: 'الطالب' }[p]))}</button>`).join('')}</div>`;
const roleText = () => { const u = UI.S.user; return u.role === 'admin' ? say(C.ROLES[u.adminRole]) : u.role === 'faculty' ? UI.tr(u.title) : UI.tr(u.title) || u.username; };
UI.langBtn = (cls) => `<button type="button" class="${cls || 'ib lang'}" data-do="lang" lang="${UI.lang === 'ar' ? 'en' : 'ar'}">${UI.lang === 'ar' ? 'English' : 'العربية'}</button>`;
const explainBtn = () => `<button type="button" class="ib ${UI.explain ? 'on' : ''}" data-do="explain" aria-pressed="${UI.explain}" title="${esc(L('Explain the buttons', 'شرح الأزرار'))}" aria-label="${esc(L('Explain the buttons', 'شرح الأزرار'))}">${ic('help')}</button>`;
const strip = () => (UI.explain ? `<div class="expl" role="status">${ic('help')}<span>${esc(L('Explain mode is on: press any button to see what it is linked to. Nothing will run.', 'وضع الشرح شغال: اضغط أي زر لتشوف وين مربوط. ما رح يتنفذ إشي.'))}</span>${UI.view('explain', L('Turn it off', 'وقّفه'), null, 'ghost sm')}</div>` : '');
function shell(html) {
  const u = UI.S.user, page = C.PAGES[UI.portal][UI.page];
  if (UI.phone()) {
    const frame = UI.mobile && innerWidth > 760, tabs = FIRST[UI.portal].filter((id) => C.pageOpen(u, UI.portal, id));
    const inner = `${frame ? `<div class="sbar" aria-hidden="true"><span>${UI.ltr(UI.S.now.slice(11))}</span><span><i></i></span></div>` : ''}<div class="mtop"><b class="brand"><i></i>${esc(say(page[2]))}</b><div class="row">${UI.langBtn('ib lang')}${UI.view('go', L('Notifications', 'الإشعارات'), { to: 'notif' }, 'ib', 'bell').replace('</button>', (UI.S.unread ? `<span class="badge">${UI.S.unread}</span>` : '') + '</button>')}</div></div>${strip()}<main class="content">${html}</main><nav class="mnav">${tabs.map((id) => `<button type="button" class="${UI.page === id ? 'on' : ''}" data-do="go" data-to="${id}">${ic(C.PAGES[UI.portal][id][1])}<span>${esc(say(C.PAGES[UI.portal][id][2]).split(/ & | و(?=ال)/)[0])}</span></button>`).join('')}<button type="button" class="${UI.menu ? 'on' : ''}" data-do="menu" aria-expanded="${!!UI.menu}">${ic('more')}<span>${esc(L('More', 'المزيد'))}</span></button></nav>${UI.menu ? `<div class="mmenu"><div class="row sp"><b>${esc(UI.nm(u))}</b>${UI.view('menu', L('Close', 'إغلاق'), null, 'ib', 'x')}</div><p class="small mute">${esc(roleText())}</p>${seg()}<button type="button" class="sbtn" data-do="search">${ic('search')}<span>${esc(L('Search', 'بحث'))}</span></button>${groups(item)}<div class="row mfoot">${UI.view('explain', L('Explain the buttons', 'شرح الأزرار'), null, 'ghost sm')}${UI.view('logout', L('Sign out', 'تسجيل الخروج'), null, 'ghost sm')}</div></div>` : ''}`;
    return frame ? `<div class="phonewrap"><div class="viewbar">${UI.view('mobile', L('Back to the web view', 'رجوع لعرض الويب'), null, 'ghost sm')}</div><div class="phone">${inner}</div></div>` : `<div class="phone full">${inner}</div>`;
  }
  return `<a class="skip" href="#main">${esc(L('Skip to the page', 'انتقل للصفحة'))}</a><div class="shell"><nav class="side" aria-label="${esc(L('Pages', 'الصفحات'))}"><div class="brand"><i></i>JadarAI</div>${seg()}<button type="button" class="sbtn" data-do="search">${ic('search')}<span>${esc(L('Search', 'بحث'))}</span><kbd>Ctrl K</kbd></button>${groups(item)}<div class="sfoot"><div class="av" aria-hidden="true">${esc(UI.initials(UI.nm(u)))}</div><div><b>${esc(UI.nm(u))}</b><span>${esc(roleText())}</span></div></div></nav>
<div class="main"><header class="top"><div class="crumb">${esc(say(C.PORTALS[UI.portal]))} / <b>${esc(say(page[2]))}</b></div><div class="tools"><span class="small mute">${esc(L(UI.S.settings.semester, UI.S.settings.semester_ar))}</span>${explainBtn()}${UI.langBtn()}<button type="button" class="ib" data-do="go" data-to="notif" aria-label="${esc(L('Notifications', 'الإشعارات'))}">${ic('bell')}${UI.S.unread ? `<span class="badge">${UI.S.unread}</span>` : ''}</button>${UI.view('mobile', L('Phone view', 'عرض الموبايل'), null, 'ib', 'phone')}${UI.view('logout', L('Sign out', 'تسجيل الخروج'), null, 'ib', 'exit')}</div></header>${strip()}<main class="content" id="main">${html}</main></div></div>`;
}

// ---------- running an operation ----------
const running = new Set(); UI.busy = () => running.size > 0;
UI.run = async (op, input, el, o = {}) => {
  const key = op + JSON.stringify(input); if (running.has(key)) return null; running.add(key); if (el) { el.disabled = true; el.classList.add('wait'); }
  try { const r = await UI.link.call(UI.portal === 'public' ? null : UI.portal, 'op/' + op, input); if (UI.S) await UI.refresh(); if (o.form) { dirty.delete(fkey(o.form)); delete o.form.dataset.dirty; } if (!o.stay) UI.shut(); const h = UI.did[op]; if (h) await h(r, input); render(); if (!o.quiet) UI.receipt(r); return r; } catch (e) { if (e.status === 401 && UI.portal !== 'public') { signedOut(); return null; } if (o.err) { o.err.textContent = say(e); o.err.hidden = false; o.err.scrollIntoView({ block: 'nearest' }); } else UI.toast(e.en ? e : { en: 'Something went wrong', ar: 'صار خطأ' }, { bad: true }); if (!e.en) console.error(e); return null; } finally { running.delete(key); if (el && el.isConnected) { el.disabled = false; el.classList.remove('wait'); } }
};
UI.did = {}; UI.got = {}; UI.data = {}; UI.collect = {}; UI.doing = {};
UI.look = async (name, input) => UI.link.call(UI.portal === 'public' ? null : UI.portal, 'read/' + name, input);
UI.read = async (name, input, el) => { if (el) el.classList.add('wait'); try { const d = await UI.look(name, input); if (UI.got[name]) await UI.got[name](d, input); else { UI.data[name] = d; render(); } return d; } catch (e) { UI.toast(e.en ? e : { en: 'Something went wrong', ar: 'صار خطأ' }, { bad: true }); if (!e.en) console.error(e); return null; } finally { if (el) el.classList.remove('wait'); } };
// Ask before anything that cannot simply be undone, and say who will be told.
UI.ask = (op, input, form) => { const o = C.OPS.get(op); UI.pending = { op, input, form }; UI.modal(`<h2>${esc(say(o.t))}</h2><p>${esc(say(o.does))}.</p>${o.tells?.length ? `<p class="small mute">${ic('bell')} ${esc(L('Notified: ', 'رح يوصل إشعار لـ: ') + o.tells.map((t) => say(C.PORTALS[t])).join(L(', ', '، ')))}</p>` : ''}<p class="ferr" role="alert" hidden></p><div class="row end"><button type="button" class="ghost" data-do="close">${esc(L('Go back', 'رجوع'))}</button><button type="button" data-do="op" data-op="${op}" data-sure="1">${esc(L('Yes, do it', 'أيوه، نفّذ'))}</button></div>`); };
const gather = async (f, add) => { const own = UI.collect[f.dataset.op]; const o = { ...JSON.parse(f.dataset.in || '{}'), ...(add || {}) }; if (own) return { ...o, ...(await own(f)) }; const lists = {};
  for (const e of [...f.elements]) { if (!e.name || e.disabled || e.type === 'submit' || e.name.endsWith('__mine')) continue; if (e.type === 'file') { const m = f.elements[e.name + '__mine']; if (e.files.length) o[e.name] = await UI.readFile(e.files[0]); else if (m && m.value) o[e.name] = { id: m.value, name: m.selectedOptions[0].text }; } else if (e.dataset.list) { (lists[e.name] ||= []); if (e.checked) lists[e.name].push(e.value); } else if (e.type === 'checkbox') o[e.name] = e.checked; else if (e.type === 'radio') { if (e.checked) o[e.name] = e.value; } else if (e.value !== '') o[e.name] = e.value.trim ? e.value.trim() : e.value; else if (o[e.name] === undefined && !e.required) o[e.name] = ''; }
  return { ...o, ...lists }; };
const setSel = (s) => { const i = s.indexOf('='); const v = s.slice(i + 1); if (v) UI.sel[s.slice(0, i)] = v; else delete UI.sel[s.slice(0, i)]; };

// ---------- view buttons ----------
const V = UI.views = {
  go: (d) => UI.goPage(d.to, d.sel ? JSON.parse(d.sel) : null),
  portal: async (d) => { if (d.portal === UI.portal) return; UI.shut(); UI.to(d.portal, 'dash'); },
  logout: async () => { await UI.link.call(UI.portal, 'logout').catch(() => {}); UI.link.listen(null); UI.S = null; UI.sel = {}; UI.to('public', 'home'); },
  lang: () => { UI.lang = UI.lang === 'ar' ? 'en' : 'ar'; keep('lang', UI.lang); UI.shut(); render(); },
  mobile: () => { UI.mobile = !UI.mobile; keep('mobile', UI.mobile ? '1' : ''); UI.menu = false; render(); },
  menu: () => { UI.menu = !UI.menu; render(); },
  explain: () => { UI.explain = !UI.explain; UI.menu = false; UI.shut(); render(); },
  close: (d) => { if (d.set) { setSel(d.set); render(); } else UI.shut(); },
  tab: (d) => { setSel(d.set); render(); }, pick: (d) => { if (d.set) { d.set.split('&').forEach(setSel); render(); } }, filter: (d) => { if (d.set) { setSel(d.set); render(); } }, show: (d) => { d.set.split('&').forEach(setSel); render(); const f = $('.fold:not([data-seen]) input, .fold select, .fold textarea'); if (f && /^f:/.test(d.set)) f.focus({ preventScroll: true }), f.closest('.fold').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
  openfile: async (d) => { try { await UI.link.file(UI.portal, d.id, d.name, !!d.down); } catch (e) { UI.toast(e, { bad: true }); } },
  print: () => window.print(),
  prefill: (d) => { Object.assign(UI.sel, JSON.parse(d.sel)); render(); const f = $('.fold'); if (f) f.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
  search: () => { UI.modal(`<div class="cmd"><label class="vh" for="cmdq">${esc(L('Search', 'بحث'))}</label><input id="cmdq" type="search" data-do="search" placeholder="${esc(L('A page, a button, a student or a course', 'صفحة، زر، طالب أو مادة'))}" autocomplete="off"><div id="cmdr"></div></div>`, 'cmdm'); palette(''); $('#cmdq').focus(); },
  reset: () => { if (UI.link.reset) UI.link.reset(); },
};
const palette = (q) => {
  const n = C.text.flat(q), hit = (...t) => !n || C.text.has(t.join(' '), n), o = []; if (!UI.S) return;
  nav().forEach(([id, p]) => { if (hit(p[2].en, p[2].ar)) o.push([p[1], say(p[2]), L('Page', 'صفحة'), id]); });
  if (n) { C.OPS.forEach((d) => { if (UI.S.can.includes(d.name) && hit(...Object.values(d.t), ...Object.values(d.does))) { const at = d.at.find((r) => r.startsWith(UI.portal + '/')); if (at) o.push(['route', say(d.t), say(C.PAGES[UI.portal][at.split('/')[1]][2]), at.split('/')[1], { flash: d.name }]); } });
    (UI.S.students || []).filter((s) => hit(s.id, s.name, s.name_ar)).slice(0, 6).forEach((s) => o.push(['users', UI.nm(s), s.id, 'students', { q_students: s.id }])); if (UI.portal === 'faculty') UI.S.contacts.filter((s) => hit(s.key, s.name, s.name_ar)).slice(0, 6).forEach((s) => o.push(['chat', UI.nm(s), L('Message', 'رسالة'), 'messages', { with: s.key }]));
    UI.S.sections.filter((s) => hit(s.course, s.name, s.name_ar)).slice(0, 6).forEach((s) => o.push(['book', `${UI.nm(s)} ${s.course}-${s.no}`, L('Section', 'شعبة'), { admin: 'timetable', faculty: 'sections', student: 'courses' }[UI.portal], UI.portal === 'admin' ? { q_sections: s.course } : { sec: s.id }])); }
  $('#cmdr').innerHTML = o.slice(0, 14).map(([i, t, s, to, sel]) => `<button type="button" class="cmdi" data-do="go" data-to="${esc(to)}"${sel ? ` data-sel="${esc(JSON.stringify(sel))}"` : ''}>${ic(i)}<span>${esc(t)}</span><small>${esc(s)}</small></button>`).join('') || UI.empty(L('Nothing matches', 'ما في نتائج'), 'search');
};

// ---------- one listener for every button ----------
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-do]'); if (!b || b.tagName !== 'BUTTON') { if (e.target.id === 'modal') UI.shut(); return; }
  const d = b.dataset, act = d.do; if (b.type === 'submit' && !UI.explain) return;
  if (UI.explain && !['go', 'tab', 'close', 'explain', 'lang', 'mobile', 'menu', 'portal', 'show', 'pick', 'filter', 'logout'].includes(act)) { e.preventDefault(); const n = act === 'op' || act === 'read' ? d.op : act; UI.modal(`<p class="small mute">${esc(L('What this button is linked to', 'هاد الزر وين مربوط'))}</p><h2>${esc(say((C.mapRows().find((r) => r.name === n) || {}).t))}</h2>${UI.linkCard(n)}`); return; }
  if (b.getAttribute('aria-disabled') === 'true') { UI.toast(b.title || { en: 'Not available now', ar: 'مش متاح هلأ' }, { bad: true }); return; }
  if (act === 'op') { if (d.sure) { const p = UI.pending; UI.pending = null; await UI.run(p.op, p.input, b, { form: p.form, err: $('#mbody .ferr') }) || (UI.pending = p); return; } const i = JSON.parse(d.in || '{}'); if (UI.doing[d.op]) { UI.doing[d.op](i, b); return; } if (C.OPS.get(d.op).confirm) { UI.ask(d.op, i); return; } await UI.run(d.op, i, b); return; }
  if (act === 'read') { await UI.read(d.op, JSON.parse(d.in || '{}'), b); return; }
  if (V[act]) await V[act](d, b); else console.error('No handler for', act);
});
document.addEventListener('submit', async (e) => {
  e.preventDefault(); const f = e.target, b = e.submitter || f.querySelector('[type=submit]'); if (b.getAttribute('aria-disabled') === 'true') { UI.toast({ en: 'This action belongs to another role', ar: 'هاي العملية من صلاحية دور ثاني' }, { bad: true }); return; }
  const act = b.dataset.do, err = f.querySelector('.ferr'); if (err) err.hidden = true; if (act !== 'op' && act !== 'read') { await V[act](b.dataset, b, f); return; }
  let input; try { input = await gather(f, JSON.parse(b.dataset.add || '{}')); } catch (x) { if (err) { err.textContent = say(x.en ? x : { en: 'The file could not be read', ar: 'ما قدرت أقرأ الملف' }); err.hidden = false; } return; }
  if (act === 'read') { await UI.read(f.dataset.op, input, b); return; } if (C.OPS.get(f.dataset.op).confirm) { UI.ask(f.dataset.op, input, f); return; } await UI.run(f.dataset.op, input, b, { form: f, err });
});
let lt = 0;
document.addEventListener('input', (e) => { const t = e.target; if (t.form && t.form.dataset.op) t.form.dataset.dirty = '1'; if (t.id === 'cmdq') { palette(t.value); return; } if (t.dataset.live && t.tagName === 'INPUT') { UI.sel[t.dataset.live] = t.value; if (UI.portal !== 'public') { clearTimeout(lt); lt = setTimeout(render, 140); } } if (UI.typing) UI.typing(t); });
document.addEventListener('change', (e) => { const t = e.target; if (t.dataset.file && t.files[0]) { t.parentElement.querySelector('em').textContent = t.files[0].name; if (t.form) t.form.dataset.dirty = '1'; } if (t.dataset.live && t.tagName === 'SELECT') { if (t.value) UI.sel[t.dataset.live] = t.value; else delete UI.sel[t.dataset.live]; render(); } if (UI.changed) UI.changed(t); });
document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && UI.S) { e.preventDefault(); V.search(); } if (e.key === 'Escape' && !$('#modal').hidden) UI.shut(); if (e.target.id === 'cmdq' && e.key === 'Enter') { const f = $('#cmdr .cmdi'); if (f) f.click(); } if (e.key === 'Tab' && !$('#modal').hidden) { const l = [...$('#modal').querySelectorAll('button,input,select,textarea,a[href]')].filter((q) => !q.disabled && q.offsetParent); if (l.length) { if (e.shiftKey && document.activeElement === l[0]) { e.preventDefault(); l[l.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === l[l.length - 1]) { e.preventDefault(); l[0].focus(); } } } });
let wide = innerWidth > 760; addEventListener('resize', () => { const w = innerWidth > 760; if (w !== wide) { wide = w; render(); } }); addEventListener('hashchange', route);
setInterval(() => { if (UI.every) UI.every(); }, 1000);
UI.flash = () => { const n = UI.sel.flash; if (!n) return; delete UI.sel.flash; const b = document.querySelector(`.content [data-op="${CSS.escape(n)}"]`); if (b) { b.scrollIntoView({ block: 'center' }); b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 2600); } };

UI.start = async () => {
  UI.lang = keep('lang') || (/^en/.test(navigator.language || '') ? 'en' : 'ar'); UI.mobile = keep('mobile') === '1'; document.documentElement.lang = UI.lang; document.documentElement.dir = UI.lang === 'ar' ? 'rtl' : 'ltr';
  try { await UI.connect(); } catch (e) { console.error(e); $('#app').innerHTML = UI.empty(L('The system could not start in this browser. Try a recent version of Chrome, Edge, Safari or Firefox', 'ما قدر النظام يشتغل على هاد المتصفح. جرّب نسخة حديثة من Chrome أو Edge أو Safari أو Firefox')); return; }
  await route(); setInterval(() => { if (UI.S && !document.hidden) { const t = UI.S.today; UI.refresh().then(() => { if (UI.S.today !== t) render(); }).catch(() => {}); } }, 300000); document.body.dataset.ready = '1';
};
})();
