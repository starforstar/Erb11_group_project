// static/js/main.js
document.addEventListener("DOMContentLoaded", function () {
  // 處理 Bootstrap 4 的 Alert 自動關閉
  setTimeout(function () {
    var alerts = document.querySelectorAll('.alert');
    alerts.forEach(function (alert) {
      // 使用 jQuery (因為你有引入)
      $(alert).fadeTo(500, 0).slideUp(500, function () {
        $(this).remove();
      });
    });
  }, 3000); // 5秒後自動關閉
});