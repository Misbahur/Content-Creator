"""Official YouTube Data API v3 uploader and scheduler (WIB +07:00).

Usage:
  1. Authenticate once (opens browser OAuth consent screen):
       py upload_youtube.py --auth-only
  2. Upload and schedule a video:
       py upload_youtube.py --video path/to/video.mp4 --title "My Title" --schedule "2026-12-13 12:00"
"""

from __future__ import annotations

import argparse
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
CLIENT_SECRET = BASE_DIR / "client_secret.json"
TOKEN_FILE = BASE_DIR / "token.json"
WIB = timezone(timedelta(hours=7))

SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.readonly",
]

DEFAULT_CATEGORIES = {
    "27": "Education",
    "22": "People & Blogs",
    "24": "Entertainment",
    "23": "Comedy",
}


def _safe_stdio() -> None:
    """Ensure UTF-8 console output on Windows."""
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")


def parse_schedule_wib(raw: str) -> str:
    """Parse a schedule string ('YYYY-MM-DD HH:MM' or ISO-8601) into RFC 3339 WIB."""
    cleaned = raw.strip().replace("T", " ")
    try:
        dt = datetime.fromisoformat(cleaned)
    except ValueError as exc:
        raise ValueError(
            f"Format --schedule tidak valid: '{raw}'. Gunakan format 'YYYY-MM-DD HH:MM' (contoh: '2026-12-13 12:00')."
        ) from exc

    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=WIB)

    if dt <= datetime.now(WIB):
        raise ValueError(
            f"Jadwal tayang ({dt.isoformat()}) harus berada di masa depan, bukan waktu yang sudah lewat."
        )
    return dt.isoformat(timespec="seconds")


def load_description(args: argparse.Namespace) -> str:
    """Resolve description text from --description-file or --description."""
    if args.description_file:
        p = Path(args.description_file)
        if not p.exists():
            raise FileNotFoundError(f"File deskripsi tidak ditemukan: {p}")
        return p.read_text(encoding="utf-8").strip()
    return (args.description or "").strip()


def get_youtube_client():
    """Authenticate via OAuth2 desktop flow (reusing token.json) and return YouTube API client."""
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from google_auth_oauthlib.flow import InstalledAppFlow
    from googleapiclient.discovery import build

    if not CLIENT_SECRET.exists():
        raise FileNotFoundError(
            f"File credentials belum ada di:\n  {CLIENT_SECRET}\n\n"
            "Download OAuth Client ID (Desktop app) JSON dari Google Cloud Console lalu simpan dengan nama 'client_secret.json' di folder tersebut."
        )

    creds = None
    if TOKEN_FILE.exists():
        creds = Credentials.from_authorized_user_file(str(TOKEN_FILE), SCOPES)

    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            flow = InstalledAppFlow.from_client_secrets_file(str(CLIENT_SECRET), SCOPES)
            creds = flow.run_local_server(port=0, prompt="consent")
        TOKEN_FILE.write_text(creds.to_json(), encoding="utf-8")

    return build("youtube", "v3", credentials=creds)


def print_channel_info(youtube) -> None:
    """Print the signed-in YouTube channel name and ID."""
    resp = youtube.channels().list(part="snippet", mine=True).execute()
    items = resp.get("items", [])
    if not items:
        print("Terhubung ke Google, namun belum ditemukan channel YouTube aktif pada akun ini.")
        return
    ch = items[0]
    title = ch["snippet"]["title"]
    cid = ch["id"]
    print(f"Terhubung ke channel: {title} (ID: {cid})")


def upload_video(youtube, args: argparse.Namespace, publish_at: str | None, description: str) -> str:
    """Perform resumable video upload (+ optional thumbnail) and return uploaded video ID."""
    from googleapiclient.http import MediaFileUpload

    video_path = Path(args.video)
    tags = [t.strip().lstrip("#") for t in (args.tags or "").split(",") if t.strip()]

    status_body: dict = {
        "selfDeclaredMadeForKids": bool(args.made_for_kids),
    }
    if publish_at:
        status_body["privacyStatus"] = "private"
        status_body["publishAt"] = publish_at
    else:
        status_body["privacyStatus"] = args.privacy

    body = {
        "snippet": {
            "title": args.title[:100],
            "description": description,
            "tags": tags,
            "categoryId": str(args.category),
        },
        "status": status_body,
    }

    media = MediaFileUpload(str(video_path), chunksize=4 * 1024 * 1024, resumable=True)
    request = youtube.videos().insert(part="snippet,status", body=body, media_body=media)

    print(f"Mulai upload: {video_path.name} ({video_path.stat().st_size / (1024 * 1024):.1f} MB)")
    response = None
    while response is None:
        status, response = request.next_chunk()
        if status:
            print(f"  Progress: {int(status.progress() * 100)}%")

    video_id = response["id"]
    print(f"Upload selesai! Video ID: {video_id}")
    print(f"URL Shorts: https://youtube.com/shorts/{video_id}")
    print(f"URL Watch : https://www.youtube.com/watch?v={video_id}")

    if args.thumbnail:
        thumb_path = Path(args.thumbnail)
        print(f"Upload custom thumbnail: {thumb_path.name}")
        youtube.thumbnails().set(
            videoId=video_id,
            media_body=MediaFileUpload(str(thumb_path)),
        ).execute()
        print("Thumbnail berhasil dipasang!")

    return video_id


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Upload & schedule video ke YouTube via YouTube Data API v3.")
    p.add_argument("--auth-only", action="store_true", help="Login OAuth sekali saja & simpan token.json, lalu cek channel.")
    p.add_argument("--video", help="Path ke file video MP4.")
    p.add_argument("--title", help="Judul video (maks 100 karakter).")
    p.add_argument("--description", default="", help="Teks deskripsi video.")
    p.add_argument("--description-file", help="Path ke file teks UTF-8 untuk deskripsi video.")
    p.add_argument("--tags", default="", help="Tag dipisah koma, misal: JodohWeton,PrimbonJawa,shorts")
    p.add_argument("--category", default="27", help="YouTube categoryId (default: 27 = Education).")
    p.add_argument("--schedule", help="Jadwal tayang WIB format 'YYYY-MM-DD HH:MM' (otomatis set private + publishAt).")
    p.add_argument("--privacy", choices=["private", "unlisted", "public"], default="private", help="Dipakai jika --schedule tidak diisi.")
    p.add_argument("--thumbnail", help="Opsional: path gambar JPG/PNG untuk custom thumbnail.")
    p.add_argument("--made-for-kids", action="store_true", help="Tandai video dibuat untuk anak-anak (default: False).")
    p.add_argument("--dry-run", action="store_true", help="Validasi parameter, file, dan timestamp tanpa benar-benar upload.")
    return p


def main() -> int:
    _safe_stdio()
    args = build_parser().parse_args()

    if args.auth_only:
        youtube = get_youtube_client()
        print_channel_info(youtube)
        return 0

    if not args.video or not args.title:
        print("Error: --video dan --title wajib diisi (atau gunakan --auth-only untuk login saja).", file=sys.stderr)
        return 2

    video_path = Path(args.video)
    if not video_path.exists():
        print(f"Error: File video tidak ditemukan: {video_path}", file=sys.stderr)
        return 2

    if args.thumbnail and not Path(args.thumbnail).exists():
        print(f"Error: File thumbnail tidak ditemukan: {args.thumbnail}", file=sys.stderr)
        return 2

    if len(args.title) > 100:
        print(f"Peringatan: Judul lebih dari 100 karakter ({len(args.title)}), akan dipotong ke 100 karakter.")

    publish_at = parse_schedule_wib(args.schedule) if args.schedule else None
    description = load_description(args)

    if args.dry_run:
        print("=== DRY RUN OK ===")
        print(f"Video      : {video_path} ({video_path.stat().st_size / (1024 * 1024):.1f} MB)")
        print(f"Title      : {args.title[:100]}")
        print(f"Category   : {args.category} ({DEFAULT_CATEGORIES.get(str(args.category), 'Custom')})")
        print(f"Visibility : {'private + publishAt' if publish_at else args.privacy}")
        if publish_at:
            print(f"Publish At : {publish_at}")
        if args.thumbnail:
            print(f"Thumbnail  : {args.thumbnail}")
        print(f"Client JSON: {'ADA' if CLIENT_SECRET.exists() else 'BELUM ADA (' + str(CLIENT_SECRET) + ')'}")
        print(f"Token JSON : {'ADA' if TOKEN_FILE.exists() else 'BELUM ADA (' + str(TOKEN_FILE) + ')'}")
        return 0

    youtube = get_youtube_client()
    print_channel_info(youtube)
    upload_video(youtube, args, publish_at, description)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
