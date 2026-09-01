/**
 * Anghami Ad Blocker — Page-world patch
 *
 * Runs in the page's own JS context (world: MAIN), before Anghami's player
 * boots. Firefox on Linux has no EC-3 (Dolby Digital Plus) decoder, but the
 * player may still pick an EC-3 stream and fail with "Cannot play media.
 * No decoders for requested formats". Reporting EC-3/AC-3 as unsupported
 * forces the player to fall back to AAC, which always plays.
 */

(function () {
  "use strict";

  var UNSUPPORTED = /ec-?3|ac-?3|dolby|atmos/i;

  var origCanPlayType = HTMLMediaElement.prototype.canPlayType;
  HTMLMediaElement.prototype.canPlayType = function (type) {
    if (type && UNSUPPORTED.test(type)) return "";
    return origCanPlayType.call(this, type);
  };

  if (window.MediaSource && MediaSource.isTypeSupported) {
    var origIsTypeSupported = MediaSource.isTypeSupported.bind(MediaSource);
    MediaSource.isTypeSupported = function (type) {
      if (type && UNSUPPORTED.test(type)) return false;
      return origIsTypeSupported(type);
    };
  }

  if (
    navigator.mediaCapabilities &&
    navigator.mediaCapabilities.decodingInfo
  ) {
    var origDecodingInfo = navigator.mediaCapabilities.decodingInfo.bind(
      navigator.mediaCapabilities
    );
    navigator.mediaCapabilities.decodingInfo = function (config) {
      try {
        var codec =
          (config && config.audio && config.audio.contentType) || "";
        if (UNSUPPORTED.test(codec)) {
          return Promise.resolve({
            supported: false,
            smooth: false,
            powerEfficient: false,
          });
        }
      } catch (_) {}
      return origDecodingInfo(config);
    };
  }
})();
