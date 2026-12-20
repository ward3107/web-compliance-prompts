# Step-by-step preview and guided setup

Start with [the full preview](https://ward3107.github.io/web-compliance-prompts/explore.html): 12 working designs, three synthetic document examples and all 13 template sources before entering any personal/business data. The selected preset/language carry into the wizard; only allowlisted display preferences travel in the URL.

The [portable studio ZIP](https://ward3107.github.io/web-compliance-prompts/web-compliance-studio.zip) works by extracting all files and opening `START-HERE.html` on a desktop browser. No Node, Python, local server, account or runtime library is required. External reference links still require internet access.

## From a phone or computer

The homepage opens the live preview directly. Choose a design/language, try the consent buttons and continue with “התאמה לאתר שלי”. Additional designs, sample documents and source templates remain available before any form or download. A fixed next-step bar keeps the main action available on long pages.

The wizard shows four numbered stages: site details, business needs, banner appearance and files/installation. Each screen explains the current task and the next button names its destination. “Unknown” is the default site platform. The final screen separates downloading from installing, keeps legal documents distinct, and provides a direct correction button for missing policy/market details. It never claims that downloading installs anything. The sidebar gives stage-specific help; on phones it follows the main task. Saved-project import is under its own disclosure.

For developers using an AI editor, the separate [MCP connection page](https://ward3107.github.io/web-compliance-prompts/connect.html) walks through ZIP extraction, local configuration generation and a starter request. See the [MCP guide](../mcp/README.md). It is optional and requires Node.js 22+ and a compatible client.

## Universal installation

Choose “מערכת אחרת” in the wizard. Extract the package and open `preview.html` locally. Upload only `cookie-consent.js`, `cookie-consent.css`, `theme.css`, and `install.js` to `/web-compliance/`. Copy `embed.html.txt` into the site's custom HTML/layout. The installer creates the preferences button itself and guards against duplicate initialization. A closed platform must allow custom scripts; this is not an automatic integration with every website builder.

Load the files once in the browser shell for SPAs. Remove direct tracker loads. Use [category registrations](../widgets/cookie-consent/README.md#wiring-your-tags) for tools outside the guided setup and implement shutdown on abort. Existing integrations can still use `compliance:consent`. Remove the snippet and four files to uninstall. WordPress users still use the normal ZIP upload flow.


The [guided flow](https://ward3107.github.io/web-compliance-prompts/start.html) is the entry point for clients who do not work with source code. The advanced customizer remains available.

## Delivered scope

- Step 2 offers [optional tracking integrations](TRACKER-INTEGRATIONS.md) for WordPress, HTML and supported framework installations. Enter and confirm public IDs for GA4, GTM, Meta Pixel, Microsoft Clarity or TikTok Pixel. Recheck imported IDs before exporting. Changes to these settings flag existing document drafts for review.

- Language-specific title, body and action-label editing with reset to original copy. Choose button shape and custom corner radius, three button sizes with at least 44px height, four text sizes and button layout. Overrides are escaped plain text and travel with downloads, saved projects and legal-review packets.
- Twelve shared design presets, independent colors, banner width and padding, border thickness, shadow, font and placement in any screen corner. Live previews show the desktop and phone layouts. Contrast feedback covers the selected colors, and the text/background check remains in place for installation exports. Saved projects from earlier versions still load.
- The public catalog distinguishes the installable banner from the other 12 prompts and implementation templates.
- Editable Hebrew drafts for Israel-only projects: privacy, terms and (unless sales is explicitly no) refunds. Missing facts remain marked. Exports include HTML for printing/PDF and TXT plus an unreviewed manifest. Drafts join the lawyer packet, never the installable plugin. Changing facts blocks standalone document export until explicit regeneration; stale drafts in lawyer packets are marked. Unsupported markets omit documents from the lawyer packet, while saved projects retain the work.
- Four steps: site details, business questions, banner design, installation and legal review.
- Unknown answers remain unknown in the review packet. A missing privacy-policy URL or unknown target market prevents installation export, while still allowing a legal-review packet.
- The WordPress download contains a real uploadable plugin with canonical consent code, selected styles, a persistent preferences button, an administrator-only enable/disable setting and legal-review guidance. Other platforms receive a package for an installer.
- Business answers and the private contact email are excluded from the installable plugin. They are only included in the separate, explicitly downloaded project and lawyer packet.
- The review packet includes a printable Hebrew HTML summary, open questions, proposed review topics, source packs and the project file. It is never sent automatically.
- Save/resume uses a versioned JSON file with bounded, explicit field validation. No account or server storage is required.
- **Check tracking and consent** in the installation section opens the [scanner and report viewer](SCANNER.md). Enter an authorized test URL in the desktop scanner. Choose **Test consent changes** to exercise the banner and optionally compare with `PLATFORM.json` from the guided installation. Review saved JSON reports in the browser without uploading them.
- Legal review is visible in navigation, final delivery, exported instructions and WordPress administration. No lawyer, quote, appointment or signature is invented.

## Material limits

The wizard does not scan an entered URL, inspect a client's production trackers, generate finalized legal policies, sell a subscription, book a lawyer or assert that installation happened. Status labels remain pending for production and legal checks. All visitor consent starts in opt-in mode because a business's target markets do not establish each visitor's location. Existing trackers require separate integration and network verification.

No automatic policy pages are created in WordPress. The uploadable ZIP uses the normal [WordPress installation flow](https://wordpress.org/documentation/article/manage-plugins/), [front-end enqueue hook](https://developer.wordpress.org/reference/functions/wp_enqueue_scripts/) and [Settings API](https://developer.wordpress.org/plugins/settings/settings-api/) for nonce-protected administrator settings. Deactivation removes this plugin's scripts, styles and preferences control from the front end; it does not alter other plugins or user content.

## Verification

Build with `python scripts/build_site.py`, then run `node scripts/test-guided.cjs` for Chromium, Firefox and WebKit. It tests step validation, unknown answers, blocked incomplete exports, unsafe URLs, actual ZIP downloads and CRCs, HTML escaping, privacy of plugin contents, save/resume, malformed imports, accessibility and mobile overflow. Run `node scripts/test-documents.cjs` for draft editing, downloads, saved work, stale-state and jurisdiction gates. Reports are under `test-results/`.

For an actual WordPress installation test, use the disposable Compose project only:

```sh
docker compose -p wct-guided-qa -f tests/wordpress.compose.yml up -d --wait
docker compose -p wct-guided-qa -f tests/wordpress.compose.yml exec -T wordpress php /qa/install.php
node scripts/test-wordpress.cjs
docker compose -p wct-guided-qa -f tests/wordpress.compose.yml down --volumes
```

The QA site is bound to `127.0.0.1:8766` with ephemeral storage. The test uploads the ZIP produced by the guided Chromium test, activates it through WordPress and verifies the front-end controls, theme, settings, deactivation of assets and anonymous access restrictions. It intercepts vendor scripts to check requests before acceptance, after acceptance and after withdrawal with reload. Run `npm run test:browser` for additional consent and withdrawal scenarios. Do not reuse these synthetic QA credentials or this Compose configuration for hosting.

## Commercial next steps

Current self-service access has no charge. Prices and checkout are deliberately absent until the offer and costs are approved. A sensible pilot separates the software/installation service from optional professional legal work, with the inclusions, exclusions, support and update period stated before purchase. Establish support cost and partner lawyer terms before claiming any price advantage; no market-lowest price has been researched or promised.

Future work includes additional platform installers and a consent-based lawyer referral/booking flow once a partner is engaged. Account storage, billing, automated monitoring and partner details require their own implementation and verification. None of these are represented as currently active.
