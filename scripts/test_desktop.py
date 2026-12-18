"""Verify the actual portable ZIP on its matching host OS and architecture."""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile
from build_desktop import ROOT, TARGETS, launcher


def check(target):
    output = ROOT / 'generated' / 'desktop'
    archive = output / f'web-compliance-scanner-{target}.zip'
    expected = archive.with_suffix('.sha256').read_text().split()[0]
    if hashlib.sha256(archive.read_bytes()).hexdigest() != expected:
        raise ValueError('Archive checksum mismatch')
    with tempfile.TemporaryDirectory(prefix='scanner qa ') as folder:
        directory = Path(folder) / 'Web Compliance Scanner'
        with zipfile.ZipFile(archive) as z:
            for item in z.infolist():
                path = (Path(folder) / item.filename).resolve()
                if not path.is_relative_to(directory.resolve()):
                    raise ValueError('Unexpected file outside application directory')
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(z.read(item))
                path.chmod(item.external_attr >> 16 & 0o777)
        name, script = launcher(target)
        if (directory / name).read_bytes() != script:
            raise ValueError('Launcher mismatch')
        node = directory / 'app/runtime' / ('node.exe' if target == 'win-x64' else 'node')
        if os.name != 'nt' and not all(os.access(p, os.X_OK) for p in (node, directory / name)):
            raise ValueError('Missing executable bit')
        shutil.copyfile(ROOT / 'widgets/cookie-consent/cookie-consent.js', directory / 'widget.js')
        shutil.copyfile(ROOT / 'scripts/test-desktop.cjs', directory / 'smoke.cjs')
        env = {k: v for k, v in os.environ.items() if k not in ('NODE_PATH', 'NODE_OPTIONS', 'PLAYWRIGHT_BROWSERS_PATH')}
        subprocess.run([str(node), 'smoke.cjs'], cwd=directory, env=env, timeout=190, check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('target', choices=TARGETS)
    check(parser.parse_args().target)
