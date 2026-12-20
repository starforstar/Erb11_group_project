from django.shortcuts import render, get_object_or_404
from .models import Course, News, Organization


def home(request):
    courses = Course.objects.filter(is_active=True).order_by("-created_at")[:3]
    return render(request, "home.html", {"courses": courses})


def course_list(request):
    by_title = {course.title.strip(): course for course in Course.objects.all()}
    return render(request, "courses/course_list.html", {
        "origami": by_title.get("可站立的小狐狸摺紙 Origami Cute Fox"),
        "perfume": by_title.get("專屬香水調配體驗工作坊"),
        "felt": by_title.get("羊毛氈"),
        "soap": by_title.get("天然手工皂"),
        "leather": by_title.get("大稻埕老宅皮革手作"),
        "embroidery": by_title.get("俄羅斯刺繡"),
    })


def course_detail(request, pk):
    course = get_object_or_404(
        Course.objects.select_related("tutor", "organization"),
        pk=pk,
    )
    return render(request, "courses/course_detail.html", {"course": course})


def organization(request):
    organizations = Organization.objects.all().order_by("id")
    return render(request, "organization.html", {
        "organizations": organizations,
    })


def news_list(request):
    news_items = News.objects.filter(is_published=True)
    return render(request, "courses/news_list.html", {"news_items": news_items})