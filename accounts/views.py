import random

from django.contrib import messages
from django.contrib.auth import get_user_model,authenticate,login,logout
from django.shortcuts import redirect, render
from django.contrib.auth.decorators import login_required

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
        first_name = request.POST.get("first_name", "").strip()
        last_name = request.POST.get("last_name", "").strip()
        username = request.POST.get("username", "").strip()
        email = request.POST.get("email", "").strip()
        password = request.POST.get("password", "")
        password2 = request.POST.get("password2", "")
        user_captcha = request.POST.get("register_number_answer", "").strip()
        expected_answer = request.session.get("register_number_answer")

        if (
            expected_answer is None
            or not user_captcha.isdigit()
            or int(user_captcha) != expected_answer
        ):
            messages.error(request, "Captcha answer is incorrect!")
            a, b = _create_number_in_session(request)
            return render(
                request,
                "accounts/register.html",
                {"register_number_a": a, "register_number_b": b},
            )

        if password != password2:
            messages.error(request, "Passwords do not match")
            a, b = get_create_number(request)
            return render(
                request,
                "accounts/register.html",
                {"register_number_a": a, "register_number_b": b},
            )

        if User.objects.filter(username=username).exists():
            messages.error(request, "Username is Taken!")
            a, b = get_create_number(request)
            return render(
                request,
                "accounts/register.html",
                {"register_number_a": a, "register_number_b": b},
            )

        if User.objects.filter(email=email.lower()).exists():
            messages.error(request, "Email is being used!")
            a, b = get_create_number(request)
            return render(
                request,
                "accounts/register.html",
                {"register_number_a": a, "register_number_b": b},
            )

        User.objects.create_user(
            username=username,
            email=email.lower(),
            password=password,
            first_name=first_name,
            last_name=last_name,
        )
        _clear_number_in_session(request)
        messages.success(request, "You are now registered and go log-in!")
        return redirect("accounts:login")

    a, b = get_create_number(request)
    return render(
        request,
        "accounts/register.html",
        {"register_number_a": a, "register_number_b": b},
    )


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