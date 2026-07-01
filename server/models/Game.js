// server/models/Game.js
const pool = require('../config/db');

class Game {
    static async findAll(activeOnly = true) {
        const query = activeOnly 
            ? 'SELECT * FROM games WHERE is_active = true ORDER BY name'
            : 'SELECT * FROM games ORDER BY name';
        const result = await pool.query(query);
        return result.rows;
    }

    static async findById(id) {
        const result = await pool.query('SELECT * FROM games WHERE id = $1', [id]);
        return result.rows[0];
    }

    static async create(gameData) {
        const { name, description, category, image_url } = gameData;
        const result = await pool.query(
            `INSERT INTO games (name, description, category, image_url)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [name, description, category, image_url]
        );
        return result.rows[0];
    }

    static async update(id, gameData) {
        const { name, description, category, image_url, is_active } = gameData;
        const result = await pool.query(
            `UPDATE games 
             SET name = $1, description = $2, category = $3, 
                 image_url = $4, is_active = $5, updated_at = CURRENT_TIMESTAMP
             WHERE id = $6
             RETURNING *`,
            [name, description, category, image_url, is_active, id]
        );
        return result.rows[0];
    }

    static async delete(id) {
        const result = await pool.query('DELETE FROM games WHERE id = $1 RETURNING id', [id]);
        return result.rows[0];
    }
}

module.exports = Game;