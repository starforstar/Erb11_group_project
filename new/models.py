from django.db import models

# Create your models here.
class News(models.Model):
    title = models.CharField("標題", max_length=200)
    date_label = models.CharField("日期顯示", max_length=50, blank=True, default="即將舉辦")
    summary = models.TextField("摘要")
    image = models.CharField("圖片路徑", max_length=255, blank=True)
    link = models.CharField("連結", max_length=255, blank=True, default="/courses/")
    is_published = models.BooleanField("上架", default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "最新消息"
        verbose_name_plural = "最新消息"

    def __str__(self):
        return self.title