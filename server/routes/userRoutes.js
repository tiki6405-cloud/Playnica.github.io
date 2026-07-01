// server/routes/userRoutes.js
const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { auth } = require('../middleware/auth');

router.use(auth);

router.get('/', userController.getProfile);
router.post('/deposit', userController.deposit);
router.get('/transactions', userController.getTransactions);
router.put('/profile', userController.updateProfile);

module.exports = router;