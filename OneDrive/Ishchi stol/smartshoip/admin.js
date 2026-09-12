// ===================================================================
// DIQQAT: bu oddiy, shaxsiy loyiha uchun mo'ljallangan himoya usuli.
// Parol shu faylda ochiq yozilgan. Chinakam xavfsiz admin panel uchun
// kelajakda backend (server) va haqiqiy autentifikatsiya kerak bo'ladi.
// ===================================================================
const ADMIN_PASSWORD = "smartshop2026";

// Joriy mahsulotlar - localStorage'dan (yoki birinchi marta bo'lsa standartdan)
let adminProducts = getProducts();
let nextId = adminProducts.length ? Math.max(...adminProducts.map(p => p.id)) + 1 : 1;

// ---------- Login ----------
document.getElementById("loginBtn").addEventListener("click", tryLogin);
document.getElementById("adminPassword").addEventListener("keydown", (e) => {
  if (e.key === "Enter") tryLogin();
});

function tryLogin() {
  const input = document.getElementById("adminPassword").value;
  if (input === ADMIN_PASSWORD) {
    document.getElementById("loginScreen").style.display = "none";
    document.getElementById("dashboard").style.display = "block";
    renderTable();
  } else {
    document.getElementById("loginError").textContent = "Parol noto'g'ri.";
  }
}

// ---------- Har o'zgarishdan keyin darhol saqlash ----------
function persist() {
  const ok = saveProducts(adminProducts);
  showStatus(ok);
}

function showStatus(ok) {
  const el = document.getElementById("saveStatus");
  el.textContent = ok ? "Saqlandi ✓" : "Saqlab bo'lmadi (brauzer xotirasi ishlamayapti)";
  el.className = ok ? "save-status ok" : "save-status error";
  clearTimeout(window._statusTimer);
  window._statusTimer = setTimeout(() => { el.textContent = ""; }, 2000);
}

// ---------- Jadvalni chizish ----------
function renderTable() {
  const body = document.getElementById("productTableBody");
  body.innerHTML = adminProducts.map(p => `
    <tr data-id="${p.id}">
      <td><img src="${p.img}" alt="${p.name}" class="admin-thumb"></td>
      <td><input type="text" class="edit-name" value="${p.name}"></td>
      <td><input type="text" class="edit-cat" value="${p.category || ""}"></td>
      <td><input type="number" class="edit-price" value="${p.price}"></td>
      <td>
        <button class="admin-save" title="Saqlash">Saqlash</button>
        <button class="admin-delete" title="O'chirish">O'chirish</button>
      </td>
    </tr>
  `).join("");

  body.querySelectorAll(".admin-save").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const row = e.target.closest("tr");
      const id = Number(row.dataset.id);
      const name = row.querySelector(".edit-name").value.trim();
      const category = row.querySelector(".edit-cat").value.trim();
      const price = Number(row.querySelector(".edit-price").value);
      const product = adminProducts.find(p => p.id === id);
      if (name) product.name = name;
      if (category) product.category = category;
      if (!isNaN(price) && price > 0) product.price = price;
      persist();
      renderTable();
    });
  });

  body.querySelectorAll(".admin-delete").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const row = e.target.closest("tr");
      const id = Number(row.dataset.id);
      adminProducts = adminProducts.filter(p => p.id !== id);
      persist();
      renderTable();
    });
  });
}

// ---------- Yangi mahsulot qo'shish ----------
document.getElementById("addProductBtn").addEventListener("click", () => {
  const name = document.getElementById("newName").value.trim();
  const category = document.getElementById("newCategory").value.trim() || "Boshqa";
  const price = Number(document.getElementById("newPrice").value);
  const img = document.getElementById("newImg").value.trim() || `https://picsum.photos/seed/product${nextId}/400/400`;

  if (!name || !price || price <= 0) {
    alert("Nomi va narxini to'g'ri kiriting.");
    return;
  }

  adminProducts.push({ id: nextId, name, category, price, img });
  nextId += 1;

  document.getElementById("newName").value = "";
  document.getElementById("newCategory").value = "";
  document.getElementById("newPrice").value = "";
  document.getElementById("newImg").value = "";

  persist();
  renderTable();
});

// ---------- Zaxira nusxa: kodni fayl qilib yuklab olish ----------
// (Boshqa qurilmada ham ko'rinishi uchun shu faylni products.js dagi
// defaultProducts o'rniga qo'yib qayta deploy qilsa bo'ladi)
document.getElementById("downloadBtn").addEventListener("click", () => {
  const fileContent = `const defaultProducts = ${JSON.stringify(adminProducts, null, 2)};\n`;
  const blob = new Blob([fileContent], { type: "text/javascript" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "defaultProducts.js";
  a.click();
  URL.revokeObjectURL(url);
});
