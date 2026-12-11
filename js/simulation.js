'use strict';

function computeEpsilonClosure(nodeIds) {
  const closure = new Set(nodeIds);
  const stack = Array.from(nodeIds);
  const epsEdges = [];
  const visitedEdges = new Set();

  while (stack.length > 0) {
    const curr = stack.pop();
    state.transitions.forEach(tr => {
      if (tr.from === curr && tr.symbols.includes(EPS)) {
        if (!visitedEdges.has(tr.id)) {
          visitedEdges.add(tr.id);
          epsEdges.push(tr);
        }
        if (!closure.has(tr.to)) {
          closure.add(tr.to);
          stack.push(tr.to);
        }
      }
    });
  }
  return { closure, epsEdges };
}

function resetSimulation() {
  bumpAnimGen();
  stopPlayback();

  state.sim.index = 0;
  state.sim.history = [];
  state.sim.activeNodeIds.clear();

  const initNode = getInitialNode();
  if (!initNode) {
    state.sim.status = 'REJECTED';
    updateSimUI();
    renderGraph();
    publishSimulationUpdate(new Set(), '', 'reset');
    return;
  }

  const { closure } = computeEpsilonClosure([initNode.id]);
  state.sim.activeNodeIds = closure;

  if (state.sim.tokens.length === 0) {
    const acc = Array.from(closure).some(id => state.nodes.find(n => n.id === id)?.isAccept);
    state.sim.status = acc ? 'ACCEPTED' : 'READY';
  } else {
    state.sim.status = 'READY';
  }

  updateSimUI();
  renderGraph();
  publishSimulationUpdate(closure, '', 'reset');
}

function stepForward() {
  const gen = bumpAnimGen();

  if (state.sim.status === 'ACCEPTED' || state.sim.status === 'REJECTED') {
    stopPlayback();
    return;
  }

  if (state.sim.index >= state.sim.tokens.length) {
    finalizeEndOfTape(state.sim.activeNodeIds, gen);
    return;
  }

  const symbol = state.sim.tokens[state.sim.index];
  const prevIds = new Set(state.sim.activeNodeIds);

  // Simpan snapshot ke stack history untuk tombol Mundur (Back)
  state.sim.history.push({
    index: state.sim.index,
    activeNodeIds: new Set(prevIds),
    status: state.sim.status
  });
  publishSimulationUpdate(prevIds, '', 'checkpoint');

  // Cari semua transisi NFA yang cocok dengan symbol pada himpunan state aktif
  const matchedEdges = [];
  const directTargetIds = new Set();
  state.transitions.forEach(tr => {
    if (prevIds.has(tr.from) && tr.symbols.includes(symbol)) {
      matchedEdges.push(tr);
      directTargetIds.add(tr.to);
    }
  });

  state.sim.index++;

  // Jika tidak ada transisi yang cocok -> REJECTED (node bergetar & palang tetap tertutup)
  if (directTargetIds.size === 0) {
    state.sim.status = 'REJECTED';
    stopPlayback();
    updateSimUI();
    renderGraph();
    triggerRejectRipple(prevIds, gen);
    publishSimulationUpdate(prevIds, symbol);
    return;
  }

  // Fase 1: Transisi langsung dari simbol aksi (aliran air biru)
  const { closure: finalClosedIds, epsEdges } = computeEpsilonClosure(directTargetIds);
  state.sim.activeNodeIds = new Set(directTargetIds);
  state.sim.status = 'RUNNING';
  updateSimUI();
  renderGraph();
  publishSimulationUpdate(directTargetIds, symbol);

  animateWaterBatch(matchedEdges, symbol, '#38bdf8', '#0ea5e9', gen, () => {
    if (gen !== animGeneration) return;

    // Fase 2: Gelombang ε-closure otomatis (aliran air ungu) jika ada transisi-ε
    if (epsEdges.length > 0) {
      animateWaterBatch(epsEdges, EPS, '#c4b5fd', '#8b5cf6', gen, () => {
        if (gen !== animGeneration) return;
        state.sim.activeNodeIds = finalClosedIds;
        completeStepAfterClosure(finalClosedIds, symbol, gen);
      });
    } else {
      state.sim.activeNodeIds = finalClosedIds;
      completeStepAfterClosure(finalClosedIds, symbol, gen);
    }
  });
}

function completeStepAfterClosure(closedIds, lastSymbol, gen) {
  if (gen !== animGeneration) return;
  if (state.sim.index >= state.sim.tokens.length) {
    finalizeEndOfTape(closedIds, gen);
  } else {
    state.sim.status = 'RUNNING';
    updateSimUI();
    renderGraph();
    publishSimulationUpdate(closedIds, lastSymbol);
    scheduleNextAutoPlay(gen);
  }
}

function finalizeEndOfTape(closedIds = state.sim.activeNodeIds, gen = animGeneration) {
  const isAccepted = Array.from(closedIds).some(id => state.nodes.find(n => n.id === id)?.isAccept);
  state.sim.status = isAccepted ? 'ACCEPTED' : 'REJECTED';
  if (!isAccepted) {
    triggerRejectRipple(closedIds, gen);
  }
  stopPlayback();
  updateSimUI();
  renderGraph();
  publishSimulationUpdate(closedIds);
}

function stepBackward() {
  bumpAnimGen();
  stopPlayback();
  if (state.sim.history.length === 0) return;

  const snap = state.sim.history.pop();
  state.sim.index = snap.index;
  state.sim.activeNodeIds = snap.activeNodeIds;
  state.sim.status = snap.status;

  updateSimUI();
  renderGraph();
  publishSimulationUpdate(state.sim.activeNodeIds, '', 'restore');
}

function togglePlay() {
  if (state.sim.isPlaying) {
    stopPlayback();
    return;
  }
  if (state.sim.status === 'ACCEPTED' || state.sim.status === 'REJECTED') {
    resetSimulation();
  }
  if (state.sim.tokens.length === 0) {
    finalizeEndOfTape();
    return;
  }
  state.sim.isPlaying = true;
  el.btnSimPlay.textContent = '⏸ Jeda';
  stepForward();
}

function scheduleNextAutoPlay(gen) {
  if (!state.sim.isPlaying || gen !== animGeneration) return;
  const delay = Math.max(200, Math.round(450 / state.sim.speed));
  setTimeout(() => {
    if (gen === animGeneration && state.sim.isPlaying) {
      stepForward();
    }
  }, delay);
}
