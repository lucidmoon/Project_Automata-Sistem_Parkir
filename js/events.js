'use strict';

// Event Interaksi Kanvas SVG (Pan, Zoom, Drag Node)
el.svg.addEventListener('pointerdown', e => {
  if (e.target !== el.svg) return;
  const pt = clientToWorld(e.clientX, e.clientY);

  if (state.tool === 'add-state') {
    addNodeAt(pt.x, pt.y);
    return;
  }

  clearSelection();
  state.panning = true;
  state.panStart = {
    x: e.clientX - state.viewport.panX,
    y: e.clientY - state.viewport.panY
  };
});

window.addEventListener('pointermove', e => {
  if (state.draggingNodeId) {
    const node = state.nodes.find(n => n.id === state.draggingNodeId);
    if (node) {
      const pt = clientToWorld(e.clientX, e.clientY);
      node.x = Math.round(pt.x - state.dragOffset.x);
      node.y = Math.round(pt.y - state.dragOffset.y);
      state.movedDuringDrag = true;
      renderGraph();
    }
  } else if (state.panning) {
    state.viewport.panX = e.clientX - state.panStart.x;
    state.viewport.panY = e.clientY - state.panStart.y;
    updateViewportTransform();
  }
});

window.addEventListener('pointerup', () => {
  if (state.draggingNodeId) {
    state.draggingNodeId = null;
    if (state.movedDuringDrag) syncJsonExportBox();
  }
  state.panning = false;
});

el.svg.addEventListener('wheel', e => {
  e.preventDefault();
  const rect = el.svg.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  const factor = e.deltaY < 0 ? 1.1 : 0.9;
  const newScale = Math.min(2.2, Math.max(0.35, state.viewport.scale * factor));
  state.viewport.panX = mx - (mx - state.viewport.panX) * (newScale / state.viewport.scale);
  state.viewport.panY = my - (my - state.viewport.panY) * (newScale / state.viewport.scale);
  state.viewport.scale = newScale;
  updateViewportTransform();
}, { passive: false });

$('btn-zoom-in').addEventListener('click', () => {
  state.viewport.scale = Math.min(2.2, state.viewport.scale * 1.15);
  updateViewportTransform();
});
$('btn-zoom-out').addEventListener('click', () => {
  state.viewport.scale = Math.max(0.35, state.viewport.scale / 1.15);
  updateViewportTransform();
});
$('btn-fit-view').addEventListener('click', fitView);
$('btn-auto-layout').addEventListener('click', autoLayoutGraph);

document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
  btn.addEventListener('click', () => setTool(btn.dataset.tool));
});

// Inspector Bar
el.selNodeLabel.addEventListener('input', () => {
  if (state.selected?.type !== 'node') return;
  const node = state.nodes.find(n => n.id === state.selected.id);
  if (node) {
    node.label = el.selNodeLabel.value.trim() || node.id;
    renderGraph();
  }
});

el.selNodeInitial.addEventListener('change', () => {
  if (state.selected?.type !== 'node') return;
  if (el.selNodeInitial.checked) {
    state.nodes.forEach(n => { n.isInitial = n.id === state.selected.id; });
  } else {
    const node = state.nodes.find(n => n.id === state.selected.id);
    if (node) node.isInitial = false;
  }
  onGraphMutated();
});

el.selNodeAccept.addEventListener('change', () => {
  if (state.selected?.type !== 'node') return;
  const node = state.nodes.find(n => n.id === state.selected.id);
  if (node) {
    node.isAccept = el.selNodeAccept.checked;
    onGraphMutated();
  }
});

el.selEdgeSymbols.addEventListener('change', () => {
  if (state.selected?.type !== 'edge') return;
  const edge = state.transitions.find(t => t.id === state.selected.id);
  if (!edge) return;
  const syms = parseSymbolList(el.selEdgeSymbols.value);
  if (syms.length === 0) {
    deleteTransition(edge.id);
    return;
  }
  edge.symbols = syms;
  onGraphMutated();
});

$('btn-insert-eps').addEventListener('click', () => {
  const cur = parseSymbolList(el.selEdgeSymbols.value);
  if (!cur.includes(EPS)) cur.push(EPS);
  el.selEdgeSymbols.value = cur.join(', ');
  el.selEdgeSymbols.dispatchEvent(new Event('change'));
});

$('btn-delete-selected').addEventListener('click', () => {
  if (!state.selected) return;
  if (state.selected.type === 'node') deleteNode(state.selected.id);
  else deleteTransition(state.selected.id);
});

// Header & Modals
el.presetSelect.addEventListener('change', () => loadPreset(el.presetSelect.value));

$('btn-open-subset').addEventListener('click', () => {
  el.modalSubset.classList.remove('hidden');
});
$('btn-close-subset').addEventListener('click', () => {
  el.modalSubset.classList.add('hidden');
});
el.btnComputeSubset.addEventListener('click', computeSubsetConstruction);
el.btnApplySubset.addEventListener('click', applySubsetToCanvas);
el.btnRestoreNfa.addEventListener('click', restoreOriginalNfa);

$('btn-open-table').addEventListener('click', () => {
  renderFormalTupleAndTable();
  el.modalTable.classList.remove('hidden');
});
$('btn-close-table').addEventListener('click', () => {
  el.modalTable.classList.add('hidden');
});

$('btn-open-json').addEventListener('click', () => {
  syncJsonExportBox();
  el.modalJson.classList.remove('hidden');
});
$('btn-close-json').addEventListener('click', () => {
  el.modalJson.classList.add('hidden');
});

$('btn-download-json').addEventListener('click', () => {
  syncJsonExportBox();
  const blob = new Blob([el.jsonTextarea.value], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'nfa-parkir-qrcode.json';
  a.click();
  URL.revokeObjectURL(url);
});

$('btn-copy-json').addEventListener('click', () => {
  syncJsonExportBox();
  el.jsonTextarea.select();
  document.execCommand('copy');
  showToast('JSON berhasil disalin');
});

$('btn-load-json-text').addEventListener('click', () => {
  importFromJsonString(el.jsonTextarea.value);
});

$('file-import-json').addEventListener('change', e => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => importFromJsonString(String(reader.result || ''));
  reader.readAsText(file);
  e.target.value = '';
});

// Modal Simbol Transisi
$('btn-sym-eps').addEventListener('click', () => {
  const cur = parseSymbolList(el.symbolModalInput.value);
  if (!cur.includes(EPS)) cur.push(EPS);
  el.symbolModalInput.value = cur.join(', ');
  el.symbolModalInput.focus();
});
$('btn-sym-cancel').addEventListener('click', closeSymbolModal);
$('btn-sym-ok').addEventListener('click', commitSymbolModal);
el.symbolModalInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') commitSymbolModal();
  if (e.key === 'Escape') closeSymbolModal();
});

// Tape & Transport Controls
el.tapeInput.addEventListener('input', syncTokensFromInput);
$('btn-tape-clear').addEventListener('click', () => {
  el.tapeInput.value = '';
  syncTokensFromInput();
});
$('btn-sim-reset').addEventListener('click', resetSimulation);
el.btnSimBack.addEventListener('click', stepBackward);
el.btnSimPlay.addEventListener('click', togglePlay);
$('btn-sim-step').addEventListener('click', stepForward);
el.simSpeed.addEventListener('change', () => {
  state.sim.speed = parseFloat(el.simSpeed.value) || 1;
});

// Delegasi Klik Tombol Aksi Pengendara
el.actionPadGrid.addEventListener('click', e => {
  const resetBtn = e.target.closest('[data-action-reset]');
  if (resetBtn) {
    resetSimulation();
    return;
  }
  const actBtn = e.target.closest('[data-action-token]');
  if (actBtn) {
    triggerRiderAction(actBtn.dataset.actionToken);
  }
});

// Shortcut Keyboard Editor Graf
window.addEventListener('keydown', e => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (!el.modalSymbol.classList.contains('hidden')) return;

  const key = e.key.toLowerCase();
  if (key === 'v') setTool('select');
  else if (key === 's') setTool('add-state');
  else if (key === 't') setTool('add-transition');
  else if (key === 'd') setTool('delete');
});

const parkingSceneToggle = $('toggle-parking-scene');
if (parkingSceneToggle) {
  parkingSceneToggle.addEventListener('change', () => {
    const visible = parkingSceneToggle.checked;
    $('parking-scene-column').hidden = !visible;
    $('split-workspace').classList.toggle('parking-scene-hidden', !visible);
    if (parkingScene) parkingScene.setVisible(visible);
  });
}
