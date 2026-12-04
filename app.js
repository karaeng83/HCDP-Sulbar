const state = {
  data: null,
  view: 'overview',
  prioFilter: 'all',
  jenisFilter: 'all',
  selectedKpi: 'all',
  selectedOpdKode: 'BKPSDM',
  opdSearch: '',
  renaksiQuarter: 'all',
  renaksiStatus: {},
  theme: localStorage.getItem('bangkom_theme') || 'auto'
};

const STORAGE_RENAKSI_KEY = 'bangkom_renaksi_status_2027';

function loadRenaksiStatus() {
  try {
    const saved = localStorage.getItem(STORAGE_RENAKSI_KEY);
    if (saved) state.renaksiStatus = JSON.parse(saved);
  } catch {
    state.renaksiStatus = {};
  }
}

function saveRenaksiStatus() {
  try {
    localStorage.setItem(STORAGE_RENAKSI_KEY, JSON.stringify(state.renaksiStatus));
  } catch {
    // ignore storage errors
  }
}

function applyTheme() {
  const root = document.documentElement;
  if (state.theme === 'light' || state.theme === 'dark') {
    root.setAttribute('data-theme', state.theme);
  } else {
    root.removeAttribute('data-theme');
  }
}

function toggleTheme() {
  const isDark = state.theme === 'dark' ||
    (state.theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  state.theme = isDark ? 'light' : 'dark';
  localStorage.setItem('bangkom_theme', state.theme);
  applyTheme();
}

function fmtNum(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return new Intl.NumberFormat('id-ID').format(n);
}

function fmtPct(part, total) {
  if (!total) return '0%';
  const pct = (part / total) * 100;
  if (pct > 0 && pct < 0.1) return '<0.1%';
  return `${pct.toFixed(1).replace(/\.0$/, '')}%`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function prioCode(prioText) {
  if (!prioText) return '0';
  if (prioText.startsWith('1')) return '1';
  if (prioText.startsWith('2')) return '2';
  if (prioText.startsWith('3')) return '3';
  return '0';
}

function prioLabel(code) {
  switch (code) {
    case '1': return 'Prio 1 · Mendesak';
    case '2': return 'Prio 2 · Penting';
    case '3': return 'Prio 3 · Ditunda';
    default: return 'Belum Diisi';
  }
}

function prioChipClass(code) {
  switch (code) {
    case '1': return 'urgent';
    case '2': return 'accent';
    case '3': return 'neutral';
    default: return 'warn';
  }
}

function getFilteredDetails() {
  if (!state.data) return [];
  return state.data.details.filter((item) => {
    const p = prioCode(item.prioritas);
    if (state.prioFilter !== 'all' && p !== state.prioFilter) return false;
    if (state.jenisFilter !== 'all' && item.jenis !== state.jenisFilter) return false;
    return true;
  });
}

function getOpdFilteredStats() {
  const details = getFilteredDetails();
  const map = new Map();
  for (const opd of state.data.opdSummary) {
    map.set(opd.kode, {
      ...opd,
      filteredItems: 0,
      filteredAsn: 0,
      filteredPrio1: 0,
      filteredPrio2: 0,
      filteredPrio3: 0,
      filteredBelum: 0
    });
  }
  for (const d of details) {
    const row = map.get(d.kodeOpd);
    if (!row) continue;
    row.filteredItems += 1;
    row.filteredAsn += d.jumlahAsn || 0;
    const p = prioCode(d.prioritas);
    if (p === '1') row.filteredPrio1 += 1;
    else if (p === '2') row.filteredPrio2 += 1;
    else if (p === '3') row.filteredPrio3 += 1;
    else row.filteredBelum += 1;
  }
  return Array.from(map.values());
}

// Tooltip helpers
const tooltipEl = document.getElementById('tooltip');

function showTooltip(e, title, lines) {
  if (!tooltipEl) return;
  const body = lines.map((l) => `<div>${escapeHtml(l)}</div>`).join('');
  tooltipEl.innerHTML = `<strong>${escapeHtml(title)}</strong>${body}`;
  tooltipEl.hidden = false;
  moveTooltip(e);
}

function moveTooltip(e) {
  if (!tooltipEl || tooltipEl.hidden) return;
  const pad = 12;
  const rect = tooltipEl.getBoundingClientRect();
  let x = e.clientX + pad;
  let y = e.clientY + pad;
  if (x + rect.width > window.innerWidth - 8) x = e.clientX - rect.width - pad;
  if (y + rect.height > window.innerHeight - 8) y = e.clientY - rect.height - pad;
  tooltipEl.style.left = `${Math.max(8, x)}px`;
  tooltipEl.style.top = `${Math.max(8, y)}px`;
}

function hideTooltip() {
  if (tooltipEl) tooltipEl.hidden = true;
}

// Drawer helpers
const drawerEl = document.getElementById('opdDrawer');
const drawerKode = document.getElementById('drawerKode');
const drawerTitle = document.getElementById('drawerTitle');
const drawerBody = document.getElementById('drawerBody');

function openOpdDrawer(kode) {
  const opd = state.data.opdSummary.find((o) => o.kode === kode);
  if (!opd) return;
  const items = state.data.details.filter((d) => d.kodeOpd === kode);

  drawerKode.textContent = opd.kode;
  drawerTitle.textContent = opd.nama;

  const total = opd.itemKebutuhan || 1;
  const p1Pct = (opd.prio1 / total) * 100;
  const p2Pct = (opd.prio2 / total) * 100;
  const p3Pct = (opd.prio3 / total) * 100;
  const bPct = (opd.belumDiisi / total) * 100;

  drawerBody.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:12px;">
      <div class="card" style="padding:10px 12px;">
        <div class="kpi-label">Item Kebutuhan</div>
        <div class="kpi-value" style="font-size:20px;margin:4px 0 0;">${fmtNum(opd.itemKebutuhan)}</div>
      </div>
      <div class="card" style="padding:10px 12px;">
        <div class="kpi-label">ASN Sasaran</div>
        <div class="kpi-value" style="font-size:20px;margin:4px 0 0;">${opd.asnSasaran === null ? '—' : fmtNum(opd.asnSasaran)}</div>
      </div>
      <div class="card" style="padding:10px 12px;">
        <div class="kpi-label">Prio 1 · Mendesak</div>
        <div class="kpi-value" style="font-size:20px;margin:4px 0 0;color:var(--color-down);">${fmtNum(opd.prio1)}</div>
      </div>
    </div>

    <div class="card" style="padding:12px;margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--color-muted);">
        <span>ASN OPD: ${escapeHtml(opd.jumlahAsnText)}</span>
        <span>Dominan: ${escapeHtml(opd.jenisDominan)}</span>
      </div>
      <div class="stacked-bar" aria-label="Distribusi prioritas">
        <div class="stacked-seg" style="width:${p1Pct}%;background:var(--color-down);" title="Prio 1: ${opd.prio1}"></div>
        <div class="stacked-seg" style="width:${p2Pct}%;background:var(--color-accent);" title="Prio 2: ${opd.prio2}"></div>
        <div class="stacked-seg" style="width:${p3Pct}%;background:var(--color-muted);" title="Prio 3: ${opd.prio3}"></div>
        <div class="stacked-seg" style="width:${bPct}%;background:var(--color-warn);" title="Belum Diisi: ${opd.belumDiisi}"></div>
      </div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--color-ink-2);" class="num">
        <span>Prio 1: <strong>${opd.prio1}</strong></span>
        <span>Prio 2: <strong>${opd.prio2}</strong></span>
        <span>Prio 3: <strong>${opd.prio3}</strong></span>
        <span>Belum: <strong>${opd.belumDiisi}</strong></span>
      </div>
    </div>

    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Jabatan / Sasaran</th>
            <th class="num">ASN</th>
            <th>Jenis</th>
            <th>Kompetensi</th>
            <th>Prioritas</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((it) => {
            const pc = prioCode(it.prioritas);
            return `
              <tr class="drawer-item-row" data-tip-title="${escapeHtml(it.jabatan)}" data-tip-body="${escapeHtml(it.kesenjangan || 'Tidak ada catatan kesenjangan')}">
                <td>${escapeHtml(it.jabatan)}</td>
                <td class="num">${it.jumlahAsn === null ? '—' : fmtNum(it.jumlahAsn)}</td>
                <td>${escapeHtml(it.jenis)}</td>
                <td>${escapeHtml(it.kompetensi)}</td>
                <td><span class="delta-chip ${prioChipClass(pc)}">${escapeHtml(prioLabel(pc))}</span></td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;

  drawerEl.hidden = false;
}

function closeOpdDrawer() {
  drawerEl.hidden = true;
}

// Render KPI Strip
function renderKpiStrip(filteredDetails, opdStats) {
  const isFiltered = state.prioFilter !== 'all' || state.jenisFilter !== 'all';
  const totalItems = filteredDetails.length;
  const activeOpds = opdStats.filter((o) => o.filteredItems > 0).length;
  const totalAsn = isFiltered
    ? filteredDetails.reduce((s, d) => s + (d.jumlahAsn || 0), 0)
    : state.data.meta.totalAsnSasaran;
  const prio1 = filteredDetails.filter((d) => prioCode(d.prioritas) === '1').length;
  const belum = filteredDetails.filter((d) => prioCode(d.prioritas) === '0').length;

  const cards = [
    {
      id: 'all',
      label: 'Cakupan OPD',
      value: fmtNum(activeOpds),
      chip: `${fmtNum(state.data.meta.totalOpd)} total`,
      chipClass: 'neutral',
      sub: 'Unit kerja',
      tip: ['30 OPD / unit Provinsi Sulawesi Barat', 'Klik untuk lihat daftar OPD']
    },
    {
      id: 'items',
      label: 'Item Kebutuhan',
      value: fmtNum(totalItems),
      chip: isFiltered ? `dari ${fmtNum(state.data.meta.totalItems)}` : '100%',
      chipClass: 'accent',
      sub: 'Usulan bangkom',
      tip: [`Total ${fmtNum(totalItems)} item kebutuhan kompetensi`, 'Klik untuk reset filter prioritas']
    },
    {
      id: 'asn',
      label: 'ASN Sasaran',
      value: fmtNum(totalAsn),
      chip: '2 OPD kosong',
      chipClass: 'warn',
      sub: 'Akumulasi sasaran',
      tip: ['Biro Ekbang & Disbun belum mengisi jumlah ASN sasaran', 'Sebagian ASN terhitung lintas item']
    },
    {
      id: '1',
      label: 'Prio 1 · Mendesak',
      value: fmtNum(prio1),
      chip: fmtPct(prio1, totalItems),
      chipClass: 'urgent',
      sub: 'Wajib 2027',
      iconClass: 'is-urgent',
      tip: ['Prioritas 1 (Sangat Mendesak)', 'Klik untuk filter Prio 1']
    },
    {
      id: '0',
      label: 'Belum Diisi',
      value: fmtNum(belum),
      chip: fmtPct(belum, totalItems),
      chipClass: 'warn',
      sub: 'Perlu validasi',
      iconClass: 'is-warn',
      tip: ['Item tanpa klasifikasi prioritas', 'Klik untuk filter Belum Diisi']
    }
  ];

  return `
    <section class="kpi-strip" aria-label="Ringkasan Metrik">
      ${cards.map((c) => {
        const selected = (c.id === '1' && state.prioFilter === '1') ||
          (c.id === '0' && state.prioFilter === '0');
        return `
          <div class="kpi-cell">
            <button type="button" class="kpi-card ${selected ? 'selected' : ''}" data-kpi="${c.id}"
              aria-pressed="${selected ? 'true' : 'false'}"
              data-tip-title="${escapeHtml(c.label)}" data-tip-body="${escapeHtml(c.tip.join(' · '))}">
              <div class="kpi-top">
                <span class="kpi-label">${escapeHtml(c.label)}</span>
                <span class="kpi-icon ${c.iconClass || ''}">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <rect x="3" y="3" width="18" height="18" rx="4"></rect>
                    <path d="M8 15V11M12 15V8M16 15V13"></path>
                  </svg>
                </span>
              </div>
              <div class="kpi-value">${c.value}</div>
              <div class="kpi-sub">
                <span class="delta-chip ${c.chipClass}">${escapeHtml(c.chip)}</span>
                <span>${escapeHtml(c.sub)}</span>
              </div>
            </button>
          </div>
        `;
      }).join('')}
    </section>
  `;
}

function heatClass(val) {
  if (!val) return 'hm-0';
  if (val === 1) return 'hm-1';
  if (val === 2) return 'hm-2';
  if (val <= 4) return 'hm-3';
  return 'hm-4';
}

function renderOverview(filteredDetails, opdStats) {
  const { matrixOpds, matrixThemes, distJenis, topKeywords, gapClusters } = state.data;

  // Attention items: 100% belum diisi, missing ASN sasaran, or top Prio 1 density
  const attentionItems = [
    ...opdStats
      .filter((o) => o.belumDiisi > 0 && o.belumDiisi === o.itemKebutuhan)
      .map((o) => ({
        kode: o.kode,
        badge: `${o.belumDiisi}/${o.itemKebutuhan} Belum Diisi`,
        badgeClass: 'warn',
        meta: '0% prioritas terisi'
      })),
    ...opdStats
      .filter((o) => o.asnSasaran === null)
      .map((o) => ({
        kode: o.kode,
        badge: 'ASN Sasaran —',
        badgeClass: 'warn',
        meta: `${o.itemKebutuhan} item · ${o.prio1} Prio 1`
      })),
    ...opdStats
      .filter((o) => o.prio1 >= 10)
      .sort((a, b) => b.prio1 - a.prio1)
      .slice(0, 4)
      .map((o) => ({
        kode: o.kode,
        badge: `${o.prio1} Prio 1`,
        badgeClass: 'urgent',
        meta: `${fmtPct(o.prio1, o.itemKebutuhan)} dari ${o.itemKebutuhan} item`
      }))
  ].slice(0, 7);

  // Ranked OPDs by filtered items (or Prio 1 when equal) — 7 rows to balance the 3-column grid
  const rankedOpds = [...opdStats]
    .filter((o) => o.filteredItems > 0)
    .sort((a, b) => b.filteredItems - a.filteredItems || b.filteredPrio1 - a.filteredPrio1)
    .slice(0, 7);
  const maxOpdItems = rankedOpds[0]?.filteredItems || 1;

  // Jenis Kompetensi (from filtered details or official distJenis)
  const totalJenisItems = filteredDetails.length || 1;
  const jenisCounts = {};
  for (const d of filteredDetails) {
    if (!jenisCounts[d.jenis]) jenisCounts[d.jenis] = { items: 0, asn: 0 };
    jenisCounts[d.jenis].items += 1;
    jenisCounts[d.jenis].asn += d.jumlahAsn || 0;
  }
  const rankedJenis = Object.entries(jenisCounts)
    .map(([jenis, v]) => ({ jenis, items: v.items, asn: v.asn }))
    .sort((a, b) => b.items - a.items);

  const maxKeyword = topKeywords[0]?.freq || 1;

  return `
    ${renderKpiStrip(filteredDetails, opdStats)}

    <section class="main-grid">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Matriks Tema Kompetensi × 30 OPD</h2>
          <div class="heatmap-legend">
            <span class="legend-swatch"><span class="legend-box hm-1"></span>1</span>
            <span class="legend-swatch"><span class="legend-box hm-2"></span>2</span>
            <span class="legend-swatch"><span class="legend-box hm-3"></span>3–4</span>
            <span class="legend-swatch"><span class="legend-box hm-4"></span>5+</span>
          </div>
        </div>
        <div class="heatmap-wrap">
          <table class="heatmap-table">
            <thead>
              <tr>
                <th style="text-align:left;">Tema Kompetensi</th>
                ${matrixOpds.map((opd) => `<th class="col-opd" data-opd-open="${escapeHtml(opd)}">${escapeHtml(opd)}</th>`).join('')}
                <th style="text-align:right;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${matrixThemes.map((row) => `
                <tr>
                  <td class="row-tema" title="${escapeHtml(row.tema)}">${escapeHtml(row.tema)}</td>
                  ${matrixOpds.map((opd) => {
                    const val = row.byOpd[opd] || 0;
                    return `
                      <td>
                        <button type="button" class="hm-cell ${heatClass(val)}"
                          aria-label="${escapeHtml(opd)}, ${escapeHtml(row.tema)}: ${val} item"
                          data-opd-open="${escapeHtml(opd)}"
                          data-tip-title="${escapeHtml(opd)} · ${escapeHtml(row.tema)}"
                          data-tip-body="${val ? `${val} item kebutuhan terkait tema` : 'Tidak ada item'}">
                          ${val >= 5 ? '▲' : ''}
                        </button>
                      </td>
                    `;
                  }).join('')}
                  <td class="row-total">${fmtNum(row.total)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Perlu Perhatian</h2>
          <span class="card-meta">${attentionItems.length} temuan</span>
        </div>
        <div class="attention-list">
          ${attentionItems.map((it) => `
            <div class="att-row" data-opd-open="${escapeHtml(it.kode)}">
              <div class="att-main">
                <div class="att-name">${escapeHtml(it.kode)}</div>
                <div class="att-meta">
                  <span class="delta-chip ${it.badgeClass}">${escapeHtml(it.badge)}</span>
                  <span style="margin-left:4px;">${escapeHtml(it.meta)}</span>
                </div>
              </div>
              <button type="button" class="att-action" data-opd-open="${escapeHtml(it.kode)}">Tinjau</button>
            </div>
          `).join('')}
        </div>
      </div>
    </section>

    <section class="three-col-grid">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Top 7 OPD · Item Kebutuhan</h2>
          <span class="card-meta">${fmtNum(filteredDetails.length)} item</span>
        </div>
        <div class="ranked-list">
          ${rankedOpds.map((o) => {
            const pct = (o.filteredItems / maxOpdItems) * 100;
            const urgentShare = o.filteredItems ? (o.filteredPrio1 / o.filteredItems) * 100 : 0;
            return `
              <div class="rank-row" data-opd-open="${escapeHtml(o.kode)}"
                data-tip-title="${escapeHtml(o.nama)}"
                data-tip-body="Prio 1: ${o.filteredPrio1} · Prio 2: ${o.filteredPrio2} · Belum: ${o.filteredBelum}">
                <div class="rank-top">
                  <span class="rank-name">${escapeHtml(o.kode)}</span>
                  <span class="rank-vals">
                    <span class="rank-sub">${o.filteredPrio1} P1</span>
                    <strong>${fmtNum(o.filteredItems)}</strong>
                  </span>
                </div>
                <div class="share-track">
                  <div class="share-fill ${urgentShare >= 70 ? 'is-urgent' : ''}" style="width:${pct}%;"></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Jenis Kompetensi</h2>
          <span class="card-meta">${rankedJenis.length} kategori</span>
        </div>
        <div class="ranked-list">
          ${rankedJenis.map((j) => {
            const pct = (j.items / totalJenisItems) * 100;
            return `
              <div class="rank-row" data-jenis-pick="${escapeHtml(j.jenis)}">
                <div class="rank-top">
                  <span class="rank-name">${escapeHtml(j.jenis)}</span>
                  <span class="rank-vals">
                    <span class="rank-sub">${fmtNum(j.asn)} ASN</span>
                    <strong>${fmtNum(j.items)}</strong>
                  </span>
                </div>
                <div class="share-track">
                  <div class="share-fill" style="width:${pct}%;"></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Top Keyword &amp; 5 Klaster Gap</h2>
          <span class="card-meta">Frekuensi</span>
        </div>
        <div class="ranked-list">
          ${topKeywords.slice(0, 6).map((k) => {
            const pct = (k.freq / maxKeyword) * 100;
            return `
              <div class="rank-row">
                <div class="rank-top">
                  <span class="rank-name">${escapeHtml(k.keyword)}</span>
                  <span class="rank-vals"><strong>${fmtNum(k.freq)}</strong></span>
                </div>
                <div class="share-track">
                  <div class="share-fill" style="width:${pct}%;"></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
        <div style="margin-top:14px;padding-top:10px;border-top:1px solid var(--color-line);display:flex;flex-wrap:wrap;gap:6px;">
          ${gapClusters.map((g) => `
            <span class="delta-chip ${g.keparahan === 'Sangat Tinggi' ? 'urgent' : 'warn'}"
              data-tip-title="${escapeHtml(g.klaster)}"
              data-tip-body="Sifat: ${escapeHtml(g.sifat)} · OPD: ${escapeHtml(g.opdPola)}">
              ${escapeHtml(g.sifat)}
            </span>
          `).join('')}
        </div>
      </div>
    </section>
  `;
}

function renderOpdView(filteredDetails, opdStats) {
  const q = state.opdSearch.trim().toLowerCase();
  const visibleOpds = opdStats.filter((o) => {
    if (!q) return true;
    return o.kode.toLowerCase().includes(q) || o.nama.toLowerCase().includes(q);
  });

  if (!visibleOpds.some((o) => o.kode === state.selectedOpdKode) && visibleOpds.length > 0) {
    state.selectedOpdKode = visibleOpds[0].kode;
  }

  const activeOpd = opdStats.find((o) => o.kode === state.selectedOpdKode) || opdStats[0];
  const opdItems = filteredDetails.filter((d) => d.kodeOpd === activeOpd.kode);

  return `
    ${renderKpiStrip(filteredDetails, opdStats)}

    <section class="split-grid">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Daftar 30 OPD</h2>
          <span class="card-meta">${visibleOpds.length} OPD</span>
        </div>
        <input id="opdSearchInput" type="search" class="search-input" style="width:100%;margin-bottom:10px;"
          placeholder="Cari kode atau nama OPD…" value="${escapeHtml(state.opdSearch)}" />
        <div class="opd-list-scroll">
          ${visibleOpds.map((o) => `
            <button type="button" class="opd-item-btn ${o.kode === activeOpd.kode ? 'selected' : ''}" data-select-opd="${escapeHtml(o.kode)}">
              <div style="min-width:0;">
                <div style="font-weight:500;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(o.kode)}</div>
                <div style="font-size:11px;color:var(--color-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:220px;">${escapeHtml(o.nama)}</div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;" class="num">
                ${o.filteredPrio1 > 0 ? `<span class="delta-chip urgent">${o.filteredPrio1} P1</span>` : ''}
                ${o.belumDiisi === o.itemKebutuhan ? `<span class="delta-chip warn">Belum</span>` : ''}
                <strong style="font-size:13px;">${fmtNum(o.filteredItems)}</strong>
              </div>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <span class="pill-badge">${escapeHtml(activeOpd.kode)}</span>
            <h2 class="card-title" style="margin-top:6px;font-size:16px;">${escapeHtml(activeOpd.nama)}</h2>
          </div>
          <div class="num" style="text-align:right;">
            <div style="font-size:20px;font-weight:600;">${fmtNum(opdItems.length)} item</div>
            <div class="card-meta">ASN Sasaran: ${activeOpd.asnSasaran === null ? '—' : fmtNum(activeOpd.asnSasaran)}</div>
          </div>
        </div>

        <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px;font-size:12px;color:var(--color-muted);" class="num">
          <span>Jumlah ASN OPD: <strong style="color:var(--color-ink);">${escapeHtml(activeOpd.jumlahAsnText)}</strong></span>
          <span>Dominan: <strong style="color:var(--color-ink);">${escapeHtml(activeOpd.jenisDominan)}</strong></span>
        </div>

        ${opdItems.length === 0 ? `<div class="empty-state">Tidak ada item yang cocok dengan filter saat ini.</div>` : `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Jabatan / Sasaran</th>
                  <th class="num">ASN</th>
                  <th>Jenis</th>
                  <th>Kompetensi</th>
                  <th>Bentuk Pengembangan</th>
                  <th>Prioritas</th>
                </tr>
              </thead>
              <tbody>
                ${opdItems.map((it) => {
                  const pc = prioCode(it.prioritas);
                  return `
                    <tr data-tip-title="${escapeHtml(it.jabatan)}" data-tip-body="${escapeHtml(it.kesenjangan || 'Tidak ada catatan kesenjangan')}">
                      <td>${escapeHtml(it.jabatan)}</td>
                      <td class="num">${it.jumlahAsn === null ? '—' : fmtNum(it.jumlahAsn)}</td>
                      <td>${escapeHtml(it.jenis)}</td>
                      <td>${escapeHtml(it.kompetensi)}</td>
                      <td>${escapeHtml(it.bentuk)}</td>
                      <td><span class="delta-chip ${prioChipClass(pc)}">${escapeHtml(prioLabel(pc))}</span></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    </section>
  `;
}

function renderRenaksiView() {
  const { intervensiFondasi, programPrioritas, renaksi } = state.data;

  const getStatus = (item) => state.renaksiStatus[item.kode] || item.status || 'Belum';
  const doneCount = renaksi.filter((r) => getStatus(r) === 'Selesai').length;
  const activeCount = renaksi.filter((r) => getStatus(r) === 'Berjalan').length;

  const filteredRenaksi = renaksi.filter((r) => {
    if (state.renaksiQuarter === 'all') return true;
    return r.waktu.includes(state.renaksiQuarter);
  });

  return `
    <section class="two-col-grid">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">5 Intervensi Fondasi (F1–F5)</h2>
          <span class="card-meta">Akar masalah sistemik</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Intervensi</th>
                <th>Output 2027</th>
                <th>PJ</th>
              </tr>
            </thead>
            <tbody>
              ${intervensiFondasi.map((f) => `
                <tr data-tip-title="${escapeHtml(f.kode)}" data-tip-body="Akar masalah: ${escapeHtml(f.akar)}">
                  <td><span class="pill-badge">${escapeHtml(f.kode)}</span></td>
                  <td>${escapeHtml(f.intervensi)}</td>
                  <td>${escapeHtml(f.output)}</td>
                  <td style="white-space:nowrap;">${escapeHtml(f.pj)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">10 Program Prioritas (P1–P10)</h2>
          <span class="card-meta">2027</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Program</th>
                <th>Sasaran</th>
                <th>Prio</th>
              </tr>
            </thead>
            <tbody>
              ${programPrioritas.map((p) => `
                <tr data-tip-title="${escapeHtml(p.program)}" data-tip-body="Indikator: ${escapeHtml(p.indikator)}">
                  <td><span class="pill-badge">${escapeHtml(p.kode)}</span></td>
                  <td>${escapeHtml(p.program)}</td>
                  <td>${escapeHtml(p.sasaran)}</td>
                  <td><span class="delta-chip ${p.prioritas === 1 ? 'urgent' : 'accent'}">Prio ${p.prioritas}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <h2 class="card-title">Matriks Rencana Aksi 2027</h2>
          <span class="delta-chip ok num">${doneCount}/${renaksi.length} Selesai</span>
          <span class="delta-chip accent num">${activeCount} Berjalan</span>
        </div>
        <div class="toolbar-inline">
          ${['all', 'Q1', 'Q2', 'Q3', 'Q4'].map((q) => `
            <button type="button" class="seg-btn ${state.renaksiQuarter === q ? 'active' : ''}"
              style="border:1px solid var(--color-line);" data-renaksi-q="${q}">
              ${q === 'all' ? 'Semua Kuartal' : q}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Kegiatan / Aksi</th>
              <th>Output</th>
              <th>PJ</th>
              <th>Waktu</th>
              <th>Prioritas</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${filteredRenaksi.map((r) => {
              const st = getStatus(r);
              return `
                <tr data-tip-title="${escapeHtml(r.kode)}" data-tip-body="Indikator: ${escapeHtml(r.indikator)} · Pendukung: ${escapeHtml(r.pendukung)}">
                  <td><span class="pill-badge">${escapeHtml(r.kode)}</span></td>
                  <td>${escapeHtml(r.kegiatan)}</td>
                  <td>${escapeHtml(r.output)}</td>
                  <td style="white-space:nowrap;">${escapeHtml(r.pj)}</td>
                  <td style="white-space:nowrap;" class="num">${escapeHtml(r.waktu)}</td>
                  <td><span class="delta-chip ${r.prioritas === 1 ? 'urgent' : 'accent'}">Prio ${r.prioritas}</span></td>
                  <td>
                    <button type="button" class="status-btn" data-toggle-renaksi="${escapeHtml(r.kode)}" data-status="${escapeHtml(st)}">
                      ${escapeHtml(st)}
                    </button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function render() {
  if (!state.data) return;
  const main = document.getElementById('mainContent');
  const filteredDetails = getFilteredDetails();
  const opdStats = getOpdFilteredStats();

  if (state.view === 'overview') {
    main.innerHTML = renderOverview(filteredDetails, opdStats);
  } else if (state.view === 'opd') {
    main.innerHTML = renderOpdView(filteredDetails, opdStats);
    const searchInput = document.getElementById('opdSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const pos = e.target.selectionStart;
        state.opdSearch = e.target.value;
        render();
        const nextInput = document.getElementById('opdSearchInput');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(pos, pos);
        }
      });
    }
  } else if (state.view === 'renaksi') {
    main.innerHTML = renderRenaksiView();
  }
}

// Event delegation
document.addEventListener('click', (e) => {
  const viewBtn = e.target.closest('[data-view]');
  if (viewBtn) {
    state.view = viewBtn.dataset.view;
    document.querySelectorAll('.segmented-nav .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === state.view);
    });
    render();
    return;
  }

  const opdOpenBtn = e.target.closest('[data-opd-open]');
  if (opdOpenBtn) {
    e.stopPropagation();
    openOpdDrawer(opdOpenBtn.dataset.opdOpen);
    return;
  }

  const selectOpdBtn = e.target.closest('[data-select-opd]');
  if (selectOpdBtn) {
    state.selectedOpdKode = selectOpdBtn.dataset.selectOpd;
    render();
    return;
  }

  const kpiBtn = e.target.closest('[data-kpi]');
  if (kpiBtn) {
    const k = kpiBtn.dataset.kpi;
    if (k === '1' || k === '0') {
      state.prioFilter = state.prioFilter === k ? 'all' : k;
    } else if (k === 'items') {
      state.prioFilter = 'all';
      state.jenisFilter = 'all';
    } else if (k === 'all') {
      state.view = 'opd';
      document.querySelectorAll('.segmented-nav .seg-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.view === 'opd');
      });
    }
    document.getElementById('globalPrioFilter').value = state.prioFilter;
    document.getElementById('globalJenisFilter').value = state.jenisFilter;
    render();
    return;
  }

  const jenisPick = e.target.closest('[data-jenis-pick]');
  if (jenisPick) {
    const j = jenisPick.dataset.jenisPick;
    state.jenisFilter = state.jenisFilter === j ? 'all' : j;
    document.getElementById('globalJenisFilter').value = state.jenisFilter;
    render();
    return;
  }

  const qBtn = e.target.closest('[data-renaksi-q]');
  if (qBtn) {
    state.renaksiQuarter = qBtn.dataset.renaksiQ;
    render();
    return;
  }

  const statusBtn = e.target.closest('[data-toggle-renaksi]');
  if (statusBtn) {
    e.stopPropagation();
    const kode = statusBtn.dataset.toggleRenaksi;
    const order = ['Belum', 'Berjalan', 'Selesai'];
    const curr = statusBtn.dataset.status || 'Belum';
    const next = order[(order.indexOf(curr) + 1) % order.length];
    state.renaksiStatus[kode] = next;
    saveRenaksiStatus();
    render();
    return;
  }
});

// Tooltip pointer tracking
document.addEventListener('pointerover', (e) => {
  const target = e.target.closest('[data-tip-title]');
  if (!target) return;
  const title = target.dataset.tipTitle;
  const body = target.dataset.tipBody ? target.dataset.tipBody.split(' · ') : [];
  showTooltip(e, title, body);
});

document.addEventListener('pointermove', moveTooltip);
document.addEventListener('pointerout', (e) => {
  const target = e.target.closest('[data-tip-title]');
  if (target) hideTooltip();
});

// Topbar controls
document.getElementById('globalPrioFilter').addEventListener('change', (e) => {
  state.prioFilter = e.target.value;
  render();
});

document.getElementById('globalJenisFilter').addEventListener('change', (e) => {
  state.jenisFilter = e.target.value;
  render();
});

document.getElementById('themeToggle').addEventListener('click', toggleTheme);
document.getElementById('drawerClose').addEventListener('click', closeOpdDrawer);
drawerEl.addEventListener('click', (e) => {
  if (e.target === drawerEl) closeOpdDrawer();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !drawerEl.hidden) closeOpdDrawer();
});

async function init() {
  applyTheme();
  loadRenaksiStatus();
  try {
    const res = await fetch('data/bangkom_2027.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.data = await res.json();
    render();
  } catch (err) {
    document.getElementById('mainContent').innerHTML =
      `<div class="card empty-state">Gagal memuat data dashboard (${escapeHtml(err.message)}).</div>`;
  }
}

init();
