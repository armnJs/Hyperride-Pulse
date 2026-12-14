// HyperRide Pulse — BI & Operations Analytics Engine

const MARKETPLACE_DATA = {
  bengaluru: {
    label: "Bengaluru",
    baseRcr: 74.2,
    baseEtaDelta: 2.4,
    baseEarningsHr: 195,
    baseChurn30: 18.4,
    hexes: [
      { id: "89618925a3fffff", name: "Koramangala", demand: 420, supply: 265, stress: 86, etaDelta: 3.1, cancelRate: 24.5 },
      { id: "89618925b7fffff", name: "Bellandur", demand: 380, supply: 210, stress: 91, etaDelta: 3.8, cancelRate: 28.2 },
      { id: "89618925c3fffff", name: "ITPL / Whitefield", demand: 350, supply: 240, stress: 78, etaDelta: 2.7, cancelRate: 21.0 },
      { id: "89618925d3fffff", name: "Indiranagar", demand: 310, supply: 295, stress: 42, etaDelta: 1.1, cancelRate: 12.4 },
      { id: "89618925e3fffff", name: "HSR Layout", demand: 290, supply: 250, stress: 58, etaDelta: 1.8, cancelRate: 16.1 },
      { id: "89618925f3fffff", name: "MG Road", demand: 260, supply: 270, stress: 31, etaDelta: 0.9, cancelRate: 10.2 }
    ]
  },
  hyderabad: {
    label: "Hyderabad",
    baseRcr: 78.5,
    baseEtaDelta: 1.9,
    baseEarningsHr: 182,
    baseChurn30: 16.1,
    hexes: [
      { id: "8960a241a3fffff", name: "HITEC City", demand: 390, supply: 270, stress: 81, etaDelta: 2.6, cancelRate: 22.1 },
      { id: "8960a241b7fffff", name: "Gachibowli", demand: 340, supply: 225, stress: 84, etaDelta: 2.9, cancelRate: 23.8 },
      { id: "8960a241c3fffff", name: "Madhapur", demand: 310, supply: 280, stress: 52, etaDelta: 1.4, cancelRate: 14.5 },
      { id: "8960a241d3fffff", name: "Banjara Hills", demand: 230, supply: 235, stress: 35, etaDelta: 0.8, cancelRate: 11.0 },
      { id: "8960a241e3fffff", name: "Kukatpally", demand: 280, supply: 215, stress: 71, etaDelta: 2.2, cancelRate: 19.4 },
      { id: "8960a241f3fffff", name: "Secunderabad", demand: 250, supply: 245, stress: 40, etaDelta: 1.1, cancelRate: 12.8 }
    ]
  },
  delhi_ncr: {
    label: "Delhi NCR",
    baseRcr: 71.8,
    baseEtaDelta: 2.8,
    baseEarningsHr: 205,
    baseChurn30: 20.2,
    hexes: [
      { id: "893da112a3fffff", name: "CyberHub", demand: 450, supply: 270, stress: 92, etaDelta: 3.9, cancelRate: 29.1 },
      { id: "893da112b7fffff", name: "Connaught Place", demand: 370, supply: 310, stress: 61, etaDelta: 1.9, cancelRate: 17.5 },
      { id: "893da112c3fffff", name: "Noida Sec 62", demand: 330, supply: 220, stress: 83, etaDelta: 3.0, cancelRate: 24.0 },
      { id: "893da112d3fffff", name: "Hauz Khas", demand: 260, supply: 255, stress: 39, etaDelta: 1.0, cancelRate: 11.8 },
      { id: "893da112e3fffff", name: "Saket", demand: 275, supply: 230, stress: 64, etaDelta: 2.1, cancelRate: 18.2 },
      { id: "893da112f3fffff", name: "Dwarka", demand: 240, supply: 245, stress: 34, etaDelta: 0.9, cancelRate: 10.6 }
    ]
  }
};

const TIME_SLICE_MODIFIERS = {
  peak_am: { rcr: -4.2, eta: +0.9, earn: +22, churn: +1.1, demandMult: 1.25 },
  midday: { rcr: +5.1, eta: -0.7, earn: -18, churn: -0.8, demandMult: 0.78 },
  peak_pm: { rcr: -5.4, eta: +1.2, earn: +28, churn: +1.4, demandMult: 1.32 },
  late_night: { rcr: -2.1, eta: +0.4, earn: +12, churn: +0.5, demandMult: 0.85 }
};

let state = {
  city: "bengaluru",
  timeSlice: "peak_am",
  selectedHexId: null,
  repositionedHexes: new Set(),
  charts: {}
};

// Chart.js global defaults for dark BI theme
Chart.defaults.color = "#8b9bb4";
Chart.defaults.borderColor = "#253047";
Chart.defaults.font.family = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

function destroyChart(key) {
  if (state.charts[key]) {
    state.charts[key].destroy();
    delete state.charts[key];
  }
}

function getSliceMetrics() {
  const city = MARKETPLACE_DATA[state.city];
  const mod = TIME_SLICE_MODIFIERS[state.timeSlice];
  return {
    rcr: +(city.baseRcr + mod.rcr).toFixed(1),
    etaDelta: +(city.baseEtaDelta + mod.eta).toFixed(1),
    earningsHr: Math.round(city.baseEarningsHr + mod.earn),
    churn30: +(city.baseChurn30 + mod.churn).toFixed(1),
    demandMult: mod.demandMult,
    hexes: city.hexes.map(h => {
      const boosted = state.repositionedHexes.has(h.id);
      const supply = boosted ? Math.round(h.supply * 1.28) : h.supply;
      const demand = Math.round(h.demand * mod.demandMult);
      const ratio = +(supply / demand).toFixed(2);
      const stress = boosted ? Math.max(25, h.stress - 28) : h.stress;
      return { ...h, supply, demand, ratio, stress, boosted };
    })
  };
}

// 1. Executive Operations Control
function renderExec() {
  const m = getSliceMetrics();
  const kpis = [
    {
      label: "Ride Completion Rate (RCR)",
      value: `${m.rcr}%`,
      delta: m.rcr >= 75 ? "On Target (≥75%)" : "Below 75% Guardrail",
      cls: m.rcr >= 75 ? "ok" : "bad"
    },
    {
      label: "Median ETA P-Delta",
      value: `+${m.etaDelta} min`,
      delta: m.etaDelta <= 2.0 ? "Healthy (<2.0m)" : "4W Routing Bias Detected",
      cls: m.etaDelta <= 2.0 ? "ok" : "warn"
    },
    {
      label: "Captain Net Earnings / Hr",
      value: `₹${m.earningsHr}`,
      delta: m.earningsHr >= 190 ? "Above ₹190 Benchmark" : "Below ₹190 Benchmark",
      cls: m.earningsHr >= 190 ? "ok" : "warn"
    },
    {
      label: "30-Day Captain Churn",
      value: `${m.churn30}%`,
      delta: m.churn30 <= 17 ? "Controlled" : "Elevated (>17% Threshold)",
      cls: m.churn30 <= 17 ? "ok" : "bad"
    }
  ];

  document.getElementById("execKpiGrid").innerHTML = kpis.map(k => `
    <div class="kpi-card">
      <div class="kpi-label">${k.label}</div>
      <div class="kpi-value">${k.value}</div>
      <div class="kpi-delta ${k.cls}">${k.delta}</div>
    </div>
  `).join("");

  const alerts = [
    {
      critical: true,
      title: `${MARKETPLACE_DATA[state.city].hexes[1].name}: Supply Deficit Spike`,
      desc: "Demand-to-Supply ratio > 1.7x. Recommend 1-click Reposition Incentive in H3 Tab."
    },
    {
      critical: false,
      title: "ETA P-Delta Drift (+2.4m to +3.8m)",
      desc: "OSRM/4-wheeler routing over-predicts speed on arterial roads; calibrate 2W trajectory model."
    },
    {
      critical: false,
      title: "Captain Churn Leading Signal",
      desc: "14% of active captains logged 3+ consecutive trips with >15 min unpaid transit."
    }
  ];

  document.getElementById("execAlertsList").innerHTML = alerts.map(a => `
    <div class="alert-item ${a.critical ? "critical" : ""}">
      <strong>${a.title}</strong>
      <span>${a.desc}</span>
    </div>
  `).join("");

  const recs = [
    {
      critical: m.rcr < 75,
      title: `RCR (${m.rcr}% vs ≥75% Guardrail) — ${m.rcr < 75 ? "Action Needed" : "Upside Opportunity"}`,
      desc: m.rcr < 75
        ? "Dispatch ₹40/ride Reposition Incentives in top deficit H3 hexes and cap dispatch radius at 2.0 km to cut en-route cancellations."
        : "RCR is above guardrail. Test lowering surge by 0.05x in balanced hexes to capture higher rider conversion."
    },
    {
      critical: m.etaDelta > 2.0,
      title: `ETA P-Delta (+${m.etaDelta}m vs ≤2.0m Guardrail) — ${m.etaDelta > 2.0 ? "Action Needed" : "Healthy"}`,
      desc: m.etaDelta > 2.0
        ? "Recalibrate 2-wheeler speed profiles on arterial roads to eliminate 4W routing bias and keep pickup ETAs under the 6.5m drop-off tipping point."
        : "ETA accuracy is within guardrail; maintain current 2W trajectory weights."
    },
    {
      critical: m.earningsHr < 190 || m.churn30 > 17,
      title: `Captain Economics & Churn (₹${m.earningsHr}/hr, ${m.churn30}% Churn) — ${m.churn30 > 17 ? "Action Needed" : "Healthy"}`,
      desc: "Shift flat bonuses to cluster-specific earnings guarantees during peak windows and trigger retention outreach for captains with 3+ trips >15m unpaid transit."
    }
  ];

  document.getElementById("execRecommendations").innerHTML = recs.map(r => `
    <div class="alert-item ${r.critical ? "critical" : ""}">
      <strong>${r.title}</strong>
      <span>${r.desc}</span>
    </div>
  `).join("");

  destroyChart("execHourly");
  const hours = ["6AM", "8AM", "10AM", "12PM", "2PM", "4PM", "6PM", "8PM", "10PM"];
  const baseReq = [180, 460, 410, 260, 240, 310, 510, 470, 290];
  const baseCap = [170, 310, 300, 250, 235, 270, 330, 320, 240];
  const reqData = baseReq.map(v => Math.round(v * m.demandMult));
  const capData = baseCap.map(v => Math.round(v * (0.85 + (m.rcr - 70) * 0.015)));

  state.charts.execHourly = new Chart(document.getElementById("execHourlyChart"), {
    type: "line",
    data: {
      labels: hours,
      datasets: [
        {
          label: "Ride Requests",
          data: reqData,
          borderColor: "#f59e0b",
          backgroundColor: "rgba(245, 158, 11, 0.12)",
          tension: 0.35,
          fill: true
        },
        {
          label: "Active Captains",
          data: capData,
          borderColor: "#38bdf8",
          tension: 0.35
        }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false }
  });
}

// 2. Funnel & Cancellations
function renderFunnel() {
  const m = getSliceMetrics();
  const searches = Math.round(10000 * m.demandMult);
  const fareViewed = Math.round(searches * 0.84);
  const reqSent = Math.round(fareViewed * 0.82);
  const matched = Math.round(reqSent * (0.76 + (m.rcr - 70) * 0.006));
  const pickup = Math.round(matched * (0.86 + (m.rcr - 70) * 0.003));
  const completed = Math.round(reqSent * (m.rcr / 100));

  destroyChart("funnel");
  state.charts.funnel = new Chart(document.getElementById("funnelChart"), {
    type: "bar",
    data: {
      labels: ["Search", "Fare Viewed", "Request Sent", "Captain Matched", "Pickup Complete", "Ride Completed"],
      datasets: [{
        label: "Sessions / Rides",
        data: [searches, fareViewed, reqSent, matched, pickup, completed],
        backgroundColor: ["#38bdf8", "#38bdf8", "#f59e0b", "#f59e0b", "#10b981", "#10b981"],
        borderRadius: 6
      }]
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } }
    }
  });

  const etaFactor = Math.max(0.6, m.etaDelta / 2.4);
  destroyChart("cancelBreakdown");
  state.charts.cancelBreakdown = new Chart(document.getElementById("cancelBreakdownChart"), {
    type: "bar",
    data: {
      labels: ["Unfavorable Dest.", "Low Fare / No Surge", "High ETA (>6.5m)", "Dry Zone Return", "Rider Changed Mind"],
      datasets: [
        {
          label: "Captain Initiated (%)",
          data: [34, 24, Math.round(12 * etaFactor), 18, 0],
          backgroundColor: "#ef4444",
          borderRadius: 4
        },
        {
          label: "Rider Initiated (%)",
          data: [0, 8, Math.round(29 * etaFactor), 0, 15],
          backgroundColor: "#f59e0b",
          borderRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { x: { stacked: true }, y: { stacked: true } }
    }
  });

  destroyChart("etaElasticity");
  state.charts.etaElasticity = new Chart(document.getElementById("etaElasticityChart"), {
    type: "line",
    data: {
      labels: ["2 min", "3 min", "4 min", "5 min", "6 min", "6.5 min", "7 min", "8 min", "10 min"],
      datasets: [{
        label: "Rider Cancellation Probability (%)",
        data: [4, 6, 9, 13, 19, 27, 38, 52, 68],
        borderColor: "#ef4444",
        backgroundColor: "rgba(239, 68, 68, 0.14)",
        tension: 0.35,
        fill: true
      }]
    },
    options: { responsive: true, maintainAspectRatio: false }
  });
}

// 3. H3 Spatial Hex-Grid
function renderH3() {
  const m = getSliceMetrics();
  if (!state.selectedHexId) state.selectedHexId = m.hexes[0].id;

  const container = document.getElementById("hexGridContainer");
  container.innerHTML = m.hexes.map(h => {
    const status = h.ratio >= 0.9 ? "ok" : h.ratio >= 0.7 ? "mid" : "bad";
    const selected = h.id === state.selectedHexId ? "selected" : "";
    return `
      <div class="hex-tile ${status} ${selected}" data-hex="${h.id}">
        <div class="hex-name">${h.name} ${h.boosted ? "⚡" : ""}</div>
        <div class="hex-id">${h.id}</div>
        <div class="hex-metrics">
          <span>S/D: <strong>${h.ratio}</strong></span>
          <span>Stress: <strong>${h.stress}</strong></span>
        </div>
      </div>
    `;
  }).join("");

  container.querySelectorAll(".hex-tile").forEach(el => {
    el.addEventListener("click", () => {
      state.selectedHexId = el.dataset.hex;
      renderH3();
    });
  });

  const sel = m.hexes.find(h => h.id === state.selectedHexId) || m.hexes[0];
  document.getElementById("selectedHexBadge").textContent = sel.name;
  document.getElementById("hexDetailPanel").innerHTML = `
    <div class="detail-row"><span>H3 Index (Res 9)</span><strong>${sel.id}</strong></div>
    <div class="detail-row"><span>Active Demand</span><strong>${sel.demand} req/hr</strong></div>
    <div class="detail-row"><span>Available Captains</span><strong>${sel.supply}</strong></div>
    <div class="detail-row"><span>Supply / Demand Ratio</span><strong>${sel.ratio}x</strong></div>
    <div class="detail-row"><span>ETA P-Delta</span><strong>+${sel.etaDelta} min</strong></div>
    <div class="detail-row"><span>Cancellation Rate</span><strong>${sel.cancelRate}%</strong></div>
    <button class="btn-primary" id="repositionBtn">
      ${sel.boosted ? "✓ Reposition Incentive Active (+28% Supply)" : "⚡ Dispatch Reposition Incentive (₹40/ride)"}
    </button>
  `;

  document.getElementById("repositionBtn").addEventListener("click", () => {
    if (state.repositionedHexes.has(sel.id)) {
      state.repositionedHexes.delete(sel.id);
    } else {
      state.repositionedHexes.add(sel.id);
    }
    renderH3();
  });
}

// 4. Captain Economics & Retention
function renderCaptain() {
  const m = getSliceMetrics();
  const net = m.earningsHr;
  const gross = net + 120;

  destroyChart("captainWaterfall");
  state.charts.captainWaterfall = new Chart(document.getElementById("captainWaterfallChart"), {
    type: "bar",
    data: {
      labels: ["Gross Fare/hr", "Platform Comm.", "Fuel Burn", "Deadhead Mileage", "Net Take-Home"],
      datasets: [{
        label: "₹ per Online Hour",
        data: [gross, -55, -42, -23, net],
        backgroundColor: ["#38bdf8", "#ef4444", "#f59e0b", "#f59e0b", "#10b981"],
        borderRadius: 6
      }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
  });

  destroyChart("cohortRetention");
  state.charts.cohortRetention = new Chart(document.getElementById("cohortRetentionChart"), {
    type: "line",
    data: {
      labels: ["Day 1", "Day 7", "Day 14", "Day 30", "Day 60", "Day 90"],
      datasets: [
        {
          label: "Healthy Cohort (≤10m Unpaid Transit)",
          data: [100, 88, 82, 76, 70, 66],
          borderColor: "#10b981",
          tension: 0.3
        },
        {
          label: "High-Risk Cohort (>15m Unpaid Transit)",
          data: [100, 68, 52, 39, 28, 21],
          borderColor: "#ef4444",
          tension: 0.3
        }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false }
  });
}

// 5. Policy Sandbox (Switchback Simulator)
function renderSandbox() {
  const surge = parseFloat(document.getElementById("surgeSlider").value);
  const bonus = parseInt(document.getElementById("bonusSlider").value, 10);
  const radius = parseFloat(document.getElementById("radiusSlider").value);

  document.getElementById("surgeVal").textContent = `${surge.toFixed(2)}x`;
  document.getElementById("bonusVal").textContent = `₹${bonus}`;
  document.getElementById("radiusVal").textContent = `${radius.toFixed(1)} km`;

  // Simple econometric elasticity simulation
  const baseRcr = 74.2;
  const baseMargin = 14.5;
  const baseChurn = 18.4;

  const rcrDelta = (surge - 1.2) * 8.5 + (bonus - 120) * 0.025 - Math.max(0, radius - 2.0) * 2.8;
  const marginDelta = (surge - 1.2) * 11.0 - (bonus - 120) * 0.032;
  const churnDelta = -(bonus - 120) * 0.02 + Math.max(0, radius - 2.0) * 1.4;

  const cards = [
    { label: "Predicted RCR", val: `${(baseRcr + rcrDelta).toFixed(1)}%`, delta: rcrDelta, unit: "%" },
    { label: "Net Take-Rate Margin", val: `${(baseMargin + marginDelta).toFixed(1)}%`, delta: marginDelta, unit: "%" },
    { label: "30-Day Churn", val: `${(baseChurn + churnDelta).toFixed(1)}%`, delta: churnDelta, unit: "%", invert: true }
  ];

  document.getElementById("sandboxImpactGrid").innerHTML = cards.map(c => {
    const good = c.invert ? c.delta <= 0 : c.delta >= 0;
    const sign = c.delta >= 0 ? "+" : "";
    return `
      <div class="impact-card">
        <div class="label">${c.label}</div>
        <div class="val">${c.val}</div>
        <div class="delta ${good ? "ok" : "bad"}" style="color: ${good ? "var(--ok)" : "var(--bad)"}">
          ${sign}${c.delta.toFixed(2)}${c.unit} vs baseline
        </div>
      </div>
    `;
  }).join("");
}

// Navigation & Event Listeners
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

document.getElementById("cityFilter").addEventListener("change", e => {
  state.city = e.target.value;
  state.selectedHexId = null;
  state.repositionedHexes.clear();
  renderAll();
});

document.getElementById("timeSliceFilter").addEventListener("change", e => {
  state.timeSlice = e.target.value;
  renderAll();
});

["surgeSlider", "bonusSlider", "radiusSlider"].forEach(id => {
  document.getElementById(id).addEventListener("input", renderSandbox);
});

document.getElementById("resetSandboxBtn").addEventListener("click", () => {
  document.getElementById("surgeSlider").value = 1.2;
  document.getElementById("bonusSlider").value = 120;
  document.getElementById("radiusSlider").value = 2.0;
  renderSandbox();
});

function renderAll() {
  renderExec();
  renderFunnel();
  renderH3();
  renderCaptain();
  renderSandbox();
}

async function loadTelemetrySummary() {
  try {
    const res = await fetch("data/telemetry_summary.json");
    if (!res.ok) return;
    const summary = await res.json();

    if (summary.cities) {
      for (const [cityKey, metrics] of Object.entries(summary.cities)) {
        const city = MARKETPLACE_DATA[cityKey];
        if (!city) continue;
        if (typeof metrics.rcr_pct === "number") city.baseRcr = metrics.rcr_pct;
        if (typeof metrics.avg_eta_p_delta_min === "number") city.baseEtaDelta = metrics.avg_eta_p_delta_min;
      }
    }

    if (summary.clusters) {
      for (const [clusterName, metrics] of Object.entries(summary.clusters)) {
        const city = MARKETPLACE_DATA[metrics.city];
        if (!city) continue;
        const hex = city.hexes.find(h => h.name === clusterName || h.name.startsWith(clusterName + " "));
        if (!hex) continue;
        if (typeof metrics.cancel_rate_pct === "number") hex.cancelRate = metrics.cancel_rate_pct;
        if (typeof metrics.avg_eta_p_delta_min === "number") hex.etaDelta = metrics.avg_eta_p_delta_min;
      }
    }

    renderAll();
  } catch {
    // Silent fallback to hardcoded MARKETPLACE_DATA (e.g. when opened via file://)
  }
}

renderAll();
loadTelemetrySummary();
