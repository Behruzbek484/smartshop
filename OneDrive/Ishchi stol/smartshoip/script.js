// Mahsulotlar "products.js" fayldagi getProducts() orqali keladi
let products = getProducts();
let activeCategory = "Barchasi";
let cart = [];

// ---------- Kategoriya tablarini chizish ----------
function renderCategoryTabs() {
  const cats = ["Barchasi", ...new Set(products.map(p => p.category))];
  const tabsEl = document.getElementById("categoryTabs");
  tabsEl.innerHTML = cats.map(c => `
    <button class="cat-tab ${c === activeCategory ? "active" : ""}" data-cat="${c}">${c}</button>
  `).join("");

  tabsEl.querySelectorAll(".cat-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      activeCategory = btn.dataset.cat;
      renderCategoryTabs();
      renderProducts();
    });
  });
}

// ---------- Mahsulotlarni sahifaga chiqarish ----------
function renderProducts() {
  const grid = document.getElementById("productGrid");
  const list = activeCategory === "Barchasi"
    ? products
    : products.filter(p => p.category === activeCategory);

  if (list.length === 0) {
    grid.innerHTML = `<p class="cart-empty">Bu toifada hozircha mahsulot yo'q.</p>`;
    return;
  }

  grid.innerHTML = list.map(p => `
    <div class="product-card">
      <img src="${p.img}" alt="${p.name}">
      <div class="product-info">
        <div class="product-cat">${p.category || ""}</div>
        <div class="product-name">${p.name}</div>
        <div class="product-price">${formatPrice(p.price)} so'm</div>
        <button class="add-btn" data-id="${p.id}">Savatga qo'shish</button>
      </div>
    </div>
  `).join("");

  grid.querySelectorAll(".add-btn").forEach(btn => {
    btn.addEventListener("click", () => addToCart(Number(btn.dataset.id)));
  });
}

function formatPrice(n) {
  return n.toLocaleString("ru-RU");
}

// ---------- Savat funksiyalari ----------
function addToCart(id) {
  const product = products.find(p => p.id === id);
  const existing = cart.find(item => item.id === id);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ ...product, qty: 1 });
  }
  renderCart();
  openCart();
}

function removeFromCart(id) {
  cart = cart.filter(item => item.id !== id);
  renderCart();
}

function renderCart() {
  const itemsEl = document.getElementById("cartItems");
  const totalEl = document.getElementById("cartTotal");
  const countEl = document.getElementById("cartCount");

  if (cart.length === 0) {
    itemsEl.innerHTML = `<p class="cart-empty">Savatingiz hali bo'sh.</p>`;
  } else {
    itemsEl.innerHTML = cart.map(item => `
      <div class="cart-item">
        <img src="${item.img}" alt="${item.name}">
        <div class="cart-item-info">
          <div class="cart-item-name">${item.name}</div>
          <div class="cart-item-price">${item.qty} x ${formatPrice(item.price)} so'm</div>
        </div>
        <button class="remove-btn" data-id="${item.id}" aria-label="O'chirish">&times;</button>
      </div>
    `).join("");

    itemsEl.querySelectorAll(".remove-btn").forEach(btn => {
      btn.addEventListener("click", () => removeFromCart(Number(btn.dataset.id)));
    });
  }

  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  totalEl.textContent = formatPrice(total);
  countEl.textContent = count;
}

// ---------- Savat panelini ochish/yopish ----------
const cartDrawer = document.getElementById("cartDrawer");
const cartOverlay = document.getElementById("cartOverlay");

function openCart() {
  cartDrawer.classList.add("open");
  cartOverlay.classList.add("open");
}
function closeCart() {
  cartDrawer.classList.remove("open");
  cartOverlay.classList.remove("open");
}

document.getElementById("cartBtn").addEventListener("click", openCart);
document.getElementById("closeCart").addEventListener("click", closeCart);
cartOverlay.addEventListener("click", closeCart);

// ---------- Captcha (oddiy matematik tekshiruv) ----------
let captchaAnswer = 0;

function generateCaptcha() {
  const a = Math.floor(Math.random() * 8) + 1;
  const b = Math.floor(Math.random() * 8) + 1;
  captchaAnswer = a + b;
  document.getElementById("captchaLabel").textContent = `Tekshiruv: ${a} + ${b} = ?`;
  document.getElementById("captchaInput").value = "";
  document.getElementById("captchaError").textContent = "";
}

// ---------- Buyurtma modali ----------
const modalOverlay = document.getElementById("modalOverlay");
const orderForm = document.getElementById("orderForm");
const orderSuccess = document.getElementById("orderSuccess");

document.getElementById("checkoutBtn").addEventListener("click", () => {
  if (cart.length === 0) {
    alert("Avval savatga mahsulot qo'shing.");
    return;
  }
  orderForm.classList.remove("hide");
  orderSuccess.classList.remove("show");
  generateCaptcha();
  modalOverlay.classList.add("open");
  closeCart();
});

document.getElementById("closeModal").addEventListener("click", () => {
  modalOverlay.classList.remove("open");
});
modalOverlay.addEventListener("click", (e) => {
  if (e.target === modalOverlay) modalOverlay.classList.remove("open");
});

orderForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const userAnswer = Number(document.getElementById("captchaInput").value.trim());

  if (userAnswer !== captchaAnswer) {
    document.getElementById("captchaError").textContent = "Javob noto'g'ri, qaytadan urinib ko'ring.";
    generateCaptcha();
    return;
  }

  orderForm.classList.add("hide");
  orderSuccess.classList.add("show");
  cart = [];
  renderCart();
});

// ---------- Ishga tushirish ----------
renderCategoryTabs();
renderProducts();
renderCart();
