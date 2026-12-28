# Desain Redesign UI — SevaAI (Crisp Operational SaaS)

**Tanggal:** 2026-12-28  
**Pendekatan Terpilih:** Pendekatan A — *Crisp Operational SaaS (Light-First, Terstruktur, Gaya Linear/Intercom Modern)*  
**Status:** Menunggu persetujuan sebelum implementasi

---

## 1. Tujuan & Alasan (*Intent & Why*)
Meredesain seluruh antarmuka **SevaAI Frontend** (`d:\Seva-Client`) menjadi konsol SaaS B2B modern yang tajam, konsisten, responsif, dan memenuhi standar aksesibilitas kontras WCAG AA, sekaligus menyelesaikan seluruh **10 temuan audit UI** tanpa menghilangkan atau mengubah satu pun fungsionalitas yang ada.

## 2. Goals, Non-Goals, & Anti-Goals
**Goals:**
- Menyatukan sistem desain (warna, tipografi, skala radius, elevasi, spacing, focus ring, tabular numbers) di `src/app/globals.css` dan komponen `src/components/ui/*`.
- Memperbaiki arsitektur navigasi konsol & `/chat` (menghapus label tertukar, menertibkan hierarki kartu di sidebar, meningkatkan kontras teks gelap).
- Menghadirkan akses penuh ke **profil pelanggan di Inbox** pada semua ukuran layar (`< 2xl`, laptop, tablet, dan mobile) melalui drawer/slide-over panel, menyelaraskan warna bubble chat antara `/chat` dan `/inbox`, serta merapikan penumpukan badge.
- Mempertajam hierarki visual **Dashboard** (membedakan KPI operasional yang butuh tindakan vs metrik tren/informasi, memperbaiki proporsi kotak *Bot tanpa AI*, dan posisi tooltip `InfoTip`).
- Meningkatkan ergonomi **Mobile (360–390px)** pada seluruh halaman (tab filter yang hemat tinggi vertikal, urutan daftar operasional aktif sebelum formulir, status chat tetap terlihat di header mobile).
- Menstandarkan komponen form, search bar, tombol, dan *skeleton loader* agar sesuai layout asli tiap halaman.
- Memperbaiki bug alur UI kecil yang teramati saat audit: sinkronisasi `?status=NEEDS_HUMAN` di Inbox, `whitespace-pre-wrap` pada pesan `BUTTONS` di `RichContent`, `lg:sticky lg:top-6` di Knowledge, ekstraksi `ActionButton` di Tickets, dan penandaan jelas pada `SlotCard` saat tidak ada tanggal dari backend.

**Non-Goals:**
- Tidak mengubah endpoint REST backend, skema database, atau logika bisnis AI/bot.
- Tidak menambah autentikasi/login, CRUD baru untuk Knowledge/Campaigns, atau fitur baru di luar cakupan UI redesign.
- Tidak memasang dependency NPM baru; seluruh redesign dibangun di atas stack yang ada (Next.js `16.4.6`, React `19.3.0`, Tailwind CSS `4.3.3`, HeroUI v3 `^3.2.8`, Framer Motion `^14.14.0`, Chart.js, Lucide Icons).
- Tidak mengubah file di `Opencode-Reports/`, `ImprovementProgress/`, atau `Pendev/`.

**Anti-Goals:**
- Menghilangkan tombol, filter, modal konfirmasi, media/voice recording, polling, atau subscription Pusher yang sudah berjalan.
- Menggunakan efek blur/glassmorphism berat atau shadow berlapis yang membuat tampilan Inbox 3-kolom dan tabel Tiket terasa sesak di layar laptop `1280–1440px`.
- Menumpuk label `"Data demo"` di 4 lokasi berbeda (cukup 1 penanda halus yang tidak mendistraksi).

## 3. Pendekatan yang Dipertimbangkan
| Pendekatan | Ringkasan | Trade-off | Keputusan |
| :--- | :--- | :--- | :--- |
| **A. Crisp Operational SaaS** | Light-first, canvas netral sejuk, border hairline `1px`, sidebar gelap *refined* kontras tinggi, aksen teal-emerald terkendali. | Tidak sedramatis landing page marketing, fokus pada presisi & daya pindai operasional. | **Dipilih** |
| **B. Editorial Bento & Glass** | Hitam-putih tajam, glassmorphism, padding luas, tipografi besar. | Kurang efisien untuk ruang kerja padat data seperti Inbox 3-kolom & tabel Tiket di layar laptop. | Ditolak |
| **C. Dark-First Console** | Seluruh konsol bernuansa gelap. | Perlu kalibrasi ulang seluruh Chart.js & badge HeroUI; berisiko terasa berat untuk admin non-teknis. | Ditolak |

## 4. Sistem Desain (*Design System Blueprint*)

### 4.1 Warna & Kontras (`src/app/globals.css`)
- **Surface Hierarchy (Light-First):**
  - `--background`: `#f6f8f9` (canvas netral sejuk, tanpa glow radial berlebihan agar konten tajam).
  - `--surface`: `#ffffff` (kartu utama, panel kerja).
  - `--surface-secondary`: `#f1f5f4` (permukaan dalam, header tabel, tab rail).
  - `--surface-tertiary`: `#e8eeed` (hover halus, pill netral).
  - `--border`: `#dfe6e5` (hairline crisp `1px`).
  - `--separator`: `#e8eeed`.
- **Ink / Sidebar Gelap (`#0b2228` — lebih netral-dalam dan dewasa):**
  - Teks primer di sidebar: `#ffffff`
  - Teks sekunder/nav default: `rgba(255,255,255,0.78)`
  - Teks hint/label grup: `rgba(255,255,255,0.62)` (naik dari `35–45%` agar terbaca jelas di atas `#0b2228`)
- **Brand Accent:**
  - `--accent`: `#0f766e` (teal-700, kontras tinggi di atas putih untuk teks & tombol)
  - `--accent-strong`: `#0d5a52`
  - `--accent-soft`: `#e6f4f2`
  - `--mint`: `#b8f1df`, `--mint-strong`: `#6ee7c8` (hanya dipakai pada permukaan gelap!)
  - Pada `Logo` (`tone="light"`), teks `AI` memakai `text-accent` (bukan `text-mint-strong` yang hilang di latar terang).
- **Semantic Status:** Tetap menggunakan `success`, `warning`, `danger`, `stage-acquire`, `stage-serve`, `stage-retain` dengan kontras teks kuat.

### 4.2 Tipografi & Angka
- Pertahankan font `Space Grotesk` (`--font-heading`) untuk judul halaman, judul utama kartu, dan angka KPI hero, serta `Inter` (`--font-body`) untuk seluruh UI, tabel, form, dan pesan chat.
- Gunakan skala yang disiplin:
  - Eyebrow / micro label: `11px` (`text-[11px]`), `tracking-[0.1em]`, tidak berlebihan di setiap sub-blok.
  - Meta / timestamp / helper: `12px` (`text-xs`).
  - Body / tabel / chat: `14px` (`text-sm`).
  - Card title: `15–16px` (`text-[15px]` / `text-base`) semibold `font-heading`.
  - Page title: `24–28px` (`text-2xl md:text-[28px]`) semibold `font-heading tracking-tight`.
  - KPI value: `28–32px` (`font-heading tabular-nums tracking-tight`).
- Terapkan `tabular-nums` pada **semua** angka KPI, badge count, nominal rupiah, ID tiket, dan metrik tabel.

### 4.3 Radius, Elevasi, & Spacing
- Satukan token radius:
  - `--radius-control`: `10px` (input, tombol kecil, select)
  - `--radius`: `12px` (default HeroUI control & sub-blok)
  - `--radius-card`: `14px` (kartu utama, panel inbox)
  - `--radius-bubble`: `16px` (bubble chat)
  - Dialog/Sheet: `rounded-2xl` (`16px`) / `rounded-t-2xl` (mobile sheet)
- Elevasi hairline modern: kurangi shadow lebar, gunakan `border border-border` sebagai pemisah utama + `shadow-[0_1px_2px_rgba(11,34,40,0.04)]` untuk kartu dan `--overlay-shadow` untuk popover/dialog.
- Kontainer utama `main`: `max-w-[1440px] mx-auto px-4 py-5 md:px-6 md:py-7` (padat namun bernapas di layar laptop `1280–1440px` dan tidak melar di ultrawide).

### 4.4 Komponen UI Bersama (`src/components/ui/*`)
- **`SearchField.tsx` (baru):** Komponen input pencarian terstandar (ikon `Search` terintegrasi rapi + tombol clear opsional) untuk dipakai di Inbox, Tickets, Outages, dan Knowledge.
- **`PageHeader.tsx`:** Lebih ringkas & tajam, garis aksen halus, spacing proporsional.
- **`motion.tsx`:**
  - `SegmentedControl`: ubah menjadi rail scroll-horizontal halus (`overflow-x-auto no-scrollbar flex-nowrap`) di mobile sehingga **selalu 1 baris kompak** dan tidak memakan 2–3 baris vertikal!
  - `SpotlightCard`: disederhanakan menjadi kartu border hairline yang bereaksi halus saat hover tanpa efek neon.
- **`States.tsx`:** Tambahkan varian skeleton sesuai layout nyata (`SkeletonTable`, `SkeletonGridCards`, `SkeletonInbox`) di samping `SkeletonRows` agar tidak ada layout shift.
- **`AppSelect.tsx` & `ConfirmDialog.tsx`:** Selaraskan radius ke `rounded-xl`/`rounded-2xl` dan fokus ring tunggal yang konsisten.
- **`Logo.tsx`:** Perbaiki kontras `tone="light"` (`text-accent` untuk `"AI"`).

## 5. Rencana Redesign Per Halaman

1. **Shell & Navigasi (`src/components/layout/AppSidebar.tsx` & `src/app/(app)/layout.tsx`)**
   - Sidebar desktop `w-[248px]` (lebih ramping dari `272px` agar ruang kerja lebih luas) dengan `lg:pl-[248px]`.
   - Atur ulang hierarki: Logo + `Console` badge → Pemilih Mitra kompak (1 penanda `Demo` halus) → Navigasi utama (paling dominan, tanpa hint panjang yang berisik di kontras rendah) → Pintasan akurat:
     - `/inbox?status=NEEDS_HUMAN` → **"Antrean butuh CS"** (desktop & mobile drawer sama!)
     - `/chat` → **"Simulator pelanggan"** (menghapus label keliru *"Buka konsol CS"*).
   - Footer kompak: 1 tombol utama `Simulator pelanggan` yang bersih (bukan blok neon besar) + indikator status Realtime minimalis (dot + status, tanpa kotak `"CS"` yang terlihat seperti avatar akun).
   - Mobile top bar `h-14` ramping dan jelas.

2. **Dashboard (`src/app/(app)/dashboard/page.tsx`)**
   - Buat **hierarki 2 lapis** pada KPI strip: kartu `Tiket terbuka` / `Perlu perhatian` diberi aksen garis/badge semantik yang jelas saat nilainya > 0 agar langsung terbaca sebagai item *actionable*.
   - **Baris utama:** Tren pesan harian (`Line`, lebar `1.7fr`) + Efisiensi AI (`Doughnut`, `1fr`). Perbaiki 3 stat box di bawah Doughnut agar label ringkas (`AI`, `Bot`, `CS` dengan tooltip/subteks `Tanpa kuota`) sehingga sejajar rapi 1 baris tanpa membungkus!
   - **Baris tahap bisnis:** 3 kartu (`Dapatkan`, `Layani`, `Pertahankan`) dengan header seragam dan spacing lega.
   - **Baris kualitas & proaktif:** 2 kartu seimbang dengan `InfoTip` responsif (tidak terpotong di kiri pada mobile).
   - Gunakan `tabular-nums` dan legend yang rapi di semua grafik.

3. **Inbox CS (`src/app/(app)/inbox/page.tsx`)**
   - Baca query parameter URL (`?status=NEEDS_HUMAN`, dll.) menggunakan `useSearchParams` (dibungkus `<Suspense>` agar kompatibel dengan Next.js 16 `cacheComponents: true`) sehingga pintasan sidebar langsung memfilter daftar!
   - **Akses Profil Pelanggan di semua ukuran layar:** di `2xl+` tetap tampil sebagai kolom kanan (`300px`); di `< 2xl` (laptop, tablet, mobile) sediakan tombol **"Profil"** di header chat yang membuka panel profil sebagai slide-over drawer kanan.
   - **Selaraskan konvensi bubble chat dengan `/chat`:** pesan **Pelanggan** = `bg-ink text-white` (kiri di Inbox / kanan di Simulator sesuai perspektif pengirim) atau dibedakan jelas secara peran; pastikan AI = soft teal accent dengan border halus, Bot = netral slate, CS (`AGENT`) = teal solid (`bg-accent text-white`) sehingga agen langsung membedakan mana pesan pelanggan, bot, AI, dan balasan CS sendiri!
   - **Kurangi visual noise badge:** pada item daftar percakapan tampilkan maksimal 2 indikator paling krusial (prioritas tinggi/mendesak + status `Perlu CS` / stage ringkas), sisanya tampil di header detail & drawer profil.
   - Pakai `SearchField` + `SegmentedControl` 1-baris horizontal scroll di mobile.

4. **Tiket Support (`src/app/(app)/tickets/page.tsx`)**
   - Ekstrak `ActionButton` ke luar fungsi `Tickets` agar tidak di-recreate tiap render.
   - Strip 4 KPI kompak dan bersih dengan `tabular-nums`.
   - Toolbar pencarian (`SearchField`) + filter tab 1 baris (`SegmentedControl`).
   - Tabel desktop dengan hover halus, spasi vertikal lega, dan badge `Gangguan area` sejajar rapi (`flex flex-wrap items-center gap-2` bukan `<p>` bersarang).
   - Tambahkan `SkeletonTable` saat loading awal.

5. **Gangguan Area (`src/app/(app)/outages/page.tsx`)**
   - **Prioritaskan operasional aktif:** tampilkan **Insiden aktif** lebih dulu (kolom utama kiri di desktop `xl:grid-cols-[1.2fr_0.95fr]` dan paling atas di mobile), sementara formulir **Buat insiden baru** berada di panel samping/kanan (stick-friendly di desktop).
   - Seragamkan seluruh field form (`datetime-local`, judul, catatan) dengan styling label & height yang konsisten, rapi, dan kompak.
   - Kartu insiden aktif menampilkan grid 4 stat dengan `tabular-nums` dan progress bar visual (`notified / affected`) agar operator langsung melihat progres pemberitahuan.

6. **Kampanye (`src/app/(app)/campaigns/page.tsx`)**
   - **Prioritaskan daftar & hasil kampanye:** tempatkan **Daftar kampanye** di atas/area utama atau susun strip ringkasan kompak di atas, diikuti formulir pembuatan kampanye & daftar segmen yang bersih dan mudah dipindai.
   - Rapikan kartu kampanye: header status jelas, metrik 3 kolom (`Terkirim`, `Membalas`, `Konversi`) dengan `tabular-nums`, dan preview template bergaya bubble pesan yang realistis.
   - Seragamkan `SearchField` / `AppSelect` dan skeleton grid.

7. **Knowledge Base (`src/app/(app)/knowledge/page.tsx`)**
   - Perbaiki `lg:sticky lg:top-24` menjadi `lg:sticky lg:top-6` (karena desktop tidak punya top header).
   - Pakai `SearchField` dan rapikan accordion FAQ dengan transisi bersih dan kontras tag `#keyword` yang lembut.
   - Katalog paket: grid 3 kolom modern dengan penanda `"Paling populer"` yang halus (border accent + badge kecil, bukan header gradien tebal yang berat), harga `tabular-nums`, dan daftar fitur sejajar.
   - Tambahkan `SkeletonGridCards` untuk tab paket.

8. **Simulator Chat Pelanggan (`src/app/chat/page.tsx` & `src/components/chat/RichContent.tsx`)**
   - Selaraskan sidebar gelap `w-[268px]` (`#0b2228`) dengan bahasa visual `AppSidebar` (kontras teks diperbaiki ke ≥ `62%` opacity, hanya 1 penanda mode demo halus).
   - Pada header mobile, **tampilkan status percakapan** (`Pill` kompak atau dot + label singkat pada subtitle) agar pelanggan selalu tahu saat dialihkan ke CS.
   - Hapus hack `mb-5` pada `BotAvatar` dan typing indicator — gunakan flex alignment `items-start` atau struktur wrapper bubble+timestamp sehingga avatar selalu sejajar presisi baik ada timestamp maupun tidak.
   - Rapikan composer bar dengan radius konsisten (`rounded-2xl`), focus ring yang jelas (`focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15`), dan padding safe-area mobile.
   - Di `RichContent.tsx`: tambahkan `whitespace-pre-wrap` pada teks pesan bertombol (`BUTTONS`), gunakan `tabular-nums` pada angka harga/tagihan/ID tiket, dan tampilkan keterangan `(estimasi 3 hari ke depan)` yang jelas di `SlotCard` jika tidak ada tanggal eksplisit dari server.

## 6. Yang Diserahkan ke Implementer (*Builder's Calls*)
- Detail nilai transisi Framer Motion halus (durasi `0.2–0.35s`, spring damping rapi) tetap menghormati `MotionConfig reducedMotion="user"`.
- Pemecahan helper komponen kecil bila diperlukan (mis. `InboxProfileDrawer` di dalam `inbox/page.tsx` atau `SearchField.tsx` di `src/components/ui/`).
- Verifikasi akhir menggunakan `npx tsc --noEmit`, `npm run lint`, dan `npm run build` (tanpa error/warning).
