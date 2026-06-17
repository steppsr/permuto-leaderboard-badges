# Permuto Leaderboard Badges

A Chrome extension that adds friendly name badges next to known XCH addresses on the [Permuto Perps](https://perps.permuto.capital/) leaderboard.

Works on both **Top Trader** and **Top Market Maker** tables. Badges appear only when the address is visible on the current page (20 rows per page).

![Permuto Perps leaderboard with name badges](docs/screenshot.png)

## Install (developer / unpacked)

1. Clone this repository or download it as a ZIP.
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select this folder.
5. Open [perps.permuto.capital](https://perps.permuto.capital/) and go to the **Leaderboard** tab.

After reloading the extension, refresh any open Permuto tabs once.

## Add a badge

1. Click the extension icon in the Chrome toolbar.
2. Copy a truncated address from the leaderboard (e.g. `xch12e...gkvq`).
3. Enter a display name and click **Add badge**.
4. Paginate to the page where that address appears if it is not in ranks 1–20.

The leaderboard shows addresses as **first 6 characters + `...` + last 4 characters**. Use that exact format in the popup, or paste a full `xch1...` address and the extension will derive the prefix and suffix.

## Manage badges

| Action | How |
|--------|-----|
| Add / update | Popup form |
| Remove | **Remove** on a saved entry |
| Reset built-ins | **Reset defaults** (uses `defaults.js`) |
| Refresh open tabs | **Refresh tabs** |

Badges are stored in `chrome.storage.local` on your machine. They are not synced to any server.

## Project structure

```
permuto-leaderboard-badges/
├── manifest.json      # Extension manifest (Manifest V3)
├── background.js      # Storage seeding and tab refresh
├── content.js         # Leaderboard scanner and badge injection
├── popup.html/js/css  # Badge management UI
├── defaults.js        # Default badge list for "Reset defaults"
├── styles.css         # Badge styles on the Permuto site
└── icons/             # Extension icons
```

## Development

This is a plain JavaScript extension with no build step. Edit files and click **Reload** on `chrome://extensions` to test changes. Refresh open Permuto tabs after reloading.

To ship a new default badge list in the repo, edit `defaults.js`. Users who already have saved badges can click **Reset defaults** to load them.

## Permissions

| Permission | Why |
|------------|-----|
| `storage` | Save badge mappings locally |
| `scripting` | Re-inject the content script after extension reload |
| `https://perps.permuto.capital/*` | Run only on the Permuto Perps site |

## License

Apache License 2.0 — see [LICENSE](LICENSE). Replace the copyright holder in the LICENSE appendix with your name or organization before publishing.
