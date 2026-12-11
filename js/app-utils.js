'use strict';

function bumpAnimGen() {
  animGeneration++;
  if (el.layerWater) el.layerWater.innerHTML = '';
  if (el.layerRipples) el.layerRipples.innerHTML = '';
  return animGeneration;
}

function stopPlayback() {
  state.sim.isPlaying = false;
  el.btnSimPlay.textContent = '▶ Play';
}

let toastTimer = null;
function showToast(msg) {
  el.toastBanner.textContent = msg;
  el.toastBanner.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toastBanner.classList.remove('show'), 2300);
}

function normalizeSymbol(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const low = s.toLowerCase();
  if (low === 'eps' || low === 'epsilon' || s === EPS) return EPS;
  return s;
}

function parseSymbolList(str) {
  const parts = String(str || '').split(/[\s,]+/).map(normalizeSymbol).filter(Boolean);
  return Array.from(new Set(parts));
}

function getAlphabet() {
  const set = new Set();
  state.transitions.forEach(t => {
    t.symbols.forEach(sym => {
      if (sym !== EPS) set.add(sym);
    });
  });
  return Array.from(set);
}

function getInitialNode() {
  return state.nodes.find(n => n.isInitial) || state.nodes[0] || null;
}

function publishSimulationUpdate(activeNodeIds, lastSymbol = '', action = 'update') {
  const activeStates = Array.from(activeNodeIds, id => {
    const node = state.nodes.find(item => item.id === id);
    return { id, label: node?.label || id };
  });

  window.dispatchEvent(new CustomEvent(SIMULATION_UPDATE_EVENT, {
    detail: {
      activeStates,
      consumedSymbols: state.sim.tokens.slice(0, state.sim.index),
      lastSymbol,
      status: state.sim.status,
      action
    }
  }));
}
