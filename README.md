# Content Creator Workspace (Osidura / Misbahur Rifqi)

Workspace produksi dan penjadwalan otomatis konten video vertikal (*YouTube Shorts*, *Facebook Reels*, *TikTok*) berbasis kode 100% lokal di komputer sendiri — lengkap mulai dari penulisan skrip, AI voiceover, sinkronisasi caption per kata, animasi kanvas/3D, mixing audio (BGM + SFX auto-ducking), render MP4, hingga auto-upload & auto-schedule via API resmi.

---

## Struktur Folder

```text
.
├── .agents/skills/ai-antigravity-video-skill/   # Engine & skill generator video berbasis kode
│   ├── SKILL.md                                 # Spesifikasi utama alur kerja pembuatan video
│   ├── scripts/                                 # setup.sh, selftest.sh, new_video.sh, merge_config.py, voice.py, words.py, estimate.py
│   ├── shared/
│   │   ├── config.json                          # Konfigurasi brand & level audio global
│   │   └── engine/                              # Modul bersama (board, capture, lib, sdf, timing)
│   └── styles/                                  # Style video: osidura-3d, deep-dive, night-file, inside-out, stick-story, paper-atlas, tall-tale
├── videos/                                      # Proyek video (script.json, src/shots.js, audio, dan renders/*.mp4)
├── tools/
│   ├── youtube-uploader/
│   │   └── upload_youtube.py                    # CLI resmi YouTube Data API v3 (upload & schedule WIB)
│   └── facebook-uploader/
│       └── upload_facebook.py                   # CLI resmi Meta Graph API v22.0 (Page Reels & Video reguler)
└── .gitignore                                   # Melindungi aset render berat & file kredensial lokal
```

---

## Prasyarat Sistem

- **OS:** Windows (disarankan memakai **Git Bash** untuk skrip `.sh`), Linux, atau macOS
- **Runtime & Tools:**
  - **Node.js 22+**
  - **Python 3.10+** (environment virtual di `~/.faceless-shorts/venv` yang dibuat oleh `scripts/setup.sh`)
  - **Google Chrome** (headless capture frame)
  - **FFmpeg** (render audio/video ke MP4)
- **Dependensi Python Uploader:** `requests`, `google-api-python-client`, `google-auth-oauthlib`, `google-auth-httplib2`

---

## Alur Produksi Video (`osidura-3d`)

1. **Inisialisasi proyek baru** lewat `scripts/new_video.sh` (di dalam Git Bash).
2. **Tulis `script.json`** (narasi, `caps` sinkron kata, parameter suara) lalu jalankan `scripts/merge_config.py` agar konfigurasi `brand` dan `audio` dari `shared/config.json` tergabung ke proyek.
3. **Generate suara & timing kata** dengan `scripts/voice.py` dan `scripts/words.py`.
4. **Susun adegan & animasi** di `src/shots.js` serta mixing audio (BGM + SFX dengan auto-ducking terhadap voiceover) lewat `tools/mix.py`.
5. **Render & verifikasi hasil akhir** menjadi video vertikal `9:16` (`renders/<nama>.mp4`) beserta cover/thumbnail frame.

---

## Panduan Auto-Upload & Schedule (WIB `+07:00`)

Semua jadwal menggunakan waktu **WIB (`YYYY-MM-DD HH:MM`)** dan dikonversi otomatis oleh masing-masing skrip.

### 1. YouTube Data API v3 (`tools/youtube-uploader/upload_youtube.py`)

Siapkan `tools/youtube-uploader/client_secret.json` dari Google Cloud Console (YouTube Data API v3), lalu lakukan login OAuth satu kali:

```powershell
python -u tools/youtube-uploader/upload_youtube.py --auth-only
```

Cek parameter sebelum upload (`--dry-run`):

```powershell
python -u tools/youtube-uploader/upload_youtube.py `
  --video videos/<slug>/renders/<slug>.mp4 `
  --title "Judul Video" `
  --schedule "2026-12-13 09:00" `
  --dry-run
```

Upload & jadwalkan video (otomatis `private` + `publishAt` WIB, opsional `--thumbnail`, `--tags`, `--category`):

```powershell
python -u tools/youtube-uploader/upload_youtube.py `
  --video videos/<slug>/renders/<slug>.mp4 `
  --title "Judul Video" `
  --description-file desc.txt `
  --tags "WetonJawa,PrimbonJawa,shorts" `
  --category 27 `
  --thumbnail videos/<slug>/renders/cover.jpg `
  --schedule "2026-12-13 12:00"
```

> **Catatan:** Saat `--schedule` dipakai, YouTube otomatis menyimpan video sebagai `private` hingga waktu `publishAt` tercapai. Default kuota gratis YouTube API sekitar 6 upload per hari.

---

### 2. Facebook Page Reels & Video (`tools/facebook-uploader/upload_facebook.py`)

Menggunakan **Meta Graph API `v22.0`**. Tukar short-lived User Token dari Graph API Explorer menjadi Page Access Token permanen sekali saja:

```powershell
python -u tools/facebook-uploader/upload_facebook.py `
  --exchange-token `
  --app-id "<APP_ID>" `
  --app-secret "<APP_SECRET>" `
  --user-token "<USER_TOKEN>"
```

Cek koneksi Facebook Page yang tersimpan di `fb_config.json`:

```powershell
python -u tools/facebook-uploader/upload_facebook.py --check-page
```

Upload & jadwalkan **Facebook Page Reel** (durasi `<= 90 detik`, default `--type reel`):

```powershell
python -u tools/facebook-uploader/upload_facebook.py `
  --type reel `
  --video videos/<slug>/renders/<slug>.mp4 `
  --title "Judul Reel" `
  --description-file desc.txt `
  --schedule "2026-12-13 09:00"
```

Upload & jadwalkan **Facebook Page Video Reguler** (durasi `> 90 detik`, misal video berdurasi ~3 menit):

```powershell
python -u tools/facebook-uploader/upload_facebook.py `
  --type video `
  --video videos/<slug>/renders/<slug>.mp4 `
  --title "Judul Video" `
  --description-file desc.txt `
  --schedule "2026-12-16 12:00"
```

> **Catatan:** Penjadwalan Meta (`--schedule`) berlaku untuk rentang **minimal 10 menit hingga maksimal 29 hari ke depan**. Gunakan `--dry-run` untuk validasi file & timestamp sebelum mengunggah, atau `--draft` untuk menyimpan sebagai draf tanpa jadwal.

---

## Keamanan Kredensial

File kredensial dan token lokal **dikecualikan oleh `.gitignore`** dan tidak pernah di-commit ke repository:

- `tools/youtube-uploader/client_secret.json`
- `tools/youtube-uploader/token.json`
- `tools/facebook-uploader/fb_config.json`
