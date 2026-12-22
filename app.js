// JadarAI client: the assistant is the main screen; classic pages are the fallback.
import { STR, SUGGEST, KEY_AR, ENUM_AR } from './i18n.js';

const PORTAL = document.body.dataset.portal;
const ROOT = new URL('./', import.meta.url).href;
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const st = { files: [], lang: localStorage.getItem('jai_lang') || 'ar', user: null, tools: [], conv: null, busy: false, view: 'chat', speak: localStorage.getItem('jai_speak') === '1', ai: true };
const L = () => STR[st.lang];

// ---------- API ----------
async function api(path, body, method) {
  const res = await fetch('/api' + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', 'X-Portal': PORTAL },
    body: body ? JSON.stringify({ ...body, lang: st.lang }) : undefined,
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/login') { st.user = null; renderLogin(); throw new Error('signed out'); }
  if (!res.ok) throw Object.assign(new Error(data.error || res.statusText), { data, status: res.status });
  const old = res.headers.get('X-Data-As-Of'); if (old) alertBox(L().oldData + ' ' + old.split(', ').map((o) => { const [s, ...at] = o.split(' '); return `${L().portal[s]} (${at.join(' ')} UTC)`; }).join('، '));
  return data;
}

// ---------- tiny safe Markdown ----------
function inline(s) {
  return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>');
}
function md(src) {
  const lines = String(src || '').split('\n'); let out = ''; let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1] || '')) {
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      out += '<div class="tbl"><table><thead><tr>' + cells(l).map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>';
      i += 2; while (i < lines.length && /^\s*\|/.test(lines[i])) { out += '<tr>' + cells(lines[i]).map((c) => `<td dir="auto">${inline(c)}</td>`).join('') + '</tr>'; i++; }
      out += '</tbody></table></div>'; continue;
    }
    if (/^\s*([-*•]|\d+[.)])\s+/.test(l)) {
      const ordered = /^\s*\d/.test(l); out += ordered ? '<ol>' : '<ul>';
      while (i < lines.length && /^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) { out += '<li>' + inline(lines[i].replace(/^\s*([-*•]|\d+[.)])\s+/, '')) + '</li>'; i++; }
      out += ordered ? '</ol>' : '</ul>'; continue;
    }
    const h = l.match(/^#{1,4}\s+(.*)/);
    if (h) { out += `<h4>${inline(h[1])}</h4>`; i++; continue; }
    if (l.trim()) out += `<p>${inline(l)}</p>`;
    i++;
  }
  return out;
}

// ---------- shell ----------
function applyLang() {
  document.documentElement.lang = st.lang; document.documentElement.dir = st.lang === 'ar' ? 'rtl' : 'ltr';
  document.title = 'JadarAI · ' + L().portal[PORTAL];
}

function renderLogin(err) {
  applyLang();
  const demo = { admin: ['registrar', 'dean', 'head'], faculty: ['omar', 'rana', 'ahmad'], student: ['202310002', '202310001', '202210005'] }[PORTAL];
  document.body.innerHTML = `
  <main class="login">
    <form class="card glass" id="lf">
      <div class="brand"><img src="${ROOT}logo.png" alt=""><div><b>JadarAI</b><span>${esc(L().portal[PORTAL])}</span></div>
        <button type="button" class="ghost sm" id="lg">${esc(L().chooseLang)}</button></div>
      <h1>${esc(L().signin)}</h1>
      <label>${esc(L().username)}<input name="u" autocomplete="username" required></label>
      <label>${esc(L().password)}<input name="p" type="password" autocomplete="current-password" required></label>
      ${err ? `<p class="err">${esc(err)}</p>` : ''}
      <button class="wide">${esc(L().enter)}</button>
      <details class="demo"><summary>${esc(L().demo)}</summary><p>${demo.map((d) => `<code>${d}</code>`).join(' ')} · <code>Jadara@2026</code></p></details>
    </form>
    <nav class="portals">${['admin', 'faculty', 'student'].map((p) => `<a href="${ROOT}${p}/" data-sys="${p}" class="${p === PORTAL ? 'on' : ''}">${esc(L().portal[p])}</a>`).join('')}</nav>
  </main>`;
  // The other systems run on their own address.
  fetch('/api/systems').then((r) => r.json()).then((u) => document.querySelectorAll('[data-sys]').forEach((a) => { if (u[a.dataset.sys]) a.href = u[a.dataset.sys]; })).catch(() => {});
  $('#lg').onclick = () => { st.lang = st.lang === 'ar' ? 'en' : 'ar'; localStorage.setItem('jai_lang', st.lang); renderLogin(); };
  $('#lf').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('/login', { username: e.target.u.value, password: e.target.p.value, portal: PORTAL });
      boot();
    } catch (x) {
      renderLogin(x.data?.error === 'wrong_portal' ? L().wrongPortal + L().portal[x.data.role] : x.data?.error === 'wrong_credentials' ? L().wrong : x.message);
    }
  };
}

function renderShell() {
  applyLang();
  const u = st.user;
  const who = st.lang === 'ar' && u.nameAr ? u.nameAr : u.name;
  document.body.innerHTML = `
  <div class="app">
    <aside class="side glass" id="side">
      <div class="brand"><img src="${ROOT}logo.png" alt=""><div><b>JadarAI</b><span>${esc(L().portal[PORTAL])}</span></div></div>
      <div class="seg"><button data-v="chat" class="${st.view === 'chat' ? 'on' : ''}">${esc(L().assistant)}</button><button data-v="classic" class="${st.view === 'classic' ? 'on' : ''}" title="${esc(L().classic)}">${esc(L().pages)}</button></div>
      <div id="sidelist"></div>
      <div class="me"><div><b>${esc(who)}</b><span>${esc(u.adminRole ? L().role[u.adminRole] : u.title)}</span></div>
        <button class="ghost sm" id="logout">${esc(L().logout)}</button></div>
    </aside>
    <div class="scrim" id="scrim"></div>
    <section class="main">
      <header class="top">
        <button class="ghost icon only-m" id="menu" aria-label="menu">☰</button>
        <div class="crumb">${esc(st.view === 'chat' ? L().assistant : L().classic)}</div>
        <div class="tools">
          <button class="ghost sm" id="bell" title="${esc(L().notifications)}">🔔${st.unread ? `<i class="dot">${st.unread}</i>` : ''}</button>
          <button class="ghost sm ${st.speak ? 'on' : ''}" id="spk" title="${esc(L().speak)}">🔊</button>
          <button class="ghost sm" id="lang">${esc(L().chooseLang)}</button>
        </div>
      </header>
      <div id="view" class="view"></div>
    </section>
  </div>`;
  document.querySelectorAll('.seg button').forEach((b) => (b.onclick = () => { st.view = b.dataset.v; renderShell(); }));
  $('#logout').onclick = async () => { await api('/logout', {}); renderLogin(); };
  $('#lang').onclick = () => { st.lang = st.lang === 'ar' ? 'en' : 'ar'; localStorage.setItem('jai_lang', st.lang); renderShell(); };
  $('#spk').onclick = () => { st.speak = !st.speak; localStorage.setItem('jai_speak', st.speak ? '1' : '0'); $('#spk').classList.toggle('on', st.speak); if (!st.speak) speechSynthesis?.cancel(); };
  $('#bell').onclick = () => { st.view = 'classic'; renderShell(); openRead('my_notifications', { mark_read: true }); st.unread = 0; };
  $('#menu').onclick = () => document.body.classList.toggle('drawer');
  $('#scrim').onclick = () => document.body.classList.remove('drawer');
  if (st.view === 'chat') renderChat(); else renderClassic();
}

// ---------- assistant ----------
async function renderChatList() {
  const list = await api('/conversations').catch(() => []);
  $('#sidelist').innerHTML = `<button class="wide" id="nc">＋ ${esc(L().newChat)}</button><h6>${esc(L().chats)}</h6>
    <nav class="convs">${list.map((c) => `<a href="#" data-id="${esc(c.id)}" class="${c.id === st.conv ? 'on' : ''}">${esc(c.title || '…')}</a>`).join('')}</nav>`;
  $('#nc').onclick = () => { st.conv = null; renderChat(); document.body.classList.remove('drawer'); };
  document.querySelectorAll('.convs a').forEach((a) => (a.onclick = (e) => { e.preventDefault(); st.conv = a.dataset.id; renderChat(); document.body.classList.remove('drawer'); }));
}

function renderChat() {
  const u = st.user; const key = u.role === 'admin' ? u.adminRole : u.role;
  const first = (st.lang === 'ar' && u.nameAr ? u.nameAr : u.name).split(' ').slice(0, 2).join(' ');
  $('#view').innerHTML = `
    <div class="chat">
      <div class="msgs" id="msgs">
        <div class="hello" id="hello">
          <h1>${esc(L().hello)}${st.lang === 'ar' ? '،' : ','} ${esc(first)}</h1><h2>${esc(L().ask)}</h2><p>${esc(L().askSub)}</p>
          ${st.ai ? '' : `<p class="err">${esc(L().aiOff)}</p>`}
          <div class="chips">${(SUGGEST[st.lang][key] || []).map((s) => `<button class="chip">${esc(s)}</button>`).join('')}</div>
        </div>
      </div>
      <form class="composer glass" id="cf">
        <div class="att" id="att"></div>
        <div class="row">
        <button type="button" class="mic" id="clip" title="${esc(L().attach)}" aria-label="${esc(L().attach)}">📎</button>
        <input type="file" id="fi" multiple hidden accept="image/*,.pdf,.docx,.xlsx,.csv,.txt,.md,.json,.html">
        <button type="button" class="mic" id="mic" title="${esc(L().mic)}" aria-label="${esc(L().mic)}">🎙</button>
        <textarea id="ta" rows="1" placeholder="${esc(L().placeholder)}"></textarea>
        <button class="send" id="sendb" aria-label="${esc(L().send)}">➤</button>
        </div>
      </form>
    </div>`;
  renderChatList();
  const ta = $('#ta');
  ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight) + 'px'; };
  ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#cf').requestSubmit(); } };
  $('#cf').onsubmit = (e) => { e.preventDefault(); send(ta.value); };
  document.querySelectorAll('.chip').forEach((c) => (c.onclick = () => send(c.textContent)));
  $('#mic').onclick = toggleVoice;
  $('#clip').onclick = () => $('#fi').click();
  $('#fi').onchange = (e) => { [...e.target.files].forEach(upload); e.target.value = ''; };
  ta.onpaste = (e) => { const fs = [...(e.clipboardData?.files || [])]; if (fs.length) { e.preventDefault(); fs.forEach(upload); } };
  const chat = $('.chat');
  chat.ondragover = (e) => { e.preventDefault(); chat.classList.add('drop'); };
  chat.ondragleave = () => chat.classList.remove('drop');
  chat.ondrop = (e) => { e.preventDefault(); chat.classList.remove('drop'); [...e.dataTransfer.files].forEach(upload); };
  st.files = []; renderAtt();
  if (st.conv) loadTranscript();
}

async function loadTranscript() {
  const items = await api('/conversations/' + encodeURIComponent(st.conv)).catch(() => []);
  if (items.length) $('#hello')?.remove();
  items.forEach((m) => m.kind === 'action' ? addCard(m.action) : m.kind === 'files' ? addFiles(m.files) : addMsg(m.kind, m.text, m.files));
  scrollEnd();
}

const scrollEnd = () => { const m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight; };
function addMsg(kind, text, files) {
  const d = document.createElement('div'); d.className = 'msg ' + kind;
  d.innerHTML = kind === 'user' ? `${files?.length ? `<div class="ups">${files.map(fileChip).join('')}</div>` : ''}<p>${esc(text)}</p>` : md(text);
  $('#msgs').appendChild(d); scrollEnd(); return d;
}

function cardHtml(a) {
  const stLabel = { pending: L().pending, done: L().done, cancelled: L().cancelled, failed: L().failed }[a.status];
  return `<div class="card-h"><b>${esc(a.label)}</b><span class="badge ${esc(a.status)}">${esc(stLabel)}</span></div>
    <table>${(a.rows || []).map(([k, v]) => `<tr><th>${esc(k)}</th><td dir="auto">${esc(v)}</td></tr>`).join('')}</table>
    ${a.result ? `<p class="res ${esc(a.status)}">${esc(a.result)}</p>` : ''}
    ${a.status === 'pending' ? `<div class="btns"><button class="ok">${esc(L().confirm)}</button><button class="ghost no">${esc(L().cancel)}</button></div>` : ''}`;
}
function addCard(a, target) {
  const d = document.createElement('div'); d.className = 'action glass'; d.innerHTML = cardHtml(a);
  const wire = () => {
    d.querySelector('.ok')?.addEventListener('click', () => decide(true));
    d.querySelector('.no')?.addEventListener('click', () => decide(false));
  };
  const decide = async (yes) => {
    d.querySelectorAll('button').forEach((b) => (b.disabled = true));
    try { const r = await api(`/actions/${a.id}/${yes ? 'confirm' : 'cancel'}`, {}); d.innerHTML = cardHtml(r); if (r.result) say(r.result); }
    catch (e) { d.querySelectorAll('button').forEach((b) => (b.disabled = false)); alertBox(e.message); }
    wire();
  };
  wire();
  (target || $('#msgs')).appendChild(d); scrollEnd(); return d;
}

async function send(text) {
  text = String(text || '').trim();
  if (st.files.some((f) => f.uploading)) return alertBox(L().uploading);
  const files = st.files.filter((f) => f.id);
  if ((!text && !files.length) || st.busy) return;
  st.busy = true; $('#hello')?.remove(); $('#ta').value = ''; $('#ta').style.height = 'auto';
  st.files = []; renderAtt();
  addMsg('user', text || '📎', files);
  const wait = addMsg('assistant pending', ''); wait.innerHTML = `<p class="dots">${esc(L().thinking)}<i></i><i></i><i></i></p>`;
  try {
    const r = await api('/chat', { conversation_id: st.conv, message: text, file_ids: files.map((f) => f.id) });
    wait.remove();
    const newConv = !st.conv; st.conv = r.conversation_id;
    addMsg('assistant', r.reply); say(r.reply);
    if (r.files?.length) addFiles(r.files);
    r.actions.forEach((a) => addCard(a));
    if (newConv) renderChatList();
  } catch (e) {
    wait.className = 'msg assistant err'; wait.innerHTML = `<p>${esc(L().error)}: ${esc(e.message)}</p>`;
  } finally { st.busy = false; }
}

// ---------- files ----------
const fileUrl = (id) => window.JadarEngine.fileUrl(id);
const fileIcon = (m = '') => m.startsWith('image/') ? '🖼' : m.includes('pdf') ? '📕' : m.includes('sheet') || m.includes('csv') ? '📊' : m.includes('word') ? '📄' : '📝';
function fileChip(f) {
  return f.mime?.startsWith('image/') && f.id ? `<a class="thumb" href="${fileUrl(f.id)}" target="_blank" rel="noopener"><img src="${fileUrl(f.id)}" alt="${esc(f.name)}"></a>`
    : `<a class="fchip" href="${f.id ? fileUrl(f.id) : '#'}" target="_blank" rel="noopener">${fileIcon(f.mime)} ${esc(f.name)}</a>`;
}
function addFiles(files) {
  const d = document.createElement('div'); d.className = 'files glass';
  d.innerHTML = files.map((f) => `<a class="dl" href="${fileUrl(f.id, true)}" download="${esc(f.name)}">${fileIcon(f.mime)}<span><b>${esc(f.name)}</b><small>${Math.max(1, Math.round(f.size / 1024))} KB · ${esc(L().download)}</small></span></a>`).join('');
  $('#msgs').appendChild(d); scrollEnd();
}
function renderAtt() {
  const el = $('#att'); if (!el) return;
  el.innerHTML = st.files.map((f, i) => `<span class="fchip ${f.uploading ? 'busy' : ''}">${fileIcon(f.mime)} ${esc(f.name)}${f.uploading ? ' …' : ''}<button type="button" data-i="${i}" aria-label="remove">×</button></span>`).join('');
  el.querySelectorAll('button').forEach((b) => (b.onclick = () => { st.files.splice(Number(b.dataset.i), 1); renderAtt(); }));
}
// Photos are shrunk in the browser (max 2000 px) so they upload fast and fit the model's image limits.
function shrink(file) {
  return new Promise((resolve) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return resolve(null);
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 2000 / Math.max(img.width, img.height));
      if (k === 1 && file.size < 3e6) { URL.revokeObjectURL(url); return resolve(null); }
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => resolve(null); img.src = url;
  });
}
const readAsDataUrl = (file) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
async function upload(file) {
  if (st.files.length >= 10) return;
  if (file.size > 10 * 1024 * 1024 && !file.type.startsWith('image/')) return alertBox(L().tooBig);
  const entry = { name: file.name || 'image.png', mime: file.type, uploading: true }; st.files.push(entry); renderAtt();
  try {
    const small = await shrink(file);
    const data = small || await readAsDataUrl(file);
    const name = small ? entry.name.replace(/\.[a-z0-9]+$/i, '') + '.jpg' : entry.name;
    const r = await api('/files', { name, mime: small ? 'image/jpeg' : file.type, data });
    Object.assign(entry, r, { uploading: false });
  } catch (e) {
    st.files.splice(st.files.indexOf(entry), 1);
    alertBox(e.message === 'unsupported_type' ? L().badType : e.message === 'too_large' ? L().tooBig : e.message);
  }
  renderAtt();
}

// ---------- voice ----------
let rec = null;
function toggleVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alertBox(L().noVoice);
  if (rec) { rec.stop(); return; }
  rec = new SR(); rec.lang = st.lang === 'ar' ? 'ar-JO' : 'en-US'; rec.interimResults = true; rec.continuous = false;
  const mic = $('#mic'), ta = $('#ta'); mic.classList.add('rec'); ta.placeholder = L().listening;
  let finalText = '', interim = '', err = '';
  rec.onresult = (e) => {
    interim = ''; finalText = '';
    for (const r of e.results) (r.isFinal ? (finalText += r[0].transcript) : (interim += r[0].transcript));
    ta.value = finalText || interim; ta.oninput();
  };
  // Explain every failure instead of ending silently. "network" is what the Claude desktop app and
  // some Chromium builds return: they expose the API but have no speech service behind it.
  rec.onerror = (e) => { err = e.error || 'error'; };
  rec.onend = () => {
    mic.classList.remove('rec'); ta.placeholder = L().placeholder; rec = null;
    const text = (finalText || interim).trim();
    if (text) return send(text);
    const k = { 'not-allowed': 'voiceBlocked', 'service-not-allowed': 'voiceBlocked', network: 'voiceNet', 'audio-capture': 'voiceNoMic', 'language-not-supported': 'voiceNet' }[err] || 'voiceNone';
    alertBox(L()[k]);
  };
  try { rec.start(); } catch (e) { mic.classList.remove('rec'); ta.placeholder = L().placeholder; rec = null; alertBox(L().voiceNet); }
}
function say(text) {
  if (!st.speak || !window.speechSynthesis) return;
  const plain = String(text).replace(/[*`#|]/g, ' ').replace(/-{3,}/g, ' ').slice(0, 600);
  const u = new SpeechSynthesisUtterance(plain); u.lang = st.lang === 'ar' ? 'ar-SA' : 'en-US';
  const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith(st.lang)); if (v) u.voice = v;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

// ---------- classic pages ----------
const lbl = (t) => t.label[st.lang] || t.label.en;
const keyName = (k) => (st.lang === 'ar' && KEY_AR[k]) || k.replace(/_/g, ' ').replace(/\bgpa\b/g, 'GPA').replace(/^./, (c) => c.toUpperCase());
function renderClassic() {
  const reads = st.tools.filter((t) => t.kind === 'read' || t.name === 'list_my_files'), writes = st.tools.filter((t) => t.kind === 'write');
  $('#sidelist').innerHTML = `<h6>${esc(L().views)}</h6><nav class="pages">${reads.map((t) => `<a href="#" data-r="${t.name}">${esc(lbl(t))}</a>`).join('')}</nav>
    <h6>${esc(L().actions)}</h6><nav class="pages">${writes.map((t) => `<a href="#" data-w="${t.name}">${esc(lbl(t))}</a>`).join('')}</nav>`;
  document.querySelectorAll('[data-r]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); openRead(a.dataset.r); }));
  document.querySelectorAll('[data-w]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); openForm(a.dataset.w); }));
  openRead(reads.find((t) => ['smart_insights', 'my_sections', 'my_profile'].includes(t.name))?.name || reads[0].name);
}
const optName = (o) => (st.lang === 'ar' ? ENUM_AR[o] : o.includes('_') && o.replace(/_/g, ' ')) || o;
const mark = (attr, name) => document.querySelectorAll('.pages a').forEach((a) => a.classList.toggle('on', a.getAttribute(attr) === name));

function fieldHtml(name, p, req) {
  const lab = `${esc(keyName(name))}${req ? ' *' : ''}${p.description && st.lang === 'en' ? `<small>${esc(p.description)}</small>` : ''}`;
  if (p.enum) return `<label>${lab}<select name="${name}"><option value=""></option>${p.enum.map((o) => `<option value="${esc(o)}">${esc(optName(o))}</option>`).join('')}</select></label>`;
  if (p.type === 'boolean') return `<label>${lab}<select name="${name}" data-t="bool"><option value=""></option><option value="true">${esc(L().yes)}</option><option value="false">${esc(L().no)}</option></select></label>`;
  if (p.type === 'array' && p.items?.enum) return `<fieldset><legend>${lab}</legend>${p.items.enum.map((o) => `<label class="ck"><input type="checkbox" name="${name}" value="${esc(o)}"> ${esc(optName(o))}</label>`).join('')}</fieldset>`;
  if (p.type === 'array') return `<label>${lab}<input name="${name}" data-t="list" placeholder="a, b, c"></label>`;
  if (p.type === 'number' || p.type === 'integer') return `<label>${lab}<input name="${name}" type="number" step="any" data-t="num"></label>`;
  if (/date|due/.test(name)) return `<label>${lab}<input name="${name}" type="date"></label>`;
  if (/body|description|details|reason|feedback|note/.test(name)) return `<label>${lab}<textarea name="${name}"></textarea></label>`;
  return `<label>${lab}<input name="${name}"></label>`;
}
function readForm(form, t) {
  const input = {};
  for (const [name, p] of Object.entries(t.props)) {
    if (p.type === 'array' && p.items?.enum) { const v = [...form.querySelectorAll(`[name="${name}"]:checked`)].map((x) => x.value); if (v.length) input[name] = v; continue; }
    const el = form.elements[name]; if (!el || el.value === '') continue;
    const tt = el.dataset.t;
    input[name] = tt === 'num' ? Number(el.value) : tt === 'bool' ? el.value === 'true' : tt === 'list' ? el.value.split(/[,،]/).map((s) => s.trim()).filter(Boolean) : el.value;
  }
  return input;
}

async function openRead(name, extra) {
  const t = st.tools.find((x) => x.name === name); if (!t) return; mark('data-r', name);
  document.body.classList.remove('drawer');
  const hasForm = Object.keys(t.props).filter((k) => k !== 'mark_read').length > 0;
  $('#view').innerHTML = `<div class="page"><h1>${esc(lbl(t))}</h1><p class="mute">${esc(L().classicNote)}</p>
    ${hasForm ? `<form class="filters glass" id="ff">${Object.entries(t.props).filter(([k]) => k !== 'mark_read').map(([k, p]) => fieldHtml(k, p, t.required.includes(k))).join('')}<button>${esc(L().show)}</button></form>` : ''}
    <div id="out" class="out"></div></div>`;
  const load = async (input) => {
    $('#out').innerHTML = '<p class="dots"><i></i><i></i><i></i></p>';
    try { const r = await api('/read/' + name, { input }); $('#out').innerHTML = renderData(r); }
    catch (e) { $('#out').innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  };
  if (hasForm) $('#ff').onsubmit = (e) => { e.preventDefault(); load(readForm(e.target, t)); };
  if (!t.required.length) load(extra || {});
}

function cell(v, k) {
  if (k === 'download' && typeof v === 'string' && v.startsWith('/api/files/')) return `<a href="${esc(fileUrl(v.split('/').pop()))}" download>⬇ ${esc(L().download)}</a>`;
  if (v == null) return '<span class="mute">—</span>';
  if (typeof v === 'boolean') return v ? '✓' : '—';
  if (Array.isArray(v)) return v.length && typeof v[0] === 'object' ? renderData(v) : esc(v.join(', ')) || '—';
  if (typeof v === 'object') return renderData(v);
  return esc(v);
}
function renderData(d) {
  if (d == null) return `<p class="mute">${esc(L().empty)}</p>`;
  if (d.error) return `<p class="err">${esc(d.error)}</p>`;
  if (Array.isArray(d)) {
    if (!d.length) return `<p class="mute">${esc(L().empty)}</p>`;
    if (typeof d[0] !== 'object') return `<p>${esc(d.join(', '))}</p>`;
    const keys = [...new Set(d.flatMap((r) => Object.keys(r)))];
    return `<div class="tbl"><table><thead><tr>${keys.map((k) => `<th>${esc(keyName(k))}</th>`).join('')}</tr></thead><tbody>${d.map((r) => `<tr>${keys.map((k) => `<td dir="auto">${cell(r[k], k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  if (typeof d === 'object') {
    const entries = Object.entries(d);
    const simple = entries.filter(([, v]) => v == null || typeof v !== 'object' || (Array.isArray(v) && (!v.length || typeof v[0] !== 'object')));
    const nested = entries.filter((e) => !simple.includes(e));
    return `${simple.length ? `<dl class="kv glass">${simple.map(([k, v]) => `<dt>${esc(keyName(k))}</dt><dd dir="auto">${cell(k === 'goal' ? optName(v) : v)}</dd>`).join('')}</dl>` : ''}
      ${nested.map(([k, v]) => `<h3>${esc(keyName(k))}</h3>${renderData(v)}`).join('')}`;
  }
  return `<p>${esc(d)}</p>`;
}

function openForm(name) {
  const t = st.tools.find((x) => x.name === name); if (!t) return; mark('data-w', name);
  document.body.classList.remove('drawer');
  $('#view').innerHTML = `<div class="page narrow"><h1>${esc(lbl(t))}</h1>${st.lang === 'en' ? `<p class="mute">${esc(t.description)}</p>` : `<p class="mute">${esc(L().classicNote)}</p>`}
    <form class="glass form" id="wf">${Object.entries(t.props).map(([k, p]) => fieldHtml(k, p, t.required.includes(k))).join('')}
    <button>${esc(L().run)}</button></form><div id="out" class="out"></div></div>`;
  $('#wf').onsubmit = async (e) => {
    e.preventDefault(); $('#out').innerHTML = '';
    try { addCard(await api('/actions/prepare', { tool: name, input: readForm(e.target, t) }), $('#out')); }
    catch (x) { $('#out').innerHTML = `<p class="err">${esc(x.message)}</p>`; }
  };
}

function alertBox(text) {
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = text; document.body.appendChild(d);
  setTimeout(() => d.remove(), 4500);
}

// ---------- boot ----------
async function boot() {
  applyLang();
  try {
    const me = await api('/me');
    st.user = me.user; st.tools = me.tools; st.unread = me.unread; st.ai = me.ai;
    renderShell();
  } catch (e) { if (e.message !== 'signed out') renderLogin(); }
}
boot();
