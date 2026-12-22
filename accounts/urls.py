from django.urls import path
from . import views

app_name = "accounts"

urlpatterns = [
    path("register/", views.register_view, name="register"),
    path("login/", views.login_view, name="login"),
    path("dashboard/", views.dashboard_view, name="dashboard"),
    path("dashboard/admin/", views.admin_dashboard_view, name="admin_dashboard"),
    path("dashboard/admin/change", views.change_view, name="change"),
    path("logout/", views.logout_view, name="logout"),
    path(
        "dashboard/admin/courses/create/",
        views.admin_course_create_view,
        name="admin_course_create",
    ),
    path(
        "dashboard/admin/products/create/",
        views.admin_product_create_view,
        name="admin_product_create",
    ),
    path(
        "dashboard/admin/courses/<int:course_id>/toggle-active/",
        views.toggle_course_active_view,
        name="toggle_course_active",
    ),
    path(
        "dashboard/admin/products/<int:product_id>/toggle-active/",
        views.toggle_product_active_view,
        name="toggle_product_active",
    ),
    path(
    "dashboard/admin/enrollments/<int:enrollment_id>/status/",
    views.admin_enrollment_status_view,
    name="admin_enrollment_status",
),
]