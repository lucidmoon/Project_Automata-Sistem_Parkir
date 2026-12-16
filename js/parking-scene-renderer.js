(function () {
  function resizeCanvas(wrapper, canvas) {
    if (!wrapper || !canvas) return;
    const rect = wrapper.getBoundingClientRect();
    const dpr = getDevicePixelRatio();
    const width = Math.max(300, Math.floor(rect.width));
    const height = Math.max(190, Math.floor(rect.height));

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }
  }

  function getDevicePixelRatio() {
    return Math.min(2, window.devicePixelRatio || 1);
  }

  function draw(wrapper, canvas, scene, now) {
    if (!canvas) return;
    resizeCanvas(wrapper, canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = getDevicePixelRatio();
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    const roadY = Math.round(height * 0.76);

    ctx.save();
    ctx.scale(dpr, dpr);
    drawSky(ctx, width, roadY);
    drawParkingCanopy(ctx, width, roadY);
    drawRoad(ctx, width, height, roadY);
    drawZoneLabels(ctx, width, height);
    drawEntranceBooth(ctx, width * 0.24, roadY, scene);
    drawExitBooth(ctx, width * 0.73, roadY, scene);
    drawMotorbike(ctx, width * scene.motoX + getRejectShakeOffset(scene, now), roadY, scene);
    ctx.restore();
  }

  function drawSky(ctx, width, roadY) {
    const gradient = ctx.createLinearGradient(0, 0, 0, roadY);
    gradient.addColorStop(0, '#dbeafe');
    gradient.addColorStop(1, '#f8fafc');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, roadY);
  }

  function drawParkingCanopy(ctx, width, roadY) {
    const bayX = width * 0.34;
    const bayWidth = width * 0.28;
    const roofY = roadY - 102;

    drawCanopySupports(ctx, bayX, bayWidth, roofY, roadY);
    drawCanopyRoof(ctx, bayX, bayWidth, roofY);
    drawParkingSign(ctx, bayX, bayWidth, roofY);
    drawParkingSlotMarking(ctx, bayX, bayWidth, roadY);
  }

  function drawCanopySupports(ctx, bayX, bayWidth, roofY, roadY) {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(bayX + 8, roofY + 12, 6, roadY - roofY - 12);
    ctx.fillRect(bayX + bayWidth - 14, roofY + 12, 6, roadY - roofY - 12);
  }

  function drawCanopyRoof(ctx, bayX, bayWidth, roofY) {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(bayX - 6, roofY + 14);
    ctx.lineTo(bayX + 12, roofY);
    ctx.lineTo(bayX + bayWidth - 12, roofY);
    ctx.lineTo(bayX + bayWidth + 6, roofY + 14);
    ctx.closePath();
    ctx.fill();
  }

  function drawParkingSign(ctx, bayX, bayWidth, roofY) {
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(bayX + 18, roofY + 18, bayWidth - 36, 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AREA PARKIR • SLOT A-01', bayX + bayWidth / 2, roofY + 31);
  }

  function drawParkingSlotMarking(ctx, bayX, bayWidth, roadY) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(bayX + 14, roadY - 10, bayWidth - 28, 10);
    ctx.setLineDash([]);
  }

  function drawRoad(ctx, width, height, roadY) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, roadY, width, height - roadY);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, roadY, width, 3);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 12]);
    ctx.beginPath();
    ctx.moveTo(0, roadY + (height - roadY) * 0.52);
    ctx.lineTo(width, roadY + (height - roadY) * 0.52);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawZoneLabels(ctx, width, height) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LUAR', width * 0.08, height - 7);
    ctx.fillText('GERBANG MASUK', width * 0.25, height - 7);
    ctx.fillText('PARKIR SLOT A-01', width * 0.48, height - 7);
    ctx.fillText('GERBANG KELUAR', width * 0.72, height - 7);
    ctx.fillText('KELUAR', width * 0.92, height - 7);
  }

  function drawEntranceBooth(ctx, x, roadY, scene) {
    drawTicketDispenser(ctx, x, roadY, scene.ticketDispenseTimer);
    drawBarrierPost(ctx, x + 10, roadY);
    drawBarrier(ctx, x + 15, roadY - 28, scene.inGateAngle);
  }

  function drawTicketDispenser(ctx, x, roadY, ticketTimer) {
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(x - 16, roadY - 58, 24, 58);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x - 12, roadY - 50, 16, 12);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 7.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('QR IN', x - 4, roadY - 41);

    if (ticketTimer <= 0) return;
    const slide = Math.sin((1 - ticketTimer) * Math.PI) * 14;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.fillRect(x - 24 - slide, roadY - 34, 15, 11);
    ctx.strokeRect(x - 24 - slide, roadY - 34, 15, 11);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x - 21 - slide, roadY - 31, 5, 5);
  }

  function drawBarrierPost(ctx, x, roadY) {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(x, roadY - 34, 10, 34);
  }

  function drawBarrier(ctx, pivotX, pivotY, angle) {
    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(angle);
    const length = 58;
    for (let offset = 0; offset < length; offset += 10) {
      ctx.fillStyle = (offset / 10) % 2 === 0 ? '#ef4444' : '#ffffff';
      ctx.fillRect(offset, -3, 10, 6);
    }
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(0, -3, length, 6);
    ctx.restore();
  }

  function drawExitBooth(ctx, x, roadY, scene) {
    drawExitTerminal(ctx, x, roadY);
    drawExitIndicators(ctx, x, roadY, scene.qrScanned, scene.isPaid);
    drawQrScanEffect(ctx, x, roadY, scene.laserScanTimer);
    drawPaymentEffect(ctx, x, roadY, scene.payFlashTimer, scene.payMethod);
    drawBarrierPost(ctx, x + 18, roadY);
    drawBarrier(ctx, x + 23, roadY - 28, scene.outGateAngle);
  }

  function drawExitTerminal(ctx, x, roadY) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 14, roadY - 68, 30, 68);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x - 10, roadY - 60, 22, 16);
  }

  function drawExitIndicators(ctx, x, roadY, qrScanned, isPaid) {
    drawIndicator(ctx, x - 4, roadY - 36, qrScanned);
    drawIndicator(ctx, x + 6, roadY - 36, isPaid);
  }

  function drawIndicator(ctx, x, y, isActive) {
    ctx.fillStyle = isActive ? '#10b981' : '#64748b';
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawQrScanEffect(ctx, x, roadY, laserTimer) {
    if (laserTimer <= 0) return;
    ctx.save();
    ctx.fillStyle = `rgba(16, 185, 129, ${0.38 * laserTimer})`;
    ctx.beginPath();
    ctx.moveTo(x - 12, roadY - 46);
    ctx.lineTo(x - 44, roadY - 60);
    ctx.lineTo(x - 44, roadY - 26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawPaymentEffect(ctx, x, roadY, payTimer, payMethod) {
    if (payTimer <= 0) return;
    ctx.save();
    ctx.fillStyle = payMethod === 'tap' ? '#8b5cf6' : '#10b981';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    const label = payMethod === 'tap' ? 'TAP OK!' : 'Rp 2.000 OK!';
    ctx.fillText(label, x, roadY - 76 - (1 - payTimer) * 12);
    ctx.restore();
  }

  function getRejectShakeOffset(scene, now) {
    return scene.rejectShakeTimer > 0
      ? Math.sin(now * 0.06) * 5 * scene.rejectShakeTimer
      : 0;
  }

  function drawMotorbike(ctx, x, roadY, scene) {
    ctx.save();
    ctx.translate(x, roadY);
    ctx.rotate(scene.tilt);

    drawWheels(ctx, scene.wheelAngle);
    drawMotorbikeBody(ctx);
    drawRider(ctx);
    if (scene.hasTicket) drawTicketIcon(ctx);

    ctx.restore();
  }

  function drawWheels(ctx, wheelAngle) {
    drawWheel(ctx, -17, -11, wheelAngle);
    drawWheel(ctx, 17, -11, wheelAngle);
  }

  function drawWheel(ctx, x, y, angle) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(x, y, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(5, 0);
    ctx.moveTo(0, -5);
    ctx.lineTo(0, 5);
    ctx.stroke();
    ctx.restore();
  }

  function drawMotorbikeBody(ctx) {
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(-21, -16);
    ctx.lineTo(-4, -24);
    ctx.lineTo(10, -24);
    ctx.lineTo(18, -14);
    ctx.lineTo(-16, -13);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-16, -26, 17, 4);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(11, -23);
    ctx.lineTo(15, -34);
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(19, -25, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRider(ctx) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(-6, -42, 11, 16);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(3, -38);
    ctx.lineTo(14, -33);
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -49, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(2, -51, 5.5, 4);
  }

  function drawTicketIcon(ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-8, -69, 16, 11);
    ctx.strokeRect(-8, -69, 16, 11);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-5, -66, 4, 4);
    ctx.fillRect(1, -66, 4, 4);
  }

  window.ParkingSceneRenderer = { draw };
})();
