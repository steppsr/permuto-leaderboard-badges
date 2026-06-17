(function () {
  "use strict";

  const ADDRESS_PATTERN = /^xch1[a-z0-9]+\.\.\.[a-z0-9]+$/i;
  const BADGE_ATTR = "data-permuto-badge";

  const BADGE_COLORS = [
    { bg: "rgba(99, 102, 241, 0.2)", border: "rgba(129, 140, 248, 0.5)", text: "#a5b4fc" },
    { bg: "rgba(16, 185, 129, 0.2)", border: "rgba(52, 211, 153, 0.5)", text: "#6ee7b7" },
    { bg: "rgba(245, 158, 11, 0.2)", border: "rgba(251, 191, 36, 0.5)", text: "#fcd34d" },
    { bg: "rgba(236, 72, 153, 0.2)", border: "rgba(244, 114, 182, 0.5)", text: "#f9a8d4" },
    { bg: "rgba(6, 182, 212, 0.2)", border: "rgba(34, 211, 238, 0.5)", text: "#67e8f9" },
    { bg: "rgba(168, 85, 247, 0.2)", border: "rgba(192, 132, 252, 0.5)", text: "#d8b4fe" },
  ];

  function isExtensionContextValid() {
    try {
      return Boolean(chrome.runtime?.id);
    } catch {
      return false;
    }
  }

  function shouldReinitialize(existing) {
    if (!existing) return true;
    if (!isExtensionContextValid()) return true;
    return existing.runtimeId !== chrome.runtime.id;
  }

  function normalizeAddressText(text) {
    return text.trim().replace(/\u2026/g, "...").replace(/\s+/g, "").toLowerCase();
  }

  function parseTruncatedAddress(text) {
    const normalized = normalizeAddressText(text);
    const match = normalized.match(/^(xch1[a-z0-9]+)\.\.\.([a-z0-9]+)$/);
    if (!match) return null;
    return { prefix: match[1], suffix: match[2] };
  }

  function createExtension() {
    let knownAddresses = [];
    const colorCache = new Map();
    let observerStarted = false;
    const runtimeId = chrome.runtime.id;

    function findKnownAddress(text) {
      const parsed = parseTruncatedAddress(text);
      if (!parsed) return null;

      return knownAddresses.find(
        (entry) =>
          entry.prefix.toLowerCase() === parsed.prefix &&
          entry.suffix.toLowerCase() === parsed.suffix
      );
    }

    function colorForName(name) {
      if (colorCache.has(name)) return colorCache.get(name);

      let hash = 0;
      for (let i = 0; i < name.length; i++) {
        hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
      }

      const colors = BADGE_COLORS[hash % BADGE_COLORS.length];
      colorCache.set(name, colors);
      return colors;
    }

    function createBadge(name) {
      const badge = document.createElement("span");
      badge.className = "permuto-name-badge";
      badge.textContent = name;
      badge.title = name;

      const colors = colorForName(name);
      badge.style.setProperty("--badge-bg", colors.bg);
      badge.style.setProperty("--badge-border", colors.border);
      badge.style.setProperty("--badge-text", colors.text);

      return badge;
    }

    function decorateAddressSpan(span) {
      if (!(span instanceof HTMLSpanElement)) return;

      const text = span.textContent.trim();
      if (!ADDRESS_PATTERN.test(text)) return;

      const known = findKnownAddress(text);
      const container = span.parentElement;
      if (!container) return;

      const existingBadge = container.querySelector(".permuto-name-badge");

      if (!known) {
        span.removeAttribute(BADGE_ATTR);
        existingBadge?.remove();
        return;
      }

      if (span.getAttribute(BADGE_ATTR) === known.name && existingBadge) return;

      span.setAttribute(BADGE_ATTR, known.name);
      if (existingBadge) {
        existingBadge.textContent = known.name;
        existingBadge.title = known.name;
        const colors = colorForName(known.name);
        existingBadge.style.setProperty("--badge-bg", colors.bg);
        existingBadge.style.setProperty("--badge-border", colors.border);
        existingBadge.style.setProperty("--badge-text", colors.text);
        return;
      }

      container.appendChild(createBadge(known.name));
    }

    function collectAddressSpans() {
      const candidates = new Set();

      document.querySelectorAll("tbody td:nth-child(2) span.font-mono").forEach((span) => {
        candidates.add(span);
      });

      document.querySelectorAll("span.font-mono.text-xs").forEach((span) => {
        candidates.add(span);
      });

      document.querySelectorAll("span").forEach((span) => {
        if (ADDRESS_PATTERN.test(span.textContent.trim())) {
          candidates.add(span);
        }
      });

      return candidates;
    }

    function scanLeaderboard() {
      if (!isExtensionContextValid()) return;

      for (const span of collectAddressSpans()) {
        decorateAddressSpan(span);
      }
    }

    function clearBadges() {
      document.querySelectorAll(".permuto-name-badge").forEach((badge) => badge.remove());
      document
        .querySelectorAll(`[${BADGE_ATTR}]`)
        .forEach((span) => span.removeAttribute(BADGE_ATTR));
    }

    function refreshBadges() {
      clearBadges();
      scanLeaderboard();
    }

    function scheduleScan() {
      requestAnimationFrame(() => {
        scanLeaderboard();
      });
    }

    function startObserver() {
      if (observerStarted) return;
      observerStarted = true;

      let scheduled = false;
      const observer = new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
          scheduled = false;
          scanLeaderboard();
        });
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true,
      });

      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          scheduleScan();
        }
      });

      document.addEventListener(
        "click",
        (event) => {
          const button = event.target.closest("button");
          if (!button) return;

          const label = button.textContent.trim();
          if (label === "Next" || label === "Previous") {
            setTimeout(scanLeaderboard, 50);
            setTimeout(scanLeaderboard, 300);
          }
        },
        true
      );
    }

    async function loadAddresses() {
      const { addresses } = await chrome.storage.local.get("addresses");
      if (!addresses || addresses.length === 0) {
        try {
          await chrome.runtime.sendMessage({ type: "ENSURE_SEEDED" });
        } catch {
          // Background may be unavailable briefly after extension reload.
        }
        const seeded = await chrome.storage.local.get("addresses");
        knownAddresses = seeded.addresses || [];
      } else {
        knownAddresses = addresses;
      }
    }

    async function refresh() {
      if (!isExtensionContextValid()) return;
      await loadAddresses();
      colorCache.clear();
      refreshBadges();
    }

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes.addresses) return;
      knownAddresses = changes.addresses.newValue || [];
      colorCache.clear();
      refreshBadges();
    });

    chrome.runtime.onMessage.addListener((message) => {
      if (message.type === "REFRESH_BADGES") {
        refresh();
      }
    });

    return {
      runtimeId,
      async init() {
        await loadAddresses();
        scanLeaderboard();
        startObserver();
      },
      refresh,
      scanLeaderboard,
    };
  }

  const existing = globalThis.__permutoBadgeExtension;

  if (!shouldReinitialize(existing)) {
    existing.refresh();
    return;
  }

  const extension = createExtension();
  globalThis.__permutoBadgeExtension = extension;
  extension.init();
})();
