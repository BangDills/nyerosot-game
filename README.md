# NYEROSOT!

Game arena *knockback* 4 pemain di atas panggung es licin ala **Crash Bash (PS1) — Polar Panic**, dirancang *mobile-browser first* dengan kontrol sentuh semi-transparan dan dukungan *multi-touch* penuh.

**Main Langsung (GitHub Pages):** https://bangdills.github.io/nyerosot-game/

## Fitur Utama
* **Mode Mabar Online 4 Pemain (Langsung di GitHub Pages!):**
  * 1 pemain klik **`Buat Room (4 Pemain)`** → salin link undangan (`?room=XXXX`) atau bagikan kode 4 huruf.
  * Hingga 3 teman lain gabung lewat link/kode tersebut dan bebas memilih **Karakter** & **Hewan** masing-masing (slot kosong otomatis bisa diisi **Bot AI** atau dimatikan oleh Host).
* **16 Kombinasi (4 Karakter × 4 Mount):**
  * **Karakter (Penunggang):** *Bocah Kampung* (P1), *Pak RT* (P2), *Anak Kos* (P3), *Mbak Tangguh* (P4).
  * **Mount (Hewan):** *Domba* (*Wool Puff*), *Kuda Poni* (*Brake Kick*), *Ayam Jago* (*Panic Flap*), *Kerbau Mini* (*Heavy Stomp*).
* **Mekanik Lantai Licin (*Risk vs Reward*):** Tetap bisa jalan-jalan sambil nyerosot; tekan atau tahan tombol **`DORONG`** untuk menerjang lawan sampai cebur. Kalau kena, lawan mental dan kamu langsung mengerem aman (*Impact Stop*); kalau meleset, kamu ikut **nyerosot panik**!
* **Arena Menyusut & Power-Up:** Tepi es retak dan jatuh bertahap hingga *Sudden Death*, lengkap dengan **Cabai Pedas** (+power) dan **Sepatu Anti-Selip**.
* **First to 5 Poin & Podium:** Termasuk gelar akhir pertandingan (*Tukang Seruduk*, *Raja Nyerosot*, *Si Paling Licin*).

## Kontrol
* **HP (Browser Portrait):**
  * Kiri bawah: Joystick **`MOVE`** (*single-surface multi-touch*).
  * Kanan bawah: **`DORONG`** (tap cepat / tahan-lepas) & **`SKILL`** (jurus khas tiap hewan).
* **PC:** `WASD` / tombol Panah (gerak), `Spasi` (tahan & lepas dorong), `Shift` / `E` (skill).

## Catatan Jaringan & Server WebSocket (Opsional)
Di **GitHub Pages**, mode mabar berjalan langsung antar-perangkat (Host memegang simulasi arena, jadi pastikan tab Host tetap terbuka selama pertandingan). Jika pada jaringan seluler tertentu koneksi terhambat NAT operator, coba gunakan Wi-Fi atau ganti Host.

Repository ini juga menyertakan server multiplayer WebSocket opsional (`server.js`) untuk hosting terpusat:

```bash
npm install
npm start
```

Server berjalan pada `PORT` (default `8080`).
