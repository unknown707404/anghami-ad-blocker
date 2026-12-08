<div align="center">

<img src="icons/icon128.png" width="84" alt="Anghami Ad Blocker icon">

# Anghami Ad Blocker

**A Manifest V3 browser extension that removes ads from the Anghami web player, at the network layer and in the DOM.**

![Manifest V3](https://img.shields.io/badge/Manifest-V3-0d1117?style=flat-square&labelColor=161b22&color=58a6ff)
![Version](https://img.shields.io/badge/version-1.2.3-0d1117?style=flat-square&labelColor=161b22&color=58a6ff)
![Chrome](https://img.shields.io/badge/Chrome%20%C2%B7%20Edge%20%C2%B7%20Brave-supported-0d1117?style=flat-square&labelColor=161b22&color=3fb950)
![Firefox](https://img.shields.io/badge/Firefox%20128%2B-supported-0d1117?style=flat-square&labelColor=161b22&color=3fb950)
![Build](https://img.shields.io/badge/build%20step-none-0d1117?style=flat-square&labelColor=161b22&color=8b949e)

<br>

<img src="docs/popup.png" width="300" alt="Extension popup showing the blocking toggle and per-tab counters">

</div>

## Overview

Anghami Ad Blocker targets a single site, `play.anghami.com`, and blocks ads in three layers so that nothing flashes on screen and playback never stalls:

1. **Network** – static `declarativeNetRequest` rules stop ad requests before they leave the browser.
2. **Style** – a stylesheet injected at `document_start` hides ad containers before first paint.
3. **DOM** – a `MutationObserver` removes ad nodes as the single-page app re-renders them.

One codebase and one manifest run unmodified on Chromium browsers and Firefox. There is no build step and there are no dependencies.

## Features

| Feature | What it does |
| --- | --- |
| **Network blocking** | Ad CDN hosts, ad paths, promo images and ad-modal assets are blocked by declarative rules. |
| **DOM cleanup** | Banners, promo and upgrade cards, leaderboard slots, third-party ad iframes and upsell buttons are removed, along with the wrapper that hosted them so no empty space is left. |
| **Stall-free playback** | Ad modals are dismissed through the player's own close button first, so the player advances to the next track instead of waiting on an ad that was deleted. |
| **Scroll-lock repair** | The `modal-open` class an ad modal leaves on `<body>` is cleared. |
| **Full lyrics** | The lyrics panel is shown without truncation and the unlock prompt is hidden. |
| **Firefox on Linux codec fix** | EC-3/AC-3 streams are reported as unsupported so the player falls back to AAC instead of failing with "No decoders for requested formats". |
| **Popup controls** | On/off toggle, plus per-tab counters for blocked requests and removed elements. |

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        DNR["declarativeNetRequest<br/>rules.json"]
        BG["background.js<br/>per-tab block counter"]
        POP["popup.html / popup.js<br/>toggle and stats"]
    end
    subgraph Page["play.anghami.com"]
        CSS["content.css<br/>hide before paint"]
        CS["content.js<br/>isolated world<br/>MutationObserver"]
        PP["page-patch.js<br/>MAIN world<br/>codec capability patch"]
    end
    DNR -- "rule matched" --> BG
    POP -- "getBlockedCount" --> BG
    POP -- "toggle / getContentStats" --> CS
    CS <-- "enabled flag" --> ST[("storage.local")]
    POP <--> ST
```

| File | Role |
| --- | --- |
| `manifest.json` | Single MV3 manifest. Declares both `background.service_worker` (Chromium) and `background.scripts` (Firefox), and the `gecko` settings block. |
| `rules.json` | Static declarativeNetRequest ruleset. |
| `content.css` | Hides known ad selectors instantly and applies the lyrics styles. |
| `content.js` | Removes ad nodes, clicks the native close button, tracks the removal count, and answers popup messages. |
| `page-patch.js` | Runs in the page's own JavaScript context before the player boots. Wraps `canPlayType`, `MediaSource.isTypeSupported` and `mediaCapabilities.decodingInfo`. |
| `background.js` | Counts matched rules per tab and resets the count on navigation. |
| `popup.html`, `popup.js` | Toggle, status and counters. |

### Design notes

- **Close, then remove.** Deleting an ad modal alone leaves the player believing an ad is still running. The content script clicks the player's own close control, hides the modal with CSS, and force-removes it only after a 400 ms grace period.
- **Idempotent removal.** Removed nodes are marked with a data attribute so that a framework re-insert is not counted twice.
- **Two script worlds.** DOM work stays in the isolated world. Only the codec patch runs in `MAIN`, because it has to replace functions that the page itself calls.

## Installation

### Chrome, Edge, Brave

1. Clone the repository.
   ```sh
   git clone https://github.com/unknown707404/anghami-ad-blocker.git
   ```
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the cloned folder.

### Firefox

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and select `manifest.json`.
3. Open `about:addons` → **Anghami Ad Blocker** → **Permissions** and enable **Access your data for play.anghami.com**.

> Firefox treats MV3 host permissions as optional. Without step 3 the content script does not run, although network-level blocking still works.

Temporary add-ons are removed when Firefox closes. For a permanent install, zip the folder contents and sign the package on [addons.mozilla.org](https://addons.mozilla.org); the manifest already includes the required `browser_specific_settings.gecko` block.

## Usage

Open `play.anghami.com` and play music. The toolbar popup shows whether blocking is active, lets you switch it off, and reports two counters for the current tab.

The **Network blocked** counter relies on `declarativeNetRequest.onRuleMatchedDebug`, which browsers only fire for unpacked extensions. In a packaged build the rules still block, but that counter stays at zero.

## What gets blocked

- Requests to `anghnewads.anghcdn.co` and `anghcdn.co/ads/`
- "PlusFeatures" promo images and their containers
- Native ad banners, ad modals, video ad containers and leaderboard slots
- Promo, offer and upgrade banners and cards
- Third-party ad iframes (DoubleClick, Google Syndication, IMA SDK)
- "Remove Ads" upsell buttons

## Permissions

| Permission | Reason |
| --- | --- |
| `declarativeNetRequest`, `declarativeNetRequestFeedback` | Apply the block rules and count matches. |
| `storage` | Remember the on/off state. |
| Host access to `play.anghami.com` and related hosts | Inject the content scripts and scope the rules. |

The extension collects no data and makes no network requests of its own.

## Project structure

```
anghami-ad-blocker/
├── manifest.json
├── rules.json
├── background.js
├── content.js
├── content.css
├── page-patch.js
├── popup.html
├── popup.js
├── icons/
└── docs/
```

## Disclaimer

This is an independent project. It is not affiliated with, endorsed by, or connected to Anghami. Selectors and rules follow the site's current markup and may need updating when the site changes.
