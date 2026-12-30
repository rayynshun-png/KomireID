# KomireID
1. Pasang Node.js 20+, jalankan `npm install`, lalu `npm start`
2. Buka http://localhost:3000
3. Data komik gabungan Voratoon + Komiku + Ikiru + Kiryuu (cache 3 menit). Domain bisa diganti lewat VORATOON_BASE. Cek: node scrape/voratoon.js test, node scrape/komiku.js, node scrape/ikiru.js, node scrape/kiryuu.js
4. Opsional: buat proxies.txt (host:port:user:pass per baris). Jangan di-commit.

API: /api/comics?q= , /api/comics/:id , /api/comics/:id/chapters/:n

## Login Google (leaderboard & toko)
1. Di Google Cloud Console buat OAuth Client ID tipe "Web application".
2. Authorized JavaScript origins: http://localhost dan http://localhost:3000 (nanti tambah domain https kamu).
3. Client ID sudah terpasang di akun.js. Jalankan: npm start
Data akun tersimpan di users.json (jangan di-commit, sering-sering backup).

## MongoDB (opsional)

Isi `MONGODB_URI` (dan `MONGODB_DB`, default `komireid`) lalu jalankan:

    npm install
    MONGODB_URI="mongodb+srv://USER:PASSWORD@cluster/..." npm start

Akun dan chat disimpan di koleksi `users` dan `chat`. Saat koleksi masih kosong, isi `users.json` / `chat.json` dipindahkan otomatis. Tanpa `MONGODB_URI`, tetap pakai file JSON.
