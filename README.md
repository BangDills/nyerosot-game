# NYEROSOT!

Game arena knockback 4 pemain lantai licin berbasis browser mobile — terinspirasi dari *Crash Bash (PS1) — Polar Panic*.

## Main Langsung
- **Dedicated Server (Cloudflare Workers):** https://nyerosot-game.pinokioarab.workers.dev/
- **GitHub Pages (terhubung ke Cloudflare Worker via `config.js`):** https://bangdills.github.io/nyerosot-game/
- **Mode Mabar 4 Pemain:** Buat room (dengan nama room opsional), gabung langsung lewat daftar **Room Terbuka** tanpa kode, atau pakai kode invit 4 huruf / link `?room=XXXX`.

## Fitur Utama (v2.1)
- **Mode Permainan (Host Memilih):**
  - **Free For All (FFA):** Musuhan semua, bertahan paling akhir tiap ronde.
  - **Co-op 2v2 (Friendly Kill AKTIF!):** Tim Biru vs Tim Merah (bisa pilih/pindah tim di lobby). Hati-hati saat dorong — kawan setim tetap bisa terdorong & jatuh (*Pengkhianat Tim*)!
- **Sistem Skor 5 Ronde:** Setiap pertandingan berlangsung tepat **5 ronde** (`R1/5`–`R5/5`). Pemenang ronde (pemain terakhir di FFA / tim bertahan di 2v2) mendapat `+1 Ronde`.
- **2 Mode Map:**
  - **Normal (default):** Pinggiran es terbuka.
  - **Tembok Es:** 8 segmen tembok es mengitari pinggir arena — dorongan kencang pertama bikin tembok **RETAK** & memantulkan pemain balik; dorongan kedua bikin tembok **HANCUR** sehingga terbuka ke air! (Tembok otomatis utuh lagi di ronde baru & runtuh saat *Sudden Death*.)
- **4 Karakter × 8 Hewan (32 Kombinasi):**
  - *Karakter:* Bocah Kampung, Pak RT, Anak Kos, Mbak Tangguh.
  - *Hewan & Skill:* Domba (*Wool Puff*), Kuda Poni (*Brake Kick*), Ayam Jago (*Panic Flap*), Kerbau Mini (*Heavy Stomp*), **Kangguru** (*Kangaroo Kick* — menendang musuh), **Panda** (*Panda Roll* — jadi bola bulat pendorong), **Harimau** (*Auman Maut* — stun musuh terdekat 1,5 dtk), **Burung Merak** (*Lompat Merak* — lompat menghindar / evade).
- **UI Portrait Hero Profile Card (2 Langkah):**
  - *Solo vs AI:* Isi Nama → `1/2 KARAKTER` → `2/2 HEWAN` → Mulai Main.
  - *Mabar Online:* Hub Room Terbuka / Buat Room / Kode Invit → `1/2 KARAKTER` → `2/2 HEWAN` → **Semua Pemain Wajib Klik `SIAP!`** sebelum Host bisa memulai.
- **Kontrol Dual-Thumb Multi-Touch:** Joystick `MOVE` di kiri bawah, tombol `DORONG` (tap / tahan untuk charge) & `SKILL` di kanan bawah.
- **High-Risk High-Reward:** Meleset saat dorong bikin karakter **NYEROSOT!** dan rentan kena *counter bonk* (+25% knockback).
- **Dedicated Server Anti-Lag-Host:** Menggunakan **Cloudflare Workers + Durable Objects (SQLite, APAC hint)** sehingga tiap room berjalan terpisah di edge terdekat Indonesia — kalau salah satu pemain nge-lag atau keluar, pemain lain tetap lancar dan *host* otomatis berpindah (*Host Migration*).
- **Indikator Ping (ms):** Muncul di kanan atas saat bermain online di server dedicated.
- **Arena Menyusut (Sudden Death):** Lapisan es luar retak dan jatuh; power-up **Cabai Pedas** & **Sepatu Anti-Selip**.
- **Podium & Gelar Lucu:** Gelar (*Tukang Seruduk*, *Raja Nyerosot*, *Si Paling Licin*, dan *Pengkhianat Tim* di mode Co-op).

## Deploy Dedicated Server ke Cloudflare (Gratis!)

1. Buka [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Import a repository**.
2. Pilih repo `BangDills/nyerosot-game`.
3. Biarkan pengaturan default (Cloudflare otomatis membaca `wrangler.jsonc`, mengaktifkan **Static Assets** dari `./docs` dan **SQLite-backed Durable Objects** `GameRoom` + `RoomDirectory` yang tersedia di Free Plan).
4. Klik **Deploy**. Setiap `git push` ke `main` akan auto-deploy!

Atau lewat CLI lokal:
```bash
npm install
npm run dev:cf      # uji lokal di http://127.0.0.1:8787
npm run deploy:cf   # deploy ke Cloudflare Workers
```

> **Opsional (Menghubungkan GitHub Pages ke URL Cloudflare):**
> Isi `serverUrl` di `public/config.js` (dan salin ke `docs/config.js`), atau buka GitHub Pages dengan `?server=https://<nama-worker>.<subdomain>.workers.dev`.

## Jalankan Server Node.js Lokal (Alternatif)
```bash
npm install
npm start
# Buka http://localhost:8080
```

## Struktur Folder
- `worker/index.mjs` — Entrypoint Cloudflare Worker, `GameRoom` Durable Object (Hibernation WebSocket + physics loop 30 Hz + Ready Gate + Host Migration), & `RoomDirectory` Durable Object (`GET /api/rooms`).
- `wrangler.jsonc` — Konfigurasi Cloudflare Workers Static Assets & Durable Objects (`new_sqlite_classes` migrasi `v1` & `v2`).
- `server.js` — Server Express + WebSocket alternatif untuk lokal / container (paritas `/api/rooms` & Ready Gate).
- `shared/game-core.js` — Engine fisika & aturan game isomorfik (dipakai bersama oleh browser, Worker, dan Node.js).
- `public/` & `docs/` — Frontend HTML/CSS/JS, 8 sprite mount, Web Audio SFX, `config.js`, dan modul fallback P2P (`net-p2p.js`).
