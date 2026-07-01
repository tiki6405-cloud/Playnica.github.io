// public/js/app.js - ПОЛНОСТЬЮ ИСПРАВЛЕННЫЙ ФАЙЛ

// ==================== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ====================
let currentUser = null;

// ==================== АВТОРИЗАЦИЯ ====================
function checkAuthStatus() {
    const userStr = localStorage.getItem('user');
    
    if (userStr) {
        try {
            currentUser = JSON.parse(userStr);
            
            // Проверка админ-доступа
            if (window.location.pathname.includes('admin.html') && 
                !window.location.pathname.includes('admin-auth.html') && 
                currentUser.role !== 'admin') {
                window.location.href = '/admin-auth.html';
                return;
            }
            
            updateAuthUI();
        } catch (error) {
            console.error('Ошибка парсинга пользователя:', error);
            logout();
        }
    }
    
    updateAuthUI();
}

function updateAuthUI() {
    const loginBtn = document.getElementById('loginBtn');
    const registerBtn = document.getElementById('registerBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    const adminLinks = document.querySelectorAll('.admin-only');
    
    if (currentUser) {
        if (loginBtn) loginBtn.style.display = 'none';
        if (registerBtn) registerBtn.style.display = 'none';
        if (logoutBtn) {
            logoutBtn.style.display = 'inline-flex';
            logoutBtn.onclick = logout;
        }
        
        adminLinks.forEach(link => {
            link.style.display = currentUser.role === 'admin' ? 'inline-block' : 'none';
        });
        
        // Обновление приветствия
        const welcomeName = document.getElementById('welcome-name');
        if (welcomeName) welcomeName.textContent = currentUser.username;
        
        const profileUsername = document.getElementById('profile-username');
        if (profileUsername) profileUsername.textContent = currentUser.username;
        
        const profileEmail = document.getElementById('profile-email');
        if (profileEmail) profileEmail.textContent = currentUser.email;
        
        const profileRole = document.getElementById('profile-role');
        if (profileRole) profileRole.textContent = getRoleName(currentUser.role);
        
        const quickBalance = document.getElementById('quick-balance');
        if (quickBalance) quickBalance.textContent = `$${(currentUser.balance || 0).toFixed(2)}`;
        
        const userBalance = document.getElementById('user-balance');
        if (userBalance) userBalance.textContent = `$${(currentUser.balance || 0).toFixed(2)}`;
    } else {
        if (loginBtn) loginBtn.style.display = 'inline-flex';
        if (registerBtn) registerBtn.style.display = 'inline-flex';
        if (logoutBtn) logoutBtn.style.display = 'none';
        
        adminLinks.forEach(link => link.style.display = 'none');
    }
}

function getRoleName(role) {
    const roles = {
        'user': 'Пользователь',
        'seller': 'Продавец',
        'moderator': 'Модератор',
        'admin': 'Администратор'
    };
    return roles[role] || role;
}

async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    
    if (!validateEmail(email)) {
        showNotification('Введите корректный email', 'error');
        return;
    }
    
    if (password.length < 6) {
        showNotification('Пароль должен содержать минимум 6 символов', 'error');
        return;
    }
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Вход...';
    submitBtn.disabled = true;
    
    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            localStorage.setItem('user', JSON.stringify(data.user));
            localStorage.setItem('token', data.token);
            currentUser = data.user;
            updateAuthUI();
            showNotification('Вход выполнен успешно!', 'success');
            closeAuthModal();
            
            const returnUrl = localStorage.getItem('returnUrl') || 'index.html';
            localStorage.removeItem('returnUrl');
            setTimeout(() => {
                window.location.href = returnUrl;
            }, 1000);
        } else {
            showNotification(data.error || 'Неверный email или пароль', 'error');
        }
    } catch (error) {
        console.error('Ошибка входа:', error);
        showNotification('Ошибка соединения с сервером', 'error');
    } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

async function handleRegister(e) {
    e.preventDefault();
    
    const username = document.getElementById('register-username').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const confirmPassword = document.getElementById('register-confirm').value;
    const termsAgree = document.getElementById('terms-agree')?.checked;
    
    if (username.length < 3) {
        showNotification('Имя пользователя должно быть не менее 3 символов', 'error');
        return;
    }
    
    if (!validateEmail(email)) {
        showNotification('Введите корректный email', 'error');
        return;
    }
    
    if (password.length < 6) {
        showNotification('Пароль должен содержать минимум 6 символов', 'error');
        return;
    }
    
    if (password !== confirmPassword) {
        showNotification('Пароли не совпадают', 'error');
        return;
    }
    
    if (!termsAgree) {
        showNotification('Необходимо согласиться с условиями использования', 'error');
        return;
    }
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Регистрация...';
    submitBtn.disabled = true;
    
    try {
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            localStorage.setItem('user', JSON.stringify(data.user));
            localStorage.setItem('token', data.token);
            currentUser = data.user;
            updateAuthUI();
            showNotification(`Добро пожаловать, ${username}!`, 'success');
            closeAuthModal();
            
            const returnUrl = localStorage.getItem('returnUrl') || 'index.html';
            localStorage.removeItem('returnUrl');
            setTimeout(() => {
                window.location.href = returnUrl;
            }, 1000);
        } else {
            showNotification(data.error || 'Ошибка регистрации', 'error');
        }
    } catch (error) {
        console.error('Ошибка регистрации:', error);
        showNotification('Ошибка соединения с сервером', 'error');
    } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

function logout() {
    if (confirm('Вы уверены, что хотите выйти?')) {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        currentUser = null;
        updateAuthUI();
        showNotification('Вы успешно вышли из системы', 'success');
        
        if (window.location.pathname.includes('admin.html')) {
            setTimeout(() => window.location.href = '/admin-auth.html', 500);
        } else {
            setTimeout(() => window.location.reload(), 1000);
        }
    }
}

function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

// ==================== МОДАЛЬНЫЕ ОКНА ====================
function showAuthModal(tab = 'login') {
    let modal = document.getElementById('auth-modal');
    
    if (!modal) {
        // Создаем модальное окно, если его нет
        modal = document.createElement('div');
        modal.id = 'auth-modal';
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content auth-modal" style="max-width: 450px;">
                <span class="close-modal">&times;</span>
                <div class="auth-tabs">
                    <button class="auth-tab active" data-tab="login">
                        <i class="fas fa-sign-in-alt"></i> Вход
                    </button>
                    <button class="auth-tab" data-tab="register">
                        <i class="fas fa-user-plus"></i> Регистрация
                    </button>
                </div>
                <div class="auth-body">
                    <form id="login-form" class="auth-form active">
                        <div class="form-group">
                            <div class="input-with-icon">
                                <i class="fas fa-envelope"></i>
                                <input type="email" id="login-email" required class="form-control" placeholder="Email">
                            </div>
                        </div>
                        <div class="form-group">
                            <div class="input-with-icon">
                                <i class="fas fa-lock"></i>
                                <input type="password" id="login-password" required class="form-control" placeholder="Пароль">
                            </div>
                        </div>
                        <div class="form-options">
                            <label class="checkbox-label">
                                <input type="checkbox" id="remember-me">
                                <span>Запомнить меня</span>
                            </label>
                            <a href="#" class="forgot-password" id="forgot-password-link">Забыли пароль?</a>
                        </div>
                        <button type="submit" class="btn btn-primary btn-block">
                            <i class="fas fa-sign-in-alt"></i> Войти
                        </button>
                    </form>
                    
                    <form id="register-form" class="auth-form">
                        <div class="form-group">
                            <div class="input-with-icon">
                                <i class="fas fa-user"></i>
                                <input type="text" id="register-username" required class="form-control" placeholder="Имя пользователя">
                            </div>
                        </div>
                        <div class="form-group">
                            <div class="input-with-icon">
                                <i class="fas fa-envelope"></i>
                                <input type="email" id="register-email" required class="form-control" placeholder="Email">
                            </div>
                        </div>
                        <div class="form-group">
                            <div class="input-with-icon">
                                <i class="fas fa-lock"></i>
                                <input type="password" id="register-password" required class="form-control" placeholder="Пароль">
                            </div>
                        </div>
                        <div class="form-group">
                            <div class="input-with-icon">
                                <i class="fas fa-lock"></i>
                                <input type="password" id="register-confirm" required class="form-control" placeholder="Повторите пароль">
                            </div>
                        </div>
                        <div class="form-checkbox">
                            <input type="checkbox" id="terms-agree" required>
                            <label for="terms-agree">
                                Я согласен с <a href="#">условиями использования</a>
                            </label>
                        </div>
                        <button type="submit" class="btn btn-primary btn-block">
                            <i class="fas fa-user-plus"></i> Зарегистрироваться
                        </button>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        
        // Добавляем обработчики
        modal.querySelector('.close-modal').addEventListener('click', closeAuthModal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeAuthModal();
        });
        
        // Переключение вкладок
        modal.querySelectorAll('.auth-tab').forEach(tab => {
            tab.addEventListener('click', function() {
                const target = this.dataset.tab;
                modal.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
                this.classList.add('active');
                modal.querySelectorAll('.auth-form').forEach(form => form.classList.remove('active'));
                modal.querySelector(`#${target}-form`).classList.add('active');
            });
        });
        
        // Обработчики форм
        modal.querySelector('#login-form').addEventListener('submit', handleLogin);
        modal.querySelector('#register-form').addEventListener('submit', handleRegister);
    }
    
    // Переключаем на нужную вкладку
    if (tab === 'register') {
        const registerTab = modal.querySelector('.auth-tab[data-tab="register"]');
        if (registerTab) registerTab.click();
    } else {
        const loginTab = modal.querySelector('.auth-tab[data-tab="login"]');
        if (loginTab) loginTab.click();
    }
    
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
}

function closeAuthModal() {
    const modal = document.getElementById('auth-modal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = 'auto';
        
        const loginForm = document.getElementById('login-form');
        const registerForm = document.getElementById('register-form');
        if (loginForm) loginForm.reset();
        if (registerForm) registerForm.reset();
    }
}

// ==================== УВЕДОМЛЕНИЯ ====================
function showNotification(message, type = 'info') {
    let notification = document.querySelector('.notification');
    if (notification) notification.remove();
    
    notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        </div>
        <button class="notification-close"><i class="fas fa-times"></i></button>
    `;
    
    document.body.appendChild(notification);
    setTimeout(() => notification.classList.add('show'), 10);
    
    notification.querySelector('.notification-close').addEventListener('click', () => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    });
    
    setTimeout(() => {
        if (notification && notification.classList.contains('show')) {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }
    }, 5000);
}

// ==================== API ЗАПРОСЫ ====================
async function apiRequest(url, options = {}) {
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };
    
    if (currentUser) {
        headers['Authorization'] = `Bearer ${localStorage.getItem('token') || ''}`;
    }
    
    const response = await fetch(`/api${url}`, {
        ...options,
        headers
    });
    
    return response.json();
}

// ==================== КАТАЛОГ ====================
async function loadGames() {
    try {
        const response = await apiRequest('/games');
        
        if (response.success) {
            const games = response.games;
            
            const gameSelect = document.getElementById('game-select');
            if (gameSelect) {
                games.forEach(game => {
                    const option = document.createElement('option');
                    option.value = game.id;
                    option.textContent = game.name;
                    gameSelect.appendChild(option);
                });
            }
        }
    } catch (error) {
        console.error('Ошибка загрузки игр:', error);
    }
}

async function loadAccounts() {
    try {
        const response = await apiRequest('/accounts');
        
        if (response.success) {
            const accounts = response.accounts;
            displayAccounts(accounts);
        }
    } catch (error) {
        console.error('Ошибка загрузки аккаунтов:', error);
    }
}

function displayAccounts(accounts) {
    const accountsGrid = document.getElementById('accounts-list');
    if (!accountsGrid) return;
    
    if (!accounts || accounts.length === 0) {
        accountsGrid.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-gamepad"></i>
                <h3>Аккаунтов пока нет</h3>
                <p>Станьте первым продавцом на нашей платформе!</p>
            </div>
        `;
        return;
    }
    
    accountsGrid.innerHTML = accounts.map(account => `
        <div class="account-card" data-id="${account.id}" data-game="${(account.game_name || '').toLowerCase()}" data-price="${account.price}">
            <div class="account-badge">${account.status === 'sold' ? 'Продан' : 'Хит'}</div>
            <div class="account-image">
                <img src="${account.image_url || 'https://via.placeholder.com/300x200?text=Game+Account'}" alt="${account.game_name} Аккаунт">
                <div class="game-logo">${(account.game_name || '?').charAt(0)}</div>
            </div>
            <div class="account-info">
                <div class="game-title">${account.game_name || 'Неизвестно'}</div>
                <h3>${account.title || 'Аккаунт'}</h3>
                <p class="account-desc">${(account.description || '').substring(0, 100)}${(account.description || '').length > 100 ? '...' : ''}</p>
                <div class="account-meta">
                    <span><i class="fas fa-user"></i> Уровень ${account.level || 'Не указан'}</span>
                    <span><i class="fas fa-calendar"></i> ${new Date(account.created_at).toLocaleDateString('ru-RU')}</span>
                </div>
                <div class="account-price">
                    <strong>$${account.price || 0}</strong>
                    ${account.status !== 'sold' ? 
                        `<button class="btn btn-primary btn-sm buy-account" data-id="${account.id}">Купить</button>` :
                        `<span class="sold-text">Продан</span>`
                    }
                </div>
            </div>
        </div>
    `).join('');
    
    document.querySelectorAll('.buy-account').forEach(btn => {
        btn.addEventListener('click', () => buyAccount(btn.dataset.id));
    });
}

async function buyAccount(accountId) {
    if (!currentUser) {
        showNotification('Для покупки необходимо авторизоваться', 'warning');
        showAuthModal('login');
        return;
    }
    
    if (!confirm('Вы уверены, что хотите купить этот аккаунт?')) return;
    
    try {
        const response = await apiRequest('/orders', {
            method: 'POST',
            body: JSON.stringify({ account_id: accountId })
        });
        
        if (response.success) {
            showNotification('Покупка успешно завершена!', 'success');
            loadAccounts();
            if (typeof loadPurchasedAccounts === 'function') {
                loadPurchasedAccounts();
            }
        } else {
            showNotification(response.error || 'Ошибка покупки', 'error');
        }
    } catch (error) {
        console.error('Ошибка покупки:', error);
        showNotification('Ошибка соединения с сервером', 'error');
    }
}

// ==================== ПРОФИЛЬ ====================
async function loadProfileData() {
    try {
        const response = await apiRequest('/user');
        
        if (response.success) {
            currentUser = { ...currentUser, ...response.user };
            localStorage.setItem('user', JSON.stringify(currentUser));
            updateAuthUI();
        }
    } catch (error) {
        console.error('Ошибка загрузки профиля:', error);
    }
}

async function loadTransactions() {
    if (!currentUser) return;
    
    try {
        const response = await apiRequest('/user/transactions?page=1&limit=10');
        if (response.success) updateTransactionsUI(response);
    } catch (error) {
        console.error('Ошибка загрузки транзакций:', error);
    }
}

function updateTransactionsUI(data) {
    const container = document.getElementById('transactions-table');
    if (!container) return;
    
    if (!data.transactions || data.transactions.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-history"></i>
                <h4>Нет транзакций</h4>
                <p>У вас пока нет истории транзакций</p>
                <button onclick="openDepositModal()" class="btn btn-primary">
                    <i class="fas fa-plus"></i> Пополнить баланс
                </button>
            </div>
        `;
        return;
    }
    
    container.innerHTML = `
        <table class="transactions-history-table">
            <thead>
                <tr>
                    <th>Дата</th>
                    <th>Тип</th>
                    <th>Сумма</th>
                    <th>Статус</th>
                </tr>
            </thead>
            <tbody>
                ${data.transactions.map(t => `
                    <tr>
                        <td>${new Date(t.created_at).toLocaleDateString('ru-RU')}</td>
                        <td><span class="transaction-type ${t.type}">${getTransactionTypeName(t.type)}</span></td>
                        <td class="${t.type === 'deposit' || t.type === 'sale' ? 'positive' : 'negative'}">
                            ${t.type === 'deposit' || t.type === 'sale' ? '+' : '-'}$${Math.abs(t.amount).toFixed(2)}
                        </td>
                        <td><span class="status-badge ${t.status}">${getTransactionStatusName(t.status)}</span></td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

function getTransactionTypeName(type) {
    const types = { deposit: 'Пополнение', withdrawal: 'Вывод', purchase: 'Покупка', sale: 'Продажа' };
    return types[type] || type;
}

function getTransactionStatusName(status) {
    const statuses = { completed: 'Завершено', pending: 'В обработке', failed: 'Ошибка', cancelled: 'Отменено' };
    return statuses[status] || status;
}

async function handleDeposit(e) {
    e.preventDefault();
    
    const amount = parseFloat(document.getElementById('deposit-amount-input').value);
    if (amount < 1) {
        showNotification('Минимальная сумма пополнения: $1', 'error');
        return;
    }
    
    const paymentMethod = document.querySelector('input[name="payment-method"]:checked')?.value || 'card';
    
    try {
        const response = await apiRequest('/user/deposit', {
            method: 'POST',
            body: JSON.stringify({ amount, paymentMethod })
        });
        
        if (response.success) {
            showNotification(`Баланс пополнен на $${amount}`, 'success');
            if (currentUser) {
                currentUser.balance = response.newBalance;
                localStorage.setItem('user', JSON.stringify(currentUser));
                updateAuthUI();
            }
            loadTransactions();
            closeDepositModal();
        } else {
            showNotification(response.error || 'Ошибка пополнения', 'error');
        }
    } catch (error) {
        console.error('Ошибка пополнения:', error);
        showNotification('Ошибка соединения с сервером', 'error');
    }
}

function openDepositModal() {
    let modal = document.getElementById('deposit-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'deposit-modal';
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content">
                <span class="close-modal">&times;</span>
                <h2>Пополнение баланса</h2>
                <form id="deposit-form">
                    <div class="form-group">
                        <label for="deposit-amount-input">Сумма пополнения ($)</label>
                        <input type="number" id="deposit-amount-input" class="form-control" min="1" required>
                    </div>
                    <div class="form-group">
                        <label>Способ оплаты</label>
                        <div class="payment-methods">
                            <label class="payment-method">
                                <input type="radio" name="payment-method" value="card" checked>
                                <span>Банковская карта</span>
                            </label>
                        </div>
                    </div>
                    <button type="submit" class="btn btn-primary btn-block">Пополнить</button>
                </form>
            </div>
        `;
        document.body.appendChild(modal);
        
        modal.querySelector('.close-modal').addEventListener('click', closeDepositModal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeDepositModal();
        });
        modal.querySelector('#deposit-form').addEventListener('submit', handleDeposit);
    }
    modal.style.display = 'block';
}

function closeDepositModal() {
    const modal = document.getElementById('deposit-modal');
    if (modal) modal.style.display = 'none';
}

// ==================== ЗАКАЗЫ ====================
async function loadOrders() {
    if (!currentUser) return;
    
    try {
        const response = await apiRequest('/orders');
        
        if (response.success) {
            const orders = response.orders;
            displayOrders(orders);
        }
    } catch (error) {
        console.error('Ошибка загрузки заказов:', error);
    }
}

function displayOrders(orders) {
    const purchasesList = document.getElementById('purchases-list');
    const salesList = document.getElementById('sales-list');
    
    if (!purchasesList || !salesList) return;
    
    purchasesList.innerHTML = '';
    salesList.innerHTML = '';
    
    if (!orders || orders.length === 0) {
        purchasesList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-shopping-cart"></i>
                <h3>Заказов пока нет</h3>
                <p>Найдите интересные аккаунты в <a href="catalog.html">каталоге</a></p>
            </div>
        `;
        salesList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-chart-line"></i>
                <h3>Продаж пока нет</h3>
                <p><a href="sell.html">Продайте свой аккаунт</a> и начните зарабатывать</p>
            </div>
        `;
        return;
    }
    
    orders.forEach(order => {
        const isPurchase = order.buyer_id === currentUser.id;
        const isSale = order.seller_id === currentUser.id;
        
        if (!isPurchase && !isSale) return;
        
        const orderHtml = `
            <div class="order-card" data-id="${order.id}">
                <div class="order-header">
                    <div class="order-id">
                        <span class="order-label">Заказ #</span>
                        <span class="order-value">${order.id}</span>
                    </div>
                    <div class="order-status">
                        <span class="status-badge ${order.status}">${getOrderStatusText(order.status)}</span>
                    </div>
                    <div class="order-date">
                        <i class="far fa-calendar"></i>
                        <span>${new Date(order.created_at).toLocaleDateString('ru-RU')}</span>
                    </div>
                </div>
                <div class="order-body">
                    <div class="order-game">
                        <div class="game-icon"><i class="fas fa-gamepad"></i></div>
                        <div class="game-info">
                            <h4>${order.game_name || 'Неизвестно'}</h4>
                            <p class="account-title">${order.account_title || 'Аккаунт'}</p>
                        </div>
                    </div>
                    <div class="order-parties">
                        <div class="party buyer">
                            <span class="party-label">Покупатель:</span>
                            <span class="party-name">${order.buyer_name || 'Неизвестно'}</span>
                        </div>
                        <div class="party seller">
                            <span class="party-label">Продавец:</span>
                            <span class="party-name">${order.seller_name || 'Неизвестно'}</span>
                        </div>
                    </div>
                    <div class="order-details">
                        <div class="detail">
                            <span class="detail-label">Цена:</span>
                            <span class="detail-value price">$${order.price || 0}</span>
                        </div>
                        <div class="detail">
                            <span class="detail-label">Комиссия:</span>
                            <span class="detail-value">$${order.commission || 0}</span>
                        </div>
                        <div class="detail">
                            <span class="detail-label">К выплате:</span>
                            <span class="detail-value payout">$${((order.price || 0) - (order.commission || 0)).toFixed(2)}</span>
                        </div>
                    </div>
                </div>
                <div class="order-footer">
                    <div class="order-actions">
                        <button class="btn btn-outline btn-small show-credentials" data-id="${order.id}">
                            <i class="fas fa-eye"></i> Показать данные
                        </button>
                    </div>
                </div>
                <div class="order-credentials" style="display: none;">
                    <div class="credentials-data">
                        <div class="credential">
                            <span>Логин:</span>
                            <code>${order.credentials ? (JSON.parse(order.credentials).login || 'Не указан') : 'Не указан'}</code>
                        </div>
                        <div class="credential">
                            <span>Пароль:</span>
                            <code>${order.credentials ? (JSON.parse(order.credentials).password || 'Не указан') : 'Не указан'}</code>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        if (isPurchase) {
            purchasesList.innerHTML += orderHtml;
        } else {
            salesList.innerHTML += orderHtml;
        }
    });
    
    document.querySelectorAll('.show-credentials').forEach(btn => {
        btn.addEventListener('click', () => {
            const credentialsDiv = btn.closest('.order-card').querySelector('.order-credentials');
            if (credentialsDiv.style.display === 'none') {
                credentialsDiv.style.display = 'block';
                btn.innerHTML = '<i class="fas fa-eye-slash"></i> Скрыть данные';
            } else {
                credentialsDiv.style.display = 'none';
                btn.innerHTML = '<i class="fas fa-eye"></i> Показать данные';
            }
        });
    });
}

function getOrderStatusText(status) {
    const statuses = { pending: 'Ожидание', processing: 'В обработке', completed: 'Завершен', cancelled: 'Отменен', dispute: 'Спор' };
    return statuses[status] || status;
}

// ==================== ПРОДАЖА АККАУНТА ====================
async function handleSellSubmit(e) {
    e.preventDefault();
    
    if (!currentUser) {
        showNotification('Для продажи необходимо авторизоваться', 'warning');
        showAuthModal('login');
        return;
    }
    
    const gameSelect = document.getElementById('game-select');
    const title = document.getElementById('account-title');
    const description = document.getElementById('account-description');
    const price = document.getElementById('account-price');
    const agreeTerms = document.getElementById('agree-terms');
    
    if (!gameSelect.value) {
        showNotification('Выберите игру', 'error');
        return;
    }
    
    if (!title.value.trim()) {
        showNotification('Введите название предложения', 'error');
        return;
    }
    
    if (!description.value.trim()) {
        showNotification('Введите описание аккаунта', 'error');
        return;
    }
    
    if (!price.value || parseFloat(price.value) < 1) {
        showNotification('Введите корректную цену (минимум $1)', 'error');
        return;
    }
    
    if (!agreeTerms.checked) {
        showNotification('Необходимо согласиться с условиями продажи', 'error');
        return;
    }
    
    const formData = {
        game_id: gameSelect.value,
        title: title.value,
        description: description.value,
        price: parseFloat(price.value),
        level: document.getElementById('account-level')?.value || '',
        rank: document.getElementById('account-rank')?.value || '',
        login: document.getElementById('account-login')?.value || '',
        password: document.getElementById('account-password')?.value || '',
        email: document.getElementById('account-email')?.value || '',
        twofa: document.getElementById('account-2fa')?.value || '',
        inventory: JSON.stringify({
            characters: document.getElementById('account-characters')?.value || '',
            items: document.getElementById('account-items')?.value || ''
        })
    };
    
    try {
        const response = await apiRequest('/accounts', {
            method: 'POST',
            body: JSON.stringify(formData)
        });
        
        if (response.success) {
            showNotification('Аккаунт успешно отправлен на модерацию!', 'success');
            document.getElementById('sell-form').reset();
            
            // Показываем сообщение об успехе
            const formContainer = document.querySelector('.sell-form-container');
            if (formContainer) {
                formContainer.innerHTML = `
                    <div class="success-message" style="text-align: center; padding: 3rem;">
                        <i class="fas fa-check-circle" style="font-size: 4rem; color: #00D95F; margin-bottom: 1rem;"></i>
                        <h2>Аккаунт отправлен на модерацию!</h2>
                        <p>Ваш аккаунт будет проверен в течение 1-2 часов.</p>
                        <a href="profile.html" class="btn btn-primary" style="margin-top: 1rem;">Перейти в профиль</a>
                    </div>
                `;
            }
        } else {
            showNotification(response.error || 'Ошибка отправки', 'error');
        }
    } catch (error) {
        console.error('Ошибка отправки:', error);
        showNotification('Ошибка соединения с сервером', 'error');
    }
}

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
document.addEventListener('DOMContentLoaded', function() {
    checkAuthStatus();
    
    // Кнопки входа/регистрации
    const loginBtn = document.getElementById('loginBtn');
    const registerBtn = document.getElementById('registerBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    
    if (loginBtn) {
        loginBtn.addEventListener('click', (e) => {
            e.preventDefault();
            showAuthModal('login');
        });
    }
    
    if (registerBtn) {
        registerBtn.addEventListener('click', (e) => {
            e.preventDefault();
            showAuthModal('register');
        });
    }
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
    
    // Закрытие модальных окон при клике вне
    window.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal')) {
            e.target.style.display = 'none';
            document.body.style.overflow = 'auto';
        }
    });
    
    // Инициализация в зависимости от страницы
    const path = window.location.pathname;
    
    if (path.includes('catalog.html')) {
        loadGames();
        loadAccounts();
    }
    
    if (path.includes('profile.html') && currentUser) {
        loadProfileData();
        loadTransactions();
    }
    
    if (path.includes('orders.html') && currentUser) {
        loadOrders();
    }
    
    if (path.includes('sell.html')) {
        loadGames();
        const sellForm = document.getElementById('sell-form');
        if (sellForm) {
            sellForm.addEventListener('submit', handleSellSubmit);
        }
    }
});

// Экспорт глобальных функций
window.showAuthModal = showAuthModal;
window.closeAuthModal = closeAuthModal;
window.logout = logout;
window.showNotification = showNotification;
window.openDepositModal = openDepositModal;
window.closeDepositModal = closeDepositModal;
window.handleLogin = handleLogin;
window.handleRegister = handleRegister;