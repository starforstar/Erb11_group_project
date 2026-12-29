(() => {
  'use strict';

  const STRIPE_PK = 'pk_test_TYooMQauvdEDq54NiTphI7jx';
  const LAST_ORDER = 'craftlink_last_confirmed_order_v1';
  const CURR_KEY = 'craftlink_currency';
  const USD_RATE = 7.8;

  const cfg = window.CRAFTLINK_PAY_CFG || {};
  const bagUrl = cfg.bagUrl || 'bag.html';
  const catalogueUrl = cfg.catalogueUrl || '/';
  const loginUrl = cfg.loginUrl || '/accounts/login/';
  const paidApiUrlTemplate = cfg.paidApiUrl || '/api/orders/{ref}/paid';
  const allowDemoFallback = cfg.allowDemoFallback === true;

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[c]));

  function getCsrfToken() {
    const match = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
  }

  function buildPaidApiUrl(ref) {
    const encodedRef = encodeURIComponent(String(ref || ''));
    if (paidApiUrlTemplate.includes('{ref}')) {
      return paidApiUrlTemplate.replace('{ref}', encodedRef);
    }
    return paidApiUrlTemplate.replace(/\/?$/, '/') + encodedRef + '/paid';
  }

  function loadOrder() {
    try {
      const o = JSON.parse(localStorage.getItem(LAST_ORDER) || 'null');
      return o && Array.isArray(o.items) && o.items.length ? o : null;
    } catch (e) {
      return null;
    }
  }

  let curr = 'HKD';
  const initialOrder = loadOrder();
  if (initialOrder && initialOrder.currency === 'USD') {
    curr = 'USD';
  } else {
    try {
      if (localStorage.getItem(CURR_KEY) === 'USD') curr = 'USD';
    } catch (e) {}
  }

  const fmt = (n) =>
    curr === 'HKD'
      ? 'HK$' + Math.round(Number(n) || 0).toLocaleString('en-US')
      : 'US$' + ((Number(n) || 0) / USD_RATE).toFixed(2);

  let stripe;
  let cardElement;
  let order = initialOrder;
  let submitting = false;

  function showBanner(ok, msg) {
    const b = $('#banner');
    if (!b) return;
    b.className = 'banner show ' + (ok ? 'ok' : 'err');
    b.textContent = msg;
  }

  function resetPayBtn(btn, totalLabel) {
    submitting = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = totalLabel;
    }
  }

  function renderEmpty() {
    const area = $('#payArea');
    if (!area) return;
    area.innerHTML = `<div class="empty" style="grid-column:1/-1"><h2>No order to pay for</h2><p>Confirm an order from your bag first.</p><a href="${esc(bagUrl)}">Go to bag</a></div>`;
  }

  function renderForm(o) {
    const area = $('#payArea');
    if (!area) return;

    const items = o.items
      .map((i) => {
        const nm = i.name || i.nameEn || i.sku;
        const line = (Number(i.priceHkd) || 0) * (Number(i.qty) || 1);
        return `<div class="mini"><span>${esc(nm)} × ${esc(i.qty || 1)}</span><span>${fmt(line)}</span></div>`;
      })
      .join('');

    const subtotal = Number(o.subtotalHkd) || 0;
    const discount = Number(o.discountHkd) || 0;
    const shipping = Number(o.shippingHkd) || 0;
    const total = Number(o.totalHkd) || 0;
    const discountRow =
      discount > 0
        ? `<div class="srow" style="color:#065f46"><span>Discount${o.coupon ? ' (' + esc(o.coupon) + ')' : ''}</span><b>−${fmt(discount)}</b></div>`
        : '';

    area.innerHTML = `<section class="card"><div class="hd"><h2>Payment details</h2></div><div class="bd"><div class="field"><label for="email">Email for receipt</label><input id="email" type="email" placeholder="you@example.com"></div><div class="field"><label>Card</label><div id="card-element"></div><div id="card-errors" role="alert"></div></div><div class="field"><label for="outcome">Demo outcome</label><select id="outcome"><option value="success">✅ Simulate successful payment</option><option value="decline">❌ Simulate declined payment</option></select></div><button type="button" id="payBtn" class="btn-pay">Pay ${fmt(total)}</button><div class="test-hint">Test card <code>4242 4242 4242 4242</code>, any future expiry, any CVC. Decline: <code>4000 0000 0000 9995</code>.</div></div></section><aside class="card"><div class="hd"><h2>Order summary</h2></div><div class="bd">${items}<div class="srow"><span>Subtotal</span><b>${fmt(subtotal)}</b></div><div class="srow"><span>Shipping</span><b>${shipping ? fmt(shipping) : 'Free'}</b></div>${discountRow}<div class="srow total"><span>Total</span><b>${fmt(total)}</b></div><div style="font-size:.72rem;color:var(--muted);margin-top:10px">Ref: <b>${esc(o.ref || '—')}</b></div></div></aside>`;

    $('#payBtn')?.addEventListener('click', pay);
  }

  function mountStripe() {
    try {
      if (typeof Stripe === 'undefined') throw new Error('Stripe missing');
      stripe = Stripe(STRIPE_PK);
      const elements = stripe.elements();
      cardElement = elements.create('card', {
        style: { base: { fontSize: '16px', color: '#0f172a' } },
      });
      cardElement.mount('#card-element');
      cardElement.on('change', (ev) => {
        const errEl = $('#card-errors');
        if (errEl) errEl.textContent = ev.error ? ev.error.message : '';
      });
    } catch (e) {
      const errEl = $('#card-errors');
      if (errEl) errEl.textContent = 'Stripe could not be loaded.';
    }
  }

  async function pay() {
    if (submitting || !order) return;
    submitting = true;

    const btn = $('#payBtn');
    const outcome = $('#outcome')?.value || 'success';
    const totalLabel = 'Pay ' + fmt(order.totalHkd || 0);

    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Processing…';
    }

    if (outcome === 'decline') {
      await new Promise((r) => setTimeout(r, 900));
      showBanner(false, 'Payment declined — no money was taken.');
      resetPayBtn(btn, totalLabel);
      return;
    }

    try {
      let paymentMethodId = 'pm_demo_test';
      if (stripe && cardElement) {
        const { paymentMethod, error } = await stripe.createPaymentMethod({
          type: 'card',
          card: cardElement,
          billing_details: { email: $('#email')?.value || undefined },
        });
        if (error) {
          showBanner(false, error.message);
          resetPayBtn(btn, totalLabel);
          return;
        }
        paymentMethodId = paymentMethod.id;
      }

      if (!order.ref) {
        showBanner(false, 'Missing order reference. Please return to your bag.');
        resetPayBtn(btn, totalLabel);
        return;
      }

      let dbOk = false;
      let serverMsg = '';
      try {
        const headers = { 'Content-Type': 'application/json' };
        const csrf = getCsrfToken();
        if (csrf) headers['X-CSRFToken'] = csrf;

        const res = await fetch(buildPaidApiUrl(order.ref), {
          method: 'POST',
          headers,
          credentials: 'same-origin',
          body: JSON.stringify({
            paymentMethod: paymentMethodId,
            customerEmail: $('#email')?.value || '',
          }),
        });

        if (res.status === 401) {
          const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
          window.location.href = `${loginUrl}?next=${nextUrl}`;
          return;
        }

        const data = await res.json().catch(() => ({}));
        dbOk = res.ok && (data.ok !== false);
        serverMsg = data.error || '';
      } catch (e) {
        console.warn('DB update failed:', e);
      }

      if (!dbOk && !allowDemoFallback) {
        showBanner(false, serverMsg || 'Could not confirm payment with the server. Please try again.');
        resetPayBtn(btn, totalLabel);
        return;
      }

      try {
        const paidSnapshot = { ...order, paid: true, paidAt: new Date().toISOString() };
        localStorage.setItem(LAST_ORDER, JSON.stringify(paidSnapshot));
      } catch (e) {}

      await new Promise((r) => setTimeout(r, 1100));
      showBanner(true, 'Payment successful — order confirmed. Ref: ' + (order.ref || '—'));
      const area = $('#payArea');
      if (area) {
        area.innerHTML = `<div class="empty" style="grid-column:1/-1"><div style="font-size:2.6rem">✅</div><h2>Thank you!</h2><p>A receipt has been sent (demo).</p><a href="${esc(catalogueUrl)}">Continue shopping</a></div>`;
      }
    } catch (err) {
      showBanner(false, 'Something went wrong. Please try again.');
      resetPayBtn(btn, totalLabel);
    } finally {
      submitting = false;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const badge = $('#currBadge');
    if (badge) badge.textContent = curr === 'USD' ? 'US$' : 'HK$';

    if (!order) {
      renderEmpty();
      return;
    }
    renderForm(order);
    mountStripe();
  });
})();