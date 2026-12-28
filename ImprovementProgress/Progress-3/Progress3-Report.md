# Laporan Progress 3 — SevaAI (Fase 1–9)

**Tanggal:** 28 Desember 2026
**Repo:** frontend `D:\Seva-Client` (Next.js 16), backend `D:\Seva-Backend` (Express + Prisma + Neon)
**Status:** Fase 1–9 selesai dan lolos uji di lokal (server lokal + database Neon + Gemini asli). **Belum diuji di versi Vercel.**

Rincian keputusan ada di `D:\Seva-Backend\DECISIONS.md`, hasil uji lengkap di `D:\Seva-Backend\TESTING.md`.

---

## Ringkasan

Tujuan Progress 3 adalah membuat setiap fitur di proposal bisa didemokan. Keempat tahap *zero-anxiety* sekarang berjalan dari ujung ke ujung:

| Tahap | Nama | Sebelum Progress 3 | Sekarang |
|---|---|---|---|
| 0 | Kabari Lebih Dulu | Hanya gangguan mendadak | Gangguan mendadak + maintenance terjadwal (H-1, mulai, selesai) |
| 1 | Diagnosis Instan | Ada | Ada, ditambah kartu jadwal teknisi |
| 2 | Update Teknisi Langsung | Belum ada | Kunjungan teknisi dengan kabar status realtime |
| 3 | Penyelesaian Terverifikasi | Hanya setelah gangguan area | Juga setelah kunjungan teknisi ("Sudah normal" / "Belum") |

Selain itu ada verifikasi pelanggan, penyamaran OTP, dua lapis persetujuan, eskalasi di luar jam kerja, pintu masuk go-to-market, standar percakapan, dan KPI proposal di dashboard.

### Migration yang diterapkan ke Neon

| Fase | Migration |
|---|---|
| 1 | `20261228000000_p3_fase1_response_ms` |
| 2 | `20261228100000_p3_fase2_security_consent` |
| 3 | `20261228200000_p3_fase3_cs_hours` |
| 4 | `20261228300000_p3_fase4_technician_visit` |
| 5 | `20261228400000_p3_fase5_planned_maintenance` |
| 6 | `20261228500000_p3_fase6_entry_source` |
| 7 | `20261228600000_p3_fase7_list_message` |
| 8–9 | Tidak ada perubahan skema |

---

## Fase 1 — Audit dan adapter AI

**Point intinya pada fase ini:** SevaAI tidak lagi terikat ke Gemini. Semua panggilan AI lewat satu adapter, jadi saat Hackathon Day cukup mengganti `AI_PROVIDER` ke Meta Business Agent. Kalau AI mati, chat tetap jalan lewat aturan dan handoff.

**Backend**
- Semua panggilan AI lewat satu antarmuka `AiProvider` (`src/ai/provider.ts`). Kode Gemini lama dipindahkan ke `src/ai/providers/gemini.provider.ts`, satu-satunya file yang mengimpor `@google/genai`.
- `MetaBusinessAgentProvider` masih stub "belum dikonfigurasi". Format API Meta sengaja tidak ditebak sampai panitia membagikannya di Hackathon Day.
- Penyedia dipilih lewat `AI_PROVIDER=gemini|mba` (default `gemini`), divalidasi zod saat startup.
- Kalau penyedia error, `getAi()` mengembalikan `null`, sehingga router memakai heuristik, tombol, dan handoff. Mengganti penyedia tidak bisa membuat chat crash.
- Kolom baru `Message.responseMs`: waktu dari pesan pelanggan ke balasan pertama Bot, AI, atau CS.

**Frontend**
- Kartu "Efisiensi AI" di `/dashboard` menampilkan nama penyedia AI aktif.

**Hasil uji:** `grep "@google/genai"` hanya menemukan file Gemini; `AI_PROVIDER=mba` tidak crash; `responseMs` terisi untuk Bot, AI, dan CS. Regresi 12 skenario Progress 2 lolos.

---

## Fase 2 — Keamanan, pengungkapan AI, dan persetujuan

**Point intinya pada fase ini:** Pelanggan selalu tahu sedang bicara dengan asisten virtual dan bisa minta CS kapan saja. Data akun baru tampil setelah verifikasi 4 digit ID, OTP tidak pernah tersimpan atau sampai ke AI, dan persetujuan kabar layanan terpisah dari persetujuan promo.

**Backend**
- **Pengungkapan AI:** balasan pertama setiap percakapan berbunyi "Halo Kak [nama], saya SevaAI, asisten virtual [mitra]. Kakak bisa ketik CS kapan saja…". Sapaan polos ("halo", "hai", dan sejenisnya) kini dijawab seketika tanpa AI.
- **Kata kunci CS** (`cs`, `admin`, `operator`, `bicara dengan cs`, dan lainnya) selalu memicu handoff, di status apa pun.
- **Verifikasi 4 digit ID:**
  - Kolom baru `Customer.customerNumber` (`DEMO-` + 8 digit), `Conversation.verifiedAt`, dan `verifyAttempts`.
  - Data akun (tagihan, jadwal teknisi) hanya tampil bila verifikasi masih berlaku (< 24 jam). Jawaban benar melanjutkan permintaan awal tanpa pelanggan mengulang.
  - Salah 3 kali → handoff `VERIFIKASI_GAGAL`.
- **Penyamaran:** jawaban verifikasi, OTP, nomor kartu, dan PIN/password disimpan sebagai `••••` sebelum masuk database. Isi aslinya tidak pernah sampai ke AI, riwayat, atau ringkasan.
- **Guardrail keluar:** balasan Bot/AI yang meminta OTP/PIN/password/NIK diganti pesan aman.
- **Dua lapis persetujuan:** `serviceOptIn` (kabar layanan) terpisah dari `marketingOptIn` (promo), plus `marketingOptOutAt`.
- **Berhenti promo:** setiap kampanye promo membawa tombol "Berhenti promo". Kata kunci `STOP` dan `BERHENTI` juga berlaku, dan `promo aktif` mengaktifkan lagi lewat konfirmasi.
- **Validasi template:** template Pengingat (UTILITY) yang berisi kata promosi ditolak dengan alasan yang jelas (`UTILITY_HAS_PROMO`).

**Frontend**
- Simulator menampilkan ID pelanggan demo dengan 4 digit terakhir ditebalkan dan label "Data demo".
- Pesan tersamar diberi keterangan kecil di simulator dan inbox.
- `/campaigns` punya formulir "Template pesan" dengan pesan error validasi.
- Panel profil `/inbox` menampilkan ID pelanggan, status "Kabar layanan", dan "Info promo" (termasuk "Promo dihentikan sejak …").

**Ditemukan dan diperbaiki saat uji:** AI sempat menyebut nominal tagihan ("Rp350.000, overdue") ke pelanggan yang belum verifikasi. Sekarang, sebelum verifikasi, AI hanya tahu tagihan lunas atau belum.

---

## Fase 3 — Eskalasi di luar jam kerja

**Point intinya pada fase ini:** Minta CS di luar jam kerja tidak berakhir di keheningan. Pelanggan langsung dapat nomor tiket dan jam CS akan membalas, bot tetap menjawab pertanyaan umum selama antre, dan kasusnya muncul paling atas di inbox saat shift mulai.

**Backend**
- `Partner.csHours` menyimpan jam kerja CS per mitra (default Senin–Sabtu 08.00–20.00 WIB).
- Handoff di luar jam kerja: kasus masuk antrean (`queuedForNextShift`), pelanggan mendapat nomor tiket dan jam buka berikutnya, misalnya "besok (Selasa) pukul 08.00 WIB".
- Selama antre, bot tetap menjawab info umum (status gangguan, cara bayar, paket, cakupan). Permintaan lain, termasuk "CS" lagi, dibalas pengingat antrean tanpa tiket kedua.
- Setelah shift mulai, bot diam dan CS mengambil alih.
- Header `x-demo-now` menggeser jam untuk demo, hanya berlaku kalau `DEMO_MODE=true`.

**Frontend**
- Sakelar "Simulasikan di luar jam kerja" di simulator (muncul hanya saat `DEMO_MODE`).
- Header chat menampilkan "CS akan membalas [jam]" saat kasus antre.
- Inbox: badge "Antre shift berikutnya", dan kasus antre diurutkan paling atas.

**Hasil uji:** 9 dari 10 skenario lolos. Satu skenario ("cara bayar tagihan gimana?" saat antre) dibalas pengingat antrean karena Gemini sedang error 503 dan heuristik cadangan salah membaca niatnya; dengan AI normal pertanyaan itu dijawab.

---

## Fase 4 — Update Teknisi Langsung dan penyelesaian terverifikasi

**Point intinya pada fase ini:** Tahap 2 dan 3 proposal kini bisa didemokan. Pelanggan memilih jadwal teknisi di chat, menerima kabar setiap perubahan status secara realtime, dan tiket baru ditutup setelah pelanggan sendiri menjawab "Sudah normal".

**Backend**
- Tabel baru `TechnicianVisit` dan `TechnicianVisitEvent` (linimasa).
- **Kartu jadwal** muncul setelah foto router yang butuh teknisi (misalnya LOS merah) atau laporan gangguan individual yang sudah sampai tahap tiket. Isinya 3 hari kerja dan 3 slot (Pagi, Siang, Sore). Di produksi kartu ini menjadi WhatsApp Flow.
- **Status kunjungan:** SCHEDULED → ASSIGNED → ON_THE_WAY ⇄ DELAYED → ARRIVED → DONE (plus CANCELLED). Setiap perubahan mengirim kabar template ke pelanggan dan event Pusher `visit:updated`.
- Terlambat 2 kali → handoff `TEKNISI_TERLAMBAT`, prioritas URGENT, dengan ringkasan.
- "Teknisinya di mana?" dijawab dari status terakhir, setelah verifikasi.
- **Penyelesaian terverifikasi:** DONE tidak langsung menutup tiket.
  - "Sudah normal" → tiket RESOLVED, lalu pertanyaan kepuasan.
  - "Belum" → tiket dibuka ulang prioritas tinggi, dengan tawaran jadwal ulang atau CS.
  - Tanpa jawaban 24 jam → `AUTO_CLOSED` (lewat `/api/cron/visits`).

**Frontend**
- Kartu jadwal dan kartu status kunjungan di chat ([RichContent.tsx](../../src/components/chat/RichContent.tsx)).
- Panel kunjungan di detail `/tickets` ([VisitPanel.tsx](../../src/components/tickets/VisitPanel.tsx)): linimasa dan tombol ubah status dengan dialog konfirmasi berisi pratinjau pesan.
- Update realtime di `/chat` dan `/tickets`.

**Diperbaiki saat uji:** jam perkiraan tiba sekarang selalu WIB (sebelumnya mengikuti zona waktu komputer); foto router tidak lagi membuat tiket kedua bila tiket gangguan masih terbuka.

---

## Fase 5 — Maintenance terjadwal (Tahap 0)

**Point intinya pada fase ini:** Tahap 0 lengkap: selain gangguan mendadak, maintenance terjadwal dikabarkan H-1, saat mulai, dan saat selesai. Pelanggan di area yang melapor selama maintenance langsung diberi info, tanpa tiket baru.

**Backend**
- `OutageIncident.type` (`UNPLANNED` / `PLANNED`), `scheduledStart`, `scheduledEnd`, dan status baru `SCHEDULED`.
- `OutageNotification.stage` (`PRE_NOTICE` / `START` / `END`): satu baris per kabar. Jawaban follow-up lama dipindahkan otomatis ke baris `END` oleh migration.
- Endpoint kirim kabar H-1, mulai, dan selesai. Cron `/api/cron/outages` (dilindungi `CRON_SECRET`).
- Selama maintenance berjalan, pelanggan di area yang melapor "internet mati" atau mengirim foto router langsung diberi info maintenance, tanpa tiket baru.

**Frontend**
- Form `/outages` dengan pilihan "Gangguan mendadak" / "Maintenance terjadwal", input waktu dalam WIB.
- Tombol "Kirim kabar H-1", "Mulai maintenance", "Selesai"; badge "Terjadwal" dan "Akan datang".
- Kartu pemberitahuan maintenance di chat.

**Hasil uji:** 11 skenario lolos. Kabar H-1 dan mulai terkirim ke 13/13 pelanggan aktif di Desa Contoh 01; laporan saat maintenance tidak membuat tiket.

---

## Fase 6 — Pintu masuk go-to-market dan aktivasi

**Point intinya pada fase ini:** Setiap percakapan tercatat datang dari pintu masuk mana (QR router, website, aplikasi, tagihan, call center). Pelanggan baru melewati aktivasi dengan dua persetujuan terpisah, tanpa menghadang mereka yang datang dengan keluhan.

**Backend**
- `Conversation.source`: `QR_ROUTER`, `WEB_WIDGET`, `APP_LINK`, `INVOICE_EMAIL`, `CALL_CENTER`, `CAMPAIGN`, `DIRECT`.
- Teks pembuka tiap pintu masuk dikenali tanpa AI. Pertanyaan asli seperti "saya dari website, internet mati" tetap diproses normal.
- **Alur aktivasi** untuk pelanggan baru: pengungkapan AI → persetujuan kabar layanan (Setuju / Nanti saja) → persetujuan promo (Mau / Tidak) → konfirmasi. Semua tercatat sebagai `FunnelEvent`, termasuk `ACTIVATION_DROP` setelah 30 menit tanpa jawaban.
- Pelanggan yang langsung melapor gangguan ditangani dulu; persetujuan ditawarkan di akhir.
- Kabar gangguan dan maintenance kini hanya dikirim ke pelanggan dengan `serviceOptIn = true`.
- `GET /api/entry-points`: jumlah percakapan per kanal dan ringkasan aktivasi.

**Frontend**
- `/chat?src=qr-router` (dan slug lain) memilih profil "Pertama kali chat" dan mengisi teks pembuka.
- Pilihan "Masuk dari" di pengaturan simulator.
- Halaman baru `/entry-points` (menu "Pintu masuk"): 5 kartu kanal dengan kode QR (library `qrcode`), contoh copywriting, dan jumlah percakapan.
- Badge sumber di `/inbox`.

---

## Fase 7 — Standar percakapan

**Point intinya pada fase ini:** Percakapan mengikuti standar WhatsApp: maksimal 3 tombol per pesan (lebih dari itu otomatis jadi daftar pilihan), bot tidak pernah diam lebih dari 8 detik, dan pelanggan melihat indikator proses bila jawaban butuh waktu.

**Backend**
- **Maksimal 3 tombol** dikunci di lapisan penyimpanan pesan (`src/lib/prisma.ts` + `src/engine/messageLimits.ts`). Pesan dengan lebih dari 3 tombol otomatis disimpan sebagai tipe baru `LIST`. Satu-satunya flow yang melanggar ("belum yakin maksudnya", 4 tombol) sudah diperbaiki.
- **Anggaran AI 8 detik per giliran** (`AI_TURN_BUDGET_MS`). Lewat dari itu, balasan jatuh ke heuristik dan tombol, tidak pernah diam.
- **Indikator proses:** bila belum ada balasan setelah 2,5 detik, backend mengirim event `message:processing` dengan label seperti "mengecek gangguan di area Kakak".
- Region Vercel backend diatur ke `sin1`, sama dengan Neon.

**Frontend**
- Pesan `LIST` tampil sebagai lembar pilihan yang bisa dipakai dengan keyboard.
- Indikator proses mengikuti event dari server.
- Tampilan tombol, daftar, dan kartu jadwal dicek di lebar 360 px dan 390 px.

**Hasil uji**

| Cek | Hasil |
|---|---|
| Unit test (validator tombol + anggaran AI) | ✅ 9/9 |
| Pesan baru selama uji | ✅ maksimal 3 tombol |
| Median balasan AI | ✅ 4,7 dtk (target < 5 dtk) |
| Median balasan Bot | ⚠️ 1,1–1,6 dtk dari laptop (target < 1 dtk), karena query berurutan ke Neon Singapura. Perlu diukur ulang di Vercel |
| Safari iOS / Chrome Android asli | Belum diuji (360/390 px dicek lewat emulasi di Chrome desktop) |

---

## Fase 8 — Dashboard KPI sesuai proposal

**Point intinya pada fase ini:** Semua KPI yang dijanjikan proposal kini terlihat di dashboard per tahap, dihitung dari data nyata. Angka yang berupa perkiraan diberi label dan penjelasan cara hitungnya.

**Backend**
- Modul baru `src/engine/kpis.ts`, dikirim sebagai field `kpis` dari `GET /api/metrics` untuk periode 7/30/90 hari. Tidak ada angka statis.

**Frontend** — kartu baru di [/dashboard](../../src/app/(app)/dashboard/page.tsx), dikelompokkan per tahap:

| Kelompok | Isi |
|---|---|
| Ketenangan (Tahap 0) | Dikabari sebelum melapor (%), median waktu sampai kabar pertama, maintenance dikabari H-1 |
| Efisiensi (Tahap 1–2) | Selesai di kontak pertama (**perkiraan**), kunjungan tepat waktu dan rata-rata tunda, median waktu balas Bot/AI/CS |
| Kualitas (Tahap 3) | Penyelesaian terverifikasi (AUTO_CLOSED dan tanpa konfirmasi terpisah), tiket dibuka ulang |
| Campaign & go-to-market | Percakapan per pintu masuk, tingkat aktivasi, setuju promo, berhenti promo |
| Biaya | Porsi AI dengan garis target 40%, jumlah pesan per kategori (layanan, utility, marketing, AI) dengan catatan tarif mengikuti ketentuan Meta |

Setiap angka yang tidak jelas punya tooltip cara hitung. "Selesai di kontak pertama" satu-satunya yang berlabel perkiraan, karena kontak ulang dibaca dari percakapan baru, dan simulator membuat sesi baru setiap dibuka.

---

## Fase 9 — Seed, branding, dan skenario uji akhir

**Point intinya pada fase ini:** Prototipe siap didemokan: tidak ada lagi nama merek asli, data demo lengkap untuk setiap tahap, ke-15 skenario uji lolos di lokal, dan tombol "Reset demo" memastikan setiap latihan dimulai dari keadaan bersih.

**Branding**
- Dua mitra bermerek asli diganti mitra fiktif **Layanan Internet Demo** dan **NetRumah Demo**. Paket, harga, promo, area, dan FAQ ditulis ulang sebagai data fiktif (`prisma/knowledge/demo-partners.json`).
- Database Neon dibersihkan di tempat, tanpa reset: nama mitra diganti, paket lama dihapus atau diganti, dan 16 pesan yang menyebut merek lama diperbarui.
- File berisi data merek asli (`morarepublic.json`, `LAPORAN-DATA.md`, `scripts/clean_mitra.py`) dan script `clean:mitra` dihapus.

**Data demo** (`npm run seed:extras`, aman dijalankan ulang)
- Pelanggan NetRumah Demo dengan `serviceOptIn` bervariasi.
- Percakapan historis dari semua pintu masuk (27 hari terakhir), agar grafik tidak kosong.
- Satu kunjungan teknisi berstatus `ASSIGNED` ("Teknisi Demo – Budi").
- Maintenance besok 10.00–13.00 WIB di Desa Contoh 01.
- `csHours` terisi untuk semua mitra.

**Tombol "Reset demo"** di simulator (`POST /api/chat/demo-reset`): menutup tiket terbuka, membatalkan kunjungan yang belum selesai, dan menutup percakapan aktif milik pelanggan simulator di mitra yang dipilih. Riwayat pesan tetap. Tombol ini ada karena profil "Pelanggan aktif" selalu memakai pelanggan yang sama: mulai 2 tiket terbuka sisa latihan, laporan gangguan berikutnya langsung diserahkan ke CS sebagai "kesal".

### Hasil 15 skenario uji (lokal)

| # | Skenario | Hasil |
|---|---|---|
| 1 | `/chat?src=qr-router`, pelanggan baru | ✅ `source = QR_ROUTER`, pengungkapan AI, 2 persetujuan tercatat terpisah |
| 2 | "cek tagihan saya" | ✅ diminta 4 digit; benar → kartu tagihan |
| 3 | Salah 3 kali | ✅ handoff `VERIFIKASI_GAGAL` |
| 4 | "kode OTP saya 482913" | ✅ peringatan, tersimpan `••••`, tidak dikirim ke AI |
| 5 | Di luar jam kerja + "CS" | ✅ nomor tiket + jam buka, antrean teratas di inbox |
| 6 | "Berhenti promo" | ✅ kampanye promo berikutnya tidak sampai; 12 kabar gangguan/maintenance tetap diterima |
| 7 | Template Pengingat berisi "diskon 20%" | ✅ ditolak dengan alasan |
| 8 | Foto lampu LOS merah | ✅ tiket → kartu jadwal → kunjungan `SCHEDULED` |
| 9 | `DELAYED` dua kali | ✅ kabar realtime; delay kedua → handoff URGENT dengan ringkasan |
| 10 | `DONE` → "Belum" | ✅ tiket dibuka ulang prioritas tinggi + tawaran jadwal ulang/CS |
| 11 | Maintenance → H-1 → Mulai → "internet mati" | ✅ kabar 17/17; info maintenance tanpa tiket baru |
| 12 | Audit tombol | ✅ maksimal 3 tombol di pesan baru (17 pesan lama ≤ 1 Des masih 4 tombol, flow-nya sudah diperbaiki) |
| 13 | Dashboard | ✅ semua kartu terisi dari data |
| 14 | `AI_PROVIDER=mba` | ✅ aplikasi menyala, AI "belum dikonfigurasi", aturan dan handoff tetap jalan |
| 15 | Regresi 12 skenario Progress 2 | ✅ lolos setelah satu perbaikan |

**Diperbaiki saat uji:** balasan cadangan saat AI lambat di tengah gangguan area kini menyebut gangguan area dan estimasi pulih, bukan hanya nomor tiket.

---

## Pekerjaan UI di sela fase

- **Sidebar buka/tutup** di konsol dan room chat, dengan rail ikon dan pilihan yang tersimpan di browser.
- **Audit UI 10 masalah** dan perbaikannya: error mentah diganti pesan ramah, kontras dan hierarki dashboard, formulir dan tanggal berformat Indonesia (komponen `DateTimeField`), sidebar lebih tenang, tab Inbox muat.
- **Dropdown "Mitra aktif"** dirapikan: teks tidak menabrak panah, daftar berwarna gelap mengikuti sidebar.
- **Pemulihan setelah redesign Putaran 6:** commit redesign `4506cc9` sempat menghapus fitur Fase 2 dan dua tombol balasan di chat; semuanya dikembalikan.
- **Room chat bergaya Claude:** layar sambutan dengan kotak pesan di tengah dan topik di bawahnya.
- **Bug diperbaiki:**
  - judul sambutan chat terpotong di HP;
  - chat kembali ke layar awal saat pesan dikirim;
  - sidebar chat terpotong di layar pendek.

---

## Yang belum selesai

| Hal | Keterangan |
|---|---|
| Uji di Vercel | Definisi selesai meminta 15 skenario lolos di versi ter-deploy. Semua uji baru di lokal |
| Waktu balas Bot | Median 1,5 dtk dari laptop, target < 1 dtk. Perlu diukur ulang di Vercel `sin1` |
| Jadwal cron | `/api/cron/outages`, `/api/cron/visits`, `/api/cron/activation` belum ada di `vercel.json` (paket Hobby hanya mengizinkan cron harian). Untuk demo dipakai tombol |
| HP asli | Safari iOS dan Chrome Android belum diuji langsung |
| Ketergantungan Gemini | Gemini sering error 503/429 selama uji. Bot selalu membalas dengan tombol cadangan, tapi kualitas jawaban turun |
| Data mentah merek | Folder lokal `D:\Seva-Backend\Data-Mitra\` masih berisi data sumber merek asli (di-ignore git, tidak ikut repo) |
| Commit | Tombol "Reset demo" di `src/app/chat/page.tsx` (frontend) belum di-commit |

## Naskah demo 3 menit (siap dijalankan)

1. Tekan **Reset demo** di simulator.
2. Buka `/entry-points`, pindai QR router → aktivasi + 2 persetujuan.
3. Di `/outages`, kirim kabar H-1 untuk maintenance besok → kabar masuk ke simulator (Tahap 0).
4. Pelanggan mengirim foto lampu LOS merah → diagnosis → tiket → pilih jadwal (Tahap 1).
5. Di `/tickets`, majukan status teknisi, termasuk terlambat karena hujan (Tahap 2).
6. Kunjungan selesai → "Sudah normal" → rating (Tahap 3).
7. Tekan "Berhenti promo"; aktifkan mode di luar jam kerja + ketik "CS".
8. Tutup di `/dashboard`: kabar proaktif, FCR, penyelesaian terverifikasi, porsi AI < 40%, pintu masuk.
