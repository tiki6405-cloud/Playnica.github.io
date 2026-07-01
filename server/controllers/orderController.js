// server/controllers/orderController.js
const db = require('../config/db');

// Создание заказа (покупка аккаунта)
exports.createOrder = async (req, res) => {
    const { account_id } = req.body;
    const buyer_id = req.user.id;
    const client = await db.connect();

    try {
        await client.query('BEGIN');

        // Получаем информацию об аккаунте
        const accountResult = await client.query(
            `SELECT a.*, u.username as seller_name 
             FROM accounts a 
             LEFT JOIN users u ON a.seller_id = u.id 
             WHERE a.id = $1 AND a.status = 'approved'`,
            [account_id]
        );

        if (accountResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Account not found or not available' });
        }

        const account = accountResult.rows[0];

        // Проверяем, не покупает ли пользователь свой собственный аккаунт
        if (account.seller_id === buyer_id) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Cannot buy your own account' });
        }

        // Проверяем баланс покупателя
        const buyerResult = await client.query(
            'SELECT balance FROM users WHERE id = $1',
            [buyer_id]
        );

        const buyerBalance = parseFloat(buyerResult.rows[0].balance);
        const price = parseFloat(account.price);
        const commission = price * 0.1; // 10% комиссия
        const sellerEarnings = price - commission;

        if (buyerBalance < price) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Insufficient balance' });
        }

        // Списываем деньги с покупателя
        await client.query(
            'UPDATE users SET balance = balance - $1 WHERE id = $2',
            [price, buyer_id]
        );

        // Создаем заказ
        const transactionId = 'ORD_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        
        const orderResult = await client.query(
            `INSERT INTO orders (account_id, buyer_id, seller_id, price, commission, status, transaction_id, credentials)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [account_id, buyer_id, account.seller_id, price, commission, 'pending', transactionId, 
             JSON.stringify({ login: account.login, password: account.password, email: account.email })]
        );

        const order = orderResult.rows[0];

        // Создаем транзакцию для покупателя
        await client.query(
            `INSERT INTO transactions (user_id, order_id, amount, type, status, transaction_id, details)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [buyer_id, order.id, -price, 'purchase', 'completed', transactionId, 
             JSON.stringify({ account_title: account.title, game: account.game_name })]
        );

        // Меняем статус аккаунта
        await client.query(
            'UPDATE accounts SET status = $1 WHERE id = $2',
            ['sold', account_id]
        );

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'Purchase successful',
            order: {
                id: order.id,
                account_title: account.title,
                game_name: account.game_name,
                price: price,
                commission: commission,
                status: order.status,
                credentials: order.credentials,
                created_at: order.created_at
            }
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error creating order:', error);
        res.status(500).json({ error: 'Server error' });
    } finally {
        client.release();
    }
};

// Подтверждение получения аккаунта (завершение заказа)
exports.completeOrder = async (req, res) => {
    const { id } = req.params;
    const user_id = req.user.id;
    const client = await db.connect();

    try {
        await client.query('BEGIN');

        const orderResult = await client.query(
            'SELECT * FROM orders WHERE id = $1 AND buyer_id = $2',
            [id, user_id]
        );

        if (orderResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Order not found' });
        }

        const order = orderResult.rows[0];

        if (order.status !== 'pending') {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Order cannot be completed' });
        }

        // Начисляем деньги продавцу
        const sellerEarnings = order.price - order.commission;
        await client.query(
            'UPDATE users SET balance = balance + $1, total_deals = total_deals + 1 WHERE id = $2',
            [sellerEarnings, order.seller_id]
        );

        // Обновляем статус заказа
        await client.query(
            `UPDATE orders 
             SET status = 'completed', completed_at = CURRENT_TIMESTAMP 
             WHERE id = $1`,
            [id]
        );

        // Создаем транзакцию для продавца
        await client.query(
            `INSERT INTO transactions (user_id, order_id, amount, type, status, transaction_id)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [order.seller_id, order.id, sellerEarnings, 'sale', 'completed', order.transaction_id]
        );

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'Order completed successfully'
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error completing order:', error);
        res.status(500).json({ error: 'Server error' });
    } finally {
        client.release();
    }
};

// Получение заказов пользователя
exports.getUserOrders = async (req, res) => {
    const user_id = req.user.id;
    const { type = 'all', status, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    try {
        let query = `
            SELECT o.*, 
                   a.title as account_title,
                   a.login, a.password,
                   g.name as game_name,
                   buyer.username as buyer_name,
                   seller.username as seller_name
            FROM orders o
            LEFT JOIN accounts a ON o.account_id = a.id
            LEFT JOIN games g ON a.game_id = g.id
            LEFT JOIN users buyer ON o.buyer_id = buyer.id
            LEFT JOIN users seller ON o.seller_id = seller.id
            WHERE 1=1
        `;
        const params = [];
        let paramIndex = 1;

        if (type === 'purchases') {
            query += ` AND o.buyer_id = $${paramIndex}`;
            params.push(user_id);
            paramIndex++;
        } else if (type === 'sales') {
            query += ` AND o.seller_id = $${paramIndex}`;
            params.push(user_id);
            paramIndex++;
        } else {
            query += ` AND (o.buyer_id = $${paramIndex} OR o.seller_id = $${paramIndex})`;
            params.push(user_id);
            paramIndex++;
        }

        if (status) {
            query += ` AND o.status = $${paramIndex}`;
            params.push(status);
            paramIndex++;
        }

        query += ` ORDER BY o.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        params.push(limit, offset);

        const result = await db.query(query, params);

        // Получаем общее количество
        let countQuery = `
            SELECT COUNT(*) as total FROM orders 
            WHERE buyer_id = $1 OR seller_id = $1
        `;
        const countResult = await db.query(countQuery, [user_id]);

        res.json({
            success: true,
            orders: result.rows,
            total: parseInt(countResult.rows[0].total),
            page: parseInt(page),
            totalPages: Math.ceil(parseInt(countResult.rows[0].total) / limit)
        });
    } catch (error) {
        console.error('Error getting orders:', error);
        res.status(500).json({ error: 'Server error' });
    }
};

// Получение деталей заказа
exports.getOrderDetails = async (req, res) => {
    const { id } = req.params;
    const user_id = req.user.id;

    try {
        const result = await db.query(
            `SELECT o.*, 
                    a.title as account_title,
                    a.login, a.password, a.email,
                    g.name as game_name,
                    buyer.username as buyer_name,
                    buyer.email as buyer_email,
                    seller.username as seller_name,
                    seller.email as seller_email
             FROM orders o
             LEFT JOIN accounts a ON o.account_id = a.id
             LEFT JOIN games g ON a.game_id = g.id
             LEFT JOIN users buyer ON o.buyer_id = buyer.id
             LEFT JOIN users seller ON o.seller_id = seller.id
             WHERE o.id = $1 AND (o.buyer_id = $2 OR o.seller_id = $2)`,
            [id, user_id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Order not found' });
        }

        res.json({
            success: true,
            order: result.rows[0]
        });
    } catch (error) {
        console.error('Error getting order details:', error);
        res.status(500).json({ error: 'Server error' });
    }
};

// Отмена заказа
exports.cancelOrder = async (req, res) => {
    const { id } = req.params;
    const user_id = req.user.id;
    const client = await db.connect();

    try {
        await client.query('BEGIN');

        const orderResult = await client.query(
            'SELECT * FROM orders WHERE id = $1 AND buyer_id = $2',
            [id, user_id]
        );

        if (orderResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Order not found' });
        }

        const order = orderResult.rows[0];

        if (order.status !== 'pending') {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Order cannot be cancelled' });
        }

        // Возвращаем деньги покупателю
        await client.query(
            'UPDATE users SET balance = balance + $1 WHERE id = $2',
            [order.price, order.buyer_id]
        );

        // Обновляем статус заказа
        await client.query(
            'UPDATE orders SET status = $1 WHERE id = $2',
            ['cancelled', id]
        );

        // Возвращаем аккаунт в продажу
        await client.query(
            'UPDATE accounts SET status = $1 WHERE id = $2',
            ['approved', order.account_id]
        );

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'Order cancelled successfully'
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error cancelling order:', error);
        res.status(500).json({ error: 'Server error' });
    } finally {
        client.release();
    }
};