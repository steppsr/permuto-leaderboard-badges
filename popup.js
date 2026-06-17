const addressInput = document.getElementById("address-input");
const nameInput = document.getElementById("name-input");
const addForm = document.getElementById("add-form");
const addressList = document.getElementById("address-list");
const emptyState = document.getElementById("empty-state");
const formMessage = document.getElementById("form-message");
const statusLine = document.getElementById("status-line");
const resetBtn = document.getElementById("reset-btn");
const refreshBtn = document.getElementById("refresh-btn");

function parseAddressInput(input) {
  const normalized = input.trim().replace(/\u2026/g, "...").replace(/\s+/g, "");

  const truncated = normalized.match(/^(xch1[a-z0-9]+)\.\.\.([a-z0-9]+)$/i);
  if (truncated) {
    return { prefix: truncated[1].toLowerCase(), suffix: truncated[2].toLowerCase() };
  }

  if (/^xch1[a-z0-9]{20,}$/i.test(normalized)) {
    return {
      prefix: normalized.slice(0, 6).toLowerCase(),
      suffix: normalized.slice(-4).toLowerCase(),
    };
  }

  return null;
}

async function notifyTabs() {
  try {
    await chrome.runtime.sendMessage({ type: "BROADCAST_REFRESH" });
  } catch {
    // Popup may close before the response returns; background still refreshes tabs.
  }
}

function formatAddress(entry) {
  return `${entry.prefix}...${entry.suffix}`;
}

function showMessage(text, type) {
  formMessage.textContent = text;
  formMessage.className = `form-message ${type}`;
  formMessage.hidden = false;
}

function clearMessage() {
  formMessage.hidden = true;
  formMessage.textContent = "";
}

function updateStatus(addresses) {
  statusLine.textContent = `${addresses.length} badge${addresses.length === 1 ? "" : "s"} saved`;
}

async function getAddresses() {
  const { addresses } = await chrome.storage.local.get("addresses");
  return Array.isArray(addresses) ? addresses : [];
}

async function saveAddresses(addresses) {
  await chrome.storage.local.set({ addresses });
}

function renderAddresses(addresses) {
  addressList.innerHTML = "";
  updateStatus(addresses);

  if (addresses.length === 0) {
    emptyState.hidden = false;
    emptyState.textContent = "No badges yet. Add one above.";
    return;
  }

  emptyState.hidden = true;

  for (const entry of addresses) {
    const item = document.createElement("li");
    item.className = "address-item";

    const meta = document.createElement("div");
    meta.className = "address-meta";

    const addressText = document.createElement("div");
    addressText.className = "address-text";
    addressText.textContent = formatAddress(entry);

    const badge = document.createElement("span");
    badge.className = "badge-preview";
    badge.textContent = entry.name;

    meta.append(addressText, badge);

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn btn-danger";
    deleteBtn.textContent = "Remove";
    deleteBtn.addEventListener("click", async () => {
      const current = await getAddresses();
      const next = current.filter((item) => item.id !== entry.id);
      await saveAddresses(next);
      await notifyTabs();
      renderAddresses(next);
    });

    item.append(meta, deleteBtn);
    addressList.appendChild(item);
  }
}

addForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage();

  const parsed = parseAddressInput(addressInput.value);
  const name = nameInput.value.trim();

  if (!parsed) {
    showMessage(
      "Use the truncated address from the leaderboard (e.g. xch1d2...wd4p) or paste the full xch1 address.",
      "error"
    );
    return;
  }

  if (!name) {
    showMessage("Enter a display name.", "error");
    return;
  }

  try {
    const addresses = await getAddresses();
    const duplicate = addresses.find(
      (entry) => entry.prefix === parsed.prefix && entry.suffix === parsed.suffix
    );

    if (duplicate) {
      duplicate.name = name;
      await saveAddresses(addresses);
      await notifyTabs();
      showMessage(`Updated badge for ${formatAddress(duplicate)}.`, "success");
    } else {
      addresses.push({
        id: crypto.randomUUID(),
        prefix: parsed.prefix,
        suffix: parsed.suffix,
        name,
      });
      await saveAddresses(addresses);
      await notifyTabs();
      showMessage(`Added badge for ${parsed.prefix}...${parsed.suffix}.`, "success");
    }

    addressInput.value = "";
    nameInput.value = "";
    renderAddresses(await getAddresses());
  } catch (error) {
    showMessage(`Could not save badge: ${error.message}`, "error");
  }
});

resetBtn.addEventListener("click", async () => {
  if (!confirm("Reset all badges to the built-in defaults?")) return;

  try {
    await saveAddresses(DEFAULT_ADDRESSES.map((entry) => ({ ...entry })));
    await notifyTabs();
    clearMessage();
    renderAddresses(await getAddresses());
    showMessage("Restored default badges.", "success");
  } catch (error) {
    showMessage(`Could not reset badges: ${error.message}`, "error");
  }
});

refreshBtn.addEventListener("click", async () => {
  clearMessage();

  try {
    await notifyTabs();
    showMessage("Refreshed open Permuto tabs.", "success");
  } catch (error) {
    showMessage(`Could not refresh tabs: ${error.message}`, "error");
  }
});

async function ensureSeeded() {
  const addresses = await getAddresses();
  if (addresses.length === 0) {
    await saveAddresses(DEFAULT_ADDRESSES.map((entry) => ({ ...entry })));
  }
}

async function initPopup() {
  emptyState.hidden = false;
  emptyState.textContent = "Loading saved badges...";
  statusLine.textContent = "Loading...";

  try {
    if (typeof DEFAULT_ADDRESSES === "undefined") {
      throw new Error("defaults.js did not load");
    }

    await ensureSeeded();
    renderAddresses(await getAddresses());
  } catch (error) {
    console.error("Permuto badges popup failed to init:", error);
    statusLine.textContent = "Load failed";
    emptyState.hidden = false;
    emptyState.textContent = `Could not load badges: ${error.message}`;
    showMessage("Reload the extension at chrome://extensions and try again.", "error");
  }
}

initPopup();
