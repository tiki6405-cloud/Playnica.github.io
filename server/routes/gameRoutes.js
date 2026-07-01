const router2 = require('express').Router();
const gameCtrl = require('../controllers/gameController');

router2.get('/', gameCtrl.getGames);
module.exports = router2;