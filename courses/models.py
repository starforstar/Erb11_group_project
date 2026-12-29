from django.conf import settings
from django.db import models
from datetime import date


class Organization(models.Model):
    name = models.CharField(max_length=100, verbose_name="機構名稱")
    description = models.TextField(blank=True, verbose_name="機構簡介")
    contact = models.CharField(max_length=30, blank=True,verbose_name="聯絡電話")
    address = models.CharField(max_length=100, blank=True,verbose_name="地址")
    organization_image = models.ImageField(upload_to="organizations/", blank=True, null=True, verbose_name="圖片")

    def __str__(self):
        return self.name


class Tutor(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tutor_profile",
        verbose_name="關聯帳號",
    )
    name = models.CharField(max_length=100, verbose_name="導師名稱")
    bio = models.TextField(blank=True, verbose_name="導師簡介")

    def __str__(self):
        return self.name


class Course(models.Model):
    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="courses",
        verbose_name="所屬機構",
    )
    tutor = models.ForeignKey(
        Tutor,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="courses",
        verbose_name="授課導師",
    )
    title = models.CharField(max_length=200, verbose_name="課程名稱")
    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name="課程價格",
    )
    capacity = models.PositiveIntegerField(
        default=30,
        verbose_name="名額上限",
    )
    min_students = models.PositiveIntegerField(
        default=2,
        verbose_name="最少開班人數",
    )
    registration_deadline = models.DateField(
        default=date(2026, 12, 26),
        verbose_name="截止報名日期",
    )
    is_active = models.BooleanField(default=True, verbose_name="是否開放報名")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="建立時間")
    schedule = models.CharField(max_length=100, blank=True, verbose_name="上課日")
    location = models.CharField(max_length=200, blank=True, verbose_name="上課地點")
    course_description = models.TextField(blank=True, verbose_name="課程說明")
    start_time = models.DateField(null=True, blank=True, verbose_name="開課日期")   
    end_time = models.DateField(null=True, blank=True, verbose_name="結束日期")
    course_image = models.ImageField(upload_to="courses/", blank=True, null=True, verbose_name="圖片")
    signup_info = models.CharField(max_length=255, blank=True, verbose_name="報名方式")
    class_time = models.CharField(max_length=100, blank=True, verbose_name="上課時間")


    def __str__(self):
        return self.title

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if self.pk and not self.is_active:
            self.enrollments.exclude(status="cancelled").update(status="cancelled")

    def signup_count(self):
        return self.enrollments.exclude(status="cancelled").count()

    def open_status(self):
        count = self.signup_count()
        if count < self.min_students:
            return "唔夠人數開班"
        if count >= self.capacity:
            return "已滿額"
        return "已夠人數開班"

class Enrollment(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "待確認／待付款"
        CONFIRMED = "confirmed", "已報名成功"
        CANCELLED = "cancelled", "已取消"
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        verbose_name="報名狀態",
    )

    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="enrollments",
        verbose_name="學生",
    )
    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name="enrollments",
        verbose_name="課程",
    )
    enrolled_at = models.DateTimeField(auto_now_add=True, verbose_name="報名時間")
    
    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["student", "course"],
                name="unique_student_course_enrollment",
            )
        ]

    def __str__(self):
        return f"{self.student.username} - {self.course.title} ({self.get_status_display()})"