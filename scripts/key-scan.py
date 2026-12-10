#!/usr/bin/env python3
# Scans tracked + untracked files for the CoinGecko key value without ever printing it. Exit 1 if found.
import os, subprocess, sys, re
key = os.environ.get("COINGECKO_API_KEY", "")
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
files = subprocess.run(["git", "ls-files", "-co", "--exclude-standard"], cwd=root, capture_output=True, text=True).stdout.split()
hits = []
for f in files:
    p = os.path.join(root, f)
    try:
        data = open(p, "rb").read()
    except Exception:
        continue
    if key and key.encode() in data:
        hits.append(f)
    elif re.search(rb"CG-[A-Za-z0-9]{20,}", data):
        hits.append(f + " (CG- pattern)")
print("files scanned:", len(files), "| key value tested:", bool(key), "| hits:", len(hits))
for h in hits:
    print("  FOUND in", h)
sys.exit(1 if hits else 0)
