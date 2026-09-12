// ===================================================================
// STANDART MAHSULOTLAR RO'YXATI
// Bu ro'yxat faqat "birinchi marta" ochilganda ishlatiladi. Admin
// panelda qo'shgan/o'zgartirgan narsalaring brauzer xotirasida
// (localStorage) saqlanadi va shu ro'yxatning o'rnini bosadi.
// ===================================================================
const defaultProducts = [
  { id: 1, name: "SmartWatch X1", price: 890000, category: "Elektronika", img: "https://picsum.photos/seed/smartwatch/400/400" },
  { id: 2, name: "Wireless Headphones Pro", price: 650000, category: "Elektronika", img: "https://picsum.photos/seed/headphonespro/400/400" },
  { id: 3, name: "SmartPhone Lite 128GB", price: 3200000, category: "Elektronika", img: "https://picsum.photos/seed/smartphonelite/400/400" },
  { id: 4, name: "Portable Speaker Mini", price: 420000, category: "Elektronika", img: "https://picsum.photos/seed/speakermini/400/400" },
  { id: 5, name: "Gaming Mouse RGB", price: 280000, category: "Elektronika", img: "https://picsum.photos/seed/gamingmouse/400/400" },
  { id: 6, name: "Mechanical Keyboard K6", price: 540000, category: "Elektronika", img: "https://picsum.photos/seed/keyboardk6/400/400" },
  { id: 7, name: "Avto orkim tozalagich", price: 190000, category: "Avtotovarlar", img: "https://picsum.photos/seed/carvacuum/400/400" },
  { id: 8, name: "Avtomobil telefon ushlagichi", price: 85000, category: "Avtotovarlar", img: "https://picsum.photos/seed/carholder/400/400" },
  { id: 9, name: "Salon uchun aromat", price: 35000, category: "Avtotovarlar", img: "https://picsum.photos/seed/carperfume/400/400" },
  { id: 10, name: "Sport krossovka Air", price: 460000, category: "Kiyim-kechak", img: "https://picsum.photos/seed/sneakers/400/400" },
  { id: 11, name: "Erkaklar kurtkasi", price: 620000, category: "Kiyim-kechak", img: "https://picsum.photos/seed/jacket/400/400" },
  { id: 12, name: "Elektr choynak 1.7L", price: 210000, category: "Uy-ro'zg'or", img: "https://picsum.photos/seed/kettle/400/400" },
  { id: 13, name: "Blender kompakt", price: 260000, category: "Uy-ro'zg'or", img: "https://picsum.photos/seed/blender/400/400" }
];

// ===================================================================
// SAQLASH TIZIMI (localStorage)
// Admin panelda "Saqlash/Qo'shish/O'chirish" qilganingda shu funksiyalar
// orqali brauzer xotirasiga yoziladi, sayt ochilganda shu yerdan o'qiladi.
// MUHIM: localStorage har bir BRAUZERGA/QURILMAGA alohida — ya'ni sen
// telefoningda qo'shgan mahsulot boshqa odamning brauzerida ko'rinmaydi.
// Buni hamma uchun ishlashi uchun kelajakda haqiqiy backend/baza kerak
// bo'ladi. Hozircha shaxsiy loyihang uchun yetarli.
// ===================================================================
const STORAGE_KEY = "smartshop_products";

function getProducts() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.warn("localStorage o'qib bo'lmadi:", e);
  }
  return JSON.parse(JSON.stringify(defaultProducts));
}

function saveProducts(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch (e) {
    console.warn("localStorage'ga yozib bo'lmadi:", e);
    return false;
  }
}
