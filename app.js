const $ = id => document.getElementById(id);
const downloadEndpoint = "https://speed.cloudflare.com/__down";
const uploadEndpoint = "https://speed.cloudflare.com/__up";
const circumference = 361.3;
let running = false;
let activeController = null;

function setProgress(value, label) {
  const safe = Math.max(0, Math.min(100, value));
  $("progressBar").style.width = safe + "%";
  $("progressText").textContent = Math.round(safe) + "%";
  if (label) $("phaseLabel").textContent = label;
}

function setGauge(value) {
  const normalized = Math.max(0, Math.min(1, value / 1000));
  $("gaugeProgress").style.strokeDashoffset = String(circumference * (1 - normalized));
  $("gaugeCap").style.opacity = value > 0 ? "1" : "0";
  const angle = Math.PI - normalized * Math.PI;
  $("gaugeCap").setAttribute("cx", String(150 - 115 * Math.cos(angle)));
  $("gaugeCap").setAttribute("cy", String(160 - 115 * Math.sin(angle)));
}

function showSpeed(value) {
  $("speedValue").textContent = value == null ? "—" : value < 10 ? value.toFixed(2) : value < 100 ? value.toFixed(1) : Math.round(value).toString();
  setGauge(value || 0);
}

function getNetworkInfo() {
  const net = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  $("connectionType").textContent = net?.type || "Browser detected";
  $("effectiveType").textContent = net?.effectiveType?.toUpperCase() || "Not available";
  $("saveData").textContent = net ? (net.saveData ? "On" : "Off") : "Not available";
}

function formatMbps(bytes, milliseconds) {
  return bytes * 8 / (milliseconds / 1000) / 1000000;
}

async function latencySample(signal) {
  const start = performance.now();
  const response = await fetch(downloadEndpoint + "?bytes=0&cache=" + Math.random(), {
    method: "GET",
    cache: "no-store",
    signal
  });
  if (!response.ok) throw new Error("Latency request failed");
  await response.arrayBuffer();
  return performance.now() - start;
}

async function measureLatency(signal) {
  const samples = [];
  for (let i = 0; i < 12; i++) {
    samples.push(await latencySample(signal));
    setProgress(5 + (i + 1) / 12 * 15, "Measuring ping and jitter…");
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const ping = sorted[Math.floor(sorted.length / 2)];
  const differences = samples.slice(1).map((value, index) => Math.abs(value - samples[index]));
  const jitter = differences.reduce((sum, value) => sum + value, 0) / Math.max(1, differences.length);
  $("pingValue").innerHTML = ping.toFixed(0) + " <small>ms</small>";
  $("jitterValue").innerHTML = jitter.toFixed(1) + " <small>ms</small>";
  return { ping, jitter };
}

async function downloadSample(bytes, signal) {
  const start = performance.now();
  const response = await fetch(downloadEndpoint + "?bytes=" + bytes + "&cache=" + Math.random(), {
    cache: "no-store",
    signal
  });
  if (!response.ok) throw new Error("Download test failed (" + response.status + ")");
  const data = await response.arrayBuffer();
  return { speed: formatMbps(data.byteLength, performance.now() - start), bytes: data.byteLength };
}

async function measureDownload(signal) {
  const sizes = [1000000, 1000000, 5000000, 5000000, 10000000];
  let totalBytes = 0;
  const start = performance.now();
  for (let i = 0; i < sizes.length; i++) {
    const result = await downloadSample(sizes[i], signal);
    totalBytes += result.bytes;
    const elapsed = performance.now() - start;
    const speed = formatMbps(totalBytes, elapsed);
    showSpeed(speed);
    $("downloadValue").innerHTML = speed.toFixed(1) + " <small>Mbps</small>";
    setProgress(20 + (i + 1) / sizes.length * 35, "Testing download speed…");
  }
  return formatMbps(totalBytes, performance.now() - start);
}

async function uploadSample(bytes, signal) {
  const payload = new Blob([new Uint8Array(bytes)]);
  const start = performance.now();
  const response = await fetch(uploadEndpoint + "?cache=" + Math.random(), {
    method: "POST",
    body: payload,
    cache: "no-store",
    signal
  });
  if (!response.ok) throw new Error("Upload test failed (" + response.status + ")");
  await response.text();
  return { speed: formatMbps(bytes, performance.now() - start), bytes };
}

async function measureUpload(signal) {
  const sizes = [1000000, 2000000, 5000000];
  let totalBytes = 0;
  const start = performance.now();
  for (let i = 0; i < sizes.length; i++) {
    const result = await uploadSample(sizes[i], signal);
    totalBytes += result.bytes;
    const speed = formatMbps(totalBytes, performance.now() - start);
    $("uploadValue").innerHTML = speed.toFixed(1) + " <small>Mbps</small>";
    showSpeed(speed);
    setProgress(55 + (i + 1) / sizes.length * 40, "Testing upload speed…");
  }
  return formatMbps(totalBytes, performance.now() - start);
}

function finishSummary(download, upload, ping) {
  $("summaryEmpty").hidden = true;
  $("summaryResult").hidden = false;
  $("summaryDownload").textContent = download.toFixed(1);
  $("summaryUpload").textContent = upload.toFixed(1);
  $("summaryPing").textContent = ping.toFixed(0);
  $("summaryDate").textContent = new Date().toLocaleString();
}

async function startTest() {
  if (running) return;
  running = true;
  activeController = new AbortController();
  const { signal } = activeController;
  $("startButton").disabled = true;
  $("buttonText").textContent = "TESTING";
  $("status").textContent = "Testing your connection…";
  $("speedCaption").textContent = "LIVE SPEED";
  $("downloadValue").innerHTML = "— <small>Mbps</small>";
  $("uploadValue").innerHTML = "— <small>Mbps</small>";
  $("pingValue").innerHTML = "— <small>ms</small>";
  $("jitterValue").innerHTML = "— <small>ms</small>";
  showSpeed(0);
  setProgress(0, "Preparing test…");
  try {
    const latency = await measureLatency(signal);
    const download = await measureDownload(signal);
    const upload = await measureUpload(signal);
    showSpeed(download);
    setProgress(100, "Test completed");
    $("status").textContent = "Your speed test is complete";
    $("speedCaption").textContent = "DOWNLOAD SPEED";
    finishSummary(download, upload, latency.ping);
  } catch (error) {
    if (error.name === "AbortError") {
      $("status").textContent = "Test cancelled";
      setProgress(0, "Test cancelled");
    } else {
      $("status").textContent = "Test could not finish";
      $("phaseLabel").textContent = "Connection issue — check your internet and try again";
      $("progressText").textContent = "—";
      console.error(error);
    }
  } finally {
    running = false;
    activeController = null;
    $("startButton").disabled = false;
    $("buttonText").textContent = "RETEST";
  }
}

$("startButton").addEventListener("click", startTest);
getNetworkInfo();
if (navigator.connection) navigator.connection.addEventListener("change", getNetworkInfo);