/**
 * Anghami Ad Blocker — Content Script
 *
 * Actively removes ad DOM elements, tracks count,
 * and responds to popup messages for stats and toggle.
 */

(function () {
  "use strict";

  const STORAGE_KEY = "anghamiAdBlockerEnabled";

  let enabled = true;
  let removedCount = 0;
  let observer = null;

  // Selectors matching known Anghami and third-party ad elements.
  // Keep in sync with content.css (CSS hides instantly, JS removes permanently).
  const AD_SELECTORS = [
    // Anghami native ad banner
    "#native-ad-banner",
    "img[src*='anghnewads.anghcdn.co']",
    "img[src*='PlusFeatures']",
    // Anghami custom ad components
    "anghami-ads",
    "anghami-ads-modal",
    "[class*='anghami-ad']",
    "[id*='anghami-ad']",
    // Native DFP ad modal (exact structure from DevTools inspector)
    "ngb-modal-window.native-dfp-ad-modal-holder",
    "[class*='native-dfp-ad']",
    "#native-ad-container",
    "#native-ad-video-container",
    "#native-ad-remove-ad-button",
    "#native-ad-close-ad-button",
    "#native-ads-video-details",
    // Promo / upgrade banners
    "[class*='promo-banner']",
    "[class*='promo-card']",
    "[class*='upgrade-banner']",
    "[class*='upgrade-card']",
    "[class*='plus-promo']",
    "[class*='offer-banner']",
    "[id*='promo-banner']",
    "[id*='upgrade-banner']",
    // Player leaderboard ad
    ".player-leaderboard",
    "[class*='player-leaderboard']",
    // Native ad video
    "#native-ad-video",
    "[id*='native-ad']",
    "[class*='native-ad']",
    // Third-party iframes
    "iframe[src*='doubleclick']",
    "iframe[src*='googlesyndication']",
    "iframe[src*='imasdk']",
    "iframe[name*='google_ads']",
    "iframe[src*='googlead']",
    // Generic ad containers
    "[class*='ad-container']",
    "[class*='ad-wrapper']",
    "[class*='ad-slot']",
    "[class*='ad-banner']",
    "[class*='ad-overlay']",
    "[class*='ad-placement']",
    "[id*='ad-container']",
    "[id*='ad-slot']",
    "[id*='ad-banner']",
    // Data-attribute ad markers
    "[data-ad-slot]",
    "[data-ad-unit]",
    "[data-adunit]",
    // Leaderboard / banner
    "[class*='leaderboard-ad']",
    "[class*='banner-ad']",
    "[id*='leaderboard-ad']",
    "[id*='banner-ad']",
    "ngb-modal-window",
    "ngb-modal-backdrop",
    ".modal-backdrop",
    ".modal-backdrop.show",
    ".modal.d-block",
    "[class*='ad-modal']",
    "[class*='fp-ad']",
    "[class*='promo-modal']",
    "[class*='native-ad-modal']",
    "[class*='modal-backdrop']",
    "[class*='modal-window']",
  ];

  // Ad images whose surrounding container (link / banner wrapper) should be
  // removed along with the image itself, so no empty space is left behind.
  const AD_IMAGE_SELECTORS = [
    "#native-ad-banner",
    "img[src*='anghnewads.anghcdn.co']",
    "img[src*='anghcdn.co/1/PlusFeatures']",
    "img[src*='PlusFeatures']",
  ];

  // Buttons that dismiss the ad through Anghami's own handler. Clicking them
  // (instead of only deleting the modal) advances the player's ad state so
  // the next song starts — deleting alone leaves playback stalled "in an ad".
  const AD_CLOSE_SELECTORS = [
    "#native-ad-close-ad-button",
    "[id*='close-ad-button']",
    "[id*='skip-ad']",
    "[class*='skip-ad']",
    "[class*='ad-skip']",
  ];

  // Attribute used to mark already-removed nodes (avoids double-counting
  // if a node is re-inserted into the DOM by Angular before removal lands).
  const MARKED = "data-anghami-ad-removed";
  const CLICKED = "data-anghami-ad-closed";

  function clickAdCloseButtons() {
    for (const selector of AD_CLOSE_SELECTORS) {
      try {
        document.querySelectorAll(selector).forEach((btn) => {
          if (!btn.hasAttribute(CLICKED)) {
            btn.setAttribute(CLICKED, "1");
            try {
              btn.click();
            } catch (_) {}
          }
        });
      } catch (_) {}
    }
  }

  // Parts of the ad modal get a grace period before forced removal, giving
  // Angular time to tear the modal down itself after the close-click above.
  // CSS hides them instantly meanwhile, so nothing is ever visible.
  function isModalPart(el) {
    try {
      return el.matches(
        "ngb-modal-window, ngb-modal-backdrop, anghami-ads-modal," +
          " [class*='modal'], [class*='native-dfp-ad']," +
          " [id*='native-ad'], [class*='native-ad']"
      );
    } catch (_) {
      return false;
    }
  }

  function deferredRemove(el) {
    setTimeout(() => {
      if (el.isConnected) el.remove();
    }, 400);
  }

  // For a banner image, climb to the outermost wrapper that exists only to
  // host the ad (anchor link or a dedicated banner/ad container).
  function adContainerFor(el) {
    const wrapper = el.closest(
      "a, [class*='native-ad'], [id*='native-ad'], [class*='ad-banner'], [class*='banner-ad']"
    );
    return wrapper || el;
  }

  function removeAds() {
    if (!enabled) return;

    // First, dismiss any active ad through Anghami's own close handler.
    clickAdCloseButtons();

    for (const selector of AD_IMAGE_SELECTORS) {
      try {
        document.querySelectorAll(selector).forEach((el) => {
          const target = adContainerFor(el);
          if (!target.hasAttribute(MARKED)) {
            target.setAttribute(MARKED, "1");
            removedCount++;
            if (isModalPart(target)) {
              deferredRemove(target);
            } else {
              target.remove();
            }
          }
        });
      } catch (_) {
        // Malformed selector in edge cases — skip silently
      }
    }

    for (const selector of AD_SELECTORS) {
      try {
        document.querySelectorAll(selector).forEach((el) => {
          if (!el.hasAttribute(MARKED)) {
            el.setAttribute(MARKED, "1");
            removedCount++;
            if (isModalPart(el)) {
              deferredRemove(el);
            } else {
              el.remove();
            }
          }
        });
      } catch (_) {
        // Malformed selector in edge cases — skip silently
      }
    }

    // Ad modals add .modal-open to <body>, locking scroll — undo it.
    if (document.body && document.body.classList.contains("modal-open")) {
      document.body.classList.remove("modal-open");
    }
  }

  function startObserver() {
    if (observer) return;
    observer = new MutationObserver(removeAds);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
  }

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  // ── Initialise ──────────────────────────────────────────────────────────────

  chrome.storage.local.get([STORAGE_KEY], (result) => {
    enabled = result[STORAGE_KEY] !== false;
    if (enabled) {
      removeAds();
      startObserver();
    }
  });

  // ── Message handler (popup ↔ content script) ────────────────────────────────

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === "getContentStats") {
      sendResponse({ removed: removedCount });
      return true;
    }

    if (message.type === "toggle") {
      enabled = message.enabled;
      if (enabled) {
        removeAds();
        startObserver();
      } else {
        stopObserver();
      }
      sendResponse({ ok: true });
      return true;
    }
  });
})();
