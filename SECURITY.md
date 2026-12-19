# Security policy

## Scope and supported version

Security fixes target the latest `main` revision and current 2.8.x distributions. Update existing self-hosted assets after reviewing fixes; an offline copy does not update itself. Zero runtime dependencies reduces supply-chain exposure, but does not make custom code invulnerable.

The trust boundaries are the public browser studio, user-supplied project files, exported ZIP/HTML/JavaScript, the standalone consent widget, the optional local MCP server and WordPress adapter, and the build/publication pipeline. No credential store, payment processing, user accounts or server-side business-data collection is implemented.

## Reporting

Use [GitHub private vulnerability reporting](https://github.com/ward3107/web-compliance-prompts/security/advisories/new) **if enabled**. Otherwise contact the maintainer through a private channel listed on the [maintainer profile](https://github.com/ward3107); a public issue may request a private reporting channel but must not disclose exploit details, secrets or customer data. No response-time SLA or external security certification is claimed.

Include the affected commit/version, a minimal reproduction with synthetic data, browser/platform and impact. Do not scan or attack customer websites without permission.

## Controls implemented in this repository

- Plain HTML/CSS/JavaScript for the studio, ZIP writer and widget; no CDN or runtime package installation. WordPress is an optional adapter. Third-party Python/Node packages are build/test tools only. The optional MCP process requires a maintained Node.js 22+ runtime, uses built-ins only and has no npm runtime dependencies.
- HTML escaping or DOM `textContent` for user-controlled content. Policy links are restricted to HTTP(S) or safe relative links at the widget sink; executable schemes, credentials, backslashes and control characters are rejected.
- Imported project JSON has size, type, enum and field limits. Data is never evaluated as code. Preview messages validate sender window, origin, shape and stylesheet bounds. Local `file:` previews use a wildcard target origin only because file origins are opaque; receiver window identity and the browser's opaque file origin (`null` or `file://`) are checked.
- Generated packages default to opt-in even for a US-targeting business. Saved consent is validated, region-scoped and bounded. GPC overrides marketing consent. This is not a defense against other malicious JavaScript already running on the customer's origin.
- ZIP paths reject POSIX/Windows traversal, drive paths, control characters, duplicate case aliases and reserved device names. Archive entry/file/aggregate size limits apply.
- Public builds read a reviewed allowlist (`scripts/public-files.json`) rather than recursively including local files. Unlisted pack/template inputs and unexpected existing output files fail the build before publication. Symlinks cannot redirect publication reads or existing output writes. The portable ZIP includes only known public site assets; customer exports remain separate.
- Built site pages have a meta Content Security Policy: no inline/eval scripts, no external script/connect/frame resources, no object embeds, base URL changes or form submission. The portable build permits `file:` preview frames (never network frames). Inline styles remain allowed for the design editor; CSP is defense in depth, not sanitization.
- WordPress settings use the Settings API, its nonce protection and `manage_options`. There are no custom public write endpoints, uploaded executable templates or remote script downloads. The host WordPress/PHP installation and other plugins are outside this review.
- GitHub workflows have scoped permissions, timeouts, commit-pinned actions and checkout credentials disabled. npm uses the lockfile and `--ignore-scripts`; Python build dependencies use a standard `requirements.in` → hash-locked `requirements.txt` pair. CI rejects drift between direct pins and the lock, missing hashes, and installed-version mismatches. CodeQL (JavaScript/Python) with a fail-closed SARIF severity gate on both pushes and PRs, dependency audits and Dependabot updates supplement regression tests.
- Pages publishes only after the main-branch browser workflow succeeds, and checks out its exact tested SHA. Do not run untrusted PR code with production credentials. Publication additionally waits for the validation, dependency and CodeQL checks and refuses stale main commits. Make these required merge checks through repository settings too.

## Local MCP boundary

The server reads only fixed bundled files, resolves them inside the package root, and exposes four read-only tools. It cannot take arbitrary file paths, run commands, write to a workspace, listen on HTTP or call the network. Strict tool schemas and URL checks, 64 KiB input-line limits, 512 KiB output limits and sequential stdout backpressure bound its protocol surface. No tool inputs or secrets are logged. A shared pure installer module is used by browser exports and MCP output.

The client still launches local code and may send results to its AI provider. Its own filesystem/network permissions are independent of our server. Review the package and configuration before trusting it, preserve existing client settings, and review proposed website edits. An offline server does not make an AI client offline. Protocol tests do not establish every client integration or constitute an independent security audit.

## Owner and hosting controls

Configure branch protection/rulesets, required checks, private vulnerability reporting, secret scanning/push protection where available, and MFA for maintainers. These settings are not proven enabled by the existence of workflow files.

GitHub Pages meta CSP **cannot** enforce `frame-ancestors`, HSTS, `X-Content-Type-Options` or `Permissions-Policy` response headers. On a host supporting headers, serve HTTPS and configure these explicitly; use `frame-ancestors 'self'` to allow the studio's own preview frames. Set appropriate MIME types and review the complete CSP against your site's scripts. Never overwrite the whole customer's CSP just to accommodate this widget. Sources: [MDN CSP guidance](https://developer.mozilla.org/en-US/docs/Web/Security/Practical_implementation_guides/CSP), [meta limitation for frame-ancestors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors).

Restrict production admin access, keep PHP/WordPress updated and isolate development credentials. WordPress nonces are not authorization: [WordPress security guidance](https://developer.wordpress.org/apis/security/nonces/). Action pinning reduces mutable-tag risk but still requires review and updates: [GitHub secure-use guidance](https://docs.github.com/en/actions/reference/security/secure-use).

## Material residual risks

- Same-origin scripts, extensions, a compromised host or a compromised release can read/alter page data and consent. The toolkit does not prevent this.
- Existing trackers are not automatically blocked. Remove independent loads and wire each registered tracker's abort signal to its shutdown API. Verify real network requests before consent, after rejection, after withdrawal and with GPC. The generated footer/deferred installer cannot retroactively stop scripts executed earlier.
- [Optional guided integrations](docs/TRACKER-INTEGRATIONS.md) execute third-party scripts on the installed site after permission. Verify ownership of every public ID, including imported settings. Never enter secrets. A GTM container can execute arbitrary code and change after installation. Review access, tags and consent checks before each container release. Withdrawal cannot cancel requests already sent.
- The optional consent scan runs a local Playwright browser that executes site code and follows redirects. Use trusted, authorized targets in an isolated test environment. Never connect the CLI to public URL submissions or pass sensitive URLs on the command line. The default scan makes no choices. Interactive verification sends real consent choices and can trigger real analytics and advertising events. Use test accounts. Origin and widget checks help avoid accidental clicks but cannot authenticate an untrusted page. Aggregate matches can miss trackers or flag harmless traffic.
- Advanced checks reuse a temporary profile across same-origin pages for each choice. Use a dedicated test checkout. The scanner does not interact with order forms. Including a checkout restricts intercepted requests to GET, HEAD and OPTIONS throughout the scan and limits outgoing connections on page exit. Site scripts still run and even a GET can have side effects. Exclude customer details and session links.
- Portable builds are unsigned. Verify their SHA-256 checksums and keep the installed browser current. The builder verifies official Node.js distribution hashes and Playwright lockfile integrity before packaging. Update the runtime and its four hashes together when adopting a new security release.
- The desktop scanner serves a fixed set of assets inside its control window using Playwright routing. It opens no listening port. The scan binding is scoped to that window's main frame. The inspected site runs in a separate browser process. Hosted and offline viewers validate report shape and counts and only render known provider names. Treat imported counts as unverified claims.
- Scan comparison reads two JSON reports locally, up to 256 KiB each. Reports omit URLs, so confirm the site and page order independently. Standalone HTML contains validated aggregates, local recommendations and the optional project name and dates you enter. It omits source filenames and raw reports. Review these details and disable browser print headers and footers before sharing a PDF.
- Offline project/review files are not encrypted; protect them as business data. Never upload the full advanced export or legal packet to public hosting.
- Local accessibility checks execute the inspected page and axe-core in an isolated visitor. Use trusted, authorized targets. Page code can affect the results. Only bounded rule IDs, impacts, counts, viewport and engine metadata enter the JSON. The desktop UI can show numeric element positions for debugging. It omits them from files and printing. Treat imported findings as unverified and repeat checks manually before sign-off.
- Desktop cookie name collection is optional. Cookie names can contain identifiers. The private inventory file includes the original names and your entries in clear text, up to 1 MiB. Keep it private. Never paste cookie values or headers. Verify suggestions and mask identifying suffixes in public names before exporting a policy. Review all entered text and disable browser print headers before sharing. Scan JSON and comparisons omit the inventory.
- SHA-256 alongside the download detects mismatched/corrupt bytes, not a coordinated host compromise. There is no independent signature or reproducible-build attestation.
- Static analysis, dependency scans and automated browser tests are not a full penetration test, manual accessibility certification or legal review. Unreviewed jurisdiction packs remain unreviewed.

Version-update PRs are grouped weekly with one open PR per ecosystem; security updates have separate groups and do not share that limit. Dependency updates never merge automatically. A Pages artifact packaging smoke test runs before merge as well as publication checks after merge.
