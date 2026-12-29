document.addEventListener("DOMContentLoaded", function () {
  // 1. 背景圖
  const registerBg = document.getElementById("registerBg");
  if (registerBg && registerBg.dataset.bg) {
    registerBg.style.backgroundImage = 'url("' + registerBg.dataset.bg + '")';
  }

  // 2. 防重複送出 + loading
  const registerForm = document.getElementById("registerForm");
  const submitBtn = document.getElementById("submitBtn");

  if (registerForm && submitBtn) {
    const defaultBtnText = submitBtn.textContent.trim() || "註冊";

    registerForm.addEventListener("submit", function (event) {
      if (registerForm.dataset.submitting === "true") {
        event.preventDefault();
        return;
      }
      if (!registerForm.checkValidity()) return; // 原生校验未过不进入 loading

      registerForm.dataset.submitting = "true";
      submitBtn.disabled = true;
      submitBtn.classList.add("is-loading");
    });

    window.addEventListener("pageshow", function () {
      registerForm.dataset.submitting = "";
      submitBtn.disabled = false;
      submitBtn.classList.remove("is-loading");
    });
  }
});