(() => {
  'use strict';

  const CATS = [
    'Plush & Apparel',
    'Leather & Textiles',
    'Resin & Jewelry',
    'Home & Glass',
    'Paper & Origami',
    'Soap & Fragrance',
  ];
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
  const BAG_KEY = 'craftlink_studio_bag_v1';
  const COUPON_KEY = 'craftlink_applied_coupon_v1';
  const CATALOGUE_KEY = 'craftlink_catalogue_v5';
  const CURR_KEY = 'craftlink_currency';
  const PER_PAGE = 12;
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

  const cfg = window.CRAFTLINK_CFG || {};
  const imgPrefix = cfg.imgPrefix || '/static/images/';

  let lang = 'en';
  let curr = 'HKD';
  let page = 1;
  let items = [];
  let bag = [];
  let coupon = null;

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[c]));
  const t = (en, tc) => (lang === 'en' ? en : tc);

  function pr(hkd) {
    const n = Number(hkd) || 0;
    return curr === 'HKD'
      ? 'HK$' + Math.round(n).toLocaleString('en-US')
      : 'US$' + (n / USD_RATE).toFixed(2);
  }

  function emojiFor(item) {
    const cat = String((item && item.cat) || '').toLowerCase();
    for (const k in CAT_EMOJI) {
      if (cat.includes(k)) return CAT_EMOJI[k];
    }
    return '🎁';
  }

  function parseSeed() {
    const el = document.getElementById('rawData');
    if (!el) return [];
    const lines = el.textContent
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith('#'));
    return lines.map((ln, i) => {
      const [en = '', tc = '', ci = '0', hk = '0', kw = ''] = ln.split('|').map((s) => s.trim());
      const n = String(i + 1).padStart(3, '0');
      return {
        sku: 'CL-' + n,
        en: en || 'Piece #' + (i + 1),
        tc: tc || en || '作品 #' + (i + 1),
        cat: CATS[+ci] || CATS[0],
        hk: Number(hk) || 250,
        kw,
        img: `${imgPrefix}pd_image${n}.jpg`,
      };
    });
  }

  function saveItems(l) {
    try { localStorage.setItem(CATALOGUE_KEY, JSON.stringify(l)); } catch (e) {}
  }

  function loadItems() {
    const seed = parseSeed();
    if (seed.length) {
      saveItems(seed);
      return seed;
    }
    try {
      const s = JSON.parse(localStorage.getItem(CATALOGUE_KEY) || 'null');
      if (Array.isArray(s) && s.length) return s;
    } catch (e) {}
    return [];
  }

  function loadBag() {
    try {
      const b = JSON.parse(localStorage.getItem(BAG_KEY) || '[]');
      if (Array.isArray(b)) {
        return b
          .filter((x) => x && x.sku)
          .map((x) => ({ ...x, sku: String(x.sku), qty: Math.max(1, parseInt(x.qty, 10) || 1) }));
      }
    } catch (e) {}
    return [];
  }

  function saveBag() {
    try { localStorage.setItem(BAG_KEY, JSON.stringify(bag)); } catch (e) {}
  }

  function loadCoupon() {
    try {
      const c = JSON.parse(localStorage.getItem(COUPON_KEY) || 'null');
      if (c && c.code && COUPONS[c.code]) return { code: c.code, ...COUPONS[c.code] };
    } catch (e) {}
    return null;
  }

  function saveCoupon(c) {
    try {
      if (c) localStorage.setItem(COUPON_KEY, JSON.stringify(c));
      else localStorage.removeItem(COUPON_KEY);
    } catch (e) {}
  }

  function validateCoupon(code, subtotal) {
    code = (code || '').trim().toUpperCase();
    if (!code) return { ok: false, msg: t('Enter a code.', '請輸入優惠碼。') };
    const d = COUPONS[code];
    if (!d) return { ok: false, msg: t('Code not recognised.', '優惠碼無效。') };
    if (d.min && subtotal < d.min) return { ok: false, msg: t('Needs subtotal ≥ ' + pr(d.min), '需小計滿 ' + pr(d.min)) };
    return { ok: true, coupon: { code, ...d } };
  }

  function discountOf(subtotal, c) {
    if (!c) return 0;
    if (c.type === 'percent') return Math.min((subtotal * c.value) / 100, c.max || 1e9);
    if (c.type === 'fixed') return Math.min(c.value, subtotal);
    return 0;
  }

  function bagTotals() {
    const subtotal = bag.reduce((s, e) => {
      const it = items.find((i) => i.sku === e.sku);
      const h = it ? it.hk : Number(e.priceHkd) || 0;
      return s + h * e.qty;
    }, 0);
    const discount = discountOf(subtotal, coupon);
    let shipping;
    if (coupon && coupon.freeShip) shipping = 0;
    else if (subtotal === 0 || subtotal >= FREE_SHIP) shipping = 0;
    else shipping = SHIP_HKD;
    const total = Math.max(0, subtotal - discount + shipping);
    return { subtotal, discount, shipping, total };
  }

  function addB(sku) {
    const e = bag.find((b) => b.sku === sku);
    if (e) e.qty = Math.min(99, e.qty + 1);
    else {
      const it = items.find((i) => i.sku === sku);
      bag.push({
        sku,
        name: it ? it.en : sku,
        nameEn: it ? it.en : '',
        nameTc: it ? it.tc : '',
        priceHkd: it ? it.hk : 0,
        img: it ? it.img : '',
        qty: 1,
      });
    }
    saveBag();
    renderBag();
  }

  function cq(sku, delta) {
    const e = bag.find((b) => b.sku === sku);
    if (!e) return;
    e.qty = Math.max(1, Math.min(99, e.qty + delta));
    saveBag();
    renderBag();
  }

  function removeB(sku) {
    bag = bag.filter((b) => b.sku !== sku);
    saveBag();
    renderBag();
  }

  function applyCouponFromDrawer() {
    const input = $('#drawerCouponInput');
    if (!input) return;
    const subtotal = bag.reduce((s, e) => {
      const it = items.find((i) => i.sku === e.sku);
      const h = it ? it.hk : Number(e.priceHkd) || 0;
      return s + h * e.qty;
    }, 0);
    const res = validateCoupon(input.value, subtotal);
    if (!res.ok) {
      const m = $('#drawerCouponMsg');
      if (m) {
        m.className = 'cmsg err';
        m.textContent = res.msg;
      }
      return;
    }
    coupon = res.coupon;
    saveCoupon(coupon);
    renderBag();
  }

  function removeCoupon() {
    coupon = null;
    saveCoupon(null);
    renderBag();
  }

  function renderBag() {
    const $l = $('#bList');
    if (!$l) return;
    $l.innerHTML = bag.length
      ? bag
          .map((e) => {
            const it = items.find((i) => i.sku === e.sku);
            const nm = it ? (lang === 'en' ? it.en : it.tc) : e.name || e.sku;
            const hkd = it ? it.hk : Number(e.priceHkd) || 0;
            return `<div class="bitem" data-sku="${esc(e.sku)}"><div style="min-width:0"><b style="font-size:.72rem">${esc(e.sku)}</b><span style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:170px">${esc(nm)}</span><small>${pr(hkd)} × ${e.qty}</small></div><div class="bi-r"><button type="button" data-qty="-1" data-sku="${esc(e.sku)}" ${e.qty <= 1 ? 'disabled' : ''}>−</button><span style="min-width:20px;text-align:center;font-weight:800">${e.qty}</span><button type="button" data-qty="1" data-sku="${esc(e.sku)}" ${e.qty >= 99 ? 'disabled' : ''}>+</button><button type="button" class="rm" data-rm="${esc(e.sku)}">✕</button></div></div>`;
          })
          .join('')
      : `<p class="muted">${t('Your bag is empty.', '購物袋是空的。')}</p>`;

    const cntEl = $('#bCnt');
    if (cntEl) cntEl.textContent = bag.reduce((s, e) => s + e.qty, 0);

    const { subtotal, discount, shipping, total } = bagTotals();
    const couponBlock = coupon
      ? `<div class="coupon-applied"><span>✓ ${esc(coupon.code)}</span><button type="button" data-rm-coupon>${t('Remove', '移除')}</button></div>`
      : `<div class="coupon-row"><input id="drawerCouponInput" placeholder="${t('Coupon code', '優惠碼')}" maxlength="20"><button type="button" data-apply-coupon>${t('Apply', '套用')}</button></div><div id="drawerCouponMsg" class="cmsg"></div>`;

    const totEl = $('#bTot');
    if (totEl) {
      totEl.innerHTML = bag.length
        ? `<div class="row"><span>${t('Subtotal', '小計')}</span><span>${pr(subtotal)}</span></div>${discount > 0 ? `<div class="row discount"><span>${t('Discount', '折扣')} (${esc(coupon.code)})</span><span>−${pr(discount)}</span></div>` : ''}<div class="row"><span>${t('Shipping', '運費')}</span><span>${shipping ? pr(shipping) : t('Free', '免費')}</span></div><div class="row big"><span>${t('Total', '總計')}</span><span>${pr(total)}</span></div>${couponBlock}`
        : '';
    }
  }

  function togBag(force) {
    const drw = $('#bDrw');
    const ovl = $('#ovl');
    const btn = $('#openBagBtn');
    if (!drw || !ovl) return;
    const open = force === undefined ? !drw.classList.contains('open') : !!force;
    drw.classList.toggle('open', open);
    ovl.classList.toggle('open', open);
    document.body.classList.toggle('overflow-hidden', open);
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) renderBag();
  }

  function filtered() {
    const q = ($('#qIn')?.value || '').trim().toLowerCase();
    const c = $('#cSel')?.value || 'ALL';
    const s = $('#sSel')?.value || 'sku';
    const sk = !!$('#skM')?.checked;
    let list = items.filter((x) => {
      if (sk && x.brk) return false;
      if (c !== 'ALL' && x.cat !== c) return false;
      if (!q) return true;
      const hay = `${x.sku} ${x.en} ${x.tc} ${x.cat} ${x.kw}`.toLowerCase();
      return q.split(/\s+/).every((w) => hay.includes(w));
    });
    if (s === 'asc') list.sort((a, b) => a.hk - b.hk);
    else if (s === 'desc') list.sort((a, b) => b.hk - a.hk);
    else list.sort((a, b) => a.sku.localeCompare(b.sku));
    return list;
  }

  function pageNumbers(cur, total) {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const out = [1];
    const s = Math.max(2, cur - 1);
    const e = Math.min(total - 1, cur + 1);
    if (s > 2) out.push('…');
    for (let i = s; i <= e; i++) out.push(i);
    if (e < total - 1) out.push('…');
    out.push(total);
    return out;
  }

  function pagerHtml(pages, start, shown, total) {
    const info = t(`Showing ${total ? start + 1 : 0}–${start + shown} of ${total} items`, `顯示第 ${total ? start + 1 : 0}–${start + shown} / ${total} 件作品`);
    const nums = pageNumbers(page, pages)
      .map((p) =>
        p === '…'
          ? '<span>…</span>'
          : `<button type="button" class="${p === page ? 'cur' : ''}" data-page="${p}" ${p === page ? 'aria-current="page"' : ''}>${p}</button>`
      )
      .join('');
    return `<div>${info}</div><div class="pbtns"><button type="button" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>‹ Prev</button>${nums}<button type="button" data-page="${page + 1}" ${page >= pages ? 'disabled' : ''}>Next ›</button></div>`;
  }

  function render() {
    const list = filtered();
    const total = list.length;
    const pages = Math.max(1, Math.ceil(total / PER_PAGE));
    if (page > pages) page = pages;
    const start = (page - 1) * PER_PAGE;
    const slice = list.slice(start, start + PER_PAGE);
    const grid = $('#grid');
    if (!grid) return;

    if (!slice.length) {
      grid.innerHTML = `<p class="empty">${t('No pieces match.', '找不到符合的作品。')}</p>`;
    } else {
      grid.innerHTML = slice
        .map((x, i) => {
          const name = lang === 'en' ? x.en : x.tc;
          const emoji = emojiFor(x);
          const ca = 'ca' + Math.floor(Math.random() * 10);
          const dl = (i * 0.045).toFixed(3) + 's';
          return `<article class="card ${ca}" data-sku="${esc(x.sku)}" style="animation-delay:${dl}"><div class="th" data-th="${esc(x.sku)}"><img src="${esc(x.img)}" alt="${esc(name)}" loading="lazy"><div class="emoji" aria-hidden="true">${emoji}</div><span class="sku">${esc(x.sku)}</span><span class="cat" title="${esc(x.cat)}">${esc(x.cat)}</span></div><div class="bd"><div class="tt" title="${esc(name)}">${esc(name)}</div><div class="ft"><span class="pr">${pr(x.hk)}</span><button type="button" class="add" data-add="${esc(x.sku)}">${t('+ Add', '+ 加入')}</button></div></div></article>`;
        })
        .join('');
    }
    const pTop = $('#pTop');
    const pBot = $('#pBot');
    if (pTop) pTop.innerHTML = pagerHtml(pages, start, slice.length, total);
    if (pBot) pBot.innerHTML = pagerHtml(pages, start, slice.length, total);
  }

  function updateChips() {
    const q = ($('#qIn')?.value || '').trim().toLowerCase();
    document.querySelectorAll('#cBar .chip').forEach((ch) => {
      const tag = (ch.dataset.tag || '').toLowerCase();
      ch.classList.toggle('active', q !== '' && tag === q);
    });
  }

  function gp(p) {
    page = Math.min(Math.ceil(filtered().length / PER_PAGE), Math.max(1, p));
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setL(l) {
    lang = l === 'tc' ? 'tc' : 'en';
    $('#bEn')?.classList.toggle('on', lang === 'en');
    $('#bTc')?.classList.toggle('on', lang === 'tc');
    render();
    renderBag();
  }

  function setC(c) {
    curr = c === 'USD' ? 'USD' : 'HKD';
    try { localStorage.setItem(CURR_KEY, curr); } catch (e) {}
    $('#bHk')?.classList.toggle('on', curr === 'HKD');
    $('#bUs')?.classList.toggle('on', curr === 'USD');
    render();
    renderBag();
  }

  function init() {
    const cats = [...new Set(items.map((x) => x.cat))];
    const cSel = $('#cSel');
    if (cSel) {
      cSel.innerHTML =
        `<option value="ALL">${t('All Categories', '全部類別')} (${items.length})</option>` +
        cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    }
    const cBar = $('#cBar');
    if (cBar) {
      cBar.innerHTML = ['Doll Couture', 'Hanfu', 'Origami', 'Soap', 'Stained Glass', 'Leather', 'Resin', 'Sakura', 'Indigo', 'Perfume']
        .map((tag) => `<span class="chip" data-tag="${esc(tag)}" tabindex="0">#${esc(tag)}</span>`)
        .join('');
    }
    updateChips();
    render();
  }

  function bindEvents() {
    $('#bEn')?.addEventListener('click', () => setL('en'));
    $('#bTc')?.addEventListener('click', () => setL('tc'));
    $('#bHk')?.addEventListener('click', () => setC('HKD'));
    $('#bUs')?.addEventListener('click', () => setC('USD'));
    $('#openBagBtn')?.addEventListener('click', () => togBag());
    $('#ovl')?.addEventListener('click', () => togBag(false));
    $('#closeBagBtn')?.addEventListener('click', () => togBag(false));

    $('#qIn')?.addEventListener('input', () => { page = 1; updateChips(); render(); });
    $('#cSel')?.addEventListener('change', () => { page = 1; updateChips(); render(); });
    $('#sSel')?.addEventListener('change', () => { page = 1; render(); });
    $('#skM')?.addEventListener('change', () => { page = 1; updateChips(); render(); });

    const main = $('#clMain');
    main?.addEventListener('click', (e) => {
      const el = e.target instanceof Element ? e.target : null;
      if (!el) return;
      const tg = el.closest('[data-tag]');
      if (tg) {
        try { tg.blur(); } catch (_) {}
        const q = $('#qIn');
        if (!q) return;
        const isSame = q.value.trim().toLowerCase() === tg.dataset.tag.toLowerCase();
        q.value = isSame ? '' : tg.dataset.tag;
        page = 1;
        updateChips();
        render();
        return;
      }
      const add = el.closest('[data-add]');
      if (add) { addB(add.dataset.add); return; }
      const pg = el.closest('[data-page]');
      if (pg && !pg.disabled) gp(+pg.dataset.page);
    });

    main?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const el = e.target instanceof Element ? e.target : null;
      if (!el) return;
      const tg = el.closest('[data-tag]');
      if (tg) {
        e.preventDefault();
        tg.blur();
        const q = $('#qIn');
        if (!q) return;
        const isSame = q.value.trim().toLowerCase() === tg.dataset.tag.toLowerCase();
        q.value = isSame ? '' : tg.dataset.tag;
        page = 1;
        updateChips();
        render();
      }
    });

    $('#grid')?.addEventListener(
      'error',
      (e) => {
        const img = e.target;
        if (!(img instanceof HTMLImageElement) || img.dataset.failed) return;
        img.dataset.failed = '1';
        img.closest('.th')?.classList.add('br');
      },
      true
    );

    $('#bList')?.addEventListener('click', (e) => {
      const el = e.target instanceof Element ? e.target : null;
      if (!el) return;
      const rm = el.closest('[data-rm]');
      if (rm) { removeB(rm.dataset.rm); return; }
      const qb = el.closest('[data-qty]');
      if (qb && !qb.disabled) cq(qb.dataset.sku, +qb.dataset.qty);
    });

    document.addEventListener('click', (e) => {
      const el = e.target instanceof Element ? e.target : null;
      if (!el) return;
      if (el.closest('[data-apply-coupon]')) applyCouponFromDrawer();
      else if (el.closest('[data-rm-coupon]')) removeCoupon();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target instanceof Element && e.target.id === 'drawerCouponInput') {
        e.preventDefault();
        applyCouponFromDrawer();
      }
    });
  }

async function fetchProductsFromApi() {
  try {
    const res = await fetch('/api/products');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const list = (data && data.products) || [];
    return list.map((p) => ({
      sku: p.sku || 'P-' + String(p.id).padStart(4, '0'),
      en: p.name || '',
      tc: p.name || '',
      cat: p.type || CATS[0],
      hk: Number(p.priceHkd) || 0,
      kw: p.courier || '',
      img: p.img || '',
      brk: false,
    }));
  } catch (e) {
    console.error('fetchProductsFromApi failed:', e);
    return [];
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  try { if (localStorage.getItem(CURR_KEY) === 'USD') curr = 'USD'; } catch (e) {}
  $('#bHk')?.classList.toggle('on', curr === 'HKD');
  $('#bUs')?.classList.toggle('on', curr === 'USD');

  items = await fetchProductsFromApi();
  if (!items.length) items = loadItems();

  bag = loadBag();
  coupon = loadCoupon();
  bindEvents();
  init();
  renderBag();
});
})();