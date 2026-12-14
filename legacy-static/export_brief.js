(function () {
  function initExportBrief() {
    const controls = document.querySelector(".topbar-controls");
    if (!controls || document.getElementById("exportBriefBtn")) return;

    const btn = document.createElement("button");
    btn.id = "exportBriefBtn";
    btn.type = "button";
    btn.className = "btn-secondary";
    btn.textContent = "Export PDF Brief";
    controls.appendChild(btn);

    btn.addEventListener("click", () => {
      const citySelect = document.getElementById("cityFilter");
      const timeSelect = document.getElementById("timeSliceFilter");
      const city = citySelect ? citySelect.options[citySelect.selectedIndex].text : "Unknown City";
      const timeSlice = timeSelect ? timeSelect.options[timeSelect.selectedIndex].text : "Unknown Time Slice";

      const kpiCards = Array.from(document.querySelectorAll("#execKpiGrid .kpi-card")).map(card => ({
        label: card.querySelector(".kpi-label")?.textContent?.trim() || "",
        value: card.querySelector(".kpi-value")?.textContent?.trim() || "",
        delta: card.querySelector(".kpi-delta")?.textContent?.trim() || ""
      }));

      const { jsPDF } = window.jspdf || {};
      if (!jsPDF) {
        alert("PDF library failed to load. Please check your internet connection.");
        return;
      }

      const doc = new jsPDF({ unit: "pt", format: "a4" });
      let y = 50;

      // Header
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.text("HyperRide Pulse — Executive Brief", 44, y);
      y += 22;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(`City: ${city}   |   Time Slice: ${timeSlice}   |   Generated: ${new Date().toLocaleString()}`, 44, y);
      y += 16;

      doc.setDrawColor(200);
      doc.line(44, y, 550, y);
      y += 26;

      // KPIs Section
      doc.setTextColor(20);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.text("1. Key Marketplace KPIs", 44, y);
      y += 20;

      doc.setFontSize(11);
      kpiCards.forEach(k => {
        doc.setFont("helvetica", "bold");
        doc.text(`${k.label}:`, 54, y);
        doc.setFont("helvetica", "normal");
        doc.text(`${k.value}  (${k.delta})`, 240, y);
        y += 20;
      });

      y += 16;

      // Recommended Actions
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.text("2. Recommended Operations Actions", 44, y);
      y += 20;

      const actions = [
        "1. Dispatch Reposition Incentives (INR 40/ride) to high-stress H3 deficit clusters.",
        "2. Calibrate 2-wheeler ETA model on arterial roads to reduce P-Delta > 6.5 min.",
        "3. Flag captains with 3+ consecutive >15 min unpaid transit trips for retention outreach.",
        "4. Validate surge & milestone bonus changes via a 2-week geofenced switchback test."
      ];

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      actions.forEach(line => {
        doc.text(line, 54, y, { maxWidth: 490 });
        y += 20;
      });

      doc.save("hyperride_executive_brief.pdf");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initExportBrief);
  } else {
    initExportBrief();
  }
})();
