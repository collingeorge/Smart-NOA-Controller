#!/usr/bin/env python3
"""Count VitalDB cases by infusion-pump track.

Supports sections 5A.6 and 7 and the claim-to-reference audit of the
Smart-NOA clinical evaluation proposal. Downloads the public track list
(https://api.vitaldb.net/trks) and case list (https://api.vitaldb.net/cases),
or reads local copies when two paths are given, and prints the counts the
paper quotes: total cases, track names, cases with any Orchestra/ track,
cases with dexmedetomidine pump-rate tracks (with their case ids), how many
of those also have invasive mean arterial pressure (Solar8000/ART_MBP), and
whether any track name mentions ketamine or lidocaine.

Usage:
    python3 vitaldb-track-count.py                 # live download
    python3 vitaldb-track-count.py trks.csv cases.csv   # saved copies

Standard library only. Output is plain text for the matching .txt file.
"""
import csv
import datetime
import gzip
import io
import sys
import urllib.request

API = "https://api.vitaldb.net/"


def load(name, path=None):
    if path:
        with open(path, "rb") as f:
            raw = f.read()
        source = path
    else:
        # API is a fixed https:// address and name is one of two literals in main(), so no other scheme is possible.
        with urllib.request.urlopen(API + name, timeout=300) as r:  # noqa: S310  # nosec B310
            raw = r.read()
        source = API + name
    if raw[:2] == b"\x1f\x8b":  # the API serves the lists gzip-compressed
        raw = gzip.decompress(raw)
    rows = list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))
    return rows, source


def main(argv):
    trks, trks_src = load("trks", argv[1] if len(argv) > 2 else None)
    cases, cases_src = load("cases", argv[2] if len(argv) > 2 else None)
    today = datetime.date.today().isoformat()

    by_name = {}
    for row in trks:
        by_name.setdefault(row["tname"], set()).add(int(row["caseid"]))
    case_ids = {int(r["caseid"]) for r in cases}
    trk_case_ids = {int(r["caseid"]) for r in trks}

    orchestra_names = sorted(n for n in by_name if n.startswith("Orchestra/"))
    orchestra_cases = set().union(*(by_name[n] for n in orchestra_names))
    dex2 = by_name.get("Orchestra/DEX2_RATE", set())
    dex4 = by_name.get("Orchestra/DEX4_RATE", set())
    dex = dex2 | dex4
    art = by_name.get("Solar8000/ART_MBP", set())
    stems = ("KET", "LIDO", "XYLO")
    suspect = sorted(n for n in by_name if any(s in n.upper() for s in stems))

    print(f"VitalDB track count, run {today}")
    print(f"track list: {trks_src} ({len(trks):,} rows)")
    print(f"case list: {cases_src} ({len(cases):,} rows)")
    print(f"cases in case list: {len(case_ids):,}")
    print(f"cases with at least one track: {len(trk_case_ids):,}")
    print(f"distinct track names: {len(by_name):,}")
    print(f"Orchestra/ track names: {len(orchestra_names)}")
    print(f"cases with any Orchestra/ track: {len(orchestra_cases):,} "
          f"({100 * len(orchestra_cases) / len(case_ids):.1f}% of cases)")
    print(f"Orchestra/DEX2_RATE cases: {len(dex2)} {sorted(dex2)}")
    print(f"Orchestra/DEX4_RATE cases: {len(dex4)} {sorted(dex4)}")
    print(f"either dexmedetomidine rate track: {len(dex)} {sorted(dex)}")
    print(f"of which with Solar8000/ART_MBP: {len(dex & art)} {sorted(dex & art)}")
    print(f"track names containing KET, LIDO or XYLO: {len(suspect)} {suspect}")


if __name__ == "__main__":
    main(sys.argv)
