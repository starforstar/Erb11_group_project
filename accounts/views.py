import random
from django.core import signing
from django.contrib import messages
from django.contrib.auth import get_user_model,authenticate,login,logout
from django.shortcuts import redirect, render, get_object_or_404
from django.contrib.auth.decorators import login_required
from .forms import CustomUserCreationForm
from django.db.models import Prefetch
# 如果你的 Course 和 Order 在不同 app，記得 import
from courses.models import Enrollment, Course
from product.models import Order, OrderItem, Product
from .forms import CourseForm, ProductForm
from django.http import HttpResponseForbidden
from django.views.decorators.http import require_POST

User = get_user_model()

def register_view(request):
    if request.method == "POST":
        # 1. 取得前端傳來的加密驗證碼字串
        captcha_token = request.POST.get("captcha_token", "")
        user_captcha = request.POST.get("register_number_answer", "").strip()
        
        try:
            # 解密並驗證（有效期為 5 分鐘 = 300 秒）
            expected_answer = signing.loads(captcha_token, max_age=300)
        except signing.BadSignature:
            expected_answer = None

        if (expected_answer is None or not user_captcha.isdigit() or int(user_captcha) != expected_answer):
            messages.error(request, "驗證碼錯誤或已過期！")
            # 重新產生新的加密 Token
            a = random.randint(1, 9)
            b = random.randint(1, 9)
            captcha_token = signing.dumps(a + b)
            form = CustomUserCreationForm(request.POST)
            return render(request, "accounts/register.html", {
                "form": form, 
                "register_number_a": a, 
                "register_number_b": b,
                "captcha_token": captcha_token # 傳給模板
            })

        # 2. 驗證成功，處理表單
        form = CustomUserCreationForm(request.POST)
        if form.is_valid():
            # ... (儲存使用者的邏輯不變) ...
            user = form.save()
            messages.success(request,'You are now registered and go log-in!')
            return redirect("accounts:login")
        else:
            # 表單驗證失敗，也要重新產生 Token 和驗證碼
            a = random.randint(1, 9)
            b = random.randint(1, 9)
            captcha_token = signing.dumps(a + b)
            return render(request, "accounts/register.html", {
                "form": form, 
                "register_number_a": a, 
                "register_number_b": b,
                "captcha_token": captcha_token
            })

    # GET 請求
    form = CustomUserCreationForm()
    a = random.randint(1, 9)
    b = random.randint(1, 9)
    captcha_token = signing.dumps(a + b)
    
    return render(request, "accounts/register.html", {
        "form": form, 
        "register_number_a": a, 
        "register_number_b": b,
        "captcha_token": captcha_token
    })


def login_view(request):
    if request.method == "POST":
        username = request.POST.get("username", "").strip()
        password = request.POST.get("password", "")

        if not username or not password:
            messages.error(request, "Please enter both username and password.")
            return render(
                request,
                "accounts/login.html",
                {"username": username},
            )

        user = authenticate(request, username=username, password=password)
        if user is not None:
            login(request, user)
            messages.success(request, "You are now logged in!")
            if _is_admin_user(user):
                return redirect("accounts:admin_dashboard")
            return redirect("accounts:dashboard")

        messages.error(request, "Invalid username or password.")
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

    # 1. 只抓目前登入使用者的報名紀錄，並順便帶出課程與導師/機構資訊，避免 N+1 查詢
    enrollments = (
        Enrollment.objects.filter(student=user)
        .select_related("course", "course__organization", "course__tutor")
        .order_by("-enrolled_at")
    )

    # 2. 只抓目前登入使用者的訂單，並預先抓出明細（含商品與課程）及付款紀錄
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

    # 3. 轉成 list 一次評估查詢，方便做摘要統計與空資料判斷
    enrollment_list = list(enrollments)
    order_list = list(orders)

    # 4. 配送狀態安全整理：一對一 delivery 若不存在，安全回傳 None 而不拋例外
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
def _is_admin_user(user) -> bool:
    return bool(
        user
        and user.is_authenticated
        and (getattr(user, "role", None) == "admin" or user.is_staff or user.is_superuser)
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

    course_form = CourseForm(initial={"is_active": True})
    product_form = ProductForm(initial={"is_active": True, "requires_delivery": True})

    context = {
        "courses": courses,
        "products": products,
        "course_form": course_form,
        "product_form": product_form,
        "stats": {
            "active_courses_count": sum(1 for c in courses if c.is_active),
            "total_courses_count": len(courses),
            "active_products_count": sum(1 for p in products if p.is_active),
            "total_products_count": len(products),
            "enrollments_count": Enrollment.objects.count(),
            "orders_count": Order.objects.count(),
        },
    }
    return render(request, "accounts/admin_dashboard.html", context)


@login_required
@require_POST
def admin_course_create_view(request):
    if not _is_admin_user(request.user):
        return HttpResponseForbidden("沒有管理員權限")

    form = CourseForm(request.POST)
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

    form = ProductForm(request.POST)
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