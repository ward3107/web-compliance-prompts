import hashlib
import json
import shlex
import tempfile
import unittest
import zipfile
import uuid
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from build_site import build, public_files


class DistributionTests(unittest.TestCase):
    def test_worker_serves_only_the_static_build(self):
        config = json.loads((ROOT / 'wrangler.jsonc').read_text())
        # Wrangler preview requires this even when there are no Preview bindings.
        self.assertEqual(config.get('previews'), {})
        assets = (ROOT / config['assets']['directory']).resolve()
        self.assertEqual(assets, ROOT / 'generated' / 'worker-site')
        command = shlex.split(config['build']['command'])
        self.assertEqual(command[-3:-1], ['scripts/build_site.py', '--output'])
        self.assertEqual((ROOT / command[-1]).resolve(), assets)
        self.assertIn('--require-hashes', command)

    def test_scanner_download_uses_canonical_sources_and_is_available_offline(self):
        with tempfile.TemporaryDirectory() as directory:
            output = build(directory)
            name = 'web-compliance-scanner.zip'
            inventory = ['cookie-inventory.js', 'cookie-database.js', 'scan-inventory.js', 'scan-inventory.css']
            accessibility = ['accessibility-report.js', 'scan-accessibility.js', 'scan-accessibility.css']
            shared = json.loads((output / 'toolkit.json').read_text())['files']
            self.assertNotIn('docs/site/cookie-database.js', list(shared))
            self.assertIn('scripts/import_cookie_database.py', list(shared))
            with zipfile.ZipFile(output / 'web-compliance-studio.zip') as studio:
                self.assertEqual(studio.read(name), (output / name).read_bytes())
                self.assertIn(b'scan.html', studio.read('START-HERE.html'))
                self.assertIn(name, studio.read('scan.html').decode())
                self.assertEqual(studio.read('scan-compare.js'), (ROOT / 'docs/site/scan-compare.js').read_bytes())
                for asset in ['studio-shell.css', 'scan-client.js', 'scan-client.css', *inventory, *accessibility]:
                    self.assertEqual(studio.read(asset), (ROOT / 'docs/site' / asset).read_bytes())
            with zipfile.ZipFile(output / name) as scanner:
                self.assertIsNone(scanner.testzip())
                for asset in inventory + accessibility:
                    self.assertEqual(scanner.read('docs/site/' + asset), (ROOT / 'docs/site' / asset).read_bytes())
                self.assertEqual(json.loads(scanner.read('package.json'))['scripts']['scan:studio'],
                                 'node scripts/scan-studio.cjs')
                for path in ['scripts/scan-accessibility.cjs', 'scripts/scan-consent.cjs', 'scripts/scan-studio.cjs', 'scripts/verify-consent.cjs', 'docs/site/scan-report.js',
                             'docs/site/scan.html', 'docs/site/ui-language.js', 'docs/site/scan.js', 'docs/site/scan-flow.js',
                             'docs/site/scan-compare.js',
                             'docs/site/scan-client.js', 'docs/site/scan-client.css',
                             'docs/site/studio-shell.css', 'docs/site/scan.css', 'package-lock.json']:
                    self.assertEqual(scanner.read(path), (ROOT / path).read_bytes())
            self.assertIn(hashlib.sha256((output / name).read_bytes()).hexdigest() + '  ' + name,
                          (output / 'SHA256SUMS.txt').read_text())

    def test_private_and_unlisted_local_files_are_not_published(self):
        private = ROOT / 'docs/site/private-review-test.json'
        try:
            secret = uuid.uuid4().hex
            private.write_text(json.dumps({'private': secret}))
            with tempfile.TemporaryDirectory() as directory:
                output = build(directory)
                self.assertFalse((output / private.name).exists())
                self.assertFalse(secret in (output / 'toolkit.json').read_text())
                with zipfile.ZipFile(output / 'web-compliance-studio.zip') as archive:
                    self.assertNotIn(private.name, archive.namelist())
                    self.assertIn('START-HERE.html', archive.namelist())
                    self.assertIn('platforms.html', archive.namelist())
                    self.assertIn('platforms.js', archive.namelist())
                    self.assertIn('platform-picker.js', archive.namelist())
                    self.assertIn('platforms.css', archive.namelist())
                    self.assertIn('platforms.js', archive.read('start.html').decode())
                    loader = archive.read('toolkit-loader.js').decode()
                    self.assertTrue(loader.startswith('window.ToolkitSource='))
                    self.assertNotIn('explore.js?v=', archive.read('START-HERE.html').decode())
                    self.assertIsNone(archive.testzip())
                self.assertIn(hashlib.sha256((output / 'web-compliance-studio.zip').read_bytes()).hexdigest(), (output / 'SHA256SUMS.txt').read_text())
                with zipfile.ZipFile(output / 'web-compliance-mcp.zip') as archive:
                    self.assertIn('mcp/server.mjs', archive.namelist())
                    self.assertIn('docs/site/install-kit.js', archive.namelist())
                    self.assertNotIn(private.name, archive.namelist())
                    self.assertFalse(any('node_modules' in name for name in archive.namelist()))
                    self.assertIsNone(archive.testzip())
                self.assertIn(hashlib.sha256((output / 'web-compliance-mcp.zip').read_bytes()).hexdigest(), (output / 'SHA256SUMS.txt').read_text())
                for page in output.glob('*.html'):
                    self.assertIn("script-src 'self'", page.read_text())
                    self.assertIn("form-action 'none'", page.read_text())
                self.assertRegex((output / 'index.html').read_text(), r'explore\.js\?v=[a-f0-9]{16}')
                self.assertRegex((output / 'start.html').read_text(), r'install-kit\.js\?v=[a-f0-9]{16}')
        finally:
            private.unlink(missing_ok=True)

    def test_symlink_cannot_redirect_a_build_write(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'site'
            output.mkdir()
            target = Path(directory) / 'private.txt'
            target.write_text('keep')
            (output / 'index.html').symlink_to(target)
            with self.assertRaisesRegex(ValueError, 'Symlink'):
                build(output)
            self.assertEqual(target.read_text(), 'keep')

    def test_public_catalog_contains_no_runtime_dependencies(self):
        package = json.loads(public_files()['package.json'])
        self.assertFalse(package.get('dependencies'))

    def test_unlisted_pack_cannot_bypass_the_public_source_allowlist(self):
        source = ROOT / 'skills/web-compliance/jurisdictions/private-test.yaml'
        try:
            source.write_text('private: test')
            with tempfile.TemporaryDirectory() as directory:
                with self.assertRaisesRegex(ValueError, 'Unlisted public build input'):
                    build(directory)
                self.assertFalse((Path(directory) / 'toolkit.json').exists())
        finally:
            source.unlink(missing_ok=True)

    def test_stale_private_output_is_preserved_but_blocks_publication(self):
        with tempfile.TemporaryDirectory() as directory:
            private = Path(directory) / 'private-review.json'
            private.write_text('keep private')
            with self.assertRaisesRegex(ValueError, 'Unexpected existing output'):
                build(directory)
            self.assertEqual(private.read_text(), 'keep private')


if __name__ == '__main__':
    unittest.main()
