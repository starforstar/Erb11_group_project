from django.contrib import admin

# Register your models here.

class NewsAdmin(admin.ModelAdmin):
    list_display = ("title", "date_label", "is_published", "created_at")
    list_filter = ("is_published",)
    search_fields = ("title", "summary")