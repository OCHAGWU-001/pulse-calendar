#!/usr/bin/env python3
"""Build the Windows MSIX update package on Linux (prepare only, not submitted).
Reuses identity/assets/manifest from the previous builds/*.msix, swaps in the
current builds/<App>.exe and bumps the version. Unsigned — the Microsoft
Store re-signs on submission; sign locally only for sideload testing.
Usage: python3 windows/build-msix.py [version]   e.g. 1.1.0.0
"""
import base64, glob, hashlib, os, re, sys, zipfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERSION = sys.argv[1] if len(sys.argv) > 1 else "1.1.0.0"
templates = [p for p in sorted(glob.glob(os.path.join(ROOT, "builds", "*_x64.msix")))
             if f"_{VERSION}_" not in os.path.basename(p)]
if not templates: sys.exit("No previous MSIX in builds/ to use as template")
SRC = templates[-1]
with zipfile.ZipFile(SRC) as z:
    manifest = z.read("AppxManifest.xml").decode()
    exe_name = re.search(r'Executable="([^"]+)"', manifest).group(1)
    files = {n: z.read(n) for n in z.namelist()
             if n.startswith("Assets/") or n == "[Content_Types].xml"}
manifest = re.sub(r'(<Identity[^>]*Version=")[^"]+"', r"\g<1>" + VERSION + '"', manifest, count=1)
files["AppxManifest.xml"] = manifest.encode()
files[exe_name] = open(os.path.join(ROOT, "builds", exe_name), "rb").read()
def blockmap(fs):
    out = ['<?xml version="1.0" encoding="utf-8"?>',
           '<BlockMap xmlns="http://schemas.microsoft.com/appx/2010/blockmap" '
           'HashMethod="http://www.w3.org/2001/04/xmlenc#sha256">']
    for name in sorted(fs):
        if name == "[Content_Types].xml": continue
        data = fs[name]
        out.append(f'<File Name="{name.replace("/", chr(92))}" Size="{len(data)}">')
        for i in range(0, max(len(data), 1), 65536):
            out.append(f'<Block Hash="{base64.b64encode(hashlib.sha256(data[i:i+65536]).digest()).decode()}"/>')
        out.append("</File>")
    out.append("</BlockMap>"); return "\n".join(out)
files["AppxBlockMap.xml"] = blockmap(files).encode()
out = os.path.join(ROOT, "builds", f"{exe_name[:-4]}_{VERSION}_x64.msix")
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for name in sorted(files): z.writestr(name, files[name])
print(out, os.path.getsize(out), "(unsigned; Store re-signs)")
