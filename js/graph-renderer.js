'use strict';

function updateViewportTransform() {
  const { panX, panY, scale } = state.viewport;
  el.viewport.setAttribute('transform', `translate(${panX}, ${panY}) scale(${scale})`);
  el.zoomLabel.textContent = `${Math.round(scale * 100)}%`;
}

function clientToWorld(clientX, clientY) {
  const rect = el.svg.getBoundingClientRect();
  return {
    x: (clientX - rect.left - state.viewport.panX) / state.viewport.scale,
    y: (clientY - rect.top - state.viewport.panY) / state.viewport.scale
  };
}

function computeEdgeGeometry(fromNode, toNode, hasReverse) {
  if (fromNode.id === toNode.id) {
    const x = fromNode.x;
    const y = fromNode.y;
    const sx = x - 14;
    const sy = y - NODE_R + 4;
    const ex = x + 14;
    const ey = y - NODE_R + 4;
    const c1x = x - 44;
    const c1y = y - NODE_R - 58;
    const c2x = x + 44;
    const c2y = y - NODE_R - 58;
    return {
      d: `M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${ex} ${ey}`,
      labelX: x,
      labelY: y - NODE_R - 48
    };
  }

  const dx = toNode.x - fromNode.x;
  const dy = toNode.y - fromNode.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -uy;
  const ny = ux;

  if (!hasReverse) {
    const sx = fromNode.x + ux * NODE_R;
    const sy = fromNode.y + uy * NODE_R;
    const ex = toNode.x - ux * (NODE_R + 3);
    const ey = toNode.y - uy * (NODE_R + 3);
    return {
      d: `M ${sx} ${sy} L ${ex} ${ey}`,
      labelX: (sx + ex) / 2 + nx * 13,
      labelY: (sy + ey) / 2 + ny * 13
    };
  }

  const curveOffset = 34;
  const midX = (fromNode.x + toNode.x) / 2 + nx * curveOffset;
  const midY = (fromNode.y + toNode.y) / 2 + ny * curveOffset;

  const a1 = Math.atan2(midY - fromNode.y, midX - fromNode.x);
  const a2 = Math.atan2(midY - toNode.y, midX - toNode.x);
  const sx = fromNode.x + Math.cos(a1) * NODE_R;
  const sy = fromNode.y + Math.sin(a1) * NODE_R;
  const ex = toNode.x + Math.cos(a2) * (NODE_R + 3);
  const ey = toNode.y + Math.sin(a2) * (NODE_R + 3);

  const lx = 0.25 * sx + 0.5 * midX + 0.25 * ex + nx * 11;
  const ly = 0.25 * sy + 0.5 * midY + 0.25 * ey + ny * 11;

  return {
    d: `M ${sx} ${sy} Q ${midX} ${midY} ${ex} ${ey}`,
    labelX: lx,
    labelY: ly
  };
}

function renderGraph() {
  const nodeMap = new Map(state.nodes.map(n => [n.id, n]));
  const pairSet = new Set(state.transitions.map(t => `${t.from}->${t.to}`));

  // Render Transisi
  el.layerEdges.innerHTML = '';
  state.transitions.forEach(edge => {
    const fromNode = nodeMap.get(edge.from);
    const toNode = nodeMap.get(edge.to);
    if (!fromNode || !toNode) return;

    const hasReverse = fromNode.id !== toNode.id && pairSet.has(`${edge.to}->${edge.from}`);
    const geom = computeEdgeGeometry(fromNode, toNode, hasReverse);
    const isSelected = state.selected?.type === 'edge' && state.selected.id === edge.id;
    const isEpsOnly = edge.symbols.length === 1 && edge.symbols[0] === EPS;

    const g = document.createElementNS(SVG_NS, 'g');
    g.style.cursor = 'pointer';

    const hit = document.createElementNS(SVG_NS, 'path');
    hit.setAttribute('d', geom.d);
    hit.setAttribute('fill', 'none');
    hit.setAttribute('stroke', 'transparent');
    hit.setAttribute('stroke-width', '16');

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('id', `edge-path-${edge.id}`);
    path.setAttribute('d', geom.d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', isSelected ? '#4f46e5' : isEpsOnly ? '#8b5cf6' : '#64748b');
    path.setAttribute('stroke-width', isSelected ? '2.8' : '2');
    path.setAttribute('marker-end', isSelected ? 'url(#arrow-selected)' : isEpsOnly ? 'url(#arrow-epsilon)' : 'url(#arrow-default)');
    if (isEpsOnly) path.classList.add('epsilon-edge-dash');

    const labelStr = edge.symbols.join(', ');
    const pillW = Math.max(24, labelStr.length * 6.8 + 12);
    const rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('x', `${geom.labelX - pillW / 2}`);
    rect.setAttribute('y', `${geom.labelY - 10}`);
    rect.setAttribute('width', `${pillW}`);
    rect.setAttribute('height', '20');
    rect.setAttribute('rx', '6');
    rect.setAttribute('fill', isSelected ? '#eef2ff' : isEpsOnly ? '#f5f3ff' : '#ffffff');
    rect.setAttribute('stroke', isSelected ? '#4f46e5' : isEpsOnly ? '#c4b5fd' : '#cbd5e1');
    rect.setAttribute('stroke-width', '1.2');

    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('x', `${geom.labelX}`);
    text.setAttribute('y', `${geom.labelY + 4}`);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-family', 'var(--font-mono)');
    text.setAttribute('font-size', '10.5');
    text.setAttribute('font-weight', '700');
    text.setAttribute('fill', isSelected ? '#4f46e5' : isEpsOnly ? '#6d28d9' : '#1e293b');
    text.textContent = labelStr;

    g.appendChild(hit);
    g.appendChild(path);
    g.appendChild(rect);
    g.appendChild(text);

    g.addEventListener('pointerdown', e => {
      e.stopPropagation();
      if (state.tool === 'delete') {
        deleteTransition(edge.id);
        return;
      }
      selectItem('edge', edge.id);
    });

    el.layerEdges.appendChild(g);
  });

  // Render Node State
  el.layerNodes.innerHTML = '';
  state.nodes.forEach(node => {
    const isSelected = state.selected?.type === 'node' && state.selected.id === node.id;
    const isPendingSrc = state.pendingEdgeFrom === node.id;
    const isActive = state.sim.activeNodeIds.has(node.id);
    const isAcceptedActive = isActive && state.sim.status === 'ACCEPTED' && node.isAccept;
    const isRejectedActive = isActive && state.sim.status === 'REJECTED';

    const outerG = document.createElementNS(SVG_NS, 'g');
    outerG.setAttribute('transform', `translate(${node.x}, ${node.y})`);
    outerG.classList.add('node-group');
    if (isAcceptedActive) outerG.classList.add('node-accept-beat');
    if (isRejectedActive) outerG.classList.add('node-reject-shake');

    if (node.isInitial) {
      const initArrow = document.createElementNS(SVG_NS, 'path');
      initArrow.setAttribute('d', `M ${-NODE_R - 26} 0 L ${-NODE_R - 4} 0`);
      initArrow.setAttribute('stroke', '#0f172a');
      initArrow.setAttribute('stroke-width', '2.2');
      initArrow.setAttribute('marker-end', 'url(#arrow-default)');
      outerG.appendChild(initArrow);
    }

    if (isAcceptedActive) {
      const pulse = document.createElementNS(SVG_NS, 'circle');
      pulse.setAttribute('r', `${NODE_R}`);
      pulse.setAttribute('fill', 'none');
      pulse.setAttribute('stroke', '#10b981');
      pulse.setAttribute('stroke-width', '3');
      pulse.classList.add('accept-pulse-ring');
      outerG.appendChild(pulse);
    } else if (isRejectedActive) {
      const flash = document.createElementNS(SVG_NS, 'circle');
      flash.setAttribute('r', `${NODE_R}`);
      flash.setAttribute('fill', 'none');
      flash.setAttribute('stroke', '#ef4444');
      flash.setAttribute('stroke-width', '3');
      flash.classList.add('reject-flash-ring');
      outerG.appendChild(flash);
    }

    const animG = document.createElementNS(SVG_NS, 'g');
    animG.classList.add('node-anim');

    let fill = '#ffffff';
    let stroke = '#334155';
    let strokeW = '2.2';

    if (isAcceptedActive) {
      fill = '#ecfdf5';
      stroke = '#10b981';
      strokeW = '3';
    } else if (isRejectedActive) {
      fill = '#fef2f2';
      stroke = '#ef4444';
      strokeW = '3';
    } else if (isActive) {
      fill = '#e0f2fe';
      stroke = '#0ea5e9';
      strokeW = '3';
    } else if (isSelected || isPendingSrc) {
      fill = '#eef2ff';
      stroke = '#4f46e5';
      strokeW = '3';
    }

    const circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('r', `${NODE_R}`);
    circle.setAttribute('fill', fill);
    circle.setAttribute('stroke', stroke);
    circle.setAttribute('stroke-width', strokeW);
    animG.appendChild(circle);

    if (node.isAccept) {
      const inner = document.createElementNS(SVG_NS, 'circle');
      inner.setAttribute('r', `${NODE_R - 5.5}`);
      inner.setAttribute('fill', 'none');
      inner.setAttribute('stroke', stroke);
      inner.setAttribute('stroke-width', '1.6');
      animG.appendChild(inner);
    }

    // ID kecil di atas + Label nama state di bawah
    const idText = document.createElementNS(SVG_NS, 'text');
    idText.setAttribute('y', '-4');
    idText.setAttribute('text-anchor', 'middle');
    idText.setAttribute('font-family', 'var(--font-mono)');
    idText.setAttribute('font-size', '10.5');
    idText.setAttribute('font-weight', '800');
    idText.setAttribute('fill', '#0f172a');
    idText.textContent = node.id;
    animG.appendChild(idText);

    const subText = document.createElementNS(SVG_NS, 'text');
    subText.setAttribute('y', '9');
    subText.setAttribute('text-anchor', 'middle');
    subText.setAttribute('font-family', 'var(--font-sans)');
    subText.setAttribute('font-size', node.label.length > 9 ? '8' : '9');
    subText.setAttribute('font-weight', '700');
    subText.setAttribute('fill', '#475569');
    subText.textContent = node.label;
    animG.appendChild(subText);

    outerG.appendChild(animG);

    outerG.addEventListener('pointerdown', e => {
      e.stopPropagation();
      handleNodePointerDown(e, node);
    });

    el.layerNodes.appendChild(outerG);
  });
}
