'use strict';

function animateWaterBatch(edges, labelSymbol, lightColor, darkColor, gen, onAllDone) {
  if (!edges || edges.length === 0) {
    if (gen === animGeneration && onAllDone) onAllDone();
    return;
  }

  const duration = Math.max(240, Math.round(560 / state.sim.speed));
  let finishedCount = 0;
  let completedFlag = false;

  const finishOnce = () => {
    if (completedFlag || gen !== animGeneration) return;
    completedFlag = true;
    el.layerWater.innerHTML = '';
    if (onAllDone) onAllDone();
  };

  // Timer pengaman non-blocking agar antrean simulasi selalu berlanjut
  setTimeout(finishOnce, duration + 150);

  const nodeMap = new Map(state.nodes.map(n => [n.id, n]));

  edges.forEach(edge => {
    const basePath = document.getElementById(`edge-path-${edge.id}`);
    const fromN = nodeMap.get(edge.from);
    const toN = nodeMap.get(edge.to);

    if (!basePath || !document.body.contains(basePath)) {
      finishedCount++;
      if (finishedCount >= edges.length) finishOnce();
      return;
    }

    let totalLen = 0;
    let hasGeometry = false;
    try {
      totalLen = basePath.getTotalLength();
      hasGeometry = Number.isFinite(totalLen) && totalLen > 0;
    } catch (err) {
      hasGeometry = false;
    }

    const dAttr = basePath.getAttribute('d') || '';

    const outerStream = document.createElementNS(SVG_NS, 'path');
    outerStream.setAttribute('d', dAttr);
    outerStream.setAttribute('fill', 'none');
    outerStream.setAttribute('stroke', lightColor);
    outerStream.setAttribute('stroke-width', '9.5');
    outerStream.setAttribute('stroke-linecap', 'round');
    outerStream.setAttribute('opacity', '0.45');

    const innerStream = document.createElementNS(SVG_NS, 'path');
    innerStream.setAttribute('d', dAttr);
    innerStream.setAttribute('fill', 'none');
    innerStream.setAttribute('stroke', darkColor);
    innerStream.setAttribute('stroke-width', '4.4');
    innerStream.setAttribute('stroke-linecap', 'round');

    if (hasGeometry) {
      outerStream.style.strokeDasharray = `${totalLen}`;
      outerStream.style.strokeDashoffset = `${totalLen}`;
      innerStream.style.strokeDasharray = `${totalLen}`;
      innerStream.style.strokeDashoffset = `${totalLen}`;
    }

    const droplet = document.createElementNS(SVG_NS, 'circle');
    droplet.setAttribute('r', '6');
    droplet.setAttribute('fill', darkColor);
    droplet.setAttribute('stroke', '#ffffff');
    droplet.setAttribute('stroke-width', '2');

    const badgeGroup = document.createElementNS(SVG_NS, 'g');
    const badgeRect = document.createElementNS(SVG_NS, 'rect');
    const badgeW = Math.max(24, labelSymbol.length * 6.8 + 12);
    badgeRect.setAttribute('x', `${-badgeW / 2}`);
    badgeRect.setAttribute('y', '-22');
    badgeRect.setAttribute('width', `${badgeW}`);
    badgeRect.setAttribute('height', '16');
    badgeRect.setAttribute('rx', '6');
    badgeRect.setAttribute('fill', darkColor);

    const badgeText = document.createElementNS(SVG_NS, 'text');
    badgeText.setAttribute('x', '0');
    badgeText.setAttribute('y', '-11');
    badgeText.setAttribute('text-anchor', 'middle');
    badgeText.setAttribute('fill', '#ffffff');
    badgeText.setAttribute('font-family', 'var(--font-mono)');
    badgeText.setAttribute('font-size', '9.5');
    badgeText.setAttribute('font-weight', '700');
    badgeText.textContent = labelSymbol;

    badgeGroup.appendChild(badgeRect);
    badgeGroup.appendChild(badgeText);

    el.layerWater.appendChild(outerStream);
    el.layerWater.appendChild(innerStream);
    el.layerWater.appendChild(droplet);
    el.layerWater.appendChild(badgeGroup);

    const startTime = performance.now();

    function tick(now) {
      if (completedFlag || gen !== animGeneration) return;
      const rawT = Math.min(1, (now - startTime) / duration);
      const eased = rawT < 0.5
        ? 4 * rawT * rawT * rawT
        : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

      let ptX = fromN ? fromN.x : 0;
      let ptY = fromN ? fromN.y : 0;

      if (hasGeometry) {
        const offset = totalLen * (1 - eased);
        outerStream.style.strokeDashoffset = `${offset}`;
        innerStream.style.strokeDashoffset = `${offset}`;
        try {
          const pt = basePath.getPointAtLength(eased * totalLen);
          ptX = pt.x;
          ptY = pt.y;
        } catch (err) {
          if (fromN && toN) {
            ptX = fromN.x + (toN.x - fromN.x) * eased;
            ptY = fromN.y + (toN.y - fromN.y) * eased;
          }
        }
      } else if (fromN && toN) {
        ptX = fromN.x + (toN.x - fromN.x) * eased;
        ptY = fromN.y + (toN.y - fromN.y) * eased;
      }

      droplet.setAttribute('cx', `${ptX}`);
      droplet.setAttribute('cy', `${ptY}`);
      badgeGroup.setAttribute('transform', `translate(${ptX}, ${ptY})`);

      if (rawT < 1) {
        requestAnimationFrame(tick);
      } else {
        spawnArrivalRipple(edge.to, darkColor, gen);
        finishedCount++;
        if (finishedCount >= edges.length) {
          finishOnce();
        }
      }
    }

    requestAnimationFrame(tick);
  });
}

function spawnArrivalRipple(nodeId, strokeColor, gen) {
  const node = state.nodes.find(n => n.id === nodeId);
  if (!node) return;

  const ring = document.createElementNS(SVG_NS, 'circle');
  ring.setAttribute('cx', `${node.x}`);
  ring.setAttribute('cy', `${node.y}`);
  ring.setAttribute('r', `${NODE_R}`);
  ring.setAttribute('fill', 'none');
  ring.setAttribute('stroke', strokeColor);
  ring.setAttribute('stroke-width', '3');
  el.layerRipples.appendChild(ring);

  const start = performance.now();
  const dur = 380;
  function animRing(now) {
    if (gen !== animGeneration) {
      ring.remove();
      return;
    }
    const t = Math.min(1, (now - start) / dur);
    ring.setAttribute('r', `${NODE_R + t * 24}`);
    ring.setAttribute('opacity', `${(1 - t) * 0.85}`);
    if (t < 1) {
      requestAnimationFrame(animRing);
    } else {
      ring.remove();
    }
  }
  requestAnimationFrame(animRing);
}

function triggerRejectRipple(nodeIds, gen) {
  nodeIds.forEach(id => spawnArrivalRipple(id, '#ef4444', gen));
}
