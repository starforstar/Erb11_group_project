from django.contrib import admin
from .models import Organization, Tutor, Course, Enrollment, News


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
    list_display = ("id", "title", "organization", "tutor", "price", "capacity", "is_active")
    list_filter = ("is_active", "organization")
    search_fields = ("title",)


@admin.register(Enrollment)
class EnrollmentAdmin(admin.ModelAdmin):
    list_display = ("id", "student", "course", "status", "enrolled_at")
    list_filter = ("status",)

@admin.register(News)
class NewsAdmin(admin.ModelAdmin):
    list_display = ("title", "date_label", "is_published", "created_at")
    list_filter = ("is_published",)
    search_fields = ("title", "summary")