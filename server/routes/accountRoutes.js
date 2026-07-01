// server/routes/accountRoutes.js
const express = require('express');
const router = express.Router();
const accountController = require('../controllers/accountController');
const { auth } = require('../middleware/auth');

// Публичные маршруты
router.get('/', accountController.getAccounts);
router.get('/:id', accountController.getAccount);

// Защищенные маршруты (требуют авторизации)
router.post('/', auth, accountController.createAccount);
router.put('/:id', auth, accountController.updateAccount);
router.delete('/:id', auth, accountController.deleteAccount);
router.get('/user/me', auth, accountController.getUserAccounts);

module.exports = router;