"""Dev entrypoint: rebuild the frontend if stale, serve it at :8080.

Run with `uv run main.py`. Exposes `app` for ASGI servers.
"""

from __future__ import annotations

import os
import subprocess
import sys
import threading
import webbrowser
from pathlib import Path

from app.app import create_app

ROOT = Path(__file__).resolve().parent
FRONTEND = ROOT / "frontend"
DIST_MARKER = FRONTEND / "dist" / "index.html"
WATCHED = [FRONTEND / "src", FRONTEND / "index.html", FRONTEND / "vite.config.ts"]


def _latest_mtime(paths: list[Path]) -> float:
    latest = 0.0
    for path in paths:
        if path.is_file():
            latest = max(latest, path.stat().st_mtime)
        elif path.is_dir():
            for child in path.rglob("*"):
                if child.is_file():
                    latest = max(latest, child.stat().st_mtime)
    return latest


def _frontend_is_stale() -> bool:
    if not DIST_MARKER.is_file():
        return True
    return _latest_mtime(WATCHED) > DIST_MARKER.stat().st_mtime


def _build_frontend() -> None:
    if not (FRONTEND / "package.json").is_file():
        print("frontend/ not found; serving API only")
        return
    if not _frontend_is_stale():
        return
    print("Frontend changed; rebuilding...")
    if not (FRONTEND / "node_modules").is_dir():
        subprocess.run(["npm", "install"], cwd=FRONTEND, check=True)
    subprocess.run(["npm", "run", "build"], cwd=FRONTEND, check=True)


app = create_app()

if __name__ == "__main__":
    import uvicorn

    try:
        _build_frontend()
    except subprocess.CalledProcessError:
        print("Frontend build failed; fix the error above and rerun.", file=sys.stderr)
        sys.exit(1)

    # Recreate so the static mount picks up a dist/ built just now.
    app = create_app()

    if os.environ.get("NO_BROWSER") != "1":
        threading.Timer(1.0, lambda: webbrowser.open("http://localhost:8080")).start()
    uvicorn.run(app, host="127.0.0.1", port=8080)
