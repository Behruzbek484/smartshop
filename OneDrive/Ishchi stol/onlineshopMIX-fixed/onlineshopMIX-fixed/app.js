// ========================
//  OnlineShopMIX — app.js
// ========================

// ---- STATE ----
let products = JSON.parse(localStorage.getItem('osm_products') || '[]');
let cart     = JSON.parse(localStorage.getItem('osm_cart')     || '[]');
let orders   = JSON.parse(localStorage.getItem('osm_orders')   || '[]');
let activeCategory = 'Barchasi';

// ---- SAVE ----
function saveData() {
  localStorage.setItem('osm_products', JSON.stringify(products));
  localStorage.setItem('osm_cart',     JSON.stringify(cart));
  localStorage.setItem('osm_orders',   JSON.stringify(orders));
}

// ---- INIT ----
document.addEventListener('DOMContentLoaded', () => {
  if (products.length === 0) seedProducts();
  renderAll();
});

function seedProducts() {
  products = [
    { id: 1, name: 'iPhone 15 Pro', price: 14500000, oldPrice: 16000000, category: 'Elektronika', image: '📱', desc: 'Apple iPhone 15 Pro — titanium korpus, 48MP kamera', badge: 'hot' },
    { id: 2, name: 'Nike Air Max', price: 1200000, oldPrice: 1500000, category: 'Kiyim', image: '👟', desc: 'Original Nike Air Max sport krossovkalar', badge: 'sale' },
    { id: 3, name: 'Samsung 4K TV 55"', price: 8900000, oldPrice: null, category: 'Elektronika', image: '📺', desc: 'Samsung 55 dyuymli 4K Smart TV', badge: 'new' },
    { id: 4, name: 'Adidas Hoodie', price: 650000, oldPrice: null, category: 'Kiyim', image: '🧥', desc: 'Adidas original fleece hoodie', badge: '' },
    { id: 5, name: 'Yashil Olma (1 kg)', price: 15000, oldPrice: null, category: 'Oziq-ovqat', image: '🍎', desc: 'Mahalliy bog\'lardan yangi uzilgan olma', badge: '' },
    { id: 6, name: 'Dyson V15 Supurgi', price: 6200000, oldPrice: 7000000, category: 'Uy uchun', image: '🌀', desc: 'Dyson V15 simsiz robot supurgi', badge: 'best' },
    { id: 7, name: 'AirPods Pro 2', price: 3800000, oldPrice: null, category: 'Elektronika', image: '🎧', desc: 'Apple AirPods Pro 2 — aktiv shovqin kamaytirish', badge: 'hot' },
    { id: 8, name: 'Levi\'s 501 Jeans', price: 980000, oldPrice: 1200000, category: 'Kiyim', image: '👖', desc: 'Levi\'s 501 klassik ko\'k jins', badge: 'sale' },
  ];
  saveData();
}

// ---- RENDER ALL ----
function renderAll() {
  renderCategories();
  renderProducts();
  updateCartBadge();
  updateProductCount();
}

// ---- PRODUCT COUNT ----
function updateProductCount() {
  document.getElementById('productCount').textContent = products.length;
}

// ---- CATEGORIES ----
function renderCategories() {
  const cats = ['Barchasi', ...new Set(products.map(p => p.category))];
  const container = document.getElementById('catPills');
  container.innerHTML = cats.map(c => `
    <button class="cat-pill ${c === activeCategory ? 'active' : ''}"
            onclick="filterByCategory('${c}')">${c}</button>
  `).join('');
}

function filterByCategory(cat) {
  activeCategory = cat;
  renderCategories();
  renderProducts();
}

// ---- PRODUCTS ----
function renderProducts(list) {
  const search = document.getElementById('searchInput').value.toLowerCase();
  let items = list || products;

  if (activeCategory !== 'Barchasi') {
    items = items.filter(p => p.category === activeCategory);
  }
  if (search) {
    items = items.filter(p =>
      p.name.toLowerCase().includes(search) ||
      p.category.toLowerCase().includes(search) ||
      (p.desc || '').toLowerCase().includes(search)
    );
  }

  const grid  = document.getElementById('productGrid');
  const empty = document.getElementById('emptyState');

  if (items.length === 0) {
    grid.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  grid.innerHTML = items.map(p => `
    <div class="product-card" onclick="openDetail(${p.id})">
      <div class="product-img">
        ${p.image && p.image.startsWith('http')
          ? `<img src="${p.image}" alt="${p.name}" onerror="this.parentElement.textContent='🛍️'">`
          : (p.image || '🛍️')}
        ${p.badge ? `<span class="product-badge badge-${p.badge}">${badgeLabel(p.badge)}</span>` : ''}
      </div>
      <div class="product-info">
        <div class="product-cat">${p.category}</div>
        <div class="product-name">${p.name}</div>
        ${p.desc ? `<div class="product-desc">${p.desc}</div>` : ''}
      </div>
      <div class="product-footer">
        <div class="price-wrap">
          <span class="price">${formatPrice(p.price)} so'm</span>
          ${p.oldPrice ? `<span class="old-price">${formatPrice(p.oldPrice)} so'm</span>` : ''}
        </div>
        <button class="btn-add-cart" onclick="event.stopPropagation(); addToCart(${p.id})">
          <i class="fas fa-plus"></i> Qo'shish
        </button>
      </div>
    </div>
  `).join('');
}

function badgeLabel(b) {
  return {new:'Yangi', hot:'Ommabop', sale:'Chegirma', best:'Top'}[b] || b;
}

function formatPrice(n) {
  return Number(n).toLocaleString('uz-UZ');
}

// ---- FILTER / SORT ----
function filterProducts() { renderProducts(); }

function sortProducts(val) {
  let sorted = [...products];
  if (val === 'low')  sorted.sort((a,b) => a.price - b.price);
  if (val === 'high') sorted.sort((a,b) => b.price - a.price);
  if (val === 'name') sorted.sort((a,b) => a.name.localeCompare(b.name));
  renderProducts(sorted);
}

// ---- PRODUCT DETAIL ----
function openDetail(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  const modal = document.getElementById('detailModal');
  const overlay = document.getElementById('detailOverlay');

  modal.innerHTML = `
    <div class="detail-img">
      ${p.image && p.image.startsWith('http')
        ? `<img src="${p.image}" alt="${p.name}" onerror="this.parentElement.textContent='🛍️'">`
        : (p.image || '🛍️')}
    </div>
    <div class="detail-body">
      <div class="detail-cat">${p.category}</div>
      <div class="detail-name">${p.name}</div>
      ${p.desc ? `<div class="detail-desc">${p.desc}</div>` : ''}
      <div class="detail-price-row">
        <span class="detail-price">${formatPrice(p.price)} so'm</span>
        ${p.oldPrice ? `<span class="detail-old">${formatPrice(p.oldPrice)} so'm</span>` : ''}
      </div>
      <button class="btn-primary full-width" style="margin-bottom:20px" onclick="addToCart(${p.id}); closeDetail()">
        <i class="fas fa-shopping-bag"></i> Savatga qo'shish
      </button>
    </div>
  `;

  overlay.classList.add('active');
  modal.classList.add('open');
}

function closeDetail() {
  document.getElementById('detailModal').classList.remove('open');
  document.getElementById('detailOverlay').classList.remove('active');
}

// ---- CART ----
function addToCart(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  const existing = cart.find(c => c.id === id);
  if (existing) {
    existing.qty++;
  } else {
    cart.push({ ...p, qty: 1 });
  }
  saveData();
  updateCartBadge();
  renderCartItems();
  showToast(`✅ "${p.name}" savatga qo'shildi`, 'success');
}

function updateCartBadge() {
  const total = cart.reduce((s, c) => s + c.qty, 0);
  document.getElementById('cartBadge').textContent = total;
}

function renderCartItems() {
  const container = document.getElementById('cartItems');
  const footer    = document.getElementById('cartFooter');

  if (cart.length === 0) {
    container.innerHTML = '<div class="cart-empty-msg">Savatcha bo\'sh</div>';
    footer.style.display = 'none';
    return;
  }

  footer.style.display = 'block';
  container.innerHTML = cart.map(item => `
    <div class="cart-item">
      <div class="cart-item-img">
        ${item.image && item.image.startsWith('http')
          ? `<img src="${item.image}" alt="${item.name}" onerror="this.parentElement.textContent='🛍️'">`
          : (item.image || '🛍️')}
      </div>
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-price">${formatPrice(item.price * item.qty)} so'm</div>
      </div>
      <div class="cart-item-qty">
        <button class="qty-btn" onclick="changeQty(${item.id}, -1)">−</button>
        <span class="qty-num">${item.qty}</span>
        <button class="qty-btn" onclick="changeQty(${item.id}, 1)">+</button>
      </div>
    </div>
  `).join('');

  const total = cart.reduce((s, c) => s + c.price * c.qty, 0);
  document.getElementById('cartTotal').textContent = formatPrice(total) + ' so\'m';
}

function changeQty(id, delta) {
  const item = cart.find(c => c.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) cart = cart.filter(c => c.id !== id);
  saveData();
  updateCartBadge();
  renderCartItems();
}

function toggleCart() {
  const panel   = document.getElementById('cartPanel');
  const overlay = document.getElementById('cartOverlay');
  const isOpen  = panel.classList.contains('open');
  if (isOpen) {
    panel.classList.remove('open');
    overlay.classList.remove('active');
  } else {
    renderCartItems();
    panel.classList.add('open');
    overlay.classList.add('active');
    closeAdmin();
  }
}

// ---- CHECKOUT ----
function openCheckout() {
  if (cart.length === 0) return showToast('Savatcha bo\'sh!', 'error');
  toggleCart();
  const summary = document.getElementById('checkoutSummary');
  const total   = cart.reduce((s, c) => s + c.price * c.qty, 0);
  summary.innerHTML = `
    ${cart.map(c => `
      <div class="checkout-summary-item">
        <span>${c.name} × ${c.qty}</span>
        <span>${formatPrice(c.price * c.qty)} so'm</span>
      </div>
    `).join('')}
    <div class="checkout-total">
      <span>Jami:</span>
      <span>${formatPrice(total)} so'm</span>
    </div>
  `;
  document.getElementById('checkoutOverlay').classList.add('active');
  document.getElementById('checkoutModal').classList.add('open');
}

function closeCheckout() {
  document.getElementById('checkoutOverlay').classList.remove('active');
  document.getElementById('checkoutModal').classList.remove('open');
}

function placeOrder() {
  const name    = document.getElementById('cName').value.trim();
  const phone   = document.getElementById('cPhone').value.trim();
  const address = document.getElementById('cAddress').value.trim();
  const payment = document.querySelector('input[name="payment"]:checked')?.value || 'naqd';

  if (!name || !phone || !address) {
    showToast('Iltimos, barcha maydonlarni to\'ldiring!', 'error');
    return;
  }

  const order = {
    id: 'OSM-' + Date.now(),
    date: new Date().toLocaleString('uz-UZ'),
    customer: name,
    phone, address, payment,
    items: [...cart],
    total: cart.reduce((s, c) => s + c.price * c.qty, 0),
    status: 'new'
  };

  orders.unshift(order);
  cart = [];
  saveData();
  updateCartBadge();
  closeCheckout();

  document.getElementById('cName').value = '';
  document.getElementById('cPhone').value = '';
  document.getElementById('cAddress').value = '';

  showToast(`🎉 Buyurtma #${order.id} qabul qilindi!`, 'success');
}

// ---- ADMIN ----
function toggleAdmin() {
  const panel   = document.getElementById('adminPanel');
  const overlay = document.getElementById('adminOverlay');
  const isOpen  = panel.classList.contains('open');
  if (isOpen) {
    closeAdmin();
  } else {
    panel.classList.add('open');
    overlay.classList.add('active');
    renderAdminProducts();
    renderAdminOrders();
  }
}

function closeAdmin() {
  document.getElementById('adminPanel').classList.remove('open');
  document.getElementById('adminOverlay').classList.remove('active');
}

function switchTab(n) {
  document.querySelectorAll('.atab').forEach((t, i) => {
    t.classList.toggle('active', i + 1 === n);
  });
  document.querySelectorAll('.atab-content').forEach((c, i) => {
    c.classList.toggle('active', i + 1 === n);
  });
  if (n === 2) renderAdminProducts();
  if (n === 3) renderAdminOrders();
}

function addProduct() {
  const name     = document.getElementById('pName').value.trim();
  const price    = parseInt(document.getElementById('pPrice').value);
  const oldPrice = parseInt(document.getElementById('pOldPrice').value) || null;
  const category = document.getElementById('pCategory').value.trim();
  const image    = document.getElementById('pImage').value.trim();
  const desc     = document.getElementById('pDesc').value.trim();
  const badge    = document.getElementById('pBadge').value;

  if (!name || !price || !category) {
    showToast('Nom, narx va kategoriya majburiy!', 'error');
    return;
  }

  const newProd = {
    id: Date.now(),
    name, price, oldPrice,
    category,
    image: image || '🛍️',
    desc, badge
  };

  products.unshift(newProd);
  saveData();
  renderAll();

  // clear form
  ['pName','pPrice','pOldPrice','pCategory','pImage','pDesc'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('pBadge').value = '';

  showToast(`✅ "${name}" qo'shildi!`, 'success');
  switchTab(2);
}

function deleteProduct(id) {
  if (!confirm('Bu tovarni o\'chirishni tasdiqlaysizmi?')) return;
  const p = products.find(x => x.id === id);
  products = products.filter(x => x.id !== id);
  cart     = cart.filter(c => c.id !== id);
  saveData();
  renderAll();
  renderAdminProducts();
  showToast(`🗑️ "${p?.name}" o'chirildi`, 'error');
}

function renderAdminProducts() {
  const container = document.getElementById('adminProductList');
  if (products.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:20px">Tovar yo\'q</p>';
    return;
  }
  container.innerHTML = products.map(p => `
    <div class="admin-prod-item">
      <div class="admin-prod-emoji">
        ${p.image && p.image.startsWith('http')
          ? `<img src="${p.image}" style="width:36px;height:36px;object-fit:cover;border-radius:6px" onerror="this.outerHTML='🛍️'">`
          : (p.image || '🛍️')}
      </div>
      <div class="admin-prod-info">
        <strong>${p.name}</strong>
        <span>${formatPrice(p.price)} so'm · ${p.category}</span>
      </div>
      <button class="btn-delete" onclick="deleteProduct(${p.id})">
        <i class="fas fa-trash"></i>
      </button>
    </div>
  `).join('');
}

function renderAdminOrders() {
  const container = document.getElementById('adminOrderList');
  if (orders.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:20px">Buyurtma yo\'q</p>';
    return;
  }
  container.innerHTML = orders.map(o => `
    <div class="order-item">
      <div class="order-header">
        <span class="order-id">#${o.id}</span>
        <span class="order-date">${o.date}</span>
      </div>
      <div class="order-customer">
        <i class="fas fa-user"></i> ${o.customer} · ${o.phone}
      </div>
      <div class="order-customer">
        <i class="fas fa-map-marker-alt"></i> ${o.address}
      </div>
      <div class="order-products">
        ${o.items.map(i => `${i.name} × ${i.qty}`).join(', ')}
      </div>
      <div class="order-total">${formatPrice(o.total)} so'm · ${o.payment}</div>
      <div>
        <span class="order-status status-${o.status}">
          ${o.status === 'new' ? '🕐 Yangi' : '✅ Bajarildi'}
        </span>
        ${o.status === 'new'
          ? `<button class="btn-status" onclick="markDone('${o.id}')">✓ Bajarildi</button>`
          : ''}
      </div>
    </div>
  `).join('');
}

function markDone(id) {
  const o = orders.find(x => x.id === id);
  if (o) { o.status = 'done'; saveData(); renderAdminOrders(); }
}

// ---- TOAST ----
function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  setTimeout(() => t.className = 'toast', 3000);
}
