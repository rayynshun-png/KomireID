// Chat publik real-time (Server-Sent Events). Pesan terakhir disimpan di chat.json.
import { readFileSync, writeFile } from 'node:fs';
import { siapa, adalahOwner, idPublik, profilPublik, statusChat, hadiahChat, pantauPrivasi, pantauHapus } from './akun.js';
import { pakaiDb, muat, simpanDb } from './db.js';

const FILE = new URL('./chat.json', import.meta.url);
let pesan = [];
if (pakaiDb) pesan = (await muat('chat', FILE, (x) => ({ publik: Array.isArray(x) ? { pesan: x, orang: {} } : x }))).publik || [];
else try { pesan = JSON.parse(readFileSync(FILE, 'utf8')); } catch {}
const klien = new Set(), orang = {}, terakhir = new Map();
const simpan = () => pakaiDb ? simpanDb('chat', { publik: { pesan, orang } }) : writeFile(FILE, JSON.stringify({ pesan, orang }), (e) => e && console.error(e.message));
if (!Array.isArray(pesan)) { Object.assign(orang, pesan.orang); pesan = pesan.pesan || []; }
const siar = (d) => klien.forEach((r) => r.write(`data: ${JSON.stringify(d)}\n\n`));
// Privasi / foto / nama / border berubah: update orang + siarkan ke semua klien chat.
pantauPrivasi((pid, p) => {
  const o = orang[pid];
  if (!o) {
    // belum pernah chat, tetap simpan data terbaru biar pas kirim pesan pertama sudah benar
    orang[pid] = { nama: p.nama, foto: p.foto, border: p.border, lv: Math.floor((p.xp || 0) / 50) + 1 };
  } else {
    for (const m of pesan) if (m.balas && (m.balas.pid === pid || (!m.balas.pid && m.balas.nama === o.nama))) Object.assign(m.balas, { pid, nama: p.nama });
    Object.assign(o, { nama: p.nama, foto: p.foto, border: p.border });
  }
  simpan();
  // broadcast update profil ke semua yang lagi buka chat
  siar({ profil: { pid, nama: p.nama, foto: p.foto, border: p.border } });
});
// Akun dihapus: buang pesannya, profilnya, dan kutipan pesannya di balasan orang lain.
pantauHapus((pid) => {
  for (const m of pesan.filter((x) => x.pid === pid)) siar({ hapus: m.id });
  pesan = pesan.filter((x) => x.pid !== pid);
  for (const m of pesan) if (m.balas?.pid === pid) delete m.balas;
  delete orang[pid];
  simpan();
});
const siarOnline = () => siar({ online: new Set([...klien].map((r) => r.pid || r)).size });
setInterval(() => klien.forEach((r) => r.write(': hidup\n\n')), 25000).unref();
const json = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };

export async function chat(req, res, path) {
  if (!path.startsWith('/api/chat')) return false;
  // Pratinjau untuk beranda: pesan terakhir + jumlah yang belum dibaca (tanpa buka koneksi SSE).
  if (path === '/api/chat/akhir') {
    const sejak = Number(new URL(req.url, 'http://x').searchParams.get('sejak')) || 0;
    const m = pesan.at(-1), o = m && orang[m.pid];
    return json(res, 200, m ? { nama: o?.nama || '?', foto: o?.foto || '', border: o?.border || 'polos', teks: m.teks, t: m.t, baru: sejak ? pesan.filter((x) => x.t > sejak).length : 0 } : {}), true;
  }
  const u = siapa(req);
  // Tamu boleh membaca chat; kirim dan hapus wajib login.
  if (!u && path !== '/api/chat/aliran') return json(res, 401, { error: 'Login dulu' }), true;
  const pid = u ? idPublik(u) : null;
  if (path === '/api/chat/aliran') {
    if (klien.size >= 200) return json(res, 503, { error: 'Chat penuh' }), true;
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
    res.write(`data: ${JSON.stringify({ awal: pesan, orang, saya: pid, owner: adalahOwner(req) })}\n\n`);
    res.pid = pid;
    klien.add(res);
    siarOnline();
    req.on('close', () => { klien.delete(res); siarOnline(); });
    return true;
  }
  if (req.method !== 'POST' || !String(req.headers['content-type']).startsWith('application/json')) return json(res, 400, { error: 'Tidak valid' }), true;
  let s = '', d;
  for await (const c of req) { s += c; if (s.length > 4000) return json(res, 413, { error: 'Kepanjangan' }), true; }
  try { d = JSON.parse(s); } catch { return json(res, 400, { error: 'Tidak valid' }), true; }
  if (d.hapus) {
    const m = pesan.find((x) => x.id === d.hapus);
    if (m && (m.pid === pid || adalahOwner(req))) { pesan.splice(pesan.indexOf(m), 1); simpan(); siar({ hapus: m.id }); }
    return json(res, 200, {}), true;
  }
  const id = String(d.komik?.id || ''), judul = String(d.komik?.judul || '').trim().slice(0, 150);
  const komik = /^[\w%-]{1,180}$/.test(id) && judul ? { id, judul } : null;
  const teks = (String(d.teks || '').trim() || (komik ? 'Komik: ' + judul : '')).slice(0, 255);
  if (!teks) return json(res, 400, { error: 'Pesan kosong' }), true;
  if (Date.now() - (terakhir.get(pid) || 0) < 1500) return json(res, 429, { error: 'Pelan-pelan' }), true;
  terakhir.set(pid, Date.now());
  const p = profilPublik(u);
  orang[pid] = { nama: p.nama, foto: p.foto, lv: Math.floor(p.xp / 50) + 1, border: p.border, ...statusChat(u) };
  // Top 1 cuma satu orang: cabut dari pemegang lama.
  if (orang[pid].top) for (const [id, o] of Object.entries(orang)) if (id !== pid) o.top = false;
  const m = { id: Date.now() + '-' + pid, pid, teks, t: Date.now() };
  if (komik) m.komik = komik;
  // Kutipan diambil dari pesan asli di server, jadi tidak bisa dipalsukan.
  const b = pesan.find((x) => x.id === d.balas);
  if (b) m.balas = { pid: b.pid, nama: orang[b.pid]?.nama || '?', teks: b.teks.slice(0, 80) };
  pesan = [...pesan, m].slice(-200);
  hadiahChat(u);
  simpan();
  siar({ baru: m, orang });
  json(res, 200, {});
  return true;
}
