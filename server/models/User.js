// server/models/User.js
const pool = require('../config/db');
const bcrypt = require('bcrypt');

class User {
    static async findByEmail(email) {
        const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        return result.rows[0];
    }

    static async findById(id) {
        const result = await pool.query(
            'SELECT id, username, email, role, balance, rating, created_at FROM users WHERE id = $1', 
            [id]
        );
        return result.rows[0];
    }

    static async create(userData) {
        const { username, email, password } = userData;
        const hashedPassword = await bcrypt.hash(password, 10);
        const result = await pool.query(
            `INSERT INTO users (username, email, password_hash, balance) 
             VALUES ($1, $2, $3, $4) 
             RETURNING id, username, email, role, balance`,
            [username, email, hashedPassword, 10.00]
        );
        return result.rows[0];
    }

    static async updateBalance(userId, newBalance) {
        const result = await pool.query(
            'UPDATE users SET balance = $1 WHERE id = $2 RETURNING balance',
            [newBalance, userId]
        );
        return result.rows[0];
    }

    static async updateProfile(userId, data) {
        const { username, email } = data;
        const result = await pool.query(
            'UPDATE users SET username = $1, email = $2 WHERE id = $3 RETURNING id, username, email',
            [username, email, userId]
        );
        return result.rows[0];
    }
}

module.exports = User;