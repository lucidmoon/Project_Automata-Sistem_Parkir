'use strict';

function syncTokensFromInput() {
  const raw = el.tapeInput.value;
  state.sim.tokens = raw.split(/[\s,]+/).map(s => s.trim()).filter(Boolean);
  resetSimulation();
}

function updateSimUI() {
  el.tapeStrip.innerHTML = '';
  if (state.sim.tokens.length === 0) {
    const empty = document.createElement('span');
    empty.style.cssText = 'font-family:var(--font-mono); font-size:11px; color:var(--text-light); padding:0 6px;';
    empty.textContent = 'ε (pita kosong)';
    el.tapeStrip.appendChild(empty);
  } else {
    state.sim.tokens.forEach((tok, idx) => {
      const span = document.createElement('span');
      span.className = 'tape-token';
      if (idx < state.sim.index) span.classList.add('done');
      if (idx === state.sim.index && state.sim.status !== 'ACCEPTED' && state.sim.status !== 'REJECTED') {
        span.classList.add('current');
      }
      span.textContent = tok;
      el.tapeStrip.appendChild(span);
    });
  }

  const st = state.sim.status;
  el.simStatusBadge.className = 'status-badge';
  if (st === 'ACCEPTED') {
    el.simStatusBadge.classList.add('status-accepted');
    el.simStatusBadge.textContent = 'DITERIMA (KELUAR) ✓';
  } else if (st === 'REJECTED') {
    el.simStatusBadge.classList.add('status-rejected');
    el.simStatusBadge.textContent = 'DITOLAK ✕';
  } else if (st === 'RUNNING') {
    el.simStatusBadge.classList.add('status-running');
    el.simStatusBadge.textContent = 'BERJALAN';
  } else {
    el.simStatusBadge.classList.add('status-ready');
    el.simStatusBadge.textContent = 'SIAP SIMULASI';
  }

  el.btnSimBack.disabled = state.sim.history.length === 0;
}

function renderActionPad() {
  const baseOrder = ['ambil_karcis', 'ke_keluar', 'scan_qr', 'bayar_2000', 'tap_kartu'];
  const alpha = getAlphabet();
  const extra = alpha.filter(s => !baseOrder.includes(s));
  const allSymbols = [...baseOrder.filter(s => alpha.includes(s) || baseOrder.includes(s)), ...extra];

  const metaMap = {
    ambil_karcis: { icon: '🎫', cls: 'act-qr' },
    ke_keluar:    { icon: '🏍️', cls: '' },
    scan_qr:      { icon: '📷', cls: 'act-qr' },
    bayar_2000:   { icon: '💵', cls: 'act-pay' },
    tap_kartu:    { icon: '💳', cls: 'act-tap' }
  };

  el.actionPadGrid.innerHTML = '';
  allSymbols.forEach(sym => {
    const meta = metaMap[sym] || { icon: '▶', cls: '' };
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `act-btn ${meta.cls}`.trim();
    btn.dataset.actionToken = sym;
    btn.textContent = `${meta.icon} ${sym}`;
    el.actionPadGrid.appendChild(btn);
  });

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'act-btn act-reset';
  resetBtn.dataset.actionReset = 'true';
  resetBtn.textContent = '↺ Reset';
  el.actionPadGrid.appendChild(resetBtn);
}

function triggerRiderAction(token) {
  bumpAnimGen();
  stopPlayback();

  if (state.sim.status === 'ACCEPTED' || state.sim.status === 'REJECTED') {
    state.sim.tokens = [token];
    el.tapeInput.value = token;
    resetSimulation();
    stepForward();
    return;
  }

  const consumed = state.sim.tokens.slice(0, state.sim.index);
  consumed.push(token);
  state.sim.tokens = consumed;
  el.tapeInput.value = consumed.join(' ');
  stepForward();
}
