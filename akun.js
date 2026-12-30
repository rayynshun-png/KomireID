// Akun Google, EXP, koin, leaderboard, dan toko border. Data di MongoDB (kalau MONGODB_URI diisi) atau users.json.
import { randomBytes, createHash } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { pakaiDb, muat, simpanDb } from './db.js';

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '102384719584-ghi78e9rhpf1ffd7ao21t9jgjqh21cfc.apps.googleusercontent.com';
const FILE = process.env.USERS_FILE || new URL('./users.json', import.meta.url);
const XP = 20, KOIN = 10, JEDA = 20000;
// Hanya akun Google dengan email ini yang bisa membuka admin panel.
const OWNER = 'rezaanugrahramadhan34@gmail.com';
const owner = (u) => !!u && u.email === OWNER;
export const BORDER = [
  { id: 'polos', nama: 'Polos', kat: 'Dasar', desk: 'Tanpa hiasan', harga: 0 },
  { id: 'ombak', nama: 'Kristal Es', kat: 'Elemen', desk: 'Kepingan salju dan kristal dingin', harga: 300 },
  { id: 'emas', nama: 'Madu Lebah', kat: 'Taman', desk: 'Lebah, madu, dan bunga', harga: 300 },
  { id: 'sihir', nama: 'Daun Kristal', kat: 'Fantasi', desk: 'Daun kristal biru dan permata', harga: 350 },
  { id: 'akatsuki', nama: 'Gagak Senja', kat: 'Fantasi', desk: 'Bulu gagak dan bulan merah', harga: 400 },
  { id: 'sakura', nama: 'Sakura', kat: 'Taman', desk: 'Bunga sakura dan kelopak berguguran', harga: 350 },
  { id: 'kitsune', nama: 'Kitsune', kat: 'Fantasi', desk: 'Topeng rubah, ekor, dan api biru', harga: 500 },
  { id: 'imlek', nama: 'Imlek', kat: 'Perayaan', desk: 'Lampion, koin, dan kembang api', harga: 450 },
  { id: 'natal', nama: 'Natal', kat: 'Perayaan', desk: 'Karangan cemara, lampu, dan salju', harga: 450 },
  { id: 'hutan', nama: 'Hutan', kat: 'Alam', desk: 'Daun, jamur, dan kunang-kunang', harga: 350 },
  { id: 'hujan', nama: 'Hujan', kat: 'Elemen', desk: 'Awan, petir, dan tetesan air', harga: 400 },
  { id: 'anjing', nama: 'Anjing', kat: 'Hewan', desk: 'Telinga, ekor goyang, dan tulang', harga: 300 },
  { id: 'kucing', nama: 'Kucing', kat: 'Hewan', desk: 'Telinga, kumis, dan lonceng', harga: 300 },
  { id: 'bunga', nama: 'Bunga', kat: 'Taman', desk: 'Aneka bunga dan kupu-kupu', harga: 350 },
  { id: 'x-mata', nama: 'Mata Bayangan', kat: 'Eksklusif', desk: 'Mata berkedip di lilitan tinta', harga: 1500 },
  { id: 'x-venom', nama: 'Tinta Racun', kat: 'Eksklusif', desk: 'Cipratan tinta yang terus berdenyut', harga: 1500 },
  { id: 'x-rahang', nama: 'Rahang Iblis', kat: 'Eksklusif', desk: 'Taring yang menggigit dan meneteskan liur', harga: 1500 },
  { id: 'x-mawar', nama: 'Mawar Duri', kat: 'Eksklusif', desk: 'Mawar hitam putih, duri, dan kelopak jatuh', harga: 1500 },
  { id: 'x-sayap', nama: 'Sayap Malaikat Gelap', kat: 'Eksklusif', desk: 'Sayap besar yang mengepak', harga: 1500 },
  { id: 'x-api', nama: 'Api Tengkorak', kat: 'Eksklusif', desk: 'Kobaran api dan tiga tengkorak', harga: 1500 },
  { id: 'x-naga', nama: 'Naga Tinta', kat: 'Eksklusif', desk: 'Naga yang meliuk mengelilingi foto', harga: 1500 },
  { id: 'x-rantai', nama: 'Rantai Hati', kat: 'Eksklusif', desk: 'Rantai berputar dan hati berdetak', harga: 1500 },
  { id: 'x-kucing', nama: 'Kucing Hitam', kat: 'Eksklusif', desk: 'Telinga berkedut, ekor, cakar, dan lonceng', harga: 1500 },
  { id: 'x-anjing', nama: 'Anjing Liar', kat: 'Eksklusif', desk: 'Telinga mengepak, ekor goyang, dan tulang', harga: 1500 }
];

// Kartu nama: latar animasi di belakang nama. Id diawali 'kn-'.
export const KARTU = [
  { id: 'kn-polos', nama: 'Polos', desk: 'Tanpa kartu', harga: 0 },
  { id: 'kn-sakura', nama: 'Daun Sakura', desk: 'Kelopak sakura berjatuhan', harga: 500 },
  { id: 'kn-kitsune', nama: 'Kitsune', desk: 'Torii, topeng rubah, dan api biru', harga: 700 },
  { id: 'kn-gugur', nama: 'Daun Gugur', desk: 'Daun maple musim gugur', harga: 500 },
  { id: 'kn-hujan', nama: 'Hujan', desk: 'Kota diguyur hujan dan petir', harga: 550 },
  { id: 'kn-salju', nama: 'Salju', desk: 'Bukit salju di bawah bulan', harga: 550 },
  { id: 'kn-imlek', nama: 'Imlek', desk: 'Lampion, koin, dan kembang api', harga: 650 },
  { id: 'kn-forest', nama: 'Forest', desk: 'Hutan, jamur, dan kunang-kunang', harga: 550 },
  { id: 'kn-bintang', nama: 'Bintang', desk: 'Langit malam dan bintang jatuh', harga: 600 }
];

// Musim leaderboard: 60 hari, dihitung dari 28 Des 2026 (WIB). Level, koin, dan border tidak direset.
const AWAL = Date.parse('2026-12-28T00:00:00+07:00'), MUSIM = 60 * 86400000;
const musim = () => Math.floor((Date.now() - AWAL) / MUSIM);
const skor = (u) => u.musim === undefined ? (musim() === 0 ? u.xp : 0) : u.musim === musim() ? u.xpMusim : 0;
// EXP per hari (WIB) untuk tab Harian/Mingguan/Bulanan. Disimpan 30 hari.
const hari = (mundur = 0) => new Date(Date.now() + 7 * 3600000 - mundur * 86400000).toISOString().slice(0, 10);
function catatHarian(u, n) {
  u.harian ||= {};
  u.harian[hari()] = (u.harian[hari()] || 0) + n;
  for (const t of Object.keys(u.harian)) if (t < hari(29)) delete u.harian[t];
}
const RENTANG = { harian: 1, mingguan: 7, bulanan: 30 };
function ringkasPapan(periode) {
  const n = RENTANG[periode];
  const nilai = (u) => n ? Object.entries(u.harian || {}).reduce((a, [t, v]) => (t >= hari(n - 1) ? a + v : a), 0) : u.xp;
  return Object.values(users).map((u) => ({ ...publik(u), skor: nilai(u) }))
    .filter((u) => u.skor > 0).sort((a, b) => b.skor - a.skor).slice(0, 5);
}
function papan(saya) {
  const urut = Object.values(users).sort((a, b) => skor(b) - skor(a) || b.xp - a.xp);
  const posisi = urut.indexOf(saya), atas = urut[posisi - 1]; // tamu: saya kosong, posisi -1
  const baris = (u) => ({ ...publik(u), skor: skor(u), saya: u === saya });
  return {
    total: urut.length,
    sisa: Math.ceil((AWAL + (musim() + 1) * MUSIM - Date.now()) / 86400000),
    posisi: posisi + 1,
    skor: saya ? skor(saya) : 0,
    kejar: atas ? { nama: publik(atas).nama, skor: skor(atas) } : null,
    daftar: urut.slice(0, 50).map(baris)
  };
}

let users = {};
if (pakaiDb) users = await muat('users', FILE);
else try { users = JSON.parse(readFileSync(FILE, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
// Dulu Sakura gratis: cabut dari akun lama yang belum pernah membelinya.
for (const u of Object.values(users)) {
  if (u.punya.includes('polos')) continue;
  u.punya = ['polos', ...u.punya.filter((b) => b !== 'sakura')];
  if (u.border === 'sakura') u.border = 'polos';
}
function simpan() {
  if (pakaiDb) return simpanDb('users', users);
  const tmp = new URL(FILE instanceof URL ? FILE.href + '.tmp' : 'file://' + FILE + '.tmp');
  writeFileSync(tmp, JSON.stringify(users));
  renameSync(tmp, FILE);
}
const hash = (t) => createHash('sha256').update(t).digest('hex');
const token = (req) => /(?:^|;\s*)sesi=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
const cari = (req) => { const t = token(req); return t && Object.values(users).find((u) => u.sesi.includes(hash(t))); };
const asli = (u) => ({ nama: u.namaSendiri || u.nama, foto: u.fotoSendiri || u.foto, xp: u.xp, border: u.border, kartu: u.kartu || 'kn-polos' });
// Privasi: profil terlihat secara bawaan, riwayat dan favorit tersembunyi sampai pemiliknya menyalakan.
const privasi = (u) => ({ profil: true, riwayat: false, favorit: false, ...u.privasi });
// Disimpan sekali per akun, supaya leaderboard tidak menghitung ulang terus.
const pidIngat = new WeakMap();
const idDari = (u) => {
  if (!pidIngat.has(u)) pidIngat.set(u, hash(Object.keys(users).find((k) => users[k] === u)).slice(0, 12));
  return pidIngat.get(u);
};
const publik = (u) => privasi(u).profil ? { ...asli(u), pid: idDari(u) } : { nama: 'Pengguna privat', foto: '', xp: u.xp, border: 'polos' };
const saatHapus = [];
export const pantauHapus = (f) => saatHapus.push(f);
// Hapus akun beserta jejaknya: data teman di akun lain, chat publik, dan chat pribadi.
function buang(id) {
  const pid = idDari(users[id]);
  delete users[id];
  for (const u of Object.values(users)) {
    for (const k of ['teman', 'minta']) if (u[k]) u[k] = u[k].filter((x) => x !== pid);
    delete u.dibacaDm?.[pid];
    delete u.diterimaDm?.[pid];
  }
  saatHapus.forEach((f) => f(pid));
}
let saatPrivasi = () => {};
export const pantauPrivasi = (f) => { saatPrivasi = f; };
// Hanya id, judul, dan nomor chapter yang disimpan, maksimal 20.
const daftarPamer = (l) => (Array.isArray(l) ? l : []).slice(0, 20)
  .filter((x) => x && /^[\w%-]{1,180}$/.test(x.id))
  .map((x) => ({ id: x.id, judul: String(x.judul || '').slice(0, 150), ...(Number.isFinite(Number(x.n)) && x.n !== undefined ? { n: String(x.n).slice(0, 10) } : {}), ...(Number.isFinite(x.t) ? { t: x.t } : {}) }));
const pribadi = (u) => u && { ...asli(u), pid: idDari(u), privasi: privasi(u), koin: u.koin, punya: u.punya, admin: owner(u) };
const tanggal = () => new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const TAHAP_BACA = [1,5,10,15,20,25,30,35,40,45,50,55,60];
function hadiahKoin(u, n, jenis) { u.koin = (u.koin || 0) + n; u.riwayatHadiah ||= []; u.riwayatHadiah.push({jenis,n,t:tanggal()}); simpan(); }
function statusHadiah(u) { const h=u.hadiahHarian||{}; return { login: h.login===tanggal(), favorit:Object.keys(u.favoritHadiah||{}).length, bacaDetik:h.bacaTanggal===tanggal()?(h.bacaDetik||0):0, tahapBaca:h.bacaTanggal===tanggal()?(h.tahapBaca||[]):[], chat:!!u.hadiahChat }; }
export function hadiahChat(u) { if(!u || u.hadiahChat)return false; u.hadiahChat=true; hadiahKoin(u,20,'chat-global-pertama'); return true; }

function kirim(res, status, body, cookie) {
  const head = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  if (cookie) head['Set-Cookie'] = cookie;
  res.writeHead(status, head);
  res.end(JSON.stringify(body));
}
const kue = (req, nilai, umur) => `sesi=${nilai}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${umur}` +
  (req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '');

async function badan(req, batas = 5000) {
  if (!String(req.headers['content-type']).startsWith('application/json')) throw new Error('tipe');
  let s = '';
  for await (const c of req) { s += c; if (s.length > batas) throw new Error('kebesaran'); }
  return JSON.parse(s);
}

// Token Google diperiksa langsung ke Google.
async function cekGoogle(credential) {
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential));
  if (!r.ok) return null;
  const p = await r.json();
  const sah = p.aud === CLIENT_ID && /^(https:\/\/)?accounts\.google\.com$/.test(p.iss) && p.exp * 1000 > Date.now();
  return sah ? p : null;
}

// Dipanggil saat halaman chapter dikirim: tiap chapter hanya dihitung sekali.
export function hadiah(req, kunci) {
  const u = cari(req);
  if (!u || u.dibaca.includes(kunci) || Date.now() - u.terakhir < JEDA) return;
  u.dibaca.push(kunci);
  u.xpMusim = skor(u) + XP;
  u.musim = musim();
  u.xp += XP;
  catatHarian(u, XP);
  u.koin += KOIN;
  u.terakhir = Date.now();
  simpan();
}

// true kalau permintaan sudah ditangani di sini.
export async function akun(req, res, path) {
  if (path === '/api/config') kirim(res, 200, { clientId: CLIENT_ID });
  else if (path === '/api/me') kirim(res, 200, { user: pribadi(cari(req)) || null });
  else if (path === '/api/rewards' && req.method === 'GET') {
    const u=cari(req); if(!u) kirim(res,200,{login:false}); else kirim(res,200,{login:true,koin:u.koin,...statusHadiah(u)});
  } else if (path === '/api/rewards' && req.method === 'POST') {
    const u=cari(req); if(!u){kirim(res,401,{error:'Login dulu'});return true;}
    let d; try{d=await badan(req);}catch{kirim(res,400,{error:'Permintaan tidak valid'});return true;}
    u.hadiahHarian ||= {}; const h=u.hadiahHarian, today=tanggal();
    if(d.jenis==='favorit'){const id=String(d.id||'').slice(0,180);if(!id){kirim(res,400,{error:'Komik tidak valid'});return true;}u.favoritHadiah||={};if(!u.favoritHadiah[id]){u.favoritHadiah[id]=true;hadiahKoin(u,20,'favorit:'+id);}}
    else if(d.jenis==='baca'){if(h.bacaTanggal!==today){h.bacaTanggal=today;h.bacaDetik=0;h.tahapBaca=[];}const now=Date.now();if(now-(h.bacaPing||0)<55000){kirim(res,429,{error:'Tunggu sebentar'});return true;}h.bacaPing=now;h.bacaDetik=Math.min(3600,(h.bacaDetik||0)+60);for(const menit of TAHAP_BACA){if(h.bacaDetik>=menit*60&&!h.tahapBaca.includes(menit)){h.tahapBaca.push(menit);u.koin=(u.koin||0)+10;}}simpan();}
    else {kirim(res,400,{error:'Hadiah tidak dikenal'});return true;}
    kirim(res,200,{user:pribadi(u),...statusHadiah(u)});
  } else if (path === '/api/hapus-akun' && req.method === 'POST') {
    const u = cari(req); if (!u) { kirim(res, 401, { error: 'Login dulu' }); return true; }
    let d; try { d = await badan(req); } catch { kirim(res, 400, { error: 'Permintaan tidak valid' }); return true; }
    if (d.yakin !== true) { kirim(res, 400, { error: 'Konfirmasi dulu' }); return true; }
    buang(Object.keys(users).find((k) => users[k] === u));
    simpan();
    kirim(res, 200, {}, kue(req, '', 0));
  } else if (path === '/api/privasi' && req.method === 'POST') {
    const u = cari(req); if (!u) { kirim(res, 401, { error: 'Login dulu' }); return true; }
    let d; try { d = await badan(req, 20000); } catch { kirim(res, 400, { error: 'Permintaan tidak valid' }); return true; }
    const p = privasi(u);
    for (const k of ['profil', 'riwayat', 'favorit']) if (typeof d[k] === 'boolean') p[k] = d[k];
    u.privasi = p;
    u.pamer ||= {};
    for (const k of ['riwayat', 'favorit']) {
      if (!p[k]) delete u.pamer[k];
      else if (d.data?.[k]) u.pamer[k] = daftarPamer(d.data[k]);
      const jml = d.data?.jumlah?.[k];
      if (p[k] && Number.isInteger(jml) && jml >= 0) (u.pamer.jumlah ||= {})[k] = Math.min(jml, 100000);
      else if (!p[k]) delete u.pamer.jumlah?.[k];
    }
    simpan();
    saatPrivasi(idDari(u), publik(u));
    kirim(res, 200, { user: pribadi(u) });
  } else if (/^\/api\/u\/[a-f0-9]{12}$/.test(path)) {
    const u = Object.values(users).find((x) => idDari(x) === path.slice(7));
    if (!u || !privasi(u).profil) kirim(res, 200, { tertutup: true });
    else {
      const p = privasi(u);
      const hitung = (k) => p[k] ? u.pamer?.jumlah?.[k] ?? u.pamer?.[k]?.length ?? 0 : null;
      kirim(res, 200, { ...publik(u), chapter: u.dibaca.length, komik: hitung('riwayat'), jumlahFavorit: hitung('favorit'), riwayat: p.riwayat ? u.pamer?.riwayat || [] : null, favorit: p.favorit ? u.pamer?.favorit || [] : null });
    }
  } else if (path === '/api/leaderboard') {
    const periode = new URL(req.url, 'http://x').searchParams.get('periode');
    kirim(res, 200, periode ? { daftar: ringkasPapan(periode) } : papan(cari(req))); // tamu boleh lihat
  } else if (['/api/login', '/api/logout', '/api/shop', '/api/profil'].includes(path) && req.method === 'POST') {
    let data;
    try { data = await badan(req, path === '/api/profil' ? 120000 : 5000); } catch { kirim(res, 400, { error: 'Permintaan tidak valid' }); return true; }
    if (path === '/api/login') {
      const p = CLIENT_ID && await cekGoogle(String(data.credential || ''));
      if (!p) { kirim(res, 401, { error: 'Login Google gagal' }); return true; }
      const u = users[p.sub] ||= { xp: 0, koin: 0, punya: ['polos'], border: 'polos', dibaca: [], sesi: [], terakhir: 0 };
      u.hadiahHarian ||= {}; if(u.hadiahHarian.login!==tanggal()){u.hadiahHarian.login=tanggal();u.koin=(u.koin||0)+100;}
      u.nama = String(p.name || 'Pembaca').slice(0, 30);
      u.foto = p.picture || '';
      u.email = String(p.email_verified) === 'true' ? String(p.email).toLowerCase() : '';
      const t = randomBytes(32).toString('hex');
      u.sesi = [...u.sesi, hash(t)].slice(-5);
      simpan();
      kirim(res, 200, { user: pribadi(u) }, kue(req, t, 30 * 86400));
    } else {
      const u = cari(req);
      if (!u) { kirim(res, 401, { error: 'Login dulu' }); return true; }
      if (path === '/api/logout') {
        u.sesi = u.sesi.filter((h) => h !== hash(token(req)));
        simpan();
        kirim(res, 200, {}, kue(req, '', 0));
      } else if (path === '/api/profil') {
        // Foto dan nama pilihan sendiri, supaya ikut berubah di leaderboard & chat.
        if (typeof data.foto === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(data.foto)) u.fotoSendiri = data.foto;
        if (typeof data.nama === 'string' && data.nama.trim()) u.namaSendiri = data.nama.trim().slice(0, 30);
        simpan();
        saatPrivasi(idDari(u), publik(u)); // sync ke chat publik
        kirim(res, 200, { user: pribadi(u) });
      } else {
        const b = [...BORDER, ...KARTU].find((x) => x.id === data.id);
        if (!b) kirim(res, 404, { error: 'Border tidak ada' });
        else if (!u.punya.includes(b.id) && u.koin < b.harga) kirim(res, 400, { error: 'Koin kamu belum cukup' });
        else {
          if (!u.punya.includes(b.id)) { u.koin -= b.harga; u.punya.push(b.id); }
          if (b.id.startsWith('kn-')) u.kartu = b.id; else u.border = b.id;
          simpan();
          saatPrivasi(idDari(u), publik(u)); // sync border ke chat
          kirim(res, 200, { user: pribadi(u) });
        }
      }
    }
  } else if (path === '/api/admin') {
    // Hak akses diperiksa di server pada setiap permintaan.
    const saya = cari(req);
    if (!owner(saya)) { kirim(res, 403, { error: 'Khusus owner' }); return true; }
    if (req.method === 'POST') {
      let data;
      try { data = await badan(req); } catch { kirim(res, 400, { error: 'Permintaan tidak valid' }); return true; }
      const u = Object.hasOwn(users, data.id) ? users[data.id] : null, n = data.jumlah;
      if (!u) { kirim(res, 404, { error: 'User tidak ada' }); return true; }
      if (data.aksi === 'hapus' && u !== saya) buang(data.id);
      else if (['koin', 'xp'].includes(data.aksi) && Number.isInteger(n) && Math.abs(n) <= 100000) {
        if (data.aksi === 'koin') u.koin = Math.max(0, u.koin + n);
        else {
          u.xpMusim = Math.max(0, skor(u) + n);
          u.musim = musim();
          u.xp = Math.max(0, u.xp + n);
        }
      } else { kirim(res, 400, { error: 'Aksi tidak valid' }); return true; }
      simpan();
    }
    kirim(res, 200, Object.entries(users).map(([id, u]) =>
      ({ id, nama: u.nama, email: u.email || '', xp: u.xp, koin: u.koin, chapter: u.dibaca.length, saya: u === saya })));
  } else if (path === '/api/border') kirim(res, 200, BORDER);
  else if (path === '/api/kartu') kirim(res, 200, KARTU);
  else return false;
  return true;
}

export const siapa = (req) => cari(req);
export const adalahOwner = (req) => owner(cari(req));
export const idPublik = idDari;
export const userDariPid = (pid) => Object.values(users).find((u) => idDari(u) === pid);
export { simpan };
export const profilPublik = publik;
export const statusChat = (u) => {
  const s = skor(u);
  return { verif: owner(u), top: s > 0 && Object.values(users).every((x) => skor(x) <= s) };
};
