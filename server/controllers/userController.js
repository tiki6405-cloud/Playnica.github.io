// server/controllers/userController.js
const db = require('../config/db');

// Получить профиль пользователя
exports.getProfile = async (req, res) => {
    try {
        const result = await db.query(
            `SELECT u.id, u.username, u.email, u.role, u.balance, u.rating, 
                    u.created_at, u.total_deals
             FROM users u
             WHERE u.id = $1`,
            [req.user.id]
        );
        
        res.json({ success: true, user: result.rows[0] });
    } catch (error) {
        console.error('Error getting profile:', error);
        res.status(500).json({ error: 'Server error' });
    }
};

// Пополнить баланс
exports.deposit = async (req, res) => {
    const client = await db.connect();
    try {
        const { amount, paymentMethod } = req.body;
        const userId = req.user.id;

        if (!amount || amount < 1) {
            return res.status(400).json({ error: 'Minimum amount: $1' });
        }

        await client.query('BEGIN');

        const userResult = await client.query(
            'UPDATE users SET balance = balance + $1 WHERE id = $2 RETURNING balance',
            [amount, userId]
        );

        const transactionId = 'DEP_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        
        await client.query(
            `INSERT INTO transactions (user_id, amount, type, payment_method, transaction_id, details)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [userId, amount, 'deposit', paymentMethod, transactionId, 
             JSON.stringify({ method: paymentMethod })]
        );

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'Balance deposited successfully',
            newBalance: parseFloat(userResult.rows[0].balance),
            transactionId
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error depositing balance:', error);
        res.status(500).json({ error: 'Server error' });
    } finally {
        client.release();
    }
};

// Получить историю транзакций
exports.getTransactions = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const offset = (page - 1) * limit;
        
        const transactionsResult = await db.query(
            `SELECT * FROM transactions
             WHERE user_id = $1
             ORDER BY created_at DESC
             LIMIT $2 OFFSET $3`,
            [req.user.id, limit, offset]
        );
        
        const countResult = await db.query(
            'SELECT COUNT(*) as total FROM transactions WHERE user_id = $1',
            [req.user.id]
        );
        
        res.json({
            success: true,
            transactions: transactionsResult.rows,
            total: parseInt(countResult.rows[0].total),
            page,
            totalPages: Math.ceil(parseInt(countResult.rows[0].total) / limit)
        });
    } catch (error) {
        console.error('Error getting transactions:', error);
        res.status(500).json({ error: 'Server error' });
    }
};

// Обновить профиль
exports.updateProfile = async (req, res) => {
    try {
        const { username, email } = req.body;
        const userId = req.user.id;
        
        await db.query(
            'UPDATE users SET username = $1, email = $2 WHERE id = $3',
            [username, email, userId]
        );
        
        res.json({ 
            success: true, 
            message: 'Profile updated' 
        });
    } catch (error) {
        console.error('Error updating profile:', error);
        res.status(500).json({ error: 'Server error' });
    }
};