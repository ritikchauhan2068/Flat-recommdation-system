(function () {
  const BEDROOM_COLORS = {
    1: "#1f77b4",
    2: "#ff7f0e",
    3: "#2ca02c",
    4: "#d62728",
    5: "#9467bd",
    6: "#8c564b",
    7: "#e377c2",
    8: "#7f7f7f",
    9: "#bcbd22",
    10: "#17becf",
  };

  const PIE_COLORS = [
    "#636efa",
    "#ef553b",
    "#00cc96",
    "#ab63fa",
    "#ffa15a",
    "#19d3f3",
    "#ff6692",
    "#b6e880",
  ];

  const WORD_COLORS = [
    "#38bdf8",
    "#34d399",
    "#fbbf24",
    "#f472b6",
    "#a78bfa",
    "#fb923c",
    "#2dd4bf",
    "#e2e8f0",
  ];

  let predictorLoaded = false;
  let analyticsLoaded = false;
  let analyticsData = null;
  let recommendLoaded = false;

  let sectorMapInstance = null;
  let scatterChartInstance = null;
  let pieChartInstance = null;
  let distChartInstance = null;

  // Navigation
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("sidebarOverlay");
  const menuBtn = document.getElementById("mobileMenuBtn");
  const menuIcon = document.getElementById("mobileMenuIcon");

  function setMobileMenu(open) {
    sidebar.classList.toggle("open", open);
    overlay.classList.toggle("open", open);
    overlay.classList.toggle("hidden", !open);
    menuIcon.innerHTML = open ? "&#10005;" : "&#9776;";
  }

  menuBtn.addEventListener("click", () => {
    setMobileMenu(!sidebar.classList.contains("open"));
  });

  overlay.addEventListener("click", () => setMobileMenu(false));

  function showPage(pageKey) {
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.page === pageKey);
    });
    document.querySelectorAll(".page").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `page-${pageKey}`);
    });
    setMobileMenu(false);

    if (pageKey === "predictor" && !predictorLoaded) {
      loadPredictor();
    } else if (pageKey === "analysis") {
      if (!analyticsLoaded) {
        loadAnalytics();
      } else if (sectorMapInstance) {
        setTimeout(() => sectorMapInstance.invalidateSize(), 60);
      }
    } else if (pageKey === "recommend" && !recommendLoaded) {
      loadRecommendMeta();
    }
  }

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => showPage(btn.dataset.page));
  });
  document.querySelectorAll("[data-goto]").forEach((btn) => {
    btn.addEventListener("click", () => showPage(btn.dataset.goto));
  });

  function fillSelect(el, items, defaultVal, formatter) {
    el.innerHTML = "";
    items.forEach((v) => {
      const opt = document.createElement("option");
      opt.value = String(v);
      opt.textContent = formatter ? formatter(v) : String(v);
      if (defaultVal !== undefined && String(v) === String(defaultVal)) {
        opt.selected = true;
      }
      el.appendChild(opt);
    });
  }

  function showError(el, msg) {
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function hideEl(el) {
    el.classList.add("hidden");
  }

  // 1. Price Predictor
  async function loadPredictor() {
    const loading = document.getElementById("predictorLoading");
    const form = document.getElementById("predictorForm");
    const errEl = document.getElementById("predictorError");

    try {
      const res = await fetch("/api/price/options");
      const data = await res.json();
      const opts = data.options;
      const metrics = data.metrics;

      fillSelect(document.getElementById("p_property_type"), opts.property_type, opts.property_type[0]);
      fillSelect(document.getElementById("p_sector"), opts.sector, opts.sector[0]);
      fillSelect(document.getElementById("p_bedRoom"), opts.bedRoom, opts.bedRoom[2] ?? opts.bedRoom[0]);
      fillSelect(document.getElementById("p_bathroom"), opts.bathroom, opts.bathroom[1] ?? opts.bathroom[0]);
      fillSelect(document.getElementById("p_balcony"), opts.balcony, opts.balcony[2] ?? opts.balcony[0]);
      fillSelect(document.getElementById("p_agePossession"), opts.agePossession, opts.agePossession[1] ?? opts.agePossession[0]);
      fillSelect(document.getElementById("p_servant_room"), opts.servant_room, 0, (v) => Number(v).toFixed(1));
      fillSelect(document.getElementById("p_store_room"), opts.store_room, 0, (v) => Number(v).toFixed(1));
      fillSelect(document.getElementById("p_furnishing_type"), opts.furnishing_type, opts.furnishing_type[2] ?? opts.furnishing_type[0]);
      fillSelect(document.getElementById("p_luxury_category"), opts.luxury_category, opts.luxury_category[2] ?? opts.luxury_category[0]);
      fillSelect(document.getElementById("p_floor_category"), opts.floor_category, opts.floor_category[2] ?? opts.floor_category[0]);

      form.dataset.metrics = metrics ? JSON.stringify(metrics) : "";
      hideEl(loading);
      form.classList.remove("hidden");
      predictorLoaded = true;
    } catch {
      loading.textContent = "Failed to load predictor options.";
      showError(errEl, "Failed to load predictor options.");
    }
  }

  document.getElementById("predictorForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("predictorError");
    const resBox = document.getElementById("predictorResult");
    const resText = document.getElementById("predictorResultText");
    const metricsText = document.getElementById("predictorMetricsText");
    const btn = document.getElementById("predictBtn");

    hideEl(errEl);
    hideEl(resBox);

    const areaVal = Number(document.getElementById("p_built_up_area").value);
    if (!Number.isFinite(areaVal) || areaVal <= 0) {
      showError(errEl, "Built Up Area must be greater than 0.");
      return;
    }

    const payload = {
      property_type: document.getElementById("p_property_type").value,
      sector: document.getElementById("p_sector").value,
      bedRoom: Number(document.getElementById("p_bedRoom").value),
      bathroom: Number(document.getElementById("p_bathroom").value),
      balcony: document.getElementById("p_balcony").value,
      agePossession: document.getElementById("p_agePossession").value,
      built_up_area: areaVal,
      servant_room: Number(document.getElementById("p_servant_room").value),
      store_room: Number(document.getElementById("p_store_room").value),
      furnishing_type: document.getElementById("p_furnishing_type").value,
      luxury_category: document.getElementById("p_luxury_category").value,
      floor_category: document.getElementById("p_floor_category").value,
    };

    btn.disabled = true;
    btn.textContent = "Predicting...";
    try {
      const res = await fetch("/api/price/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(errEl, data.error || "Prediction failed.");
      } else {
        resText.textContent = `The price of the flat is between ${data.low} Cr and ${data.high} Cr`;
        const metricsRaw = document.getElementById("predictorForm").dataset.metrics;
        if (metricsRaw) {
          const m = JSON.parse(metricsRaw);
          metricsText.textContent = `Ridge regression model trained on ${Number(m.samples).toLocaleString()} Gurgaon properties (log R² = ${m.r2Log}, holdout MAE = ${m.maeCr} Cr).`;
        } else {
          metricsText.textContent = "";
        }
        resBox.classList.remove("hidden");
      }
    } catch {
      showError(errEl, "Network error while predicting price.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Predict";
    }
  });

  // 2. Analysis App
  function iceFireColor(t) {
    const clamped = Math.max(0, Math.min(1, t));
    if (clamped < 0.25) return "#3b4cc0";
    if (clamped < 0.5) return "#38bdf8";
    if (clamped < 0.75) return "#f59e0b";
    return "#dc2626";
  }

  function renderSectorMap(sectors) {
    const container = document.getElementById("sectorMap");
    if (sectorMapInstance) {
      sectorMapInstance.remove();
      sectorMapInstance = null;
    }
    if (!sectors.length) return;

    const avgLat = sectors.reduce((s, x) => s + x.latitude, 0) / sectors.length;
    const avgLon = sectors.reduce((s, x) => s + x.longitude, 0) / sectors.length;

    const map = L.map(container).setView([avgLat, avgLon], 11);
    sectorMapInstance = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    const ppsfVals = sectors.map((s) => s.price_per_sqft);
    const minPpsf = Math.min(...ppsfVals);
    const maxPpsf = Math.max(...ppsfVals);
    const areaVals = sectors.map((s) => s.built_up_area);
    const minArea = Math.min(...areaVals);
    const maxArea = Math.max(...areaVals);

    sectors.forEach((s) => {
      const pNorm = (s.price_per_sqft - minPpsf) / (maxPpsf - minPpsf || 1);
      const aNorm = (s.built_up_area - minArea) / (maxArea - minArea || 1);
      L.circleMarker([s.latitude, s.longitude], {
        radius: 5 + aNorm * 14,
        fillColor: iceFireColor(pNorm),
        color: "#1e293b",
        weight: 0.8,
        opacity: 0.9,
        fillOpacity: 0.78,
      })
        .bindTooltip(
          `<div style="font-size:12px;line-height:1.4">
            <strong>${escapeHtml(s.sector)}</strong><br/>
            Price/Sqft: ₹${s.price_per_sqft.toLocaleString()}<br/>
            Avg Price: ₹${s.price} Cr<br/>
            Avg Area: ${s.built_up_area.toLocaleString()} sq.ft.
          </div>`
        )
        .addTo(map);
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function renderWordcloud(words) {
    const panel = document.getElementById("wordcloudPanel");
    panel.innerHTML = "";
    const slice = words.slice(0, 75);
    const maxVal = slice[0]?.value ?? 1;
    const minVal = slice[slice.length - 1]?.value ?? 1;

    slice.forEach((w, idx) => {
      const span = document.createElement("span");
      const size = Math.round(12 + ((w.value - minVal) / (maxVal - minVal || 1)) * 34);
      span.className = "wc-word";
      span.textContent = w.text;
      span.title = `${w.text}: ${w.value.toLocaleString()} mentions`;
      span.style.fontSize = `${size}px`;
      span.style.color = WORD_COLORS[idx % WORD_COLORS.length];
      panel.appendChild(span);
    });
  }

  function renderScatterChart(propertyType) {
    if (!analyticsData) return;
    const filtered = analyticsData.properties.filter(
      (p) => p.property_type === propertyType && p.built_up_area < 15000
    );
    const groups = new Map();
    filtered.forEach((p) => {
      const b = Math.round(p.bedRoom);
      if (!groups.has(b)) groups.set(b, []);
      groups.get(b).push({ x: p.built_up_area, y: p.price });
    });

    const datasets = Array.from(groups.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([bhk, pts]) => ({
        label: `${bhk} BHK`,
        data: pts,
        backgroundColor: BEDROOM_COLORS[bhk] || "#64748b",
        pointRadius: 3.5,
      }));

    if (scatterChartInstance) scatterChartInstance.destroy();
    scatterChartInstance = new Chart(document.getElementById("scatterChart"), {
      type: "scatter",
      data: { datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { title: { display: true, text: "Built Up Area (sqft)" } },
          y: { title: { display: true, text: "Price (Cr)" } },
        },
        plugins: {
          legend: { position: "bottom" },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.x} sq.ft., ₹${ctx.parsed.y} Cr`,
            },
          },
        },
      },
    });
  }

  function renderPieChart(sector) {
    if (!analyticsData) return;
    const filtered =
      sector === "overall"
        ? analyticsData.properties
        : analyticsData.properties.filter((p) => p.sector === sector);
    const counts = new Map();
    filtered.forEach((p) => {
      const b = Math.round(p.bedRoom);
      counts.set(b, (counts.get(b) || 0) + 1);
    });
    const sorted = Array.from(counts.entries()).sort((a, b) => a[0] - b[0]);

    if (pieChartInstance) pieChartInstance.destroy();
    pieChartInstance = new Chart(document.getElementById("pieChart"), {
      type: "pie",
      data: {
        labels: sorted.map(([bhk]) => `${bhk} BHK`),
        datasets: [
          {
            data: sorted.map(([, val]) => val),
            backgroundColor: sorted.map((_, idx) => PIE_COLORS[idx % PIE_COLORS.length]),
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom" } },
      },
    });
  }

  function renderBoxPlot(boxData) {
    const container = document.getElementById("boxPlotContainer");
    if (!boxData || !boxData.length) {
      container.innerHTML = "";
      return;
    }

    const width = 680;
    const height = 320;
    const pad = { top: 24, right: 24, bottom: 42, left: 56 };
    const innerW = width - pad.left - pad.right;
    const innerH = height - pad.top - pad.bottom;
    const yMax = Math.ceil(Math.max(...boxData.map((d) => d.max)) * 1.1) || 10;
    const yScale = (val) => pad.top + innerH - (val / yMax) * innerH;
    const stepX = innerW / boxData.length;
    const boxW = Math.min(72, stepX * 0.45);
    const ticks = 5;

    let svg = `<svg viewBox="0 0 ${width} ${height}" class="boxplot-svg">`;
    for (let i = 0; i <= ticks; i++) {
      const v = (i / ticks) * yMax;
      const y = yScale(v);
      svg += `<line x1="${pad.left}" x2="${width - pad.right}" y1="${y}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="3 3" />`;
      svg += `<text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748b">${v.toFixed(1)}</text>`;
    }

    svg += `<text x="14" y="${height / 2}" transform="rotate(-90 14 ${height / 2})" text-anchor="middle" font-size="12" fill="#475569">Price (Cr)</text>`;

    boxData.forEach((d, idx) => {
      const cx = pad.left + stepX * idx + stepX / 2;
      const yMin = yScale(d.min);
      const yQ1 = yScale(d.q1);
      const yMed = yScale(d.median);
      const yQ3 = yScale(d.q3);
      const yMaxW = yScale(d.max);
      const title = escapeHtml(
        `${d.bedRoom}: Min ${d.min} Cr | Q1 ${d.q1} Cr | Median ${d.median} Cr | Q3 ${d.q3} Cr | Max ${d.max} Cr (n=${d.count})`
      );

      svg += `<g>
        <title>${title}</title>
        <line x1="${cx}" x2="${cx}" y1="${yMin}" y2="${yMaxW}" stroke="#636efa" stroke-width="2" />
        <line x1="${cx - boxW / 4}" x2="${cx + boxW / 4}" y1="${yMin}" y2="${yMin}" stroke="#636efa" stroke-width="2" />
        <line x1="${cx - boxW / 4}" x2="${cx + boxW / 4}" y1="${yMaxW}" y2="${yMaxW}" stroke="#636efa" stroke-width="2" />
        <rect x="${cx - boxW / 2}" y="${yQ3}" width="${boxW}" height="${Math.max(2, yQ1 - yQ3)}" fill="#636efa" fill-opacity="0.28" stroke="#636efa" stroke-width="2" />
        <line x1="${cx - boxW / 2}" x2="${cx + boxW / 2}" y1="${yMed}" y2="${yMed}" stroke="#312e81" stroke-width="2.5" />
        <text x="${cx}" y="${height - pad.bottom + 20}" text-anchor="middle" font-size="12" fill="#334155">${escapeHtml(d.bedRoom)}</text>
        <text x="${cx}" y="${yQ3 - 6}" text-anchor="middle" font-size="10" fill="#475569">med ${d.median}</text>
      </g>`;
    });

    svg += `</svg>`;
    container.innerHTML = svg;
  }

  function renderDistPlot(distPlot) {
    if (distChartInstance) distChartInstance.destroy();
    distChartInstance = new Chart(document.getElementById("distChart"), {
      type: "line",
      data: {
        labels: distPlot.map((d) => d.price),
        datasets: [
          {
            label: "house",
            data: distPlot.map((d) => d.house),
            borderColor: "#1f77b4",
            backgroundColor: "rgba(31, 119, 180, 0.25)",
            fill: true,
            tension: 0.35,
            pointRadius: 0,
            borderWidth: 2,
          },
          {
            label: "flat",
            data: distPlot.map((d) => d.flat),
            borderColor: "#ff7f0e",
            backgroundColor: "rgba(255, 127, 14, 0.25)",
            fill: true,
            tension: 0.35,
            pointRadius: 0,
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { title: { display: true, text: "Price (Cr)" } },
          y: { title: { display: true, text: "Density" } },
        },
        plugins: { legend: { position: "bottom" } },
      },
    });
  }

  async function loadAnalytics() {
    const loading = document.getElementById("analyticsLoading");
    const errEl = document.getElementById("analyticsError");
    const content = document.getElementById("analyticsContent");

    try {
      const res = await fetch("/api/analytics");
      analyticsData = await res.json();
      hideEl(loading);
      content.classList.remove("hidden");

      renderSectorMap(analyticsData.sectors);
      renderWordcloud(analyticsData.wordcloud);
      renderScatterChart("flat");

      const sectorSel = document.getElementById("analysisSector");
      fillSelect(sectorSel, analyticsData.sectorOptions, "overall");
      renderPieChart("overall");

      renderBoxPlot(analyticsData.boxPlot);
      renderDistPlot(analyticsData.distPlot);

      setTimeout(() => {
        if (sectorMapInstance) sectorMapInstance.invalidateSize();
      }, 100);

      analyticsLoaded = true;
    } catch {
      loading.textContent = "Failed to load analytics data.";
      showError(errEl, "Failed to load analytics data.");
    }
  }

  document.getElementById("analysisPropertyType").addEventListener("change", (e) => {
    renderScatterChart(e.target.value);
  });

  document.getElementById("analysisSector").addEventListener("change", (e) => {
    renderPieChart(e.target.value);
  });

  // 3. Recommend Appartments
  async function loadRecommendMeta() {
    const nearbyErr = document.getElementById("nearbyError");
    try {
      const res = await fetch("/api/recommend/meta");
      const data = await res.json();
      const locs = data.locations || [];
      const apts = data.apartments || [];
      fillSelect(document.getElementById("recLocation"), locs, locs[0]);
      fillSelect(
        document.getElementById("recApartment"),
        apts,
        apts.includes("DLF The Camellias") ? "DLF The Camellias" : apts[0]
      );
      recommendLoaded = true;
    } catch {
      showError(nearbyErr, "Failed to load locations list.");
    }
  }

  document.getElementById("searchNearbyBtn").addEventListener("click", async () => {
    const errEl = document.getElementById("nearbyError");
    const box = document.getElementById("nearbyResultsBox");
    const btn = document.getElementById("searchNearbyBtn");
    const location = document.getElementById("recLocation").value;
    const radius = Number(document.getElementById("recRadius").value);

    hideEl(errEl);
    hideEl(box);

    if (!Number.isFinite(radius) || radius < 0) {
      showError(errEl, "Please enter a valid radius in km.");
      return;
    }

    btn.disabled = true;
    btn.textContent = "Searching...";
    try {
      const res = await fetch(
        `/api/recommend/nearby?location=${encodeURIComponent(location)}&radius=${radius}`
      );
      const data = await res.json();
      if (!res.ok) {
        showError(errEl, data.error || "Search failed.");
      } else {
        const list = data.results || [];
        if (!list.length) {
          box.innerHTML = `<p style="margin:0;color:#475569;">No apartments found within ${escapeHtml(radius)} km of ${escapeHtml(location)}.</p>`;
        } else {
          box.innerHTML = `<ul class="results-list">${list
            .map((item) => `<li>${escapeHtml(item.propertyName)} ${item.distanceKm} kms</li>`)
            .join("")}</ul>`;
        }
        box.classList.remove("hidden");
      }
    } catch {
      showError(errEl, "Network error while searching nearby apartments.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Search";
    }
  });

  document.getElementById("recommendBtn").addEventListener("click", async () => {
    const errEl = document.getElementById("recError");
    const wrap = document.getElementById("recTableWrap");
    const tbody = document.getElementById("recTableBody");
    const btn = document.getElementById("recommendBtn");
    const apt = document.getElementById("recApartment").value;

    hideEl(errEl);
    hideEl(wrap);

    btn.disabled = true;
    btn.textContent = "Recommending...";
    try {
      const res = await fetch(
        `/api/recommend/similar?apartment=${encodeURIComponent(apt)}&topN=5`
      );
      const data = await res.json();
      if (!res.ok) {
        showError(errEl, data.error || "Recommendation failed.");
      } else {
        const recs = data.recommendations || [];
        tbody.innerHTML = recs
          .map(
            (r, i) => `<tr>
              <td style="color:#64748b">${i}</td>
              <td style="font-weight:500">${escapeHtml(r.propertyName)}</td>
              <td class="mono">${Number(r.similarityScore).toFixed(4)}</td>
            </tr>`
          )
          .join("");
        wrap.classList.remove("hidden");
      }
    } catch {
      showError(errEl, "Network error while fetching recommendations.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Recommend";
    }
  });
})();
