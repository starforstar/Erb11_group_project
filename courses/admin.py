from django.contrib import admin
from .models import Organization, Tutor, Course, Enrollment


@admin.register(Organization)
class OrganizationAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "contact", "address")
    search_fields = ("name", "address")


@admin.register(Tutor)
class TutorAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "user")
    search_fields = ("name",)


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "title",
        "organization",
        "tutor",
        "price",
        "capacity",
        "min_students",
        "registration_deadline",
        "signup_count",
        "open_status",
        "is_active",
    )
    list_editable = ("capacity", "min_students", "registration_deadline", "is_active")
    list_filter = ("is_active", "organization")
    search_fields = ("title",)


@admin.register(Enrollment)
class EnrollmentAdmin(admin.ModelAdmin):
    list_display = ("id", "student", "course", "status", "enrolled_at")
    list_filter = ("status",)