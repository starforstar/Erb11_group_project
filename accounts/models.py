from django.contrib.auth.models import AbstractUser
from django.db import models


class CustomUser(AbstractUser):
    class Role(models.TextChoices):
        STUDENT = "student", "學生"
        TUTOR = "tutor", "導師"
        ADMIN = "admin", "管理員"

    email = models.EmailField(unique=True, verbose_name="電子郵件")
    phone = models.CharField(max_length=20, blank=True, verbose_name="聯絡電話")
    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.STUDENT,
        verbose_name="角色",
    )

    def __str__(self):
        return f"{self.username} ({self.get_role_display()})"