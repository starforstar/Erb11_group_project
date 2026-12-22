from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from .models import Course, News, Organization, Enrollment


def home(request):
    courses = Course.objects.filter(is_active=True).order_by("-created_at")[:3]
    return render(request, "home.html", {"courses": courses})


def course_list(request):
    by_title = {course.title.strip(): course for course in Course.objects.all()}
    return render(request, "courses/course_list.html", {
        "origami": by_title.get("可站立的摺紙 Cute Origami"),
        "perfume": by_title.get("專屬香水調配體驗工作坊"),
        "felt": by_title.get("羊毛氈"),
        "soap": by_title.get("天然手工皂"),
        "leather": by_title.get("大稻埕老宅皮革手作"),
        "labubu": by_title.get("Labubu吊帶褲教室"),
    })


def course_detail(request, pk):
    course = get_object_or_404(
        Course.objects.select_related("tutor", "organization"),
        pk=pk,
    )
    enrollment = None
    if request.user.is_authenticated:
        enrollment = Enrollment.objects.filter(
            student=request.user,
            course=course,
        ).first()
    return render(request, "courses/course_detail.html", {
        "course": course,
        "enrollment": enrollment,
    })


def organization(request):
    organizations = Organization.objects.all().order_by("id")
    return render(request, "organization.html", {
        "organizations": organizations,
    })

@login_required
def news_list(request):
    news_items = News.objects.filter(is_published=True)
    return render(request, "courses/news_list.html", {"news_items": news_items})

def course_enroll(request, pk):
    course = get_object_or_404(Course, pk=pk)
    existing = Enrollment.objects.filter(student=request.user, course=course).first()

    if existing and existing.status != Enrollment.Status.CANCELLED:
        messages.info(request, "你已經預約過呢堂課。")
        return redirect("accounts:dashboard")

    confirmed_count = Enrollment.objects.filter(
        course=course,
        status=Enrollment.Status.CONFIRMED,
    ).count()

    if (not course.is_active) or confirmed_count >= course.capacity:
        Enrollment.objects.create(
            student=request.user,
            course=course,
            status=Enrollment.Status.CANCELLED,
        )
        messages.error(request, "預約失敗：課程未開放或已滿額。")
    else:
            if existing:
                existing.status = Enrollment.Status.PENDING
                existing.save(update_fields=["status"])
            else:
                Enrollment.objects.create(
                student=request.user,
                course=course,
                status=Enrollment.Status.PENDING,
            )
            messages.success(request, "已提交預約，等待確認。")

    return redirect("accounts:dashboard")

@login_required
def course_cancel(request, pk):
    course = get_object_or_404(Course, pk=pk)
    enrollment = Enrollment.objects.filter(student=request.user, course=course).first()

    if enrollment:
        enrollment.status = Enrollment.Status.CANCELLED
        enrollment.save(update_fields=["status"])
        messages.success(request, "已取消預約。")
    else:
        messages.info(request, "你未有呢堂課嘅預約。")

    return redirect("accounts:dashboard")