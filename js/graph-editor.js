'use strict';

function setTool(toolName) {
  state.tool = toolName;
  state.pendingEdgeFrom = null;
  document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tool === toolName);
  });
  renderGraph();
}

function selectItem(type, id) {
  state.selected = { type, id };
  updateSelectionBar();
  renderGraph();
}

function clearSelection() {
  state.selected = null;
  state.pendingEdgeFrom = null;
  updateSelectionBar();
  renderGraph();
}

function updateSelectionBar() {
  if (!state.selected) {
    el.selectionBar.classList.add('hidden');
    return;
  }
  el.selectionBar.classList.remove('hidden');

  if (state.selected.type === 'node') {
    const node = state.nodes.find(n => n.id === state.selected.id);
    if (!node) { clearSelection(); return; }
    el.selTypeTag.textContent = `State ${node.id}`;
    el.selNodeControls.style.display = 'flex';
    el.selEdgeControls.style.display = 'none';
    el.selNodeLabel.value = node.label;
    el.selNodeInitial.checked = !!node.isInitial;
    el.selNodeAccept.checked = !!node.isAccept;
  } else {
    const edge = state.transitions.find(t => t.id === state.selected.id);
    if (!edge) { clearSelection(); return; }
    el.selTypeTag.textContent = 'Transisi';
    el.selNodeControls.style.display = 'none';
    el.selEdgeControls.style.display = 'flex';
    el.selEdgeRoute.textContent = `${edge.from} → ${edge.to}`;
    el.selEdgeSymbols.value = edge.symbols.join(', ');
  }
}

function handleNodePointerDown(e, node) {
  if (state.tool === 'delete') {
    deleteNode(node.id);
    return;
  }
  if (state.tool === 'add-transition') {
    if (!state.pendingEdgeFrom) {
      state.pendingEdgeFrom = node.id;
      showToast(`State asal: ${node.id} (${node.label}) — klik state tujuan`);
      renderGraph();
    } else {
      const fromId = state.pendingEdgeFrom;
      const toId = node.id;
      state.pendingEdgeFrom = null;
      renderGraph();
      openSymbolModal(fromId, toId);
    }
    return;
  }

  selectItem('node', node.id);
  const pt = clientToWorld(e.clientX, e.clientY);
  state.draggingNodeId = node.id;
  state.dragOffset = { x: pt.x - node.x, y: pt.y - node.y };
  state.movedDuringDrag = false;
}

function addNodeAt(x, y) {
  let idx = state.nodes.length;
  let candidate = `q${idx}`;
  while (state.nodes.some(n => n.id === candidate)) {
    idx++;
    candidate = `q${idx}`;
  }
  const newNode = {
    id: candidate,
    label: `State_${idx}`,
    x: Math.round(x),
    y: Math.round(y),
    isInitial: state.nodes.length === 0,
    isAccept: false
  };
  state.nodes.push(newNode);
  selectItem('node', newNode.id);
  onGraphMutated();
}

function deleteNode(nodeId) {
  state.nodes = state.nodes.filter(n => n.id !== nodeId);
  state.transitions = state.transitions.filter(t => t.from !== nodeId && t.to !== nodeId);
  if (state.nodes.length > 0 && !state.nodes.some(n => n.isInitial)) {
    state.nodes[0].isInitial = true;
  }
  if (state.selected?.id === nodeId) clearSelection();
  onGraphMutated();
}

function deleteTransition(edgeId) {
  state.transitions = state.transitions.filter(t => t.id !== edgeId);
  if (state.selected?.id === edgeId) clearSelection();
  onGraphMutated();
}

function autoLayoutGraph() {
  if (state.nodes.length === 0) return;
  const initNode = getInitialNode();
  const layers = new Map();
  const visited = new Set();
  const queue = [];

  if (initNode) {
    layers.set(initNode.id, 0);
    visited.add(initNode.id);
    queue.push(initNode.id);
  }

  while (queue.length > 0) {
    const curr = queue.shift();
    const lvl = layers.get(curr);
    state.transitions.forEach(tr => {
      if (tr.from === curr && !visited.has(tr.to)) {
        visited.add(tr.to);
        layers.set(tr.to, lvl + 1);
        queue.push(tr.to);
      }
    });
  }

  state.nodes.forEach(n => {
    if (!layers.has(n.id)) layers.set(n.id, 0);
  });

  const buckets = new Map();
  state.nodes.forEach(n => {
    const l = layers.get(n.id);
    if (!buckets.has(l)) buckets.set(l, []);
    buckets.get(l).push(n);
  });

  Array.from(buckets.keys()).sort((a, b) => a - b).forEach(lvl => {
    const group = buckets.get(lvl);
    const totalH = (group.length - 1) * 145;
    group.forEach((n, idx) => {
      n.x = 115 + lvl * 155;
      n.y = 240 - totalH / 2 + idx * 145;
    });
  });

  renderGraph();
  fitView();
  syncJsonExportBox();
}

function fitView() {
  if (state.nodes.length === 0) {
    state.viewport = { panX: 0, panY: 0, scale: 1 };
    updateViewportTransform();
    return;
  }
  const rect = el.svg.getBoundingClientRect();
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  state.nodes.forEach(n => {
    minX = Math.min(minX, n.x - 60);
    maxX = Math.max(maxX, n.x + 60);
    minY = Math.min(minY, n.y - 70);
    maxY = Math.max(maxY, n.y + 60);
  });
  const gw = Math.max(120, maxX - minX);
  const gh = Math.max(120, maxY - minY);
  const usableW = Math.max(200, rect.width - 96);
  const usableH = Math.max(180, rect.height - 96);
  const scale = Math.min(1.08, Math.max(0.4, Math.min(usableW / gw, usableH / gh)));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  state.viewport.scale = scale;
  state.viewport.panX = rect.width * 0.52 - cx * scale;
  state.viewport.panY = rect.height * 0.48 - cy * scale;
  updateViewportTransform();
}

let modalContext = null;
function openSymbolModal(fromId, toId) {
  modalContext = { fromId, toId };
  el.symbolModalTitle.textContent = `Transisi: ${fromId} → ${toId}`;
  el.symbolModalInput.value = '';
  el.modalSymbol.classList.remove('hidden');
  setTimeout(() => el.symbolModalInput.focus(), 20);
}

function closeSymbolModal() {
  modalContext = null;
  el.modalSymbol.classList.add('hidden');
}

function commitSymbolModal() {
  if (!modalContext) return;
  const syms = parseSymbolList(el.symbolModalInput.value);
  if (syms.length === 0) {
    showToast('Masukkan minimal 1 simbol aksi (atau ε)');
    return;
  }
  const existing = state.transitions.find(
    t => t.from === modalContext.fromId && t.to === modalContext.toId
  );
  if (existing) {
    existing.symbols = Array.from(new Set([...existing.symbols, ...syms]));
    selectItem('edge', existing.id);
  } else {
    const newEdge = {
      id: `e_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      from: modalContext.fromId,
      to: modalContext.toId,
      symbols: syms
    };
    state.transitions.push(newEdge);
    selectItem('edge', newEdge.id);
  }
  closeSymbolModal();
  onGraphMutated();
}

// Pembaruan Tabel Transisi & 5-Tuple
function renderFormalTupleAndTable() {
  const alphabet = getAlphabet();
  const initNode = getInitialNode();
  const acceptNodes = state.nodes.filter(n => n.isAccept);

  const qList = state.nodes.map(n => `${n.id}(${n.label})`).join(', ') || '∅';
  const sigList = alphabet.join(', ') || '∅';
  const q0Label = initNode ? `${initNode.id} (${initNode.label})` : '∅';
  const fList = acceptNodes.map(n => `${n.id}(${n.label})`).join(', ') || '∅';

  el.formalTupleBox.innerHTML =
    `<div><strong>Q (Himpunan State)</strong> = { ${qList} }</div>` +
    `<div><strong>Σ (Alfabet Input)</strong> = { ${sigList} }</div>` +
    `<div><strong>q₀ (State Awal)</strong> = ${q0Label}</div>` +
    `<div><strong>F (State Penerima)</strong> = { ${fList} }</div>`;

  const cols = [...alphabet, EPS];
  const nodeMap = new Map(state.nodes.map(n => [n.id, n]));
  let html = '<table class="trans-table"><thead><tr><th>State</th>';
  cols.forEach(c => { html += `<th>${c}</th>`; });
  html += '</tr></thead><tbody>';

  state.nodes.forEach(n => {
    const prefix = `${n.isInitial ? '→' : ''}${n.isAccept ? '*' : ''}`;
    html += `<tr><td><strong>${prefix}${n.id} (${n.label})</strong></td>`;
    cols.forEach(sym => {
      const targets = new Set();
      state.transitions.forEach(tr => {
        if (tr.from === n.id && tr.symbols.includes(sym)) {
          const dest = nodeMap.get(tr.to);
          if (dest) targets.add(dest.id);
        }
      });
      const cell = targets.size === 0
        ? '<span style="color:#94a3b8;">∅</span>'
        : `{${Array.from(targets).join(', ')}}`;
      html += `<td>${cell}</td>`;
    });
    html += '</tr>';
  });
  html += '</tbody></table>';
  el.transitionMatrixWrap.innerHTML = html;
}

// Subset Construction (ε-NFA -> DFA)
function computeSubsetConstruction() {
  const initNode = getInitialNode();
  if (!initNode) {
    showToast('State awal belum ditentukan');
    return;
  }
  const alphabet = getAlphabet();
  const includeTrap = el.chkIncludeTrap.checked;

  const keyOf = set => Array.from(set).sort().join('|');
  const labelOf = set => {
    if (set.size === 0) return '∅';
    return `{${Array.from(set).sort().join(', ')}}`;
  };

  const startClosure = computeEpsilonClosure([initNode.id]).closure;
  const queue = [startClosure];
  const subsetMap = new Map();
  let counter = 0;

  const registerSubset = (subSet, isInit) => {
    const k = keyOf(subSet);
    if (!subsetMap.has(k)) {
      const dfaId = subSet.size === 0 ? 'Trap' : `D${counter++}`;
      const isAcc = Array.from(subSet).some(id => state.nodes.find(n => n.id === id)?.isAccept);
      subsetMap.set(k, {
        id: dfaId,
        key: k,
        subsetLabel: labelOf(subSet),
        isInitial: isInit,
        isAccept: isAcc,
        transitions: {}
      });
    }
    return subsetMap.get(k);
  };

  registerSubset(startClosure, true);

  while (queue.length > 0) {
    const currSet = queue.shift();
    const currEntry = subsetMap.get(keyOf(currSet));

    alphabet.forEach(sym => {
      const moveSet = new Set();
      state.transitions.forEach(tr => {
        if (currSet.has(tr.from) && tr.symbols.includes(sym)) {
          moveSet.add(tr.to);
        }
      });
      const nextClosed = computeEpsilonClosure(moveSet).closure;
      if (nextClosed.size === 0 && !includeTrap) {
        currEntry.transitions[sym] = null;
        return;
      }
      const nextKey = keyOf(nextClosed);
      const existed = subsetMap.has(nextKey);
      const nextEntry = registerSubset(nextClosed, false);
      currEntry.transitions[sym] = nextEntry.id;
      if (!existed) {
        queue.push(nextClosed);
      }
    });
  }

  const rows = Array.from(subsetMap.values());
  state.subset.table = { alphabet, rows };
  el.btnApplySubset.disabled = false;

  let html = '<table class="trans-table"><thead><tr><th>DFA State</th><th>Subset ε-NFA</th>';
  alphabet.forEach(sym => { html += `<th>${sym}</th>`; });
  html += '</tr></thead><tbody>';
  rows.forEach(r => {
    const tag = `${r.isInitial ? '→' : ''}${r.isAccept ? '*' : ''}`;
    html += `<tr><td><strong>${tag}${r.id}</strong></td><td>${r.subsetLabel}</td>`;
    alphabet.forEach(sym => {
      html += `<td>${r.transitions[sym] || '—'}</td>`;
    });
    html += '</tr>';
  });
  html += '</tbody></table>';
  el.subsetTableWrap.innerHTML = html;
  showToast(`Berhasil menghitung ${rows.length} state DFA`);
}

function applySubsetToCanvas() {
  if (!state.subset.table) return;
  state.subset.backupNfa = {
    nodes: JSON.parse(JSON.stringify(state.nodes)),
    transitions: JSON.parse(JSON.stringify(state.transitions))
  };

  const { alphabet, rows } = state.subset.table;
  const cols = Math.max(2, Math.ceil(Math.sqrt(rows.length)));
  const newNodes = rows.map((r, idx) => ({
    id: r.id,
    label: r.subsetLabel,
    x: 120 + (idx % cols) * 165,
    y: 120 + Math.floor(idx / cols) * 145,
    isInitial: r.isInitial,
    isAccept: r.isAccept
  }));

  const edgeMap = new Map();
  rows.forEach(r => {
    alphabet.forEach(sym => {
      const targetId = r.transitions[sym];
      if (!targetId) return;
      const pairKey = `${r.id}->${targetId}`;
      if (!edgeMap.has(pairKey)) {
        edgeMap.set(pairKey, {
          id: `dfa_${r.id}_${targetId}`,
          from: r.id,
          to: targetId,
          symbols: []
        });
      }
      edgeMap.get(pairKey).symbols.push(sym);
    });
  });

  state.nodes = newNodes;
  state.transitions = Array.from(edgeMap.values());
  el.btnRestoreNfa.disabled = false;
  el.modalSubset.classList.add('hidden');
  clearSelection();
  onGraphMutated();
  fitView();
  showToast('Hasil DFA diterapkan ke kanvas');
}

function restoreOriginalNfa() {
  if (!state.subset.backupNfa) return;
  state.nodes = state.subset.backupNfa.nodes;
  state.transitions = state.subset.backupNfa.transitions;
  state.subset.backupNfa = null;
  el.btnRestoreNfa.disabled = true;
  clearSelection();
  onGraphMutated();
  fitView();
  showToast('NFA asli dikembalikan');
}
