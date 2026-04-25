let menuData = [];
let cart = JSON.parse(localStorage.getItem('foodCart')) || [];

// Загрузка меню из API
async function loadMenu() {
    try {
        const res = await fetch('api.php?action=getMenu');
        const data = await res.json();
        if(data.success) {
            menuData = data.data;
            renderMenu(menuData);
        } else {
            document.getElementById('menuGrid').innerHTML = '<p>Ошибка загрузки меню</p>';
        }
    } catch(e) {
        document.getElementById('menuGrid').innerHTML = '<p>Сервер недоступен</p>';
    }
}

function renderMenu(items, category = 'all') {
    const filtered = category === 'all' ? items : items.filter(item => item.category === category);
    const grid = document.getElementById('menuGrid');
    if(filtered.length === 0) {
        grid.innerHTML = '<p style="text-align:center;">Нет блюд в этой категории</p>';
        return;
    }
    grid.innerHTML = filtered.map(item => `
        <div class="menu-item" data-id="${item.id}">
            <div class="item-img">${getEmojiForCategory(item.category)}</div>
            <div class="item-info">
                <div class="item-title">${escapeHtml(item.name)}</div>
                <div class="item-desc">${escapeHtml(item.description)}</div>
                <div class="item-price">${item.price} ₽</div>
                <button class="add-to-cart" data-id="${item.id}">В корзину</button>
            </div>
        </div>
    `).join('');
    
    // навесить события на кнопки "В корзину"
    document.querySelectorAll('.add-to-cart').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = parseInt(btn.dataset.id);
            const product = menuData.find(p => p.id === id);
            if(product) addToCart(product);
        });
    });
}

function getEmojiForCategory(cat) {
    const map = { 'Пицца':'🍕', 'Бургеры':'🍔', 'Роллы':'🍣', 'Напитки':'🥤' };
    return map[cat] || '🍽️';
}

function addToCart(product) {
    const existing = cart.find(i => i.id === product.id);
    if(existing) {
        existing.quantity++;
    } else {
        cart.push({ ...product, quantity: 1 });
    }
    updateCartUI();
    saveCart();
    showTemporaryMessage('✓ Добавлено в корзину');
}

function updateCartUI() {
    const totalCount = cart.reduce((sum, i) => sum + i.quantity, 0);
    document.getElementById('cartCount').innerText = totalCount;
    renderCartModal();
}

function renderCartModal() {
    const container = document.getElementById('cartItems');
    if(!container) return;
    if(cart.length === 0) {
        container.innerHTML = '<p>Корзина пуста</p>';
        document.getElementById('cartTotal').innerText = '0';
        return;
    }
    let total = 0;
    container.innerHTML = cart.map(item => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;
        return `
            <div class="cart-item">
                <div class="cart-item-info">
                    <strong>${escapeHtml(item.name)}</strong> x${item.quantity}<br>
                    ${item.price} ₽ / шт
                </div>
                <div class="cart-item-controls">
                    <button data-id="${item.id}" data-delta="-1">-</button>
                    <span>${item.quantity}</span>
                    <button data-id="${item.id}" data-delta="1">+</button>
                    <button data-id="${item.id}" data-delta="0" style="background:#e63946;">🗑️</button>
                </div>
            </div>
        `;
    }).join('');
    document.getElementById('cartTotal').innerText = total;
    
    // слушатели изменения кол-ва
    document.querySelectorAll('.cart-item-controls button').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = parseInt(btn.dataset.id);
            const delta = parseInt(btn.dataset.delta);
            const itemIndex = cart.findIndex(i => i.id === id);
            if(itemIndex !== -1) {
                if(delta === 0) {
                    cart.splice(itemIndex,1);
                } else {
                    const newQ = cart[itemIndex].quantity + delta;
                    if(newQ <= 0) cart.splice(itemIndex,1);
                    else cart[itemIndex].quantity = newQ;
                }
                updateCartUI();
                saveCart();
            }
        });
    });
}

function saveCart() {
    localStorage.setItem('foodCart', JSON.stringify(cart));
}

function showTemporaryMessage(msg) {
    const msgDiv = document.getElementById('orderMessage');
    if(msgDiv) {
        msgDiv.innerText = msg;
        msgDiv.style.color = '#2e7d32';
        setTimeout(() => msgDiv.innerText = '', 1500);
    } else {
        alert(msg);
    }
}

async function submitOrder(name, phone, address) {
    if(cart.length === 0) {
        alert('Корзина пуста');
        return false;
    }
    const orderData = {
        customer_name: name,
        customer_phone: phone,
        delivery_address: address,
        items: cart.map(i => ({ id: i.id, name: i.name, quantity: i.quantity, price: i.price }))
    };
    try {
        const res = await fetch('api.php?action=createOrder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(orderData)
        });
        const result = await res.json();
        if(result.success) {
            cart = [];
            updateCartUI();
            saveCart();
            document.getElementById('orderForm').reset();
            document.getElementById('orderMessage').innerHTML = '<span style="color:green;">✅ Заказ оформлен! Скоро с вами свяжутся.</span>';
            setTimeout(() => {
                document.getElementById('cartModal').style.display = 'none';
                document.getElementById('orderMessage').innerHTML = '';
            }, 2000);
            return true;
        } else {
            throw new Error(result.message || 'Ошибка');
        }
    } catch(e) {
        document.getElementById('orderMessage').innerHTML = '<span style="color:red;">❌ Ошибка при оформлении заказа. Попробуйте позже.</span>';
        return false;
    }
}

function escapeHtml(str) {
    if(!str) return '';
    return str.replace(/[&<>]/g, function(m) {
        if(m === '&') return '&amp;';
        if(m === '<') return '&lt;';
        if(m === '>') return '&gt;';
        return m;
    });
}

// Инициализация и обработчики
document.addEventListener('DOMContentLoaded', () => {
    loadMenu();
    updateCartUI();
    
    // фильтр категорий
    document.querySelectorAll('.cat-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const cat = btn.dataset.cat;
            renderMenu(menuData, cat);
        });
    });
    
    const modal = document.getElementById('cartModal');
    const cartIcon = document.getElementById('cartIcon');
    const closeSpan = document.querySelector('.close');
    
    cartIcon.onclick = () => {
        renderCartModal();
        modal.style.display = 'flex';
    };
    if(closeSpan) closeSpan.onclick = () => modal.style.display = 'none';
    window.onclick = (e) => { if(e.target === modal) modal.style.display = 'none'; };
    
    const orderForm = document.getElementById('orderForm');
    orderForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('customerName').value.trim();
        const phone = document.getElementById('customerPhone').value.trim();
        const addr = document.getElementById('customerAddress').value.trim();
        if(!name || !phone || !addr) {
            alert('Заполните все поля');
            return;
        }
        await submitOrder(name, phone, addr);
    });
});