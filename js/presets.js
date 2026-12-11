'use strict';

const PRESETS = {
  lengkap: {
    name: 'NFA Parkir QR Lengkap (Urutan Bebas + ε)',
    sampleTape: 'ambil_karcis tunggu ke_keluar scan_qr bayar_2000',
    nodes: [
      { id: 'q0', label: 'DiLuar',        x: 95,  y: 230, isInitial: true,  isAccept: false },
      { id: 'q1', label: 'CetakQR',       x: 230, y: 120, isInitial: false, isAccept: false },
      { id: 'q2', label: 'Terparkir',     x: 380, y: 120, isInitial: false, isAccept: false },
      { id: 'q3', label: 'AntreKeluar',   x: 380, y: 270, isInitial: false, isAccept: false },
      { id: 'q4', label: 'QRValid',       x: 545, y: 165, isInitial: false, isAccept: false },
      { id: 'q5', label: 'Lunas',         x: 545, y: 365, isInitial: false, isAccept: false },
      { id: 'q6', label: 'Terverifikasi', x: 705, y: 265, isInitial: false, isAccept: false },
      { id: 'q7', label: 'KeluarSelesai', x: 855, y: 265, isInitial: false, isAccept: true }
    ],
    transitions: [
      { id: 't1', from: 'q0', to: 'q1', symbols: ['ambil_karcis'] },
      { id: 't2', from: 'q1', to: 'q2', symbols: [EPS] },
      { id: 't3', from: 'q2', to: 'q3', symbols: ['ke_keluar'] },
      { id: 't4', from: 'q3', to: 'q4', symbols: ['scan_qr'] },
      { id: 't5', from: 'q3', to: 'q5', symbols: ['bayar_2000', 'tap_kartu'] },
      { id: 't6', from: 'q4', to: 'q6', symbols: ['bayar_2000', 'tap_kartu'] },
      { id: 't7', from: 'q5', to: 'q6', symbols: ['scan_qr'] },
      { id: 't8', from: 'q6', to: 'q7', symbols: [EPS] },
      { id: 't9', from: 'q2', to: 'q2', symbols: ['tunggu'] }
    ]
  },
  cepat: {
    name: 'NFA Parkir Cepat (Scan QR → Bayar)',
    sampleTape: 'ambil_karcis ke_keluar scan_qr tap_kartu',
    nodes: [
      { id: 'q0', label: 'DiLuar',        x: 100, y: 230, isInitial: true,  isAccept: false },
      { id: 'q1', label: 'CetakQR',       x: 245, y: 230, isInitial: false, isAccept: false },
      { id: 'q2', label: 'Terparkir',     x: 390, y: 230, isInitial: false, isAccept: false },
      { id: 'q3', label: 'AntreKeluar',   x: 535, y: 230, isInitial: false, isAccept: false },
      { id: 'q4', label: 'QRValid',       x: 680, y: 145, isInitial: false, isAccept: false },
      { id: 'q6', label: 'Terverifikasi', x: 680, y: 315, isInitial: false, isAccept: false },
      { id: 'q7', label: 'KeluarSelesai', x: 835, y: 230, isInitial: false, isAccept: true }
    ],
    transitions: [
      { id: 'c1', from: 'q0', to: 'q1', symbols: ['ambil_karcis'] },
      { id: 'c2', from: 'q1', to: 'q2', symbols: [EPS] },
      { id: 'c3', from: 'q2', to: 'q3', symbols: ['ke_keluar'] },
      { id: 'c4', from: 'q3', to: 'q4', symbols: ['scan_qr'] },
      { id: 'c5', from: 'q4', to: 'q6', symbols: ['bayar_2000', 'tap_kartu'] },
      { id: 'c6', from: 'q6', to: 'q7', symbols: [EPS] }
    ]
  },
  tanpa_eps: {
    name: 'NFA Uji Tanpa ε (Manual Gerbang)',
    sampleTape: 'ambil_karcis buka_masuk ke_keluar scan_qr bayar_2000 buka_keluar',
    nodes: [
      { id: 'q0', label: 'DiLuar',        x: 95,  y: 230, isInitial: true,  isAccept: false },
      { id: 'q1', label: 'CetakQR',       x: 230, y: 145, isInitial: false, isAccept: false },
      { id: 'q2', label: 'Terparkir',     x: 375, y: 145, isInitial: false, isAccept: false },
      { id: 'q3', label: 'AntreKeluar',   x: 375, y: 315, isInitial: false, isAccept: false },
      { id: 'q4', label: 'QRValid',       x: 535, y: 215, isInitial: false, isAccept: false },
      { id: 'q5', label: 'Lunas',         x: 535, y: 365, isInitial: false, isAccept: false },
      { id: 'q6', label: 'Terverifikasi', x: 695, y: 280, isInitial: false, isAccept: false },
      { id: 'q7', label: 'KeluarSelesai', x: 850, y: 280, isInitial: false, isAccept: true }
    ],
    transitions: [
      { id: 'm1', from: 'q0', to: 'q1', symbols: ['ambil_karcis'] },
      { id: 'm2', from: 'q1', to: 'q2', symbols: ['buka_masuk'] },
      { id: 'm3', from: 'q2', to: 'q3', symbols: ['ke_keluar'] },
      { id: 'm4', from: 'q3', to: 'q4', symbols: ['scan_qr'] },
      { id: 'm5', from: 'q3', to: 'q5', symbols: ['bayar_2000', 'tap_kartu'] },
      { id: 'm6', from: 'q4', to: 'q6', symbols: ['bayar_2000', 'tap_kartu'] },
      { id: 'm7', from: 'q5', to: 'q6', symbols: ['scan_qr'] },
      { id: 'm8', from: 'q6', to: 'q7', symbols: ['buka_keluar'] }
    ]
  }
};
