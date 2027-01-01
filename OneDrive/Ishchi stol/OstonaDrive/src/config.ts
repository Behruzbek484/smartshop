export type CarId = 'burgut' | 'buxanka' | 'comfort';
export type WeatherMode = 'sunny' | 'cloudy' | 'rain' | 'fog' | 'windy';
export type TimeMode = 'morning' | 'day' | 'sunset' | 'night';
export type QualityMode = 'low' | 'medium' | 'high';

export interface CarSpec {
  id: CarId;
  name: string;
  brand: string;
  emblemLetter: string;
  subtitle: string;
  maxSpeedKmh: number;
  accel: number;
  brake: number;
  steerSpeed: number;
  mass: number;
  hp: number;
  fuelCapacity: number;
  fuelBurnRate: number;
  length: number;
  width: number;
  height: number;
  wheelRadius: number;
  wheelBase: number;
  trackWidth: number;
  groundClearance: number;
  colors: { name: string; hex: string }[];
  defaultColor: string;
  price: number;
}

/**
 * Uchta asosiy o'zbek avtomobili (original nom va logo bilan):
 * - Burgut (Tracker 2)
 * - Buxanka (Damas)
 * - Comfort (Cobalt)
 */
export const CAR_SPECS: Record<CarId, CarSpec> = {
  burgut: {
    id: 'burgut',
    name: 'Burgut',
    brand: 'OSTONA MOTORS',
    emblemLetter: 'B',
    subtitle: 'Krossover • Kuchli dvigatel',
    maxSpeedKmh: 165,
    accel: 13.5,
    brake: 20,
    steerSpeed: 2.35,
    mass: 1350,
    hp: 100,
    fuelCapacity: 100,
    fuelBurnRate: 0.42,
    length: 4.27,
    width: 1.79,
    height: 1.62,
    wheelRadius: 0.36,
    wheelBase: 2.57,
    trackWidth: 1.56,
    groundClearance: 0.22,
    defaultColor: '#e9ecef',
    colors: [
      { name: 'Oq marvarid', hex: '#f1f3f5' },
      { name: 'Qora tungi', hex: '#1c1f24' },
      { name: 'Qizil olov', hex: '#a61e2a' },
      { name: "Ko'k metall", hex: '#1e4e79' },
      { name: 'Kumush kul', hex: '#8c96a0' },
    ],
    price: 0,
  },
  buxanka: {
    id: 'buxanka',
    name: 'Buxanka',
    brand: 'XORAZM AUTO',
    emblemLetter: 'X',
    subtitle: 'Mikroavtobus • Tejamkor taksi',
    maxSpeedKmh: 112,
    accel: 9.2,
    brake: 16,
    steerSpeed: 2.85,
    mass: 860,
    hp: 100,
    fuelCapacity: 100,
    fuelBurnRate: 0.28,
    length: 3.49,
    width: 1.44,
    height: 1.92,
    wheelRadius: 0.29,
    wheelBase: 1.84,
    trackWidth: 1.24,
    groundClearance: 0.19,
    defaultColor: '#f5f4ef',
    colors: [
      { name: 'Sut oq', hex: '#f5f4ef' },
      { name: 'Qaymoq rang', hex: '#e8dec6' },
      { name: 'Kumush', hex: '#b8c0c8' },
      { name: 'Yashil', hex: '#3b6e5c' },
    ],
    price: 0,
  },
  comfort: {
    id: 'comfort',
    name: 'Comfort',
    brand: 'QORAQUM MOTORS',
    emblemLetter: 'C',
    subtitle: 'Sedan • Ravon va tezkor',
    maxSpeedKmh: 175,
    accel: 12.8,
    brake: 19,
    steerSpeed: 2.45,
    mass: 1190,
    hp: 100,
    fuelCapacity: 100,
    fuelBurnRate: 0.36,
    length: 4.48,
    width: 1.74,
    height: 1.51,
    wheelRadius: 0.33,
    wheelBase: 2.62,
    trackWidth: 1.52,
    groundClearance: 0.17,
    defaultColor: '#dce3ea',
    colors: [
      { name: 'Oq', hex: '#eef2f5' },
      { name: 'Mokriy asfalt', hex: '#4f5964' },
      { name: "To'q ko'k", hex: '#1e3a5f' },
      { name: 'Qora', hex: '#181a1e' },
      { name: 'Bordo', hex: '#6d1d2c' },
    ],
    price: 0,
  },
};

export interface VillagerConfig {
  id: number;
  name: string;
  age: number;
  heightScale: number;
  shirtColor: string;
  pantsColor: string;
  skinColor: string;
  hat?: boolean;
  isUchastkavoy?: boolean;
  role: string;
  greeting: string;
  phone: string;
}

export const CREATOR_NAME = 'Behruzbek';

/**
 * 11 ta 15 yoshli o'g'il bola + Shohruzbek (13 yosh) + Uchastkavoy Bog'ibek
 * (Davronbek va Nuk Nuk alohida personaj!)
 */
export const VILLAGERS: VillagerConfig[] = [
  {
    id: 1,
    name: 'Kamron Pishik',
    age: 15,
    heightScale: 0.96,
    shirtColor: '#2d6a4f',
    pantsColor: '#1f2933',
    skinColor: '#d9a77e',
    role: '15 yosh • Mahalla bolasi',
    greeting: 'Salom Behruzbek! Bugun mashinada aylanamizmi?',
    phone: '+998 91 401-01-15',
  },
  {
    id: 2,
    name: 'Mustafo Mashka',
    age: 15,
    heightScale: 0.98,
    shirtColor: '#1d3557',
    pantsColor: '#222831',
    skinColor: '#d29d74',
    role: '15 yosh • Mahalla bolasi',
    greeting: "Assalomu alaykum! Ostona yo'llari bugun zo'r ekan!",
    phone: '+998 91 401-02-15',
  },
  {
    id: 3,
    name: 'Muhammadjon Stolba',
    age: 15,
    heightScale: 1.13,
    shirtColor: '#8d2a2a',
    pantsColor: '#2b2d42',
    skinColor: '#deb28d',
    role: "15 yosh • Baland bo'yli bola",
    greeting: "Ey Behruzbek! Meni choyxonaga tashlab qo'ya olasanmi?",
    phone: '+998 91 401-03-15',
  },
  {
    id: 4,
    name: 'Shoqqi Peshsha',
    age: 15,
    heightScale: 0.79, // bo'yi boshqalardan sal pastroq
    shirtColor: '#b5651d',
    pantsColor: '#2f3542',
    skinColor: '#d09b70',
    role: "15 yosh • Kichikroq bo'yli bola",
    greeting: "Salom do'stim! Tezroq hayda, taksi qilayapmizmi?",
    phone: '+998 91 401-04-15',
  },
  {
    id: 5,
    name: "Dima O'rmon",
    age: 15,
    heightScale: 0.97,
    shirtColor: '#3d5a80',
    pantsColor: '#1e293b',
    skinColor: '#dcb089',
    role: '15 yosh • Mahalla bolasi',
    greeting: "Salom! Kanal bo'yi juda salqin bo'lib turibdi.",
    phone: '+998 91 401-05-15',
  },
  {
    id: 6,
    name: 'Davronbek',
    age: 15,
    heightScale: 0.96,
    shirtColor: '#6d597a',
    pantsColor: '#2e294e',
    skinColor: '#e2b895',
    role: '15 yosh • Mahalla bolasi',
    greeting: 'Assalomu alaykum Behruzbek! Ishlaring yaxshimi?',
    phone: '+998 91 401-06-15',
  },
  {
    id: 7,
    name: 'Nuk Nuk',
    age: 15,
    heightScale: 0.94,
    shirtColor: '#0e7490',
    pantsColor: '#1f2937',
    skinColor: '#dfb18c',
    role: '15 yosh • Mahalla bolasi',
    greeting: 'Salom! Burgut mashinang juda chiroyli chiqibdi!',
    phone: '+998 91 401-07-15',
  },
  {
    id: 8,
    name: "Daddi Qo'y",
    age: 15,
    heightScale: 0.95,
    shirtColor: '#457b9d',
    pantsColor: '#1d2d44',
    skinColor: '#d7a27a',
    hat: true,
    role: '15 yosh • Mahalla bolasi',
    greeting: "Salom! Ostonabobo tomonga o'tib keldik.",
    phone: '+998 91 401-08-15',
  },
  {
    id: 9,
    name: 'Behruz Pishqa',
    age: 15,
    heightScale: 0.98,
    shirtColor: '#588157',
    pantsColor: '#344e41',
    skinColor: '#d8a880',
    role: '15 yosh • Mahalla bolasi',
    greeting: 'Yaxshimisan Behruzbek! Buxankada aylanamizmi?',
    phone: '+998 91 401-09-15',
  },
  {
    id: 10,
    name: 'Akrom Shamol Parrik',
    age: 15,
    heightScale: 0.99,
    shirtColor: '#bc6c25',
    pantsColor: '#283618',
    skinColor: '#cfa078',
    role: '15 yosh • Mahalla bolasi',
    greeting: 'Salom! Shamol qattiq esyapti, ehtiyot bo‘lib hayda!',
    phone: '+998 91 401-10-15',
  },
  {
    id: 11,
    name: 'Latif Bobo',
    age: 15,
    heightScale: 0.94,
    shirtColor: '#374151',
    pantsColor: '#111827',
    skinColor: '#d7a67d',
    hat: true,
    role: '15 yosh • Mahalla bolasi',
    greeting: "Assalomu alaykum! Qishloq tinch, hammasi zo'r.",
    phone: '+998 91 401-11-15',
  },
  {
    id: 12,
    name: 'Shohruzbek',
    age: 13,
    heightScale: 0.82,
    shirtColor: '#0284c7',
    pantsColor: '#1e293b',
    skinColor: '#e0b48e',
    role: "13 yosh • Kichik do'st",
    greeting: 'Salom aka! Meni ham mashinada aylantirib keling!',
    phone: '+998 91 401-12-13',
  },
  {
    id: 13,
    name: "Bog'ibek",
    age: 34,
    heightScale: 1.04,
    shirtColor: '#1f4a32',
    pantsColor: '#14261c',
    skinColor: '#d6a37c',
    isUchastkavoy: true,
    role: "Uchastkavoy noziri (patrul mashinasida)",
    greeting: "Qoidani buzmay haydang! Ostonada tartib bo'lishi kerak.",
    phone: '102 / +998 62 325-02-02',
  },
];

export interface LandmarkDef {
  id: string;
  name: string;
  shortName: string;
  x: number;
  z: number;
  color: string;
  icon: string;
}
