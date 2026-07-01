// server/models/Account.js
const pool = require('../config/db');

class Account {
    static async findAll(status = 'approved') {
        const result = await pool.query(
            `SELECT a.*, g.name as game_name, u.username as seller_name
             FROM accounts a 
             LEFT JOIN games g ON a.game_id = g.id 
             LEFT JOIN users u ON a.seller_id = u.id
             WHERE a.status = $1
             ORDER BY a.created_at DESC`,
            [status]
        );
        return result.rows;
    }

    static async findById(id) {
        const result = await pool.query(
            `SELECT a.*, g.name as game_name, u.username as seller_name
             FROM accounts a
             LEFT JOIN games g ON a.game_id = g.id
             LEFT JOIN users u ON a.seller_id = u.id
             WHERE a.id = $1`,
            [id]
        );
        return result.rows[0];
    }

    static async create(accountData) {
        const { game_id, seller_id, title, description, price, level, rank, inventory } = accountData;
        const result = await pool.query(
            `INSERT INTO accounts (game_id, seller_id, title, description, price, level, rank, inventory, status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending')
             RETURNING *`,
            [game_id, seller_id, title, description, price, level, rank, inventory]
        );
        return result.rows[0];
    }

    static async updateStatus(id, status) {
        const result = await pool.query(
            'UPDATE accounts SET status = $1 WHERE id = $2 RETURNING *',
            [status, id]
        );
        return result.rows[0];
    }

    static async incrementViews(id) {
        await pool.query('UPDATE accounts SET views = views + 1 WHERE id = $1', [id]);
    }
}

module.exports = Account;