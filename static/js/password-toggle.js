document.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll(".toggle-password").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const input = document.getElementById(btn.dataset.target);
      const eyeIcon = btn.querySelector(".icon-eye");
      const eyeSlashIcon = btn.querySelector(".icon-eye-slash");
      if (!input || !eyeIcon || !eyeSlashIcon) return;

      const showText = input.type === "password";
      input.type = showText ? "text" : "password";

      eyeIcon.classList.toggle("d-none", showText);
      eyeSlashIcon.classList.toggle("d-none", !showText);

      btn.setAttribute("aria-pressed", String(showText));
      btn.setAttribute("aria-label", showText ? "隱藏密碼" : "顯示密碼");
    });
  });
});