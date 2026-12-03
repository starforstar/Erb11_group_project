from django.contrib import admin
from .models import CharityOrganization, Artisan, Course, Enrollment

admin.site.register(CharityOrganization)
admin.site.register(Artisan)
admin.site.register(Course)
admin.site.register(Enrollment)