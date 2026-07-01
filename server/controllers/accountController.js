// server/controllers/accountController.js
const db = require('../config/db');

// Создание аккаунта на продажу
exports.createAccount = async (req, res) => {
    const { game_id, title, description, price, level, rank, login, password, email, twofa, inventory } = req.body;
    const seller_id = req.user.id;

    if (!game_id || !title || !price) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    try {
        const result = await db.query(
            `INSERT INTO accounts (game_id, seller_id, title, description, price, level, rank, login, password, email, twofa, inventory, status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'pending')
             RETURNING *`,
            [game_id, seller_id, title, description, price, level, rank, login, password, email, twofa, inventory]
        );

        res.json({
            success: true,
            message: 'Account submitted for moderation',
            account: result.rows[0]
        });
    } catch (error) {
        console.error('Error creating account:', error);
        res.status(500).json({ error: 'Server error' });
    }
};

// Получение всех аккаунтов (только одобренные)
exports.getAccounts = async (req, res) => {
    const { game_id, min_price, max_price, search, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    try {
        let query = `
            SELECT a.*, g.name as game_name, u.username as seller_name
            FROM accounts a
            LEFT JOIN games g ON a.game_id = g.id
            LEFT JOIN users u ON a.seller_id = u.id
            WHERE a.status = 'approved'
        `;
        const params = [];
        let paramIndex = 1;

        if (game_id) {
            query += ` AND a.game_id = $${paramIndex}`;
            params.push(game_id);
            paramIndex++;
        }

        if (min_price) {
            query += ` AND a.price >= $${paramIndex}`;
            params.push(min_price);
            paramIndex++;
        }

        if (max_price) {
            query += ` AND a.price <= $${paramIndex}`;
            params.push(max_price);
            paramIndex++;
        }

        if (search) {
            query += ` AND (a.title ILIKE $${paramIndex} OR a.description ILIKE $${paramIndex})`;
            params.push(`%${search}%`);
            paramIndex++;
        }

        query += ` ORDER BY a.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        params.push(limit, offset);

        const result = await db.query(query, params);

        // Получаем общее количество
        let countQuery = `SELECT COUNT(*) as total FROM accounts WHERE status = 'approved'`;
        const countParams = [];
        let countIndex = 1;

        if (game_id) {
            countQuery += ` AND game_id = $${countIndex}`;
            countParams.push(game_id);
            countIndex++;
        }

        const countResult = await db.query(countQuery, countParams);

        res.json({
            success: true,
            accounts: result.rows,
            total: parseInt(countResult.rows[0].total),
            page: parseInt(page),
            totalPages: Math.ceil(parseInt(countResult.rows[0].total) / limit)
        });
    } catch (error) {
        console.error('Error getting accounts:', error);
        res.status(500).json({ error: 'Server error' });
    }
};

// Получение одного аккаунта
exports.getAccount = async (req, res) => {
    const { id } = req.params;

    try {
        const result = await db.query(
            `SELECT a.*, g.name as game_name, u.username as seller_name
             FROM accounts a
             LEFT JOIN games g ON a.game_id = g.id
             LEFT JOIN users u ON a.seller_id = u.id
             WHERE a.id = $1`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Account not found' });
        }

        // Увеличиваем счетчик просмотров
        await db.query('UPDATE accounts SET views = views + 1 WHERE id = $1', [id]);

        res.json({
            success: true,
            account: result.rows[0]
        });
    } catch (error) {
        console.error('Error getting account:', error);
        res.status(500).json({ error: 'Server error' });
    }
};

// Обновление аккаунта
exports.updateAccount = async (req, res) => {
    const { id } = req.params;
    const { title, description, price, level, rank, inventory } = req.body;
    const user_id = req.user.id;

    try {
        const account = await db.query(
            'SELECT * FROM accounts WHERE id = $1',
            [id]
        );

        if (account.rows.length === 0) {
            return res.status(404).json({ error: 'Account not found' });
        }

        if (account.rows[0].seller_id !== user_id && req.user.role !== 'admin') {
            return res.status(403).json({ error: 'Permission denied' });
        }

        const result = await db.query(
            `UPDATE accounts 
             SET title = COALESCE($1, title),
                 description = COALESCE($2, description),
                 price = COALESCE($3, price),
                 level = COALESCE($4, level),
                 rank = COALESCE($5, rank),
                 inventory = COALESCE($6, inventory),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $7
             RETURNING *`,
            [title, description, price, level, rank, inventory, id]
        );

        res.json({
            success: true,
            message: 'Account updated',
            account: result.rows[0]
        });
    } catch (error) {
        console.error('Error updating account:', error);
        res.status(500).json({ error: 'Server error' });
    }
};

// Удаление аккаунта
exports.deleteAccount = async (req, res) => {
    const { id } = req.params;
    const user_id = req.user.id;

    try {
        const account = await db.query(
            'SELECT * FROM accounts WHERE id = $1',
            [id]
        );

        if (account.rows.length === 0) {
            return res.status(404).json({ error: 'Account not found' });
        }

        if (account.rows[0].seller_id !== user_id && req.user.role !== 'admin') {
            return res.status(403).json({ error: 'Permission denied' });
        }

        await db.query('DELETE FROM accounts WHERE id = $1', [id]);

        res.json({
            success: true,
            message: 'Account deleted'
        });
    } catch (error) {
        console.error('Error deleting account:', error);
        res.status(500).json({ error: 'Server error' });
    }
};

// Получение аккаунтов пользователя
exports.getUserAccounts = async (req, res) => {
    const user_id = req.user.id;

    try {
        const result = await db.query(
            `SELECT a.*, g.name as game_name
             FROM accounts a
             LEFT JOIN games g ON a.game_id = g.id
             WHERE a.seller_id = $1
             ORDER BY a.created_at DESC`,
            [user_id]
        );

        res.json({
            success: true,
            accounts: result.rows
        });
    } catch (error) {
        console.error('Error getting user accounts:', error);
        res.status(500).json({ error: 'Server error' });
    }
};