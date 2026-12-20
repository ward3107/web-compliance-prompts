# Changelog

## Unreleased — banner design controls

- Customize banner width, spacing, border, shadow and placement, including all four screen corners. Set button shape, radius, size and arrangement, and choose from additional local fonts.
- Set separate colors for button text, secondary buttons, links and borders. Review contrast feedback alongside the live desktop and mobile preview.
- Save and reopen these choices in guided projects and export the same styles in guided and advanced installation packages. Earlier saved projects continue to load.

## Unreleased — accessibility checks

- Check a single authorized page with axe-core in an isolated desktop browser or from the CLI. Choose a desktop or narrow viewport.
- Prioritize findings by impact, locate examples on the device and review ambiguous results separately. Keep page URLs, text, HTML and element locations out of shared files.
- Open accessibility JSON locally in the hosted or offline studio and print a Hebrew or English client report with manual checks.

## Unreleased — cookie inventory and policy drafts

- Collect names with an explicit desktop opt-in or enter them manually in either studio. Keep private inventories separate from aggregate reports.
- Search 2,302 local Open Cookie Database entries, review possible providers and edit the public name, category, purpose and retention. Reconfirm entries after reopening a private file.
- Prepare an English or Hebrew cookie policy draft for legal review and export it as standalone HTML or print to PDF.

## Unreleased — studio and client reports

- Start a banner or check an existing installation from the homepage. Preview a client report and carry the selected interface language into the scanner.
- Review a single scan in English or Hebrew with a request chart, provider details, suggested actions and a printable report. Keep project names and checklist selections out of the scan JSON.
- Use the client view with the hosted studio, offline ZIP and desktop scanner. Pass the current scan directly into the comparison workflow.

## Unreleased — before and after scan reports

- Compare two complete first visits, consent checks or advanced scans in the desktop, hosted and offline viewers. Match findings by page, consent step, provider and issue type. Show counts for new, ongoing and no longer observed findings.
- Reuse the previous result on a direct desktop rescan. Require confirmation of site and page order and reject inconsistent settings or incomplete scans.
- Prepare a Hebrew or English client report with optional project details, recommended checks, a printable layout and a standalone HTML download.

## Unreleased — portable desktop scanner

- Bundle a verified Node.js runtime, locked Playwright packages and launchers for Windows x64, Linux x64, Apple Silicon and Intel Macs. Use an installed browser with separate temporary profiles.
- Test the extracted packages on their target operating systems. Include platform links and SHA-256 checksums in the hosted Pages build while retaining the small source ZIP.

## Unreleased — advanced consent checks

- Test category choices and Global Privacy Control with isolated visits. Check consent persistence across additional same-origin pages and a test checkout.
- Add progress feedback, bilingual numbered reports and per-category loader comparisons. Keep passive scans, six-step verification and earlier report imports available.

## Unreleased — installation verification

- Add optional interactive consent checks to the local desktop scanner and CLI. Preserve the passive default and existing report imports.
- Check rejection and acceptance in separate visits, then verify withdrawal and reload. Flag repeated or failed loaders and distinguish unchanged cookies from new activity.
- Compare observed loaders with a guided installation manifest. Show bilingual recommendations, printable results and a repeat scan action.
- Test the full flow on synthetic sites and an isolated WordPress installation with provider requests intercepted.

## Unreleased — optional tracking integrations

- Connect GA4, Google Tag Manager, Meta Pixel, Microsoft Clarity and TikTok Pixel in guided WordPress, HTML and framework exports. Keep tracking off by default and previews isolated.
- Apply Google Consent Mode v2 before Google loaders, gate GTM on both categories and offer a reload after GTM or Clarity withdrawal.
- Validate public IDs, require confirmation after importing a project and flag existing document drafts when integrations change.
- Test consent changes, delayed loads, GPC, duplicate installation and WordPress with intercepted vendor requests.

## Unreleased — consent and tracking checks

- Add a bilingual desktop scanner, downloadable scanner ZIP and local JSON report viewer in both editions of the studio. The viewer shows recommendations and printable results.
- Add category-based tracker registration with AbortSignal, cross-tab updates, open-tab expiry and teardown. Independent scripts still require integration.
- Add a local Chromium CLI for pre-choice request and cookie observations. Report only aggregate counts and widget visibility, without raw URLs or cookie contents.
- Test dynamic module loading, withdrawal without reload, cross-tab changes and expiry with local fixtures.

## Unreleased — website platform routes

- Add a bilingual platform selector and explicit installation routes for WordPress, custom sites, seven frontend frameworks and four hosted builders.
- Export platform-specific instructions and untested destination-site status alongside available runtime files.
- Add an ordered, repeat-safe browser loader for framework root layouts, including load-error reporting and explicit retry.
- Keep hosted-builder routes planning-only until native consent adapters are implemented and verified; require platform identification before an installation download.
- Include the routes in the offline studio and developer kit, preserving existing saved projects and checkout readiness gates.

## 2.8.0 — release candidate

- Package the existing prompt skill as complete generic/Claude Code/Cursor/Copilot ZIPs.
- Add a self-contained developer kit, bilingual installation page, examples and client acceptance worksheet.
- Validate portable skill metadata/resources and deterministic package hashes; add real download browser coverage.
- Make source verification, missing facts, legal scope and installation boundaries explicit in the skill.
- Replace the decorative opening card with a live, dimensional product stage and native-scroll output story.
- Keep the current MIT downloads free; separate the commercial offer draft from active checkout and support promises.


## 2.7.0 — Guided experience and local MCP

- The homepage now opens the working preview. Added a shared responsive design, compact theme/language controls, a persistent next step and progressive detail sections. Kept the regional developer demo at `demo.html`.
- Simplified the four-step wizard with explicit next actions, contextual help, an unknown platform default and a direct way to fix incomplete installation details. Downloading and installing are explained separately.
- Added an optional Node built-ins-only stdio MCP server with four read-only tools, a portable downloadable ZIP, Claude Code plugin integration and a browser configuration generator for compatible editors. No network, workspace writes or shell commands are exposed.
- Hosted pages version their script, style and preview assets; catalog requests revalidate to prevent stale content after deployment. Offline paths remain self-contained.
- Browser and MCP exports share the installer generator. Added protocol, malicious-input, packaged-server and configuration-download checks; both ZIPs have SHA-256 checksums.
- Updated every README, setup guidance and security boundaries. Normal customer use remains browser-only with zero third-party runtime dependencies.


## Unreleased — dependency maintenance

- Consolidated the nine initial dependency proposals, retaining immutable GitHub Action pins.
- Migrated Python inputs/lock to the standard requirements.in/requirements.txt layout so Dependabot updates hashes and versions together.
- Added fail-closed lock and installed-version checks, including stale-lock regression coverage.
- Grouped weekly version updates and security updates per ecosystem; limited regular update PRs to one per ecosystem.
- Added a pre-merge Pages packaging smoke test. Runtime dependencies remain zero.

## 2.6.0 — Preview first, portable installation and security hardening

- Added a complete no-details preview: 12 designs, four banner languages, mobile/desktop preview, three sample documents and all 13 template sources.
- Added a double-clickable offline studio and SHA-256 checksum; no runtime dependencies, CDN, account or local server.
- Added a universal four-file installer, copyable embed instructions, offline banner preview and automatic preferences button. Retained the WordPress adapter.
- Fixed executable policy URLs in the widget, inherited translation names, advanced-builder market-based opt-out defaults and custom storage fallback.
- Hardened ZIP paths/limits, preview messages, public distribution allowlisting, CSP and CI permissions/action pins. Added dependency audits, CodeQL and Dependabot configuration; Pages follows a successful main browser run.
- Reworked English/Hebrew READMEs and installation/security documentation. Legal-review status and legal source dates were not advanced.


## 2.5.0

- Add browser-local, editable Hebrew privacy, terms and refund drafts for Israel-only projects.
- Preserve unknown facts; omit refunds when no sales are declared; avoid invented retention periods, blanket cancellation terms or legal approvals.
- Export print-ready HTML/TXT and a review manifest, include drafts in lawyer packets, keep them out of installable plugins.
- Save/resume edits, detect changed facts, confirm destructive regeneration and gate unsupported markets.
- Add pure-engine and three-browser document-flow verification to CI.


## 2.4.0

- Add a shared 12-preset gallery and guided color, radius and font controls.
- Add per-language banner/action copy editing, reset, button shape/size and text-size controls to both download flows.
- Preserve customization in exported runtime and saved guided projects, with legacy project support and contrast checks.
- Explain all 13 toolkit templates and distinguish installed components from implementation prompts.
- Verify plain-text escaping, presets, sizing, saved-state compatibility and browser regressions.


## 2.1.0 — 2026-10-02

- Enforce GPC on restored marketing consent and make Do Not Sell or Share disable marketing directly.
- Make the UK analytics exemption explicitly opt-in in configuration.
- Reject invalid and region-mismatched saved choices; send denied defaults to existing integrations.
- Preserve in-memory settings when storage is unavailable, prefer the page language, and allow escaped, localized descriptions of the actual tracking tools.
- Keep preferences usable in short mobile viewports and improve switch hit areas.
- Validate jurisdiction packs with safe YAML parsing and JSON Schema, including per-framework citations, duplicate keys/IDs, dates, references, inheritance and legal-review provenance.
- Add a profile-based prompt composer with source hashes, inherited packs, conflicts, missing-field errors and explicit legacy drafting scope limits.
- Add synthetic example profiles and reproducible prompts, Hebrew quick start, static live demo and automated Pages publishing.
- Add Node, Python and three-engine browser CI with accessibility checks and synthetic tracker assertions.
- Correct the old Israeli email-marketing law reference and remove the unsupported ten-business-day assertion.

Integration changes: opt-in initialization now calls onChange with denied consent; the UK exemption is disabled by default; source-validation scripts require requirements.txt dependencies. Translation does not expand the legal scope of legacy document templates. Legal review remains pending for all shipped packs.

## 2.2.0

- Client customizer with Hebrew UI, live isolated preview, responsive layouts, presets, colors, contrast guard, font, radius and placement.
- Local ZIP export with themed runnable banner, profile, scope-gated drafts, inherited sources, conflicts and complete toolkit source.
- Required business facts and explicit tracking-tool selections; no business details uploaded.
- Cross-browser download/extraction/runtime/regeneration tests and separate preview consent storage.

## 2.3.0

- Guided four-step client setup with unknown answers, validation and save/resume.
- Uploadable WordPress plugin with private review data excluded, administrator controls and persistent cookie preferences.
- Printable legal-review packet and lawyer guidance throughout delivery; partner and pricing remain unconfigured.
- Real WordPress upload/activation tests plus three-engine guided-flow/download tests.
