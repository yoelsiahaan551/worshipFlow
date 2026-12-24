# WorshipFlow — Web Presentasi Lirik Rohani ala EasyWorship

Aplikasi web presentasi ibadah 100% frontend berbasis **Next.js + Tailwind CSS**, siap deploy gratis di **Vercel**, **Netlify**, **Cloudflare Pages**, atau **GitHub Pages**.

## Fitur Utama

- **Pencarian Lirik Rohani (Lokal + Online):** Dilengkapi library awal kidung/pujian serta pencarian otomatis ke database lirik publik (**LRCLIB**) untuk mencari ribuan lagu rohani Indonesia & Barat langsung dari browser.
- **Edit Lirik Live & Tambah Lagu:** Semua lagu bisa diedit kapan saja (pembagian slide otomatis per bait/reff), tersimpan lokal di browser (`localStorage`), dan langsung ter-update ke layar proyektor jika sedang Live.
- **Layar Proyektor Terpisah (`/projector`):** Tampilan khusus jemaat yang 100% bersih tanpa tombol, tanpa sidebar, dan kursor otomatis tersembunyi. Sinkron *real-time* via `BroadcastChannel` + `localStorage` tanpa perlu server/backend!
- **8 Background Animasi ala EasyWorship:** Dirender halus 60fps menggunakan HTML5 Canvas (*Golden Sanctuary, Aurora Worship, Celestial Nebula, Sacred Embers, Living Waters, Heavenly Bokeh, Cross Radiance, Midnight Grace*) + dukungan upload gambar atau URL video custom.
- **Kontrol Operator Lengkap:** Jadwal Ibadah (*Setlist*), Live Output Monitor 16:9 WYSIWYG, tombol cepat **LIVE**, **CLEAR (`C`)**, **SAMBUTAN (`L`)**, **BLACK (`B`)**, navigasi panah keyboard (`←`/`→`/`Space`), serta Backup/Import library `.json`.

## Cara Menjalankan Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`.

## Cara Setup Proyektor (Agar Klik Operator Tidak Terlihat Jemaat)

1. Hubungkan laptop ke proyektor/TV lalu tekan **`Win + P`** (Windows) dan pilih **Extend / Perluas** (jangan *Duplicate*).
2. Buka aplikasi di layar laptop, lalu klik tombol **"Buka Layar Proyektor"** di kanan atas.
3. Geser jendela `/projector` yang terbuka ke layar proyektor kedua, lalu klik **Fullscreen (`F`)**.
4. Operator kini bebas mencari lagu, mengedit lirik, dan berpindah slide di laptop sementara jemaat hanya melihat lirik & animasi yang bersih.

## Cara Deploy Gratis

- **Vercel (Disarankan):** Push folder ini ke GitHub, import di [vercel.com](https://vercel.com), langsung klik **Deploy**.
- **Netlify / Cloudflare Pages / Static Host:** Jalankan `npm run build`, lalu upload folder `out/`.
