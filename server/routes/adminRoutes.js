// server/routes/adminRoutes.js
const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticateUser, requireAdmin } = require('../middleware/auth');

// Все маршруты требуют аутентификации и прав администратора
router.use(authenticateUser);
router.use(requireAdmin);

// Дашборд
router.get('/dashboard/stats', adminController.getDashboardStats);

// Управление пользователями
router.get('/users', adminController.getUsers);
router.put('/users/:id', adminController.updateUser);
router.post('/users/:id/toggle-block', adminController.toggleUserBlock);
router.delete('/users/:id', adminController.deleteUser);

// Управление играми
router.get('/games', adminController.getGames);
router.post('/games', adminController.createGame);
router.put('/games/:id', adminController.updateGame);
router.delete('/games/:id', adminController.deleteGame);

// Управление заказами
router.get('/orders', adminController.getOrders);
router.put('/orders/:id/status', adminController.updateOrderStatus);

// Модерация аккаунтов
router.get('/accounts/pending', adminController.getPendingAccounts);
router.post('/accounts/:id/approve', adminController.approveAccount);
router.post('/accounts/:id/reject', adminController.rejectAccount);

// Настройки
router.get('/settings', adminController.getSettings);
router.post('/settings', adminController.saveSettings);

module.exports = router;