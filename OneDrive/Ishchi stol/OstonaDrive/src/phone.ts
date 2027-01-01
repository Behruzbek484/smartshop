import { CAR_SPECS, CarId, CREATOR_NAME, LandmarkDef, QualityMode, TimeMode, VILLAGERS, WeatherMode } from './config';

export type PhoneApp = 'home' | 'map' | 'taxi' | 'garage' | 'hospital' | 'contacts' | 'settings';

export interface PhoneCallbacks {
  getState: () => {
    money: number;
    playerHp: number;
    carId: CarId;
    carHp: number;
    carFuel: number;
    carColor: string;
    timeMode: TimeMode;
    weatherMode: WeatherMode;
    qualityMode: QualityMode;
    taxiActive: boolean;
    taxiPhase: 'pickup' | 'dropoff';
    taxiPassenger: string;
    taxiDestName: string;
    taxiFare: number;
    fines: number;
  };
  getLandmarks: () => LandmarkDef[];
  drawFullMap: (canvas: HTMLCanvasElement) => void;
  selectCar: (id: CarId) => void;
  setCarColor: (hex: string) => void;
  repairCar: () => void;
  refuelCar: () => void;
  callTaxi: () => void;
  cancelTaxi: () => void;
  callAmbulance: () => void;
  callContact: (name: string, greeting: string) => void;
  setTimeMode: (mode: TimeMode) => void;
  setWeatherMode: (mode: WeatherMode) => void;
  setQualityMode: (mode: QualityMode) => void;
  teleportTo: (x: number, z: number) => void;
  payFines: () => void;
}

const WEATHER_LABELS: Record<WeatherMode, string> = {
  sunny: 'Quyoshli',
  cloudy: 'Bulutli',
  rain: "Yomg'irli",
  fog: 'Tumanli',
  windy: 'Shamolli',
};

const TIME_LABELS: Record<TimeMode, string> = {
  morning: 'Ertalab',
  day: 'Kunduz',
  sunset: 'Kechqurun',
  night: 'Tun',
};

const QUALITY_LABELS: Record<QualityMode, string> = {
  low: 'Past',
  medium: "O'rtacha",
  high: 'Yuqori',
};

export class PhoneUI {
  private overlay = document.getElementById('phone-overlay')!;
  private screen = document.getElementById('phone-screen')!;
  private clockEl = document.getElementById('phone-clock')!;
  private currentApp: PhoneApp = 'home';
  private cb: PhoneCallbacks;
  public isOpen = false;

  constructor(cb: PhoneCallbacks) {
    this.cb = cb;
    document.getElementById('phone-close')?.addEventListener('click', () => this.close());
    document.getElementById('phone-home')?.addEventListener('click', () => this.openApp('home'));
    document.getElementById('phone-back')?.addEventListener('click', () => this.openApp('home'));
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });
  }

  public toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  public open(app: PhoneApp = 'home') {
    this.isOpen = true;
    this.overlay.classList.remove('hidden');
    this.updateClock();
    this.openApp(app);
  }

  public close() {
    this.isOpen = false;
    this.overlay.classList.add('hidden');
  }

  private updateClock() {
    const d = new Date();
    this.clockEl.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  public openApp(app: PhoneApp) {
    this.currentApp = app;
    const s = this.cb.getState();

    if (app === 'home') {
      this.screen.innerHTML = `
        <div style="text-align:center;padding:8px 0 4px;">
          <div style="font-size:11px;color:#6ee7b7;font-weight:800;">OSTONA OS • ${CREATOR_NAME}</div>
          <div style="font-size:18px;font-weight:900;margin-top:2px;">${s.money.toLocaleString('uz-UZ')} so'm</div>
          <div style="font-size:11px;color:#94a3b8;">${CAR_SPECS[s.carId].name} • Holat ${Math.round(s.carHp)}% • Yoqilg'i ${Math.round(s.carFuel)}%</div>
        </div>
        <div class="phone-grid">
          <div class="app-tile" data-app="map"><div class="app-icon">🗺️</div><div class="app-name">Xarita (GPS)</div></div>
          <div class="app-tile" data-app="taxi"><div class="app-icon">🚕</div><div class="app-name">Taksi</div></div>
          <div class="app-tile" data-app="garage"><div class="app-icon">🚗</div><div class="app-name">Mashinalar</div></div>
          <div class="app-tile" data-app="hospital"><div class="app-icon">🏥</div><div class="app-name">Kasalxona 103</div></div>
          <div class="app-tile" data-app="contacts"><div class="app-icon">📞</div><div class="app-name">Kontaktlar</div></div>
          <div class="app-tile" data-app="settings"><div class="app-icon">🌦️</div><div class="app-name">Ob-havo / Sozlamalar</div></div>
        </div>
      `;
      this.screen.querySelectorAll('.app-tile').forEach((el) => {
        el.addEventListener('click', () => {
          this.openApp(el.getAttribute('data-app') as PhoneApp);
        });
      });
      return;
    }

    if (app === 'map') {
      const lms = this.cb.getLandmarks();
      this.screen.innerHTML = `
        <h3 style="font-size:14px;margin-bottom:8px;">🗺️ Ostona qishlog'i xaritasi</h3>
        <canvas id="phone-map-canvas" width="276" height="240" style="width:100%;border-radius:12px;border:1px solid rgba(255,255,255,0.2);background:#0c1724;"></canvas>
        <div style="margin-top:8px;">
          ${lms
            .map(
              (l) => `
            <div class="phone-list-item" style="display:flex;justify-content:space-between;align-items:center;">
              <span>${l.icon} <b>${l.shortName}</b></span>
              <button class="phone-btn" data-tp="${l.x},${l.z}" style="width:auto;margin:0;padding:4px 10px;">Borish</button>
            </div>`
            )
            .join('')}
        </div>
      `;
      const mc = document.getElementById('phone-map-canvas') as HTMLCanvasElement;
      if (mc) this.cb.drawFullMap(mc);
      this.screen.querySelectorAll('[data-tp]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [x, z] = btn.getAttribute('data-tp')!.split(',').map(Number);
          this.cb.teleportTo(x, z);
          this.close();
        });
      });
      return;
    }

    if (app === 'taxi') {
      this.screen.innerHTML = `
        <h3 style="font-size:14px;margin-bottom:8px;">🚕 Ostona Taksi</h3>
        <div class="phone-list-item">
          ${
            s.taxiActive
              ? `<div><b>Holat:</b> ${s.taxiPhase === 'pickup' ? "Yo'lovchini oling" : 'Manzilga yetkazing'}</div>
                 <div><b>Yo'lovchi:</b> ${s.taxiPassenger}</div>
                 <div><b>Manzil:</b> ${s.taxiDestName}</div>
                 <div><b>Narx:</b> ${s.taxiFare.toLocaleString('uz-UZ')} so'm</div>
                 <button class="phone-btn danger" id="btn-cancel-taxi">Buyurtmani bekor qilish</button>`
              : `<div>Hozir faol buyurtma yo'q. Mahalla bolalaridan yangi buyurtma oling!</div>
                 <button class="phone-btn warn" id="btn-new-taxi">Yangi buyurtma olish</button>`
          }
        </div>
      `;
      document.getElementById('btn-new-taxi')?.addEventListener('click', () => {
        this.cb.callTaxi();
        this.close();
      });
      document.getElementById('btn-cancel-taxi')?.addEventListener('click', () => {
        this.cb.cancelTaxi();
        this.openApp('taxi');
      });
      return;
    }

    if (app === 'garage') {
      const ids: CarId[] = ['burgut', 'buxanka', 'comfort'];
      this.screen.innerHTML = `
        <h3 style="font-size:14px;margin-bottom:8px;">🚗 Mashinalar</h3>
        ${ids
          .map((id) => {
            const spec = CAR_SPECS[id];
            const active = s.carId === id;
            return `
              <div class="phone-list-item" style="${active ? 'border-color:#10b981;' : ''}">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <div><b>${spec.name}</b> <small style="color:#94a3b8;">(${spec.brand})</small></div>
                  ${active ? '<span style="color:#34d399;font-size:11px;font-weight:800;">Tanlangan</span>' : ''}
                </div>
                <div style="font-size:10px;color:#94a3b8;margin-top:2px;">${spec.subtitle}</div>
                <button class="phone-btn" data-car="${id}">${active ? 'Shu mashinada' : 'Tanlash / Haydash'}</button>
              </div>
            `;
          })
          .join('')}
        <div class="phone-list-item">
          <div><b>Rang tanlash (${CAR_SPECS[s.carId].name}):</b></div>
          <div class="swatch-row">
            ${CAR_SPECS[s.carId].colors
              .map(
                (c) =>
                  `<div class="swatch" data-color="${c.hex}" title="${c.name}" style="background:${c.hex};"></div>`
              )
              .join('')}
          </div>
        </div>
        <div class="phone-list-item">
          <div><b>Holat:</b> ${Math.round(s.carHp)}% • <b>Yoqilg'i:</b> ${Math.round(s.carFuel)}%</div>
          <button class="phone-btn warn" id="btn-repair-car">🔧 Ta'mirlash (10 000 so'm)</button>
          <button class="phone-btn" id="btn-refuel-car">⛽ Yoqilg'i quyish (8 000 so'm)</button>
        </div>
      `;
      this.screen.querySelectorAll('[data-car]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.cb.selectCar(btn.getAttribute('data-car') as CarId);
          this.openApp('garage');
        });
      });
      this.screen.querySelectorAll('[data-color]').forEach((sw) => {
        sw.addEventListener('click', () => {
          this.cb.setCarColor(sw.getAttribute('data-color')!);
        });
      });
      document.getElementById('btn-repair-car')?.addEventListener('click', () => {
        this.cb.repairCar();
        this.openApp('garage');
      });
      document.getElementById('btn-refuel-car')?.addEventListener('click', () => {
        this.cb.refuelCar();
        this.openApp('garage');
      });
      return;
    }

    if (app === 'hospital') {
      this.screen.innerHTML = `
        <h3 style="font-size:14px;margin-bottom:8px;">🏥 Ostona Kasalxonasi (103)</h3>
        <div class="phone-list-item">
          <div><b>Sog'lig'ingiz:</b> ${Math.round(s.playerHp)}%</div>
          <button class="phone-btn danger" id="btn-call-103">🚑 Tez yordam chaqirish</button>
        </div>
        <div class="phone-list-item">
          <div><b>Uchastkavoy jarimalari:</b> ${s.fines.toLocaleString('uz-UZ')} so'm</div>
          ${s.fines > 0 ? `<button class="phone-btn warn" id="btn-pay-fines">Jarimani to'lash</button>` : `<div style="font-size:11px;color:#34d399;margin-top:4px;">Jarima yo'q!</div>`}
        </div>
      `;
      document.getElementById('btn-call-103')?.addEventListener('click', () => {
        this.cb.callAmbulance();
        this.close();
      });
      document.getElementById('btn-pay-fines')?.addEventListener('click', () => {
        this.cb.payFines();
        this.openApp('hospital');
      });
      return;
    }

    if (app === 'contacts') {
      this.screen.innerHTML = `
        <h3 style="font-size:14px;margin-bottom:8px;">📞 Kontaktlar (${VILLAGERS.length})</h3>
        <div class="phone-list-item" style="border-color:#f59e0b;">
          <b>🗽 ${CREATOR_NAME} (Siz)</b>
          <div style="font-size:10px;color:#fde68a;">O'yin muallifi • Asosiy qahramon</div>
        </div>
        ${VILLAGERS.map(
          (v) => `
          <div class="phone-list-item" style="display:flex;justify-content:space-between;align-items:center;${v.isUchastkavoy ? 'border-color:#10b981;' : ''}">
            <div>
              <b>${v.isUchastkavoy ? '🛡️ ' : ''}${v.name}</b>
              <div style="font-size:10px;color:#94a3b8;">${v.phone}</div>
            </div>
            <button class="phone-btn" data-call="${v.id}" style="width:auto;margin:0;padding:5px 9px;">Qo'ng'iroq</button>
          </div>`
        ).join('')}
      `;
      this.screen.querySelectorAll('[data-call]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = Number(btn.getAttribute('data-call'));
          const person = VILLAGERS.find((x) => x.id === id);
          if (person) {
            this.cb.callContact(person.name, person.greeting);
            this.close();
          }
        });
      });
      return;
    }

    if (app === 'settings') {
      this.screen.innerHTML = `
        <h3 style="font-size:14px;margin-bottom:8px;">🌦️ Ob-havo, Vaqt va Grafika</h3>
        <div class="phone-list-item">
          <div style="margin-bottom:6px;"><b>Ob-havo:</b> ${WEATHER_LABELS[s.weatherMode]}</div>
          <button class="phone-btn" data-weather="sunny">☀️ Quyoshli</button>
          <button class="phone-btn" data-weather="cloudy" style="background:#475569;">☁️ Bulutli</button>
          <button class="phone-btn" data-weather="rain" style="background:#0284c7;">🌧️ Yomg'irli</button>
          <button class="phone-btn" data-weather="fog" style="background:#64748b;">🌫️ Tumanli</button>
          <button class="phone-btn" data-weather="windy" style="background:#0f766e;">💨 Shamolli</button>
        </div>
        <div class="phone-list-item">
          <div style="margin-bottom:6px;"><b>Vaqt:</b> ${TIME_LABELS[s.timeMode]}</div>
          <button class="phone-btn" data-time="morning" style="background:#0891b2;">🌅 Ertalab</button>
          <button class="phone-btn" data-time="day">☀️ Kunduz</button>
          <button class="phone-btn warn" data-time="sunset">🌇 Kechqurun</button>
          <button class="phone-btn" data-time="night" style="background:#1e3a8a;">🌙 Tun</button>
        </div>
        <div class="phone-list-item">
          <div style="margin-bottom:6px;"><b>Grafika sifati:</b> ${QUALITY_LABELS[s.qualityMode]}</div>
          <button class="phone-btn" data-qual="low" style="background:#475569;">Past (Tez)</button>
          <button class="phone-btn" data-qual="medium" style="background:#0e7490;">O'rtacha</button>
          <button class="phone-btn" data-qual="high">Yuqori (Realistik)</button>
        </div>
      `;
      this.screen.querySelectorAll('[data-weather]').forEach((b) => {
        b.addEventListener('click', () => {
          this.cb.setWeatherMode(b.getAttribute('data-weather') as WeatherMode);
          this.openApp('settings');
        });
      });
      this.screen.querySelectorAll('[data-time]').forEach((b) => {
        b.addEventListener('click', () => {
          this.cb.setTimeMode(b.getAttribute('data-time') as TimeMode);
          this.openApp('settings');
        });
      });
      this.screen.querySelectorAll('[data-qual]').forEach((b) => {
        b.addEventListener('click', () => {
          this.cb.setQualityMode(b.getAttribute('data-qual') as QualityMode);
          this.openApp('settings');
        });
      });
    }
  }
}
