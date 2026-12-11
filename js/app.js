'use strict';

const parkingScene = window.ParkingScene.createParkingScene(state, el);

loadPreset('lengkap');
requestAnimationFrame(parkingScene.renderParkingLoop);
