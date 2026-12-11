"""Official Facebook Page Reels (Meta Graph API) uploader and scheduler (WIB +07:00).

Usage:
  1. Exchange a short-lived Graph API Explorer token for a permanent Page Token (once):
       py upload_facebook.py --exchange-token --app-id <ID> --app-secret <SECRET> --user-token <TOKEN>
  2. Check connected Page:
       py upload_facebook.py --check-page
  3. Upload and schedule a Reel:
       py upload_facebook.py --video path/to/video.mp4 --title "Judul" --description-file desc.txt --schedule "2026-12-13 09:00"
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
CONFIG_FILE = BASE_DIR / "fb_config.json"
API_VER = "v22.0"
GRAPH_BASE = f"https://graph.facebook.com/{API_VER}"
WIB = timezone(timedelta(hours=7))


def _safe_stdio() -> None:
    """Ensure UTF-8 console output on Windows."""
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")


def parse_schedule_wib(raw: str) -> tuple[str, int]:
    """Parse 'YYYY-MM-DD HH:MM' (WIB) and validate Meta's 10-min to 29-day window."""
    cleaned = raw.strip().replace("T", " ")
    try:
        dt = datetime.fromisoformat(cleaned)
    except ValueError as exc:
        raise ValueError(
            f"Format --schedule tidak valid: '{raw}'. Gunakan format 'YYYY-MM-DD HH:MM' (contoh: '2026-12-13 09:00')."
        ) from exc

    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=WIB)

    now = datetime.now(WIB)
    delta_sec = (dt - now).total_seconds()
    if delta_sec < 600:
        raise ValueError(
            f"Jadwal Facebook ({dt.isoformat()}) harus minimal 10 menit di masa depan."
        )
    if delta_sec > 29 * 86400:
        raise ValueError(
            f"Jadwal Facebook ({dt.isoformat()}) maksimal 29 hari ke depan."
        )
    return dt.isoformat(timespec="seconds"), int(dt.timestamp())


def load_description(args: argparse.Namespace) -> str:
    """Resolve Reel caption from --description-file or --description."""
    if args.description_file:
        p = Path(args.description_file)
        if not p.exists():
            raise FileNotFoundError(f"File deskripsi tidak ditemukan: {p}")
        return p.read_text(encoding="utf-8").strip()
    return (args.description or "").strip()


def _check_resp(resp, step_name: str) -> dict:
    """Parse Graph API JSON response and raise descriptive error on failure."""
    try:
        data = resp.json()
    except ValueError as exc:
        raise RuntimeError(f"[{step_name}] HTTP {resp.status_code}: {resp.text[:300]}") from exc
    if not resp.ok or "error" in data:
        err = data.get("error", data)
        raise RuntimeError(f"[{step_name}] Meta API error ({resp.status_code}): {err}")
    return data


def load_config() -> dict:
    """Load saved Page ID and Page Access Token from fb_config.json."""
    if not CONFIG_FILE.exists():
        raise FileNotFoundError(
            f"File konfigurasi belum ada di:\n  {CONFIG_FILE}\n\n"
            "Jalankan dulu:\n"
            "  upload_facebook.py --exchange-token --app-id <APP_ID> --app-secret <APP_SECRET> --user-token <USER_TOKEN>\n"
            "atau simpan JSON manual: {\"page_id\": \"...\", \"page_access_token\": \"...\"}"
        )
    cfg = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
    if not cfg.get("page_id") or not cfg.get("page_access_token"):
        raise ValueError(f"{CONFIG_FILE} harus berisi 'page_id' dan 'page_access_token'.")
    return cfg


def exchange_and_save_token(app_id: str, app_secret: str, user_token: str, target_page_id: str | None) -> None:
    """Exchange short-lived user token for long-lived user token, then save permanent Page Token."""
    import requests

    r1 = requests.get(
        f"{GRAPH_BASE}/oauth/access_token",
        params={
            "grant_type": "fb_exchange_token",
            "client_id": app_id,
            "client_secret": app_secret,
            "fb_exchange_token": user_token,
        },
        timeout=30,
    )
    ll_user_token = _check_resp(r1, "exchange_user_token")["access_token"]

    r2 = requests.get(
        f"{GRAPH_BASE}/me/accounts",
        params={"fields": "id,name,access_token", "access_token": ll_user_token},
        timeout=30,
    )
    pages = _check_resp(r2, "list_pages").get("data", [])
    if not pages:
        raise RuntimeError(
            "Tidak ditemukan Facebook Page pada akun ini (pastikan izin 'pages_show_list', 'pages_read_engagement', 'pages_manage_posts' sudah dicentang)."
        )

    chosen = None
    if target_page_id:
        chosen = next((p for p in pages if p["id"] == target_page_id), None)
        if not chosen:
            avail = ", ".join(f"{p['name']} ({p['id']})" for p in pages)
            raise ValueError(f"Page ID '{target_page_id}' tidak ditemukan. Page tersedia: {avail}")
    elif len(pages) == 1:
        chosen = pages[0]
    else:
        print("Ditemukan lebih dari 1 Facebook Page:")
        for p in pages:
            print(f"  - {p['name']} (ID: {p['id']})")
        raise SystemExit("Tambahkan --page-id <ID_PAGE> untuk memilih Page yang dipakai.")

    payload = {
        "page_id": chosen["id"],
        "page_name": chosen.get("name", ""),
        "page_access_token": chosen["access_token"],
    }
    CONFIG_FILE.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Tersimpan! Page: {payload['page_name']} (ID: {payload['page_id']}) -> {CONFIG_FILE}")


def check_page(cfg: dict) -> None:
    """Verify Page connection via Graph API."""
    import requests

    r = requests.get(
        f"{GRAPH_BASE}/{cfg['page_id']}",
        params={"fields": "id,name", "access_token": cfg["page_access_token"]},
        timeout=30,
    )
    data = _check_resp(r, "check_page")
    print(f"Terhubung ke Facebook Page: {data.get('name')} (ID: {data.get('id')})")


def wait_until_ready(video_id: str, token: str, timeout_sec: int = 180) -> None:
    """Poll Meta video status until upload/processing allows finishing/scheduling."""
    import requests

    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        r = requests.get(
            f"{GRAPH_BASE}/{video_id}",
            params={"fields": "status", "access_token": token},
            timeout=30,
        )
        data = _check_resp(r, "poll_status")
        st = data.get("status", {})
        v_status = st.get("video_status")
        up_phase = st.get("uploading_phase", {}).get("status")
        if v_status in ("ready", "upload_complete") or up_phase == "complete":
            print(f"  Status video siap ({v_status or up_phase})!")
            return
        if v_status == "error":
            raise RuntimeError(f"Video processing gagal di Meta: {st}")
        time.sleep(3)
    print("Peringatan: polling timeout, mencoba lanjut ke tahap finish...")


def upload_reel(cfg: dict, args: argparse.Namespace, publish_ts: int | None, description: str) -> str:
    """Execute Meta's 4-step Page Reels upload & schedule workflow."""
    import requests

    page_id = cfg["page_id"]
    token = cfg["page_access_token"]
    video_path = Path(args.video)
    file_size = video_path.stat().st_size

    # Step 1: Initialize upload session
    r1 = requests.post(
        f"{GRAPH_BASE}/{page_id}/video_reels",
        data={"upload_phase": "start", "access_token": token},
        timeout=30,
    )
    start_data = _check_resp(r1, "upload_start")
    video_id = start_data["video_id"]
    upload_url = start_data["upload_url"]
    print(f"Sesi upload dibuat (Video ID: {video_id})")

    # Step 2: Binary upload to rupload endpoint
    print(f"Mulai upload: {video_path.name} ({file_size / (1024 * 1024):.1f} MB)")
    with video_path.open("rb") as fh:
        r2 = requests.post(
            upload_url,
            headers={
                "Authorization": f"OAuth {token}",
                "offset": "0",
                "file_size": str(file_size),
            },
            data=fh,
            timeout=300,
        )
    _check_resp(r2, "rupload_binary")
    print("Upload binary selesai! Memeriksa status di server Meta...")

    # Step 3: Poll status
    wait_until_ready(video_id, token)

    # Step 4: Finish & schedule/publish
    finish_data = {
        "upload_phase": "finish",
        "video_id": video_id,
        "access_token": token,
    }
    if description:
        finish_data["description"] = description
    if args.title:
        finish_data["title"] = args.title[:100]

    if publish_ts is not None:
        finish_data["video_state"] = "SCHEDULED"
        finish_data["scheduled_publish_time"] = str(publish_ts)
    elif args.draft:
        finish_data["video_state"] = "DRAFT"
    else:
        finish_data["video_state"] = "PUBLISHED"

    r4 = requests.post(f"{GRAPH_BASE}/{page_id}/video_reels", data=finish_data, timeout=60)
    _check_resp(r4, "upload_finish")

    print(f"Berhasil! Status: {finish_data['video_state']}")
    print(f"URL Reel: https://www.facebook.com/reel/{video_id}")
    return video_id


def upload_regular_video(cfg: dict, args: argparse.Namespace, publish_ts: int | None, description: str) -> str:
    """Upload and optionally schedule a regular Facebook Page Video (>90s) via graph-video."""
    import requests

    page_id = cfg["page_id"]
    token = cfg["page_access_token"]
    video_path = Path(args.video)
    file_size = video_path.stat().st_size

    data: dict[str, str] = {"access_token": token}
    if description:
        data["description"] = description
    if args.title:
        data["title"] = args.title[:100]

    if publish_ts is not None:
        state = "SCHEDULED"
        data["published"] = "false"
        data["scheduled_publish_time"] = str(publish_ts)
    elif args.draft:
        state = "DRAFT"
        data["published"] = "false"
    else:
        state = "PUBLISHED"
        data["published"] = "true"

    print(f"Mulai upload video reguler: {video_path.name} ({file_size / (1024 * 1024):.1f} MB)")
    with video_path.open("rb") as fh:
        resp = requests.post(
            f"https://graph-video.facebook.com/{API_VER}/{page_id}/videos",
            data=data,
            files={"source": (video_path.name, fh, "video/mp4")},
            timeout=600,
        )
    resp_data = _check_resp(resp, "upload_video")
    video_id = str(resp_data["id"])
    print(f"Berhasil! Status: {state}")
    print(f"URL Video: https://www.facebook.com/watch/?v={video_id}")
    return video_id


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Upload & schedule Facebook Page Reels via Meta Graph API.")
    p.add_argument("--check-page", action="store_true", help="Cek koneksi Page dari fb_config.json.")
    p.add_argument("--exchange-token", action="store_true", help="Tukar User Token sementara jadi Page Access Token permanen.")
    p.add_argument("--app-id", help="Meta App ID (untuk --exchange-token).")
    p.add_argument("--app-secret", help="Meta App Secret (untuk --exchange-token).")
    p.add_argument("--user-token", help="Short-lived User Token dari Graph API Explorer.")
    p.add_argument("--page-id", help="Opsional: pilih Page ID jika akun punya lebih dari 1 Page.")
    p.add_argument("--video", help="Path ke file video MP4 (9:16).")
    p.add_argument(
        "--type",
        choices=["reel", "video"],
        default="reel",
        help="Pilih 'reel' (<=90 detik) atau 'video' (video Page reguler >90 detik).",
    )
    p.add_argument("--title", default="", help="Opsional: judul Reel.")
    p.add_argument("--description", default="", help="Caption & hashtag Reel.")
    p.add_argument("--description-file", help="Path ke file teks UTF-8 untuk caption Reel.")
    p.add_argument("--schedule", help="Jadwal tayang WIB format 'YYYY-MM-DD HH:MM' (10 menit s.d. 29 hari ke depan).")
    p.add_argument("--draft", action="store_true", help="Simpan sebagai DRAFT jika tidak memakai --schedule.")
    p.add_argument("--dry-run", action="store_true", help="Validasi parameter, file, dan jadwal tanpa upload.")
    return p


def main() -> int:
    _safe_stdio()
    args = build_parser().parse_args()

    if args.exchange_token:
        if not args.app_id or not args.app_secret or not args.user_token:
            print("Error: --app-id, --app-secret, dan --user-token wajib diisi bersama --exchange-token.", file=sys.stderr)
            return 2
        exchange_and_save_token(args.app_id, args.app_secret, args.user_token, args.page_id)
        return 0

    if args.check_page:
        cfg = load_config()
        check_page(cfg)
        return 0

    if not args.video:
        print("Error: --video wajib diisi (atau gunakan --check-page / --exchange-token).", file=sys.stderr)
        return 2

    video_path = Path(args.video)
    if not video_path.exists():
        print(f"Error: File video tidak ditemukan: {video_path}", file=sys.stderr)
        return 2

    publish_iso, publish_ts = parse_schedule_wib(args.schedule) if args.schedule else (None, None)
    description = load_description(args)

    if args.dry_run:
        state = "SCHEDULED" if publish_ts else ("DRAFT" if args.draft else "PUBLISHED")
        print("=== DRY RUN FACEBOOK REELS OK ===")
        print(f"Upload Type : {args.type}")
        print(f"Video       : {video_path} ({video_path.stat().st_size / (1024 * 1024):.1f} MB)")
        if args.title:
            print(f"Title       : {args.title[:100]}")
        print(f"Video State : {state}")
        if publish_iso:
            print(f"Publish WIB : {publish_iso} (unix: {publish_ts})")
        print(f"Config JSON : {'ADA' if CONFIG_FILE.exists() else 'BELUM ADA (' + str(CONFIG_FILE) + ')'}")
        return 0

    cfg = load_config()
    check_page(cfg)
    if args.type == "video":
        upload_regular_video(cfg, args, publish_ts, description)
    else:
        upload_reel(cfg, args, publish_ts, description)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
