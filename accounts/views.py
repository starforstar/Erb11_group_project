import random
from django.core import signing
from django.contrib import messages
from django.contrib.auth import get_user_model, authenticate, login, logout
from django.shortcuts import redirect, render, get_object_or_404
from django.contrib.auth.decorators import login_required
from .forms import CustomUserCreationForm, CourseForm, ProductForm, OrganizationForm
from django.db.models import Prefetch
from courses.models import Enrollment, Course, Organization
from product.models import Order, OrderItem, Product
from django.http import HttpResponseForbidden
from django.views.decorators.http import require_POST
from django.db.models import Sum

User = get_user_model()


def register_view(request):
    if request.method == "POST":
        captcha_token = request.POST.get("captcha_token", "")
        user_captcha = request.POST.get("register_number_answer", "").strip()

        try:
            expected_answer = signing.loads(captcha_token, max_age=300)
        except signing.BadSignature:
            expected_answer = None

        if (expected_answer is None or not user_captcha.isdigit() or int(user_captcha) != expected_answer):
            messages.error(request, "驗證碼錯誤或已過期！")
            a = random.randint(1, 9)
            b = random.randint(1, 9)
            captcha_token = signing.dumps(a + b)
            form = CustomUserCreationForm(request.POST)
            return render(request, "accounts/register.html", {
                "form": form,
                "register_number_a": a,
                "register_number_b": b,
                "captcha_token": captcha_token,
            })

        form = CustomUserCreationForm(request.POST)
        if form.is_valid():
            form.save()
            messages.success(request, "註冊成功！請前往登入。")
            return redirect("accounts:login")
        else:
            a = random.randint(1, 9)
            b = random.randint(1, 9)
            captcha_token = signing.dumps(a + b)
            return render(request, "accounts/register.html", {
                "form": form,
                "register_number_a": a,
                "register_number_b": b,
                "captcha_token": captcha_token,
            })

    form = CustomUserCreationForm()
    a = random.randint(1, 9)
    b = random.randint(1, 9)
    captcha_token = signing.dumps(a + b)

    return render(request, "accounts/register.html", {
        "form": form,
        "register_number_a": a,
        "register_number_b": b,
        "captcha_token": captcha_token,
    })


def login_view(request):
    if request.method == "POST":
        username = request.POST.get("username", "").strip()
        password = request.POST.get("password", "")

        if not username or not password:
            messages.error(request, "請輸入帳號和密碼。")
            return render(
                request,
                "accounts/login.html",
                {"username": username},
            )

        user = authenticate(request, username=username, password=password)
        if user is not None:
            login(request, user)
            messages.success(request, "登入成功！")
            if _is_admin_user(user):
                return redirect("accounts:admin_dashboard")
            return redirect("courses:home")

        messages.error(request, "帳號或密碼錯誤。")
        return render(
            request,
            "accounts/login.html",
            {"username": username},
        )

    return render(request, "accounts/login.html")


def logout_view(request):
    if request.method == "POST":
        logout(request)
        messages.info(request, "你已成功登出。")
        return redirect("courses:home")
    return redirect("accounts:dashboard")


@login_required
def dashboard_view(request):
    user = request.user

    enrollments = (
        Enrollment.objects.filter(student=user)
        .select_related("course", "course__organization", "course__tutor")
        .order_by("-enrolled_at")
    )

    orders = (
        Order.objects.filter(buyer=user)
        .prefetch_related(
            Prefetch(
                "items",
                queryset=OrderItem.objects.select_related("product", "course"),
            ),
            "payments",
        )
        .order_by("-created_at")
    )

    enrollment_list = list(enrollments)
    order_list = list(orders)

    order_cards = []
    for order in order_list:
        try:
            delivery = order.delivery
        except Order.delivery.RelatedObjectDoesNotExist:
            delivery = None

        latest_payment = order.payments.order_by("-created_at").first()
        order_cards.append(
            {
                "order": order,
                "items": list(order.items.all()),
                "delivery": delivery,
                "latest_payment": latest_payment,
            }
        )

    context = {
        "enrollments": enrollment_list,
        "order_cards": order_cards,
        "stats": {
            "confirmed_enrollments_count": sum(
                1 for e in enrollment_list if e.status == Enrollment.Status.CONFIRMED
            ),
            "total_enrollments_count": len(enrollment_list),
            "pending_orders_count": sum(
                1 for o in order_list if o.status == Order.Status.PENDING
            ),
            "paid_orders_count": sum(
                1 for o in order_list if o.status == Order.Status.PAID
            ),
        },
    }
    return render(request, "accounts/dashboard.html", context)


def _is_super_admin(user) -> bool:
    return bool(user and user.is_authenticated and user.is_superuser)


def _is_admin_user(user) -> bool:
    return bool(
        user
        and user.is_authenticated
        and (user.is_staff or user.is_superuser)
    )

@login_required
def admin_dashboard_view(request):
    if not _is_admin_user(request.user):
        messages.error(request, "你沒有權限存取管理員儀表板。")
        return redirect("accounts:dashboard")

    courses = list(
        Course.objects.select_related("organization", "tutor").order_by("-created_at", "-id")
    )
    products = list(Product.objects.order_by("id"))
    enrollments = list(
        Enrollment.objects.select_related("student", "course")
        .order_by("-enrolled_at")
    )
    course_form = CourseForm(initial={"is_active": True})
    product_form = ProductForm(initial={"is_active": True})
    paid_orders = Order.objects.filter(status=Order.Status.PAID)
    total_revenue = paid_orders.aggregate(total=Sum("total_amount"))["total"] or 0
    pending_enrollments_count = Enrollment.objects.filter(status=Enrollment.Status.PENDING).count()

    context = {
        "courses": courses,
        "products": products,
        "course_form": course_form,
        "product_form": product_form,
        "enrollments": enrollments,  
        "stats": {
            "active_courses_count": sum(1 for c in courses if c.is_active),
            "total_courses_count": len(courses),
            "active_products_count": sum(1 for p in products if p.is_active),
            "total_products_count": len(products),
            "enrollments_count": Enrollment.objects.count(),
            "orders_count": Order.objects.count(),
            "total_revenue": total_revenue,
            "pending_enrollments_count": pending_enrollments_count,
            "active_courses_display": f"{sum(1 for c in courses if c.is_active)} / {len(courses)}",
            "active_products_display": f"{sum(1 for p in products if p.is_active)} / {len(products)}",
        },
    }
    return render(request, "accounts/admin_dashboard.html", context)


@login_required
@require_POST
def admin_course_create_view(request):
    if not _is_admin_user(request.user):
        return HttpResponseForbidden("沒有管理員權限")

    form = CourseForm(request.POST, request.FILES)
    if form.is_valid():
        course = form.save()
        messages.success(request, f"已新增課程：{course.title}")
    else:
        for field, errors in form.errors.items():
            label = form.fields[field].label if field in form.fields else field
            for err in errors:
                messages.error(request, f"課程表單（{label}）：{err}")
    return redirect("accounts:admin_dashboard")


@login_required
@require_POST
def admin_product_create_view(request):
    if not _is_admin_user(request.user):
        return HttpResponseForbidden("沒有管理員權限")

    form = ProductForm(request.POST, request.FILES)
    if form.is_valid():
        product = form.save()
        messages.success(request, f"已新增商品：{product.name}")
    else:
        for field, errors in form.errors.items():
            label = form.fields[field].label if field in form.fields else field
            for err in errors:
                messages.error(request, f"商品表單（{label}）：{err}")
    return redirect("accounts:admin_dashboard")


@login_required
@require_POST
def toggle_course_active_view(request, course_id):
    if not _is_admin_user(request.user):
        return HttpResponseForbidden("沒有管理員權限")

    course = get_object_or_404(Course, pk=course_id)
    course.is_active = not course.is_active
    course.save(update_fields=["is_active"])
    status_text = "上架" if course.is_active else "下架"
    messages.success(request, f"課程「{course.title}」已{status_text}。")
    return redirect("accounts:admin_dashboard")


@login_required
@require_POST
def toggle_product_active_view(request, product_id):
    if not _is_admin_user(request.user):
        return HttpResponseForbidden("沒有管理員權限")

    product = get_object_or_404(Product, pk=product_id)
    product.is_active = not product.is_active
    product.save(update_fields=["is_active"])
    status_text = "上架" if product.is_active else "下架"
    messages.success(request, f"商品「{product.name}」已{status_text}。")
    return redirect("accounts:admin_dashboard")


@login_required
def change_view(request):
    if not _is_admin_user(request.user):
        messages.error(request, "你沒有管理員權限，無法編輯資料。")
        return redirect("accounts:dashboard")

    item_type = (request.GET.get("type") or request.POST.get("type") or "").strip()
    raw_id = (request.GET.get("id") or request.POST.get("id") or "").strip()

    if item_type not in ("course", "product", "organization") or not raw_id.isdigit():
        messages.warning(request, "請選擇有效的資料進行編輯。")
        return redirect("accounts:admin_dashboard")

    item_id = int(raw_id)

    if item_type == "course":
        obj = get_object_or_404(Course, pk=item_id)
        form_cls = CourseForm
        page_title = f"編輯課程：{obj.title}"
    elif item_type == "product":
        obj = get_object_or_404(Product, pk=item_id)
        form_cls = ProductForm
        page_title = f"編輯商品：{obj.name}"
    else:
        obj = get_object_or_404(Organization, pk=item_id)
        form_cls = OrganizationForm
        page_title = f"編輯機構：{obj.name}"

    if request.method == "POST":
        form = form_cls(request.POST, request.FILES, instance=obj)
        if form.is_valid():
            form.save()
            messages.success(request, f"已更新「{obj}」的資料。")
            return redirect("accounts:admin_dashboard")
        messages.error(request, "資料尚有欄位未通過驗證，請檢查後再儲存。")
    else:
        form = form_cls(instance=obj)

    context = {
        "form": form,
        "item_type": item_type,
        "item_id": obj.pk,
        "page_title": page_title,
        "target_obj": obj,
    }
    return render(request, "accounts/change.html", context)

@login_required
@require_POST
def cancel_enrollment_view(request, enrollment_id):
    enrollment = get_object_or_404(Enrollment, pk=enrollment_id, student=request.user)
    if enrollment.status == Enrollment.Status.CANCELLED:
        messages.info(request, "此報名已經取消。")
    elif enrollment.status == Enrollment.Status.CONFIRMED:
        messages.warning(request, "已確認的報名無法自行取消，請聯絡客服。")
    else:
        enrollment.status = Enrollment.Status.CANCELLED
        enrollment.save(update_fields=["status"])
        messages.success(request, f"已取消「{enrollment.course.title}」的報名。")
    return redirect("accounts:dashboard")

@login_required
@require_POST
def admin_enrollment_status_view(request, enrollment_id):
    if not _is_admin_user(request.user):
        return HttpResponseForbidden("沒有管理員權限")

    enrollment = get_object_or_404(Enrollment, pk=enrollment_id)
    new_status = (request.POST.get("status") or "").strip()

    if new_status not in (Enrollment.Status.CONFIRMED, Enrollment.Status.CANCELLED):
        messages.error(request, "無效的狀態。")
        return redirect("accounts:admin_dashboard")

    enrollment.status = new_status
    enrollment.save(update_fields=["status"])
    label = "已確認" if new_status == Enrollment.Status.CONFIRMED else "已取消"
    messages.success(request, f"已將「{enrollment.course.title}」的預約{label}。")
    return redirect("accounts:admin_dashboard")

def privacy(request):
    return render(request, 'pages/privacy.html')

def terms(request):
    return render(request, 'pages/terms.html')

def contact(request):
    if request.method == "POST":
        message = request.POST.get("message", "").strip()
        if not message:
            messages.error(request, "請輸入意見內容。")
        else:
            messages.success(request, "已收到你的意見，我們會盡快回覆。")
            return redirect(request.path)   # ← 改這行，直接回 /accounts/contact/
    return render(request, "pages/contact.html")

def about(request):
    return render(request, 'about.html')

def forgot_password(request):
    return render(request, "pages/forgot_password.html")