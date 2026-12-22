# Web Compliance Prompts

## [Open the live website](https://ward3107.github.io/web-compliance-prompts/) · [פתיחת האתר בעברית](https://ward3107.github.io/web-compliance-prompts/?ui=he)

**See it before installing. Use it without a terminal. Keep the files on your own site.**

[Prepare your package](https://ward3107.github.io/web-compliance-prompts/start.html) · [Download the offline studio](https://ward3107.github.io/web-compliance-prompts/web-compliance-studio.zip) · [Connect a coding assistant](https://ward3107.github.io/web-compliance-prompts/connect.html) · [מדריך בעברית](README.he.md)

A browser toolkit for website builders and their clients: a working cookie-consent banner, 12 design presets, three editable Hebrew document drafts, and 13 implementation prompt templates backed by six jurisdiction packs.

The **banner, browser studio and ZIP exporter have zero third-party runtime dependencies**. They use plain HTML, CSS and JavaScript. No React, npm installation, CDN, account, API key or AI service is required to use the banner or document draft generator. AI prompt templates require an assistant only when you choose to use those prompts.

> **Drafts for review, not legal advice or a compliance guarantee.** Every jurisdiction pack still has `needs_legal_review: true`. The banner communicates consent; it does not automatically block scripts installed by other plugins. Review the documents and test your site's real trackers before publishing.

## Start here — no CLI

1. **Explore:** open the [preview](https://ward3107.github.io/web-compliance-prompts/explore.html). Try the banner, its four languages, desktop/mobile layouts and all 12 designs. Read the three sample documents and every template without entering business details.
2. **Customize:** select “Prepare your package,” answer the short questionnaire and review the design. Your selected preset and banner language carry over.
3. **Download:** choose WordPress or a universal website package. Legal drafts and the private review packet are separate downloads.
4. **Install and verify:** follow the included instructions. Review consent behavior, policy links, accessibility and actual tracking requests on the destination site.

In step 2, **Connect tracking tools** optionally adds GA4, Google Tag Manager, Meta Pixel, Microsoft Clarity or TikTok Pixel to a guided installation. Leave IDs blank to keep them off. Google Consent Mode v2 starts denied. GTM requires both analytics and marketing consent. [Check the permissions and deployment steps](docs/TRACKER-INTEGRATIONS.md) before enabling any provider.

The preview is also the homepage: one link opens a working banner. It has a compact design/language selector, a visible next step, optional detail sections and a mobile layout. The four-step wizard explains the current task, names the next action and provides a direct route back to missing details. “I do not know” is the default platform choice; WordPress is never silently assumed.

The guided interface opens in English and offers Hebrew with RTL. Banner text supports **Hebrew, Arabic, English and Russian**, including RTL. Changing language does not expand legal coverage.

## Developer kit and standalone AI skill

[Install the skill or download the complete kit](https://ward3107.github.io/web-compliance-prompts/developer.html).
The current downloads are free under MIT. The kit contains the standalone prompt
skill, offline studio, examples, blank client-acceptance worksheet and optional
MCP archive. The separate Website Compliance Launch Review reporting skill is
not included. No paid checkout or support entitlement is active.

Choose the Claude Code, Cursor or Copilot ZIP and extract it into a project root.
Each archive places `web-compliance/SKILL.md` directly in the host's project skill
directory and includes all supporting files. Generic host installation is also
available. Vendor documentation was checked; authenticated host sessions still
need verification. See [delivery, host evidence, commercial scope and updates](docs/DEVELOPER-KIT.md).

## Website platforms

[Choose your platform](https://ward3107.github.io/web-compliance-prompts/platforms.html) before entering business details. WordPress, custom HTML/PHP and seven framework routes share the local runtime. Wix, Shopify, Webflow and Squarespace receive integration plans with explicit platform prerequisites; native connectors are not included. See [delivery routes and verification limits](docs/PLATFORMS.md).

## Choose an installation route

| Your situation | What you do | What is required |
|---|---|---|
| Just looking | Open the preview and inspect everything | A browser; no installation or details |
| WordPress | Download the configured ZIP → Plugins → Add New → Upload Plugin → Install → Activate | Permission to install plugins; WordPress 6.0+, PHP 7.4+ |
| Static HTML or a custom site | Upload four files and copy `embed.html.txt` | Permission to add local CSS/JavaScript to the site |
| React, Next.js or another framework | Load the four browser files once in the client layout | A developer must connect tracking and handle the site's CSP/lifecycle |
| A hosted website builder | Add the files/snippet through its supported custom-code feature | A plan/platform that permits custom code; no universal one-click integration is claimed |
| Work offline | Download the studio ZIP, extract **all** files, double-click `START-HERE.html` | A current desktop browser; no local server, Python or Node |
| Use an AI coding assistant | Use the [MCP connection guide](https://ward3107.github.io/web-compliance-prompts/connect.html), or copy/export prompts | A compatible stdio MCP client and Node.js 22+ for MCP; no npm packages |

The universal package contains `cookie-consent.js`, `cookie-consent.css`, `theme.css`, `install.js`, a local `preview.html`, `embed.html.txt`, the license and `START-HERE.html`. Upload **only the four runtime files** to `/web-compliance/` and paste:

```html
<link rel="stylesheet" href="/web-compliance/cookie-consent.css">
<link rel="stylesheet" href="/web-compliance/theme.css">
<script defer src="/web-compliance/cookie-consent.js"></script>
<script defer src="/web-compliance/install.js"></script>
```

Change the paths if you use another directory. The generated installer creates a persistent cookie-preferences button automatically. Remove direct tag loads. Use [CookieConsent.registerTracker](widgets/cookie-consent/README.md#wiring-your-tags) for tools outside the guided setup and stop each integration on abort. Consent changes propagate across tabs that share storage. Existing integrations can still listen for `compliance:consent`. The snippet cannot stop scripts loaded independently, including tags in the head.

To remove the universal integration, remove the snippet and its four files. For WordPress, deactivate and delete the plugin. This does not remove third-party trackers or visitors' existing consent records.

## Independent, portable and private

- The offline studio embeds the public template catalog and works without network access for previewing, editing and exporting. External legal references and GitHub links still need an internet connection.
- No backend, account, telemetry, external font or third-party script is used by the studio. The hosting provider still receives normal requests when you use the online version.
- Business details stay in browser memory until you explicitly export them. Save the project JSON to continue later; closing an unsaved page loses the work.
- Consent preferences use browser storage. The preview uses its own storage key.
- The plugin/universal installer excludes questionnaire answers, contact email and legal drafts. Saved projects and review packets contain private details: keep them private and never upload them to a public site or repository.
- The full-source advanced ZIP also contains your project profile. Upload only its runtime assets, not the whole ZIP.
- [`SHA256SUMS.txt`](https://ward3107.github.io/web-compliance-prompts/SHA256SUMS.txt) lets you compare the offline ZIP against the build's checksum. A checksum from the same host detects corruption; it is **not an independent signature** or proof against a compromised host.

## What is included, and what is not

| Feature | Current behavior |
|---|---|
| Cookie banner | Runnable vanilla JS/CSS; granular analytics/marketing preferences; GPC and consent-mode signals |
| Design studio | 12 presets, custom colors, size, corners, placement, fonts and button layout, with a live preview and contrast feedback |
| Document generator | Editable Hebrew privacy, terms and refund drafts for Israel-only projects; missing facts remain marked |
| Legal-review packet | Locally generated project facts, open questions, sources and draft documents; never sent automatically |
| Other templates | Implementation prompts, **not automatically installed features** |
| WordPress adapter | Banner, persistent preferences button and administrator settings; no automatic policy-page publishing |
| Local scanner and report viewer | Enter a URL on the desktop, check an authorized page before and after consent changes and open aggregate JSON reports in the online or offline studio |
| Cookie inventory | Review names against a local reference, confirm their actual use and prepare a cookie policy draft in English or Hebrew |
| Accessibility check | Find common WCAG issues in desktop and narrow layouts, review the fixes and print a bilingual client report |
| Automatic blocking of independent plugins, billing, monitoring, lawyer booking | **Not implemented** |
| Legal approval or accessibility certification | **Not provided** |

Generated installation packages start in **opt-in mode for every visitor**, including packages for US/California businesses. A target market is not a visitor's verified location. The standalone widget API retains explicit regional modes for developers who have verified applicability; the [developer demo](https://ward3107.github.io/web-compliance-prompts/demo.html) can simulate those modes.

## All 13 templates

[Read the complete catalog before downloading](https://ward3107.github.io/web-compliance-prompts/explore.html#catalog).

| Template | Output / scope |
|---|---|
| `cookie-banner` | Runnable banner + prompt; all shipped packs |
| `accessibility-baseline` | Implementation prompt; all shipped packs |
| `accessibility-widget` | Implementation prompt; all shipped packs |
| `privacy-policy` | Israel-scoped prompt + Hebrew document draft generator |
| `terms-of-use` | Israel-scoped prompt + Hebrew document draft generator |
| `refund-policy` | Israel-scoped prompt + Hebrew document draft generator |
| `accessibility-statement` | Israel-scoped prompt |
| `disclaimer` | Israel-scoped prompt |
| `ecommerce-checkout` | Israel-scoped prompt |
| `email-marketing` | Israel-scoped prompt |
| `freelancer-contract` | Israel-scoped prompt |
| `client-onboarding` | Israel-scoped prompt |
| `data-subject-rights` | Overlay requiring both Israel and EU packs |

The six packs cover Israel (`il`), EU/EEA (`eu`), UK (`uk`), US federal (`us`), California (`us-ca`, extends `us`) and Canada (`ca`). These are sourced drafting inputs, not blanket certification of all obligations. The US federal pack does not cover every state's privacy law. See [pack scope, sources and review instructions](skills/web-compliance/jurisdictions/README.md).

## Security and maintenance

Read [SECURITY.md](SECURITY.md) for threat boundaries, reporting and deployment controls, and the [2.8.0 verification record](docs/verification/2.8.0.md) for test evidence and remaining limits.

Controls include URL-scheme validation at the widget boundary, escaped customer text, bounded project import, cross-platform ZIP path validation, an explicit public-file allowlist, a static Content Security Policy, read-only workflow defaults and commit-pinned GitHub Actions. The repository includes regression tests, dependency audits, CodeQL and Dependabot configuration. These measures do not constitute an independent penetration test or guarantee that vulnerabilities cannot exist.

GitHub Pages publication follows a successful **main-branch browser workflow** and builds that exact tested commit. Publication also requires successful validation, dependency and CodeQL checks on that SHA. Enable repository rules to require the `validate`, `browser`, dependency and CodeQL checks before merging. Hosting response headers, branch protection, secret scanning and MFA need account/host configuration; repository files alone cannot enforce them.

## Optional developer workflows

The local scanner and developer tests use Playwright and axe-core. The installable banner and hosted report viewer run without Node.js. The Python builder/generator uses PyYAML and jsonschema and their locked transitive dependencies.

### Optional MCP — local, portable, no npm install

Open the [connection page](https://ward3107.github.io/web-compliance-prompts/connect.html): download/extract the MCP ZIP, select your editor, paste the absolute server-file path and copy the generated configuration. Four tools list templates, read a template, read a jurisdiction pack and prepare banner files as text. The server uses Node built-ins only, reads a fixed set of bundled files and has no network, shell or write operations. It runs independently of Claude, GitHub hosting or a marketplace; the client must support stdio MCP. Your AI provider may receive tool results and supplied facts.

See [MCP setup, protocol support, security and removal](mcp/README.md). End users can keep using the browser studio without Node or an AI service.

### Claude Code plugin

```text
/plugin marketplace add ward3107/web-compliance-prompts
/plugin install web-compliance@web-compliance
```

The plugin includes the local MCP server and requires Node.js 22+ for those tools. Do not add a duplicate standalone server. You can disable it in Claude Code.

Or open any file in `skills/web-compliance/templates/`, fill its placeholders and use it with an assistant. See the [skill](skills/web-compliance/SKILL.md) for composition rules.

### Reusable project profiles

```bash
python -m pip install --require-hashes -r requirements.txt
python scripts/generate.py --list
python scripts/generate.py --describe cookie-banner
python scripts/generate.py --profile project-profile.json --artifact cookie-banner --output generated/cookie-banner.md --manifest generated/cookie-banner.manifest.json
```

Start from the [synthetic example profiles](examples/profiles/). Missing facts or unsupported markets fail explicitly; `--allow-missing` produces a marked incomplete draft. `--date YYYY-MM-DD` makes generation reproducible. The manifest records source hashes, scope, conflicts and pending review. It is not a legal sign-off.

### Verify the banner and tracking

Choose **Check a site** on the studio homepage to open a saved JSON report or download the [desktop scanner](docs/SCANNER.md). Both the public and offline viewers read reports on your device. Only the desktop scanner and CLI visit the page under review.

Choose **Preview a client report** to see a labeled example. After a scan, **Client report** shows the requests at each step, provider details and a checklist based on the findings. Add an optional project name and choose **Print / PDF** to share the results in English or Hebrew. The name and checklist stay in the current tab and are excluded from the saved JSON.

Choose **Review cookies and draft a policy** to enter names manually. On desktop you can opt into **Collect cookie names for local review** before scanning. Use the [inventory guide](docs/SCANNER.md#review-cookies-and-draft-a-policy) to check the provider, category, purpose and retention, mask identifiers and prepare an HTML or printable draft for legal review. Keep the separate private inventory JSON on your device.

Use a trusted site you own or have permission to test. For a portable build, extract the complete Windows x64, macOS Apple Silicon or Intel, or Linux x64 ZIP and open **Open Scanner**. It uses installed Chrome or Edge, with Chromium also supported on Linux. The builds include a runtime and are unsigned. See the [scanner guide](docs/SCANNER.md) for installation details.

Choose **Preview an accessibility report** from the homepage or **Accessibility** in the desktop scanner. Check a trusted page at desktop and narrow widths, review prioritized findings and use **Find on page** to locate examples locally. Open a saved accessibility JSON file in either studio and print the report in English or Hebrew. [Manual testing](docs/SCANNER.md#accessibility-check) remains necessary.

For the source ZIP or checkout, run these commands with Node.js 22+ installed.

~~~sh
npm ci --ignore-scripts
npx playwright install chromium
npm run scan:studio
~~~

The default check makes no clicks. Choose **Test consent changes** to check rejection in one visit, then acceptance, withdrawal and reload in another. This can send real events. Use a test page and test accounts. The optional `PLATFORM.json` from your guided installation lets you compare loader types, including GA4 and GTM separately.

For CLI use, substitute the authorized URL and omit the manifest argument if you have no package.

~~~sh
npm run --silent scan:consent -- https://example.org/ > report.json
npm run --silent scan:consent -- --verify https://example.org/ --manifest PLATFORM.json > verification.json
npm run --silent scan:consent -- --advanced https://example.org/ --page /shop --checkout /checkout > advanced.json
npm run --silent scan:accessibility -- --narrow https://example.org/ > accessibility.json
~~~

**Advanced checks** add analytics-only, marketing-only and GPC visits, up to three more same-origin pages and an optional test checkout. Adding checkout blocks write requests throughout the scan. The scanner does not submit forms. Use a staging site. The [scanner guide](docs/SCANNER.md) covers limitations and recommended checks.

**Compare scans** shows what changed after a fix. Open two saved JSON reports or use **Scan again** with the same settings on desktop. Confirm the site and page order, then choose **Create client report**. Review new findings, those still present and those no longer observed. Save the report as standalone HTML or print to PDF in English or Hebrew. Repeat the checks before concluding that a fix worked.

The JSON report omits raw URLs, account IDs and cookie names and values. Exit code 0 means no issues observed in the selected checks, 1 means review findings and 2 means an incomplete scan or invalid input. Requests include failed attempts. Check delayed, proxied and server-side activity and account delivery separately. Never expose the CLI as a public URL service. The studio never scans a questionnaire URL.

### Development and verification

```bash
python -m pip install --require-hashes -r requirements.txt
npm ci --ignore-scripts
python scripts/validate.py
python -m unittest discover -s tests -p 'test_*.py'
python scripts/build_examples.py --check
npm test
python scripts/build_site.py
npx playwright install --with-deps chromium firefox webkit
npm run test:experience
node scripts/test-builder.cjs
node scripts/test-guided.cjs
node scripts/test-documents.cjs
npm run test:browser
npm audit --audit-level=low
```

See [WordPress QA instructions](docs/GUIDED-SETUP.md#verification) for the disposable integration test. Automated accessibility checks do not replace keyboard/screen-reader review, and synthetic tracker tests do not verify a customer's production tags.

Build output is `generated/site/`; it includes the online studio, offline studio ZIP, separate MCP ZIP and checksums. Review additions to `scripts/public-files.json` when introducing public files. Unlisted local files and symlinks are excluded/rejected, so private files cannot silently enter the distribution through directory scanning.

Cloudflare Workers Builds uses `wrangler.jsonc` to build the same static site in `generated/worker-site/`. Only that directory is served. The Python environment and other build artifacts stay outside it. The [required `previews` block](https://developers.cloudflare.com/workers/previews/configuration/) stays empty because the site needs no resource bindings. To check packaging locally on Linux or macOS with Python 3 and Wrangler 4, run `wrangler versions upload --dry-run` from the repository root. This downloads the locked Python dependencies and builds the site without publishing it. Verify the actual Preview deployment in the Cloudflare check on the pull request.

To update Python build dependencies, edit `requirements.in`, then run `python -m piptools compile --generate-hashes --strip-extras --output-file=requirements.txt requirements.in`. Install with `--require-hashes`, run `python scripts/check_dependencies.py --installed`, audit and test the change. `requirements.txt` is the generated, hash-locked file; do not edit it by hand. CI rejects stale direct pins, missing hashes and a mismatched installed environment. Do not update legal review dates just because a code check passed. The monthly freshness workflow flags packs older than 180 days for a source re-check.

## Documentation

[Guided setup](docs/GUIDED-SETUP.md) · [Advanced builder](docs/CUSTOMIZER.md) · [Document drafts](docs/DOCUMENT-DRAFTS.md) · [Widget API](widgets/cookie-consent/README.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

## License

[MIT](LICENSE). No warranty. Legal review remains pending.

Portable scanners include the unmodified [axe-core package](https://github.com/dequelabs/axe-core/tree/v4.14.1) under MPL 2.0. See its bundled license and third-party notices.

The inventory includes 2,302 entries from the [Open Cookie Database](https://github.com/jkwakman/Open-Cookie-Database/tree/f4c74cb948703ec7392f541c75812b6ed97a3512) under Apache 2.0. The local snapshot includes its notice, modifications and license. To verify it, check out the linked revision and run `python scripts/import_cookie_database.py /path/to/Open-Cookie-Database --check`. Omit `--check` to recreate the snapshot from those pinned files. The scanner loads the reference on demand without contacting the upstream project.

Dependency maintenance uses one weekly grouped version-update PR per ecosystem (Python, npm and GitHub Actions), with one open version PR per ecosystem. Security fixes are grouped separately and are not delayed by that version-update limit. All updates require passing checks and review; there is no automatic merge. Enable automatic deletion of merged branches in repository settings.

### International studio interface

The public studio opens in English and offers a Hebrew interface with right-to-left layout. The setup and MCP connection guide use the same language selection. The banner supports English, Hebrew, Arabic and Russian independently of the interface language. Generated privacy, terms and refunds drafts remain Hebrew and Israel-only. The live hero tour has a pause control, follows reduced-motion preferences and stops changing selections after interaction. All images, copy and scripts ship locally in the offline studio.

The opening scene now runs the actual cookie-consent widget inside an interactive website example. Visitors can switch website scenes, themes and banner languages without leaving the hero. The optional tour pauses on interaction, follows reduced-motion preferences and stops when offscreen. A three-chapter scroll story connects the banner, real Hebrew document samples and install files; mobile uses direct chapter controls. No scrolling is intercepted and no external runtime libraries are loaded.
