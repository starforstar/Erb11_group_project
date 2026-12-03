from django.conf import settings
from django.db import models


class Profile(models.Model):
    ROLE_CHOICES = [
        ("student", "社區學員"),
        ("artisan", "手作達人"),
        ("charity", "慈善機構職員"),
        ("admin", "管理員"),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default="student")
    phone = models.CharField(max_length=20, blank=True)
    bio = models.TextField(blank=True)
    organization = models.ForeignKey(
        "courses.CharityOrganization",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="staff_profiles",
    )

    def __str__(self):
        return f"{self.user.username} ({self.role})"
