  const registerForm = document.getElementById('registerForm');
  const submitBtn = document.getElementById('submitBtn');

  if (registerForm && submitBtn) {
    registerForm.addEventListener('submit', function () {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account...';
    });
  }


document.addEventListener("DOMContentLoaded", function () {
  const registerBg = document.getElementById("registerBg");

  if (registerBg && registerBg.dataset.bg) {
    registerBg.style.backgroundImage = 'url("' + registerBg.dataset.bg + '")';
  }
});