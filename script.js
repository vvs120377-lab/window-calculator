'use strict';

/* ============================================================
   1. ПРАЙС, СПРАВОЧНИКИ, СОСТОЯНИЕ
   ============================================================ */

const BASE_PRICES = {
  base_m2: 6500,
  type_1: 0,
  type_2: 1800,
  type_3: 3400,
  type_balcony: 4500,
  profile_3: 1,
  profile_5: 1.2,
  profile_6: 1.45,
  glass_1: 1,
  glass_2: 1.15,
  glass_energy: 1.3,
  open_blind: 0,
  open_turn: 2500,
  open_tilt: 3800,
  sill_m: 1200,
  drip_m: 600,
  slopes: 1800,
  mosquito: 1100,
  install: 3500,
  delivery_city: 1000,
  delivery_region: 2500,
};

const PRICE_KEYS = new Set(Object.keys(BASE_PRICES));
let prices = { ...BASE_PRICES };

const TYPE_LABELS = {
  type_1: 'Одностворчатое',
  type_2: 'Двухстворчатое',
  type_3: 'Трёхстворчатое',
  type_balcony: 'Балконный блок',
};

const PROFILE_LABELS = {
  profile_3: 'Стандарт 3 камеры',
  profile_5: 'Комфорт 5 камер',
  profile_6: 'Премиум 6 камер',
};

const GLASS_LABELS = {
  glass_1: 'Однокамерный',
  glass_2: 'Двухкамерный',
  glass_energy: 'Энергосберегающий',
};

const OPENING_LABELS = {
  open_blind: 'Глухое',
  open_turn: 'Поворотное',
  open_tilt: 'Поворотно-откидное',
};

const DELIVERY_LABELS = {
  pickup: 'Самовывоз',
  delivery_city: 'По городу',
  delivery_region: 'По области',
};

const state = {
  type: 'type_1',
  width: 1400,
  height: 1400,
  profile: 'profile_3',
  glass: 'glass_1',
  opening: 'open_blind',
  extras: { sill_m: false, drip_m: false, slopes: false, mosquito: false, install: false },
  delivery: 'pickup',
};

const WIDTH_MIN = 500;
const WIDTH_MAX = 3000;
const HEIGHT_MIN = 500;
const HEIGHT_MAX = 2500;

/* ============================================================
   2. DOM И ФОРМАТИРОВАНИЕ
   ============================================================ */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const DOM = {
  widthRange: $('#widthRange'),
  heightRange: $('#heightRange'),
  widthNum: $('#widthNum'),
  heightNum: $('#heightNum'),
  areaValue: $('#areaValue'),
  preview: $('#preview'),
  previewSvg: $('#previewSvg'),
  previewMeta: $('#previewMeta'),
  totalValue: $('#totalValue'),
  totalNote: $('#totalNote'),
  totalBox: $('#totalBox'),
  breakdown: $('#breakdown'),
  formula: $('#formula'),
  deliverySelect: $('#deliverySelect'),
  ctaBtn: $('#ctaBtn'),
  priceUrl: $('#priceUrl'),
  syncBtn: $('#syncBtn'),
  syncNote: $('#syncNote'),
  priceStatus: $('#priceStatus'),
  modal: $('#modal'),
  modalSummary: $('#modalSummary'),
  leadForm: $('#leadForm'),
  leadName: $('#leadName'),
  leadPhone: $('#leadPhone'),
  nameField: $('#nameField'),
  phoneField: $('#phoneField'),
  nameError: $('#nameError'),
  phoneError: $('#phoneError'),
  submitBtn: $('#submitBtn'),
  successTotal: $('#successTotal'),
};

const nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

function money(value) {
  const n = Number.isFinite(value) ? Math.round(value) : 0;
  return nf.format(n) + '\u00A0₽';
}

/** Число с запятой и без хвостовых нулей: 1.2 → «1,2» */
function num(value, digits = 2) {
  if (!Number.isFinite(value)) return '0';
  const fixed = value.toFixed(digits).replace(/\.?0+$/, '');
  return (fixed === '' || fixed === '-0' ? '0' : fixed).replace('.', ',');
}

/** Число с фиксированными знаками: 1.96 → «1,96» */
function numFixed(value, digits = 2) {
  return (Number.isFinite(value) ? value : 0).toFixed(digits).replace('.', ',');
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/* ============================================================
   3. РАСЧЁТ
   ============================================================ */

function getArea() {
  return Math.max(0.5, (state.width / 1000) * (state.height / 1000));
}

function compute() {
  const area = getArea();
  const baseRate = prices.base_m2 ?? 0;
  const profileCoef = prices[state.profile] ?? 1;
  const glassCoef = prices[state.glass] ?? 1;

  const areaCost = baseRate * area;
  const profileCost = areaCost * profileCoef;
  const glassCost = profileCost * glassCoef;

  const construction = prices[state.type] ?? 0;
  const opening = prices[state.opening] ?? 0;
  const meters = state.width / 1000;

  const extras = [];
  if (state.extras.sill_m) {
    extras.push({
      key: 'sill_m',
      label: 'Подоконник ПВХ',
      note: `${numFixed(meters)} пог. м × ${money(prices.sill_m)}`,
      value: (prices.sill_m ?? 0) * meters,
    });
  }
  if (state.extras.drip_m) {
    extras.push({
      key: 'drip_m',
      label: 'Отлив металлический',
      note: `${numFixed(meters)} пог. м × ${money(prices.drip_m)}`,
      value: (prices.drip_m ?? 0) * meters,
    });
  }
  if (state.extras.slopes) {
    extras.push({ key: 'slopes', label: 'Откосы комплект', value: prices.slopes ?? 0 });
  }
  if (state.extras.mosquito) {
    extras.push({ key: 'mosquito', label: 'Москитная сетка', value: prices.mosquito ?? 0 });
  }

  const services = [];
  if (state.extras.install) {
    services.push({ key: 'install', label: 'Монтаж под ключ', value: prices.install ?? 0 });
  }
  const deliveryValue = state.delivery === 'pickup' ? 0 : prices[state.delivery] ?? 0;
  if (deliveryValue > 0) {
    services.push({ key: state.delivery, label: `Доставка · ${DELIVERY_LABELS[state.delivery]}`, value: deliveryValue });
  }

  const extrasTotal = extras.reduce((sum, item) => sum + item.value, 0);
  const servicesTotal = services.reduce((sum, item) => sum + item.value, 0);
  const total = glassCost + construction + opening + extrasTotal + servicesTotal;

  return {
    area,
    baseRate,
    profileCoef,
    glassCoef,
    areaCost,
    profileCost,
    glassCost,
    construction,
    opening,
    meters,
    extras,
    extrasTotal,
    services,
    servicesTotal,
    total,
  };
}

/* ============================================================
   4. ГОЛОГРАФИЧЕСКИЙ ПРЕВЬЮ
   ============================================================ */

const r1 = (v) => Math.round(v * 10) / 10;

function renderPreview(c) {
  const VW = 420;
  const AREA_W = 250;
  const AREA_H = 190;
  const AREA_Y = 28;

  const ratio = state.width / state.height;
  let fw;
  let fh;
  if (AREA_W / AREA_H > ratio) {
    fh = AREA_H;
    fw = AREA_H * ratio;
  } else {
    fw = AREA_W;
    fh = AREA_W / ratio;
  }
  const x = (VW - fw) / 2;
  const y = AREA_Y + (AREA_H - fh) / 2;

  const pad = Math.max(5, Math.min(9, fw * 0.03));
  const ix = x + pad;
  const iy = y + pad;
  const iw = fw - pad * 2;
  const ih = fh - pad * 2;
  const gap = Math.max(2.5, iw * 0.012);

  const handleMark = (sx, sy, sw, sh, edge) => {
    const hh = Math.min(18, Math.max(10, sh * 0.16));
    const hx = edge === 'left' ? sx + 4 : sx + sw - 7;
    const hy = sy + sh / 2 - hh / 2;
    return `<rect class="pv-handle" x="${r1(hx)}" y="${r1(hy)}" width="2.6" height="${r1(hh)}" rx="1.3"/>`;
  };

  const sash = (sx, sy, sw, sh, edge) =>
    `<rect class="pv-sash" x="${r1(sx)}" y="${r1(sy)}" width="${r1(sw)}" height="${r1(sh)}" rx="2"/>` +
    (edge ? handleMark(sx, sy, sw, sh, edge) : '');

  const parts = [];

  if (state.type === 'type_1') {
    parts.push(sash(ix, iy, iw, ih, 'right'));
  } else if (state.type === 'type_2') {
    const w2 = (iw - gap) / 2;
    parts.push(sash(ix, iy, w2, ih, 'right'));
    parts.push(sash(ix + w2 + gap, iy, w2, ih, 'left'));
  } else if (state.type === 'type_3') {
    const w3 = (iw - gap * 2) / 3;
    parts.push(sash(ix, iy, w3, ih, 'right'));
    parts.push(sash(ix + w3 + gap, iy, w3, ih, 'left'));
    parts.push(sash(ix + (w3 + gap) * 2, iy, w3, ih, 'left'));
  } else {
    const doorW = Math.max(18, iw * 0.42);
    const winX = ix + doorW + gap;
    const winW = iw - doorW - gap;
    const transomH = Math.max(10, ih * 0.28);
    const hh = Math.min(16, ih * 0.12);
    parts.push(`<rect class="pv-sash" x="${r1(ix)}" y="${r1(iy)}" width="${r1(doorW)}" height="${r1(ih)}" rx="2"/>`);
    parts.push(
      `<rect class="pv-handle" x="${r1(ix + doorW - 7)}" y="${r1(iy + ih * 0.54 - hh / 2)}" width="2.6" height="${r1(hh)}" rx="1.3"/>`
    );
    parts.push(sash(winX, iy, winW, transomH, ''));
    parts.push(sash(winX, iy + transomH + gap, winW, ih - transomH - gap, 'left'));
  }

  const dimY = y + fh + 22;
  const dimX = x + fw + 22;

  const brackets = [
    `M${r1(x - 8)} ${r1(y - 8)} h12 M${r1(x - 8)} ${r1(y - 8)} v12`,
    `M${r1(x + fw + 8)} ${r1(y - 8)} h-12 M${r1(x + fw + 8)} ${r1(y - 8)} v12`,
    `M${r1(x - 8)} ${r1(y + fh + 8)} h12 M${r1(x - 8)} ${r1(y + fh + 8)} v-12`,
    `M${r1(x + fw + 8)} ${r1(y + fh + 8)} h-12 M${r1(x + fw + 8)} ${r1(y + fh + 8)} v-12`,
  ]
    .map((d) => `<path class="pv-bracket" d="${d}"/>`)
    .join('');

  const dimensions = `
    <line class="pv-dim-guide" x1="${r1(x)}" y1="${r1(y + fh + 5)}" x2="${r1(x)}" y2="${r1(dimY + 8)}"/>
    <line class="pv-dim-guide" x1="${r1(x + fw)}" y1="${r1(y + fh + 5)}" x2="${r1(x + fw)}" y2="${r1(dimY + 8)}"/>
    <line class="pv-dim-line" x1="${r1(x)}" y1="${r1(dimY)}" x2="${r1(x + fw)}" y2="${r1(dimY)}" marker-start="url(#pvArrow)" marker-end="url(#pvArrow)"/>
    <text class="pv-dim-text" x="${r1(x + fw / 2)}" y="${r1(dimY + 14)}" text-anchor="middle">${state.width} мм</text>
    <line class="pv-dim-guide" x1="${r1(x + fw + 5)}" y1="${r1(y)}" x2="${r1(dimX + 8)}" y2="${r1(y)}"/>
    <line class="pv-dim-guide" x1="${r1(x + fw + 5)}" y1="${r1(y + fh)}" x2="${r1(dimX + 8)}" y2="${r1(y + fh)}"/>
    <line class="pv-dim-line" x1="${r1(dimX)}" y1="${r1(y)}" x2="${r1(dimX)}" y2="${r1(y + fh)}" marker-start="url(#pvArrow)" marker-end="url(#pvArrow)"/>
    <text class="pv-dim-text" text-anchor="middle" transform="translate(${r1(dimX + 15)}, ${r1(y + fh / 2)}) rotate(-90)">${state.height} мм</text>
  `;

  DOM.previewSvg.innerHTML = `
    <defs>
      <linearGradient id="pvFrameGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#7df9ff"/>
        <stop offset="45%" stop-color="#00f0ff"/>
        <stop offset="100%" stop-color="#8b5cf6"/>
      </linearGradient>
      <linearGradient id="pvGlass" x1="0" y1="0" x2="0.7" y2="1">
        <stop offset="0%" stop-color="rgba(0,240,255,0.16)"/>
        <stop offset="55%" stop-color="rgba(10,30,60,0.38)"/>
        <stop offset="100%" stop-color="rgba(139,92,246,0.18)"/>
      </linearGradient>
      <filter id="pvGlow" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="3.2" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
      <filter id="pvGlowSoft" x="-60%" y="-60%" width="220%" height="220%">
        <feGaussianBlur stdDeviation="1.6" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
      <marker id="pvArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M0.5 1.2 L9 5 L0.5 8.8 Z" fill="#00f0ff"/>
      </marker>
    </defs>
    ${brackets}
    <rect class="pv-frame" x="${r1(x)}" y="${r1(y)}" width="${r1(fw)}" height="${r1(fh)}" rx="4"/>
    ${parts.join('')}
    ${dimensions}
    <text class="pv-tag" x="${r1(x)}" y="${r1(y - 12)}">${TYPE_LABELS[state.type].toUpperCase()}</text>
  `;

  DOM.previewSvg.setAttribute(
    'aria-label',
    `Схема окна «${TYPE_LABELS[state.type]}»: ширина ${state.width} мм, высота ${state.height} мм, площадь ${numFixed(c.area)} квадратных метра`
  );
}

/* ============================================================
   5. СМЕТА, ФОРМУЛА, АНИМАЦИЯ ИТОГА
   ============================================================ */

const bdRow = (label, note, value) => `
  <div class="bd-row">
    <div class="bd-label">${label}${note ? `<small>${note}</small>` : ''}</div>
    <div class="bd-value${value > 0.4 ? '' : ' zero'}">${money(value)}</div>
  </div>`;

function renderBreakdown(c) {
  let html = '<div class="bd-group">База за площадь</div>';
  html += bdRow('Площадь', `${numFixed(c.area)} м² × ${money(c.baseRate)}/м²`, c.areaCost);

  const profileDelta = c.profileCost - c.areaCost;
  if (profileDelta > 0.4) {
    html += bdRow(`Профиль · ${PROFILE_LABELS[state.profile]}`, `коэффициент ×${num(c.profileCoef)}`, profileDelta);
  }

  const glassDelta = c.glassCost - c.profileCost;
  if (glassDelta > 0.4) {
    html += bdRow(`Стеклопакет · ${GLASS_LABELS[state.glass]}`, `коэффициент ×${num(c.glassCoef)}`, glassDelta);
  }

  html += '<div class="bd-group">Конструкция и открывание</div>';
  html += bdRow(`Конструкция · ${TYPE_LABELS[state.type]}`, '', c.construction);
  html += bdRow(`Открывание · ${OPENING_LABELS[state.opening]}`, '', c.opening);

  if (c.extras.length) {
    html += '<div class="bd-group">Комплектующие</div>';
    c.extras.forEach((item) => {
      html += bdRow(item.label, item.note || '', item.value);
    });
  }

  if (c.services.length) {
    html += '<div class="bd-group">Услуги и доставка</div>';
    c.services.forEach((item) => {
      html += bdRow(item.label, item.note || '', item.value);
    });
  }

  html += `
    <div class="bd-row bd-total-row">
      <div class="bd-label">Итого по смете</div>
      <div class="bd-value">${money(c.total)}</div>
    </div>`;

  DOM.breakdown.innerHTML = html;
}

function renderFormula(c) {
  const line1 =
    `<b>${money(c.baseRate)}</b>/м² <span class="op">×</span> <b>${numFixed(c.area)}</b> м² ` +
    `<span class="op">×</span> <b>${num(c.profileCoef)}</b> <span class="op">×</span> <b>${num(c.glassCoef)}</b>`;
  const line2 =
    `<span class="op">+</span> конструкция <b>${money(c.construction)}</b> ` +
    `<span class="op">+</span> открывание <b>${money(c.opening)}</b>`;
  const line3 =
    `<span class="op">+</span> комплектующие <b>${money(c.extrasTotal)}</b> ` +
    `<span class="op">+</span> услуги <b>${money(c.servicesTotal)}</b>`;
  DOM.formula.innerHTML = `${line1}<br>${line2}<br>${line3}<br><span class="op">=</span> <b class="res">${money(c.total)}</b>`;
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let shownTotal = 0;
let totalFrame = 0;
let lastTotal = -1;

function animateTotal(target) {
  const to = Math.round(target);

  if (reduceMotion) {
    shownTotal = to;
    DOM.totalValue.textContent = money(to);
    return;
  }

  cancelAnimationFrame(totalFrame);
  const from = shownTotal;
  if (from === to) {
    DOM.totalValue.textContent = money(to);
    return;
  }

  const delta = to - from;
  const duration = Math.min(820, 320 + Math.abs(delta) * 0.022);
  const start = performance.now();

  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const value = from + delta * eased;
    shownTotal = value;
    DOM.totalValue.textContent = money(value);
    if (t < 1) {
      totalFrame = requestAnimationFrame(step);
    } else {
      shownTotal = to;
      DOM.totalValue.textContent = money(to);
    }
  };

  totalFrame = requestAnimationFrame(step);
}

function flashTotal() {
  DOM.totalBox.classList.remove('is-pulse');
  void DOM.totalBox.offsetWidth;
  DOM.totalBox.classList.add('is-pulse');
}

function updateExtrasAmounts(c) {
  const amounts = { sill_m: 0, drip_m: 0, slopes: 0, mosquito: 0, install: 0 };
  c.extras.forEach((item) => {
    if (item.key in amounts) amounts[item.key] = item.value;
  });
  if (state.extras.install) amounts.install = prices.install ?? 0;

  Object.keys(amounts).forEach((key) => {
    const el = document.querySelector(`[data-amount="${key}"]`);
    if (!el) return;
    const value = amounts[key];
    el.textContent = value > 0 ? '+ ' + money(value) : '0\u00A0₽';
    el.classList.toggle('is-on', value > 0);
  });
}

function renderAll() {
  const c = compute();
  renderPreview(c);
  renderBreakdown(c);
  renderFormula(c);
  animateTotal(c.total);

  const rounded = Math.round(c.total);
  if (lastTotal >= 0 && rounded !== lastTotal) flashTotal();
  lastTotal = rounded;

  DOM.areaValue.textContent = `${numFixed(c.area)} м²`;
  DOM.previewMeta.textContent = `${state.width} × ${state.height} мм · ${numFixed(c.area)} м² · ${TYPE_LABELS[state.type]}`;
  DOM.totalNote.textContent = `≈ ${money(c.total / c.area)} за м²`;

  updateExtrasAmounts(c);
  if (isModalOpen()) updateModalSummary(c);
}

/* ---------- выбранные состояния ---------- */

function syncSelectionUI() {
  $$('#typeGrid [data-key]').forEach((btn) => {
    const on = btn.dataset.key === state.type;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  $$('#profileSeg [data-key]').forEach((btn) => {
    const on = btn.dataset.key === state.profile;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  $$('#glassSeg [data-key]').forEach((btn) => {
    const on = btn.dataset.key === state.glass;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  $$('#openGrid [data-key]').forEach((btn) => {
    const on = btn.dataset.key === state.opening;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  $$('#extras input[data-extra]').forEach((input) => {
    input.checked = Boolean(state.extras[input.dataset.extra]);
  });
  if (DOM.deliverySelect) DOM.deliverySelect.value = state.delivery;
}

/* ---------- подписи цен ---------- */

function refreshPriceLabels() {
  $$('[data-price-key]').forEach((el) => {
    const key = el.dataset.priceKey;
    const value = prices[key] ?? 0;
    const format = el.dataset.priceFormat || 'add';

    if (format === 'coef') {
      el.textContent = '×' + num(value);
    } else if (format === 'perM') {
      el.textContent = money(value) + ' / пог. м';
    } else if (format === 'perM2') {
      el.textContent = money(value) + '/м²';
    } else if (format === 'option') {
      const label = el.dataset.label || '';
      el.textContent = value > 0 ? `${label} — + ${money(value)}` : `${label} — 0\u00A0₽`;
    } else if (format === 'plain') {
      el.textContent = money(value);
    } else {
      el.textContent = (value >= 0 ? '+' : '−') + money(Math.abs(value));
    }
  });
}

/* ---------- ползунки ---------- */

function updateRangeFill(range) {
  if (!range) return;
  const min = Number(range.min);
  const max = Number(range.max);
  const value = Number(range.value);
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  range.style.setProperty('--pct', pct.toFixed(2) + '%');
}

function setDimension(kind, rawValue, source) {
  const isWidth = kind === 'width';
  const min = isWidth ? WIDTH_MIN : HEIGHT_MIN;
  const max = isWidth ? WIDTH_MAX : HEIGHT_MAX;
  const value = clamp(Math.round(rawValue), min, max);

  state[kind] = value;

  const range = isWidth ? DOM.widthRange : DOM.heightRange;
  const input = isWidth ? DOM.widthNum : DOM.heightNum;

  if (source !== 'range' && range) range.value = String(value);
  if (source !== 'number' && input) input.value = String(value);

  updateRangeFill(range);
  renderAll();
}

/* ============================================================
   6. СИНХРОНИЗАЦИЯ ПРАЙСА С ЯНДЕКС ДИСКОМ
   ============================================================ */

function setStatus(mode, text) {
  if (!DOM.priceStatus) return;
  DOM.priceStatus.dataset.state = mode;
  const label = DOM.priceStatus.querySelector('.status-text');
  if (label) label.textContent = text;
}

function setNote(text, kind) {
  if (!DOM.syncNote) return;
  DOM.syncNote.textContent = text;
  DOM.syncNote.classList.toggle('is-error', kind === 'error');
  DOM.syncNote.classList.toggle('is-ok', kind === 'ok');
}

function setSyncLoading(loading) {
  if (!DOM.syncBtn) return;
  DOM.syncBtn.disabled = loading;
  DOM.syncBtn.classList.toggle('is-loading', loading);
}

function parsePrice(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;

  let text = String(raw).trim();
  if (!text) return null;

  text = text.replace(/[\s\u00A0]/g, '').replace(/[₽р]/gi, '');

  if (text.includes(',') && text.includes('.')) {
    text = text.replace(/\./g, '').replace(/,/g, '.');
  } else {
    text = text.replace(/,/g, '.');
  }

  text = text.replace(/[^0-9.\-]/g, '');
  if (!text || text === '-' || text === '.' || text === '-.') return null;

  const value = Number.parseFloat(text);
  return Number.isFinite(value) ? value : null;
}

function applyPriceRows(rows) {
  let updated = 0;
  let skipped = 0;
  const next = { ...prices };

  (rows || []).forEach((row) => {
    if (!Array.isArray(row) || row.length < 2) return;
    const key = String(row[0] ?? '')
      .replace(/^\uFEFF/, '')
      .trim()
      .toLowerCase();
    if (!PRICE_KEYS.has(key)) return;

    const value = parsePrice(row[1]);
    if (value === null || value < 0) {
      skipped += 1;
      return;
    }
    next[key] = value;
    updated += 1;
  });

  if (updated > 0) prices = next;
  return { updated, skipped };
}

function fetchWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  return fetch(url, { signal: controller.signal })
    .catch((error) => {
      if (error && error.name === 'AbortError') {
        throw new Error('превышено время ожидания ответа (сеть или Яндекс Диск не ответили)');
      }
      throw new Error('сетевая ошибка — не удалось получить данные по ссылке');
    })
    .finally(() => window.clearTimeout(timer));
}

async function syncPrice() {
  const url = (DOM.priceUrl?.value || '').trim();

  if (!url) {
    setNote('Вставьте публичную ссылку на файл прайса — например, https://disk.yandex.ru/i/…', 'error');
    DOM.priceUrl?.focus();
    return;
  }

  if (typeof XLSX === 'undefined') {
    prices = { ...BASE_PRICES };
    refreshPriceLabels();
    renderAll();
    setStatus('error', 'Базовый прайс');
    setNote('Библиотека SheetJS не загрузилась с CDN. Проверьте доступ к интернету и обновите страницу — используются базовые цены.', 'error');
    return;
  }

  setSyncLoading(true);
  setStatus('loading', 'Синхронизация…');
  setNote('Запрашиваем ссылку на скачивание у API Яндекс Диска…', '');

  try {
    const apiUrl =
      'https://cloud-api.yandex.net/v1/disk/public/resources/download?public_key=' + encodeURIComponent(url);

    const metaResponse = await fetchWithTimeout(apiUrl, 20000);

    if (!metaResponse.ok) {
      if (metaResponse.status === 404) {
        throw new Error('файл не найден — проверьте, что ссылка публичная и ведёт на таблицу prices');
      }
      if (metaResponse.status === 403) {
        throw new Error('доступ к файлу запрещён — включите публичный доступ по ссылке');
      }
      throw new Error(`Яндекс Диск вернул ошибку HTTP ${metaResponse.status}`);
    }

    let meta;
    try {
      meta = await metaResponse.json();
    } catch (error) {
      throw new Error('не удалось прочитать ответ Яндекс Диска (ожидался JSON)');
    }

    if (!meta || !meta.href) {
      throw new Error('ссылка не является публичной или файл недоступен для скачивания');
    }

    setNote('Скачиваем таблицу по выданной ссылке…', '');

    const fileResponse = await fetchWithTimeout(meta.href, 30000);
    if (!fileResponse.ok) {
      throw new Error(`не удалось скачать файл (HTTP ${fileResponse.status})`);
    }

    const buffer = await fileResponse.arrayBuffer();
    if (!buffer || buffer.byteLength === 0) {
      throw new Error('скачанный файл пуст');
    }

    setNote('Разбираем первый лист и обновляем цены…', '');

    let workbook;
    try {
      workbook = XLSX.read(buffer, { type: 'array' });
    } catch (error) {
      throw new Error('не удалось разобрать файл — нужен формат XLSX, XLS или CSV');
    }

    const sheetName = workbook.SheetNames && workbook.SheetNames[0];
    const sheet = sheetName ? workbook.Sheets[sheetName] : null;
    if (!sheet) {
      throw new Error('в файле нет листов с данными');
    }

    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null, blankrows: false });
    const result = applyPriceRows(rows);

    if (result.updated === 0) {
      throw new Error('в таблице не найдены знакомые ключи (столбец A — key, столбец B — значение)');
    }

    refreshPriceLabels();
    renderAll();

    setStatus('synced', 'Прайс синхронизирован с Яндекс Диском');
    const time = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    const skippedText = result.skipped ? ` · пропущено некорректных строк: ${result.skipped}` : '';
    setNote(`Обновлено позиций: ${result.updated}${skippedText} · ${time}. Смета пересчитана по новым ценам.`, 'ok');
  } catch (error) {
    console.warn('[price-sync]', error);
    prices = { ...BASE_PRICES };
    refreshPriceLabels();
    renderAll();
    setStatus('error', 'Базовый прайс');
    const reason = (error && error.message) || 'неизвестная ошибка';
    setNote(`Синхронизация не удалась: ${reason}. Оставлены базовые цены — смета продолжает работать.`, 'error');
  } finally {
    setSyncLoading(false);
  }
}

/* ============================================================
   7. МОДАЛЬНОЕ ОКНО ЗАЯВКИ
   ============================================================ */

let lastFocused = null;
let submitTimer = 0;

function isModalOpen() {
  return Boolean(DOM.modal && DOM.modal.classList.contains('is-open'));
}

function updateModalSummary(c = compute()) {
  if (!DOM.modalSummary) return;

  const extras = [];
  if (state.extras.sill_m) extras.push('подоконник');
  if (state.extras.drip_m) extras.push('отлив');
  if (state.extras.slopes) extras.push('откосы');
  if (state.extras.mosquito) extras.push('москитная сетка');
  if (state.extras.install) extras.push('монтаж');

  const deliveryPrice = state.delivery === 'pickup' ? 0 : prices[state.delivery] ?? 0;
  const deliveryText =
    state.delivery === 'pickup'
      ? 'Самовывоз · бесплатно'
      : `${DELIVERY_LABELS[state.delivery]} · + ${money(deliveryPrice)}`;

  const rows = [
    ['Конструкция', TYPE_LABELS[state.type]],
    ['Размер', `${state.width} × ${state.height} мм`],
    ['Площадь', `${numFixed(c.area)} м²`],
    ['Профиль', PROFILE_LABELS[state.profile]],
    ['Стеклопакет', GLASS_LABELS[state.glass]],
    ['Открывание', OPENING_LABELS[state.opening]],
    ['Комплектация', extras.length ? extras.join(', ') : 'не выбрана'],
    ['Доставка', deliveryText],
  ];

  DOM.modalSummary.innerHTML =
    rows.map(([label, value]) => `<div class="ms-row"><span>${label}</span><b>${value}</b></div>`).join('') +
    `<div class="ms-row ms-total"><span>Итого по смете</span><b>${money(c.total)}</b></div>`;
}

function openModal() {
  if (!DOM.modal) return;
  if (DOM.modal.classList.contains('is-success')) resetModal();
  lastFocused = document.activeElement;
  updateModalSummary();
  DOM.modal.classList.add('is-open');
  DOM.modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
  window.setTimeout(() => {
    if (isModalOpen()) DOM.leadName?.focus();
  }, 240);
}

function resetModal() {
  if (!DOM.modal) return;
  DOM.modal.classList.remove('is-success');
  DOM.leadForm?.reset();
  setFieldError(DOM.nameField, DOM.nameError, '');
  setFieldError(DOM.phoneField, DOM.phoneError, '');
  if (DOM.submitBtn) {
    DOM.submitBtn.disabled = false;
    DOM.submitBtn.classList.remove('is-loading');
  }
}

function closeModal() {
  if (!isModalOpen()) return;
  window.clearTimeout(submitTimer);
  DOM.modal.classList.remove('is-open');
  DOM.modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('no-scroll');
  if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  window.setTimeout(() => {
    if (!isModalOpen()) resetModal();
  }, 340);
}

function setFieldError(field, errorEl, message) {
  if (field) field.classList.toggle('has-error', Boolean(message));
  if (errorEl) errorEl.textContent = message || '';
}

function validateLeadForm() {
  let valid = true;
  const name = (DOM.leadName?.value || '').trim();
  const digits = (DOM.leadPhone?.value || '').replace(/\D/g, '');

  if (name.length < 2) {
    setFieldError(DOM.nameField, DOM.nameError, 'Укажите имя — минимум 2 символа');
    valid = false;
  } else {
    setFieldError(DOM.nameField, DOM.nameError, '');
  }

  if (digits.length !== 11) {
    setFieldError(DOM.phoneField, DOM.phoneError, 'Введите телефон в формате +7 (999) 123-45-67');
    valid = false;
  } else {
    setFieldError(DOM.phoneField, DOM.phoneError, '');
  }

  return valid;
}

function formatPhone(raw) {
  let digits = String(raw).replace(/\D/g, '');
  if (!digits) return '';
  if (digits[0] === '8') digits = '7' + digits.slice(1);
  if (digits[0] !== '7') digits = '7' + digits;
  digits = digits.slice(0, 11);

  let out = '+7';
  if (digits.length > 1) out += ' (' + digits.slice(1, 4);
  if (digits.length > 4) out += ') ' + digits.slice(4, 7);
  if (digits.length > 7) out += '-' + digits.slice(7, 9);
  if (digits.length > 9) out += '-' + digits.slice(9, 11);
  return out;
}

/* ============================================================
   8. СОБЫТИЯ
   ============================================================ */

function pulsePreview() {
  if (!DOM.preview) return;
  DOM.preview.classList.remove('flash');
  void DOM.preview.offsetWidth;
  DOM.preview.classList.add('flash');
}

$('#configurator')?.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-key]');
  if (!btn) return;
  const key = btn.dataset.key;
  if (!key) return;

  if (key in TYPE_LABELS) {
    if (state.type === key) return;
    state.type = key;
    syncSelectionUI();
    renderAll();
    pulsePreview();
  } else if (key in PROFILE_LABELS) {
    if (state.profile === key) return;
    state.profile = key;
    syncSelectionUI();
    renderAll();
  } else if (key in GLASS_LABELS) {
    if (state.glass === key) return;
    state.glass = key;
    syncSelectionUI();
    renderAll();
  } else if (key in OPENING_LABELS) {
    if (state.opening === key) return;
    state.opening = key;
    syncSelectionUI();
    renderAll();
  }
});

/* размеры */

function bindNumberInput(input, kind) {
  if (!input) return;

  input.addEventListener('input', () => {
    const raw = input.value.trim();
    if (raw === '') return;
    const value = Number(raw.replace(',', '.'));
    if (!Number.isFinite(value)) return;
    setDimension(kind, value, 'number');
  });

  input.addEventListener('blur', () => {
    const raw = input.value.trim();
    const parsed = raw === '' ? state[kind] : Number(raw.replace(',', '.'));
    if (!Number.isFinite(parsed)) {
      input.value = String(state[kind]);
      return;
    }
    setDimension(kind, parsed, 'number');
    input.value = String(state[kind]);
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      input.blur();
    }
  });
}

DOM.widthRange?.addEventListener('input', () => {
  setDimension('width', Number(DOM.widthRange.value), 'range');
});

DOM.heightRange?.addEventListener('input', () => {
  setDimension('height', Number(DOM.heightRange.value), 'range');
});

bindNumberInput(DOM.widthNum, 'width');
bindNumberInput(DOM.heightNum, 'height');

/* опции */

$('#extras')?.addEventListener('change', (event) => {
  const input = event.target.closest('input[data-extra]');
  if (!input) return;
  state.extras[input.dataset.extra] = input.checked;
  renderAll();
});

DOM.deliverySelect?.addEventListener('change', () => {
  state.delivery = DOM.deliverySelect.value;
  renderAll();
});

/* синхронизация */

DOM.syncBtn?.addEventListener('click', syncPrice);

DOM.priceUrl?.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    syncPrice();
  }
});

/* модальное окно */

DOM.ctaBtn?.addEventListener('click', openModal);

DOM.modal?.addEventListener('click', (event) => {
  const closer = event.target.closest('[data-close]');
  if (closer) closeModal();
});

document.addEventListener('keydown', (event) => {
  if (!isModalOpen()) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closeModal();
    return;
  }
  if (event.key !== 'Tab') return;

  const focusable = $$(
    '.modal-card button:not([disabled]), .modal-card input:not([disabled]), .modal-card [href], .modal-card select:not([disabled])',
    DOM.modal
  ).filter((el) => el.offsetParent !== null);

  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

DOM.leadName?.addEventListener('input', () => {
  if (DOM.leadName.value.trim().length >= 2) setFieldError(DOM.nameField, DOM.nameError, '');
});

DOM.leadPhone?.addEventListener('input', () => {
  DOM.leadPhone.value = formatPhone(DOM.leadPhone.value);
  const digits = DOM.leadPhone.value.replace(/\D/g, '');
  if (digits.length === 11) setFieldError(DOM.phoneField, DOM.phoneError, '');
});

DOM.leadPhone?.addEventListener('focus', () => {
  if (!DOM.leadPhone.value) DOM.leadPhone.value = '+7 (';
});

DOM.leadForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!validateLeadForm()) return;
  if (!DOM.submitBtn || DOM.submitBtn.classList.contains('is-loading')) return;

  DOM.submitBtn.classList.add('is-loading');
  DOM.submitBtn.disabled = true;
  DOM.successTotal.textContent = money(compute().total);

  window.clearTimeout(submitTimer);
  submitTimer = window.setTimeout(() => {
    DOM.submitBtn.classList.remove('is-loading');
    DOM.submitBtn.disabled = false;
    DOM.modal.classList.add('is-success');
    const closeBtn = DOM.modal.querySelector('.modal-close');
    if (closeBtn) closeBtn.focus();
  }, 1200);
});

/* ---------- свечение за курсором ---------- */

(function initCursorGlow() {
  const glow = $('#cursorGlow');
  if (!glow) return;
  if (window.matchMedia('(pointer: coarse)').matches) return;

  let targetX = -2000;
  let targetY = -2000;
  let currentX = -2000;
  let currentY = -2000;
  let frame = 0;

  const loop = () => {
    currentX += (targetX - currentX) * 0.16;
    currentY += (targetY - currentY) * 0.16;
    glow.style.transform = `translate3d(${currentX - 320}px, ${currentY - 320}px, 0)`;

    if (Math.abs(targetX - currentX) > 0.4 || Math.abs(targetY - currentY) > 0.4) {
      frame = requestAnimationFrame(loop);
    } else {
      frame = 0;
    }
  };

  window.addEventListener(
    'pointermove',
    (event) => {
      targetX = event.clientX;
      targetY = event.clientY;
      glow.classList.add('is-on');
      if (!frame) frame = requestAnimationFrame(loop);
    },
    { passive: true }
  );
})();

/* ============================================================
   9. СТАРТ
   ============================================================ */

function init() {
  refreshPriceLabels();
  syncSelectionUI();
  updateRangeFill(DOM.widthRange);
  updateRangeFill(DOM.heightRange);
  renderAll();
}

init();
