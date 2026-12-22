from django.shortcuts import render
from django.contrib.auth.decorators import login_required
from .models import News
# Create your views here.

@login_required
def news_list(request):
    news_items = News.objects.filter(is_published=True)
    return render(request, "courses/news_list.html", {"news_items": news_items})
