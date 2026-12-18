from django.urls import path
from . import views

app_name = "courses"


urlpatterns = [
    path("", views.home, name="home"),
    path("courses/", views.course_list, name="course_list"),
    path("organizations/", views.organization, name="organization")]