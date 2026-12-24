/* Mic test, web version: one speaker compares microphones, everything runs in this browser.
   The log and the recordings stay in this browser until you download them as one .zip:
     logs/MIC.jsonl + logs/audio/MIC/<run>_<sentence>_<try>.wav
   Unzip it inside the speech-repair-assistant folder and run: python3 study/mic_analysis.py */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const LOG = window.STUDY_LOG, ASR = window.STUDY_ASR, AUDIO = window.STUDY_AUDIO;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---- lock the setup to the mic test ----
  const st = $("sessionType");
  [...st.options].forEach((o) => { if (o.value !== "mictest") o.remove(); });
  st.value = "mictest";
  $("pid").value = "MIC";
  st.dispatchEvent(new Event("change"));
  $("motivationOn").checked = false;
  $("voiceConsent").checked = false;
  [st, $("motivationOn"), $("voiceConsent")].forEach((el) => el.closest("label").classList.add("hidden"));
  document.querySelector("#setup h2").textContent = "Papağan mic test";
  document.querySelector("#setup .setup-head p").textContent =
    "Compare microphones: read the practice sentences once with each microphone, then download the results for the analysis.";

  // ---- information + model status + saved data ----
  const info = document.createElement("div");
  info.className = "info";
  info.innerHTML = `
    <h3>How it works</h3>
    <ul>
      <li>Use <b>Chrome or Edge</b> on a laptop. Plug in <b>one</b> microphone, choose it below and under “Microphone”.</li>
      <li>One run = warm-up + 4 blocks of 4 sentences (about 10 min). Repeat with each microphone, always with the same code.</li>
      <li>Speech is recognised <b>in this browser</b>. The log and the recordings stay here until you press <b>Download results</b>.</li>
    </ul>
    <div class="model-load"><span id="modelText">Preparing the speech recogniser…</span>
      <div class="mbar"><div id="modelBar" style="width:0%"></div></div>
      <span class="small muted">The first time, this downloads about 80 MB; later visits load faster.</span></div>
    <div class="datarow"><span id="savedInfo" class="muted small">Checking saved runs…</span>
      <button type="button" id="dlAll">⬇ Download results (.zip)</button>
      <button type="button" id="clearAll">Delete saved data</button></div>`;
  $("setup").insertBefore(info, document.querySelector("#setup label"));

  function showModel() {
    if (ASR.error) {
      $("modelText").textContent = "The speech recogniser could not load: " + ASR.error + " Check the internet connection and reload, or use Chrome.";
      $("modelText").classList.add("err");
      return;
    }
    $("modelBar").style.width = Math.round(ASR.progress * 100) + "%";
    $("modelText").textContent = ASR.ready ? "✓ Speech recogniser ready." : `Loading the speech recogniser… ${Math.round(ASR.progress * 100)}%`;
    if (ASR.ready) { $("engine").textContent = "engine: " + ASR.name; info.querySelector(".model-load").classList.add("done"); }
  }
  ["asr-progress", "asr-ready", "asr-error"].forEach((n) => window.addEventListener(n, showModel));
  showModel();
  setInterval(() => { if (!ASR.ready) $("btnStart").disabled = true; }, 300);

  async function savedSummary() {
    let wavs = [];
    try { wavs = await AUDIO.all(); } catch (e) { /* storage blocked */ }
    const pids = LOG.pending().filter((p) => LOG.restore(p).some((l) => l.data?.run));   // only codes with mic-test runs
    const runs = new Set();
    pids.forEach((p) => LOG.restore(p).forEach((l) => l.data?.run && runs.add(p + l.data.run)));
    $("savedInfo").textContent = runs.size || wavs.length
      ? `Saved in this browser: ${runs.size} run${runs.size === 1 ? "" : "s"}, ${wavs.length} recordings.`
      : "Nothing saved yet.";
    return { pids, wavs };
  }
  savedSummary();

  // ---- a small .zip writer (no compression), so no extra library is needed ----
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function makeZip(files) {   // files: [[name, Uint8Array]]
    const enc = new TextEncoder(), parts = [], central = [];
    const d = new Date();
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    let off = 0;
    for (const [name, data] of files) {
      const nm = enc.encode(name), crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, nm, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(10, 0, true); c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true);
      c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true);
      c.setUint32(42, off, true);
      central.push(c.buffer, nm);
      off += 30 + nm.length + data.length;
    }
    const csize = central.reduce((s, b) => s + (b.byteLength ?? b.length), 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, e.buffer], { type: "application/zip" });
  }

  async function downloadAll() {
    const { pids, wavs } = await savedSummary();
    if (!pids.length) { $("savedInfo").textContent = "Nothing to download yet: do a run first."; return; }
    const enc = new TextEncoder();
    const files = pids.map((p) => [`logs/${p}.jsonl`, enc.encode(LOG.text(p))]);
    wavs.forEach(([key, buf]) => files.push([`logs/audio/${key}`, new Uint8Array(buf)]));
    files.push(["HOW_TO_ANALYSE.txt", enc.encode(
      "Unzip this inside the speech-repair-assistant folder (so the logs folder merges), then run:\n" +
      "    python3 study/mic_analysis.py\nFigures appear in study/mic_results/figures.\n")]);
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(makeZip(files));
    a.download = `mictest_results_${stamp}.zip`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  $("dlAll").addEventListener("click", downloadAll);

  // delete needs a second click (no pop-up dialogs)
  let armed = null;
  $("clearAll").addEventListener("click", async () => {
    const b = $("clearAll");
    if (!armed) {
      b.textContent = "Click again to delete all saved runs";
      armed = setTimeout(() => { armed = null; b.textContent = "Delete saved data"; }, 4000);
      return;
    }
    clearTimeout(armed); armed = null;
    LOG.pending().forEach((p) => LOG.clear(p));
    try { await AUDIO.clear(); } catch (e) {}
    try { Object.keys(localStorage).filter((k) => k.startsWith("miclab_runs_")).forEach((k) => localStorage.removeItem(k)); } catch (e) {}
    b.textContent = "Delete saved data";
    savedSummary();
    st.dispatchEvent(new Event("change"));   // run counter back to 1
  });

  // ---- end of a run: offer the download ----
  window.addEventListener("study-log", (e) => {
    if (e.detail.event !== "session_end") return;
    setTimeout(() => { const p = document.querySelector("#done p"); if (p) p.textContent = "The run is finished. Its log and recordings are saved in this browser until you download them."; }, 0);
    savedSummary();
    let box = $("sendBox");
    if (!box) { box = document.createElement("div"); box.id = "sendBox"; $("done").appendChild(box); }
    box.innerHTML = `<div class="sendbox">
      <h3>Save the results</h3>
      <p>All runs in this browser so far are in one file. Download it after your last microphone, or now to be safe.</p>
      <div class="datarow"><button class="primary" id="dlEnd" type="button">⬇ Download results (.zip)</button>
        <button id="again" type="button">Next microphone ›</button></div>
      <p class="small muted">Unzip it inside the speech-repair-assistant folder and run <code>python3 study/mic_analysis.py</code>.</p></div>`;
    $("dlEnd").addEventListener("click", downloadAll);
    $("again").addEventListener("click", () => location.reload());
  });
})();
