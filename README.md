# Internet Test

A free, responsive browser-based internet speed test. No account, app install, or API key required.

## Features

- Download and upload speed measurements using Cloudflare's public speed-test endpoints
- Ping and jitter measurements using repeated latency samples
- Live download and upload graph fed by streaming download chunks and upload progress events
- Quick, Standard, and Precision test profiles with different sample sizes
- Stop/cancel control for an in-progress test
- Speed display units: Mbps, MB/s, Kbps, and KB/s
- Connection-quality estimates for gaming, video calls, and streaming
- Automatic local results history with up to 50 saved tests
- Export history as CSV
- Shareable result cards through the device share sheet, plus PNG image export
- Connection information when the browser exposes it
- Responsive layout for phones, tablets, and desktops
- Reduced-motion support

## Results history and privacy

Test history is stored in the browser's local storage on the current device. It is not uploaded to this project or synced between devices. Clearing browser site data or using a private browsing session may remove saved results. The share card is generated locally from the selected result. CSV export is also generated locally.

## Test profiles

- **Quick:** fewer latency samples and smaller transfers for a faster estimate.
- **Standard:** balanced sample count and transfer sizes for everyday testing.
- **Precision:** larger transfers and more latency samples; uses more data and takes longer.

## Speed units

All measurements are calculated internally in megabits per second (Mbps). The display selector converts the same result into Mbps, megabytes per second (MB/s), kilobits per second (Kbps), or kilobytes per second (KB/s). One byte contains eight bits, so MB/s is one eighth of Mbps.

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
