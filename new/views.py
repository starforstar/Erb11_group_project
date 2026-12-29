from django.shortcuts import render
from .models import News
# Create your views here.

def news_list(request):
    news_items = News.objects.filter(is_published=True)
    return render(request, "courses/news_list.html", {"news_items": news_items})
