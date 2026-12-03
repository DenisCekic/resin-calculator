// ─────────────────────────────────────────────
// Resin & Silicone Component Calculator
// ─────────────────────────────────────────────

const STORAGE_KEY = "resin_calc_profiles";

const DEFAULT_PROFILES = {
  "AQUARES Epoxy": {
    ratio_a: "100", ratio_b: "50", basis: "weight",
    sample_ml: "10", sample_a_g: "", sample_b_g: ""
  },
  "EXTREM Silicone": {
    ratio_a: "1", ratio_b: "1", basis: "weight",
    sample_ml: "10", sample_a_g: "", sample_b_g: ""
  }
};

// ── Helpers ──

function parseNum(value, label, allowZero = false) {
  let text = String(value).trim().replace(",", ".");
  if (!text) throw new Error(`${label} is empty.`);
  const n = Number(text);
  if (!Number.isFinite(n)) throw new Error(`${label} must be a number.`);
  if (n < 0 || (n === 0 && !allowZero)) throw new Error(`${label} must be greater than zero.`);
  return n;
}

function fmt(value, decimals = 3) {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

function isSilicone(name) {
  return name.toLowerCase().includes("silicone");
}

// ── Storage ──

function loadProfiles() {
  const defaults = {};
  for (const [name, data] of Object.entries(DEFAULT_PROFILES)) {
    defaults[name] = { ...data };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      for (const [name, data] of Object.entries(saved)) {
        if (typeof data === "object" && data !== null) {
          defaults[name] = { ...defaults[name], ...data };
        }
      }
    }
  } catch { /* use defaults */ }
  return defaults;
}

function saveProfiles(profiles) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
}

// ── Calculator logic (pure) ──

function doCalculation(name, data, diceVolumeMM3, mouldDiameter = null, mouldHeight = null) {
  let volume_mm3 = diceVolumeMM3;
  const mould = {};

  if (isSilicone(name) && mouldDiameter && mouldHeight) {
    const r = mouldDiameter / 2;
    const mouldVol = Math.PI * r * r * mouldHeight;
    const siliconeVol = mouldVol - diceVolumeMM3;
    if (siliconeVol <= 0) throw new Error("Dice volume must be smaller than the mould volume.");
    mould.mouldVol = mouldVol;
    mould.diceVol = diceVolumeMM3;
    mould.siliconeVol = siliconeVol;
    volume_mm3 = siliconeVol;
  }

  const targetMl = volume_mm3 / 1000;
  const ratioA = parseNum(data.ratio_a, "Part A ratio");
  const ratioB = parseNum(data.ratio_b, "Part B ratio");
  const sampleMl = parseNum(data.sample_ml, "Calibration sample volume");
  const massA = parseNum(data.sample_a_g, "Part A sample mass");
  const massB = parseNum(data.sample_b_g, "Part B sample mass");

  const rhoA = massA / sampleMl;
  const rhoB = massB / sampleMl;
  const ratio = ratioB / ratioA;

  let volA, volB, massA_g, massB_g;

  if (data.basis === "weight") {
    // mB = ratio * mA; total volume = mA/rhoA + mB/rhoB
    massA_g = targetMl / ((1.0 / rhoA) + (ratio / rhoB));
    massB_g = massA_g * ratio;
    volA = massA_g / rhoA;
    volB = massB_g / rhoB;
  } else {
    // VB = ratio * VA; total volume = VA + VB
    volA = targetMl / (1.0 + ratio);
    volB = volA * ratio;
    massA_g = volA * rhoA;
    massB_g = volB * rhoB;
  }

  return {
    volA, volB, massA_g, massB_g,
    totalMl: volA + volB,
    volume_mm3,
    rhoA, rhoB,
    mould
  };
}

// ── UI ──

const profiles = loadProfiles();
const tabsEl = document.getElementById("tabs");
const panelsEl = document.getElementById("panels");
let activeTab = Object.keys(profiles)[0];

function buildUI() {
  tabsEl.innerHTML = "";
  panelsEl.innerHTML = "";

  for (const [name, data] of Object.entries(profiles)) {
    // Tab button
    const btn = document.createElement("button");
    btn.className = `tab-btn ${name === activeTab ? "active" : ""}`;
    btn.textContent = name;
    btn.onclick = () => switchTab(name);
    tabsEl.appendChild(btn);

    // Panel
    const panel = document.createElement("div");
    panel.className = `panel ${name === activeTab ? "active" : ""}`;
    panel.id = `panel-${CSS.escape(name)}`;
    panel.innerHTML = buildPanel(name, data);
    panelsEl.appendChild(panel);
  }

  // Wire up inputs
  for (const name of Object.keys(profiles)) {
    wirePanel(name);
  }
}

function buildPanel(name, data) {
  const silicone = isSilicone(name);

  return `
    <!-- 1. Calibration -->
    <div class="section">
      <div class="section-head">1 · Density Calibration</div>
      <div class="section-body">
        <p class="section-note" style="margin-top:0;margin-bottom:12px">
          Weigh a known volume of each part separately. E.g. weigh exactly 10 ml of Part A, then 10 ml of Part B.
        </p>
        <div class="row">
          <div class="field">
            <label>Sample volume (ml)</label>
            <input type="number" inputmode="decimal" step="any" data-key="sample_ml" value="${data.sample_ml}" placeholder="10">
          </div>
          <div class="field">
            <label>Part A mass (g)</label>
            <input type="number" inputmode="decimal" step="any" data-key="sample_a_g" value="${data.sample_a_g}" placeholder="e.g. 10.2">
          </div>
          <div class="field">
            <label>Part B mass (g)</label>
            <input type="number" inputmode="decimal" step="any" data-key="sample_b_g" value="${data.sample_b_g}" placeholder="e.g. 9.8">
          </div>
        </div>
        <div class="density-row">
          <div class="density-chip">
            <div class="label">Part A density</div>
            <div class="value not-calibrated" data-rho="A">Not calibrated</div>
          </div>
          <div class="density-chip">
            <div class="label">Part B density</div>
            <div class="value not-calibrated" data-rho="B">Not calibrated</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 2. Mix ratio -->
    <div class="section">
      <div class="section-head">2 · Mix Ratio</div>
      <div class="section-body">
        <div class="row">
          <div class="field">
            <label>Part A</label>
            <input type="number" inputmode="decimal" step="any" data-key="ratio_a" value="${data.ratio_a}" placeholder="100">
          </div>
          <div class="field">
            <label>Part B</label>
            <input type="number" inputmode="decimal" step="any" data-key="ratio_b" value="${data.ratio_b}" placeholder="50">
          </div>
          <div class="field">
            <label>Basis</label>
            <select data-key="basis">
              <option value="weight" ${data.basis === "weight" ? "selected" : ""}>Weight</option>
              <option value="volume" ${data.basis === "volume" ? "selected" : ""}>Volume</option>
            </select>
          </div>
        </div>
        <p class="section-note">AQUARES = 100:50 by weight. Silicone = 1:1 by weight.</p>
      </div>
    </div>

    <!-- 3. Target volume -->
    <div class="section">
      <div class="section-head">3 · Model Volume</div>
      <div class="section-body">
        <div class="row">
          <div class="field">
            <label>Dice volume (mm³)</label>
            <input type="number" inputmode="decimal" step="any" data-key="target_mm3" value="10000" placeholder="10000" style="font-size:1.15rem;font-weight:600">
          </div>
        </div>
        <p class="section-note">1 000 mm³ = 1 ml. Enter the volume shown by Bambu Studio / Bambu Lab.</p>
      </div>
    </div>

    ${silicone ? `
    <!-- Mould geometry (silicone only) -->
    <div class="section">
      <div class="section-head">Silicone Mould Geometry</div>
      <div class="section-body">
        <div class="row">
          <div class="field">
            <label>Mould inner ⌀ (mm)</label>
            <input type="number" inputmode="decimal" step="any" data-key="mould_d" value="" placeholder="80">
          </div>
          <div class="field">
            <label>Mould inner height (mm)</label>
            <input type="number" inputmode="decimal" step="any" data-key="mould_h" value="" placeholder="60">
          </div>
        </div>
        <div class="mould-results" data-mould-results style="display:none">
          <div>Mould volume: <span class="val" data-mv></span></div>
          <div>Dice volume: <span class="val" data-dv></span></div>
          <div>Silicone needed: <span class="val" data-sv></span></div>
        </div>
        <p class="section-note">Measure the mould's <strong>internal</strong> diameter and usable internal height. The dice volume is subtracted.</p>
      </div>
    </div>
    ` : ""}

    <!-- 4. Calculate button -->
    <div class="actions">
      <button class="btn btn-primary btn-block" data-calc>Calculate</button>
      <button class="btn btn-ghost btn-block" data-clear>Clear</button>
    </div>

    <!-- Results -->
    <div class="section" data-results style="display:none">
      <div class="section-head">4 · Amount to Mix</div>
      <div class="section-body">
        <div class="results-grid">
          <div class="result-card">
            <div class="comp-label">Part A</div>
            <div class="big" data-r-a-g>—</div>
            <div class="small" data-r-a-ml>—</div>
          </div>
          <div class="result-card">
            <div class="comp-label">Part B</div>
            <div class="big" data-r-b-g>—</div>
            <div class="small" data-r-b-ml>—</div>
          </div>
        </div>
        <div class="result-total">
          <span class="label">Total mixed</span>
          <span class="value" data-r-total>—</span>
        </div>
        <p class="section-note" data-r-ratio></p>
      </div>
    </div>

    <div class="status-bar" data-status style="display:none"></div>
  `;
}

function switchTab(name) {
  activeTab = name;
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.textContent === name));
  document.querySelectorAll(".panel").forEach(p => p.classList.remove("active"));
  const panel = document.getElementById(`panel-${CSS.escape(name)}`);
  if (panel) panel.classList.add("active");
}

function wirePanel(name) {
  const panel = document.getElementById(`panel-${CSS.escape(name)}`);
  if (!panel) return;

  // Auto-calculate on any input change
  panel.querySelectorAll("input, select").forEach(el => {
    el.addEventListener("input", () => {
      autoSave(name);
      runCalc(name);
    });
    el.addEventListener("change", () => {
      autoSave(name);
      runCalc(name);
    });
  });

  // Calculate button
  const calcBtn = panel.querySelector("[data-calc]");
  if (calcBtn) calcBtn.addEventListener("click", () => runCalc(name, true));

  // Clear button
  const clearBtn = panel.querySelector("[data-clear]");
  if (clearBtn) clearBtn.addEventListener("click", () => clearResults(name));

  // Enter key on target_mm3 triggers calculate
  const targetInput = panel.querySelector('[data-key="target_mm3"]');
  if (targetInput) {
    targetInput.addEventListener("keydown", e => {
      if (e.key === "Enter") { e.preventDefault(); runCalc(name, true); }
    });
  }
}

function autoSave(name) {
  const panel = document.getElementById(`panel-${CSS.escape(name)}`);
  if (!panel) return;
  const data = { ...profiles[name] };
  panel.querySelectorAll("[data-key]").forEach(el => {
    const key = el.dataset.key;
    if (["ratio_a", "ratio_b", "basis", "sample_ml", "sample_a_g", "sample_b_g"].includes(key)) {
      data[key] = el.value;
    }
  });
  profiles[name] = data;
  saveProfiles(profiles);
}

function runCalc(name, showErrors = false) {
  const panel = document.getElementById(`panel-${CSS.escape(name)}`);
  if (!panel) return;

  const data = { ...profiles[name] };
  // Read current values from inputs (they may not be saved yet)
  panel.querySelectorAll("[data-key]").forEach(el => {
    data[el.dataset.key] = el.value;
  });

  const statusEl = panel.querySelector("[data-status]");
  const resultsSection = panel.querySelector("[data-results]");

  try {
    const diceVol = parseNum(data.target_mm3, "Dice volume");

    let mouldD = null, mouldH = null;
    if (isSilicone(name)) {
      if (data.mould_d !== "" && data.mould_h !== "") {
        mouldD = parseNum(data.mould_d, "Mould inner diameter");
        mouldH = parseNum(data.mould_h, "Mould internal height");
      }
    }

    const res = doCalculation(name, data, diceVol, mouldD, mouldH);

    // Update density chips
    updateDensity(panel, res.rhoA, res.rhoB);

    // Update mould results
    if (isSilicone(name) && res.mould.mouldVol) {
      const mouldResults = panel.querySelector("[data-mould-results]");
      mouldResults.style.display = "block";
      mouldResults.querySelector("[data-mv]").textContent =
        `${fmt(res.mould.mouldVol, 1)} mm³ (${fmt(res.mould.mouldVol / 1000, 3)} ml)`;
      mouldResults.querySelector("[data-dv]").textContent =
        `${fmt(res.mould.diceVol, 1)} mm³ (${fmt(res.mould.diceVol / 1000, 3)} ml)`;
      mouldResults.querySelector("[data-sv]").textContent =
        `${fmt(res.mould.siliconeVol, 1)} mm³ (${fmt(res.mould.siliconeVol / 1000, 3)} ml)`;
    }

    // Show results
    resultsSection.style.display = "block";
    panel.querySelector("[data-r-a-g]").textContent = `${fmt(res.massA_g)} g`;
    panel.querySelector("[data-r-a-ml]").textContent = `${fmt(res.volA)} ml`;
    panel.querySelector("[data-r-b-g]").textContent = `${fmt(res.massB_g)} g`;
    panel.querySelector("[data-r-b-ml]").textContent = `${fmt(res.volB)} ml`;

    const totalLabel = `${fmt(res.totalMl)} ml  (${fmt(res.volume_mm3, isSilicone(name) ? 1 : 0)} mm³)`;
    panel.querySelector("[data-r-total]").textContent = totalLabel;

    const ratioA = parseNum(data.ratio_a, "A ratio");
    const ratioB = parseNum(data.ratio_b, "B ratio");
    panel.querySelector("[data-r-ratio]").textContent =
      `Mix ratio ${fmt(ratioA, 3)} : ${fmt(ratioB, 3)} by ${data.basis}. ` +
      (isSilicone(name)
        ? "Silicone = mould volume − dice volume."
        : "Volume taken from Bambu Studio.") +
      " Allow extra for mixing-cup residue and bubbles.";

    // Status: success
    if (statusEl) {
      statusEl.style.display = "block";
      statusEl.className = "status-bar success";
      statusEl.textContent = "✓ Calculated successfully";
    }
  } catch (err) {
    // Show error
    resultsSection.style.display = "none";
    if (statusEl) {
      statusEl.style.display = "block";
      statusEl.className = "status-bar error";
      statusEl.textContent = err.message;
    }
    if (showErrors) {
      // Already shown in status bar
    }
  }
}

function updateDensity(panel, rhoA, rhoB) {
  const chipA = panel.querySelector('[data-rho="A"]');
  const chipB = panel.querySelector('[data-rho="B"]');
  chipA.textContent = `${fmt(rhoA, 4)} g/ml`;
  chipA.classList.remove("not-calibrated");
  chipB.textContent = `${fmt(rhoB, 4)} g/ml`;
  chipB.classList.remove("not-calibrated");
}

function clearResults(name) {
  const panel = document.getElementById(`panel-${CSS.escape(name)}`);
  if (!panel) return;
  const resultsSection = panel.querySelector("[data-results]");
  if (resultsSection) resultsSection.style.display = "none";

  const statusEl = panel.querySelector("[data-status]");
  if (statusEl) {
    statusEl.style.display = "block";
    statusEl.className = "status-bar";
    statusEl.textContent = "Result cleared.";
  }

  const mouldResults = panel.querySelector("[data-mould-results]");
  if (mouldResults) mouldResults.style.display = "none";
}

// ── Export / Import ──

document.getElementById("export-btn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(profiles, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "material_profiles.json";
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("import-btn").addEventListener("click", () => {
  document.getElementById("import-file").click();
});

document.getElementById("import-file").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const imported = JSON.parse(ev.target.result);
      for (const [name, data] of Object.entries(imported)) {
        if (typeof data === "object" && data !== null) {
          profiles[name] = { ...DEFAULT_PROFILES[name], ...data };
        }
      }
      saveProfiles(profiles);
      buildUI();
      switchTab(Object.keys(profiles)[0]);
    } catch (err) {
      alert("Import failed: " + err.message);
    }
  };
  reader.readAsText(file);
  e.target.value = "";
});

// ── Init ──
buildUI();
switchTab(activeTab);
