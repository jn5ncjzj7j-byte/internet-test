const $ = id => document.getElementById(id);
const downloadEndpoint = "https://speed.cloudflare.com/__down";
const uploadEndpoint = "https://speed.cloudflare.com/__up";
const circumference = 361.3;
const historyKey = "internet-test-history-v2";
const historyDatabase = "internet-test-history-db";
const historyStore = "results";
const historyPageSize = 20;
let historyPage = 1;
let historyTotal = 0;
let historyAnchors = [null];
let historyDirection = "next";
let historyDbPromise = null;
const profiles = {
  quick: { latency: 7, downloads: [1000000, 3000000], uploads: [1000000] },
  standard: { latency: 12, downloads: [1000000, 1000000, 5000000, 5000000, 10000000], uploads: [1000000, 2000000, 5000000] },
  precision: { latency: 18, downloads: [5000000, 10000000, 15000000, 20000000], uploads: [3000000, 7000000, 10000000] }
};
let running = false;
let activeController = null;
let currentResult = null;
let graphSamples = [];
let selectedUnit = "Mbps";
let lastHistory = [];

function formatMbps(value, unit = selectedUnit) {
  if (!Number.isFinite(value)) return "—";
  const converted = unit === "MB/s" ? value / 8 : unit === "Kbps" ? value * 1000 : unit === "KB/s" ? value * 125 : value;
  return converted < 10 ? converted.toFixed(2) : converted < 100 ? converted.toFixed(1) : Math.round(converted).toString();
}

function setProgress(value, label) {
  $("progressBar").style.width = Math.max(0, Math.min(100, value)) + "%";
  $("progressText").textContent = Math.round(value) + "%";
  if (label) $("phaseLabel").textContent = label;
}

function setGauge(value) {
  const normalized = Math.max(0, Math.min(1, value / Math.max(100, value * 1.15)));
  $("gaugeProgress").style.strokeDashoffset = String(circumference * (1 - normalized));
  $("gaugeCap").style.opacity = value > 0 ? "1" : "0";
  const angle = Math.PI - normalized * Math.PI;
  $("gaugeCap").setAttribute("cx", String(150 - 115 * Math.cos(angle)));
  $("gaugeCap").setAttribute("cy", String(160 - 115 * Math.sin(angle)));
}

function showSpeed(value) {
  $("speedValue").textContent = value == null ? "—" : formatMbps(value);
  $("speedUnit").textContent = selectedUnit;
  const normalized = Math.max(0, Math.min(1, value / 1000));
  $("gaugeProgress").style.strokeDashoffset = String(circumference * (1 - normalized));
  $("gaugeCap").style.opacity = value > 0 ? "1" : "0";
  const angle = Math.PI - normalized * Math.PI;
  $("gaugeCap").setAttribute("cx", String(150 - 115 * Math.cos(angle)));
  $("gaugeCap").setAttribute("cy", String(160 - 115 * Math.sin(angle)));
}

function getNetworkInfo() {
  const net = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  $("connectionType").textContent = net?.type || "Browser detected";
  $("effectiveType").textContent = net?.effectiveType?.toUpperCase() || "Not available";
  $("saveData").textContent = net ? (net.saveData ? "On" : "Off") : "Not available";
}

function toMbps(bytes, milliseconds) {
  return milliseconds > 0 ? bytes * 8 / milliseconds / 1000 : 0;
}

async function latencySample(signal) {
  const start = performance.now();
  const response = await fetch(downloadEndpoint + "?bytes=0&cache=" + Math.random(), { cache: "no-store", signal });
  if (!response.ok) throw new Error("Latency request failed");
  await response.arrayBuffer();
  return performance.now() - start;
}

async function measureLatency(signal, count) {
  const samples = [];
  for (let i = 0; i < count; i++) {
    samples.push(await latencySample(signal));
    setProgress(3 + (i + 1) / count * 17, "Measuring ping and jitter…");
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const ping = sorted[Math.floor(sorted.length / 2)];
  const differences = samples.slice(1).map((value, index) => Math.abs(value - samples[index]));
  const jitter = differences.reduce((sum, value) => sum + value, 0) / Math.max(1, differences.length);
  $("pingValue").innerHTML = ping.toFixed(0) + " <small>ms</small>";
  $("jitterValue").innerHTML = jitter.toFixed(1) + " <small>ms</small>";
  return { ping, jitter, samples };
}

function addGraphSample(kind, speed) {
  graphSamples.push({ kind, speed, time: Date.now() });
  if (graphSamples.length > 100) graphSamples.shift();
  $("graphEmpty").hidden = graphSamples.length > 0;
  $("graphState").textContent = "LIVE";
  $("graphState").classList.add("active");
  drawGraph();
}

function drawGraph() {
  const canvas = $("speedGraph");
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(rect.width * ratio);
  const height = Math.round(rect.height * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);
  const left = 48 * ratio;
  const right = 12 * ratio;
  const top = 12 * ratio;
  const bottom = 25 * ratio;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const max = Math.max(10, ...graphSamples.map(sample => sample.speed)) * 1.15;
  ctx.font = 10 * ratio + "px DM Sans, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= 4; i++) {
    const y = top + plotHeight * i / 4;
    ctx.strokeStyle = "rgba(145,165,190,.14)";
    ctx.lineWidth = ratio;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(width - right, y);
    ctx.stroke();
    ctx.fillStyle = "#718199";
    ctx.fillText(formatMbps(max * (1 - i / 4)), left - 8 * ratio, y);
  }
  for (const [kind, stroke] of [["download", "#53e0d0"], ["upload", "#7da0ff"]]) {
    const points = graphSamples.map((sample, index) => ({ sample, x: left + (graphSamples.length < 2 ? .5 : index / (graphSamples.length - 1)) * plotWidth })).filter(point => point.sample.kind === kind);
    if (!points.length) continue;
    ctx.beginPath();
    points.forEach((point, index) => {
      const y = top + plotHeight * (1 - point.sample.speed / max);
      if (index === 0) ctx.moveTo(point.x, y);
      else ctx.lineTo(point.x, y);
    });
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.4 * ratio;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
    const last = points[points.length - 1];
    ctx.beginPath();
    ctx.arc(last.x, top + plotHeight * (1 - last.sample.speed / max), 3.5 * ratio, 0, Math.PI * 2);
    ctx.fillStyle = stroke;
    ctx.fill();
  }
}

async function downloadSample(bytes, signal, onProgress) {
  const response = await fetch(downloadEndpoint + "?bytes=" + bytes + "&cache=" + Math.random(), { cache: "no-store", signal });
  if (!response.ok) throw new Error("Download test failed (" + response.status + ")");
  if (!response.body?.getReader) {
    const start = performance.now();
    const data = await response.arrayBuffer();
    const elapsed = performance.now() - start;
    const speed = toMbps(data.byteLength, elapsed);
    onProgress(data.byteLength, speed);
    return { bytes: data.byteLength, elapsed };
  }
  const reader = response.body.getReader();
  const started = performance.now();
  let total = 0;
  let windowBytes = 0;
  let windowStart = started;
  let lastUpdate = started;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      windowBytes += value.byteLength;
      const now = performance.now();
      if (now - lastUpdate >= 180) {
        const speed = toMbps(windowBytes, now - windowStart);
        onProgress(total, speed);
        windowBytes = 0;
        windowStart = now;
        lastUpdate = now;
      }
    }
  } catch (error) {
    reader.cancel().catch(() => {});
    throw error;
  }
  const elapsed = performance.now() - started;
  if (windowBytes > 0) onProgress(total, toMbps(windowBytes, performance.now() - windowStart));
  return { bytes: total, elapsed };
}

async function measureDownload(signal, sizes) {
  let totalBytes = 0;
  let totalElapsed = 0;
  let completed = 0;
  for (const size of sizes) {
    const result = await downloadSample(size, signal, (received, instantSpeed) => {
      const speed = instantSpeed;
      showSpeed(speed);
      $("downloadValue").innerHTML = formatMbps(speed) + " <small>" + selectedUnit + "</small>";
      addGraphSample("download", speed);
      $("phaseLabel").textContent = "Downloading · " + formatMbps(speed) + " " + selectedUnit;
    });
    totalBytes += result.bytes;
    totalElapsed += result.elapsed;
    completed++;
    setProgress(20 + completed / sizes.length * 35, "Testing download speed…");
  }
  return toMbps(totalBytes, totalElapsed);
}

function uploadSample(bytes, signal, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const started = performance.now();
    const payload = new Blob([new Uint8Array(bytes)]);
    let lastLoaded = 0;
    let lastTime = started;
    const abort = () => xhr.abort();
    signal.addEventListener("abort", abort, { once: true });
    xhr.upload.addEventListener("progress", event => {
      const now = performance.now();
      const loaded = event.loaded;
      if (now > lastTime) {
        const speed = toMbps(loaded - lastLoaded, now - lastTime);
        onProgress(loaded, speed);
        lastLoaded = loaded;
        lastTime = now;
      }
    });
    xhr.addEventListener("load", () => {
      signal.removeEventListener("abort", abort);
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error("Upload test failed (" + xhr.status + ")"));
        return;
      }
      resolve({ bytes, elapsed: performance.now() - started });
    });
    xhr.addEventListener("error", () => {
      signal.removeEventListener("abort", abort);
      reject(new Error("Upload test network error"));
    });
    xhr.addEventListener("abort", () => {
      signal.removeEventListener("abort", abort);
      reject(new DOMException("Test cancelled", "AbortError"));
    });
    xhr.open("POST", uploadEndpoint + "?cache=" + Math.random());
    xhr.send(payload);
  });
}

async function measureUpload(signal, sizes) {
  let totalBytes = 0;
  let totalElapsed = 0;
  let completed = 0;
  for (const size of sizes) {
    const result = await uploadSample(size, signal, (loaded, speed) => {
      showSpeed(speed);
      $("uploadValue").innerHTML = formatMbps(speed) + " <small>" + selectedUnit + "</small>";
      addGraphSample("upload", speed);
      $("phaseLabel").textContent = "Uploading · " + formatMbps(speed) + " " + selectedUnit;
    });
    totalBytes += result.bytes;
    totalElapsed += result.elapsed;
    completed++;
    setProgress(55 + completed / sizes.length * 40, "Testing upload speed…");
  }
  return toMbps(totalBytes, totalElapsed);
}

function rateQuality(download, upload, ping, jitter) {
  const overall = ping <= 30 && jitter <= 10 && download >= 25 && upload >= 5 ? ["Excellent", "good"] :
    ping <= 60 && jitter <= 20 && download >= 10 && upload >= 2 ? ["Good", "good"] :
    ping <= 100 && jitter <= 35 && download >= 3 ? ["Fair", "fair"] : ["Needs improvement", "poor"];
  const gaming = ping <= 30 && jitter <= 10 ? "Excellent" : ping <= 60 && jitter <= 20 ? "Good" : ping <= 100 ? "Fair" : "Weak";
  const calls = upload >= 5 && download >= 10 && ping <= 100 && jitter <= 30 ? "Good" : upload >= 2 && download >= 3 ? "Fair" : "Weak";
  const streaming = download >= 25 ? "4K ready" : download >= 10 ? "HD ready" : download >= 5 ? "Basic HD" : "Limited";
  return { overall: overall[0], className: overall[1], gaming, calls, streaming };
}

function renderQuality(result) {
  const quality = rateQuality(result.download, result.upload, result.ping, result.jitter);
  $("qualityRating").textContent = quality.overall;
  $("qualityRating").className = "quality-rating " + quality.className;
  $("qualityDescription").textContent = quality.overall === "Excellent" ? "Low latency and strong bandwidth should handle demanding everyday activities well." : quality.overall === "Good" ? "Your connection should handle most everyday activities comfortably." : quality.overall === "Fair" ? "Most basic tasks should work, but busy networks or demanding apps may struggle." : "High latency or limited bandwidth may affect calls, gaming and streaming.";
  $("gamingRating").textContent = quality.gaming;
  $("callsRating").textContent = quality.calls;
  $("streamingRating").textContent = quality.streaming;
}

function openHistoryDatabase() {
  if (historyDbPromise) return historyDbPromise;
  historyDbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(historyDatabase, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(historyStore)) {
        const store = db.createObjectStore(historyStore, { keyPath: "id", autoIncrement: true });
        store.createIndex("date", "date", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open history database"));
  });
  return historyDbPromise;
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("History request failed"));
  });
}

async function migrateLegacyHistory(db) {
  const legacy = localStorage.getItem(historyKey);
  if (!legacy) return;
  let entries = [];
  try {
    const parsed = JSON.parse(legacy);
    if (Array.isArray(parsed)) entries = parsed.filter(item => item && Number.isFinite(item.download) && Number.isFinite(item.upload) && Number.isFinite(item.ping) && Number.isFinite(item.jitter) && item.date).reverse();
  } catch {}
  if (entries.length) {
    const transaction = db.transaction(historyStore, "readwrite");
    const store = transaction.objectStore(historyStore);
    entries.forEach(item => store.add(item));
    await new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error("History migration failed"));
      transaction.onabort = () => reject(transaction.error || new Error("History migration interrupted"));
    });
  }
  localStorage.removeItem(historyKey);
}

async function addHistoryResult(result) {
  const db = await openHistoryDatabase();
  await migrateLegacyHistory(db);
  const transaction = db.transaction(historyStore, "readwrite");
  transaction.objectStore(historyStore).add(result);
  await new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error("Could not save result"));
    transaction.onabort = () => reject(transaction.error || new Error("Saving result interrupted"));
  });
  historyPage = 1;
  historyAnchors = [null];
  historyDirection = "next";
  await renderHistory();
}

async function clearHistory() {
  const db = await openHistoryDatabase();
  await migrateLegacyHistory(db);
  const transaction = db.transaction(historyStore, "readwrite");
  transaction.objectStore(historyStore).clear();
  await new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error("Could not clear history"));
    transaction.onabort = () => reject(transaction.error || new Error("Clearing history interrupted"));
  });
  historyPage = 1;
  historyAnchors = [null];
  historyDirection = "next";
  await renderHistory();
}

async function renderHistory() {
  const db = await openHistoryDatabase();
  await migrateLegacyHistory(db);
  const countTransaction = db.transaction(historyStore, "readonly");
  historyTotal = await requestResult(countTransaction.objectStore(historyStore).count());
  const totalPages = Math.max(1, Math.ceil(historyTotal / historyPageSize));
  historyPage = Math.min(Math.max(1, historyPage), totalPages);
  const entries = [];
  const pageTransaction = db.transaction(historyStore, "readonly");
  await new Promise((resolve, reject) => {
    const store = pageTransaction.objectStore(historyStore);
    const anchor = historyAnchors[historyPage] ?? null;
    const range = anchor === null ? null : historyDirection === "prev" ? IDBKeyRange.lowerBound(anchor, false) : IDBKeyRange.upperBound(anchor, true);
    const direction = historyDirection === "prev" ? "next" : "prev";
    const request = store.openCursor(range, direction);
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor || entries.length >= historyPageSize) {
        if (historyDirection === "prev") entries.reverse();
        resolve();
        return;
      }
      entries.push({ ...cursor.value, id: cursor.primaryKey });
      cursor.continue();
    };
    request.onerror = () => reject(request.error || new Error("Could not load history page"));
  });
  if (historyPage === 1) historyAnchors[1] = null;
  if (historyPage > 1 && entries.length) historyAnchors[historyPage] = historyAnchors[historyPage] ?? entries[0].id;
  lastHistory = entries;
  $("historyCount").textContent = historyTotal.toLocaleString() + " saved";
  $("historyPageLabel").textContent = "Page " + historyPage.toLocaleString() + " of " + totalPages.toLocaleString();
  $("historyEmpty").hidden = historyTotal > 0;
  $("historyList").replaceChildren();
  entries.forEach(result => {
    const row = document.createElement("div");
    row.className = "history-row";
    const date = document.createElement("div");
    date.className = "history-date";
    date.textContent = new Date(result.date).toLocaleDateString();
    const time = document.createElement("small");
    time.textContent = new Date(result.date).toLocaleTimeString();
    date.append(time);
    row.append(date);
    [["DOWNLOAD", result.download], ["UPLOAD", result.upload], ["PING", result.ping]].forEach(([label, value]) => {
      const stat = document.createElement("div");
      stat.className = "history-stat";
      const name = document.createElement("span");
      name.textContent = label;
      const number = document.createElement("b");
      number.textContent = label === "PING" ? value.toFixed(0) + " ms" : formatMbps(value) + " " + selectedUnit;
      stat.append(name, number);
      row.append(stat);
    });
    const share = document.createElement("button");
    share.className = "history-share";
    share.type = "button";
    share.textContent = "Share";
    share.addEventListener("click", () => shareResult(result).catch(error => {
      if (error.name !== "AbortError") window.alert("Could not share this result on this device.");
    }));
    row.append(share);
    $("historyList").append(row);
  });
  $("historyFirst").disabled = historyPage <= 1;
  $("historyPrev").disabled = historyPage <= 1;
  $("historyNext").disabled = historyPage >= totalPages;
  $("exportHistoryButton").disabled = entries.length === 0;
}
function resultCardCanvas(result) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 720;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 1200, 720);
  gradient.addColorStop(0, "#101e31");
  gradient.addColorStop(1, "#08101d");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1200, 720);
  ctx.strokeStyle = "#294055";
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 1144, 664);
  ctx.fillStyle = "#53e0d0";
  ctx.font = "700 28px Arial";
  ctx.fillText("INTERNET TEST", 80, 100);
  ctx.fillStyle = "#f4f7fc";
  ctx.font = "600 58px Arial";
  ctx.fillText("Your connection results", 80, 190);
  ctx.fillStyle = "#53e0d0";
  ctx.font = "700 100px Arial";
  ctx.fillText(formatMbps(result.download, "Mbps"), 80, 350);
  ctx.fillStyle = "#a9b8cc";
  ctx.font = "28px Arial";
  ctx.fillText("Mbps DOWNLOAD", 84, 400);
  [["UPLOAD", formatMbps(result.upload, "Mbps") + " Mbps"], ["PING", result.ping.toFixed(0) + " ms"], ["JITTER", result.jitter.toFixed(1) + " ms"]].forEach((item, index) => {
    const x = 80 + index * 350;
    ctx.fillStyle = "#8194ad";
    ctx.font = "700 22px Arial";
    ctx.fillText(item[0], x, 510);
    ctx.fillStyle = "#f4f7fc";
    ctx.font = "600 38px Arial";
    ctx.fillText(item[1], x, 565);
  });
  const quality = rateQuality(result.download, result.upload, result.ping, result.jitter);
  ctx.fillStyle = "#53e0d0";
  ctx.font = "600 30px Arial";
  ctx.fillText("Connection quality: " + quality.overall, 80, 635);
  ctx.fillStyle = "#75869e";
  ctx.font = "20px Arial";
  ctx.fillText(new Date(result.date).toLocaleString(), 80, 665);
  return canvas;
}

async function shareResult(result) {
  const canvas = resultCardCanvas(result);
  const text = "My internet test: " + formatMbps(result.download, "Mbps") + " Mbps down, " + formatMbps(result.upload, "Mbps") + " Mbps up, " + result.ping.toFixed(0) + " ms ping.";
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
  if (navigator.share && blob && typeof File !== "undefined") {
    const file = new File([blob], "internet-test-result.png", { type: "image/png" });
    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
      await navigator.share({ title: "My internet test result", text, files: [file] });
      return;
    }
  }
  if (navigator.share) {
    await navigator.share({ title: "My internet test result", text });
    return;
  }
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    $("shareButton").textContent = "Copied!";
    setTimeout(() => $("shareButton").textContent = "Share card", 1800);
  } else {
    window.prompt("Copy your result:", text);
  }
}

function downloadResultCard(result) {
  resultCardCanvas(result).toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "internet-test-result.png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}

function showSummary(result) {
  $("summaryEmpty").hidden = true;
  $("summaryResult").hidden = false;
  $("summaryDownload").textContent = formatMbps(result.download);
  $("summaryDownloadUnit").textContent = selectedUnit + " download";
  $("summaryUpload").textContent = formatMbps(result.upload) + " " + selectedUnit;
  $("summaryPing").textContent = result.ping.toFixed(0);
  $("summaryJitter").textContent = result.jitter.toFixed(1);
  $("summaryDate").textContent = new Date(result.date).toLocaleString() + " · " + result.mode + " test";
  $("shareButton").disabled = false;
  $("downloadCardButton").disabled = false;
}

function renderHistory() {
  lastHistory = readHistory();
  $("historyCount").textContent = lastHistory.length + " saved";
  $("historyEmpty").hidden = lastHistory.length > 0;
  $("historyList").replaceChildren();
  lastHistory.forEach(result => {
    const row = document.createElement("div");
    row.className = "history-row";
    const date = document.createElement("div");
    date.className = "history-date";
    date.textContent = new Date(result.date).toLocaleDateString();
    const time = document.createElement("small");
    time.textContent = new Date(result.date).toLocaleTimeString();
    date.append(time);
    row.append(date);
    [["DOWNLOAD", result.download], ["UPLOAD", result.upload], ["PING", result.ping]].forEach(([label, value]) => {
      const stat = document.createElement("div");
      stat.className = "history-stat";
      const name = document.createElement("span");
      name.textContent = label;
      const number = document.createElement("b");
      number.textContent = label === "PING" ? value.toFixed(0) + " ms" : formatMbps(value) + " " + selectedUnit;
      stat.append(name, number);
      row.append(stat);
    });
    const share = document.createElement("button");
    share.className = "history-share";
    share.type = "button";
    share.textContent = "Share";
    share.addEventListener("click", () => shareResult(result).catch(error => {
      if (error.name !== "AbortError") window.alert("Could not share this result on this device.");
    }));
    row.append(share);
    $("historyList").append(row);
  });
}

function exportHistory() {
  if (!lastHistory.length) return;
  const rows = [["Date", "Mode", "Download Mbps", "Upload Mbps", "Ping ms", "Jitter ms", "Quality"]];
  lastHistory.forEach(item => rows.push([item.date, item.mode || "standard", item.download, item.upload, item.ping, item.jitter, rateQuality(item.download, item.upload, item.ping, item.jitter).overall]));
  const csv = rows.map(row => row.map(value => '"' + String(value).replace(/"/g, '""') + '"').join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "internet-test-history-page-" + historyPage + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function refreshDisplayedUnits() {
  $("speedUnit").textContent = selectedUnit;
  $("graphUnit").textContent = selectedUnit;
  if (currentResult) {
    $("downloadValue").innerHTML = formatMbps(currentResult.download) + " <small>" + selectedUnit + "</small>";
    $("uploadValue").innerHTML = formatMbps(currentResult.upload) + " <small>" + selectedUnit + "</small>";
    $("summaryDownload").textContent = formatMbps(currentResult.download);
    $("summaryDownloadUnit").textContent = selectedUnit + " download";
    $("summaryUpload").textContent = formatMbps(currentResult.upload) + " " + selectedUnit;
    showSpeed(currentResult.download);
  }
  renderHistory().catch(() => {});
  drawGraph();
}

async function startTest() {
  if (running) return;
  running = true;
  graphSamples = [];
  drawGraph();
  $("graphEmpty").hidden = false;
  $("graphState").textContent = "LIVE";
  $("graphState").classList.add("active");
  activeController = new AbortController();
  const { signal } = activeController;
  const mode = $("testMode").value;
  const profile = profiles[mode] || profiles.standard;
  $("testMode").disabled = true;
  $("unitSelect").disabled = true;
  $("startButton").disabled = true;
  $("stopButton").hidden = false;
  $("buttonText").textContent = "TESTING";
  $("status").textContent = "Testing your connection…";
  $("speedCaption").textContent = "LIVE SPEED";
  $("downloadValue").innerHTML = "— <small>" + selectedUnit + "</small>";
  $("uploadValue").innerHTML = "— <small>" + selectedUnit + "</small>";
  $("pingValue").innerHTML = "— <small>ms</small>";
  $("jitterValue").innerHTML = "— <small>ms</small>";
  showSpeed(0);
  setProgress(0, "Preparing test…");
  try {
    const latency = await measureLatency(signal, profile.latency);
    const download = await measureDownload(signal, profile.downloads);
    const upload = await measureUpload(signal, profile.uploads);
    const result = { download, upload, ping: latency.ping, jitter: latency.jitter, date: new Date().toISOString(), mode };
    currentResult = result;
    showSpeed(download);
    $("downloadValue").innerHTML = formatMbps(download) + " <small>" + selectedUnit + "</small>";
    $("uploadValue").innerHTML = formatMbps(upload) + " <small>" + selectedUnit + "</small>";
    setProgress(100, "Test completed");
    $("status").textContent = "Your speed test is complete";
    $("speedCaption").textContent = "DOWNLOAD SPEED";
    showSummary(result);
    renderQuality(result);
    await addHistoryResult(result);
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
    $("testMode").disabled = false;
    $("unitSelect").disabled = false;
    $("startButton").disabled = false;
    $("stopButton").hidden = true;
    $("buttonText").textContent = "RETEST";
    $("graphState").textContent = "COMPLETE";
    $("graphState").classList.remove("active");
  }
}

$("startButton").addEventListener("click", startTest);
$("stopButton").addEventListener("click", () => activeController?.abort());
$("unitSelect").addEventListener("change", event => {
  selectedUnit = event.target.value;
  refreshDisplayedUnits();
});
$("shareButton").addEventListener("click", () => currentResult && shareResult(currentResult).catch(error => {
  if (error.name !== "AbortError") $("shareButton").textContent = "Share unavailable";
}));
$("downloadCardButton").addEventListener("click", () => currentResult && downloadResultCard(currentResult));
$("exportHistoryButton").addEventListener("click", exportHistory);
$("historyFirst").addEventListener("click", () => { historyPage = 1; historyDirection = "next"; renderHistory().catch(() => {}); });
$("historyPrev").addEventListener("click", () => {
  if (historyPage <= 1) return;
  historyPage--;
  historyDirection = "prev";
  renderHistory().catch(() => {});
});
$("historyNext").addEventListener("click", () => {
  if (historyPage >= Math.ceil(historyTotal / historyPageSize)) return;
  const oldest = lastHistory[lastHistory.length - 1];
  if (!oldest) return;
  historyAnchors[historyPage + 1] = oldest.id;
  historyPage++;
  historyDirection = "next";
  renderHistory().catch(() => {});
});
$("clearHistoryButton").addEventListener("click", async () => {
  if (!historyTotal || !window.confirm("Clear all saved test results from this browser?")) return;
  try { await clearHistory(); } catch { window.alert("Could not clear test history in this browser."); }
});
getNetworkInfo();
renderHistory().catch(() => { $("historyEmpty").textContent = "History storage is unavailable in this browser."; });
if (navigator.connection) navigator.connection.addEventListener("change", getNetworkInfo);
window.addEventListener("resize", drawGraph);
