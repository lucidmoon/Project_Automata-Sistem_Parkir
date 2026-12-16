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

const btnOpenSubset = $('btn-open-subset');
if (btnOpenSubset) {
  btnOpenSubset.addEventListener('click', () => {
    el.modalSubset.classList.remove('hidden');
  });
}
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

const btnOpenJson = $('btn-open-json');
if (btnOpenJson) {
  btnOpenJson.addEventListener('click', () => {
    syncJsonExportBox();
    el.modalJson.classList.remove('hidden');
  });
}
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
const tapeDialog = $('tape-dialog');
const tapeDialogLauncher = $('btn-open-tape-dialog');

function bindFloatingWindowDragging(windowElement, handle, topProperty, minimumTop, minimumVisibleHeight) {
  let drag = null;

  function keepInViewport() {
    if (windowElement.hidden) return;
    if (!windowElement.style.left && !windowElement.style.getPropertyValue(topProperty)) return;

    const bounds = windowElement.getBoundingClientRect();
    const minTop = minimumTop();
    const availableHeight = Math.max(0, window.innerHeight - minTop);
    const visibleHeight = Math.min(bounds.height, Math.max(minimumVisibleHeight, availableHeight));
    const maxTop = Math.max(minTop, window.innerHeight - visibleHeight);
    const top = Math.max(minTop, Math.min(maxTop, bounds.top));
    const maxLeft = Math.max(0, window.innerWidth - bounds.width);
    if (windowElement.style.left) {
      windowElement.style.left = `${Math.max(0, Math.min(maxLeft, bounds.left))}px`;
    }
    windowElement.style.setProperty(topProperty, `${top}px`);
  }

  handle.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('button')) return;
    const bounds = windowElement.getBoundingClientRect();
    drag = {
      pointerId: event.pointerId,
      offsetX: event.clientX - bounds.left,
      offsetY: event.clientY - bounds.top
    };
    handle.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  handle.addEventListener('pointermove', event => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const bounds = windowElement.getBoundingClientRect();
    const minTop = minimumTop();
    const availableHeight = Math.max(0, window.innerHeight - minTop);
    const visibleHeight = Math.min(bounds.height, Math.max(minimumVisibleHeight, availableHeight));
    const maxTop = Math.max(minTop, window.innerHeight - visibleHeight);
    const maxLeft = Math.max(0, window.innerWidth - bounds.width);
    const left = Math.max(0, Math.min(maxLeft, event.clientX - drag.offsetX));
    const top = Math.max(minTop, Math.min(maxTop, event.clientY - drag.offsetY));
    windowElement.style.left = `${left}px`;
    windowElement.style.right = 'auto';
    windowElement.style.bottom = 'auto';
    windowElement.style.setProperty(topProperty, `${top}px`);
  });

  const stopDragging = event => {
    if (drag?.pointerId === event.pointerId) drag = null;
  };
  handle.addEventListener('pointerup', stopDragging);
  handle.addEventListener('pointercancel', stopDragging);
  window.addEventListener('resize', keepInViewport);
  return keepInViewport;
}

const keepTapeDialogInViewport = bindFloatingWindowDragging(
  tapeDialog,
  tapeDialog.querySelector('.tape-dialog-header'),
  '--tape-dialog-top',
  () => 0,
  253
);

$('btn-close-tape-dialog').addEventListener('click', () => {
  tapeDialog.hidden = true;
  tapeDialogLauncher.hidden = false;
  tapeDialogLauncher.setAttribute('aria-expanded', 'false');
  tapeDialogLauncher.focus();
});
tapeDialogLauncher.addEventListener('click', () => {
  tapeDialog.hidden = false;
  tapeDialogLauncher.hidden = true;
  tapeDialogLauncher.setAttribute('aria-expanded', 'true');
  keepTapeDialogInViewport();
  $('btn-close-tape-dialog').focus();
});

el.tapeInput.addEventListener('input', syncTokensFromInput);
$('btn-tape-clear').addEventListener('click', clearTapeInput);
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
    clearTapeInput();
    return;
  }
  const actBtn = e.target.closest('[data-action-token]');
  if (actBtn) {
    appendActionToTape(actBtn.dataset.actionToken);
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

const parkingWindow = $('parking-window');
const parkingWindowLauncher = $('btn-open-parking-window');
const parkingWindowClose = $('btn-close-parking-window');
const keepParkingWindowInViewport = bindFloatingWindowDragging(
  parkingWindow,
  $('parking-window-header'),
  '--parking-window-top',
  () => Math.min(
    document.querySelector('.topbar').getBoundingClientRect().bottom + 8,
    Math.max(52, window.innerHeight - 80)
  ),
  180
);

function setParkingWindowOpen(isOpen) {
  parkingWindow.hidden = !isOpen;
  parkingWindowLauncher.setAttribute('aria-expanded', String(isOpen));
  parkingWindowLauncher.textContent = isOpen
    ? 'Tutup Visualisasi Parkir'
    : 'Buka Visualisasi Parkir';
  if (isOpen) {
    if (!parkingWindow.style.getPropertyValue('--parking-window-top')) {
      const topbarBottom = document.querySelector('.topbar').getBoundingClientRect().bottom;
      parkingWindow.style.setProperty('--parking-window-top', `${Math.max(60, topbarBottom + 8)}px`);
    }
    keepParkingWindowInViewport();
  }
  if (parkingScene) parkingScene.setVisible(isOpen);
}

parkingWindowLauncher.addEventListener('click', () => {
  const isOpening = parkingWindow.hidden;
  setParkingWindowOpen(isOpening);
  if (isOpening) parkingWindowClose.focus();
  else parkingWindowLauncher.focus();
});
parkingWindowClose.addEventListener('click', () => {
  setParkingWindowOpen(false);
  parkingWindowLauncher.focus();
});
