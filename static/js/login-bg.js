document.addEventListener('DOMContentLoaded', function () {
  const SWAP_INTERVAL = 5000;

  // ---------- 左侧 <img>：预加载 + 淡入淡出 ----------
const leftImg = document.getElementById('loginLeftImg');
if (leftImg && leftImg.dataset.images) {
  const images = leftImg.dataset.images.split('|').filter(Boolean);
  let idx = 0;

  // 預載所有靜態圖
  images.forEach(function (src) {
    const pre = new Image();
    pre.src = src;
  });

  function swapLeft() {
    if (images.length <= 1) return;
    idx = (idx + 1) % images.length;
    const nextUrl = images[idx];
    const preload = new Image();
    preload.onload = function () {
      leftImg.style.opacity = 0;
      setTimeout(function () {
        leftImg.src = nextUrl;
        leftImg.style.opacity = 1;
      }, 600);
    };
    preload.src = nextUrl;
  }

  setInterval(swapLeft, SWAP_INTERVAL);
}

  // ---------- 右侧背景层 ----------
  const bg = document.getElementById('loginBg');
  if (bg && bg.dataset.bg) {
    bg.style.backgroundImage = 'url("' + bg.dataset.bg + '")';
  }

  // ---------- 登录按钮 loading 态 ----------
  var form = document.querySelector('.login-card form');
  if (form) {
    var btn = form.querySelector('button[type="submit"]');
    if (btn) {
      form.addEventListener('submit', function () {
        if (!form.checkValidity()) return;
        btn.classList.add('is-loading');
        btn.disabled = true;
      });
    }
  }
});