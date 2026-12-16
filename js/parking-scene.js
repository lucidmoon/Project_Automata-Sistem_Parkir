(function () {
  const SCENE_STATES = [
    {
      ids: ['q7', 'KeluarSelesai'],
      motoX: 0.91,
      outGateAngle: -Math.PI / 2,
      hasTicket: true,
      qrScanned: true,
      isPaid: true,
      narration: 'Verifikasi QR & pembayaran sukses! Palang keluar terbuka & motor keluar gedung (DITERIMA).'
    },
    {
      ids: ['q6', 'Terverifikasi'],
      motoX: 0.72,
      outGateAngle: -Math.PI / 2,
      hasTicket: true,
      qrScanned: true,
      isPaid: true,
      narration: 'QR Valid & Lunas Rp 2.000! Transisi-ε membuka palang keluar otomatis...'
    },
    {
      ids: ['q4', 'QRValid'],
      motoX: 0.71,
      hasTicket: true,
      qrScanned: true,
      narration: 'Karcis QR ter-scan valid! Silakan bayar Rp 2.000 tunai atau tap kartu.'
    },
    {
      ids: ['q5', 'Lunas'],
      motoX: 0.71,
      hasTicket: true,
      isPaid: true,
      narration: 'Pembayaran Rp 2.000 diterima! Silakan scan karcis QR code untuk membuka palang.'
    },
    {
      ids: ['q3', 'AntreKeluar'],
      motoX: 0.71,
      hasTicket: true,
      narration: 'Motor di gerbang keluar. Bebas lakukan scan_qr dulu atau bayar_2000 / tap_kartu dulu!'
    },
    {
      ids: ['q2', 'Terparkir'],
      motoX: 0.49,
      hasTicket: true,
      narration: 'Motor terparkir aman di Slot A-01 (palang masuk otomatis menutup via ε).'
    },
    {
      ids: ['q1', 'CetakQR'],
      motoX: 0.25,
      inGateAngle: -Math.PI / 2,
      hasTicket: true,
      narration: 'Karcis kertas QR dicetak! Palang masuk terangkat menuju area parkir...'
    }
  ];

  const DEFAULT_SCENE_STATE = {
    motoX: 0.09,
    inGateAngle: 0,
    outGateAngle: 0,
    hasTicket: false,
    qrScanned: false,
    isPaid: false,
    payMethod: '',
    narration: 'Motor di luar gedung. Tekan ambil_karcis di dispenser masuk.'
  };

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
    let lastFrameTime = performance.now();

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
      const stateIds = activeStates.map(node => node.id);
      const stateLabels = activeStates.map(node => node.label || node.id);
      const matchingState = findSceneState(stateIds, stateLabels);
      const resolvedState = matchingState || DEFAULT_SCENE_STATE;
      const lastSymbol = snapshot.lastSymbol;

      updateActionEffects(snapshot);
      applySceneState(resolvedState);

      let narration = resolvedState.narration;
      if (snapshot.status === 'REJECTED') {
        scene.rejectShakeTimer = 0.85;
        narration = `Aksi ditolak (${lastSymbol || 'belum lengkap'})! Palang tetap terkunci rapat.`;
      }

      updateSceneStatus(activeStates, stateIds, narration);
      updateArtifactCardsUI();
    }

    function findSceneState(stateIds, stateLabels) {
      return SCENE_STATES.find(({ ids }) => ids.some(key =>
        stateIds.includes(key) ||
        stateLabels.some(label => label.toLowerCase().includes(key.toLowerCase()))
      ));
    }

    function updateActionEffects(snapshot) {
      const { lastSymbol, consumedSymbols } = snapshot;
      if (lastSymbol === 'bayar_2000') {
        scene.payMethod = 'cash';
        scene.payFlashTimer = 1;
      } else if (lastSymbol === 'tap_kartu') {
        scene.payMethod = 'tap';
        scene.payFlashTimer = 1;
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
    }

    function updateArtifactCardsUI() {
      const { hasTicket, qrScanned, isPaid, payMethod } = scene;
      updateArtifactCard(
        el.cardQr,
        el.tagQr,
        el.descQr,
        qrScanned
          ? {
              className: 'verified-glow',
              tag: 'Ter-scan Valid ✓',
              description: 'Barcode QR #QR-2026 terverifikasi scanner.'
            }
          : hasTicket
            ? {
                className: 'active-glow',
                tag: 'Dimiliki Pengendara',
                description: 'Karcis disimpan, siap di-scan saat keluar.'
              }
            : {
                className: 'dimmed',
                tag: 'Belum Diambil',
                description: 'Dicetak dispenser saat motor masuk gerbang.'
              }
      );
      updateArtifactCard(
        el.cardCash,
        el.tagCash,
        el.descCash,
        isPaid && payMethod === 'cash'
          ? {
              className: 'verified-glow',
              tag: 'Dibayar Tunai ✓',
              description: 'Uang Rp 2.000 diterima loket keluar.'
            }
          : !isPaid && hasTicket
            ? {
                tag: 'Opsi Tunai',
                description: 'Bayar Rp 2.000 tunai saat di gerbang keluar.'
              }
            : {
                className: 'dimmed',
                tag: isPaid ? 'Tidak Dipakai' : 'Tunai Siap',
                description: 'Opsi bayar tunai di loket gerbang keluar.'
              }
      );
      updateArtifactCard(
        el.cardTap,
        el.tagTap,
        el.descTap,
        isPaid && payMethod === 'tap'
          ? {
              className: 'verified-glow',
              tag: 'Tap Sukses ✓',
              description: 'Saldo terpotong Rp 2.000 via reader NFC.'
            }
          : !isPaid && hasTicket
            ? {
                tag: 'Opsi NFC',
                description: 'Tempel kartu e-money Rp 2.000 di reader.'
              }
            : {
                className: 'dimmed',
                tag: isPaid ? 'Tidak Dipakai' : 'NFC Siap',
                description: 'Opsi tempel kartu non-tunai Rp 2.000.'
              }
      );
    }

    function updateArtifactCard(card, tagElement, descriptionElement, content) {
      card.className = 'artifact-card';
      if (content.className) card.classList.add(content.className);
      tagElement.textContent = content.tag;
      descriptionElement.textContent = content.description;
    }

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
      advanceScene(dt);
      window.ParkingSceneRenderer.draw(el.canvasWrapper, el.parkingCanvas, scene, now);
      scheduleRender();
    }

    function advanceScene(dt) {
      const dx = scene.targetMotoX - scene.motoX;
      scene.motoX += dx * Math.min(1, dt * 6.5);
      scene.wheelAngle += dx * 28;
      scene.tilt = Math.max(-0.08, Math.min(0.08, -dx * 0.45));
      scene.inGateAngle += (scene.targetInGate - scene.inGateAngle) * Math.min(1, dt * 9);
      scene.outGateAngle += (scene.targetOutGate - scene.outGateAngle) * Math.min(1, dt * 9);

      ['ticketDispenseTimer', 'laserScanTimer', 'payFlashTimer', 'rejectShakeTimer'].forEach(timer => {
        if (scene[timer] > 0) scene[timer] = Math.max(0, scene[timer] - dt);
      });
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
