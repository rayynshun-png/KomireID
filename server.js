import { readFile, writeFile } from 'node:fs/promises';
import http from 'node:http';
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as voratoon from './scrape/voratoon.js';
import * as komiku from './scrape/komiku.js';
import * as ikiru from './scrape/ikiru.js';
import * as kiryuu from './scrape/kiryuu.js';
import { createMerger } from './merge.js';
import { akun, hadiah, adalahOwner } from './akun.js';
import { chat } from './chat.js';
import { teman } from './teman.js';
import os from 'node:os';

const { request } = voratoon;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json' };
const sharp = await import('sharp').then((m) => m.default, () => null);
// Hemat RAM: matikan cache internal sharp dan proses gambar satu per satu.
sharp?.cache(false);
sharp?.concurrency(1);

// Sumber data: scraper, hasilnya disimpan sementara di memori agar situs sumber tidak dibanjiri.
const sources = [
  { name: 'voratoon', prefix: '', referer: (process.env.VORATOON_BASE || 'https://14.voratoon.com') + '/', actions: voratoon.actions },
  { name: 'komiku', prefix: 'm', referer: komiku.referer, actions: komiku.actions },
  { name: 'ikiru', prefix: 'i', referer: ikiru.referer, actions: ikiru.actions },
  { name: 'kiryuu', prefix: 'k', referer: kiryuu.referer, actions: kiryuu.actions }
];
const cache = new Map();
// Cache dibatasi menurut ukuran, bukan cuma jumlah, supaya RAM tidak habis.
const BATAS_CACHE = 15e6;
let ukuranCache = 0;
function buangCache(key) {
  const lama = cache.get(key);
  if (lama) { ukuranCache -= lama.size; cache.delete(key); }
}
// JSON.parse membuat salinan teks baru. Tanpa ini, potongan teks hasil scrape bisa menahan seluruh HTML halaman di memori.
function simpanCache(key, data, expires) {
  const json = JSON.stringify(data), salinan = JSON.parse(json);
  buangCache(key);
  cache.set(key, { data: salinan, expires, size: json.length });
  ukuranCache += json.length;
  while (cache.size > 500 || ukuranCache > BATAS_CACHE) buangCache(cache.keys().next().value);
  return salinan;
}
// Data lama (maksimal 1 jam) langsung dipakai sambil diperbarui di belakang layar.
const pending = new Map();
async function scrape(source, action, input) {
  const key = source.name + ':' + action + ':' + (input || '');
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.data;
  if (!pending.has(key)) {
    const job = (async () => {
      const r = await source.actions[action].run(input);
      if (!r.ok) throw new Error(source.name + ' ' + r.data.message);
      const minutes = action === 'chapter' ? 60 : action === 'detail' || action === 'chapters' ? 15 : 3;
      const data = simpanCache(key, r.data, Date.now() + minutes * 60 * 1000);
      persist();
      return data;
    })().finally(() => pending.delete(key));
    pending.set(key, job);
  }
  if (hit && Date.now() - hit.expires < 24 * 60 * 60 * 1000) {
    pending.get(key).catch((e) => console.error(e.message));
    return hit.data;
  }
  return pending.get(key);
}
const merger = createMerger(sources, scrape);

// Cek langsung tiap sumber (tanpa cache) dan spesifikasi mesin yang menjalankan server.
async function cekSistem() {
  const sumber = await Promise.all(sources.map(async (s) => {
    const mulai = Date.now();
    let timer;
    try {
      const r = await Promise.race([s.actions.home.run(), new Promise((_, no) => { timer = setTimeout(() => no(new Error('timeout 15 detik')), 15000); })]);
      const jumlah = r.ok ? r.data.items?.length || 0 : 0;
      return { nama: s.name, on: jumlah > 0, jumlah, ms: Date.now() - mulai, pesan: r.ok ? '' : String(r.data.message) };
    } catch (e) {
      return { nama: s.name, on: false, jumlah: 0, ms: Date.now() - mulai, pesan: e.message };
    } finally { clearTimeout(timer); }
  }));
  const gb = (n) => (n / 1024 ** 3).toFixed(1) + ' GB';
  let disk = '-';
  try { const d = fs.statfsSync(__dirname); disk = `${gb(d.bavail * d.bsize)} kosong dari ${gb(d.blocks * d.bsize)}`; } catch {}
  return { sumber, host: {
    Sistem: `${os.type()} ${os.release()} (${os.arch()})`,
    CPU: `${os.cpus()[0]?.model || 'tidak terbaca'} • ${os.availableParallelism()} core`,
    RAM: `${gb(os.freemem())} kosong dari ${gb(os.totalmem())}`,
    'RAM server': (process.memoryUsage().rss / 1048576).toFixed(0) + ' MB',
    Disk: disk,
    'Node.js': process.version,
    'Nyala selama': Math.floor(process.uptime() / 60) + ' menit' } };
}

// Gambar ikut diambil lewat server (dan proxy). Hanya host yang muncul dari hasil scrape yang diizinkan.
const imageHosts = new Map();
// Cache disimpan ke file supaya setelah server dinyalakan ulang daftar langsung tampil.
const CACHE_FILE = new URL('./cache.json', import.meta.url);
let saving;
function persist() {
  saving ||= setTimeout(() => {
    saving = null;
    writeFile(CACHE_FILE, JSON.stringify({ cache: [...cache], hosts: [...imageHosts] })).catch((e) => console.error(e.message));
  }, 60000);
}

function img(u, source) {
  if (!u) return u;
  imageHosts.set(new URL(u).host, source.referer);
  return '/img?u=' + encodeURIComponent(u);
}
const kecil = (u) => u && u + '&w=360';
// Cover diperkecil jadi WebP; kalau sharp gagal, kirim gambar asli.
const coverCache = new Map();
let coverUkuran = 0;
async function perkecil(key, g) {
  if (!sharp) return g;
  if (!coverCache.has(key)) {
    try {
      const data = await sharp(g.data).resize({ width: 360, withoutEnlargement: true }).webp({ quality: 75 }).toBuffer();
      coverUkuran += data.length - (coverCache.get(key)?.data.length || 0);
      coverCache.set(key, { type: 'image/webp', data });
      // Maks. 25 MB.
      for (const [k, v] of coverCache) {
        if (coverUkuran <= 25e6 || k === key) break;
        coverCache.delete(k);
        coverUkuran -= v.data.length;
      }
    } catch { return g; }
  }
  return coverCache.get(key);
}
async function image(res, u, w) {
  let target;
  try { target = new URL(u); } catch { return send(res, 400, { error: 'URL tidak valid' }); }
  if (!/^https?:$/.test(target.protocol) || !imageHosts.has(target.host)) return send(res, 403, { error: 'Ditolak' });
  if (!gambarCache.has(target.href)) {
    if (!gambarJalan.has(target.href)) gambarJalan.set(target.href, ambilGambar(target).finally(() => gambarJalan.delete(target.href)));
    await gambarJalan.get(target.href);
  }
  let g = gambarCache.get(target.href);
  if (g && w) g = await perkecil(target.href, g);
  if (!g) return send(res, 502, { error: 'Gambar gagal diambil' });
  res.writeHead(200, { 'Content-Type': g.type, 'Content-Length': g.data.length, 'Cache-Control': 'public, max-age=604800' });
  res.end(g.data);
}
// Cache gambar di memori (maks. 80 MB, yang terlama dibuang).
const gambarCache = new Map(), gambarJalan = new Map();
let gambarUkuran = 0;
async function ambilGambar(target) {
  const headers = { 'user-agent': 'Mozilla/5.0 (Linux; Android 10; K)', referer: imageHosts.get(target.host) };
  const r = await request(target.href, undefined, { headers, responseType: 'arraybuffer', maxRedirects: 3, maxContentLength: 15e6 });
  const type = String(r.headers['content-type'] || '');
  if (r.status !== 200 || !/^image\/(jpeg|png|webp|gif|avif)/.test(type)) return;
  gambarCache.set(target.href, { type, data: r.data });
  gambarUkuran += r.data.length;
  for (const [k, v] of gambarCache) {
    if (gambarUkuran <= 80e6) break;
    gambarCache.delete(k);
    gambarUkuran -= v.data.length;
  }
}

const summary = (x) => ({ id: x.id, judul: x.title, cover: kecil(img(x.cover, sources[x.rank])), ch: x.latestChapterNumber });

// Bagian beranda. Kalau satu bagian gagal, yang lain tetap tampil.
async function sections(res) {
  const names = ['popular', 'ongoing', 'completed'];
  const results = await Promise.allSettled(names.map((n) => merger.list(n)));
  const data = Object.fromEntries(names.map((n, i) =>
    [n, results[i].status === 'fulfilled' ? results[i].value.slice(0, 20).map(summary) : []]));
  // Series baru hanya dari Voratoon.
  const cepat = (p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('newseries lambat')), 4000).unref())]);
  data.newseries = await cepat(scrape(sources[0], 'newseries')).then(
    (r) => r.items.slice(0, 20).map((c) => summary({ ...c, id: c.mangaId, rank: 0 })),
    (e) => { console.error(e.message); return []; });
  // Rekomendasi khusus Kiryuu: populer dulu, ditambah beranda.
  const k = sources.findIndex((s) => s.name === 'kiryuu');
  const dariKiryuu = await Promise.allSettled(['popular', 'home'].map((a) => cepat(scrape(sources[k], a))));
  const isiKiryuu = dariKiryuu.flatMap((r) => (r.status === 'fulfilled' ? r.value.items : []));
  data.rekomendasi = [...new Map(isiKiryuu.map((c) => [c.mangaId, c])).values()].slice(0, 11)
    .map((c) => summary({ ...c, id: sources[k].prefix + '_' + c.mangaId, rank: k }));
  // Per format: gabungan daftar yang sudah ada, tanpa judul ganda.
  const extra = await Promise.allSettled([merger.list('home'), merger.list('browse', '1')]);
  const pool = [...results, ...extra].flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  const unik = [...new Map(pool.map((x) => [x.title.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), x])).values()];
  for (const t of ['manhwa', 'manhua', 'manga']) data[t] = unik.filter((x) => String(x.type || '').toLowerCase() === t).slice(0, 20).map(summary);
  send(res, 200, data);
}

// Cover untuk komik tersimpan: link diambil ulang dari sumbernya, jadi tidak kedaluwarsa.
async function savedCover(res, id) {
  if (!id || !/^[\w%-]+$/.test(id)) return send(res, 404, { error: 'Komik tidak ditemukan' });
  const source = sources.find((s) => s.prefix && id.startsWith(s.prefix + '_')) || sources[0];
  const { cover } = await scrape(source, 'detail', source.prefix ? id.slice(source.prefix.length + 1) : id);
  if (!cover) return send(res, 404, { error: 'Cover tidak ada' });
  img(cover, source);
  return image(res, cover, true);
}

// Beberapa genre: daftarnya digabung, yang cocok dengan genre terbanyak ditaruh paling atas.
async function banyakGenre(genres) {
  const results = await Promise.allSettled(genres.map((g) => merger.list('genre', g)));
  if (results.every((r) => r.status === 'rejected')) throw results[0].reason;
  const found = new Map();
  for (const r of results) {
    for (const x of r.status === 'fulfilled' ? r.value : []) {
      const k = x.title.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      if (!found.has(k)) found.set(k, { x, n: 0 });
      found.get(k).n++;
    }
  }
  return [...found.values()].sort((a, b) => b.n - a.n).map((v) => v.x);
}

// Genre saja untuk spotlight: cukup satu sumber, tanpa mencari sumber lain dan daftar chapter.
const sumberId = (id) => {
  const source = sources.find((s) => s.prefix && id.startsWith(s.prefix + '_')) || sources[0];
  return [source, source.prefix ? id.slice(source.prefix.length + 1) : id];
};
const detailSaja = (id) => scrape(sumberId(id)[0], 'detail', sumberId(id)[1]);

async function api(res, url, id, c, n, req) {
  if (!id) {
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const page = url.searchParams.get('page') || '';
    const g = url.searchParams.get('genre') || '';
    const genres = g.split(',').filter((x) => /^[a-z-]+$/.test(x)).slice(0, 8);
    const genre = genres.length;
    const type = (url.searchParams.get('type') || '').toLowerCase();
    const st = (url.searchParams.get('status') || '').toLowerCase();
    const status = ['ongoing', 'completed'].includes(st) ? st : '';
    let items = /^\d{1,4}$/.test(page) ? await merger.list('browse', page)
      : genre ? await banyakGenre(genres)
      : q ? await merger.list('search', q)
      : await merger.list(status || 'home');
    // Saring status: daftar genre/pencarian tidak selalu memuat status, jadi dicocokkan juga dengan daftar status.
    if (status && (genre || q)) {
      const norm = (x) => x.title.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      const same = new Set((await merger.list(status).catch(() => [])).map(norm));
      items = items.filter((x) => String(x.status || '').toLowerCase() === status || same.has(norm(x)));
    }
    if (type) items = items.filter((x) => String(x.type || '').toLowerCase() === type);
    return send(res, 200, items.map(summary));
  }
  if (!/^[\w%-]+$/.test(id)) return send(res, 404, { error: 'Komik tidak ditemukan' });
  const { main: d, found } = await merger.open(id);
  const chapters = await merger.chapters(found);
  if (!c) {
    const source = sources.find((s) => s.prefix && id.startsWith(s.prefix + '_')) || sources[0];
    return send(res, 200, {
      id, judul: d.title, cover: img(d.cover, source), sinopsis: d.synopsis,
      genre: d.genres, tipe: d.type, status: d.status,
      chapters: [...chapters.keys()].sort((a, b) => b - a)
    });
  }
  const copies = c === 'chapters' && chapters.get(n);
  if (!copies) return send(res, 404, { error: 'Chapter tidak ditemukan' });
  const { source, images } = await merger.pages(copies);
  if (!url.searchParams.has('pre')) hadiah(req, id + '#' + n);
  return send(res, 200, { pages: images.map((x) => img(x.url, source)) });
}

try {
  const saved = JSON.parse(await readFile(CACHE_FILE, 'utf8'));
  for (const [k, v] of saved.cache) simpanCache(k, v.data, v.expires);
  for (const [k, v] of saved.hosts) imageHosts.set(k, v);
} catch (e) {
  if (e.code !== 'ENOENT') console.error('cache.json:', e.message);
}

function sendFile(res, file, data) {
  const ext = path.extname(file);
  // HTML dan JS selalu dicek ulang; aset lain disimpan 1 hari.
  res.setHeader('Cache-Control', ext === '.html' || ext === '.js' ? 'no-cache' : 'public, max-age=86400');
  const type = TYPES[ext] || 'application/octet-stream';
  // Teks dikirim apa adanya (string) supaya file .json tidak di-stringify ulang.
  send(res, 200, /json|text/.test(type) ? data.toString() : data, type);
}

function send(res, status, body, type = 'application/json') {
  let data = type === 'application/json' && typeof body !== 'string' ? JSON.stringify(body) : body;
  const head = { 'Content-Type': type };
  // Kompres teks supaya loading lebih ringan.
  if (res.gzip && /json|text/.test(type)) { data = zlib.gzipSync(data); head['Content-Encoding'] = 'gzip'; }
  res.writeHead(status, head);
  res.end(data);
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    res.gzip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    const [a, b, id, c, n] = url.pathname.split('/').filter(Boolean);

    if (url.pathname === '/api/admin/sumber') return adalahOwner(req) ? send(res, 200, await cekSistem()) : send(res, 403, { error: 'Khusus owner' });
    if (await chat(req, res, url.pathname)) return;
    if (await teman(req, res, url.pathname)) return;
    if (await akun(req, res, url.pathname)) return;
    if (a === 'cover') return await savedCover(res, b);
    if (a === 'img') return await image(res, url.searchParams.get('u'), url.searchParams.has('w'));
    // Genre yang benar-benar muncul di komik yang pernah dibuka.
    if (a === 'api' && b === 'genre-komik') {
      if (!id || !/^[\w%-]+$/.test(id)) return send(res, 404, { error: 'Komik tidak ditemukan' });
      return send(res, 200, { genre: (await detailSaja(id)).genres || [] });
    }
    if (a === 'api' && b === 'genres') return send(res, 200, [...new Set([...cache].filter(([k]) => k.includes(':detail:')).flatMap(([, v]) => v.data.genres || []))]);
    if (a === 'api' && b === 'sections') return await sections(res);
    if (a === 'api' && b === 'comics') return await api(res, url, id, c, n, req);

    const file = path.join(PUBLIC, path.normalize(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, { error: 'Ditolak' });
    fs.readFile(file, (err, data) => err
      ? send(res, 404, { error: 'Tidak ada' })
      : sendFile(res, file, data));
  } catch (e) {
    console.error(e.message);
    send(res, 502, { error: 'Gagal mengambil data dari sumber' });
  }
}).listen(PORT, process.env.HOST, () => {
  console.log(`KomireID: http://localhost:${PORT}`);
  // Siapkan daftar beranda sejak server dinyalakan.
  const warm = () => {
    // Genre spotlight (5 teratas) disiapkan sebelum ada yang membuka.
    merger.list('popular').then((l) => Promise.allSettled(l.slice(0, 5).map((x) => detailSaja(x.id)))).catch((e) => console.error(e.message));
    ['home', 'popular', 'ongoing', 'completed'].forEach((a) => merger.list(a).catch((e) => console.error(e.message)));
    merger.list('browse', '1').catch((e) => console.error(e.message));
    scrape(sources[0], 'newseries').catch((e) => console.error(e.message));
  }
  warm();
  setInterval(warm, 3 * 60 * 1000);
});
