# accounts/forms.py
from django import forms
from django.contrib.auth.forms import UserCreationForm
from .models import CustomUser
from decimal import Decimal
from courses.models import Course
from product.models import Product

class CustomUserCreationForm(UserCreationForm):
    class Meta:
        model = CustomUser
        fields = ('username', 'email', 'first_name', 'last_name')
        widgets = {
            'username': forms.TextInput(attrs={
                'class': 'form-control',
                'placeholder': '輸入你的使用者名稱',
                'autocomplete': 'username'
            }),
            'email': forms.EmailInput(attrs={
                'class': 'form-control',
                'placeholder': '輸入你的 Email',
                'autocomplete': 'email'
            }),
            'first_name': forms.TextInput(attrs={
                'class': 'form-control',
                'placeholder': '輸入你的名字'
            }),
            'last_name': forms.TextInput(attrs={
                'class': 'form-control',
                'placeholder': '輸入你的姓氏'
            }),
        }
        
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # 密碼欄位是 UserCreationForm 內建的，要在這裡改
        self.fields['password1'].widget.attrs.update({
            'class': 'form-control',
            'placeholder': '輸入你的密碼',
            'autocomplete': 'new-password'
        })
        self.fields['password2'].widget.attrs.update({
            'class': 'form-control',
            'placeholder': '再次輸入你的密碼',
            'autocomplete': 'new-password'
        })

class CourseForm(forms.ModelForm):
    class Meta:
        model = Course
        fields = ["organization", "tutor", "title", "price", "capacity", "is_active"]
        widgets = {
            "organization": forms.Select(attrs={"class": "form-control"}),
            "tutor": forms.Select(attrs={"class": "form-control"}),
            "title": forms.TextInput(
                attrs={"class": "form-control", "placeholder": "例如：手作皮革初階班"}
            ),
            "price": forms.NumberInput(
                attrs={"class": "form-control", "step": "0.01", "min": "0"}
            ),
            "capacity": forms.NumberInput(
                attrs={"class": "form-control", "min": "1"}
            ),
            "is_active": forms.CheckboxInput(attrs={"class": "form-check-input"}),
        }

    def clean_price(self):
        price = self.cleaned_data.get("price")
        if price is not None and price < Decimal("0"):
            raise forms.ValidationError("課程價格不能小於 0。")
        return price

    def clean_capacity(self):
        capacity = self.cleaned_data.get("capacity")
        if capacity is not None and capacity < 1:
            raise forms.ValidationError("名額上限至少需為 1 人。")
        return capacity


class ProductForm(forms.ModelForm):
    class Meta:
        model = Product
        fields = [
            "name",
            "product_type",
            "price",
            "stock",
            "requires_delivery",
            "is_active",
        ]
        widgets = {
            "name": forms.TextInput(
                attrs={"class": "form-control", "placeholder": "例如：針氈基礎材料包"}
            ),
            "product_type": forms.Select(attrs={"class": "form-control"}),
            "price": forms.NumberInput(
                attrs={"class": "form-control", "step": "0.01", "min": "0"}
            ),
            "stock": forms.NumberInput(
                attrs={"class": "form-control", "min": "0"}
            ),
            "requires_delivery": forms.CheckboxInput(attrs={"class": "form-check-input"}),
            "is_active": forms.CheckboxInput(attrs={"class": "form-check-input"}),
        }

    def clean_price(self):
        price = self.cleaned_data.get("price")
        if price is not None and price < Decimal("0"):
            raise forms.ValidationError("商品單價不能小於 0。")
        return price

    def clean_stock(self):
        stock = self.cleaned_data.get("stock")
        if stock is not None and stock < 0:
            raise forms.ValidationError("庫存數量不能小於 0。")
        return stock