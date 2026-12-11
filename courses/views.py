from django.shortcuts import render
from .models import Course


def home(request):
    courses = Course.objects.order_by("created_at")[:3]
    return render(request, "home.html", {"courses": courses})


def course_list(request):
    courses = Course.objects.select_related("artisan", "organization").order_by("created_at")
    return render(request, "courses/course_list.html", {"courses": courses})