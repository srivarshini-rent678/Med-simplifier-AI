"""
Fill data/openfda_cache.json with openFDA drug info for every generic in the
drug database, so the first request in a demo doesn't have to wait for downloads.

Usage (from the project root):
    python scripts/warm_openfda_cache.py            # skip drugs already cached
    python scripts/warm_openfda_cache.py --refresh  # re-download everything
"""

import argparse
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

from app import openfda_client as fda
from data.drug_database import BRAND_TO_GENERIC, GENERIC_INFO


def all_generics():
    return sorted(set(GENERIC_INFO) | set(BRAND_TO_GENERIC.values()))


def main():
    parser = argparse.ArgumentParser(description=__doc__.strip().splitlines()[0])
    parser.add_argument("--refresh", action="store_true", help="ignore the existing cache and re-download")
    args = parser.parse_args()

    generics = all_generics()
    if args.refresh:
        with fda._cache_lock:
            fda._cache = {}

    print(f"Looking up {len(generics)} generics on openFDA ({fda.MAX_WORKERS} at a time)...")
    start = time.monotonic()
    # No 8-second deadline here: this is a one-off batch job, so let slow downloads finish.
    with ThreadPoolExecutor(max_workers=fda.MAX_WORKERS) as pool:
        infos = dict(zip(generics, pool.map(fda.lookup, generics)))

    cached = fda._load_cache()
    groups = {"openFDA": [], "local (no US label)": [], "local (request failed, retry later)": [], "none": []}
    for g in generics:
        source = infos[g]["source"]
        if source == "openFDA":
            groups["openFDA"].append(g)
        elif source == "none":
            groups["none"].append(g)
        elif g in cached:                 # cached as "no match"
            groups["local (no US label)"].append(g)
        else:                             # errors are never cached
            groups["local (request failed, retry later)"].append(g)

    print(f"Done in {time.monotonic() - start:.0f}s. Cache: {os.path.normpath(fda.CACHE_PATH)}\n")
    for name, items in groups.items():
        print(f"  {name:38} {len(items):3}" + (f"  {', '.join(items)}" if items and name != "openFDA" else ""))
    print(f"\nCoverage: {len(groups['openFDA'])}/{len(generics)} generics from openFDA.")
    return 1 if groups["local (request failed, retry later)"] else 0


if __name__ == "__main__":
    sys.exit(main())
