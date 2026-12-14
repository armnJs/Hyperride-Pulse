(function () {
  function applyRole(role) {
    const sandboxBtn = document.querySelector('.tab-btn[data-tab="sandbox"]');
    const pipelineBtn = document.querySelector('.tab-btn[data-tab="pipeline"]');
    const sandboxInputs = document.querySelectorAll('#tab-sandbox input[type="range"], #resetSandboxBtn');
    const repositionBtn = document.getElementById("repositionBtn");

    // Reset all
    if (sandboxBtn) sandboxBtn.style.display = "";
    if (pipelineBtn) pipelineBtn.style.display = "";
    sandboxInputs.forEach(el => { el.disabled = false; el.style.opacity = "1"; });
    if (repositionBtn) { repositionBtn.disabled = false; repositionBtn.style.opacity = "1"; }

    if (role === "city_ops") {
      if (sandboxBtn) sandboxBtn.style.display = "none";
      if (pipelineBtn) pipelineBtn.style.display = "none";
      const activeTab = document.querySelector(".tab-btn.active");
      if (activeTab && (activeTab.dataset.tab === "sandbox" || activeTab.dataset.tab === "pipeline")) {
        document.querySelector('.tab-btn[data-tab="exec"]')?.click();
      }
    } else if (role === "exec_readonly") {
      sandboxInputs.forEach(el => { el.disabled = true; el.style.opacity = "0.5"; });
      if (repositionBtn) {
        repositionBtn.disabled = true;
        repositionBtn.style.opacity = "0.5";
        repositionBtn.title = "Read-only in Executive view";
      }
    }
  }

  function initRbac() {
    const controls = document.querySelector(".topbar-controls");
    if (!controls || document.getElementById("roleFilter")) return;

    const group = document.createElement("div");
    group.className = "filter-group";
    group.innerHTML = `
      <label for="roleFilter">Role</label>
      <select id="roleFilter">
        <option value="admin">Data Analyst (Admin)</option>
        <option value="city_ops">City Ops</option>
        <option value="exec_readonly">Executive (Read-Only)</option>
      </select>
    `;
    controls.insertBefore(group, controls.firstChild);

    const select = document.getElementById("roleFilter");
    select.addEventListener("change", e => applyRole(e.target.value));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initRbac);
  } else {
    initRbac();
  }
})();
