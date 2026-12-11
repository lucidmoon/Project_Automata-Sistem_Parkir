'use strict';

let animGeneration = 0;

const state = {
  nodes: [],
  transitions: [],
  tool: 'select',
  selected: null,
  pendingEdgeFrom: null,
  viewport: { panX: 0, panY: 0, scale: 1 },

  panning: false,
  panStart: { x: 0, y: 0 },
  draggingNodeId: null,
  dragOffset: { x: 0, y: 0 },
  movedDuringDrag: false,

  sim: {
    tokens: [],
    index: 0,
    activeNodeIds: new Set(),
    status: 'READY', // 'READY' | 'RUNNING' | 'ACCEPTED' | 'REJECTED'
    history: [],
    isPlaying: false,
    speed: 1
  },

  subset: {
    table: null,
    backupNfa: null
  },

  // State visualisasi adegan parkir (kanan)
  scene: {
    motoX: 0.09,         // rasio posisi X (0.09 = luar, 0.25 = gerbang masuk, 0.50 = slot parkir, 0.72 = gerbang keluar, 0.92 = keluar gedung)
    targetMotoX: 0.09,
    wheelAngle: 0,
    tilt: 0,
    inGateAngle: 0,      // 0 = tertutup horizontal, -Math.PI/2 = terbuka vertikal
    targetInGate: 0,
    outGateAngle: 0,
    targetOutGate: 0,
    ticketDispenseTimer: 0,
    laserScanTimer: 0,
    payFlashTimer: 0,
    payMethod: '',       // 'cash' | 'tap' | ''
    rejectShakeTimer: 0,
    hasTicket: false,
    qrScanned: false,
    isPaid: false
  }
};
