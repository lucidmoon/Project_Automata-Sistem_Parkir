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
  }
};
