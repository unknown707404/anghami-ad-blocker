# Anghami Ad Blocker

Blocks ads on play.anghami.com — network requests (declarativeNetRequest), ad DOM
elements (banners, promo modals, upsell buttons), and unlocks full lyrics.

Works on **Chrome** (and Chromium browsers) and **Firefox** from the same code —
one manifest, no build step.

## Install in Chrome / Edge / Brave

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked** and select this folder

## Install in Firefox (temporary, for testing)

1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on…**
3. Select the `manifest.json` file in this folder

> **Important (Firefox only):** Firefox treats MV3 host permissions as optional.
> After loading, open `about:addons` → **Anghami Ad Blocker** → **Permissions**
> tab and enable **Access your data for play.anghami.com** — otherwise the
> content script (DOM ad removal) won't run. Network-level blocking works
> either way.

Temporary add-ons are removed when Firefox closes. For a permanent install,
zip the folder contents and sign it on https://addons.mozilla.org (the manifest
already includes the required `browser_specific_settings.gecko` block), or use
Firefox Developer Edition with `xpinstall.signatures.required = false`.

## What gets blocked

- `anghnewads.anghcdn.co` and `anghcdn.co/ads/` requests (banner images like
  `#native-ad-banner`, audio/video ads)
- "PlusFeatures" promo images and their wrapper containers
- Promo/upgrade banners, ad modals, leaderboard ads, third-party ad iframes
- "Remove Ads" upsell buttons
