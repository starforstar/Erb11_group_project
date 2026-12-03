from django.conf import settings
from django.db import models


class Product(models.Model):
    TYPE_CHOICES = [
        ("class_work", "興趣班習作"),
        ("community_craft", "弱勢社群手作"),
        ("merch", "原創文創週邊"),
    ]

    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    product_type = models.CharField(max_length=30, choices=TYPE_CHOICES)
    price = models.DecimalField(max_digits=8, decimal_places=2)
    stock = models.PositiveIntegerField(default=0)
    image = models.ImageField(upload_to="products/", blank=True, null=True)
    is_published = models.BooleanField(default=True)
    organization = models.ForeignKey(
        "courses.CharityOrganization",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="products",
    )
    artisan = models.ForeignKey(
        "courses.Artisan",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="products",
    )
    related_course = models.ForeignKey(
        "courses.Course",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="related_products",
    )

    def __str__(self):
        return self.name


class Order(models.Model):
    STATUS_CHOICES = [
        ("pending_payment", "待確認付款"),
        ("paid", "已付款"),
        ("cancelled", "已取消"),
        ("shipped", "已寄出"),
    ]
    PAYMENT_CHOICES = [
        ("fps", "轉數快"),
        ("payme", "PayMe"),
        ("other", "其他"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="orders",
    )
    status = models.CharField(
        max_length=30, choices=STATUS_CHOICES, default="pending_payment"
    )
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    payment_method = models.CharField(
        max_length=20, choices=PAYMENT_CHOICES, default="fps"
    )
    payment_ref = models.CharField(max_length=120, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Order #{self.pk} ({self.status})"


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(
        Product, on_delete=models.PROTECT, related_name="order_items"
    )
    quantity = models.PositiveIntegerField(default=1)
    unit_price = models.DecimalField(max_digits=8, decimal_places=2)

    def __str__(self):
        return f"{self.product} x {self.quantity}"