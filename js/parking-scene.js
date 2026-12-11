(function () {
function createParkingScene(el) {
  const scene = {
    motoX: 0.09,
    targetMotoX: 0.09,
    wheelAngle: 0,
    tilt: 0,
    inGateAngle: 0,
    targetInGate: 0,
    outGateAngle: 0,
    targetOutGate: 0,
    ticketDispenseTimer: 0,
    laserScanTimer: 0,
    payFlashTimer: 0,
    payMethod: '',
    rejectShakeTimer: 0,
    hasTicket: false,
    qrScanned: false,
    isPaid: false
  };
  const sceneHistory = [];
  let isVisible = true;
  let frameScheduled = false;
  window.addEventListener(SIMULATION_UPDATE_EVENT, event => {
    const snapshot = event.detail;
    if (snapshot.action === 'checkpoint') {
      sceneHistory.push({
        motoX: scene.motoX,
        targetMotoX: scene.targetMotoX,
        targetInGate: scene.targetInGate,
        targetOutGate: scene.targetOutGate,
        payMethod: scene.payMethod,
        hasTicket: scene.hasTicket,
        qrScanned: scene.qrScanned,
        isPaid: scene.isPaid
      });
      return;
    }
    if (snapshot.action === 'reset') sceneHistory.length = 0;
    if (snapshot.action === 'restore') {
      const previousScene = sceneHistory.pop();
      if (previousScene) Object.assign(scene, previousScene);
    }
    syncParkingSceneWithState(snapshot);
  });

  function syncParkingSceneWithState(snapshot) {
    const activeStates = snapshot.activeStates;
    const nodeMap = new Map(activeStates.map(node => [node.id, node]));
    const labels = activeStates.map(node => node.label || node.id);
    const idsArr = activeStates.map(node => node.id);
    const lastSymbol = snapshot.lastSymbol;

    // Deteksi kondisi berdasarkan state aktif / label
    const hasId = key => idsArr.includes(key) || labels.some(l => l.toLowerCase().includes(key.toLowerCase()));

    if (lastSymbol === 'bayar_2000') {
      scene.payMethod = 'cash';
      scene.payFlashTimer = 1.0;
    } else if (lastSymbol === 'tap_kartu') {
      scene.payMethod = 'tap';
      scene.payFlashTimer = 1.0;
    }

    if (lastSymbol === 'ambil_karcis') {
      scene.ticketDispenseTimer = 1.0;
    }
    if (lastSymbol === 'scan_qr') {
      scene.laserScanTimer = 1.0;
    }
    if (lastSymbol !== 'bayar_2000' && lastSymbol !== 'tap_kartu') {
      const previousPayment = snapshot.consumedSymbols.slice().reverse().find(
        symbol => symbol === 'bayar_2000' || symbol === 'tap_kartu'
      );
      if (previousPayment) scene.payMethod = previousPayment === 'tap_kartu' ? 'tap' : 'cash';
    }

    // Pemetaan posisi motor, status palang, dan status karcis/pembayaran
    let narration = '';
    if (hasId('q7') || hasId('KeluarSelesai')) {
      scene.targetMotoX = 0.91;
      scene.targetInGate = 0;
      scene.targetOutGate = -Math.PI / 2;
      scene.hasTicket = true;
      scene.qrScanned = true;
      scene.isPaid = true;
      narration = 'Verifikasi QR & pembayaran sukses! Palang keluar terbuka & motor keluar gedung (DITERIMA).';
    } else if (hasId('q6') || hasId('Terverifikasi')) {
      scene.targetMotoX = 0.72;
      scene.targetInGate = 0;
      scene.targetOutGate = -Math.PI / 2;
      scene.hasTicket = true;
      scene.qrScanned = true;
      scene.isPaid = true;
      narration = 'QR Valid & Lunas Rp 2.000! Transisi-ε membuka palang keluar otomatis...';
    } else if (hasId('q4') || hasId('QRValid')) {
      scene.targetMotoX = 0.71;
      scene.targetInGate = 0;
      scene.targetOutGate = 0;
      scene.hasTicket = true;
      scene.qrScanned = true;
      scene.isPaid = false;
      narration = 'Karcis QR ter-scan valid! Silakan bayar Rp 2.000 tunai atau tap kartu.';
    } else if (hasId('q5') || hasId('Lunas')) {
      scene.targetMotoX = 0.71;
      scene.targetInGate = 0;
      scene.targetOutGate = 0;
      scene.hasTicket = true;
      scene.qrScanned = false;
      scene.isPaid = true;
      narration = 'Pembayaran Rp 2.000 diterima! Silakan scan karcis QR code untuk membuka palang.';
    } else if (hasId('q3') || hasId('AntreKeluar')) {
      scene.targetMotoX = 0.71;
      scene.targetInGate = 0;
      scene.targetOutGate = 0;
      scene.hasTicket = true;
      scene.qrScanned = false;
      scene.isPaid = false;
      narration = 'Motor di gerbang keluar. Bebas lakukan scan_qr dulu atau bayar_2000 / tap_kartu dulu!';
    } else if (hasId('q2') || hasId('Terparkir')) {
      scene.targetMotoX = 0.49;
      scene.targetInGate = 0;
      scene.targetOutGate = 0;
      scene.hasTicket = true;
      scene.qrScanned = false;
      scene.isPaid = false;
      narration = 'Motor terparkir aman di Slot A-01 (palang masuk otomatis menutup via ε).';
    } else if (hasId('q1') || hasId('CetakQR')) {
      scene.targetMotoX = 0.25;
      scene.targetInGate = -Math.PI / 2;
      scene.targetOutGate = 0;
      scene.hasTicket = true;
      scene.qrScanned = false;
      scene.isPaid = false;
      narration = 'Karcis kertas QR dicetak! Palang masuk terangkat menuju area parkir...';
    } else {
      scene.targetMotoX = 0.09;
      scene.targetInGate = 0;
      scene.targetOutGate = 0;
      scene.hasTicket = false;
      scene.qrScanned = false;
      scene.isPaid = false;
      scene.payMethod = '';
      narration = 'Motor di luar gedung. Tekan ambil_karcis di dispenser masuk.';
    }

    if (snapshot.status === 'REJECTED') {
      scene.rejectShakeTimer = 0.85;
      narration = `Aksi ditolak (${lastSymbol || 'belum lengkap'})! Palang tetap terkunci rapat.`;
    }

    // Perbarui badge state & narasi
    const stateText = idsArr.map(id => `${id} (${nodeMap.get(id)?.label || id})`).join(', ') || '∅';
    el.sceneStateChip.textContent = `State: ${stateText}`;
    el.sceneNarration.textContent = narration;

    const inOpen = scene.targetInGate < -0.3 ? 'BUKA' : 'TUTUP';
    const outOpen = scene.targetOutGate < -0.3 ? 'BUKA' : 'TUTUP';
    el.sceneGateInfo.textContent = `Masuk: ${inOpen} | Keluar: ${outOpen}`;

    updateArtifactCardsUI();
  }

  function updateArtifactCardsUI() {
    const s = scene;

    // 1. Kartu Karcis QR Code
    el.cardQr.className = 'artifact-card';
    if (s.qrScanned) {
      el.cardQr.classList.add('verified-glow');
      el.tagQr.textContent = 'Ter-scan Valid ✓';
      el.descQr.textContent = 'Barcode QR #QR-2026 terverifikasi scanner.';
    } else if (s.hasTicket) {
      el.cardQr.classList.add('active-glow');
      el.tagQr.textContent = 'Dimiliki Pengendara';
      el.descQr.textContent = 'Karcis disimpan, siap di-scan saat keluar.';
    } else {
      el.cardQr.classList.add('dimmed');
      el.tagQr.textContent = 'Belum Diambil';
      el.descQr.textContent = 'Dicetak dispenser saat motor masuk gerbang.';
    }

    // 2. Kartu Uang Rp 2.000
    el.cardCash.className = 'artifact-card';
    if (s.isPaid && s.payMethod === 'cash') {
      el.cardCash.classList.add('verified-glow');
      el.tagCash.textContent = 'Dibayar Tunai ✓';
      el.descCash.textContent = 'Uang Rp 2.000 diterima loket keluar.';
    } else if (!s.isPaid && s.hasTicket) {
      el.tagCash.textContent = 'Opsi Tunai';
      el.descCash.textContent = 'Bayar Rp 2.000 tunai saat di gerbang keluar.';
    } else {
      el.cardCash.classList.add('dimmed');
      el.tagCash.textContent = s.isPaid ? 'Tidak Dipakai' : 'Tunai Siap';
      el.descCash.textContent = 'Opsi bayar tunai di loket gerbang keluar.';
    }

    // 3. Kartu Tap E-Money
    el.cardTap.className = 'artifact-card';
    if (s.isPaid && s.payMethod === 'tap') {
      el.cardTap.classList.add('verified-glow');
      el.tagTap.textContent = 'Tap Sukses ✓';
      el.descTap.textContent = 'Saldo terpotong Rp 2.000 via reader NFC.';
    } else if (!s.isPaid && s.hasTicket) {
      el.tagTap.textContent = 'Opsi NFC';
      el.descTap.textContent = 'Tempel kartu e-money Rp 2.000 di reader.';
    } else {
      el.cardTap.classList.add('dimmed');
      el.tagTap.textContent = s.isPaid ? 'Tidak Dipakai' : 'NFC Siap';
      el.descTap.textContent = 'Opsi tempel kartu non-tunai Rp 2.000.';
    }
  }

  // Resize canvas dengan High-DPI devicePixelRatio
  function resizeParkingCanvas() {
    if (!el.canvasWrapper || !el.parkingCanvas) return;
    const rect = el.canvasWrapper.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(190, Math.floor(rect.height));
    if (el.parkingCanvas.width !== w * dpr || el.parkingCanvas.height !== h * dpr) {
      el.parkingCanvas.width = w * dpr;
      el.parkingCanvas.height = h * dpr;
    }
  }

  let lastFrameTime = performance.now();
  function scheduleRender() {
    if (!isVisible || frameScheduled) return;
    frameScheduled = true;
    requestAnimationFrame(renderParkingLoop);
  }

  function renderParkingLoop(now) {
    frameScheduled = false;
    if (!isVisible) return;

    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    resizeParkingCanvas();
    const s = scene;

    // Interpolasi halus posisi motor & sudut palang parkir
    const dx = s.targetMotoX - s.motoX;
    s.motoX += dx * Math.min(1, dt * 6.5);
    s.wheelAngle += dx * 28;
    s.tilt = Math.max(-0.08, Math.min(0.08, -dx * 0.45));

    s.inGateAngle += (s.targetInGate - s.inGateAngle) * Math.min(1, dt * 9);
    s.outGateAngle += (s.targetOutGate - s.outGateAngle) * Math.min(1, dt * 9);

    if (s.ticketDispenseTimer > 0) s.ticketDispenseTimer = Math.max(0, s.ticketDispenseTimer - dt);
    if (s.laserScanTimer > 0) s.laserScanTimer = Math.max(0, s.laserScanTimer - dt);
    if (s.payFlashTimer > 0) s.payFlashTimer = Math.max(0, s.payFlashTimer - dt);
    if (s.rejectShakeTimer > 0) s.rejectShakeTimer = Math.max(0, s.rejectShakeTimer - dt);

    drawParkingScene(now);
    scheduleRender();
  }

  function drawParkingScene(now) {
    const canvas = el.parkingCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = canvas.width / dpr;
    const H = canvas.height / dpr;
    const s = scene;

    ctx.save();
    ctx.scale(dpr, dpr);

    const roadY = Math.round(H * 0.76);

    // 1. Langit & Latar Gedung Parkir
    const skyGrad = ctx.createLinearGradient(0, 0, 0, roadY);
    skyGrad.addColorStop(0, '#dbeafe');
    skyGrad.addColorStop(1, '#f8fafc');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, roadY);

    // Struktur Kanopi Area Parkir Motor di Tengah (x: 34% - 62%)
    const bayX = W * 0.34;
    const bayW = W * 0.28;
    const roofY = roadY - 102;

    // Tiang Kanopi
    ctx.fillStyle = '#64748b';
    ctx.fillRect(bayX + 8, roofY + 12, 6, roadY - roofY - 12);
    ctx.fillRect(bayX + bayW - 14, roofY + 12, 6, roadY - roofY - 12);

    // Atap Kanopi
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(bayX - 6, roofY + 14);
    ctx.lineTo(bayX + 12, roofY);
    ctx.lineTo(bayX + bayW - 12, roofY);
    ctx.lineTo(bayX + bayW + 6, roofY + 14);
    ctx.closePath();
    ctx.fill();

    // Papan Nama Tempat Parkir
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(bayX + 18, roofY + 18, bayW - 36, 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AREA PARKIR • SLOT A-01', bayX + bayW / 2, roofY + 31);

    // Marka Kotak Parkir di Aspal
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(bayX + 14, roadY - 10, bayW - 28, 10);
    ctx.setLineDash([]);

    // 2. Jalan Aspal & Trotoar
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, roadY, W, H - roadY);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, roadY, W, 3);

    // Garis putus-putus jalan
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 12]);
    ctx.beginPath();
    ctx.moveTo(0, roadY + (H - roadY) * 0.52);
    ctx.lineTo(W, roadY + (H - roadY) * 0.52);
    ctx.stroke();
    ctx.setLineDash([]);

    // Label Zona Bawah Jalan
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LUAR', W * 0.08, H - 7);
    ctx.fillText('GERBANG MASUK', W * 0.25, H - 7);
    ctx.fillText('PARKIR SLOT A-01', W * 0.48, H - 7);
    ctx.fillText('GERBANG KELUAR', W * 0.72, H - 7);
    ctx.fillText('KELUAR', W * 0.92, H - 7);

    // 3. Kios Dispenser Karcis QR & Gerbang Masuk (x = 24%)
    const inGateX = W * 0.24;
    drawEntranceBooth(ctx, inGateX, roadY, s.inGateAngle, s.ticketDispenseTimer);

    // 4. Pos Pembayaran, Scanner QR & Gerbang Keluar (x = 73%)
    const outGateX = W * 0.73;
    drawExitBooth(ctx, outGateX, roadY, s.outGateAngle, s.laserScanTimer, s.payFlashTimer, s.payMethod, s.qrScanned, s.isPaid);

    // 5. Sepeda Motor + Pengendara
    const shakeOffset = s.rejectShakeTimer > 0 ? Math.sin(now * 0.06) * 5 * s.rejectShakeTimer : 0;
    const motoPixelX = W * s.motoX + shakeOffset;
    drawMotorbike(ctx, motoPixelX, roadY, s.wheelAngle, s.tilt, s.hasTicket);

    ctx.restore();
  }

  function drawEntranceBooth(ctx, x, roadY, gateAngle, ticketTimer) {
    // Bodi Mesin Dispenser Karcis
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(x - 16, roadY - 58, 24, 58);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x - 12, roadY - 50, 16, 12);

    // Label QR Dispenser
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 7.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('QR IN', x - 4, roadY - 41);

    // Animasi Kertas Karcis QR keluar dari slot dispenser
    if (ticketTimer > 0) {
      const slide = Math.sin((1 - ticketTimer) * Math.PI) * 14;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.fillRect(x - 24 - slide, roadY - 34, 15, 11);
      ctx.strokeRect(x - 24 - slide, roadY - 34, 15, 11);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - 21 - slide, roadY - 31, 5, 5);
    }

    // Tiang Engsel Palang Masuk
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(x + 10, roadY - 34, 10, 34);

    // Palang Parkir Masuk (Berputar berdasarkan gateAngle)
    ctx.save();
    ctx.translate(x + 15, roadY - 28);
    ctx.rotate(gateAngle);
    const barLen = 58;
    for (let i = 0; i < barLen; i += 10) {
      ctx.fillStyle = (i / 10) % 2 === 0 ? '#ef4444' : '#ffffff';
      ctx.fillRect(i, -3, 10, 6);
    }
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(0, -3, barLen, 6);
    ctx.restore();
  }

  function drawExitBooth(ctx, x, roadY, gateAngle, laserTimer, payTimer, payMethod, qrScanned, isPaid) {
    // Pos Petugas / Terminal Keluar
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 14, roadY - 68, 30, 68);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x - 10, roadY - 60, 22, 16);

    // Indikator LED QR & Bayar di Pos Keluar
    ctx.fillStyle = qrScanned ? '#10b981' : '#64748b';
    ctx.beginPath();
    ctx.arc(x - 4, roadY - 36, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isPaid ? '#10b981' : '#64748b';
    ctx.beginPath();
    ctx.arc(x + 6, roadY - 36, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Sinar Laser Hijau Scanner QR
    if (laserTimer > 0) {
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

    // Kilau Pembayaran Rp 2.000 / Tap Kartu
    if (payTimer > 0) {
      ctx.save();
      ctx.fillStyle = payMethod === 'tap' ? '#8b5cf6' : '#10b981';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      const label = payMethod === 'tap' ? 'TAP OK!' : 'Rp 2.000 OK!';
      ctx.fillText(label, x, roadY - 76 - (1 - payTimer) * 12);
      ctx.restore();
    }

    // Tiang Engsel Palang Keluar
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(x + 18, roadY - 34, 10, 34);

    // Palang Parkir Keluar
    ctx.save();
    ctx.translate(x + 23, roadY - 28);
    ctx.rotate(gateAngle);
    const barLen = 58;
    for (let i = 0; i < barLen; i += 10) {
      ctx.fillStyle = (i / 10) % 2 === 0 ? '#ef4444' : '#ffffff';
      ctx.fillRect(i, -3, 10, 6);
    }
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(0, -3, barLen, 6);
    ctx.restore();
  }

  function drawMotorbike(ctx, x, roadY, wheelAngle, tilt, hasTicket) {
    ctx.save();
    ctx.translate(x, roadY);
    ctx.rotate(tilt);

    const wheelR = 11;
    const rearX = -17;
    const frontX = 17;
    const wheelY = -wheelR;

    // Roda Belakang & Depan
    [rearX, frontX].forEach(wx => {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(wx, wheelY, wheelR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(wx, wheelY, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Jari-jari berputar
      ctx.save();
      ctx.translate(wx, wheelY);
      ctx.rotate(wheelAngle);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(5, 0);
      ctx.moveTo(0, -5);
      ctx.lineTo(0, 5);
      ctx.stroke();
      ctx.restore();
    });

    // Rangka & Bodi Sepeda Motor
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(-21, -16);
    ctx.lineTo(-4, -24);
    ctx.lineTo(10, -24);
    ctx.lineTo(18, -14);
    ctx.lineTo(-16, -13);
    ctx.closePath();
    ctx.fill();

    // Jok Motor
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-16, -26, 17, 4);

    // Stang & Lampu Depan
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

    // Pengendara (Jaket & Helm)
    ctx.fillStyle = '#334155';
    ctx.fillRect(-6, -42, 11, 16); // Badan
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(3, -38);
    ctx.lineTo(14, -33); // Lengan ke stang
    ctx.stroke();

    // Helm Pengendara
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -49, 7.5, 0, Math.PI * 2);
    ctx.fill();
    // Visor Helm
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(2, -51, 5.5, 4);

    // Ikon Karcis QR kecil melayang di atas pengendara jika sudah mengambil karcis
    if (hasTicket) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-8, -69, 16, 11);
      ctx.strokeRect(-8, -69, 16, 11);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-5, -66, 4, 4);
      ctx.fillRect(1, -66, 4, 4);
    }

    ctx.restore();
  }

  function setVisible(visible) {
    isVisible = Boolean(visible);
    if (isVisible) {
      lastFrameTime = performance.now();
      scheduleRender();
    }
  }

  function start() {
    scheduleRender();
  }

  return { setVisible, start };
}

window.ParkingScene = { createParkingScene };
})();
