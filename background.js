importScripts("defaults.js");

const PERMUTO_HOST = "https://perps.permuto.capital/*";

async function seedAddressesIfEmpty() {
  const { addresses } = await chrome.storage.local.get("addresses");
  if (!addresses || addresses.length === 0) {
    await chrome.storage.local.set({ addresses: DEFAULT_ADDRESSES });
  }
}

async function injectIntoTab(tabId) {
  await chrome.scripting.insertCSS({
    target: { tabId },
    files: ["styles.css"],
  });
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"],
  });
  try {
    await chrome.tabs.sendMessage(tabId, { type: "REFRESH_BADGES" });
  } catch {
    // Content script may still be initializing.
  }
}

async function refreshOpenTabs() {
  const tabs = await chrome.tabs.query({ url: PERMUTO_HOST });

  for (const tab of tabs) {
    if (!tab.id) continue;

    try {
      await chrome.tabs.sendMessage(tab.id, { type: "REFRESH_BADGES" });
    } catch {
      try {
        await injectIntoTab(tab.id);
      } catch (error) {
        console.warn("Permuto badges: unable to refresh tab", tab.id, error);
      }
    }
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await seedAddressesIfEmpty();
  await refreshOpenTabs();
});

chrome.runtime.onStartup.addListener(seedAddressesIfEmpty);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.addresses) {
    refreshOpenTabs();
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "ENSURE_SEEDED") {
    seedAddressesIfEmpty().then(() => sendResponse({ ok: true }));
    return true;
  }

  if (message.type === "BROADCAST_REFRESH") {
    refreshOpenTabs().then(() => sendResponse({ ok: true }));
    return true;
  }
});
