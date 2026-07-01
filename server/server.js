// server/server.js
const express = require('express');
const path = require('path');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Stripe = require('stripe');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Инициализация Stripe
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_51QzpfyRqn9FQc2CnH4l1bD2BZVv0wVwM3XdRcLZ5kUcM6Z5KvVnD8Z5LmK3JxQ2W5FbN8Y');

// Подключение к БД
const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'playnica',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres123',
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../public')));

// JWT секрет
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this';

// Middleware для аутентификации
const authMiddleware = async (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ error: 'No token provided' });
    }
    
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ error: 'Invalid token' });
    }
};

// ==================== API МАРШРУТЫ ====================

// Регистрация
app.post('/api/auth/register', async (req, res) => {
    const { username, email, password } = req.body;
    
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        
        const result = await pool.query(
            `INSERT INTO users (username, email, password_hash, balance) 
             VALUES ($1, $2, $3, $4) 
             RETURNING id, username, email, role, balance`,
            [username, email, hashedPassword, 0]
        );
        
        const user = result.rows[0];
        const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET);
        
        res.json({
            success: true,
            user,
            token
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(400).json({ success: false, error: error.message });
    }
});

// Вход
app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    
    try {
        const result = await pool.query(
            'SELECT * FROM users WHERE email = $1',
            [email]
        );
        
        if (result.rows.length === 0) {
            return res.status(401).json({ success: false, error: 'Invalid credentials' });
        }
        
        const user = result.rows[0];
        const validPassword = await bcrypt.compare(password, user.password_hash);
        
        if (!validPassword) {
            return res.status(401).json({ success: false, error: 'Invalid credentials' });
        }
        
        const token = jwt.sign({ 
            id: user.id, 
            username: user.username, 
            role: user.role 
        }, JWT_SECRET);
        
        res.json({
            success: true,
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
                role: user.role,
                balance: parseFloat(user.balance)
            },
            token
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

// Получение списка игр
app.get('/api/games', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM games WHERE is_active = true ORDER BY name'
        );
        res.json({ success: true, games: result.rows });
    } catch (error) {
        console.error('Error getting games:', error);
        res.json({ success: true, games: [] });
    }
});

// Получение списка аккаунтов
app.get('/api/accounts', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT a.*, g.name as game_name, u.username as seller_name
             FROM accounts a
             LEFT JOIN games g ON a.game_id = g.id
             LEFT JOIN users u ON a.seller_id = u.id
             WHERE a.status = 'approved'
             ORDER BY a.created_at DESC`
        );
        
        const accounts = result.rows.map(acc => ({
            ...acc,
            price: parseFloat(acc.price),
            inventory: acc.inventory ? JSON.parse(acc.inventory) : null
        }));
        
        res.json({ success: true, accounts });
    } catch (error) {
        console.error('Error getting accounts:', error);
        res.json({ success: true, accounts: [] });
    }
});

// Получение профиля пользователя
app.get('/api/user', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT id, username, email, role, balance, rating, created_at FROM users WHERE id = $1',
            [req.user.id]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        res.json({
            success: true,
            user: {
                ...result.rows[0],
                balance: parseFloat(result.rows[0].balance),
                rating: parseFloat(result.rows[0].rating)
            }
        });
    } catch (error) {
        console.error('Error getting profile:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Получение заказов пользователя
app.get('/api/orders', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT o.*, 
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
             WHERE o.buyer_id = $1 OR o.seller_id = $1
             ORDER BY o.created_at DESC`,
            [req.user.id]
        );
        
        const orders = result.rows.map(order => ({
            ...order,
            price: parseFloat(order.price),
            commission: parseFloat(order.commission),
            credentials: order.credentials ? JSON.parse(order.credentials) : null
        }));
        
        res.json({ success: true, orders });
    } catch (error) {
        console.error('Error getting orders:', error);
        res.json({ success: true, orders: [] });
    }
});

// СОЗДАНИЕ ЗАКАЗА И ОПЛАТА ЧЕРЕЗ STRIPE
app.post('/api/create-order', authMiddleware, async (req, res) => {
    const { accountId } = req.body;
    const buyerId = req.user.id;
    
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        // Получаем информацию об аккаунте
        const accountResult = await client.query(
            `SELECT a.*, g.name as game_name, u.username as seller_name, u.email as seller_email
             FROM accounts a
             LEFT JOIN games g ON a.game_id = g.id
             LEFT JOIN users u ON a.seller_id = u.id
             WHERE a.id = $1 AND a.status = 'approved'`,
            [accountId]
        );
        
        if (accountResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Аккаунт не найден или недоступен' });
        }
        
        const account = accountResult.rows[0];
        
        // Проверяем, что пользователь не покупает свой аккаунт
        if (account.seller_id === buyerId) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Нельзя купить свой собственный аккаунт' });
        }
        
        const price = parseFloat(account.price);
        const commission = price * 0.1;
        
        // Создаем заказ
        const orderResult = await client.query(
            `INSERT INTO orders (account_id, buyer_id, seller_id, price, commission, status, transaction_id)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *`,
            [accountId, buyerId, account.seller_id, price, commission, 'pending', 'ORD_' + Date.now()]
        );
        
        const order = orderResult.rows[0];
        
        // Создаем Stripe checkout сессию
        const session = await stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            mode: 'payment',
            success_url: `http://localhost:${PORT}/profile.html?payment_success=true&order_id=${order.id}`,
            cancel_url: `http://localhost:${PORT}/catalog.html?payment_cancelled=true`,
            line_items: [
                {
                    price_data: {
                        currency: 'usd',
                        product_data: {
                            name: account.title,
                            description: `${account.game_name} - Игровой аккаунт`,
                        },
                        unit_amount: Math.round(price * 100),
                    },
                    quantity: 1,
                },
            ],
            metadata: {
                order_id: order.id,
                account_id: accountId,
                buyer_id: buyerId,
                seller_id: account.seller_id
            }
        });
        
        await client.query('COMMIT');
        
        res.json({
            success: true,
            order: order,
            paymentUrl: session.url
        });
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error creating order:', error);
        res.status(500).json({ error: 'Ошибка создания заказа' });
    } finally {
        client.release();
    }
});

// Webhook для Stripe (обработка успешной оплаты)
app.post('/api/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || 'whsec_test_webhook_secret';
    
    let event;
    
    try {
        event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err) {
        console.log(`Webhook Error: ${err.message}`);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }
    
    // Обработка успешной оплаты
    if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        const orderId = session.metadata.order_id;
        
        const client = await pool.connect();
        
        try {
            await client.query('BEGIN');
            
            // Получаем заказ
            const orderResult = await client.query(
                'SELECT * FROM orders WHERE id = $1',
                [orderId]
            );
            
            if (orderResult.rows.length === 0) {
                throw new Error('Order not found');
            }
            
            const order = orderResult.rows[0];
            
            // Получаем аккаунт
            const accountResult = await client.query(
                'SELECT * FROM accounts WHERE id = $1',
                [order.account_id]
            );
            
            const account = accountResult.rows[0];
            
            // Обновляем статус заказа на completed
            await client.query(
                `UPDATE orders 
                 SET status = 'completed', completed_at = CURRENT_TIMESTAMP,
                     credentials = $1
                 WHERE id = $2`,
                [JSON.stringify({
                    login: account.login,
                    password: account.password,
                    email: account.email,
                    game: account.game_name
                }), orderId]
            );
            
            // Обновляем статус аккаунта на sold
            await client.query(
                'UPDATE accounts SET status = $1 WHERE id = $2',
                ['sold', order.account_id]
            );
            
            // Начисляем деньги продавцу (за вычетом комиссии)
            const sellerEarnings = parseFloat(order.price) - parseFloat(order.commission);
            await client.query(
                'UPDATE users SET balance = balance + $1, total_deals = total_deals + 1 WHERE id = $2',
                [sellerEarnings, order.seller_id]
            );
            
            // Создаем транзакцию для покупателя
            await client.query(
                `INSERT INTO transactions (user_id, order_id, amount, type, status, transaction_id, details)
                 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [order.buyer_id, order.id, -parseFloat(order.price), 'purchase', 'completed', session.id,
                 JSON.stringify({ account_title: account.title, game: account.game_name })]
            );
            
            // Создаем транзакцию для продавца
            await client.query(
                `INSERT INTO transactions (user_id, order_id, amount, type, status, transaction_id, details)
                 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [order.seller_id, order.id, sellerEarnings, 'sale', 'completed', session.id,
                 JSON.stringify({ account_title: account.title, buyer_id: order.buyer_id })]
            );
            
            await client.query('COMMIT');
            console.log(`Order ${orderId} completed successfully`);
            
        } catch (error) {
            await client.query('ROLLBACK');
            console.error('Error processing webhook:', error);
        } finally {
            client.release();
        }
    }
    
    res.json({ received: true });
});

// Получение купленных аккаунтов пользователя
app.get('/api/my-accounts', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT o.*, 
                    a.title as account_title,
                    a.login, a.password, a.email as account_email,
                    g.name as game_name,
                    u.username as seller_name
             FROM orders o
             LEFT JOIN accounts a ON o.account_id = a.id
             LEFT JOIN games g ON a.game_id = g.id
             LEFT JOIN users u ON o.seller_id = u.id
             WHERE o.buyer_id = $1 AND o.status = 'completed'
             ORDER BY o.completed_at DESC`,
            [req.user.id]
        );
        
        const accounts = result.rows.map(order => ({
            id: order.account_id,
            title: order.account_title,
            game_name: order.game_name,
            seller_name: order.seller_name,
            price: parseFloat(order.price),
            purchased_at: order.completed_at,
            credentials: order.credentials ? JSON.parse(order.credentials) : {
                login: order.login,
                password: order.password,
                email: order.account_email
            }
        }));
        
        res.json({ success: true, accounts });
    } catch (error) {
        console.error('Error getting purchased accounts:', error);
        res.json({ success: true, accounts: [] });
    }
});

// Пополнение баланса
app.post('/api/user/deposit', authMiddleware, async (req, res) => {
    const { amount, paymentMethod } = req.body;
    
    if (!amount || amount < 1) {
        return res.status(400).json({ error: 'Минимальная сумма: $1' });
    }
    
    try {
        const result = await pool.query(
            'UPDATE users SET balance = balance + $1 WHERE id = $2 RETURNING balance',
            [amount, req.user.id]
        );
        
        const transactionId = 'DEP_' + Date.now();
        
        await pool.query(
            `INSERT INTO transactions (user_id, amount, type, payment_method, transaction_id, status)
             VALUES ($1, $2, $3, $4, $5, 'completed')`,
            [req.user.id, amount, 'deposit', paymentMethod, transactionId]
        );
        
        res.json({
            success: true,
            message: 'Баланс пополнен',
            newBalance: parseFloat(result.rows[0].balance)
        });
    } catch (error) {
        console.error('Error depositing:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Отдача HTML страниц
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});
// server/server.js - добавьте эти маршруты после существующих

// Получение одной игры по ID
app.get('/api/games/:id', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM games WHERE id = $1', [req.params.id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, error: 'Game not found' });
        }
        res.json({ success: true, game: result.rows[0] });
    } catch (error) {
        console.error('Error getting game:', error);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

// Получение всех заказов пользователя (исправленный)
app.get('/api/orders', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT o.*, 
                    a.title as account_title,
                    a.login, a.password,
                    g.name as game_name,
                    buyer.username as buyer_name,
                    seller.username as seller_name,
                    buyer.id as buyer_id,
                    seller.id as seller_id
             FROM orders o
             LEFT JOIN accounts a ON o.account_id = a.id
             LEFT JOIN games g ON a.game_id = g.id
             LEFT JOIN users buyer ON o.buyer_id = buyer.id
             LEFT JOIN users seller ON o.seller_id = seller.id
             WHERE o.buyer_id = $1 OR o.seller_id = $1
             ORDER BY o.created_at DESC`,
            [req.user.id]
        );
        
        const orders = result.rows.map(order => ({
            ...order,
            price: parseFloat(order.price),
            commission: parseFloat(order.commission),
            credentials: order.credentials ? JSON.parse(order.credentials) : null
        }));
        
        res.json({ success: true, orders });
    } catch (error) {
        console.error('Error getting orders:', error);
        res.status(500).json({ success: false, error: 'Server error', orders: [] });
    }
});
// Запуск сервера
app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
    console.log(`Stripe режим: ${process.env.STRIPE_SECRET_KEY ? 'production' : 'test'}`);
    console.log('Тестовые аккаунты:');
    console.log('   Admin: admin@playnica.com / admin123');
    console.log('   User:  demo@example.com / password123');
});