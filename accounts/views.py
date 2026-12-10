import random

from django.contrib import messages
from django.contrib.auth import get_user_model,authenticate,login,logout
from django.shortcuts import redirect, render
from django.contrib.auth.decorators import login_required
from .forms import CustomUserCreationForm

User = get_user_model()

def _create_number_in_session(request):
    a = random.randint(1, 9)
    b = random.randint(1, 9)
    request.session["register_number_a"] = a
    request.session["register_number_b"] = b
    request.session["register_number_answer"] = a + b
    return a, b


def get_create_number(request):
    if (
        "register_number_a" not in request.session
        or "register_number_b" not in request.session
        or "register_number_answer" not in request.session
        ):
        return _create_number_in_session(request)
    return request.session["register_number_a"], request.session["register_number_b"]


def _clear_number_in_session(request):
    request.session.pop("register_number_a", None)
    request.session.pop("register_number_b", None)
    request.session.pop("register_number_answer", None)


def register_view(request):
    if request.method == "POST":
        # 1. 先處理驗證碼 (Captcha)
        user_captcha = request.POST.get("register_number_answer", "").strip()
        expected_answer = request.session.get("register_number_answer")
        
        if (expected_answer is None or not user_captcha.isdigit() or int(user_captcha) != expected_answer):
            messages.error(request, "Captcha answer is incorrect!")
            a, b = _create_number_in_session(request)
            form = CustomUserCreationForm(request.POST) # 保留使用者填的資料
            return render(request, "accounts/register.html", {"form": form, "register_number_a": a, "register_number_b": b})

        # 2. 處理表單驗證
        form = CustomUserCreationForm(request.POST)
        if form.is_valid():
            user = form.save(commit=False)
            user.email = user.email.lower()
            user.save()
            
            _clear_number_in_session(request)
            messages.success(request, "註冊成功！請登入。")
            return redirect("accounts:login")
        else:
            # 表單有錯（例如帳號重複、密碼不一致），自動帶錯誤訊息退回
            messages.error(request, "註冊失敗，請檢查填寫內容。")
            a, b = get_create_number(request)
            return render(request, "accounts/register.html", {"form": form, "register_number_a": a, "register_number_b": b})

    # GET 請求
    form = CustomUserCreationForm()
    a, b = get_create_number(request)
    return render(request, "accounts/register.html", {"form": form, "register_number_a": a, "register_number_b": b})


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
    return render(request, "accounts/dashboard.html")