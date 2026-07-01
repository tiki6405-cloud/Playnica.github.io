// admin.js - полная версия
let currentAdmin = null;
let currentPage = 1;
const itemsPerPage = 20;

document.addEventListener('DOMContentLoaded', async function() {
    await checkAdminAccess();
    initAdminPanel();
    setupEventListeners();
});

async function checkAdminAccess() {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
        window.location.href = 'admin-auth.html';
        return false;
    }
    
    try {
        currentAdmin = JSON.parse(userStr);
        if (currentAdmin.role !== 'admin') {
            showNotification('Доступ запрещен. Только для администраторов.', 'error');
            setTimeout(() => window.location.href = 'index.html', 2000);
            return false;
        }
        return true;
    } catch (error) {
        window.location.href = 'admin-auth.html';
        return false;
    }
}

function initAdminPanel() {
    updateAdminUI();
    setupAdminTabs();
    loadDashboardData();
}

function setupEventListeners() {
    // Закрытие модальных окон
    document.querySelectorAll('.close-modal').forEach(closeBtn => {
        closeBtn.addEventListener('click', function() {
            this.closest('.modal').style.display = 'none';
        });
    });
    
    // Закрытие по клику вне модального окна
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', function(e) {
            if (e.target === this) {
                this.style.display = 'none';
            }
        });
    });
    
    // Кнопка выхода
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            if (confirm('Выйти из административной панели?')) {
                localStorage.removeItem('user');
                localStorage.removeItem('token');
                window.location.href = 'admin-auth.html';
            }
        });
    }
    
    setupQuickActions();
    setupTableHandlers();
    
    // Инициализация вкладок контента
    document.querySelectorAll('.content-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            const tabId = this.dataset.tab;
            switchContentTab(tabId);
        });
    });
}

function setupQuickActions() {
    const actions = {
        'add-game-btn': () => showGameEditor(),
        'verify-user-btn': () => showNotification('Функция верификации', 'info'),
        'moderate-accounts-btn': () => switchToTab('content-section'),
        'process-payouts-btn': () => loadPayouts(),
        'view-reports-btn': () => switchToTab('reports-section'),
        'system-settings-btn': () => switchToTab('settings-section'),
        'add-user-btn': () => showUserAddModal(),
        'add-new-game-btn': () => showGameEditor(),
        'add-new-banner-btn': () => showBannerEditor(),
        'export-users-btn': () => exportUsers(),
        'apply-order-filters': () => loadOrders(),
        'generate-report-btn': () => generateReport(),
        'bulk-action-btn': () => handleBulkActions()
    };
    
    Object.entries(actions).forEach(([id, handler]) => {
        const btn = document.getElementById(id);
        if (btn) {
            btn.addEventListener('click', handler);
        }
    });
}

function setupTableHandlers() {
    const selectAll = document.getElementById('select-all-users');
    if (selectAll) {
        selectAll.addEventListener('change', function() {
            document.querySelectorAll('.user-checkbox').forEach(checkbox => {
                checkbox.checked = this.checked;
            });
        });
    }
    
    const filters = ['user-role-filter', 'user-status-filter', 'user-date-filter'];
    filters.forEach(filterId => {
        const filter = document.getElementById(filterId);
        if (filter) {
            filter.addEventListener('change', () => loadUsersWithFilters());
        }
    });
    
    const userSearch = document.getElementById('user-search');
    if (userSearch) {
        userSearch.addEventListener('input', debounce(() => loadUsersWithFilters(), 300));
    }
    
    // Пагинация пользователей
    document.getElementById('prev-users')?.addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage--;
            loadUsersWithFilters();
        }
    });
    
    document.getElementById('next-users')?.addEventListener('click', () => {
        currentPage++;
        loadUsersWithFilters();
    });
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function updateAdminUI() {
    const adminName = document.getElementById('admin-username');
    if (adminName && currentAdmin) {
        adminName.textContent = currentAdmin.username;
    }
    
    // Обновляем время последнего входа
    const lastLogin = document.querySelector('.last-login');
    if (lastLogin) {
        const now = new Date();
        lastLogin.textContent = `Последний вход: ${now.toLocaleDateString('ru-RU')} ${now.toLocaleTimeString('ru-RU')}`;
    }
}

function setupAdminTabs() {
    const tabs = document.querySelectorAll('.admin-tab');
    const sections = document.querySelectorAll('.admin-section');
    
    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            const target = this.dataset.section;
            switchToTab(target);
        });
    });
    
    if (!document.querySelector('.admin-section.active')) {
        const firstTab = tabs[0];
        if (firstTab) {
            firstTab.click();
        }
    }
}

function switchToTab(tabId) {
    document.querySelectorAll('.admin-tab').forEach(tab => {
        tab.classList.remove('active');
        if (tab.dataset.section === tabId) {
            tab.classList.add('active');
        }
    });
    
    document.querySelectorAll('.admin-section').forEach(section => {
        section.classList.remove('active');
        if (section.id === tabId) {
            section.classList.add('active');
            loadSectionData(tabId);
        }
    });
}

function switchContentTab(tabId) {
    document.querySelectorAll('.content-tab').forEach(tab => {
        tab.classList.remove('active');
        if (tab.dataset.tab === tabId) {
            tab.classList.add('active');
        }
    });
    
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
        if (content.id === `${tabId}-tab-content`) {
            content.classList.add('active');
            loadContentTabData(tabId);
        }
    });
}

async function loadDashboardData() {
    try {
        const response = await fetch('/api/admin/dashboard/stats', {
            headers: getAuthHeaders()
        });
        
        if (response.ok) {
            const data = await response.json();
            updateDashboardStats(data.stats);
            updateDashboardCharts(data.stats);
        }
        
        loadRecentActivity();
        
    } catch (error) {
        console.error('Ошибка загрузки дашборда:', error);
    }
}

function updateDashboardStats(stats) {
    const elements = {
        'stat-total-users': stats.totalUsers || 0,
        'stat-total-orders': stats.totalOrders || 0,
        'stat-revenue': `$${stats.revenue || 0}`,
        'stat-commission': `$${stats.commission || 0}`,
        'total-orders-count': stats.totalOrders || 0,
        'today-orders-count': stats.todayOrders || 0,
        'pending-orders-count': stats.pendingAccounts || 0
    };
    
    for (const [id, value] of Object.entries(elements)) {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    }
}

function updateDashboardCharts(stats) {
    // Инициализация графиков
    initSalesChart(stats.salesData);
    initGamesChart(stats.topGames);
}

function initSalesChart(salesData) {
    const ctx = document.getElementById('salesChart');
    if (!ctx || !salesData) return;
    
    try {
        const labels = salesData.map(item => {
            const date = new Date(item.date);
            return `${date.getDate()}.${date.getMonth() + 1}`;
        });
        
        const revenues = salesData.map(item => item.daily_revenue || 0);
        
        new Chart(ctx.getContext('2d'), {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Выручка ($)',
                    data: revenues,
                    borderColor: '#8CC1E9',
                    backgroundColor: 'rgba(140, 193, 233, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(255, 255, 255, 0.1)'
                        },
                        ticks: {
                            color: '#8C8C8C'
                        }
                    },
                    x: {
                        grid: {
                            color: 'rgba(255, 255, 255, 0.1)'
                        },
                        ticks: {
                            color: '#8C8C8C'
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('Ошибка инициализации графика продаж:', error);
    }
}

function initGamesChart(games) {
    const ctx = document.getElementById('gamesChart');
    if (!ctx || !games) return;
    
    try {
        const labels = games.map(game => game.name);
        const data = games.map(game => game.accounts_count || 0);
        
        new Chart(ctx.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: [
                        '#8CC1E9',
                        '#6BA8D9',
                        '#4A8FC9',
                        '#2976B9',
                        '#085DA9'
                    ],
                    borderColor: '#333',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'right',
                        labels: {
                            color: '#8C8C8C'
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('Ошибка инициализации графика игр:', error);
    }
}

async function loadSectionData(sectionId) {
    switch(sectionId) {
        case 'users-section':
            await loadUsersWithFilters();
            break;
        case 'content-section':
            await loadContentManagement();
            break;
        case 'orders-section':
            await loadOrders();
            break;
        case 'reports-section':
            await loadReports();
            break;
        case 'settings-section':
            await loadSettings();
            break;
    }
}

async function loadContentTabData(tabId) {
    switch(tabId) {
        case 'games':
            await loadGames();
            break;
        case 'accounts':
            await loadModerationQueue();
            break;
        case 'pages':
            await loadPages();
            break;
        case 'banners':
            await loadBanners();
            break;
    }
}

// ==================== УПРАВЛЕНИЕ ПОЛЬЗОВАТЕЛЯМИ ====================

async function loadUsersWithFilters() {
    try {
        const role = document.getElementById('user-role-filter')?.value || '';
        const status = document.getElementById('user-status-filter')?.value || '';
        const date = document.getElementById('user-date-filter')?.value || '';
        const search = document.getElementById('user-search')?.value || '';
        
        const params = new URLSearchParams({
            role,
            status,
            date,
            search,
            page: currentPage,
            limit: itemsPerPage
        });
        
        const response = await fetch(`/api/admin/users?${params.toString()}`, {
            headers: getAuthHeaders()
        });
        
        if (response.ok) {
            const data = await response.json();
            displayUsers(data.users, data.total, data.page, data.totalPages);
        }
    } catch (error) {
        console.error('Ошибка загрузки пользователей:', error);
    }
}

function displayUsers(users, total, page, totalPages) {
    const tbody = document.getElementById('users-table-body');
    if (!tbody) return;
    
    tbody.innerHTML = users.map(user => `
        <tr>
            <td><input type="checkbox" class="user-checkbox" value="${user.id}"></td>
            <td>${user.id}</td>
            <td>${user.username}</td>
            <td>${user.email}</td>
            <td>
                <span class="role-badge ${user.role}">${user.role}</span>
            </td>
            <td>$${user.balance || '0.00'}</td>
            <td>
                <span class="status-badge ${user.status || 'active'}">
                    ${user.status === 'banned' ? 'Заблокирован' : 
                      user.status === 'pending' ? 'На проверке' : 'Активен'}
                </span>
            </td>
            <td>${new Date(user.created_at).toLocaleDateString('ru-RU')}</td>
            <td>
                <button class="btn-action edit-user" data-id="${user.id}" title="Редактировать">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="btn-action block-user" data-id="${user.id}" 
                        title="${user.status === 'banned' ? 'Разблокировать' : 'Заблокировать'}"
                        data-blocked="${user.status === 'banned'}">
                    <i class="fas ${user.status === 'banned' ? 'fa-unlock' : 'fa-ban'}"></i>
                </button>
                <button class="btn-action delete-user" data-id="${user.id}" title="Удалить">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');
    
    // Обновляем информацию о пагинации
    const usersShown = document.getElementById('users-shown');
    const usersTotal = document.getElementById('users-total');
    if (usersShown) usersShown.textContent = users.length;
    if (usersTotal) usersTotal.textContent = total;
    
    // Обновляем кнопки пагинации
    const prevBtn = document.getElementById('prev-users');
    const nextBtn = document.getElementById('next-users');
    if (prevBtn) prevBtn.disabled = page <= 1;
    if (nextBtn) nextBtn.disabled = page >= totalPages;
    
    // Обновляем номера страниц
    updatePagination(page, totalPages);
    
    // Добавляем обработчики
    document.querySelectorAll('.edit-user').forEach(btn => {
        btn.addEventListener('click', () => editUser(btn.dataset.id));
    });
    
    document.querySelectorAll('.block-user').forEach(btn => {
        btn.addEventListener('click', () => {
            const isBlocked = btn.dataset.blocked === 'true';
            const action = isBlocked ? 'разблокировать' : 'заблокировать';
            const reason = prompt(`Причина для ${action} пользователя:`);
            if (reason !== null) {
                toggleUserBlock(btn.dataset.id, !isBlocked, reason);
            }
        });
    });
    
    document.querySelectorAll('.delete-user').forEach(btn => {
        btn.addEventListener('click', () => {
            if (confirm('Удалить этого пользователя?')) {
                deleteUser(btn.dataset.id);
            }
        });
    });
}

function updatePagination(currentPage, totalPages) {
    const pageNumbers = document.getElementById('user-pages');
    if (!pageNumbers) return;
    
    pageNumbers.innerHTML = '';
    
    const maxVisible = 5;
    let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);
    
    if (end - start + 1 < maxVisible) {
        start = Math.max(1, end - maxVisible + 1);
    }
    
    for (let i = start; i <= end; i++) {
        const pageBtn = document.createElement('button');
        pageBtn.className = `page-number ${i === currentPage ? 'active' : ''}`;
        pageBtn.textContent = i;
        pageBtn.addEventListener('click', () => {
            currentPage = i;
            loadUsersWithFilters();
        });
        pageNumbers.appendChild(pageBtn);
    }
}

async function toggleUserBlock(userId, isBlocked, reason = '') {
    try {
        const response = await fetch(`/api/admin/users/${userId}/toggle-block`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...getAuthHeaders()
            },
            body: JSON.stringify({ isBlocked, reason })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification(data.message, 'success');
            loadUsersWithFilters();
        } else {
            showNotification(data.error, 'error');
        }
    } catch (error) {
        console.error('Ошибка блокировки пользователя:', error);
        showNotification('Ошибка сервера', 'error');
    }
}

async function editUser(userId) {
    try {
        const response = await fetch(`/api/admin/users/${userId}`, {
            headers: getAuthHeaders()
        });
        
        if (response.ok) {
            const data = await response.json();
            showUserEditModal(data.user);
        }
    } catch (error) {
        console.error('Ошибка загрузки пользователя:', error);
        showNotification('Не удалось загрузить данные', 'error');
    }
}

function showUserEditModal(user) {
    let modal = document.getElementById('user-edit-modal');
    if (!modal) {
        modal = createUserEditModal();
    }
    
    document.getElementById('edit-user-id').value = user.id;
    document.getElementById('edit-username').value = user.username;
    document.getElementById('edit-email').value = user.email;
    document.getElementById('edit-role').value = user.role;
    document.getElementById('edit-balance').value = user.balance || 0;
    document.getElementById('edit-status').value = user.status || 'active';
    
    modal.style.display = 'block';
}

function createUserEditModal() {
    const modal = document.createElement('div');
    modal.id = 'user-edit-modal';
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close-modal">&times;</span>
            <h2>Редактирование пользователя</h2>
            <form id="user-edit-form">
                <input type="hidden" id="edit-user-id">
                
                <div class="form-group">
                    <label for="edit-username">Имя пользователя</label>
                    <input type="text" id="edit-username" class="form-control" required>
                </div>
                
                <div class="form-group">
                    <label for="edit-email">Email</label>
                    <input type="email" id="edit-email" class="form-control" required>
                </div>
                
                <div class="form-group">
                    <label for="edit-role">Роль</label>
                    <select id="edit-role" class="form-control">
                        <option value="user">Пользователь</option>
                        <option value="seller">Продавец</option>
                        <option value="moderator">Модератор</option>
                        <option value="admin">Администратор</option>
                    </select>
                </div>
                
                <div class="form-group">
                    <label for="edit-balance">Баланс ($)</label>
                    <input type="number" id="edit-balance" class="form-control" step="0.01">
                </div>
                
                <div class="form-group">
                    <label for="edit-status">Статус</label>
                    <select id="edit-status" class="form-control">
                        <option value="active">Активный</option>
                        <option value="banned">Заблокирован</option>
                        <option value="pending">На проверке</option>
                    </select>
                </div>
                
                <div class="form-actions">
                    <button type="submit" class="btn btn-primary">Сохранить</button>
                    <button type="button" class="btn btn-danger" id="modal-delete-user">Удалить</button>
                </div>
            </form>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    modal.querySelector('.close-modal').addEventListener('click', () => {
        modal.style.display = 'none';
    });
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });
    
    const form = modal.querySelector('#user-edit-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        await saveUserChanges();
    });
    
    const deleteBtn = modal.querySelector('#modal-delete-user');
    deleteBtn.addEventListener('click', () => {
        const userId = document.getElementById('edit-user-id').value;
        if (confirm('Удалить пользователя? Это действие нельзя отменить.')) {
            deleteUser(userId);
            modal.style.display = 'none';
        }
    });
    
    return modal;
}

async function saveUserChanges() {
    const userId = document.getElementById('edit-user-id').value;
    const userData = {
        username: document.getElementById('edit-username').value,
        email: document.getElementById('edit-email').value,
        role: document.getElementById('edit-role').value,
        balance: parseFloat(document.getElementById('edit-balance').value),
        status: document.getElementById('edit-status').value
    };
    
    try {
        const response = await fetch(`/api/admin/users/${userId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                ...getAuthHeaders()
            },
            body: JSON.stringify(userData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification('Изменения сохранены', 'success');
            document.getElementById('user-edit-modal').style.display = 'none';
            loadUsersWithFilters();
        } else {
            showNotification(data.error || 'Ошибка сохранения', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка сервера', 'error');
    }
}

async function deleteUser(userId) {
    try {
        const response = await fetch(`/api/admin/users/${userId}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification('Пользователь удален', 'success');
            loadUsersWithFilters();
        } else {
            showNotification(data.error || 'Ошибка удаления', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка сервера', 'error');
    }
}

function showUserAddModal() {
    showUserEditModal({
        id: '',
        username: '',
        email: '',
        role: 'user',
        balance: 0,
        status: 'active'
    });
}

// ==================== УПРАВЛЕНИЕ ИГРАМИ ====================

async function loadGames() {
    try {
        const response = await fetch('/api/admin/games', {
            headers: getAuthHeaders()
        });
        
        if (response.ok) {
            const data = await response.json();
            displayGames(data.games);
        }
    } catch (error) {
        console.error('Ошибка загрузки игр:', error);
    }
}

function displayGames(games) {
    const container = document.getElementById('games-list-admin');
    if (!container) return;
    
    container.innerHTML = games.map(game => `
        <div class="game-card admin" id="game-${game.id}">
            <div class="game-header">
                <div class="game-icon">
                    <i class="fas fa-gamepad"></i>
                </div>
                <div class="game-info">
                    <h3>${game.name}</h3>
                    <p>${game.description || 'Без описания'}</p>
                </div>
                <div class="game-stats">
                    <div class="stat">
                        <i class="fas fa-user-circle"></i>
                        <span>${game.approvedAccounts || 0} аккаунтов</span>
                    </div>
                    <div class="stat">
                        <i class="fas fa-clock"></i>
                        <span>${game.pendingAccounts || 0} на проверке</span>
                    </div>
                    <div class="stat">
                        <i class="fas fa-shopping-cart"></i>
                        <span>${game.salesCount || 0} продаж</span>
                    </div>
                </div>
                <div class="game-actions">
                    <button class="btn-action edit-game" data-id="${game.id}" title="Редактировать">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-action delete-game" data-id="${game.id}" title="Удалить">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        </div>
    `).join('');
    
    document.querySelectorAll('.edit-game').forEach(btn => {
        btn.addEventListener('click', () => editGame(btn.dataset.id));
    });
    
    document.querySelectorAll('.delete-game').forEach(btn => {
        btn.addEventListener('click', () => {
            if (confirm('Удалить эту игру?')) {
                deleteGame(btn.dataset.id);
            }
        });
    });
}

function showGameEditor(game = null) {
    const modal = document.getElementById('game-edit-modal');
    if (!modal) {
        createGameEditModal();
        showGameEditor(game);
        return;
    }
    
    if (game) {
        document.getElementById('edit-game-id').value = game.id;
        document.getElementById('edit-game-name').value = game.name;
        document.getElementById('edit-game-description').value = game.description || '';
        document.getElementById('edit-game-image').value = game.image_url || '';
        document.getElementById('edit-game-category').value = game.category || 'shooter';
        document.getElementById('edit-game-active').checked = game.is_active !== 0;
    } else {
        document.getElementById('game-edit-form').reset();
        document.getElementById('edit-game-id').value = '';
        document.getElementById('edit-game-active').checked = true;
    }
    
    modal.style.display = 'block';
}

function createGameEditModal() {
    const modal = document.createElement('div');
    modal.id = 'game-edit-modal';
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close-modal">&times;</span>
            <h2 id="game-modal-title">Добавить игру</h2>
            <form id="game-edit-form">
                <input type="hidden" id="edit-game-id">
                
                <div class="form-group">
                    <label for="edit-game-name">Название игры</label>
                    <input type="text" id="edit-game-name" class="form-control" required>
                </div>
                
                <div class="form-group">
                    <label for="edit-game-description">Описание</label>
                    <textarea id="edit-game-description" class="form-control" rows="3"></textarea>
                </div>
                
                <div class="form-group">
                    <label for="edit-game-image">URL изображения</label>
                    <input type="url" id="edit-game-image" class="form-control" placeholder="https://example.com/image.jpg">
                </div>
                
                <div class="form-group">
                    <label for="edit-game-category">Категория</label>
                    <select id="edit-game-category" class="form-control">
                        <option value="mmorpg">MMORPG</option>
                        <option value="shooter">Шутер</option>
                        <option value="moba">MOBA</option>
                        <option value="battle_royale">Королевская битва</option>
                        <option value="sandbox">Песочница</option>
                        <option value="strategy">Стратегия</option>
                    </select>
                </div>
                
                <div class="form-check">
                    <input type="checkbox" id="edit-game-active" checked>
                    <label for="edit-game-active">Активна</label>
                </div>
                
                <button type="submit" class="btn btn-primary btn-block">Сохранить</button>
            </form>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    modal.querySelector('.close-modal').addEventListener('click', () => {
        modal.style.display = 'none';
    });
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });
    
    const form = modal.querySelector('#game-edit-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        await saveGame();
    });
    
    return modal;
}

async function saveGame() {
    const gameId = document.getElementById('edit-game-id').value;
    const gameData = {
        name: document.getElementById('edit-game-name').value,
        description: document.getElementById('edit-game-description').value,
        image_url: document.getElementById('edit-game-image').value,
        category: document.getElementById('edit-game-category').value,
        is_active: document.getElementById('edit-game-active').checked ? 1 : 0
    };
    
    const url = gameId ? `/api/admin/games/${gameId}` : '/api/admin/games';
    const method = gameId ? 'PUT' : 'POST';
    
    try {
        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                ...getAuthHeaders()
            },
            body: JSON.stringify(gameData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification('Игра сохранена', 'success');
            document.getElementById('game-edit-modal').style.display = 'none';
            loadGames();
        } else {
            showNotification(data.error || 'Ошибка сохранения', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка сервера', 'error');
    }
}

async function editGame(gameId) {
    try {
        const response = await fetch(`/api/games/${gameId}`, {
            headers: getAuthHeaders()
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                showGameEditor(data.game);
            }
        }
    } catch (error) {
        console.error('Ошибка загрузки игры:', error);
        showNotification('Не удалось загрузить данные игры', 'error');
    }
}

async function deleteGame(gameId) {
    try {
        const response = await fetch(`/api/admin/games/${gameId}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification('Игра удалена', 'success');
            loadGames();
        } else {
            showNotification(data.error || 'Ошибка удаления', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка сервера', 'error');
    }
}

// ==================== УПРАВЛЕНИЕ ЗАКАЗАМИ ====================

async function loadOrders() {
    try {
        const status = document.getElementById('order-status-filter-admin')?.value || '';
        const dateFrom = document.getElementById('order-date-from')?.value || '';
        const dateTo = document.getElementById('order-date-to')?.value || '';
        const game = document.getElementById('order-game-filter')?.value || '';
        
        const params = new URLSearchParams({
            status,
            dateFrom,
            dateTo,
            game,
            page: 1,
            limit: 20
        });
        
        const response = await fetch(`/api/admin/orders?${params.toString()}`, {
            headers: getAuthHeaders()
        });
        
        if (response.ok) {
            const data = await response.json();
            displayOrders(data.orders);
        }
    } catch (error) {
        console.error('Ошибка загрузки заказов:', error);
    }
}

function displayOrders(orders) {
    const tbody = document.getElementById('orders-table-body');
    if (!tbody) return;
    
    tbody.innerHTML = orders.map(order => `
        <tr>
            <td>#${order.id}</td>
            <td>${new Date(order.created_at).toLocaleDateString('ru-RU')}</td>
            <td>
                <div>${order.buyer_name || 'Неизвестно'}</div>
                <small>${order.buyer_email || ''}</small>
            </td>
            <td>
                <div>${order.seller_name || 'Неизвестно'}</div>
                <small>${order.seller_email || ''}</small>
            </td>
            <td>${order.game_name || 'Неизвестно'}</td>
            <td>$${order.price || '0.00'}</td>
            <td>$${order.commission || '0.00'}</td>
            <td>
                <span class="status-badge ${order.status}">
                    ${getOrderStatusText(order.status)}
                </span>
            </td>
            <td>
                <select class="order-status-select" data-id="${order.id}">
                    <option value="pending" ${order.status === 'pending' ? 'selected' : ''}>Ожидание</option>
                    <option value="processing" ${order.status === 'processing' ? 'selected' : ''}>В процессе</option>
                    <option value="completed" ${order.status === 'completed' ? 'selected' : ''}>Завершен</option>
                    <option value="cancelled" ${order.status === 'cancelled' ? 'selected' : ''}>Отменен</option>
                    <option value="dispute" ${order.status === 'dispute' ? 'selected' : ''}>Спор</option>
                </select>
                <button class="btn-action view-order" data-id="${order.id}" title="Просмотр">
                    <i class="fas fa-eye"></i>
                </button>
            </td>
        </tr>
    `).join('');
    
    document.querySelectorAll('.order-status-select').forEach(select => {
        select.addEventListener('change', async function() {
            await updateOrderStatus(this.dataset.id, this.value);
        });
    });
    
    document.querySelectorAll('.view-order').forEach(btn => {
        btn.addEventListener('click', () => viewOrder(btn.dataset.id));
    });
}

function getOrderStatusText(status) {
    const statuses = {
        'pending': 'Ожидание',
        'processing': 'В процессе',
        'completed': 'Завершен',
        'cancelled': 'Отменен',
        'dispute': 'Спор'
    };
    return statuses[status] || status;
}

async function updateOrderStatus(orderId, status) {
    try {
        const response = await fetch(`/api/admin/orders/${orderId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                ...getAuthHeaders()
            },
            body: JSON.stringify({ status })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification('Статус заказа обновлен', 'success');
            loadOrders();
        } else {
            showNotification(data.error || 'Ошибка обновления', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка сервера', 'error');
    }
}

// ==================== УПРАВЛЕНИЕ НАСТРОЙКАМИ ====================

async function loadSettings() {
    try {
        const response = await fetch('/api/admin/settings', {
            headers: getAuthHeaders()
        });
        
        if (response.ok) {
            const data = await response.json();
            displaySettingsForm(data.settings);
        }
    } catch (error) {
        console.error('Ошибка загрузки настроек:', error);
    }
}

function displaySettingsForm(settings) {
    const formContainer = document.getElementById('settings-form');
    if (!formContainer) return;
    
    formContainer.innerHTML = `
        <form id="system-settings-form">
            <div class="form-section">
                <h3><i class="fas fa-cog"></i> Основные настройки</h3>
                <div class="form-group">
                    <label for="siteTitle">Название сайта</label>
                    <input type="text" id="siteTitle" class="form-control" value="${settings.siteTitle || 'Playnica'}">
                </div>
                <div class="form-group">
                    <label for="siteDescription">Описание сайта</label>
                    <textarea id="siteDescription" class="form-control" rows="3">${settings.siteDescription || 'Платформа для покупки и продажи игровых аккаунтов'}</textarea>
                </div>
            </div>
            
            <div class="form-section">
                <h3><i class="fas fa-percentage"></i> Финансовые настройки</h3>
                <div class="form-group">
                    <label for="commissionRate">Комиссия (%)</label>
                    <input type="number" id="commissionRate" class="form-control" value="${settings.commissionRate || 10}" min="0" max="50" step="0.1">
                </div>
                <div class="form-group">
                    <label for="minWithdrawAmount">Минимальная сумма вывода ($)</label>
                    <input type="number" id="minWithdrawAmount" class="form-control" value="${settings.minWithdrawAmount || 10}" min="1" step="0.01">
                </div>
            </div>
            
            <div class="form-section">
                <h3><i class="fas fa-headset"></i> Контактная информация</h3>
                <div class="form-group">
                    <label for="supportEmail">Email поддержки</label>
                    <input type="email" id="supportEmail" class="form-control" value="${settings.supportEmail || 'support@playnica.com'}">
                </div>
                <div class="form-group">
                    <label for="supportPhone">Телефон поддержки</label>
                    <input type="text" id="supportPhone" class="form-control" value="${settings.supportPhone || '+7 (999) 123-45-67'}">
                </div>
            </div>
            
            <div class="form-section">
                <h3><i class="fas fa-share-alt"></i> Социальные сети</h3>
                <div class="form-group">
                    <label for="socialTelegram">Telegram</label>
                    <input type="url" id="socialTelegram" class="form-control" value="${settings.socialTelegram || 'https://t.me/playnica'}">
                </div>
                <div class="form-group">
                    <label for="socialVK">ВКонтакте</label>
                    <input type="url" id="socialVK" class="form-control" value="${settings.socialVK || 'https://vk.com/playnica'}">
                </div>
                <div class="form-group">
                    <label for="socialDiscord">Discord</label>
                    <input type="url" id="socialDiscord" class="form-control" value="${settings.socialDiscord || 'https://discord.gg/playnica'}">
                </div>
            </div>
            
            <div class="form-actions">
                <button type="submit" class="btn btn-primary">Сохранить настройки</button>
            </div>
        </form>
    `;
    
    const form = document.getElementById('system-settings-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        await saveSettings();
    });
}

async function saveSettings() {
    const settings = {
        siteTitle: document.getElementById('siteTitle').value,
        siteDescription: document.getElementById('siteDescription').value,
        commissionRate: parseFloat(document.getElementById('commissionRate').value),
        minWithdrawAmount: parseFloat(document.getElementById('minWithdrawAmount').value),
        supportEmail: document.getElementById('supportEmail').value,
        supportPhone: document.getElementById('supportPhone').value,
        socialTelegram: document.getElementById('socialTelegram').value,
        socialVK: document.getElementById('socialVK').value,
        socialDiscord: document.getElementById('socialDiscord').value
    };
    
    try {
        const response = await fetch('/api/admin/settings', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...getAuthHeaders()
            },
            body: JSON.stringify(settings)
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification('Настройки сохранены', 'success');
        } else {
            showNotification(data.error || 'Ошибка сохранения', 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка сервера', 'error');
    }
}

// ==================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ====================

function getAuthHeaders() {
    return {
        'Authorization': localStorage.getItem('token') || '',
        'User-ID': currentAdmin.id
    };
}

function showNotification(message, type = 'info') {
    let notification = document.querySelector('.notification');
    if (notification) {
        notification.remove();
    }
    
    notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        </div>
        <button class="notification-close">
            <i class="fas fa-times"></i>
        </button>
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

function loadRecentActivity() {
    const activityList = document.querySelector('.activity-list');
    if (!activityList) return;
    
    activityList.innerHTML = `
        <div class="activity-item admin">
            <div class="activity-icon new-user">
                <i class="fas fa-user-plus"></i>
            </div>
            <div class="activity-content">
                <p>Загрузите данные для просмотра активности</p>
                <span class="activity-time">Загрузка...</span>
            </div>
        </div>
    `;
}

// Стаб-функции для остальных разделов
async function loadContentManagement() {
    switchContentTab('games');
}

async function loadModerationQueue() {
    try {
        const response = await fetch('/api/admin/accounts/pending', {
            headers: getAuthHeaders()
        });
        
        if (response.ok) {
            const data = await response.json();
            displayModerationQueue(data.accounts);
        }
    } catch (error) {
        console.error('Ошибка загрузки очереди модерации:', error);
    }
}

function displayModerationQueue(accounts) {
    const container = document.getElementById('moderation-queue');
    if (!container) return;
    
    container.innerHTML = accounts.map(account => `
        <div class="moderation-card">
            <div class="moderation-header">
                <div>
                    <h4>${account.title}</h4>
                    <p>Игра: ${account.game_name}</p>
                    <p>Продавец: ${account.seller_name}</p>
                    <p>Цена: $${account.price}</p>
                </div>
                <div class="moderation-actions">
                    <button class="btn btn-success btn-sm approve-account" data-id="${account.id}">
                        <i class="fas fa-check"></i> Одобрить
                    </button>
                    <button class="btn btn-danger btn-sm reject-account" data-id="${account.id}">
                        <i class="fas fa-times"></i> Отклонить
                    </button>
                    <button class="btn btn-outline btn-sm view-account" data-id="${account.id}">
                        <i class="fas fa-eye"></i> Просмотр
                    </button>
                </div>
            </div>
            <div class="account-details">
                <p>${account.description || 'Без описания'}</p>
            </div>
        </div>
    `).join('');
}

async function loadBanners() {
    try {
        const response = await fetch('/api/admin/banners', {
            headers: getAuthHeaders()
        });
        
        if (response.ok) {
            const data = await response.json();
            displayBanners(data.banners);
        }
    } catch (error) {
        console.error('Ошибка загрузки баннеров:', error);
    }
}

function displayBanners(banners) {
    const container = document.getElementById('banners-list');
    if (!container) return;
    
    container.innerHTML = banners.map(banner => `
        <div class="banner-card">
            <div class="banner-preview">
                <img src="${banner.image_url}" alt="${banner.title}" style="max-width: 200px; max-height: 100px;">
            </div>
            <div class="banner-info">
                <h4>${banner.title}</h4>
                <p>${banner.description || ''}</p>
                <div class="banner-meta">
                    <span>Позиция: ${banner.position}</span>
                    <span>Статус: ${banner.is_active ? 'Активен' : 'Не активен'}</span>
                </div>
            </div>
            <div class="banner-actions">
                <button class="btn-action edit-banner" data-id="${banner.id}" title="Редактировать">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="btn-action delete-banner" data-id="${banner.id}" title="Удалить">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `).join('');
}

function showBannerEditor() {
    showNotification('Редактор баннеров в разработке', 'info');
}

async function loadReports() {
    showNotification('Отчеты загружаются...', 'info');
}

function exportUsers() {
    showNotification('Экспорт данных в разработке', 'info');
}

async function generateReport() {
    showNotification('Генерация отчета в разработке', 'info');
}

function handleBulkActions() {
    const selectedUsers = Array.from(document.querySelectorAll('.user-checkbox:checked')).map(cb => cb.value);
    
    if (selectedUsers.length === 0) {
        showNotification('Выберите пользователей для групповых действий', 'warning');
        return;
    }
    
    const action = prompt('Выберите действие (block/unblock/delete):');
    if (!action) return;
    
    const reason = prompt('Причина:');
    
    selectedUsers.forEach(userId => {
        switch(action) {
            case 'block':
                toggleUserBlock(userId, true, reason);
                break;
            case 'unblock':
                toggleUserBlock(userId, false, reason);
                break;
            case 'delete':
                deleteUser(userId);
                break;
        }
    });
}

function viewOrder(orderId) {
    showNotification(`Просмотр заказа #${orderId} в разработке`, 'info');
}

async function loadPayouts() {
    showNotification('Управление выплатами в разработке', 'info');
}

function loadPages() {
    const container = document.getElementById('pages-list-admin');
    if (!container) return;
    
    container.innerHTML = `
        <div class="page-item">
            <h4>Главная страница</h4>
            <p>index.html</p>
            <button class="btn btn-outline btn-sm edit-page" data-page="index.html">
                <i class="fas fa-edit"></i> Редактировать
            </button>
        </div>
        <div class="page-item">
            <h4>Каталог</h4>
            <p>catalog.html</p>
            <button class="btn btn-outline btn-sm edit-page" data-page="catalog.html">
                <i class="fas fa-edit"></i> Редактировать
            </button>
        </div>
    `;
    
    document.querySelectorAll('.edit-page').forEach(btn => {
        btn.addEventListener('click', () => editPage(btn.dataset.page));
    });
}

function editPage(pageName) {
    const modal = document.getElementById('page-editor-modal');
    if (!modal) return;
    
    modal.dataset.editingPage = pageName;
    modal.style.display = 'block';
    
    // Загружаем содержимое страницы
    document.getElementById('page-editor').value = `<!-- Содержимое страницы ${pageName} -->\n<h1>${pageName}</h1>`;
    previewPage();
}

// Экспорт функций для глобального доступа
window.toggleUserBlock = toggleUserBlock;
window.editUser = editUser;
window.deleteUser = deleteUser;
window.switchToTab = switchToTab;
window.showNotification = showNotification;
window.previewPage = previewPage;
window.savePage = savePage;