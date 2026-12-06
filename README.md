# Internet Test

A free, responsive browser-based internet speed test. No account, app install, or API key required.

## Features

- Download and upload speed measurements using Cloudflare's public speed-test endpoints
- Ping and jitter measurements
- Live speed meter, progress indicator, and real-time download/upload graph
- Speed display units: Mbps, MB/s, Kbps, and KB/s
- Connection-quality ratings for overall connection, gaming, video calls, and streaming
- Automatic local results history with up to 30 saved tests
- Shareable result cards through the device share sheet, plus PNG image export
- Connection information when the browser exposes it
- Responsive layout for phones, tablets, and desktops
- Reduced-motion support

## Results history and privacy

Test history is stored in the browser's local storage on the current device. It is not uploaded to this project or synced between devices. Clearing browser site data or using a private browsing session may remove saved results. The share card is generated locally from the selected result.

## Speed units

All measurements are calculated internally in megabits per second (Mbps). The display selector converts the same result into Mbps, megabytes per second (MB/s), kilobits per second (Kbps), or kilobytes per second (KB/s). Remember that bytes are eight bits, so MB/s values are one eighth of Mbps values.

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

The browser needs an internet connection and permission to reach those endpoints. Results are estimates and can vary with Wi-Fi signal, device performance, browser limitations, network congestion, and routing.

## Notes

- The test transfers data. Be mindful of mobile-data limits.
- Close bandwidth-heavy apps and downloads for more representative results.
- Some browsers do not expose connection type or effective network information; those fields will show as unavailable.
- Quality ratings are practical estimates based on speed, ping, and jitter. They are not guarantees of performance for a particular game, meeting app, or streaming service.
- This is a browser-based estimate, not a replacement for measurements from your internet provider.

## Project status

**Current release:** responsive speed test, ping/jitter, download/upload testing, unit conversion, live graph, quality ratings, local result history, shareable PNG cards, connection details, and summary view.
