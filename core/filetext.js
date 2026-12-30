// JadarAI core: read the text inside uploaded files (Word, PowerPoint, PDF, text) without any library.
// The system reads the file itself, so the similarity check never depends on text sent by the browser.
(function (g) {
'use strict';
const C = g.JCORE;
const latin = (b, a = 0, z = b.length) => { let s = ''; for (let i = a; i < z; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, Math.min(z, i + 8192))); return s; };
const utf8 = (b) => new TextDecoder('utf-8').decode(b);
const LIMIT = 24 * 1024 * 1024; // a small file must not grow without end while it is opened

// ---------- inflate (RFC 1951) ----------
const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const tree = (len) => { const count = new Uint16Array(16), next = new Uint16Array(16), sym = []; len.forEach((l) => count[l]++); count[0] = 0; let c = 0, off = 0; const first = [], at = []; for (let l = 1; l < 16; l++) { c = (c + count[l - 1]) << 1; first[l] = c; at[l] = off; next[l] = off; off += count[l]; } len.forEach((l, i) => { if (l) sym[next[l]++] = i; }); return { count, first, at, sym }; };
let FIX = null;
C.inflate = (b, zlib) => {
  let out = new Uint8Array(Math.min(LIMIT, Math.max(1024, b.length * 5))), n = 0, p = zlib ? 2 : 0, hold = 0, have = 0;
  const bits = (k) => { while (have < k) { if (p >= b.length) throw new Error('short'); hold |= b[p++] << have; have += 8; } const v = hold & ((1 << k) - 1); hold >>>= k; have -= k; return v; };
  const room = (k) => { if (n + k > LIMIT) throw new Error('large'); if (n + k > out.length) { const o = new Uint8Array(Math.min(LIMIT, Math.max(out.length * 2, n + k))); o.set(out); out = o; } };
  const pick = (t) => { let c = 0; for (let l = 1; l < 16; l++) { c = (c << 1) | bits(1); const k = c - t.first[l]; if (k >= 0 && k < t.count[l]) return t.sym[t.at[l] + k]; } throw new Error('code'); };
  try { for (let last = 0; !last;) {
    last = bits(1); const type = bits(2);
    if (type === 0) { hold = 0; have = 0; const len = b[p] | (b[p + 1] << 8); p += 4; room(len); out.set(b.subarray(p, p + len), n); n += len; p += len; continue; }
    if (type === 3) throw new Error('type'); let lit, dist;
    if (type === 1) { if (!FIX) { const l = []; for (let i = 0; i < 288; i++) l.push(i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8); FIX = [tree(l), tree(Array(30).fill(5))]; } [lit, dist] = FIX; } else {
      const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, cl = Array(19).fill(0); [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15].slice(0, hc).forEach((i) => { cl[i] = bits(3); }); const ct = tree(cl), l = [];
      while (l.length < hl + hd) { const s = pick(ct); if (s < 16) l.push(s); else { const v = s === 16 ? l[l.length - 1] : 0; let k = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); while (k--) l.push(v); } } lit = tree(l.slice(0, hl)); dist = tree(l.slice(hl, hl + hd));
    }
    for (;;) { const s = pick(lit); if (s < 256) { room(1); out[n++] = s; continue; } if (s === 256) break; const len = LB[s - 257] + bits(LE[s - 257]), d = pick(dist), back = DB[d] + bits(DE[d]); if (back > n) throw new Error('back'); room(len); for (let i = 0; i < len; i++, n++) out[n] = out[n - back]; }
  } } catch (e) { if (!n) throw e; }
  return out.subarray(0, n);
};

// ---------- Word and PowerPoint: a zip of XML files ----------
C.unzip = (b, want) => {
  const u16 = (i) => b[i] | (b[i + 1] << 8), u32 = (i) => (u16(i) | (u16(i + 2) << 16)) >>> 0, out = []; let e = b.length - 22; while (e >= 0 && u32(e) !== 0x06054b50) e--; if (e < 0) return out;
  for (let i = u32(e + 16), k = u16(e + 10); k-- && u32(i) === 0x02014b50;) { const nl = u16(i + 28), name = utf8(b.subarray(i + 46, i + 46 + nl)); if (want(name)) { const h = u32(i + 42), from = h + 30 + u16(h + 26) + u16(h + 28), raw = b.subarray(from, from + u32(i + 20)); out.push([name, u16(i + 10) === 8 ? C.inflate(raw) : raw]); } i += 46 + nl + u16(i + 30) + u16(i + 32); }
  return out;
};
const xmlText = (s) => s.replace(/<w:instrText[\s\S]*?<\/w:instrText>/g, '').replace(/<(w:tab|w:br|a:br)[^>]*>/g, ' ').replace(/<\/(w:p|a:p)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&');

// ---------- PDF ----------
const a85 = (b) => { const o = []; let v = 0, n = 0; for (const c of b) { if (c === 126) break; if (c === 122 && !n) { o.push(0, 0, 0, 0); continue; } if (c < 33 || c > 117) continue; v = v * 85 + c - 33; if (++n === 5) { o.push((v / 16777216) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); v = 0; n = 0; } } if (n) { for (let i = n; i < 5; i++) v = v * 85 + 84; [(v / 16777216) & 255, (v >>> 16) & 255, (v >>> 8) & 255].slice(0, n - 1).forEach((q) => o.push(q)); } return Uint8Array.from(o); };
const pdfText = (b) => {
  const s = latin(b), obj = new Map(), rx = /(\d+)\s+\d+\s+obj\b/g; let m;
  while ((m = rx.exec(s))) {
    const from = m.index + m[0].length; let end = s.indexOf('endobj', from); if (end < 0) end = s.length; const st = s.indexOf('stream', from); let data = null, dict = s.slice(from, st >= 0 && st < end ? st : end);
    if (st >= 0 && st < end) { const a = st + 6 + (s[st + 6] === '\r' ? 2 : 1), len = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict); let z = len ? a + +len[1] : s.indexOf('endstream', a); if (z < 0 || z > b.length) z = b.length; data = [a, z]; const e2 = s.indexOf('endobj', z); if (e2 >= 0) end = e2; }
    obj.set(+m[1], { dict, data }); rx.lastIndex = end;
  }
  if (/\/Encrypt\s/.test(s.slice(-4096))) return '';
  const body = (o) => { if (!o || !o.data) return null; let raw = b.subarray(o.data[0], o.data[1]); if (/\/ASCII85Decode/.test(o.dict)) raw = a85(raw); if (/\/FlateDecode/.test(o.dict)) { try { return C.inflate(raw, true); } catch { return null; } } return /\/Filter/.test(o.dict.replace(/\/ASCII85Decode/g, '')) && /\/(DCT|LZW|RunLength|ASCIIHex|CCITT|JBIG2|JPX)/.test(o.dict) ? null : raw; };
  [...obj.values()].forEach((o) => { if (!/\/ObjStm/.test(o.dict)) return; const d = body(o); if (!d) return; const t = latin(d), n = +/\/N\s+(\d+)/.exec(o.dict)[1], first = +/\/First\s+(\d+)/.exec(o.dict)[1], h = t.slice(0, first).trim().split(/\s+/).map(Number); for (let i = 0; i < n; i++) if (!obj.has(h[2 * i])) obj.set(h[2 * i], { dict: t.slice(first + h[2 * i + 1], i + 1 < n ? first + h[2 * i + 3] : undefined), data: null }); });
  const ref = (v) => { const r = /^\s*(\d+)\s+\d+\s+R/.exec(v || ''); return r ? obj.get(+r[1]) : null; };
  const part = (dict, key) => { const i = dict.search(new RegExp('/' + key + '(?![A-Za-z])')); if (i < 0) return ''; const v = dict.slice(i + key.length + 1).trimStart(); if (v.startsWith('<<')) { let d = 0; for (let k = 0; k < v.length - 1; k++) { if (v[k] === '<' && v[k + 1] === '<') { d++; k++; } else if (v[k] === '>' && v[k + 1] === '>') { d--; k++; if (!d) return v.slice(2, k - 1); } } return v; } const r = ref(v); return r && !r.data ? r.dict.replace(/^\s*<</, '') : v; };
  const hex = (h) => { let o = ''; for (let i = 0; i + 3 < h.length; i += 4) o += String.fromCharCode(parseInt(h.slice(i, i + 4), 16)); return o; }, maps = new Map();
  const cmap = (o) => { if (maps.has(o)) return maps.get(o); const d = body(o), map = new Map(); let wide = 2; if (d) { const t = latin(d), cs = /begincodespacerange\s*<([0-9A-Fa-f]+)>/.exec(t); if (cs) wide = cs[1].length / 2; t.replace(/beginbfchar([\s\S]*?)endbfchar/g, (a, q) => q.replace(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g, (z, k, v) => { map.set(parseInt(k, 16), hex(v)); return ''; })); t.replace(/beginbfrange([\s\S]*?)endbfrange/g, (a, q) => q.replace(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([^\]]*)\])/g, (z, lo, hi, v, l) => { const f = parseInt(lo, 16), e = Math.min(parseInt(hi, 16), f + 4096), arr = l ? l.match(/[0-9A-Fa-f]+/g) || [] : null; for (let k = f; k <= e; k++) { if (arr) { if (arr[k - f]) map.set(k, hex(arr[k - f])); } else { const u = hex(v); map.set(k, u.slice(0, -1) + String.fromCharCode(u.charCodeAt(u.length - 1) + k - f)); } } return ''; })); } const r = { map, wide }; maps.set(o, r); return r; };
  const pages = [...obj.entries()].filter(([, o]) => /\/Type\s*\/Page(?!s)/.test(o.dict)).sort((p, q) => p[0] - q[0]), lines = [];
  for (const [, pg] of pages.slice(0, 200)) {
    let res = part(pg.dict, 'Resources'), up = pg; for (let k = 0; !res && k < 6; k++) { up = ref((/\/Parent\s+(\d+\s+\d+\s+R)/.exec(up.dict) || [])[1]); if (!up) break; res = part(up.dict, 'Resources'); }
    const fonts = {}; part(res, 'Font').replace(/\/([^\s/<>[\]()]+)\s+(\d+)\s+\d+\s+R/g, (a, n, id) => { const f = obj.get(+id); if (f) { const u = ref((/\/ToUnicode\s+(\d+\s+\d+\s+R)/.exec(f.dict) || [])[1]); fonts[n] = u ? cmap(u) : /\/Type0|Identity/.test(f.dict) ? { map: new Map(), wide: 2 } : null; } return ''; });
    const cv = (/\/Contents\s*(\[[^\]]*\]|\d+\s+\d+\s+R)/.exec(pg.dict) || [])[1] || '', t = (cv.match(/\d+\s+\d+\s+R/g) || []).map((r) => { const o = ref(r); if (o && !o.data && /^\s*\[/.test(o.dict)) return (o.dict.match(/\d+\s+\d+\s+R/g) || []).map((q) => body(ref(q))).filter(Boolean).map((d) => latin(d)).join('\n'); const d = body(o); return d ? latin(d) : ''; }).join('\n');
    let font = null, line = '', y = null, size = 10; const flush = () => { if (line.trim()) lines.push(line); line = ''; };
    const show = (codes) => { if (!font) { line += codes; return; } let o = ''; for (let i = 0; i < codes.length; i += font.wide) { const c = font.wide === 2 ? (codes.charCodeAt(i) << 8) | codes.charCodeAt(i + 1) : codes.charCodeAt(i); o += font.map.get(c) ?? (font.wide === 1 ? String.fromCharCode(c) : ''); } line += o; };
    const str = (v) => (v[0] === '<' ? (v.slice(1, -1).replace(/\s/g, '').match(/../g) || []).map((h) => String.fromCharCode(parseInt(h, 16))).join('') : v.slice(1, -1).replace(/\\(\d{1,3}|\r\n|[\s\S])/g, (a, c) => (/^\d/.test(c) ? String.fromCharCode(parseInt(c, 8)) : { n: '\n', r: '\r', t: '\t', b: '', f: '' }[c] ?? (/[\r\n]/.test(c) ? '' : c))));
    const tok = /\((?:\\[\s\S]|[^\\()]|\((?:\\[\s\S]|[^\\()])*\))*\)|<[0-9A-Fa-f\s]*>|\[|\]|\/[^\s/<>[\]()]+|[-+]?\d*\.?\d+|[A-Za-z'"*]+/g; let a = [], arr = null, k;
    while ((k = tok.exec(t))) { const v = k[0], c = v[0];
      if (v === '[') { arr = []; continue; } if (v === ']') { a.push(arr); arr = null; continue; } if (arr) { arr.push(v); continue; } if (c === '(' || c === '<' || c === '/' || /[-+.\d]/.test(c)) { a.push(v); continue; }
      if (v === 'Tf') { font = fonts[(a[a.length - 2] || '').slice(1)] ?? null; size = Math.abs(+a[a.length - 1]) || size; } else if (v === 'Tj' && a.length) show(str(a[a.length - 1])); else if ((v === "'" || v === '"') && a.length) { flush(); show(str(a[a.length - 1])); } else if (v === 'TJ' && Array.isArray(a[a.length - 1])) a[a.length - 1].forEach((q) => { if (q[0] === '(' || q[0] === '<') show(str(q)); else if (+q < -180 && !/\s$/.test(line)) line += ' '; });
      else if (v === 'T*') flush(); else if (v === 'Td' || v === 'TD') { if (Math.abs(+a[a.length - 1]) > 1) flush(); else if (+a[a.length - 2] > size * 0.2 && line && !/\s$/.test(line)) line += ' '; } else if (v === 'Tm') { const ny = +a[a.length - 1]; if (y != null && Math.abs(ny - y) > 1) flush(); else if (line && !/\s$/.test(line)) line += ' '; y = ny; }
      a = []; }
    flush(); lines.push('');
  }
  // Arabic is stored in the order it is drawn, so a mostly Arabic line is turned back and its numbers and Latin words kept.
  const turn = (l) => { const ar = (l.match(/[\u0600-\u06FF\uFB50-\uFEFF]/g) || []).length; if (ar < l.replace(/\s/g, '').length / 2) return l; return [...l.normalize('NFKC')].reverse().join('').replace(/[A-Za-z0-9][A-Za-z0-9 .,:/%-]*[A-Za-z0-9%]|[A-Za-z0-9]+/g, (w) => [...w].reverse().join('')); };
  return lines.map(turn).join('\n');
};

C.fileText = (name, bytes) => {
  const ext = (String(name).match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase(); let t = null; const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  try {
    if (['txt', 'md', 'csv', 'json', 'py', 'js', 'java', 'c', 'cpp', 'h', 'html', 'sql'].includes(ext)) t = utf8(b);
    else if (ext === 'docx') t = C.unzip(b, (n) => n === 'word/document.xml').map(([, d]) => xmlText(utf8(d))).join('\n');
    else if (ext === 'pptx') t = C.unzip(b, (n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((p, q) => p[0].match(/\d+/)[0] - q[0].match(/\d+/)[0]).map(([, d]) => xmlText(utf8(d))).join('\n');
    else if (ext === 'pdf' && latin(b, 0, 5) === '%PDF-') t = pdfText(b);
  } catch { t = null; }
  if (t == null) return null; t = t.replace(/\u0000/g, '').replace(/[ \t\u00A0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 200000);
  const letters = (t.match(/[\p{L}\p{N}]/gu) || []).length; return t && letters / t.length > 0.4 ? t : null;
};
if (typeof module !== 'undefined') module.exports = C;
})(typeof globalThis !== 'undefined' ? globalThis : window);
