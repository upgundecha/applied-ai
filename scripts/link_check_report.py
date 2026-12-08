#!/usr/bin/env python3
"""Summarize Lychee results and check YouTube metadata without an API key."""
import concurrent.futures
import html
import json
import os
from pathlib import Path
import re
import subprocess
import time
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import Request, urlopen

RESULTS = Path("link-check-results")
REPORT = RESULTS / "lychee.json"
MALFORMED = re.compile(r"\]\(\s*(https?//[^)\s]+|https?:/(?!/)[^)\s]+|https?:(?!/)[^)\s]+)", re.I)
LINK = re.compile(r"\]\(\s*<?(https?://[^)\s>]+)", re.I)
VIDEO_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")


def tracked_markdown():
    names = subprocess.check_output(["git", "ls-files", "-z", "--", "*.md"])
    return [Path(os.fsdecode(p)) for p in names.split(b"\0") if p]


def video_id(url):
    parsed = urlsplit(url)
    host = (parsed.hostname or "").lower()
    if host in {"youtube.com", "www.youtube.com", "m.youtube.com"}:
        if parsed.path == "/watch":
            return parse_qs(parsed.query).get("v", [""])[0]
        if parsed.path.startswith(("/shorts/", "/live/", "/embed/")):
            return parsed.path.split("/")[2]
    elif host == "youtu.be":
        return parsed.path.strip("/").split("/")[0]
    return None


def check_video(vid):
    target = "https://www.youtube.com/oembed?" + urlencode({
        "url": "https://www.youtube.com/watch?v=" + vid, "format": "json"
    })
    for attempt in range(3):
        try:
            req = Request(target, headers={"User-Agent": "Applied-AI-Link-Audit/1.0"})
            with urlopen(req, timeout=12) as response:
                data = json.load(response)
            if data.get("title") and data.get("type") == "video":
                return {"status": "metadata available", "title": data["title"], "code": 200}
            return {"status": "needs review", "detail": "Unexpected oEmbed response"}
        except HTTPError as exc:
            result = {"status": "needs review", "code": exc.code,
                      "detail": "oEmbed unavailable; video may be private, deleted, restricted or non-embeddable"}
            if exc.code != 429 and exc.code < 500:
                return result
        except (URLError, TimeoutError, OSError, ValueError) as exc:
            result = {"status": "needs review", "detail": str(exc)}
        if attempt < 2:
            time.sleep(2 ** attempt)
    return result


def status_code(status):
    code = status.get("code") if isinstance(status, dict) else None
    try:
        return int(code)
    except (TypeError, ValueError):
        return None


def main():
    RESULTS.mkdir(exist_ok=True)
    locations = {}
    videos = {}
    malformed = []
    for path in tracked_markdown():
        for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            loc = f"{path}:{n}"
            for match in MALFORMED.finditer(line):
                malformed.append({"location": loc, "url": match.group(1)})
            for match in LINK.finditer(line):
                url = match.group(1)
                locations.setdefault(url, []).append(loc)
                try:
                    vid = video_id(url)
                except ValueError:
                    malformed.append({"location": loc, "url": url})
                    continue
                if vid is not None:
                    if not VIDEO_ID.fullmatch(vid):
                        malformed.append({"location": loc, "url": url})
                    else:
                        videos.setdefault(vid, []).append(loc)

    video_results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
        for vid, result in zip(videos, executor.map(check_video, videos)):
            video_results.append({"id": vid, "url": f"https://www.youtube.com/watch?v={vid}",
                                  "locations": videos[vid], **result})
    (RESULTS / "youtube.json").write_text(json.dumps(video_results, indent=2), encoding="utf-8")
    (RESULTS / "malformed.json").write_text(json.dumps(malformed, indent=2), encoding="utf-8")

    broken, unverified, redirects = [], [], []
    scanner_error = None
    try:
        raw = json.loads(REPORT.read_text(encoding="utf-8"))
        if not isinstance(raw, dict) or "total" not in raw or not raw["total"]:
            raise ValueError("Lychee report is empty or unexpected")
        for group in ("error_map", "timeout_map", "unknown_map"):
            for source, entries in raw.get(group, {}).items():
                for item in entries:
                    url = item.get("url", "")
                    status = item.get("status", {})
                    code = status_code(status)
                    record = {"source": source, "locations": locations.get(url, []),
                              "url": url, "status": status, "code": code}
                    if code in (404, 410) or url.startswith("file://"):
                        broken.append(record)
                    else:
                        unverified.append(record)
        for source, entries in raw.get("redirect_map", {}).items():
            for item in entries:
                redirects.append({"source": source, **item})
    except (OSError, ValueError, TypeError, AttributeError) as exc:
        raw = {}
        scanner_error = str(exc)
    if os.environ.get("LYCHEE_EXIT_CODE") not in {"0", "2"}:
        scanner_error = scanner_error or "Lychee did not complete normally"

    report = {"scanner_error": scanner_error, "total": raw.get("total"),
              "malformed": malformed, "broken": broken, "unverified": unverified,
              "redirects": redirects, "youtube": video_results}
    (RESULTS / "triage.json").write_text(json.dumps(report, indent=2), encoding="utf-8")

    needs_video_review = [v for v in video_results if v["status"] != "metadata available"]
    lines = ["# Repository link audit", "", "| Category | Count |", "|---|---:|",
             f"| Links checked by Lychee | {raw.get('total', 'unknown')} |",
             f"| Malformed URLs / video IDs | {len(malformed)} |",
             f"| HTTP 404/410 or local file errors | {len(broken)} |",
             f"| Other failures / needs review | {len(unverified)} |",
             f"| Redirect records (if reported by Lychee) | {len(redirects)} |",
             f"| YouTube metadata checks | {len(video_results)} |",
             f"| YouTube checks needing review | {len(needs_video_review)} |", "",
             "403, 429, timeouts and other inconclusive responses are not treated as confirmed dead links.",
             "YouTube oEmbed tests metadata availability, not full playback or publication date.",
             "Download the link-check-results artifact for the raw and triaged JSON reports."]
    if scanner_error:
        lines.extend(["", "**Scanner error:** " + html.escape(scanner_error)])

    def section(title, records):
        if not records:
            return
        lines.extend(["", "## " + title, ""])
        for item in records[:50]:
            loc = ", ".join(item.get("locations", [])) or item.get("location") or item.get("source", "")
            url = item.get("url", item.get("origin", ""))
            detail = item.get("code") or item.get("status") or ""
            lines.append(f"- {html.escape(str(loc))}: {html.escape(str(url))} — {html.escape(str(detail))}")
        if len(records) > 50:
            lines.append("- Additional records are in the artifact.")

    section("Malformed URLs", malformed)
    section("Broken link candidates", broken)
    section("Needs manual review", unverified)
    section("YouTube needs review", needs_video_review)
    summary = "\n".join(lines) + "\n"
    (RESULTS / "summary.md").write_text(summary, encoding="utf-8")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as handle:
            handle.write(summary)
    return 1 if scanner_error or malformed or broken else 0


if __name__ == "__main__":
    raise SystemExit(main())
