const { Pool } = require('pg');
const bcrypt = require('bcrypt');
require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'playnica',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres123',
});

async function initDatabase() {
    const client = await pool.connect();
    
    try {
        console.log('🚀 Начинаем инициализацию базы данных...');
        
        await client.query('BEGIN');

        // ============================================
        // 1. Таблица пользователей
        // ============================================
        await client.query(`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                username VARCHAR(50) UNIQUE NOT NULL,
                email VARCHAR(100) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('user', 'seller', 'moderator', 'admin')),
                balance DECIMAL(10,2) DEFAULT 0.0,
                rating DECIMAL(3,2) DEFAULT 5.0,
                status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'banned', 'pending')),
                total_deals INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✓ Таблица users создана');

        // ============================================
        // 2. Таблица игр
        // ============================================
        await client.query(`
            CREATE TABLE IF NOT EXISTS games (
                id SERIAL PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                description TEXT,
                category VARCHAR(50),
                image_url TEXT,
                is_active BOOLEAN DEFAULT true,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✓ Таблица games создана');

        // ============================================
        // 3. Таблица аккаунтов
        // ============================================
        await client.query(`
            CREATE TABLE IF NOT EXISTS accounts (
                id SERIAL PRIMARY KEY,
                game_id INTEGER REFERENCES games(id) ON DELETE SET NULL,
                seller_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                title VARCHAR(200) NOT NULL,
                description TEXT,
                price DECIMAL(10,2) NOT NULL,
                level VARCHAR(50),
                rank VARCHAR(50),
                login VARCHAR(100),
                password VARCHAR(255),
                email VARCHAR(100),
                twofa TEXT,
                inventory JSONB,
                status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'sold')),
                views INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✓ Таблица accounts создана');

        // ============================================
        // 4. Таблица заказов
        // ============================================
        await client.query(`
            CREATE TABLE IF NOT EXISTS orders (
                id SERIAL PRIMARY KEY,
                account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
                buyer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                seller_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                price DECIMAL(10,2) NOT NULL,
                commission DECIMAL(10,2) DEFAULT 0,
                status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'cancelled', 'dispute')),
                payment_method VARCHAR(50),
                transaction_id VARCHAR(100) UNIQUE,
                credentials JSONB,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                completed_at TIMESTAMP
            )
        `);
        console.log('✓ Таблица orders создана');

        // ============================================
        // 5. Таблица отзывов
        // ============================================
        await client.query(`
            CREATE TABLE IF NOT EXISTS reviews (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                author_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                rating INTEGER CHECK (rating >= 1 AND rating <= 5),
                title TEXT,
                content TEXT,
                order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✓ Таблица reviews создана');

        // ============================================
        // 6. Таблица транзакций
        // ============================================
        await client.query(`
            CREATE TABLE IF NOT EXISTS transactions (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
                amount DECIMAL(10,2) NOT NULL,
                type VARCHAR(20) CHECK (type IN ('deposit', 'withdrawal', 'purchase', 'sale')),
                status VARCHAR(20) DEFAULT 'completed' CHECK (status IN ('completed', 'pending', 'failed', 'cancelled')),
                payment_method VARCHAR(50),
                transaction_id VARCHAR(100) UNIQUE,
                details JSONB,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✓ Таблица transactions создана');

        // ============================================
        // 7. Таблица баннеров
        // ============================================
        await client.query(`
            CREATE TABLE IF NOT EXISTS banners (
                id SERIAL PRIMARY KEY,
                title VARCHAR(200) NOT NULL,
                description TEXT,
                image_url TEXT NOT NULL,
                link_url TEXT,
                position VARCHAR(20) DEFAULT 'top',
                is_active BOOLEAN DEFAULT true,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✓ Таблица banners создана');

        // ============================================
        // 8. Таблица логов администратора
        // ============================================
        await client.query(`
            CREATE TABLE IF NOT EXISTS admin_logs (
                id SERIAL PRIMARY KEY,
                admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                action VARCHAR(50) NOT NULL,
                details JSONB,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✓ Таблица admin_logs создана');

        // ============================================
        // 9. Таблица настроек системы
        // ============================================
        await client.query(`
            CREATE TABLE IF NOT EXISTS system_settings (
                key VARCHAR(50) PRIMARY KEY,
                value TEXT,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✓ Таблица system_settings создана');

        // ============================================
        // 10. Таблица чатов поддержки
        // ============================================
        await client.query(`
            CREATE TABLE IF NOT EXISTS support_chats (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                status VARCHAR(20) DEFAULT 'open' CHECK (status IN ('open', 'closed')),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✓ Таблица support_chats создана');

        // ============================================
        // 11. Таблица сообщений поддержки
        // ============================================
        await client.query(`
            CREATE TABLE IF NOT EXISTS support_messages (
                id SERIAL PRIMARY KEY,
                chat_id INTEGER REFERENCES support_chats(id) ON DELETE CASCADE,
                sender_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                message TEXT NOT NULL,
                attachments JSONB,
                is_read BOOLEAN DEFAULT false,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✓ Таблица support_messages создана');

        // ============================================
        // 12. Таблица уведомлений
        // ============================================
        await client.query(`
            CREATE TABLE IF NOT EXISTS notifications (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                type VARCHAR(50) NOT NULL,
                title VARCHAR(200) NOT NULL,
                message TEXT NOT NULL,
                data JSONB,
                is_read BOOLEAN DEFAULT false,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✓ Таблица notifications создана');

        // ============================================
        // Создание индексов для оптимизации
        // ============================================
        console.log('📊 Создание индексов...');
        
        await client.query(`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_users_role ON users(role)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_users_status ON users(status)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_accounts_game_id ON accounts(game_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_accounts_seller_id ON accounts(seller_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_accounts_status ON accounts(status)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_orders_buyer_id ON orders(buyer_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_orders_seller_id ON orders(seller_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions(user_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read)`);
        
        console.log('✓ Индексы созданы');

        // ============================================
        // Создание триггера для обновления updated_at
        // ============================================
        await client.query(`
            CREATE OR REPLACE FUNCTION update_updated_at_column()
            RETURNS TRIGGER AS $$
            BEGIN
                NEW.updated_at = CURRENT_TIMESTAMP;
                RETURN NEW;
            END;
            $$ language 'plpgsql'
        `);

        // Применяем триггер к таблицам
        const tablesWithUpdatedAt = ['users', 'games', 'accounts', 'banners', 'support_chats'];
        for (const table of tablesWithUpdatedAt) {
            await client.query(`
                DROP TRIGGER IF EXISTS update_${table}_updated_at ON ${table};
                CREATE TRIGGER update_${table}_updated_at
                    BEFORE UPDATE ON ${table}
                    FOR EACH ROW
                    EXECUTE FUNCTION update_updated_at_column();
            `);
        }
        console.log('✓ Триггеры созданы');

        // ============================================
        // Создание администратора
        // ============================================
        const adminCheck = await client.query(
            'SELECT id FROM users WHERE email = $1',
            ['admin@playnica.com']
        );

        if (adminCheck.rows.length === 0) {
            const adminPassword = 'admin123';
            const hashedPassword = await bcrypt.hash(adminPassword, 10);
            
            await client.query(
                `INSERT INTO users (username, email, password_hash, role, balance) 
                 VALUES ($1, $2, $3, $4, $5)`,
                ['admin', 'admin@playnica.com', hashedPassword, 'admin', 1000.00]
            );
            console.log('✓ Администратор создан: admin@playnica.com / admin123');
        }

        // ============================================
        // Создание демо-пользователя
        // ============================================
        const demoCheck = await client.query(
            'SELECT id FROM users WHERE email = $1',
            ['demo@example.com']
        );

        if (demoCheck.rows.length === 0) {
            const demoPassword = 'password123';
            const hashedPassword = await bcrypt.hash(demoPassword, 10);
            
            await client.query(
                `INSERT INTO users (username, email, password_hash, balance) 
                 VALUES ($1, $2, $3, $4)`,
                ['demo', 'demo@example.com', hashedPassword, 50.00]
            );
            console.log('✓ Демо пользователь создан: demo@example.com / password123');
        }

        // ============================================
        // Добавление демо-игр
        // ============================================
        const gamesCheck = await client.query('SELECT COUNT(*) as count FROM games');
        
        if (parseInt(gamesCheck.rows[0].count) === 0) {
            const games = [
                ['VALORANT', 'Тактический шутер от Riot Games', 'shooter', '/images/valorant.webp'],
                ['Counter-Strike 2', 'Легендарный командный шутер', 'shooter', '/images/Counter-Strike.jpg'],
                ['Dota 2', 'MOBA игра от Valve', 'moba', '/images/Dota 2.webp'],
                ['Genshin Impact', 'Action RPG с открытым миром', 'rpg', '/images/genshin impact.jpg'],
                ['World of Tanks', 'Танковый симулятор', 'simulator', '/images/world of tanks.jpg']
            ];
            
            for (const game of games) {
                await client.query(
                    'INSERT INTO games (name, description, category, image_url) VALUES ($1, $2, $3, $4)',
                    game
                );
            }
            console.log('✓ Демо игры добавлены');
        }

        // ============================================
        // Добавление демо-аккаунтов
        // ============================================
        const accountsCheck = await client.query('SELECT COUNT(*) as count FROM accounts');
        
        if (parseInt(accountsCheck.rows[0].count) === 0) {
            const gamesResult = await client.query('SELECT id, name FROM games');
            const usersResult = await client.query('SELECT id FROM users WHERE username = $1', ['demo']);
            
            const sellerId = usersResult.rows[0]?.id || 1;
            
            const demoAccounts = [
                [gamesResult.rows.find(g => g.name === 'VALORANT')?.id, sellerId, 'Аккаунт VALORANT Radiant', 'Ранг Radiant, 350+ скинов, все агенты', 1200, '150', 'Radiant', 'demo_valorant', 'pass123', null, null, '{"skins": 356, "agents": "all"}', 'approved'],
                [gamesResult.rows.find(g => g.name === 'Counter-Strike 2')?.id, sellerId, 'Аккаунт CS2 Global Elite', 'Global Elite с ножами и 25 скинами', 750, '40', 'Global Elite', 'demo_cs2', 'pass123', null, null, '{"knife": "Butterfly", "skins": 25}', 'approved'],
                [gamesResult.rows.find(g => g.name === 'Dota 2')?.id, sellerId, 'Аккаунт Dota 2 Immortal', 'Immortal 5000+ MMR, 300+ предметов', 6000, '100', 'Immortal', 'demo_dota2', 'pass123', null, null, '{"mmr": 5200, "items": 312}', 'approved'],
                [gamesResult.rows.find(g => g.name === 'Genshin Impact')?.id, sellerId, 'Аккаунт Genshin AR 55', 'AR 55, 15 легендарных персонажей', 1500, '55', 'AR 55', 'demo_genshin', 'pass123', null, null, '{"characters": 15, "weapons": 8}', 'approved'],
                [gamesResult.rows.find(g => g.name === 'World of Tanks')?.id, sellerId, 'Аккаунт WoT с премиум танками', '50+ премиум танков, 25к золота', 4500, '15', null, 'demo_wot', 'pass123', null, null, '{"premium_tanks": 54, "gold": 25000}', 'approved']
            ];
            
            for (const account of demoAccounts) {
                await client.query(
                    `INSERT INTO accounts (game_id, seller_id, title, description, price, level, rank, login, password, email, twofa, inventory, status)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
                    account
                );
            }
            console.log('✓ Демо аккаунты добавлены');
        }

        // ============================================
        // Добавление настроек по умолчанию
        // ============================================
        const defaultSettings = [
            ['siteTitle', 'Playnica'],
            ['siteDescription', 'Платформа для покупки и продажи игровых аккаунтов'],
            ['commissionRate', '10'],
            ['minWithdrawAmount', '10'],
            ['supportEmail', 'support@playnica.com'],
            ['supportPhone', '+7 (999) 123-45-67'],
            ['socialTelegram', 'https://t.me/playnica'],
            ['socialVK', 'https://vk.com/playnica'],
            ['socialDiscord', 'https://discord.gg/playnica']
        ];

        for (const [key, value] of defaultSettings) {
            await client.query(
                `INSERT INTO system_settings (key, value) 
                 VALUES ($1, $2) 
                 ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
                [key, value]
            );
        }
        console.log('✓ Настройки по умолчанию добавлены');

        // ============================================
        // Добавление демо-баннеров
        // ============================================
        const bannersCheck = await client.query('SELECT COUNT(*) as count FROM banners');
        
        if (parseInt(bannersCheck.rows[0].count) === 0) {
            const banners = [
                ['Распродажа аккаунтов', 'Скидка 20% на все аккаунты CS2', '/images/banner1.jpg', '/catalog.html', 'top', true],
                ['Новые поступления', 'Свежие аккаунты VALORANT', '/images/banner2.jpg', '/catalog.html?game=valorant', 'top', true]
            ];
            
            for (const banner of banners) {
                await client.query(
                    `INSERT INTO banners (title, description, image_url, link_url, position, is_active)
                     VALUES ($1, $2, $3, $4, $5, $6)`,
                    banner
                );
            }
            console.log('✓ Демо баннеры добавлены');
        }

        await client.query('COMMIT');
        
        console.log('\n✅ База данных успешно инициализирована!');
        console.log('\n📋 Данные для входа:');
        console.log('   👑 Администратор: admin@playnica.com / admin123');
        console.log('   👤 Демо пользователь: demo@example.com / password123');
        console.log('\n🎮 Игры добавлены: VALORANT, CS2, Dota 2, Genshin Impact, World of Tanks');
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('❌ Ошибка инициализации базы данных:', error);
        throw error;
    } finally {
        client.release();
        await pool.end();
    }
}

// Запуск инициализации
initDatabase().catch(console.error);

module.exports = { initDatabase };