document.addEventListener("DOMContentLoaded", function () {
  // 1. 新增表單防連點重複提交
  const createForms = document.querySelectorAll(".js-admin-create-form");
  createForms.forEach(function (form) {
    form.addEventListener("submit", function () {
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn && !submitBtn.disabled) {
        submitBtn.disabled = true;
        submitBtn.dataset.originalText = submitBtn.textContent.trim();
        submitBtn.textContent = "處理中...";
      }
    });
  });

  // 2. 下架動作確認（避免誤點把上架中課程/商品下架）
  const toggleForms = document.querySelectorAll(".js-toggle-active-form");
  toggleForms.forEach(function (form) {
    form.addEventListener("submit", function (event) {
      const actionType = form.dataset.actionType; // "dismiss" 或 "restore"
      const itemTitle = form.dataset.itemTitle || "此項目";
      if (actionType === "dismiss") {
        const ok = window.confirm(`確定要將「${itemTitle}」下架嗎？下架後一般使用者將無法看到。`);
        if (!ok) {
          event.preventDefault();
        }
      }
    });
  });

  // 3. 商品類型選擇提示（教材 vs 周邊商品）
  const productTypeSelect = document.getElementById("id_product_type");
  const deliveryHint = document.getElementById("js-delivery-hint");
  if (productTypeSelect && deliveryHint) {
    const updateHint = function () {
      if (productTypeSelect.value === "textbook") {
        deliveryHint.textContent = "提示：教材通常需核對是否需要物流配送或隨課發放。";
      } else {
        deliveryHint.textContent = "提示：周邊商品請確認庫存數量與收件配送設定。";
      }
    };
    productTypeSelect.addEventListener("change", updateHint);
    updateHint();
  }
});