// server/routes/authRoutes.js
const express = require('express');
const router = express.Router();

router.post('/register', (req, res) => {
    res.json({ message: 'Register endpoint' });
});

router.post('/login', (req, res) => {
    res.json({ message: 'Login endpoint' });
});

router.post('/admin/login', (req, res) => {
    res.json({ message: 'Admin login endpoint' });
});

module.exports = router;