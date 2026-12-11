# accounts/forms.py
from django import forms
from django.contrib.auth.forms import UserCreationForm
from .models import CustomUser

class CustomUserCreationForm(UserCreationForm):
    class Meta:
        model = CustomUser
        fields = ('username', 'email', 'first_name', 'last_name')
        # 可以自訂 label 名稱
        labels = {
            'first_name': '名字',
            'last_name': '姓氏',
            'username': '使用者名稱',
            'email': 'Email',
        }