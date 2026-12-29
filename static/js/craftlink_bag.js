(() => {
  'use strict';

  const BAG_KEY = 'craftlink_studio_bag_v1';
  const LAST_ORDER = 'craftlink_last_confirmed_order_v1';
  const CATALOGUE_KEY = 'craftlink_catalogue_v5';
  const COUPON_KEY = 'craftlink_applied_coupon_v1';
  const CURR_KEY = 'craftlink_currency';
  const USD_RATE = 7.8;
  const SHIP_HKD = 60;
  const FREE_SHIP = 1000;

  const COUPONS = {
    CRAFT10: { type: 'percent', value: 10, max: 200, freeShip: false },
    SAVE50: { type: 'fixed', value: 50, min: 500, freeShip: false },
    FREESHIP: { type: 'shipping', value: 0, freeShip: true },
    STUDIO15: { type: 'percent', value: 15, freeShip: false },
    CT_IS_GOOD: { type: 'percent', value: 50, freeShip: false },
    ERB_ALWAYS_HERE: { type: 'percent', value: 99, freeShip: false },
  };

  const CAT_EMOJI = {
    plush: '🧸',
    apparel: '🧸',
    leather: '🧵',
    textile: '🧵',
    resin: '💎',
    jewelry: '💎',
    glass: '🏺',
    home: '🏺',
    paper: '🎋',
    origami: '🎋',
    soap: '🧼',
    fragrance: '🧼',
  };

  

  const cfg = window.CRAFTLINK_BAG_CFG || {};
  const paymentUrl = cfg.paymentUrl || 'payment.html';
  const catalogueUrl = cfg.catalogueUrl || '/';
  const ordersApiUrl = cfg.ordersApiUrl || '/api/orders';
  const loginUrl = cfg.loginUrl || '/accounts/login/';
  const staticImgMap = window.CRAFTLINK_STATIC_IMG || {};

  let bag = [];
  let catalogue = [];
  let coupon = null;
  let curr = 'HKD';
  let submitting = false;

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[c]));
  const pr = (hkd) =>
    curr === 'HKD'
      ? 'HK$' + Math.round(Number(hkd) || 0).toLocaleString('en-US')
      : 'US$' + ((Number(hkd) || 0) / USD_RATE).toFixed(2);

  function getCsrfToken() {
    const match = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
  }

  function emojiFor(item) {
    const cat = String((item && item.cat) || '').toLowerCase();
    for (const k in CAT_EMOJI) {
      if (cat.includes(k)) return CAT_EMOJI[k];
    }
    return '🎁';
  }

  function loadBag() {
    try {
      const b = JSON.parse(localStorage.getItem(BAG_KEY) || '[]');
      return Array.isArray(b)
        ? b.filter((x) => x && x.sku).map((x) => ({ ...x, sku: String(x.sku), qty: Math.max(1, parseInt(x.qty, 10) || 1) }))
        : [];
    } catch (e) {
      return [];
    }
  }

  function saveBag() {
    try { localStorage.setItem(BAG_KEY, JSON.stringify(bag)); } catch (e) {}
  }

  function loadCatalogue() {
    try {
      const c = JSON.parse(localStorage.getItem(CATALOGUE_KEY) || 'null');
      return Array.isArray(c) ? c : [];
    } catch (e) {
      return [];
    }
  }

  function loadLastOrder() {
    try {
      return JSON.parse(localStorage.getItem(LAST_ORDER) || 'null');
    } catch (e) {
      return null;
    }
  }

  function priceOf(e) {
    const it = catalogue.find((i) => i.sku === e.sku);
    return it ? it.hk : Number(e.priceHkd) || 0;
  }

  function nameOf(e) {
    const it = catalogue.find((i) => i.sku === e.sku);
    return it ? it.en : e.name || e.sku;
  }

  function imgOf(e) {
    const it = catalogue.find((i) => i.sku === e.sku);
    if (it && it.img) return it.img;
    if (e && e.img) return e.img;
    return staticImgMap[e.sku] || '';
  }

  function catOf(e) {
    const it = catalogue.find((i) => i.sku === e.sku);
    return it ? it.cat : '';
  }

  function loadCouponFromStorage() {
    try {
      const c = JSON.parse(localStorage.getItem(COUPON_KEY) || 'null');
      if (c && c.code && COUPONS[c.code]) {
        const subtotal = bag.reduce((s, e) => s + priceOf(e) * e.qty, 0);
        const d = COUPONS[c.code];
        if (d.min && subtotal < d.min) return null;
        return { code: c.code, ...d };
      }
    } catch (e) {}
    return null;
  }

  function saveCoupon(c) {
    try {
      if (c) localStorage.setItem(COUPON_KEY, JSON.stringify(c));
      else localStorage.removeItem(COUPON_KEY);
    } catch (e) {}
  }

  function discountOf(subtotal, c) {
    if (!c) return 0;
    if (c.type === 'percent') return Math.min((subtotal * c.value) / 100, c.max || 1e9);
    if (c.type === 'fixed') return Math.min(c.value, subtotal);
    return 0;
  }

  function totals() {
    const subtotal = bag.reduce((s, e) => s + priceOf(e) * e.qty, 0);
    const discount = discountOf(subtotal, coupon);
    let shipping;
    if (coupon && coupon.freeShip) shipping = 0;
    else if (subtotal === 0 || subtotal >= FREE_SHIP) shipping = 0;
    else shipping = SHIP_HKD;
    const total = Math.max(0, subtotal - discount + shipping);
    return { subtotal, discount, shipping, total, count: bag.reduce((s, e) => s + e.qty, 0) };
  }

  function validateCoupon(code, subtotal) {
    code = (code || '').trim().toUpperCase();
    if (!code) return { ok: false, msg: 'Enter a code.' };
    const d = COUPONS[code];
    if (!d) return { ok: false, msg: 'Code not recognised.' };
    if (d.min && subtotal < d.min) return { ok: false, msg: 'Needs subtotal ≥ ' + pr(d.min) };
    return { ok: true, coupon: { code, ...d } };
  }

  function showOrderError(msg) {
    const wrap = $('#wrap');
    if (!wrap) return;
    let errEl = $('#orderErrMsg');
    if (!errEl) {
      errEl = document.createElement('div');
      errEl.id = 'orderErrMsg';
      errEl.className = 'cmsg err';
      errEl.style.marginTop = '10px';
      const btn = $('#confirmBtn');
      if (btn && btn.parentElement) btn.parentElement.appendChild(errEl);
      else wrap.prepend(errEl);
    }
    errEl.textContent = msg;
  }

  function render() {
    const wrap = $('#wrap');
    if (!wrap) return;

    if (!bag.length) {
      wrap.innerHTML = `<section class="card empty" style="grid-column:1/-1"><h2>Your bag is empty</h2><p>Add handcrafted pieces from the boutique first.</p><a href="${esc(catalogueUrl)}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#1d4ed8;color:#fff;text-decoration:none;font-weight:700">Browse boutique</a></section>`;
      return;
    }

    const { subtotal, discount, shipping, total, count } = totals();
    const itemsHtml = bag
      .map((e) => {
        const nm = nameOf(e);
        const img = imgOf(e);
        const hkd = priceOf(e);
        const cat = catOf(e);
        const emoji = emojiFor({ cat });
        return `<div class="item" data-sku="${esc(e.sku)}"><div class="thumb" data-th="${esc(e.sku)}">${img ? `<img src="${esc(img)}" alt="" onerror="this.style.display='none';this.parentElement.textContent='${emoji}'">` : emoji}</div><div><span class="sku">${esc(e.sku)}</span><div class="nm">${esc(nm)}</div><div style="font-size:.74rem;color:var(--muted);margin-top:2px">${pr(hkd)} each</div><div class="ctl"><div class="qty"><button type="button" data-qty="-1" data-sku="${esc(e.sku)}" ${e.qty <= 1 ? 'disabled' : ''}>−</button><span class="n">${e.qty}</span><button type="button" data-qty="1" data-sku="${esc(e.sku)}" ${e.qty >= 99 ? 'disabled' : ''}>+</button></div><button type="button" class="rm" data-rm="${esc(e.sku)}">Remove</button></div></div><div class="line">${pr(hkd * e.qty)}</div></div>`;
      })
      .join('');

    const discountRow = discount > 0 ? `<div class="srow discount"><span>Discount (${esc(coupon.code)})</span><b>−${pr(discount)}</b></div>` : '';
    const couponBlock = coupon
      ? `<div class="applied"><span>✓ ${esc(coupon.code)} applied</span><button type="button" id="removeCoupon">Remove</button></div>`
      : `<div class="crow"><input id="couponInput" placeholder="Enter code" maxlength="20"><button type="button" id="applyCoupon">Apply</button></div><div id="couponMsg" class="cmsg"></div><div class="hint">Try <code>CRAFT10</code> · <code>SAVE50</code> · <code>FREESHIP</code> · <code>STUDIO15</code> (15% off).</div>`;

    wrap.innerHTML = `<section class="card"><div class="hd"><h2>Your items (${count})</h2></div>${itemsHtml}</section><aside class="card"><div class="hd"><h2>Order Summary</h2></div><div class="bd"><div class="srow"><span>Items (${count})</span><b>${pr(subtotal)}</b></div><div class="srow"><span>Shipping</span><b>${shipping ? pr(shipping) : 'Free'}</b></div>${discountRow}<div class="coupon">${couponBlock}</div><div class="srow total"><span>Total</span><b>${pr(total)}</b></div><button type="button" id="confirmBtn" class="btn-primary">Confirm Studio Order → Payment</button></div></aside>`;
  }

  function changeQty(sku, delta) {
    const e = bag.find((b) => b.sku === sku);
    if (!e) return;
    e.qty = Math.max(1, Math.min(99, e.qty + delta));
    saveBag();
    render();
  }

  function removeItem(sku) {
    bag = bag.filter((b) => b.sku !== sku);
    saveBag();
    render();
  }

  function applyCoupon() {
    const input = $('#couponInput');
    if (!input) return;
    const subtotal = bag.reduce((s, e) => s + priceOf(e) * e.qty, 0);
    const res = validateCoupon(input.value, subtotal);
    if (!res.ok) {
      const m = $('#couponMsg');
      if (m) {
        m.className = 'cmsg err';
        m.textContent = res.msg;
      }
      return;
    }
    coupon = res.coupon;
    saveCoupon(coupon);
    render();
  }

  function removeCoupon() {
    coupon = null;
    saveCoupon(null);
    render();
  }

  function resetConfirmBtn(btn) {
    submitting = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Confirm Studio Order → Payment';
    }
  }

  async function confirmOrder() {
    if (!bag.length || submitting) return;
    submitting = true;

    const btn = $('#confirmBtn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Confirming…';
    }

    const { subtotal, discount, shipping, total, count } = totals();
    const prevOrder = loadLastOrder();
    const existingId = prevOrder && !prevOrder.paid && prevOrder.orderId ? prevOrder.orderId : null;

    const itemsPayload = bag.map((e) => {
      const it = catalogue.find((i) => i.sku === e.sku);
      return {
        sku: e.sku,
        nameEn: it ? it.en : e.nameEn || e.name || '',
        nameTc: it ? it.tc : e.nameTc || '',
        priceHkd: it ? it.hk : Number(e.priceHkd) || 0,
        qty: e.qty,
        img: imgOf(e),
      };
    });

    const deliveryPayload = {
      method: shipping === 0 && !(coupon && coupon.freeShip) && subtotal < FREE_SHIP ? 'pickup' : 'standard',
    };

    const payload = {
      ...(existingId ? { id: existingId } : {}),
      items: itemsPayload,
      delivery: deliveryPayload,
      subtotalHkd: subtotal,
      discountHkd: discount,
      shippingHkd: shipping,
      totalHkd: total,
      couponCode: coupon ? coupon.code : '',
      customerEmail: '',
    };

    try {
      const headers = { 'Content-Type': 'application/json' };
      const csrf = getCsrfToken();
      if (csrf) headers['X-CSRFToken'] = csrf;

      const res = await fetch(ordersApiUrl, {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.href = `${loginUrl}?next=${nextUrl}`;
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data || !data.ok || !data.ref) {
        resetConfirmBtn(btn);
        showOrderError(data.error || `Order confirmation failed (${res.status}). Please try again.`);
        return;
      }

      const snapshot = {
        ref: data.ref,
        orderId: data.orderId ?? null,
        dbEnabled: data.dbEnabled !== undefined ? !!data.dbEnabled : true,
        paid: false,
        count,
        currency: curr,
        subtotalHkd: subtotal,
        discountHkd: discount,
        shippingHkd: shipping,
        totalHkd: total,
        coupon: coupon ? coupon.code : '',
        delivery: deliveryPayload,
        items: itemsPayload.map((i) => ({
          sku: i.sku,
          name: i.nameEn || i.sku,
          nameEn: i.nameEn,
          nameTc: i.nameTc,
          priceHkd: i.priceHkd,
          img: i.img,
          qty: i.qty,
        })),
        confirmedAt: new Date().toISOString(),
      };

      try { localStorage.setItem(LAST_ORDER, JSON.stringify(snapshot)); } catch (e) {}
      bag = [];
      saveBag();
      saveCoupon(null);
      window.location.href = paymentUrl;
    } catch (err) {
      console.warn('Order API error:', err);
      resetConfirmBtn(btn);
      showOrderError('Network error while confirming order. Your bag is kept.');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    try { curr = localStorage.getItem(CURR_KEY) === 'USD' ? 'USD' : 'HKD'; } catch (e) {}
    const badge = $('#currBadge');
    if (badge) badge.textContent = curr === 'USD' ? 'US$' : 'HK$';

    bag = loadBag();
    catalogue = loadCatalogue();
    coupon = loadCouponFromStorage();
    render();
  });

  document.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target : null;
    if (!el) return;
    const qb = el.closest('[data-qty]');
    if (qb && !qb.disabled) { changeQty(qb.dataset.sku, +qb.dataset.qty); return; }
    const rm = el.closest('[data-rm]');
    if (rm) { removeItem(rm.dataset.rm); return; }
    if (el.closest('#applyCoupon')) { applyCoupon(); return; }
    if (el.closest('#removeCoupon')) { removeCoupon(); return; }
    if (el.closest('#confirmBtn')) { confirmOrder(); }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target instanceof Element && e.target.id === 'couponInput') {
      e.preventDefault();
      applyCoupon();
    }
  });
})();