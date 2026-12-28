# NYEROSOT!

Game arena *knockback* 4 pemain di atas panggung es licin ala **Crash Bash (PS1) — Polar Panic**, dirancang *mobile-browser first* dengan kontrol sentuh semi-transparan dan dukungan *multi-touch* penuh.

**Main Langsung (GitHub Pages):** https://bangdills.github.io/nyerosot-game/

## Fitur Utama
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

## Menjalankan Server Multiplayer 4 Pemain (Opsional)
Versi GitHub Pages menjalankan mode **Main Solo (vs 3 Bot)** secara statis langsung di browser. Repository ini juga menyertakan server multiplayer 4 pemain berbasis WebSocket (`server.js`) untuk mabar lewat kode room 4 huruf:

```bash
npm install
npm start
```

Server berjalan pada `PORT` (default `8080`).
