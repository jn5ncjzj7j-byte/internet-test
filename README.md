# Internet Test

A free, responsive browser-based internet speed test. No account, app install, or API key required.
https://jn5ncjzj7j-byte.github.io/internet-test/

## Features

- Download and upload speed measurements using Cloudflare's public speed-test endpoints
- Ping and jitter measurements using repeated latency samples
- Live download and upload graph fed by streaming download chunks and upload progress events
- Quick, Standard, and Precision test profiles with different sample sizes
- Stop/cancel control for an in-progress test
- Two speed display choices: bits (Mbps) and bytes (MB/s)
- Connection-quality estimates for gaming, video calls, and streaming
- Unlimited local results history stored in IndexedDB, with 20 results per page
- Export the currently displayed history page as CSV
- Shareable result cards through the device share sheet, plus PNG image export
- Connection information when the browser exposes it
- Responsive layout for phones, tablets, and desktops
- Reduced-motion support

## Results history and privacy

Test history is stored in IndexedDB on the current device, not uploaded to this project or synced between devices. The interface loads 20 records at a time using a database cursor, so it does not render the entire archive at once. Existing history from the previous local-storage format is migrated the first time the database opens. Clearing browser site data or using a private browsing session may remove saved results. Share cards and CSV exports are generated locally. CSV export includes the currently displayed page.

## History pagination

History has no fixed 50-result cap. The interface loads 20 records per page and provides first, previous, next, and last-page controls. Only the current page is rendered and exported, reducing memory use even when the archive grows very large.

## Test profiles

- **Quick:** fewer latency samples and smaller transfers for a faster estimate.
- **Standard:** balanced sample count and transfer sizes for everyday testing.
- **Precision:** larger transfers and more latency samples; uses more data and takes longer.

## Speed units

All measurements are calculated internally in megabits per second (Mbps). The display selector has only two choices: bits per second (shown as Mbps) and bytes per second (shown as MB/s). One byte contains eight bits, so MB/s is one eighth of Mbps.

## Run locally

Open `index.html` in a modern browser, or serve the folder with a static web server:

```sh
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Test technology

The test uses Cloudflare's public speed-test endpoints:

- `https://speed.cloudflare.com/__down`
- `https://speed.cloudflare.com/__up`

The browser needs an internet connection and permission to reach those endpoints. Results are estimates and can vary with Wi-Fi signal, device performance, browser limitations, network congestion, and routing. Upload progress is reported by the browser's XMLHttpRequest upload events.

## Notes

- Precision mode transfers substantially more data. Be mindful of mobile-data limits.
- Close bandwidth-heavy apps and downloads for more representative results.
- Some browsers do not expose connection type or effective network information; those fields will show as unavailable.
- Quality ratings are practical estimates based on speed, ping, and jitter. They are not guarantees of performance for a particular game, meeting app, or streaming service.
- This is a browser-based estimate, not a replacement for measurements from your internet provider.

## Project status

**Current release:** responsive speed test, streaming live graph, selectable test profiles, cancellation, ping/jitter, download/upload testing, unit conversion, quality ratings, local history, CSV export, shareable PNG cards, connection details, and summary view.
