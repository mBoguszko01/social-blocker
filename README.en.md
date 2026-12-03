# Page Blocker

[Polski](README.md)

Page Blocker is a Chrome extension that helps limit access to selected websites and observe browsing habits. Data is stored locally in the browser.

## Installation

1. Download or clone this repository.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Select **Load unpacked** and choose the project directory containing `manifest.json`.
4. After changing files, reload the extension and refresh any open tabs on the tracked sites.

## Features

- Block Facebook, Instagram, YouTube, X, and custom domains. Individual entries can be enabled or disabled in settings.
- Daily counts of blocks and unblocked visits, plus approximate time spent on tracked sites. The popup displays today's totals; the dashboard offers 7- and 30-day history.
- Count detected YouTube Shorts, Facebook and Instagram reels, and videos in X posts after at least 3 seconds of playback in a visible tab. Detection is approximate and depends on each site's interface.
- A break reminder after approximately 10 minutes of continuous playback of detected content; the dismiss button becomes available after 5 seconds.
- An optional password for disabling blocking and five light color palettes.

Open the dashboard from the popup and settings from the dashboard. Default sites remain in the list; custom domains can be added and removed. Blocking a domain includes its subdomains.

## Data and limitations

Time tracking is approximate: it measures the active tab in the focused window and accounts for user inactivity. History cannot recover data from before a feature was enabled. The password is stored as a PBKDF2-SHA-256 result with a random salt; it can be changed or disabled in settings without the old password. The extension can also be disabled or removed in Chrome, so it is a self-control aid, not protection against the browser's administrator. Removing the extension deletes its local data.

The extension uses tab, local storage, idle detection and alarm permissions, as well as website access for blocking and measurement. It runs in Chrome as a Manifest V3 extension.
