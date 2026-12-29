from decimal import Decimal
from django import forms
from django.contrib.auth.forms import UserCreationForm
from .models import CustomUser
from courses.models import Course, Organization
from product.models import Product, Delivery

class OrganizationForm(forms.ModelForm):
    class Meta:
        model = Organization
        fields = ["name", "organization_image"]  # 依實際欄位名稱調整
        widgets = {
            "name": forms.TextInput(attrs={"class": "form-control"}),
            "organization_image": forms.ClearableFileInput(
                attrs={"class": "form-control-file", "accept": "image/*"}
            ),
        }

class CustomUserCreationForm(UserCreationForm):
    class Meta:
        model = CustomUser
        fields = ("username", "email", "first_name", "last_name")
        widgets = {
            "username": forms.TextInput(
                attrs={
                    "class": "form-control",
                    "placeholder": "輸入你的使用者名稱",
                    "autocomplete": "username",
                }
            ),
            "email": forms.EmailInput(
                attrs={
                    "class": "form-control",
                    "placeholder": "輸入你的 Email",
                    "autocomplete": "email",
                }
            ),
            "first_name": forms.TextInput(
                attrs={
                    "class": "form-control",
                    "placeholder": "輸入你的名字",
                }
            ),
            "last_name": forms.TextInput(
                attrs={
                    "class": "form-control",
                    "placeholder": "輸入你的姓氏",
                }
            ),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["password1"].widget.attrs.update(
            {
                "class": "form-control",
                "placeholder": "輸入你的密碼",
                "autocomplete": "new-password",
            }
        )
        self.fields["password2"].widget.attrs.update(
            {
                "class": "form-control",
                "placeholder": "再次輸入密碼",
                "autocomplete": "new-password",
            }
        )


class CourseForm(forms.ModelForm):
    class Meta:
        model = Course
        fields = [
            "organization",
            "tutor",
            "title",
            "location",
            "start_time",
            "end_time",
            "price",
            "capacity",
            "min_students",
            "registration_deadline",
            "course_description",
            "course_image",
            "is_active",
        ]
        widgets = {
            "organization": forms.Select(attrs={"class": "form-control"}),
            "tutor": forms.Select(attrs={"class": "form-control"}),
            "title": forms.TextInput(
                attrs={"class": "form-control", "placeholder": "例如：手作皮革初階班"}
            ),
            "location": forms.TextInput(
                attrs={"class": "form-control", "placeholder": "例如：觀塘社區中心 2 樓"}
            ),
            "start_time": forms.DateInput(
                attrs={"class": "form-control", "type": "date"}
            ),
            "end_time": forms.DateInput(
                attrs={"class": "form-control", "type": "date"}
            ),
            "price": forms.NumberInput(
                attrs={"class": "form-control", "step": "0.01", "min": "0"}
            ),
            "capacity": forms.NumberInput(
                attrs={"class": "form-control", "min": "1"}
            ),
            "registration_deadline": forms.DateInput(
                attrs={"class": "form-control", "type": "date"}
            ),
            "min_students": forms.NumberInput(
                attrs={"class": "form-control", "step": "1", "min": "1"}
            ),
            "course_description": forms.Textarea(
                attrs={
                    "class": "form-control",
                    "rows": 3,
                    "placeholder": "填寫課程內容、適合對象或自備工具說明",
                }
            ),
            "course_image": forms.ClearableFileInput(
                attrs={"class": "form-control-file", "accept": "image/*"}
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

    def clean(self):
        cleaned_data = super().clean()
        start_time = cleaned_data.get("start_time")
        end_time = cleaned_data.get("end_time")
        if start_time and end_time and end_time < start_time:
            self.add_error("end_time", "結束日期不能早於開課日期。")
        return cleaned_data


class ProductForm(forms.ModelForm):
    class Meta:
        model = Product
        fields = [
            "name",
            "product_type",
            "course",
            "courier",
            "price",
            "stock",
            "product_image",
            "is_active",
        ]
        widgets = {
            "name": forms.TextInput(
                attrs={"class": "form-control", "placeholder": "例如：針氈基礎材料包"}
            ),
            "product_type": forms.Select(attrs={"class": "form-control"}),
            "course": forms.Select(attrs={"class": "form-control"}),
            "courier": forms.Select(attrs={"class": "form-control"}),
            "price": forms.NumberInput(
                attrs={"class": "form-control", "step": "0.01", "min": "0"}
            ),
            "stock": forms.NumberInput(
                attrs={"class": "form-control", "min": "0"}
            ),
            "product_image": forms.ClearableFileInput(
                attrs={"class": "form-control-file", "accept": "image/*"}
            ),
            "is_active": forms.CheckboxInput(attrs={"class": "form-check-input"}),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if "course" in self.fields:
            self.fields["course"].required = False
            self.fields["course"].empty_label = "不指定課程（獨立商品）"
        if "courier" in self.fields:
            self.fields["courier"].required = False
            self.fields["courier"].choices = [
                ("", "不指定物流／免配送"),
                *Product.Courier.choices,
            ]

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