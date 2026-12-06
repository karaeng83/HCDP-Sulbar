(() => {
  const D = window.BANGKOM_DATA;
  if (!D) return;

  const state = {
    tab: 'ringkasan',
    opd: 'ALL',
    prio: 'ALL',
    opdLimit: 15,
    detailSearch: '',
    detailJenis: 'ALL',
    detailSortCol: null,
    detailSortDir: 'asc',
    selectedDetailNo: null,
    progTab: 'programs',
    qFilter: 'ALL',
    renaksiStatusFilter: 'ALL',
    drawerOpd: null,
    renaksiStatus: JSON.parse(localStorage.getItem('bangkom_renaksi_status') || '{}'),
    theme: localStorage.getItem('bangkom_theme') || 'light',
  };

  let toastTimer = null;
  const showToast = (msg) => {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  };

  const fmt = (n) => new Intl.NumberFormat('id-ID').format(n);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const prioCode = (p) => {
    if (!p || p === 'Belum Diisi') return '0';
    if (p.startsWith('1')) return '1';
    if (p.startsWith('2')) return '2';
    if (p.startsWith('3')) return '3';
    return '0';
  };

  const prioLabel = (code) => ({
    '1': '1 · Sangat Mendesak',
    '2': '2 · Penting',
    '3': '3 · Dapat Ditunda',
    '0': 'Belum Diisi',
  }[code] || 'Belum Diisi');

  const prioChipClass = (code) => ({
    '1': 'chip-down',
    '2': 'chip-accent',
    '3': 'chip-muted',
    '0': 'chip-warn',
  }[code] || 'chip-muted');

  // Theme
  const applyTheme = () => {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.getElementById('icon-sun').classList.toggle('hidden', state.theme === 'light');
    document.getElementById('icon-moon').classList.toggle('hidden', state.theme === 'dark');
    const lbl = document.getElementById('theme-label');
    if (lbl) lbl.textContent = state.theme === 'light' ? 'Mode Gelap' : 'Mode Terang';
  };
  applyTheme();

  document.getElementById('btn-theme').addEventListener('click', () => {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('bangkom_theme', state.theme);
    applyTheme();
  });

  // Populate OPD dropdown
  const opdSelect = document.getElementById('filter-opd');
  [...D.opdSummary]
    .sort((a, b) => a.kode.localeCompare(b.kode))
    .forEach((o) => {
      const opt = document.createElement('option');
      opt.value = o.kode;
      opt.textContent = `${o.kode} (${o.itemKebutuhan})`;
      opdSelect.appendChild(opt);
    });

  // Filter helpers
  const getFilteredDetails = () => D.details.filter((item) => {
    if (state.opd !== 'ALL' && item.kodeOpd !== state.opd) return false;
    if (state.prio !== 'ALL' && prioCode(item.prioritas) !== state.prio) return false;
    if (state.tab === 'detail') {
      if (state.detailJenis !== 'ALL' && item.jenis !== state.detailJenis) return false;
      if (state.detailSearch.trim()) {
        const q = state.detailSearch.trim().toLowerCase();
        const hay = `${item.kodeOpd} ${item.namaOpd} ${item.jabatan} ${item.jenis} ${item.kompetensi} ${item.kesenjangan} ${item.usulan}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
    }
    return true;
  });

  // Floating tooltip
  const tipEl = document.getElementById('floating-tip');
  const showTip = (e, html) => {
    tipEl.innerHTML = html;
    tipEl.classList.remove('hidden');
    const x = Math.min(e.clientX + 14, window.innerWidth - 270);
    const y = Math.min(e.clientY + 14, window.innerHeight - 90);
    tipEl.style.left = `${x}px`;
    tipEl.style.top = `${y}px`;
  };
  const hideTip = () => tipEl.classList.add('hidden');

  // Render Filter Banner
  const renderFilterBanner = () => {
    const hasFilter = state.opd !== 'ALL' || state.prio !== 'ALL';
    document.getElementById('btn-reset-filters').classList.toggle('hidden', !hasFilter);
    const bar = document.getElementById('active-filter-bar');
    if (!hasFilter) {
      bar.classList.add('hidden');
      return;
    }
    const parts = [];
    if (state.opd !== 'ALL') parts.push(`OPD: ${state.opd}`);
    if (state.prio !== 'ALL') parts.push(`Prioritas: ${prioLabel(state.prio)}`);
    document.getElementById('active-filter-text').textContent = `Filter aktif — ${parts.join(' · ')}`;
    bar.classList.remove('hidden');
  };

  // Render KPI Strip (computed from filtered details or summary so numbers always match)
  const renderKPIs = () => {
    const isUnfiltered = state.opd === 'ALL' && state.prio === 'ALL';
    let totalItems, prio1, prio2, headcount, asnSasaran, opdCount;

    if (isUnfiltered) {
      totalItems = D.meta.totalItems;
      prio1 = D.meta.totalPrio1;
      prio2 = D.meta.totalPrio2;
      headcount = D.meta.totalHeadcount;
      asnSasaran = D.meta.totalAsnSasaran;
      opdCount = D.meta.totalOpd;
    } else {
      const rows = D.details.filter((item) => {
        if (state.opd !== 'ALL' && item.kodeOpd !== state.opd) return false;
        if (state.prio !== 'ALL' && prioCode(item.prioritas) !== state.prio) return false;
        return true;
      });
      totalItems = rows.length;
      prio1 = rows.filter((r) => prioCode(r.prioritas) === '1').length;
      prio2 = rows.filter((r) => prioCode(r.prioritas) === '2').length;
      const activeCodes = new Set(rows.map((r) => r.kodeOpd));
      headcount = D.opdSummary.filter((o) => activeCodes.has(o.kode)).reduce((s, o) => s + (o.headcount || 0), 0);
      asnSasaran = rows.reduce((s, r) => s + (r.jumlahAsn || 0), 0);
      opdCount = activeCodes.size;
    }

    const p1Pct = totalItems ? ((prio1 / totalItems) * 100).toFixed(1) : '0.0';
    const p2Pct = totalItems ? ((prio2 / totalItems) * 100).toFixed(1) : '0.0';

    const cards = [
      {
        id: 'all',
        label: 'Item Kebutuhan',
        value: fmt(totalItems),
        delta: `${opdCount} OPD`,
        tone: '',
        selected: state.prio === 'ALL',
        icon: '<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/>',
        onClick: () => { state.prio = 'ALL'; syncControls(); render(); },
      },
      {
        id: 'prio1',
        label: 'Prioritas 1 · Mendesak',
        value: fmt(prio1),
        delta: `${p1Pct}% total`,
        tone: prio1 > 0 ? 'is-down' : '',
        selected: state.prio === '1',
        icon: '<path d="M12 9v4M12 17h.01"/><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>',
        onClick: () => { state.prio = state.prio === '1' ? 'ALL' : '1'; syncControls(); render(); },
      },
      {
        id: 'prio2',
        label: 'Prioritas 2 · Penting',
        value: fmt(prio2),
        delta: `${p2Pct}% total`,
        tone: '',
        selected: state.prio === '2',
        icon: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4l2.5 2.5"/>',
        onClick: () => { state.prio = state.prio === '2' ? 'ALL' : '2'; syncControls(); render(); },
      },
      {
        id: 'asn',
        label: 'Headcount ASN OPD',
        value: headcount ? fmt(headcount) : '—',
        delta: `${fmt(asnSasaran)} target`,
        tone: '',
        selected: false,
        icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
        onClick: () => switchTab('detail'),
      },
    ];

    const grid = document.getElementById('kpi-grid');
    grid.innerHTML = '';
    cards.forEach((c) => {
      const btn = document.createElement('button');
      btn.className = `kpi-card${c.selected ? ' selected' : ''}`;
      btn.innerHTML = `
        <div class="kpi-top">
          <span class="kpi-label">${c.label}</span>
          <span class="kpi-icon-sq ${c.tone}">
            <svg class="icon-16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${c.icon}</svg>
          </span>
        </div>
        <div class="kpi-val-row">
          <span class="kpi-value ${c.tone}">${c.value}</span>
          <span class="kpi-delta ${c.tone}">${c.delta}</span>
        </div>
      `;
      btn.addEventListener('click', c.onClick);
      grid.appendChild(btn);
    });
  };

  // Render OPD Stacked Bars
  const renderOpdBars = () => {
    const list = [...D.opdSummary]
      .sort((a, b) => b.itemKebutuhan - a.itemKebutuhan)
      .slice(0, state.opdLimit);
    const maxItem = Math.max(...D.opdSummary.map((o) => o.itemKebutuhan), 1);

    document.getElementById('opd-chart-count').textContent = `${list.length} dari ${D.opdSummary.length} OPD`;
    const container = document.getElementById('opd-bars');
    container.innerHTML = '';

    list.forEach((o) => {
      const row = document.createElement('div');
      row.className = `opd-bar-row${state.opd === o.kode ? ' selected' : ''}`;
      const w = (val) => `${((val / maxItem) * 100).toFixed(2)}%`;
      row.innerHTML = `
        <span class="opd-bar-name" title="${esc(o.nama)}">${esc(o.kode)}</span>
        <div class="opd-bar-track">
          <div class="seg-p1" style="width:${w(o.prio1)}"></div>
          <div class="seg-p2" style="width:${w(o.prio2)}"></div>
          <div class="seg-p3" style="width:${w(o.prio3)}"></div>
          <div class="seg-p0" style="width:${w(o.belumDiisi)}"></div>
        </div>
        <span class="opd-bar-val">${o.itemKebutuhan}</span>
      `;
      row.addEventListener('mouseenter', (e) => {
        showTip(e, `
          <div><strong>${esc(o.kode)}</strong> · ${o.itemKebutuhan} item</div>
          <div class="tabular">P1: ${o.prio1} · P2: ${o.prio2} · P3: ${o.prio3} · Kosong: ${o.belumDiisi}</div>
          <div>ASN Sasaran: ${o.asnSasaran !== null ? fmt(o.asnSasaran) : '—'}</div>
        `);
      });
      row.addEventListener('mouseleave', hideTip);
      row.addEventListener('click', () => openOpdDrawer(o.kode));
      container.appendChild(row);
    });
  };

  // OPD Quick-View Slide-Over Drawer
  const drawerBackdrop = document.getElementById('opd-drawer-backdrop');
  const openOpdDrawer = (kode) => {
    const o = D.opdSummary.find((x) => x.kode === kode);
    if (!o) return;
    state.drawerOpd = kode;
    document.getElementById('drawer-opd-kode').textContent = o.kode;
    document.getElementById('drawer-opd-title').textContent = o.nama;

    const items = D.details.filter((d) => d.kodeOpd === kode);
    const p1Items = items.filter((d) => prioCode(d.prioritas) === '1').slice(0, 5);
    const body = document.getElementById('drawer-opd-body');
    body.innerHTML = `
      <div class="drawer-stat-grid">
        <div class="drawer-stat">
          <div class="drawer-stat-lbl">Item Kebutuhan</div>
          <div class="drawer-stat-val tabular">${o.itemKebutuhan}</div>
        </div>
        <div class="drawer-stat">
          <div class="drawer-stat-lbl">Prio 1 Mendesak</div>
          <div class="drawer-stat-val tabular" style="color:var(--color-down)">${o.prio1}</div>
        </div>
        <div class="drawer-stat">
          <div class="drawer-stat-lbl">ASN Sasaran</div>
          <div class="drawer-stat-val tabular">${o.asnSasaran !== null ? fmt(o.asnSasaran) : '—'}</div>
        </div>
      </div>
      <div class="dp-section">
        <div class="dp-label">Profil ASN OPD &amp; Jenis Dominan</div>
        <div class="dp-value">${esc(o.jumlahAsnLabel)} · Dominan: <strong>${esc(o.jenisDominan)}</strong></div>
      </div>
      <div class="dp-section">
        <div class="dp-label">Distribusi Prioritas</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
          <span class="chip chip-down">P1: ${o.prio1}</span>
          <span class="chip chip-accent">P2: ${o.prio2}</span>
          <span class="chip chip-muted">P3: ${o.prio3}</span>
          <span class="chip chip-warn">Kosong: ${o.belumDiisi}</span>
        </div>
      </div>
      <div class="dp-section">
        <div class="dp-label">Contoh Kebutuhan Mendesak (${p1Items.length} teratas)</div>
        ${p1Items.length ? p1Items.map((it) => `
          <div style="padding:8px 10px;border:1px solid var(--color-line);border-radius:8px;margin-top:6px;">
            <div style="font-weight:500;font-size:12.5px;">${esc(it.kompetensi)}</div>
            <div class="muted-label" style="margin-top:2px;">${esc(it.jabatan)} · ${it.jumlahAsn ?? '—'} ASN</div>
          </div>
        `).join('') : '<div class="muted-label" style="margin-top:4px;">Tidak ada item Prioritas 1.</div>'}
      </div>
    `;
    drawerBackdrop.classList.remove('hidden');
  };

  const closeOpdDrawer = () => {
    drawerBackdrop.classList.add('hidden');
  };

  document.getElementById('btn-close-drawer').addEventListener('click', closeOpdDrawer);
  drawerBackdrop.addEventListener('click', (e) => {
    if (e.target === drawerBackdrop) closeOpdDrawer();
  });
  document.getElementById('btn-drawer-to-detail').addEventListener('click', () => {
    if (!state.drawerOpd) return;
    state.opd = state.drawerOpd;
    closeOpdDrawer();
    syncControls();
    switchTab('detail');
  });

  // Render Needs Attention (high P1 or verification catatan)
  const renderAttention = () => {
    const flagged = D.opdSummary
      .filter((o) => (o.catatan && o.catatan.length > 0) || o.prio1 >= 10)
      .sort((a, b) => (b.prio1 + (b.catatan ? 5 : 0)) - (a.prio1 + (a.catatan ? 5 : 0)))
      .slice(0, 6);

    document.getElementById('attention-count').textContent = `${flagged.length} OPD`;
    const el = document.getElementById('attention-list');
    el.innerHTML = '';

    flagged.forEach((o) => {
      const div = document.createElement('div');
      div.className = 'attention-row';
      const issue = o.prio1 >= 10
        ? `<span class="chip chip-down">${o.prio1} Prio 1</span>`
        : `<span class="chip chip-warn">Verifikasi</span>`;
      div.innerHTML = `
        <div class="att-left">
          <div class="att-name">${esc(o.kode)}</div>
          <div class="att-meta">${o.itemKebutuhan} item · ${esc(o.catatan || o.jenisDominan)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          ${issue}
          <button class="att-act-btn">Detail</button>
        </div>
      `;
      div.querySelector('.att-act-btn').addEventListener('click', () => {
        state.opd = o.kode;
        syncControls();
        switchTab('detail');
      });
      el.appendChild(div);
    });
  };

  // Render Jenis Kompetensi (3px slim share bar)
  const renderJenis = () => {
    const total = D.jenisDist.reduce((s, x) => s + x.items, 0) || 1;
    const el = document.getElementById('jenis-list');
    el.innerHTML = '';
    D.jenisDist.forEach((j) => {
      const pct = ((j.items / total) * 100).toFixed(1);
      const row = document.createElement('div');
      row.className = 'ranked-row clickable';
      row.title = `Klik untuk lihat item ${j.jenis} di Detail`;
      row.innerHTML = `
        <div class="ranked-row-top">
          <span class="ranked-name">${esc(j.jenis)}</span>
          <span class="ranked-val">${j.items} item (${pct}%) · ${fmt(j.asn)} ASN</span>
        </div>
        <div class="share-track"><div class="share-fill" style="width:${pct}%"></div></div>
      `;
      row.addEventListener('click', () => {
        state.detailJenis = j.jenis;
        document.getElementById('detail-jenis').value = j.jenis;
        switchTab('detail');
        showToast(`Menampilkan kompetensi ${j.jenis}`);
      });
      el.appendChild(row);
    });
  };

  // Render 5 Klaster Gap
  const renderGaps = () => {
    const el = document.getElementById('gap-list');
    el.innerHTML = '';
    const gapTerms = ['digital', 'sertifikasi', 'kepemimpinan', 'kebijakan', 'teknis', 'kepegawaian'];
    D.gaps.forEach((g, idx) => {
      const sevClass = g.keparahan === 'Sangat Tinggi' ? 'chip-down' : 'chip-warn';
      const row = document.createElement('div');
      row.className = 'gap-row clickable';
      row.title = 'Klik untuk cari item terkait klaster ini di Detail';
      row.innerHTML = `
        <div>
          <div class="gap-title">${g.no}. ${esc(g.klaster)}</div>
          <div class="gap-sub">${esc(g.opdPola)}</div>
        </div>
        <div class="gap-badges">
          <span class="chip chip-muted">${esc(g.sifat)}</span>
          <span class="chip ${sevClass}">${esc(g.keparahan)}</span>
        </div>
      `;
      row.addEventListener('click', () => {
        const term = gapTerms[idx] || '';
        state.detailSearch = term;
        document.getElementById('detail-search').value = term;
        switchTab('detail');
        showToast(`Filter Detail: "${term}"`);
      });
      el.appendChild(row);
    });
  };

  // Render Top Keywords
  const renderKeywords = () => {
    const top = D.keywords.slice(0, 10);
    const maxK = top[0]?.count || 1;
    const el = document.getElementById('keyword-list');
    el.innerHTML = '';
    top.forEach((k) => {
      const w = ((k.count / maxK) * 100).toFixed(1);
      const row = document.createElement('div');
      row.className = 'ranked-row clickable';
      row.title = `Klik untuk cari "${k.keyword}" di Detail`;
      row.innerHTML = `
        <div class="ranked-row-top">
          <span class="ranked-name">${esc(k.keyword)}</span>
          <span class="ranked-val">${k.count}</span>
        </div>
        <div class="share-track"><div class="share-fill" style="width:${w}%"></div></div>
      `;
      row.addEventListener('click', () => {
        state.detailSearch = k.keyword;
        document.getElementById('detail-search').value = k.keyword;
        switchTab('detail');
        showToast(`Pencarian Detail: "${k.keyword}"`);
      });
      el.appendChild(row);
    });
  };

  // Render Heatmap Matrix
  const renderMatriks = () => {
    const tbl = document.getElementById('heatmap-table');
    const headers = D.matriksHeader;
    let html = '<thead><tr><th class="tema-col">Tema Kompetensi</th>';
    headers.forEach((opd) => {
      html += `<th class="opd-col-hdr" data-opd="${esc(opd)}">${esc(opd)}</th>`;
    });
    html += '</tr></thead><tbody>';

    D.matriks.forEach((row) => {
      html += `<tr><td class="tema-cell">${esc(row.tema)}</td>`;
      headers.forEach((opd) => {
        const v = row.values[opd] || 0;
        let tier = 'hm-0';
        if (v >= 6) tier = 'hm-4';
        else if (v >= 4) tier = 'hm-3';
        else if (v >= 2) tier = 'hm-2';
        else if (v === 1) tier = 'hm-1';
        html += `<td class="hm-cell ${tier}" data-opd="${esc(opd)}" data-tema="${esc(row.tema)}" data-val="${v}">${v > 0 ? v : '—'}</td>`;
      });
      html += '</tr>';
    });
    html += '</tbody>';
    tbl.innerHTML = html;

    tbl.querySelectorAll('.hm-cell').forEach((cell) => {
      cell.addEventListener('mouseenter', (e) => {
        const { opd, tema, val } = cell.dataset;
        showTip(e, `<div><strong>${esc(opd)}</strong></div><div>${esc(tema)}</div><div class="tip-val">${val} item</div>`);
      });
      cell.addEventListener('mouseleave', hideTip);
      cell.addEventListener('click', () => {
        state.opd = cell.dataset.opd;
        syncControls();
        switchTab('detail');
      });
    });

    tbl.querySelectorAll('.opd-col-hdr').forEach((th) => {
      th.addEventListener('click', () => {
        state.opd = th.dataset.opd;
        syncControls();
        switchTab('detail');
      });
    });
  };

  // Render Detail Table + Side Pane
  const renderDetail = () => {
    const rows = [...getFilteredDetails()];
    if (state.detailSortCol) {
      const dir = state.detailSortDir === 'asc' ? 1 : -1;
      const prioRank = (p) => {
        const c = prioCode(p);
        return c === '0' ? 4 : Number(c);
      };
      rows.sort((a, b) => {
        let va, vb;
        switch (state.detailSortCol) {
          case 'opd':
            va = a.kodeOpd || '';
            vb = b.kodeOpd || '';
            return va.localeCompare(vb, 'id') * dir;
          case 'jabatan':
            va = a.jabatan || '';
            vb = b.jabatan || '';
            return va.localeCompare(vb, 'id') * dir;
          case 'asn':
            va = a.jumlahAsn ?? -1;
            vb = b.jumlahAsn ?? -1;
            return (va - vb) * dir;
          case 'jenis':
            va = a.jenis || '';
            vb = b.jenis || '';
            return va.localeCompare(vb, 'id') * dir;
          case 'kompetensi':
            va = a.kompetensi || '';
            vb = b.kompetensi || '';
            return va.localeCompare(vb, 'id') * dir;
          case 'prioritas':
            return (prioRank(a.prioritas) - prioRank(b.prioritas)) * dir;
          default:
            return 0;
        }
      });
    }

    document.querySelectorAll('.th-sort-btn').forEach((btn) => {
      const isCol = btn.dataset.sortCol === state.detailSortCol;
      btn.classList.toggle('active', isCol);
      const ind = btn.querySelector('.sort-ind');
      if (ind) ind.textContent = isCol ? (state.detailSortDir === 'asc' ? '↑' : '↓') : '↕';
    });

    document.getElementById('detail-shown-count').textContent = `${rows.length} item`;
    const tbody = document.getElementById('detail-tbody');
    tbody.innerHTML = '';

    rows.forEach((item) => {
      const code = prioCode(item.prioritas);
      const tr = document.createElement('tr');
      if (state.selectedDetailNo === item.no) tr.classList.add('selected');
      tr.innerHTML = `
        <td><strong>${esc(item.kodeOpd)}</strong></td>
        <td>${esc(item.jabatan || '—')}</td>
        <td class="num">${item.jumlahAsn !== null ? fmt(item.jumlahAsn) : '—'}</td>
        <td>${esc(item.jenis || '—')}</td>
        <td>${esc(item.kompetensi || '—')}</td>
        <td><span class="chip ${prioChipClass(code)}">${prioLabel(code)}</span></td>
      `;
      tr.addEventListener('click', () => {
        state.selectedDetailNo = item.no;
        renderDetail();
      });
      tbody.appendChild(tr);
    });

    const selected = rows.find((r) => r.no === state.selectedDetailNo) || rows[0] || null;
    const emptyEl = document.getElementById('detail-pane-empty');
    const contentEl = document.getElementById('detail-pane-content');
    if (!selected) {
      emptyEl.classList.remove('hidden');
      contentEl.classList.add('hidden');
    } else {
      state.selectedDetailNo = selected.no;
      emptyEl.classList.add('hidden');
      contentEl.classList.remove('hidden');
      const code = prioCode(selected.prioritas);
      contentEl.innerHTML = `
        <div class="card-head">
          <span class="chip ${prioChipClass(code)}">${prioLabel(code)}</span>
          <span class="muted-label tabular">#${selected.no}</span>
        </div>
        <div class="dp-section">
          <div class="dp-label">OPD</div>
          <div class="dp-value"><strong>${esc(selected.kodeOpd)}</strong> — ${esc(selected.namaOpd)}</div>
        </div>
        <div class="dp-section">
          <div class="dp-label">Jabatan / Kelompok Sasaran</div>
          <div class="dp-value">${esc(selected.jabatan || '—')} (${selected.jumlahAsn !== null ? fmt(selected.jumlahAsn) + ' ASN' : '—'})</div>
        </div>
        <div class="dp-section">
          <div class="dp-label">Kompetensi Dibutuhkan (${esc(selected.jenis)})</div>
          <div class="dp-value">${esc(selected.kompetensi || '—')}</div>
        </div>
        <div class="dp-section">
          <div class="dp-label">Kesenjangan / Alasan</div>
          <div class="dp-value">${esc(selected.kesenjangan || '—')}</div>
        </div>
        <div class="dp-section">
          <div class="dp-label">Usulan Bentuk Pengembangan</div>
          <div class="dp-value">${esc(selected.usulan || '—')}</div>
        </div>
      `;
    }
  };

  // Render Program & Renaksi
  const renderRenaksi = () => {
    // Roadmap
    const rmGrid = document.getElementById('roadmap-grid');
    rmGrid.innerHTML = D.roadmap.map((r) => `
      <div class="roadmap-card">
        <div class="rm-q">${esc(r.triwulan)} · 2027</div>
        <div class="rm-text">${esc(r.fokus)}</div>
      </div>
    `).join('');

    // Programs or Fondasi
    const pList = document.getElementById('program-list');
    if (state.progTab === 'programs') {
      pList.innerHTML = D.programs.map((p) => `
        <div class="prog-item">
          <div class="prog-head">
            <span class="prog-name">${p.no}. ${esc(p.nama)}</span>
            <span class="chip ${p.prioritas === 1 ? 'chip-down' : 'chip-accent'}">P${p.prioritas}</span>
          </div>
          <div class="prog-meta">${esc(p.sasaran)} · Skala: ${esc(p.skala)} · ${esc(p.bentuk)}</div>
        </div>
      `).join('');
    } else {
      pList.innerHTML = D.intervensiFondasi.map((f) => `
        <div class="prog-item">
          <div class="prog-head">
            <span class="prog-name">${esc(f.kode)} · ${esc(f.intervensi)}</span>
          </div>
          <div class="prog-meta">Output: ${esc(f.output)} · PJ: ${esc(f.pj)}</div>
        </div>
      `).join('');
    }

    // Renaksi Table
    const getStatus = (kode, def) => state.renaksiStatus[kode] || def;
    const totalDone = D.renaksi.filter((r) => getStatus(r.kode, r.status) === 'Selesai').length;
    const pctDone = D.renaksi.length ? Math.round((totalDone / D.renaksi.length) * 100) : 0;
    document.getElementById('renaksi-progress-badge').textContent = `${totalDone} / ${D.renaksi.length} Selesai (${pctDone}%)`;
    const fillEl = document.getElementById('renaksi-progress-fill');
    if (fillEl) fillEl.style.width = `${pctDone}%`;

    const filtered = D.renaksi.filter((r) => {
      const qOk = state.qFilter === 'ALL' || r.waktu.includes(state.qFilter);
      const st = getStatus(r.kode, r.status);
      const sOk = state.renaksiStatusFilter === 'ALL' || st === state.renaksiStatusFilter;
      return qOk && sOk;
    });
    const tbody = document.getElementById('renaksi-tbody');
    tbody.innerHTML = '';

    filtered.forEach((r) => {
      const st = getStatus(r.kode, r.status);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${esc(r.kode)}</strong></td>
        <td>
          <div>${esc(r.kegiatan)}</div>
          <div class="muted-label">${esc(r.output)} · ${esc(r.indikator)}</div>
        </td>
        <td>${esc(r.pj)}</td>
        <td style="white-space:nowrap">${esc(r.waktu)}</td>
        <td><button class="status-btn status-${st}" title="Klik untuk ubah status">${st}</button></td>
      `;
      tr.querySelector('.status-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        const order = ['Belum', 'Berjalan', 'Selesai'];
        const next = order[(order.indexOf(st) + 1) % order.length];
        state.renaksiStatus[r.kode] = next;
        localStorage.setItem('bangkom_renaksi_status', JSON.stringify(state.renaksiStatus));
        renderRenaksi();
        syncControls();
        showToast(`${r.kode}: ${next}`);
      });
      tbody.appendChild(tr);
    });
  };

  const pageTitles = {
    ringkasan: 'Ringkasan',
    matriks: 'Matriks Lintas OPD',
    detail: 'Detail Kebutuhan ASN',
    renaksi: 'Program & Renaksi 2027',
  };

  const closeMobileMenu = () => {
    const pop = document.getElementById('mobile-menu-pop');
    const btn = document.getElementById('btn-mobile-menu');
    if (pop) pop.classList.add('hidden');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  };

  // Tab switching
  const switchTab = (tabName) => {
    state.tab = tabName;
    document.querySelectorAll('.side-nav-item, .mobile-menu-tile').forEach((b) => {
      const active = b.dataset.tab === tabName;
      b.classList.toggle('active', active);
      if (b.hasAttribute('aria-selected')) b.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.tab-view').forEach((v) => {
      v.classList.toggle('active', v.id === `view-${tabName}`);
    });
    const titleEl = document.getElementById('current-page-title');
    if (titleEl) titleEl.textContent = pageTitles[tabName] || 'Ringkasan';
    closeMobileMenu();
    render();
  };

  const syncControls = () => {
    document.getElementById('filter-opd').value = state.opd;
    document.getElementById('filter-prio').value = state.prio;
    const count = D.details.filter((item) => {
      if (state.opd !== 'ALL' && item.kodeOpd !== state.opd) return false;
      if (state.prio !== 'ALL' && prioCode(item.prioritas) !== state.prio) return false;
      return true;
    }).length;
    const detailCountEl = document.getElementById('tab-detail-count');
    if (detailCountEl) detailCountEl.textContent = count;
    const detailBtn = document.querySelector('.side-nav-item[data-tab="detail"]');
    if (detailBtn) detailBtn.dataset.tip = `Detail Kebutuhan · ${count} item`;

    const totalDone = D.renaksi.filter((r) => (state.renaksiStatus[r.kode] || r.status) === 'Selesai').length;
    const renNav = document.getElementById('nav-renaksi-count');
    if (renNav) renNav.textContent = `${totalDone}/${D.renaksi.length}`;
    const renBtn = document.querySelector('.side-nav-item[data-tab="renaksi"]');
    if (renBtn) renBtn.dataset.tip = `Program & Renaksi · ${totalDone}/${D.renaksi.length} Selesai`;

    document.querySelectorAll('[data-d-prio]').forEach((b) => {
      b.classList.toggle('active', b.dataset.dPrio === state.prio);
    });
    document.querySelectorAll('[data-quick]').forEach((b) => {
      const q = b.dataset.quick;
      const isActive = (q === 'all' && state.prio === 'ALL' && state.opd === 'ALL') ||
        (q === 'prio1' && state.prio === '1') ||
        (q === 'prio2' && state.prio === '2');
      b.classList.toggle('active', isActive);
    });
  };

  // Sidebar icon rail tooltips
  document.querySelectorAll('.side-nav-item[data-tip]').forEach((btn) => {
    btn.addEventListener('mouseenter', (e) => {
      showTip(e, `<strong>${esc(btn.dataset.tip)}</strong>`);
    });
    btn.addEventListener('mouseleave', hideTip);
  });

  const render = () => {
    renderFilterBanner();
    syncControls();
    if (state.tab === 'ringkasan') {
      renderKPIs();
      renderOpdBars();
      renderAttention();
      renderJenis();
      renderGaps();
      renderKeywords();
    } else if (state.tab === 'matriks') {
      renderMatriks();
    } else if (state.tab === 'detail') {
      renderDetail();
    } else if (state.tab === 'renaksi') {
      renderRenaksi();
    }
  };

  // Event Listeners
  document.querySelectorAll('.side-nav-item, .mobile-menu-tile').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  const mobileMenuBtn = document.getElementById('btn-mobile-menu');
  const mobileMenuPop = document.getElementById('mobile-menu-pop');
  if (mobileMenuBtn && mobileMenuPop) {
    mobileMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = mobileMenuPop.classList.contains('hidden');
      mobileMenuPop.classList.toggle('hidden', !willOpen);
      mobileMenuBtn.setAttribute('aria-expanded', String(willOpen));
    });
    document.addEventListener('click', (e) => {
      if (!mobileMenuPop.classList.contains('hidden') && !mobileMenuPop.contains(e.target) && e.target !== mobileMenuBtn) {
        closeMobileMenu();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeMobileMenu();
        closeOpdDrawer();
      }
    });
  }

  // Ringkasan Quick-Filter Pills & Tanya Malaqbi
  document.querySelectorAll('[data-quick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = btn.dataset.quick;
      if (q === 'all') {
        state.opd = 'ALL';
        state.prio = 'ALL';
        render();
      } else if (q === 'prio1') {
        state.prio = state.prio === '1' ? 'ALL' : '1';
        render();
      } else if (q === 'prio2') {
        state.prio = state.prio === '2' ? 'ALL' : '2';
        render();
      } else if (q === 'digital') {
        state.detailSearch = 'digital';
        document.getElementById('detail-search').value = 'digital';
        switchTab('detail');
        showToast('Menampilkan item terkait Kompetensi Digital');
      }
    });
  });

  document.getElementById('btn-ask-malaqbi').addEventListener('click', () => {
    const panel = document.getElementById('malaqbi-panel');
    const fab = document.getElementById('malaqbi-fab');
    panel.classList.remove('hidden');
    fab.setAttribute('aria-expanded', 'true');
    document.getElementById('malaqbi-input').focus();
  });

  // Detail Priority Quick-Pills
  document.querySelectorAll('[data-d-prio]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.prio = btn.dataset.dPrio;
      render();
    });
  });

  // Renaksi Status Filter Pills
  document.querySelectorAll('[data-rs-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.renaksiStatusFilter = btn.dataset.rsFilter;
      document.querySelectorAll('[data-rs-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderRenaksi();
    });
  });

  opdSelect.addEventListener('change', (e) => {
    state.opd = e.target.value;
    render();
  });

  document.getElementById('filter-prio').addEventListener('change', (e) => {
    state.prio = e.target.value;
    render();
  });

  const resetAll = () => {
    state.opd = 'ALL';
    state.prio = 'ALL';
    render();
  };
  document.getElementById('btn-reset-filters').addEventListener('click', resetAll);
  document.getElementById('banner-clear-btn').addEventListener('click', resetAll);

  document.querySelectorAll('[data-opd-limit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.opdLimit = Number(btn.dataset.opdLimit);
      document.querySelectorAll('[data-opd-limit]').forEach((b) => b.classList.toggle('active', b === btn));
      renderOpdBars();
    });
  });

  document.getElementById('detail-search').addEventListener('input', (e) => {
    state.detailSearch = e.target.value;
    renderDetail();
  });

  document.getElementById('detail-jenis').addEventListener('change', (e) => {
    state.detailJenis = e.target.value;
    renderDetail();
  });

  document.querySelectorAll('.th-sort-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const col = btn.dataset.sortCol;
      if (state.detailSortCol !== col) {
        state.detailSortCol = col;
        state.detailSortDir = 'asc';
      } else if (state.detailSortDir === 'asc') {
        state.detailSortDir = 'desc';
      } else {
        state.detailSortCol = null;
        state.detailSortDir = 'asc';
      }
      renderDetail();
    });
  });

  document.getElementById('btn-export-csv').addEventListener('click', () => {
    const rows = getFilteredDetails();
    const header = ['No', 'Kode OPD', 'Nama OPD', 'Jabatan', 'Jumlah ASN', 'Jenis', 'Kompetensi', 'Kesenjangan', 'Usulan', 'Prioritas'];
    const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [header.join(','), ...rows.map((r) => [r.no, r.kodeOpd, r.namaOpd, r.jabatan, r.jumlahAsn ?? '', r.jenis, r.kompetensi, r.kesenjangan, r.usulan, r.prioritas].map(csvCell).join(','))];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `bangkom_sulbar_2027_${state.opd}.csv`;
    a.click();
    showToast(`CSV diunduh (${rows.length} baris)`);
  });

  document.querySelectorAll('[data-prog-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.progTab = btn.dataset.progTab;
      document.querySelectorAll('[data-prog-tab]').forEach((b) => b.classList.toggle('active', b === btn));
      renderRenaksi();
    });
  });

  document.querySelectorAll('[data-q-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.qFilter = btn.dataset.qFilter;
      document.querySelectorAll('[data-q-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderRenaksi();
    });
  });

  document.getElementById('btn-reset-renaksi').addEventListener('click', () => {
    state.renaksiStatus = {};
    localStorage.removeItem('bangkom_renaksi_status');
    renderRenaksi();
    syncControls();
    showToast('Status Renaksi dikembalikan ke Belum');
  });

  // Root Cause Modal
  const modal = document.getElementById('modal-root-cause');
  document.getElementById('root-cause-list').innerHTML = D.rootCauses.map((rc) => `<li>${esc(rc)}</li>`).join('');
  document.getElementById('btn-root-cause').addEventListener('click', () => modal.classList.remove('hidden'));
  document.getElementById('btn-close-modal').addEventListener('click', () => modal.classList.add('hidden'));
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.add('hidden'); });

  // Malaqbi AI Assistant (Gemini)
  const malaqbiFab = document.getElementById('malaqbi-fab');
  const malaqbiPanel = document.getElementById('malaqbi-panel');
  const malaqbiMsgs = document.getElementById('malaqbi-messages');
  const malaqbiForm = document.getElementById('malaqbi-form');
  const malaqbiInput = document.getElementById('malaqbi-input');
  const malaqbiSend = document.getElementById('malaqbi-send');
  const malaqbiKeyBox = document.getElementById('malaqbi-key-box');
  const malaqbiKeyInput = document.getElementById('malaqbi-key-input');

  const getGeminiKey = () =>
    (window.MALAQBI_CONFIG && window.MALAQBI_CONFIG.apiKey) ||
    localStorage.getItem('malaqbi_gemini_key') ||
    '';

  const malaqbiHistory = [];

  const appendMalaqbiMsg = (role, text, isError = false) => {
    const div = document.createElement('div');
    div.className = `m-msg ${role === 'user' ? 'm-msg-user' : 'm-msg-ai'}${isError ? ' m-msg-err' : ''}`;
    div.textContent = text;
    malaqbiMsgs.appendChild(div);
    malaqbiMsgs.scrollTop = malaqbiMsgs.scrollHeight;
    return div;
  };

  const resetMalaqbiChat = () => {
    malaqbiHistory.length = 0;
    malaqbiMsgs.innerHTML = '';
    appendMalaqbiMsg('ai', 'Halo! Saya SIBANGKOM, asisten AI untuk SDK (Sistem Dashboard Kompetensi) ASN Sulbar 2027 (33 OPD, 369 item kebutuhan). Ada yang ingin dianalisis?');
  };
  resetMalaqbiChat();

  const buildHcdpContext = () => {
    const opds = D.opdSummary
      .map((o) => `${o.kode}|${o.nama}|ASN_OPD:${o.jumlahAsnLabel}|Item:${o.itemKebutuhan}|Sasaran:${o.asnSasaran ?? '-'}|P1:${o.prio1}|P2:${o.prio2}|P3:${o.prio3}|Kosong:${o.belumDiisi}|Dom:${o.jenisDominan}`)
      .join('\n');

    const matriks = D.matriks
      .map((m) => {
        const nonZero = Object.entries(m.values)
          .filter(([, v]) => v > 0)
          .map(([k, v]) => `${k}:${v}`)
          .join(', ');
        return `${m.tema} => ${nonZero}`;
      })
      .join('\n');

    const details = D.details
      .map((d) => `#${d.no}|${d.kodeOpd}|${d.jabatan}|ASN:${d.jumlahAsn ?? '-'}|${d.jenis}|Komp:${d.kompetensi}|Gap:${d.kesenjangan}|Usulan:${d.usulan}|Prio:${d.prioritas}`)
      .join('\n');

    const gaps = D.gaps
      .map((g) => `${g.no}. ${g.klaster} | Keparahan:${g.keparahan} | Vol:${g.volume} | OPD:${g.opdPola} | Sifat:${g.sifat}`)
      .join('\n');

    const progs = D.programs
      .map((p) => `${p.no}. ${p.nama} | Sasaran:${p.sasaran} | OPD:${p.opdTerkait} | Bentuk:${p.bentuk} | Skala:${p.skala} | Prio:${p.prioritas}`)
      .join('\n');

    const fondasi = D.intervensiFondasi
      .map((f) => `${f.kode}: ${f.intervensi} | Akar:${f.akar} | Output:${f.output} | PJ:${f.pj}`)
      .join('\n');

    const jenisDist = D.jenisDist.map((j) => `${j.jenis}:${j.items} item (${j.asn} ASN)`).join(', ');
    const keywords = D.keywords.map((k) => `${k.keyword}:${k.count}`).join(', ');
    const rm = D.roadmap.map((r) => `${r.triwulan}: ${r.fokus}`).join('\n');

    const renaksi = D.renaksi
      .map((r) => {
        const st = state.renaksiStatus[r.kode] || r.status;
        return `${r.kode}|${r.kegiatan}|Out:${r.output}|PJ:${r.pj}|Waktu:${r.waktu}|Indikator:${r.indikator}|Prio:${r.prioritas}|Status:${st}`;
      })
      .join('\n');

    return `Anda adalah SIBANGKOM, asisten AI resmi SDK (Sistem Dashboard Kompetensi) ASN Provinsi Sulawesi Barat Tahun 2027.
Anda memiliki akses PENUH ke seluruh data Analisis Bangkom ASN Sulbar 2027 (33 OPD, 369 item berprioritas). Jawab dalam Bahasa Indonesia yang jelas, ringkas, dan akurat berdasarkan data di bawah ini. Jangan mengarang angka.

[STATUS FILTER DASHBOARD SAAT INI]
Tab aktif: ${state.tab} | Filter OPD: ${state.opd} | Filter Prioritas: ${state.prio}

[META]
Total OPD: ${D.meta.totalOpd} | Total Item: ${D.meta.totalItems} | Headcount ASN OPD: ${D.meta.totalHeadcount} | Akumulasi Target: ${D.meta.totalAsnSasaran} | Prio 1: ${D.meta.totalPrio1} | Prio 2: ${D.meta.totalPrio2} | Prio 3: ${D.meta.totalPrio3}

[1. RINGKASAN 33 OPD]
${opds}

[2. MATRIKS TEMA KOMPETENSI LINTAS OPD]
${matriks}

[3. DETAIL 369 ITEM KEBUTUHAN]
${details}

[4. ANALISIS 6 KLASTER GAP & AKAR MASALAH]
${gaps}
Akar Masalah: ${D.rootCauses.join(' | ')}

[5. 12 PROGRAM TERPADU 2027]
${progs}

[6. DISTRIBUSI & KEYWORD]
Jenis: ${jenisDist}
Keywords: ${keywords}

[7. INTERVENSI FONDASI (F1-F5) & ROADMAP 2027]
${fondasi}
Roadmap:
${rm}

[8. MATRIKS RENCANA AKSI (21 KEGIATAN, TERMASUK STATUS TERKINI)]
${renaksi}`;
  };

  const callGemini = async (userText) => {
    const apiKey = getGeminiKey().trim();
    const payload = {
      systemInstruction: { parts: [{ text: buildHcdpContext() }] },
      contents: [...malaqbiHistory, { role: 'user', parts: [{ text: userText }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 1500 },
    };

    malaqbiHistory.push({ role: 'user', parts: [{ text: userText }] });
    const thinkingEl = appendMalaqbiMsg('ai', 'Menganalisis data…');
    malaqbiSend.disabled = true;

    let replyText = null;
    let lastErr = '';

    // 1. If no client key, try Vercel /api/sibangkom serverless proxy first
    if (!apiKey) {
      try {
        const res = await fetch('/api/sibangkom', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const json = await res.json();
          replyText = json?.candidates?.[0]?.content?.parts?.[0]?.text || null;
        } else {
          const errJson = await res.json().catch(() => ({}));
          lastErr = errJson?.error?.message || `HTTP ${res.status}`;
        }
      } catch (err) {
        lastErr = err.message || 'Endpoint /api/sibangkom tidak tersedia';
      }

      if (!replyText) {
        malaqbiSend.disabled = false;
        malaqbiHistory.pop();
        malaqbiKeyBox.classList.remove('hidden');
        thinkingEl.classList.add('m-msg-err');
        thinkingEl.textContent = `Server AI (${lastErr || 'key belum diatur'}). Anda dapat mengisi API key di atas, atau atur GEMINI_API_KEY di Vercel Environment Variables.`;
        return;
      }
    } else {
      // 2. Client key available (config.local.js or localStorage)
      const models = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];
      for (const model of models) {
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            }
          );
          const json = await res.json();
          if (!res.ok) {
            lastErr = json?.error?.message || `HTTP ${res.status}`;
            continue;
          }
          replyText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (replyText) break;
        } catch (err) {
          lastErr = err.message || 'Gagal terhubung ke Gemini API';
        }
      }
    }

    malaqbiSend.disabled = false;
    if (replyText) {
      thinkingEl.textContent = replyText.trim();
      malaqbiHistory.push({ role: 'model', parts: [{ text: replyText.trim() }] });
    } else {
      thinkingEl.classList.add('m-msg-err');
      thinkingEl.textContent = `Gagal memanggil Gemini: ${lastErr}`;
      malaqbiHistory.pop();
    }
    malaqbiMsgs.scrollTop = malaqbiMsgs.scrollHeight;
  };

  malaqbiFab.addEventListener('click', () => {
    const willOpen = malaqbiPanel.classList.contains('hidden');
    malaqbiPanel.classList.toggle('hidden', !willOpen);
    malaqbiFab.setAttribute('aria-expanded', String(willOpen));
    if (willOpen) malaqbiInput.focus();
  });

  document.getElementById('malaqbi-close-btn').addEventListener('click', () => {
    malaqbiPanel.classList.add('hidden');
    malaqbiFab.setAttribute('aria-expanded', 'false');
  });

  document.getElementById('malaqbi-clear-btn')?.addEventListener('click', resetMalaqbiChat);

  document.getElementById('malaqbi-key-btn')?.addEventListener('click', () => {
    malaqbiKeyInput.value = getGeminiKey();
    malaqbiKeyBox.classList.toggle('hidden');
  });

  document.getElementById('malaqbi-key-save').addEventListener('click', () => {
    const val = malaqbiKeyInput.value.trim();
    if (val) {
      localStorage.setItem('malaqbi_gemini_key', val);
      malaqbiKeyBox.classList.add('hidden');
      appendMalaqbiMsg('ai', 'API key Gemini berhasil disimpan di browser.');
    }
  });

  document.querySelectorAll('.malaqbi-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const q = chip.dataset.prompt;
      appendMalaqbiMsg('user', q);
      callGemini(q);
    });
  });

  let isComposingMalaqbi = false;
  malaqbiInput.addEventListener('compositionstart', () => { isComposingMalaqbi = true; });
  malaqbiInput.addEventListener('compositionend', () => { isComposingMalaqbi = false; });

  malaqbiForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (isComposingMalaqbi) return;
    const q = malaqbiInput.value.trim();
    if (!q || malaqbiSend.disabled) return;
    malaqbiInput.value = '';
    appendMalaqbiMsg('user', q);
    callGemini(q);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!malaqbiPanel.classList.contains('hidden')) {
        malaqbiPanel.classList.add('hidden');
        malaqbiFab.setAttribute('aria-expanded', 'false');
      }
      if (!modal.classList.contains('hidden')) {
        modal.classList.add('hidden');
      }
    }
  });

  // Initial render
  render();
})();
