document.addEventListener('DOMContentLoaded', function () {
  const SWAP_INTERVAL = 5000; // 5 秒

  // ---------- 左侧 <img>：预加载 + 淡入淡出 ----------
  const leftImg = document.getElementById('loginLeftImg');
  if (leftImg) {
    const baseUrl = leftImg.dataset.src; // 从 data-src 读

    function swapLeft() {
      // 在线 URL 加随机参数防缓存；static/database 图不需要，但加了也无害
      const url = baseUrl + (baseUrl.includes('?') ? '&' : '?') + 'r=' + Date.now();

      const preload = new Image();
      preload.onload = function () {
        leftImg.style.opacity = 0;
        setTimeout(function () {
          leftImg.src = url;
          leftImg.style.opacity = 1;
        }, 600);
      };
      preload.src = url;
    }

    swapLeft();
    setInterval(swapLeft, SWAP_INTERVAL);
  }

  // ---------- 右侧背景层：直接换 backgroundImage ----------
  const bg = document.getElementById('loginBg');
  if (bg && bg.dataset.bg) {
    bg.style.backgroundImage = 'url("' + bg.dataset.bg + '")';
  }
});