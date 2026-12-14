(function () {
  function initPipelineTab() {
    const tabNav = document.querySelector(".tab-nav");
    const mainContent = document.querySelector(".main-content");
    if (!tabNav || !mainContent || document.getElementById("tab-pipeline")) {
      return;
    }

    // 1. Add 6th tab button
    const tabBtn = document.createElement("button");
    tabBtn.className = "tab-btn";
    tabBtn.dataset.tab = "pipeline";
    tabBtn.textContent = "6. Pipeline & Data Quality";
    tabNav.appendChild(tabBtn);

    // 2. Add corresponding tab panel
    const tabPanel = document.createElement("section");
    tabPanel.id = "tab-pipeline";
    tabPanel.className = "tab-panel";
    tabPanel.innerHTML = `
      <div class="section-header">
        <div>
          <h2>Pipeline &amp; Data Quality</h2>
          <p class="muted">End-to-end ingestion, deduplication, validation, and imputation summary.</p>
        </div>
        <span class="analyst-tag">Analyst Lens: Data Engineering</span>
      </div>

      <div class="card" style="margin-bottom: 1.25rem;">
        <div class="card-header">
          <h3>3-Stage Pipeline Summary</h3>
          <span class="badge">Batch Run</span>
        </div>
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; padding: 0.75rem 0;">
          <div style="flex: 1; min-width: 160px; padding: 1rem; border-radius: 8px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); text-align: center;">
            <div class="muted" style="font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.04em;">Stage 1: Ingestion</div>
            <div style="font-size: 1.5rem; font-weight: 700; margin-top: 0.25rem;">518 Raw</div>
          </div>
          <div style="font-size: 1.25rem; font-weight: 700; opacity: 0.6;">&rarr;</div>
          <div style="flex: 1; min-width: 160px; padding: 1rem; border-radius: 8px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); text-align: center;">
            <div class="muted" style="font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.04em;">Stage 2: Validation</div>
            <div style="font-size: 1.5rem; font-weight: 700; margin-top: 0.25rem;">480 Clean</div>
          </div>
          <div style="font-size: 1.25rem; font-weight: 700; opacity: 0.6;">&rarr;</div>
          <div style="flex: 1; min-width: 160px; padding: 1rem; border-radius: 8px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); text-align: center;">
            <div class="muted" style="font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.04em;">Stage 3: Export</div>
            <div style="font-size: 1.5rem; font-weight: 700; margin-top: 0.25rem;">Telemetry JSON</div>
          </div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="card">
          <div class="card-header">
            <h3>Duplicates Dropped</h3>
            <span class="badge warn">Dedup</span>
          </div>
          <div style="font-size: 1.75rem; font-weight: 700; margin: 0.25rem 0;">18</div>
          <p class="muted" style="margin: 0; font-size: 0.85rem;">18 duplicates dropped during ingestion</p>
        </div>

        <div class="card">
          <div class="card-header">
            <h3>Missing Timestamps Dropped</h3>
            <span class="badge warn">Schema</span>
          </div>
          <div style="font-size: 1.75rem; font-weight: 700; margin: 0.25rem 0;">20</div>
          <p class="muted" style="margin: 0; font-size: 0.85rem;">20 missing timestamps dropped</p>
        </div>

        <div class="card">
          <div class="card-header">
            <h3>Invalid ETAs Fixed</h3>
            <span class="badge">Sanitized</span>
          </div>
          <div style="font-size: 1.75rem; font-weight: 700; margin: 0.25rem 0;">45</div>
          <p class="muted" style="margin: 0; font-size: 0.85rem;">45 invalid ETAs fixed</p>
        </div>

        <div class="card">
          <div class="card-header">
            <h3>Missing Fares Imputed</h3>
            <span class="badge">Imputed</span>
          </div>
          <div style="font-size: 1.75rem; font-weight: 700; margin: 0.25rem 0;">14</div>
          <p class="muted" style="margin: 0; font-size: 0.85rem;">14 missing fares imputed</p>
        </div>
      </div>
    `;
    mainContent.appendChild(tabPanel);

    // 3. Wire tab click handler
    tabBtn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
      tabBtn.classList.add("active");
      tabPanel.classList.add("active");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPipelineTab);
  } else {
    initPipelineTab();
  }
})();
