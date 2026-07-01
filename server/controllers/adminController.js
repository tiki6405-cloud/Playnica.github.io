const pool = require('../config/db');
exports.getDashboardStats = async (req, res) => {
    try {
        const stats = {};
        
        const usersResult = await pool.query('SELECT COUNT(*) as count FROM users');
        stats.totalUsers = parseInt(usersResult.rows[0].count);
        
        const ordersResult = await pool.query('SELECT COUNT(*) as count FROM orders');
        stats.totalOrders = parseInt(ordersResult.rows[0].count);
        
        const revenueResult = await pool.query(
            'SELECT COALESCE(SUM(price), 0) as revenue FROM orders WHERE status = $1',
            ['completed']
        );
        stats.revenue = parseFloat(revenueResult.rows[0].revenue);
        
        const commissionResult = await pool.query(
            'SELECT COALESCE(SUM(commission), 0) as commission FROM orders WHERE status = $1',
            ['completed']
        );
        stats.commission = parseFloat(commissionResult.rows[0].commission);
        
        const todayOrdersResult = await pool.query(
            'SELECT COUNT(*) as count FROM orders WHERE DATE(created_at) = CURRENT_DATE'
        );
        stats.todayOrders = parseInt(todayOrdersResult.rows[0].count);
        
        const pendingAccountsResult = await pool.query(
            'SELECT COUNT(*) as count FROM accounts WHERE status = $1',
            ['pending']
        );
        stats.pendingAccounts = parseInt(pendingAccountsResult.rows[0].count);
        
        res.json({ success: true, stats });
        
    } catch (error) {
        console.error('Ошибка получения статистики:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    }
};
exports.getUsers = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const offset = (page - 1) * limit;
        
        const usersResult = await pool.query(
            `SELECT id, username, email, role, balance, status, created_at
             FROM users
             ORDER BY created_at DESC
             LIMIT $1 OFFSET $2`,
            [limit, offset]
        );
        
        const countResult = await pool.query('SELECT COUNT(*) as total FROM users');
        
        res.json({
            success: true,
            users: usersResult.rows,
            total: parseInt(countResult.rows[0].total),
            page,
            totalPages: Math.ceil(parseInt(countResult.rows[0].total) / limit)
        });
        
    } catch (error) {
        console.error('Ошибка получения пользователей:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    }
};
exports.updateUser = async (req, res) => {
    try {
        const userId = req.params.id;
        const { role, balance, status } = req.body;
        
        await pool.query(
            'UPDATE users SET role = $1, balance = $2, status = $3 WHERE id = $4',
            [role, balance, status, userId]
        );
        
        res.json({ 
            success: true, 
            message: 'Пользователь обновлен' 
        });
        
    } catch (error) {
        console.error('Ошибка обновления пользователя:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    }
};
exports.toggleUserBlock = async (req, res) => {
    try {
        const userId = req.params.id;
        const { isBlocked, reason } = req.body;
        
        const userResult = await pool.query(
            'SELECT * FROM users WHERE id = $1',
            [userId]
        );
        
        if (userResult.rows.length === 0) {
            return res.status(404).json({ 
                success: false, 
                error: 'Пользователь не найден' 
            });
        }
        
        const user = userResult.rows[0];
        
        if (user.role === 'admin') {
            return res.status(400).json({ 
                success: false, 
                error: 'Нельзя блокировать администраторов' 
            });
        }
        
        const newStatus = isBlocked ? 'banned' : 'active';
        
        await pool.query(
            'UPDATE users SET status = $1 WHERE id = $2',
            [newStatus, userId]
        );
        
        res.json({
            success: true,
            message: isBlocked ? 'Пользователь заблокирован' : 'Пользователь разблокирован'
        });
        
    } catch (error) {
        console.error('Ошибка блокировки пользователя:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    }
};
exports.deleteUser = async (req, res) => {
    try {
        const userId = req.params.id;
        
        if (parseInt(userId) === parseInt(req.user.id)) {
            return res.status(400).json({ 
                success: false, 
                error: 'Нельзя удалить себя' 
            });
        }
        
        const userResult = await pool.query(
            'SELECT * FROM users WHERE id = $1',
            [userId]
        );
        
        if (userResult.rows.length === 0) {
            return res.status(404).json({ 
                success: false, 
                error: 'Пользователь не найден' 
            });
        }
        
        const user = userResult.rows[0];
        
        if (user.role === 'admin') {
            return res.status(400).json({ 
                success: false, 
                error: 'Нельзя удалить администратора' 
            });
        }
        
        await pool.query('DELETE FROM users WHERE id = $1', [userId]);
        
        res.json({ 
            success: true, 
            message: 'Пользователь удален' 
        });
        
    } catch (error) {
        console.error('Ошибка удаления пользователя:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    }
};
exports.getGames = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT g.*,
                   COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'approved') as approved_accounts,
                   COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'pending') as pending_accounts,
                   COUNT(DISTINCT o.id) as sales_count
            FROM games g
            LEFT JOIN accounts a ON g.id = a.game_id
            LEFT JOIN orders o ON a.id = o.account_id AND o.status = 'completed'
            GROUP BY g.id
            ORDER BY g.name`
        );
        
        res.json({ success: true, games: result.rows });
        
    } catch (error) {
        console.error('Ошибка получения игр:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    }
};
exports.createGame = async (req, res) => {
    try {
        const { name, description, category, image_url } = req.body;
        
        const result = await pool.query(
            `INSERT INTO games (name, description, category, image_url)
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [name, description, category, image_url]
        );
        
        res.json({
            success: true,
            message: 'Игра добавлена',
            gameId: result.rows[0].id
        });
        
    } catch (error) {
        console.error('Ошибка добавления игры:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    }
};
exports.updateGame = async (req, res) => {
    try {
        const gameId = req.params.id;
        const { name, description, category, image_url, is_active } = req.body;
        
        await pool.query(
            `UPDATE games 
             SET name = $1, description = $2, category = $3, 
                 image_url = $4, is_active = $5, updated_at = CURRENT_TIMESTAMP
             WHERE id = $6`,
            [name, description, category, image_url, is_active, gameId]
        );
        
        res.json({ 
            success: true, 
            message: 'Игра обновлена' 
        });
        
    } catch (error) {
        console.error('Ошибка обновления игры:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    }
};
exports.deleteGame = async (req, res) => {
    try {
        const gameId = req.params.id;
        
        const accountsResult = await pool.query(
            'SELECT COUNT(*) as count FROM accounts WHERE game_id = $1',
            [gameId]
        );
        
        if (parseInt(accountsResult.rows[0].count) > 0) {
            return res.status(400).json({
                success: false,
                error: 'Нельзя удалить игру, так как есть связанные аккаунты'
            });
        }
        
        await pool.query('DELETE FROM games WHERE id = $1', [gameId]);
        
        res.json({ 
            success: true, 
            message: 'Игра удалена' 
        });
        
    } catch (error) {
        console.error('Ошибка удаления игры:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    }
};
exports.getOrders = async (req, res) => {
    try {
        const { status, dateFrom, dateTo, game, page = 1, limit = 20 } = req.query;
        const offset = (page - 1) * limit;
        
        let query = `
            SELECT o.*, 
                   a.title as account_title,
                   g.name as game_name,
                   buyer.username as buyer_name,
                   seller.username as seller_name,
                   buyer.email as buyer_email,
                   seller.email as seller_email
            FROM orders o
            LEFT JOIN accounts a ON o.account_id = a.id
            LEFT JOIN games g ON a.game_id = g.id
            LEFT JOIN users buyer ON o.buyer_id = buyer.id
            LEFT JOIN users seller ON o.seller_id = seller.id
            WHERE 1=1
        `;
        
        const params = [];
        let paramIndex = 1;
        
        if (status && status !== 'all') {
            query += ` AND o.status = $${paramIndex}`;
            params.push(status);
            paramIndex++;
        }
        
        if (dateFrom) {
            query += ` AND DATE(o.created_at) >= $${paramIndex}`;
            params.push(dateFrom);
            paramIndex++;
        }
        
        if (dateTo) {
            query += ` AND DATE(o.created_at) <= $${paramIndex}`;
            params.push(dateTo);
            paramIndex++;
        }
        
        if (game && game !== 'all') {
            query += ` AND g.id = $${paramIndex}`;
            params.push(game);
            paramIndex++;
        }
        
        query += ` ORDER BY o.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        params.push(parseInt(limit), parseInt(offset));
        
        const ordersResult = await pool.query(query, params);
        
        const countResult = await pool.query('SELECT COUNT(*) as total FROM orders');
        
        res.json({
            success: true,
            orders: ordersResult.rows,
            total: parseInt(countResult.rows[0].total),
            page: parseInt(page),
            totalPages: Math.ceil(parseInt(countResult.rows[0].total) / limit)
        });
        
    } catch (error) {
        console.error('Ошибка получения заказов:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    }
};
exports.updateOrderStatus = async (req, res) => {
    try {
        const orderId = req.params.id;
        const { status } = req.body;
        
        const validStatuses = ['pending', 'processing', 'completed', 'cancelled', 'dispute'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ 
                success: false, 
                error: 'Неверный статус' 
            });
        }
        
        const orderResult = await pool.query(
            'SELECT * FROM orders WHERE id = $1',
            [orderId]
        );
        
        if (orderResult.rows.length === 0) {
            return res.status(404).json({ 
                success: false, 
                error: 'Заказ не найден' 
            });
        }
        
        const order = orderResult.rows[0];
        
        if (status === 'completed') {
            const sellerEarnings = order.price - order.commission;
            
            await pool.query(
                'UPDATE users SET balance = balance + $1 WHERE id = $2',
                [sellerEarnings, order.seller_id]
            );
            
            await pool.query(
                `UPDATE orders 
                 SET status = $1, completed_at = CURRENT_TIMESTAMP 
                 WHERE id = $2`,
                [status, orderId]
            );
        } else {
            await pool.query(
                'UPDATE orders SET status = $1 WHERE id = $2',
                [status, orderId]
            );
        }
        
        res.json({ 
            success: true, 
            message: 'Статус заказа обновлен' 
        });
        
    } catch (error) {
        console.error('Ошибка обновления статуса заказа:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    }
};
exports.getPendingAccounts = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT a.*, g.name as game_name, u.username as seller_name
             FROM accounts a
             LEFT JOIN games g ON a.game_id = g.id
             LEFT JOIN users u ON a.seller_id = u.id
             WHERE a.status = 'pending'
             ORDER BY a.created_at DESC`
        );
        
        res.json({ 
            success: true, 
            accounts: result.rows 
        });
        
    } catch (error) {
        console.error('Ошибка получения аккаунтов на модерацию:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    }
};
exports.approveAccount = async (req, res) => {
    try {
        const accountId = req.params.id;
        
        const result = await pool.query(
            'UPDATE accounts SET status = $1 WHERE id = $2 RETURNING id',
            ['approved', accountId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ 
                success: false, 
                error: 'Аккаунт не найден' 
            });
        }
        
        res.json({ 
            success: true, 
            message: 'Аккаунт одобрен' 
        });
        
    } catch (error) {
        console.error('Ошибка одобрения аккаунта:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    }
};
exports.rejectAccount = async (req, res) => {
    try {
        const accountId = req.params.id;
        const { reason } = req.body;
        
        const result = await pool.query(
            'UPDATE accounts SET status = $1 WHERE id = $2 RETURNING id',
            ['rejected', accountId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ 
                success: false, 
                error: 'Аккаунт не найден' 
            });
        }
        
        res.json({ 
            success: true, 
            message: 'Аккаунт отклонен' 
        });
        
    } catch (error) {
        console.error('Ошибка отклонения аккаунта:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    }
};
exports.getSettings = async (req, res) => {
    try {
        const result = await pool.query('SELECT key, value FROM system_settings');
        
        const settings = {};
        result.rows.forEach(row => {
            settings[row.key] = row.value;
        });
        
        res.json({ 
            success: true, 
            settings 
        });
        
    } catch (error) {
        console.error('Ошибка получения настроек:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    }
};
exports.saveSettings = async (req, res) => {
    const client = await pool.connect();
    try {
        const settings = req.body;
        
        await client.query('BEGIN');
        
        for (const [key, value] of Object.entries(settings)) {
            await client.query(
                `INSERT INTO system_settings (key, value, updated_at)
                 VALUES ($1, $2, CURRENT_TIMESTAMP)
                 ON CONFLICT (key) 
                 DO UPDATE SET value = $2, updated_at = CURRENT_TIMESTAMP`,
                [key, String(value)]
            );
        }
        
        await client.query('COMMIT');
        
        res.json({ 
            success: true, 
            message: 'Настройки сохранены' 
        });
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Ошибка сохранения настроек:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка сервера' 
        });
    } finally {
        client.release();
    }
};