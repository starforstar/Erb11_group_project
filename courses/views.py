from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from courses.models import Course, Organization, Enrollment
from product.models import Order
from .utils import course_is_open
from datetime import date
from django.utils import timezone
from django.db.models import Sum
from django.contrib.humanize.templatetags.humanize import intcomma


def home(request):
    stats = {
        # 合作機構 → Organization 表總數
        "organizations_count": Organization.objects.count(),

        # 已開課程 → 狀態為上架的課程數
        "courses_count": Course.objects.filter(is_active=True).count(),

        # 參與人次 → 報名記錄總數（Enrollment）
        "enrollments_count": Enrollment.objects.count(),

        # 義賣籌款 → 已付款訂單總金額
        "donation_total": f"＄{intcomma(int(Order.objects.filter(status=Order.Status.PAID).aggregate(total=Sum('total_amount'))['total'] or 0))}",
    }

    context = {
        "stats": stats,
    }
    return render(request, "home.html", context)

def course_list(request):
    open_courses = [
        course
        for course in Course.objects.order_by("-created_at")
        if course_is_open(course)
    ]
    by_title = {course.title.strip(): course for course in open_courses}
    listed_titles = [
        "Labubu吊帶褲教室",
        "可站立的摺紙 Cute Origami",
        "專屬香水調配體驗工作坊",
        "羊毛氈",
        "天然手工皂",
        "大稻埕老宅皮革手作",
    ]
    extra_courses = [
        course
        for course in open_courses
        if course.title.strip() not in listed_titles
    ]
    return render(request, "courses/course_list.html", {
        "origami": by_title.get("可站立的摺紙 Cute Origami"),
        "perfume": by_title.get("專屬香水調配體驗工作坊"),
        "felt": by_title.get("羊毛氈"),
        "soap": by_title.get("天然手工皂"),
        "leather": by_title.get("大稻埕老宅皮革手作"),
        "labubu": by_title.get("Labubu吊帶褲教室"),
        "extra_courses": extra_courses,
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
        "signup_count": course.signup_count(),
        "open_status": course.open_status(),
        "registration_closed": timezone.localdate() > course.registration_deadline,
    })


def organization(request):
    organizations = Organization.objects.all().order_by("id")
    return render(request, "organization.html", {
        "organizations": organizations,
    })

def course_enroll(request, pk):
    course = get_object_or_404(Course, pk=pk)

    if timezone.localdate() > course.registration_deadline:
        messages.error(request, "抱歉，報名已截止，敬請留意下一期詳情。")
        return redirect("courses:course_detail", pk=pk)

    existing = Enrollment.objects.filter(student=request.user, course=course).first()

    if existing and existing.status != Enrollment.Status.CANCELLED:
        messages.info(request, "你已經預約過呢堂課。")
        return redirect("accounts:dashboard")

    signup_count = course.signup_count()

    if (not course.is_active) or signup_count >= course.capacity:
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