'use strict';

const parkingScene = window.ParkingScene
  ? window.ParkingScene.createParkingScene(el)
  : null;

loadPreset('lengkap');
if (parkingScene) parkingScene.start();
