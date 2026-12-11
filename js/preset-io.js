'use strict';

function onGraphMutated() {
  renderActionPad();
  resetSimulation();
  syncJsonExportBox();
}

function loadPreset(key) {
  const p = PRESETS[key] || PRESETS.lengkap;
  bumpAnimGen();
  stopPlayback();

  state.nodes = JSON.parse(JSON.stringify(p.nodes));
  state.transitions = JSON.parse(JSON.stringify(p.transitions));
  state.subset.table = null;
  state.subset.backupNfa = null;
  el.btnApplySubset.disabled = true;
  el.btnRestoreNfa.disabled = true;
  el.subsetTableWrap.innerHTML = '<div style="padding:12px; font-size:11.5px; color:var(--text-light);">Klik <strong>Hitung Tabel Subset</strong> untuk melihat hasil konversi ε-NFA ke DFA.</div>';

  el.presetSelect.value = key;
  clearSelection();
  renderActionPad();

  el.tapeInput.value = p.sampleTape;
  syncTokensFromInput();
  fitView();
  syncJsonExportBox();
}

function syncJsonExportBox() {
  const payload = {
    nama: 'Simulasi NFA Sistem Parkir QR Code',
    nodes: state.nodes,
    transitions: state.transitions,
    pitaInput: state.sim.tokens.join(' ')
  };
  el.jsonTextarea.value = JSON.stringify(payload, null, 2);
}

function importFromJsonString(rawStr) {
  try {
    const obj = JSON.parse(rawStr);
    if (!obj || !Array.isArray(obj.nodes) || !Array.isArray(obj.transitions)) {
      throw new Error('Format JSON harus memiliki array "nodes" dan "transitions".');
    }
    state.nodes = obj.nodes.map((n, idx) => ({
      id: String(n.id || `q${idx}`),
      label: String(n.label || n.id || `State_${idx}`),
      x: Number(n.x) || 120 + idx * 120,
      y: Number(n.y) || 220,
      isInitial: Boolean(n.isInitial),
      isAccept: Boolean(n.isAccept)
    }));
    if (state.nodes.length > 0 && !state.nodes.some(n => n.isInitial)) {
      state.nodes[0].isInitial = true;
    }
    state.transitions = obj.transitions.map((t, idx) => ({
      id: String(t.id || `t_${idx}`),
      from: String(t.from),
      to: String(t.to),
      symbols: Array.isArray(t.symbols)
        ? t.symbols.map(normalizeSymbol).filter(Boolean)
        : parseSymbolList(String(t.symbol || ''))
    }));

    if (typeof obj.pitaInput === 'string') {
      el.tapeInput.value = obj.pitaInput;
    }
    clearSelection();
    renderActionPad();
    syncTokensFromInput();
    fitView();
    syncJsonExportBox();
    el.modalJson.classList.add('hidden');
    showToast('Konfigurasi NFA berhasil dimuat');
  } catch (err) {
    showToast(`Gagal memuat JSON: ${err.message}`);
  }
}
