(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[c]));
  const fmt = (n) => 'HK$' + Math.round(Number(n) || 0).toLocaleString('en-US');

  const cfg = window.CRAFTLINK_ORDERS_CFG || {};
  const dailyUrl = cfg.dailyUrl || '/api/orders/daily';
  const chartsUrl = cfg.chartsUrl || '/api/orders/charts';
  const catalogueUrl = cfg.catalogueUrl || '/';
  const loginUrl = cfg.loginUrl || '/accounts/login/';

  window._ordersData = null;

  const PALETTE = ['#1d4ed8', '#059669', '#d97706', '#7c3aed', '#0891b2', '#dc2626', '#65a30d', '#c026d3', '#ea580c', '#0284c7'];
  const HAVE_CHART = typeof Chart !== 'undefined';
  let redirectingLogin = false;

  function redirectToLogin() {
    if (redirectingLogin) return;
    redirectingLogin = true;
    const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `${loginUrl}?next=${nextUrl}`;
  }

  function makeChart(id, config) {
    const el = document.getElementById(id);
    if (!el || !HAVE_CHART) return null;
    const old = Chart.getChart(el);
    if (old) old.destroy();
    return new Chart(el, config);
  }

  function chartDefaults() {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false, labels: { font: { size: 11 } } },
        tooltip: { backgroundColor: '#0f172a', titleFont: { size: 12 }, bodyFont: { size: 12 } },
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10 }, maxRotation: 0, autoSkipPadding: 6 } },
        y: { beginAtZero: true, ticks: { font: { size: 10 }, precision: 0 }, grid: { color: '#eef2f7' } },
      },
    };
  }

  function renderCharts(data) {
    if (!HAVE_CHART) {
      document.querySelectorAll('.cl-orders .chart-card').forEach((c) => c.classList.add('no-lib'));
      return;
    }
    const daily = data.daily || [];
    const labels = daily.map((d) => String(d.day || '').slice(5));
    const orders = daily.map((d) => d.orders);
    const revenue = daily.map((d) => d.revenue);
    const units = daily.map((d) => d.units);
    const avg = daily.map((d) => (d.orders ? d.revenue / d.orders : 0));

    makeChart('c1', {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Orders', data: orders, backgroundColor: 'rgba(29,78,216,0.75)', borderColor: '#1d4ed8', borderWidth: 1, borderRadius: 4 }] },
      options: chartDefaults(),
    });

    const o2 = chartDefaults();
    o2.scales.y.ticks.callback = (v) => 'HK$' + Math.round(v).toLocaleString();
    makeChart('c2', {
      type: 'line',
      data: { labels, datasets: [{ label: 'Revenue', data: revenue, borderColor: '#059669', backgroundColor: 'rgba(5,150,105,0.12)', fill: true, tension: 0.3, pointRadius: 2, borderWidth: 2 }] },
      options: o2,
    });

    makeChart('c3', {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Units', data: units, backgroundColor: 'rgba(124,58,237,0.75)', borderColor: '#7c3aed', borderWidth: 1, borderRadius: 4 }] },
      options: chartDefaults(),
    });

    const o4 = chartDefaults();
    o4.scales.y.ticks.callback = (v) => 'HK$' + Math.round(v).toLocaleString();
    makeChart('c4', {
      type: 'line',
      data: { labels, datasets: [{ label: 'Avg order', data: avg, borderColor: '#0891b2', backgroundColor: 'rgba(8,145,178,0.12)', fill: true, tension: 0.3, pointRadius: 2, borderWidth: 2 }] },
      options: o4,
    });

    const topU = data.top_skus_units || [];
    const o5 = chartDefaults();
    o5.indexAxis = 'y';
    o5.scales.x.grid.display = true;
    o5.scales.x.grid.color = '#eef2f7';
    o5.scales.y.grid.display = false;
    makeChart('c5', {
      type: 'bar',
      data: {
        labels: topU.map((r) => `${r.sku} ${(r.name_en || '').slice(0, 18)}`),
        datasets: [{ label: 'Units', data: topU.map((r) => r.units), backgroundColor: 'rgba(217,119,6,0.75)', borderColor: '#d97706', borderWidth: 1, borderRadius: 4 }],
      },
      options: o5,
    });

    const topR = data.top_skus_revenue || [];
    const o6 = chartDefaults();
    o6.indexAxis = 'y';
    o6.scales.x.grid.display = true;
    o6.scales.x.grid.color = '#eef2f7';
    o6.scales.y.grid.display = false;
    o6.scales.x.ticks.callback = (v) => 'HK$' + Math.round(v).toLocaleString();
    makeChart('c6', {
      type: 'bar',
      data: {
        labels: topR.map((r) => `${r.sku} ${(r.name_en || '').slice(0, 18)}`),
        datasets: [{ label: 'Revenue', data: topR.map((r) => r.revenue), backgroundColor: 'rgba(5,150,105,0.75)', borderColor: '#059669', borderWidth: 1, borderRadius: 4 }],
      },
      options: o6,
    });

    const cats = data.categories || [];
    makeChart('c7', {
      type: 'doughnut',
      data: {
        labels: cats.map((c) => c.name),
        datasets: [{ data: cats.map((c) => c.revenue), backgroundColor: cats.map((_, i) => PALETTE[i % PALETTE.length]), borderWidth: 2, borderColor: '#fff' }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '55%',
        plugins: {
          legend: { position: 'right', labels: { font: { size: 10 }, boxWidth: 12, padding: 8 } },
          tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${fmt(ctx.raw)}` } },
        },
      },
    });

    makeChart('c8', {
      type: 'pie',
      data: {
        labels: cats.map((c) => c.name),
        datasets: [{ data: cats.map((c) => c.units), backgroundColor: cats.map((_, i) => PALETTE[(i + 3) % PALETTE.length]), borderWidth: 2, borderColor: '#fff' }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'right', labels: { font: { size: 10 }, boxWidth: 12, padding: 8 } },
          tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.raw} units` } },
        },
      },
    });

    const coupons = data.coupons || [];
    makeChart('c9', {
      type: 'bar',
      data: {
        labels: coupons.map((c) => c.code),
        datasets: [{ label: 'Uses', data: coupons.map((c) => c.uses), backgroundColor: coupons.map((_, i) => PALETTE[i % PALETTE.length]), borderRadius: 4, borderWidth: 1 }],
      },
      options: chartDefaults(),
    });

    const statuses = data.statuses || [];
    const statusColors = { paid: '#059669', pending: '#d97706', other: '#64748b' };
    makeChart('c10', {
      type: 'doughnut',
      data: {
        labels: statuses.map((s) => s.status),
        datasets: [{ data: statuses.map((s) => s.count), backgroundColor: statuses.map((s) => statusColors[s.status] || statusColors.other), borderWidth: 2, borderColor: '#fff' }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '55%',
        plugins: {
          legend: { position: 'right', labels: { font: { size: 11 }, boxWidth: 12, padding: 10 } },
          tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.raw} orders` } },
        },
      },
    });
  }

  function renderOrderDetail(o) {
    const items = (o.items || [])
      .map((i) => `<div class="detail-item"><span class="nm">${esc(i.nameEn || i.name || i.sku)} <span class="qty">× ${i.qty}</span></span><span class="ln">${fmt((i.priceHkd || 0) * (i.qty || 1))}</span></div>`)
      .join('') || '<div class="detail-item"><span class="nm" style="color:var(--muted)">No items</span><span></span></div>';
    const discountRow = o.discountHkd && o.discountHkd > 0 ? `<div class="row discount"><span>Discount${o.coupon ? ' (' + esc(o.coupon) + ')' : ''}</span><b>−${fmt(o.discountHkd)}</b></div>` : '';
    const paidInfo = o.paidAt ? `<div><b>Paid:</b> ${esc(o.paidAt)}</div>` : '<div><b>Payment:</b> <span style="color:#92400e">Awaiting payment</span></div>';
    const pmInfo = o.paymentMethod ? `<div><b>Method:</b> ${esc(o.paymentMethod)}</div>` : '';
    const emailInfo = o.customerEmail ? `<div><b>Email:</b> ${esc(o.customerEmail)}</div>` : '';
    return `<h3>Items</h3><div class="detail-items">${items}</div><h3>Totals</h3><div class="detail-totals"><div class="row"><span>Subtotal</span><b>${fmt(o.subtotalHkd || 0)}</b></div><div class="row"><span>Shipping</span><b>${o.shippingHkd ? fmt(o.shippingHkd) : 'Free'}</b></div>${discountRow}<div class="row total"><span>Total</span><b>${fmt(o.totalHkd || 0)}</b></div></div><div class="detail-meta">${paidInfo}${pmInfo}${emailInfo}</div>`;
  }

  function toggleDetail(rowEl) {
    const block = rowEl.closest('.order-block');
    if (!block) return;
    const detail = block.querySelector('.order-detail');
    const indicator = rowEl.querySelector('.expand-indicator');
    if (!detail.hidden) {
      detail.hidden = true;
      if (indicator) indicator.textContent = '▸';
      return;
    }
    const ref = block.dataset.ref;
    const o = (window._ordersData?.days || []).flatMap((d) => d.orders || []).find((x) => x.ref === ref);
    detail.innerHTML = o && o.items ? renderOrderDetail(o) : '<p style="color:var(--muted);font-size:.78rem">No details available.</p>';
    detail.hidden = false;
    if (indicator) indicator.textContent = '▾';
  }

  function renderKpis(summary) {
    const s = summary || {};
    const orders = Number(s.orderCount) || 0;
    const revenue = Number(s.totalRevenue) || 0;
    const discount = Number(s.totalDiscount) || 0;
    const items = Number(s.totalItems) || 0;
    const avg = Number(s.avgOrder) || (orders ? revenue / orders : 0);
    const days = Number(s.dayCount) || 0;

    $('#kOrders').textContent = orders.toLocaleString();
    $('#kOrdersSub').textContent = days ? `${(orders / days).toFixed(1)} per day` : '—';
    $('#kRevenue').textContent = fmt(revenue);
    $('#kDiscount').textContent = fmt(discount);
    $('#kDiscountSub').textContent = revenue ? `${((discount / revenue) * 100).toFixed(1)}% of revenue` : '—';
    $('#kUnits').textContent = items.toLocaleString();
    $('#kUnitsSub').textContent = orders ? `${(items / orders).toFixed(1)} per order` : '—';
    $('#kAvg').textContent = fmt(avg);
    $('#kDays').textContent = days.toLocaleString();
    $('#kpis').hidden = false;
  }

  async function loadCharts() {
    try {
      const res = await fetch(chartsUrl, { credentials: 'same-origin' });
      if (res.status === 401) {
        redirectToLogin();
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      $('#charts')?.classList.add('show');
      renderCharts(data);
    } catch (err) {
      console.warn('Charts fetch failed:', err);
    }
  }

  async function load() {
    const content = $('#content');
    const status = $('#status');
    if (content) content.innerHTML = '<p style="text-align:center;color:var(--muted);padding:40px">Loading…</p>';

    try {
      const res = await fetch(dailyUrl, { credentials: 'same-origin' });
      if (res.status === 401) {
        redirectToLogin();
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      window._ordersData = data;
      if (data.summary) renderKpis(data.summary);
      await loadCharts();

      if (!data.days || !data.days.length) {
        if (content) {
          content.innerHTML = `<div class="empty-orders"><h2>No orders yet</h2><p>Once you confirm an order it will appear here.</p><a href="${esc(catalogueUrl)}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#1d4ed8;color:#fff;text-decoration:none;font-weight:700">Go to boutique</a></div>`;
        }
        if (status) status.textContent = '';
        return;
      }

      const grand = data.days.reduce((s, d) => s + (Number(d.totalRevenue) || 0), 0);
      const grandOrders = data.days.reduce((s, d) => s + (Number(d.orderCount) || 0), 0);
      if (status) status.textContent = `Last 30 days: ${grandOrders} orders · ${fmt(grand)}`;

      if (content) {
        content.innerHTML = data.days
          .map(
            (d, i) => `
          <details class="day" ${i < 2 ? 'open' : ''}>
            <summary><span class="day-date">${esc(d.day)}</span><span class="day-stats"><span>${d.orderCount} orders</span><span>${d.totalItems} items</span>${d.totalDiscount > 0 ? `<span style="color:#065f46">−${fmt(d.totalDiscount)}</span>` : ''}<span><b>${fmt(d.totalRevenue)}</b></span></span></summary>
            <div class="orders">${(d.orders || [])
              .map(
                (o) => `<div class="order-block" data-ref="${esc(o.ref)}"><div class="order-row"><div class="order-main"><div class="order-ref">${esc(o.ref)}</div><div class="order-meta"><span class="status-${esc(o.status)}">${esc(o.status)}</span>${o.coupon ? `<span class="coupon-tag">🏷 ${esc(o.coupon)}</span>` : ''}</div></div><div class="order-total">${fmt(o.totalHkd)} <span class="expand-indicator">▸</span></div></div><div class="order-detail" hidden></div></div>`
              )
              .join('')}</div>
          </details>
        `
          )
          .join('');
      }
    } catch (err) {
      if (content) content.innerHTML = `<div class="empty-orders"><h2>Failed to load</h2><p>${esc(String(err))}</p></div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('#refreshOrdersBtn')?.addEventListener('click', load);
    $('#content')?.addEventListener('click', (e) => {
      const row = e.target instanceof Element ? e.target.closest('.order-row') : null;
      if (row) toggleDetail(row);
    });
    load();
  });
})();