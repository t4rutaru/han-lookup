"""Han Lookup: Unihan.zip -> unihan_readings.json / unihan_sample.json (stdlib only)."""

from __future__ import annotations

import argparse
import datetime as _dt
import io
import json
import os
import re
import sys
import urllib.request
import zipfile

UNIHAN_URL = "https://www.unicode.org/Public/UCD/latest/ucd/Unihan.zip"

READING_FIELDS: dict[str, str] = {
    "kDefinition":   "def",
    "kJapaneseOn":   "jon",
    "kJapaneseKun":  "jkun",
    "kJapanese":     "ja",
    "kVietnamese":   "vi",
    "kHangul":       "koh",
    "kKorean":       "ko",
    "kMandarin":     "zh",
    "kHanyuPinyin":  "hyp",
    "kHanyuPinlu":   "pinlu",
    "kXHC1983":      "xhc",
    "kTGHZ2013":     "tghz",
    "kCantonese":    "yue",
    "kTang":         "tang",
    "kSMSZD2012":    "smszd",
}

INFO_FIELDS: dict[str, str] = {
    "kTotalStrokes": "strokes",
    "kRSUnicode":    "rs",
    "kFrequency":    "freq",
    "kGradeLevel":   "grade",
}

ALL_FIELDS = {**READING_FIELDS, **INFO_FIELDS}

TARGET_MEMBERS = (
    "Unihan_Readings.txt",
    "Unihan_IRGSources.txt",
    "Unihan_DictionaryLikeData.txt",
)

SAMPLE_CHARS = "漢字学越日"

LINE_RE = re.compile(r"^U\+([0-9A-F]{4,6})\t(k[A-Za-z0-9_]+)\t(.*)$")
VERSION_RE = re.compile(r"^#\s*(?:Unicode Version\s+|Unihan_\w+-)(\d+\.\d+\.\d+)")


def _dedupe(seq):
    seen = set()
    out = []
    for s in seq:
        if s and s not in seen:
            seen.add(s)
            out.append(s)
    return out


def normalize(field: str, raw: str) -> str:
    """Unihan の生の値を、表示に適した空白区切り文字列に整える。"""
    raw = raw.strip()
    if field == "kDefinition":
        return raw

    if field == "kHangul":
        return " ".join(_dedupe(v.split(":")[0] for v in raw.split()))

    if field in ("kHanyuPinyin", "kXHC1983", "kTGHZ2013"):
        readings = []
        for token in raw.split():
            _, _, r = token.rpartition(":")
            readings.extend(r.split(","))
        return " ".join(_dedupe(readings))

    if field == "kTang":
        tokens = _dedupe(raw.split())
        starred = {t[1:] for t in tokens if t.startswith("*")}
        return " ".join(t for t in tokens if t.startswith("*") or t not in starred)

    return " ".join(_dedupe(raw.split()))


def download(url: str, dest: str) -> str:
    os.makedirs(os.path.dirname(os.path.abspath(dest)), exist_ok=True)
    print(f"[download] {url}")
    req = urllib.request.Request(url, headers={"User-Agent": "HanLookup-build/1.0"})
    with urllib.request.urlopen(req, timeout=120) as resp, open(dest, "wb") as fh:
        total = resp.headers.get("Content-Length")
        total = int(total) if total else None
        got = 0
        while True:
            chunk = resp.read(1 << 16)
            if not chunk:
                break
            fh.write(chunk)
            got += len(chunk)
            if total:
                pct = got * 100 // total
                print(f"\r  {got/1e6:6.1f} MB / {total/1e6:.1f} MB ({pct:3d}%)", end="", flush=True)
            else:
                print(f"\r  {got/1e6:6.1f} MB", end="", flush=True)
    print()
    return dest


def parse_zip(zip_path: str, fields: dict[str, str]) -> tuple[dict, str | None]:
    chars: dict[str, dict] = {}
    version: str | None = None

    with zipfile.ZipFile(zip_path) as zf:
        names = set(zf.namelist())
        for member in TARGET_MEMBERS:
            if member not in names:
                print(f"[warn] {member} が zip に含まれていません。スキップします。")
                continue
            print(f"[parse] {member}")
            with zf.open(member) as fh:
                text = io.TextIOWrapper(fh, encoding="utf-8", newline="")
                for line in text:
                    if line.startswith("#"):
                        if version is None:
                            m = VERSION_RE.match(line)
                            if m:
                                version = m.group(1)
                        continue
                    m = LINE_RE.match(line.rstrip("\r\n"))
                    if not m:
                        continue
                    cp_hex, field, value = m.groups()
                    key = fields.get(field)
                    if key is None:
                        continue
                    ch = chr(int(cp_hex, 16))
                    entry = chars.setdefault(ch, {})
                    entry[key] = normalize(field, value)
    return chars, version


def build_meta(version, count, fields, source):
    return {
        "app": "Han Lookup",
        "source": source,
        "unicodeVersion": version or "unknown",
        "generated": _dt.datetime.now(_dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "count": count,
        "fields": {v: k for k, v in fields.items()},
        "license": "Unicode Data Files and Software License (https://www.unicode.org/license.txt)",
    }


def write_json(path: str, data: dict, pretty: bool) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        if pretty:
            json.dump(data, fh, ensure_ascii=False, indent=2, sort_keys=False)
        else:
            json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
    size = os.path.getsize(path)
    print(f"[write] {path}  ({size/1e6:.2f} MB, {len(data['chars'])} chars)")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Unihan から Han Lookup 用 JSON を生成します。")
    ap.add_argument("--url", default=UNIHAN_URL, help="Unihan.zip の URL (既定: Unicode 公式 latest)")
    ap.add_argument("--zip", help="既にダウンロード済みの Unihan.zip のパス (指定時はダウンロードしない)")
    ap.add_argument("--cache", default="cache", help="ダウンロード先ディレクトリ (既定: ./cache)")
    ap.add_argument("--out", default=".", help="出力先ディレクトリ (既定: カレント)")
    ap.add_argument("--no-definition", action="store_true", help="kDefinition を出力しない (サイズ削減)")
    ap.add_argument("--pretty", action="store_true", help="unihan_readings.json も整形出力する")
    ap.add_argument("--sample-chars", default=SAMPLE_CHARS, help=f"サンプル JSON に含める文字 (既定: {SAMPLE_CHARS})")
    args = ap.parse_args(argv)

    fields = dict(ALL_FIELDS)
    if args.no_definition:
        fields.pop("kDefinition", None)

    if args.zip:
        zip_path = args.zip
        if not os.path.exists(zip_path):
            print(f"[error] {zip_path} が見つかりません。", file=sys.stderr)
            return 1
        source = os.path.abspath(zip_path)
    else:
        zip_path = os.path.join(args.cache, "Unihan.zip")
        try:
            download(args.url, zip_path)
        except Exception as exc:
            print(f"[error] ダウンロードに失敗しました: {exc}", file=sys.stderr)
            if os.path.exists(zip_path):
                print(f"[info] キャッシュ済みの {zip_path} を使用します。")
            else:
                return 1
        source = args.url

    chars, version = parse_zip(zip_path, fields)
    if not chars:
        print("[error] データを抽出できませんでした。", file=sys.stderr)
        return 1

    reading_keys = set(READING_FIELDS.values())
    chars = {c: e for c, e in chars.items() if reading_keys & e.keys()}

    chars = dict(sorted(chars.items(), key=lambda kv: ord(kv[0])))

    full = {"meta": build_meta(version, len(chars), fields, source), "chars": chars}
    write_json(os.path.join(args.out, "unihan_readings.json"), full, pretty=args.pretty)

    sample_chars = {c: chars[c] for c in args.sample_chars if c in chars}
    missing = [c for c in args.sample_chars if c not in chars]
    if missing:
        print(f"[warn] サンプル文字がデータに見つかりません: {''.join(missing)}")
    sample = {
        "meta": {**build_meta(version, len(sample_chars), fields, source), "sample": True},
        "chars": sample_chars,
    }
    write_json(os.path.join(args.out, "unihan_sample.json"), sample, pretty=True)

    print(f"[done] Unicode {version or '?'}  /  {len(chars)} 文字を書き出しました。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
