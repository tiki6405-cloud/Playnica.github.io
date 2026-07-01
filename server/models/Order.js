// server/models/Order.js
const pool = require('../config/db');

class Order {
    static async findByUser(userId) {
        const result = await pool.query(
            `SELECT o.*,
                   a.title as account_title,
                   g.name as game_name,
                   buyer.username as buyer_name,
                   seller.username as seller_name
            FROM orders o
            LEFT JOIN accounts a ON o.account_id = a.id
            LEFT JOIN games g ON a.game_id = g.id
            LEFT JOIN users buyer ON o.buyer_id = buyer.id
            LEFT JOIN users seller ON o.seller_id = seller.id
            WHERE o.buyer_id = $1 OR o.seller_id = $1
            ORDER BY o.created_at DESC`,
            [userId]
        );
        return result.rows;
    }

    static async findById(id) {
        const result = await pool.query(
            `SELECT o.*,
                   a.title as account_title,
                   g.name as game_name,
                   buyer.username as buyer_name,
                   seller.username as seller_name
            FROM orders o
            LEFT JOIN accounts a ON o.account_id = a.id
            LEFT JOIN games g ON a.game_id = g.id
            LEFT JOIN users buyer ON o.buyer_id = buyer.id
            LEFT JOIN users seller ON o.seller_id = seller.id
            WHERE o.id = $1`,
            [id]
        );
        return result.rows[0];
    }

    static async create(orderData) {
        const { account_id, buyer_id, seller_id, price, commission } = orderData;
        const result = await pool.query(
            `INSERT INTO orders (account_id, buyer_id, seller_id, price, commission, status)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [account_id, buyer_id, seller_id, price, commission, 'pending']
        );
        return result.rows[0];
    }

    static async updateStatus(id, status) {
        const completedAt = status === 'completed' ? 'CURRENT_TIMESTAMP' : null;
        const result = await pool.query(
            `UPDATE orders 
             SET status = $1, completed_at = ${completedAt}
             WHERE id = $2
             RETURNING *`,
            [status, id]
        );
        return result.rows[0];
    }
}

module.exports = Order;