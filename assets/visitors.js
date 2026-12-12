// Company-level website visitor tracking (Apollo) for yourpartyporch.com.
//
// Apollo matches a visit's IP address to a company (never a person, name or email) so we can see
// which businesses (for example, companies planning employee events) looked at the site. Disclosed in /privacy.html under "Which companies visit".
// It never runs when the browser sends Global Privacy Control or Do Not Track, and never on a URL
// that carries a session id, token or code. Only public marketing pages include this file: never the
// waivers, staff pages, customer guides or Apps Script pages.
(() => {
  "use strict";

  const APP_ID = "6b1b16d63853760018dd9220";
  const TRACKER = "https://assets.apollo.io/micro/website-tracker/tracker.iife.js";

  const optedOut = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1" || window.doNotTrack === "1";
  const privateUrl = /(^|[?&#])(session_id|token|access_token|code|key)=/i.test(location.search + location.hash);
  const privatePath = /^\/(customer|staff|docs)(\/|$)|waiver/i.test(location.pathname);
  if (optedOut || privateUrl || privatePath || window.__visitorTrackerLoaded) return;
  window.__visitorTrackerLoaded = true;

  const script = document.createElement("script");
  script.async = true;
  script.src = TRACKER + "?nocache=" + Math.random().toString(36).slice(2, 9);
  script.onload = () => {
    if (window.trackingFunctions && typeof window.trackingFunctions.onLoad === "function") {
      window.trackingFunctions.onLoad({ appId: APP_ID });
    }
  };
  document.head.appendChild(script);
})();
