# Internet Test

A free, responsive browser-based internet speed test. No account, app install, or API key required.

## Features

- Download and upload speed measurements
- Ping and jitter measurements
- Live speed meter and progress indicator
- Connection information when the browser exposes it
- Latest test summary
- Responsive layout for phones, tablets, and desktops
- Reduced-motion support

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
- This is a browser-based estimate, not a replacement for measurements from your internet provider.

## Project status

**Initial release:** responsive interface, latency/jitter, download and upload testing, progress display, connection details, and summary view.