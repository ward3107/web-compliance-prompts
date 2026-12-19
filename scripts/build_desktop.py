"""Build a portable local scanner for one target. No npm scripts are executed."""
import argparse
import base64
import hashlib
import io
import json
from pathlib import Path
import re
import shutil
import tarfile
from urllib.request import urlopen
import zipfile

ROOT = Path(__file__).resolve().parents[1]
NODE = '24.24.0'
# https://nodejs.org/dist/v24.24.0/SHASUMS256.txt
TARGETS = {
    'linux-x64': ('tar.xz', 'e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17'),
    'win-x64': ('zip', '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'),
    'darwin-arm64': ('tar.gz', 'a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14'),
    'darwin-x64': ('tar.gz', '584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272'),
}
SOURCES = (
    'LICENSE', 'docs/SCANNER.md', 'scripts/scan-consent.cjs', 'scripts/verify-consent.cjs',
    'scripts/scan-studio.cjs', 'scripts/desktop-scanner.cjs', 'docs/site/scan.html',
    'docs/site/scan.js', 'docs/site/scan-flow.js', 'docs/site/scan-compare.js', 'docs/site/scan-report.js',
    'docs/site/scan-client.js', 'docs/site/scan-client.css',
    'docs/site/cookie-inventory.js', 'docs/site/cookie-database.js',
    'docs/site/scan-inventory.js', 'docs/site/scan-inventory.css',
    'scripts/scan-accessibility.cjs', 'docs/site/accessibility-report.js',
    'docs/site/scan-accessibility.js', 'docs/site/scan-accessibility.css',
    'docs/site/studio-shell.css', 'docs/site/scan.css', 'docs/site/ui-language.js',
)
WINDOWS = r"""@echo off
setlocal
set "NODE_OPTIONS="
set "NODE_PATH="
"%~dp0app\runtime\node.exe" "%~dp0app\scripts\desktop-scanner.cjs"
if errorlevel 1 (
  pause
  exit /b 1
)
"""
UNIX = """#!/bin/sh
unset NODE_OPTIONS NODE_PATH
cd "$(dirname "$0")" || exit 1
exec ./app/runtime/node ./app/scripts/desktop-scanner.cjs
"""


def launcher(target):
    if target == 'win-x64':
        return 'Open Scanner.cmd', WINDOWS.replace('\n', '\r\n').encode()
    return ('Open Scanner.command' if target.startswith('darwin-') else 'Open Scanner.sh'), UNIX.encode()


def download(url, inputs):
    limit = 100 * 1024 * 1024
    source = (inputs / url.rsplit('/', 1)[-1]).open('rb') if inputs else urlopen(url, timeout=120)
    with source:
        data = source.read(limit + 1)
    if len(data) > limit:
        raise ValueError('Oversized package')
    return data


def runtime(target, inputs):
    extension, expected = TARGETS[target]
    root = f'node-v{NODE}-{target}'
    raw = download(f'https://nodejs.org/dist/v{NODE}/{root}.{extension}', inputs)
    if hashlib.sha256(raw).hexdigest() != expected:
        raise ValueError('Node.js checksum mismatch')
    if extension == 'zip':
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            return 'node.exe', z.read(root + '/node.exe'), z.read(root + '/LICENSE')
    with tarfile.open(fileobj=io.BytesIO(raw)) as archive:
        return 'node', archive.extractfile(root + '/bin/node').read(), archive.extractfile(root + '/LICENSE').read()


def dependencies(lock, inputs):
    for name in ('playwright', 'playwright-core', 'axe-core'):
        entry = lock['packages']['node_modules/' + name]
        version = entry['version']
        if not re.fullmatch(r'\d+\.\d+\.\d+', version):
            raise ValueError('Expected an exact dependency version')
        url = f'https://registry.npmjs.org/{name}/-/{name}-{version}.tgz'
        raw = download(url, inputs)
        integrity = 'sha512-' + base64.b64encode(hashlib.sha512(raw).digest()).decode()
        if integrity != entry['integrity']:
            raise ValueError('Dependency integrity mismatch')
        with tarfile.open(fileobj=io.BytesIO(raw)) as archive:
            for item in archive:
                if not item.isfile() or not item.name.startswith('package/'):
                    raise ValueError('Unexpected dependency entry')
                yield 'app/node_modules/' + name + '/' + item.name[8:], archive.extractfile(item).read()


def write_entry(z, name, contents, executable=False):
    if '\\' in name or ':' in name or any(part in ('', '.', '..') for part in name.split('/')):
        raise ValueError('Unsafe package path')
    item = zipfile.ZipInfo('Web Compliance Scanner/' + name)
    item.create_system = 3
    item.external_attr = (0o100755 if executable else 0o100644) << 16
    item.compress_type = zipfile.ZIP_DEFLATED
    z.writestr(item, contents)


def build(target, inputs=None):
    binary, node, license_text = runtime(target, inputs)
    lock = json.loads((ROOT / 'package-lock.json').read_text(encoding='utf-8'))
    start, script = launcher(target)
    output = ROOT / 'generated' / 'desktop'
    output.mkdir(parents=True, exist_ok=True)
    destination = output / f'web-compliance-scanner-{target}.zip'
    info = f"""Web Compliance Scanner · {target}
Extract this entire folder first. Open {start} to start the scanner.
Chrome or Edge must be installed. Linux also supports Chromium.
Keep the app folder beside the launcher. Closing the scanner stops the test.
Only scan authorized pages. Interactive scans can send real events.
This build is unsigned. Follow your organization's software policies.

חלצו את התיקייה כולה ופתחו את קובץ ההפעלה שלמעלה.
נדרש דפדפן Chrome או Edge מותקן. אין צורך להתקין Node.js.
בדקו רק עמודים מורשים. בחירה בהסכמה עלולה לשלוח אירועים אמיתיים.
הגרסה אינה חתומה. פעלו לפי הנחיות האבטחה של הארגון.

Scanner guide · app/docs/SCANNER.md
Open Cookie Database · Apache 2.0 · app/docs/site/cookie-database.js
Node.js {NODE} · app/runtime/LICENSE
Playwright {lock['packages']['node_modules/playwright']['version']} · app/node_modules/playwright/LICENSE
axe-core {lock['packages']['node_modules/axe-core']['version']} · MPL 2.0 · app/node_modules/axe-core/LICENSE
Source · https://github.com/dequelabs/axe-core/tree/v{lock['packages']['node_modules/axe-core']['version']}
"""
    # Publish only after every runtime input has passed its integrity check.
    archive = io.BytesIO()
    with zipfile.ZipFile(archive, 'w') as z:
        write_entry(z, start, script, True)
        write_entry(z, 'START HERE.txt', info)
        write_entry(z, 'app/runtime/' + binary, node, True)
        write_entry(z, 'app/runtime/LICENSE', license_text)
        for name in SOURCES:
            source = ROOT / name
            if source.is_symlink() or not source.resolve().is_relative_to(ROOT):
                raise ValueError('Unexpected source path')
            write_entry(z, 'app/' + name, source.read_bytes())
        for name, data in dependencies(lock, inputs):
            write_entry(z, name, data)
    destination.write_bytes(archive.getvalue())
    digest = hashlib.sha256(archive.getvalue()).hexdigest()
    destination.with_suffix('.sha256').write_text(digest + '  ' + destination.name + '\n', encoding='utf-8')
    return destination


def add_downloads(site, inputs=None):
    """Extend the hosted build only. Offline kits keep their small source ZIP."""
    page = site / 'scan.html'
    checksums = site / 'SHA256SUMS.txt'
    content = page.read_text(encoding='utf-8')
    marker = '<!-- portable-downloads -->'
    if content.count(marker) != 1 or not checksums.is_file():
        raise ValueError('Run build_site.py first in a fresh output directory')
    links = []
    hashes = []
    for target, label in [('win-x64', 'Windows x64'), ('darwin-arm64', 'Mac · Apple Silicon'),
                          ('darwin-x64', 'Mac · Intel'), ('linux-x64', 'Linux x64')]:
        archive = build(target, inputs)
        shutil.copyfile(archive, site / archive.name)
        hashes.append(archive.with_suffix('.sha256').read_text(encoding='utf-8'))
        links.append(f'<a dir="ltr" href="{archive.name}" download>{label} ↓</a>')
    downloads = (
        '<div class="portable"><h3 data-he="הפעלה ללא התקנת Node.js">Portable scanner</h3>'
        '<p class="small" data-he="בחרו מערכת, חלצו את כל הקבצים ופתחו את Open Scanner. '
        'נדרש Chrome או Edge. החבילות אינן חתומות.">Choose a platform, extract all files and open '
        'Open Scanner. Requires Chrome or Edge. These builds are unsigned.</p>'
        '<div class="portable-links">' + ''.join(links) + '</div>'
        '<a href="SHA256SUMS.txt" class="small" download data-he="קובץ אימות SHA-256">SHA-256 checksums</a></div>'
    )
    page.write_text(content.replace(marker, downloads), encoding='utf-8')
    with checksums.open('a', encoding='utf-8') as out:
        out.writelines(hashes)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('target', choices=[*TARGETS, 'site'])
    parser.add_argument('--inputs', type=Path, help='Read predownloaded archives instead of fetching them')
    args = parser.parse_args()
    if args.target == 'site':
        add_downloads(ROOT / 'generated/site', args.inputs)
    else:
        print(build(args.target, args.inputs))
