# Connecting analytics and marketing tools

## Set up the guided package

Choose WordPress, an HTML site or a framework that accepts the toolkit runtime. In step 2 open **Connect tracking tools**. Enter only public identifiers from accounts you control. Leave unused fields blank. Check every ID, especially after importing a project, and confirm the selection. Imported projects never carry approval. The ID checks verify syntax only. They cannot verify ownership or the contents of a GTM container.

The guided exporter puts the selected settings in `install.js`. HTML sites use four runtime files. Frameworks also use `mount-banner.js`. The studio and `preview.html` do not load these vendors. The guided ZIP lists selections in its installation guide and provider keys in `PLATFORM.json`. The advanced prompt builder and MCP exporter keep their manual integration flows. Hosted builder plans include no live adapters.

| Tool | Public identifier | Permission to load | Behavior |
|---|---|---|---|
| Google Analytics 4 | Measurement ID starting with G- | Analytics | Loads the Google tag, configures the property once and uses its disable flag on withdrawal. Google signals and ad personalization are off in this configuration. |
| Google Tag Manager | Web container ID starting with GTM- | Both analytics and marketing | Loads the reviewed container only when both permissions are present. Google consent updates and a `wct_container_withdrawn` event inform the container of a withdrawal. |
| Meta Pixel | Numeric pixel ID | Marketing | Sends a single page view for this pixel on first activation. Uses the pixel grant and revoke commands. |
| Microsoft Clarity | Project ID | Analytics | Allows analytics storage only. Denies advertising storage. Sends ConsentV2 denial and stops the session on withdrawal. Review recording, masking and exclusion settings before enabling it. |
| TikTok Pixel | Pixel ID | Marketing | Grants consent and enables cookies on activation. Sends a single initial page view. Revokes consent and disables cookies on withdrawal. |

These are initial page integrations. Review SPA route changes, checkouts, conversions and server-side events separately. Verify actual providers and update disclosures with a qualified reviewer. A change to the selected ID set uses a different consent storage key. The previous key can still exist. If the data processing purpose or GTM configuration changes under the same IDs, review whether to collect a new choice.

## Before deployment

- Remove independently loaded tags, header injections, preloads, pixel images, plugin integrations and duplicate container tags. Avoid setting up a provider both directly and through GTM. The toolkit does not intercept third-party code.
- Audit **all** GTM tags, triggers and custom HTML. A container can execute arbitrary JavaScript. Require the correct permissions on each tag and stop ongoing tasks on withdrawal. The toolkit cannot disable custom code inside a container.
- Check your Content Security Policy for each selected provider. The initial script hosts are `www.googletagmanager.com`, `connect.facebook.net`, `www.clarity.ms` and `analytics.tiktok.com`. Review downstream script, frame, image and connection destinations using provider documentation and your test environment. Do not relax the policy for unrelated domains.
- Install the generated files together, refresh caches and check for existing instances. The runtime skips some conflicting globals and emits `compliance:tracker-error` with a vendor key and failure stage. It cannot detect all duplicates. Check the browser console, network and provider diagnostics.
- Use a test account and synthetic visits. Verify no initial vendor requests before a choice or after rejecting everything. Test analytics alone, marketing alone, both, re-grant, reload, cross-tab changes and Global Privacy Control. GPC suppresses the marketing pixels and the container. The [desktop scanner](SCANNER.md) checks a first visit by default. Choose **Test consent changes** to exercise rejection, acceptance, withdrawal and reload on an authorized test site. Add `PLATFORM.json` to compare loader types after acceptance.

## Withdrawal

Consent Mode v2 defaults to denied before the Google loaders start. The widget updates analytics_storage, ad_storage, ad_user_data and ad_personalization on consent changes. A loaded library can send limited requests, retain cookies or execute other code even after its permission changes. An in-flight script can still arrive. No JavaScript integration can undo a request already sent.

After withdrawing a permission used by GTM or Clarity, a **Reload** button lets visitors finish applying the change without silently discarding work. The page also emits `compliance:reload-required`. Check the host's storage and cleanup requirements separately. Review each provider's data retention behavior, including TikTok's documented handling of previously collected data on revocation.

## Verification and references

The browser tests intercept the loader URLs and inspect queued commands with local fixtures. They do not send events to real accounts or establish compliance. Verify the configured site with your chosen providers before publishing.

- [Google Consent Mode setup](https://developers.google.com/tag-platform/security/guides/consent)
- [Microsoft Clarity ConsentV2](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-consent-api-v2)
- [Meta Pixel](https://developers.facebook.com/docs/meta-pixel/)
- [TikTok Pixel Consent Mode](https://ads.tiktok.com/help/article/about-tiktok-pixel-consent-mode)
