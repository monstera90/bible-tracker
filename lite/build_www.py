#!/usr/bin/env python3
"""Собирает веб-часть и иконку мини-приложения: общие файлы из корня репозитория + lite/www."""
import pathlib
import re
import shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
MAIN = ROOT / "lite" / "android" / "app" / "src" / "main"
SHARED = """theme.css base.css components.css footer.css modals.css legacy-webview.js themes.js
minideflate.js minizip.js minixlsx.js docxparse.js workbookparse.js workbooks.js
s89tasks.js s89draw.js s89fill.js DejaVuSans.ttf""".split()

assets = MAIN / "assets"
shutil.rmtree(assets, ignore_errors=True)
shutil.copytree(ROOT / "lite" / "www", assets)
for name in SHARED:
    shutil.copy(ROOT / name, assets / name)

icons = MAIN / "res" / "drawable-nodpi"
icons.mkdir(parents=True, exist_ok=True)
shutil.copy(ROOT / "icon-512x512.png", icons / "ic_launcher.png")

version = re.search(r'APP_VERSION\s*=\s*"v([^"]+)"', (ROOT / "sw.js").read_text(encoding="utf-8")).group(1)
print(version)
