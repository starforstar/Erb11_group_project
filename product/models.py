from django.conf import settings
from django.db import models
from courses.models import Course


class Product(models.Model):
    class ProductType(models.TextChoices):
        TEXTBOOK = "textbook", "教材"
        MERCHANDISE = "merchandise", "周邊商品"
    product_type = models.CharField(
        max_length=20,
        choices=ProductType.choices,
        default=ProductType.TEXTBOOK,
        verbose_name="商品類型",
    )
        
    class Courier(models.TextChoices):
        SF_EXPRESS = "sf_express", "順豐運輸"
        YTO_EXPRESS = "yto_express", "圓通速遞"
        HK_POST = "hk_post", "香港郵政"
    courier = models.CharField(
        max_length=20,
        choices=Courier.choices,
        blank=True,
        verbose_name="配送公司",
        )
    
    course = models.ForeignKey(
        Course,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="products",
        verbose_name="關聯課程",
    )
    name = models.CharField(max_length=200, verbose_name="商品名稱")
    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name="單價",
    )
    stock = models.PositiveIntegerField(default=0, verbose_name="庫存數量")
    requires_delivery = models.BooleanField(
        default=True,
        verbose_name="是否需要物流配送",
    )
    is_active = models.BooleanField(default=True, verbose_name="是否上架")
    product_image = models.ImageField(upload_to="products/", blank=True, null=True, verbose_name="圖片")
    name_TC = models.CharField(max_length=200, blank=True, verbose_name="商品名稱(繁中)")
    price_US = models.DecimalField(
    max_digits=10,
    decimal_places=2,
    null=True,
    blank=True,
    verbose_name="美元單價",
    )
    keywords = models.CharField(
    max_length=255,
    blank=True,
    verbose_name="關鍵字",
    )
    def __str__(self):
        return self.name


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "待付款"
        PAID = "paid", "已付款"
        CANCELLED = "cancelled", "已取消"
        COMPLETED = "completed", "已完成"
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        verbose_name="訂單狀態",
    )

    buyer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="orders",
        verbose_name="訂購人",
    )
    total_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        verbose_name="訂單總金額",
    )
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="下單時間")
    updated_at = models.DateTimeField(auto_now=True, verbose_name="更新時間")
    
    def __str__(self):
        return f"Order #{self.pk} - {self.buyer.username} ({self.get_status_display()})"


class OrderItem(models.Model):
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="items",
        verbose_name="所屬訂單",
    )
    # 若這筆明細是周邊/教材商品則填 product；若是課程費用則填 course（二擇一或視業務需求）
    product = models.ForeignKey(
        Product,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_items",
        verbose_name="商品",
    )
    course = models.ForeignKey(
        Course,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_items",
        verbose_name="課程",
    )
    quantity = models.PositiveIntegerField(default=1, verbose_name="數量")
    # 下單當下的單價快照，避免日後改價影響歷史訂單
    unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name="成交單價",
    )

    @property
    def subtotal(self):
        return self.unit_price * self.quantity
    
    def __str__(self):
        target = self.product.name if self.product else (self.course.title if self.course else "未指定項目")
        return f"{target} x {self.quantity}"


class PaymentGateway(models.Model):
    class Status(models.TextChoices):
        INITIATED = "initiated", "已發起"
        SUCCESS = "success", "付款成功"
        FAILED = "failed", "付款失敗"
        REFUNDED = "refunded", "已退款"
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.INITIATED,
        verbose_name="付款狀態",
    )
    
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="payments",
        verbose_name="關聯訂單",
    )
    provider = models.CharField(max_length=50, verbose_name="金流渠道")
    transaction_id = models.CharField(
        max_length=120,
        blank=True,
        verbose_name="金流交易編號",
    )
    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name="交易金額",
    )
    paid_at = models.DateTimeField(null=True, blank=True, verbose_name="付款完成時間")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="建立時間")

    def __str__(self):
        return f"Payment #{self.pk} ({self.provider}) - {self.get_status_display()}"


class Delivery(models.Model):
    class Status(models.TextChoices):
        PREPARING = "preparing", "備貨中"
        SHIPPED = "shipped", "已出貨"
        DELIVERED = "delivered", "已送達"
        RETURNED = "returned", "已退回"
    status = models.CharField(
            max_length=20,
            choices=Status.choices,
            default=Status.PREPARING,
            verbose_name="配送狀態",
        )
    
    order = models.OneToOneField(
        Order,
        on_delete=models.CASCADE,
        related_name="delivery",
        verbose_name="關聯訂單",
    )
    recipient_name = models.CharField(max_length=100, verbose_name="收件人姓名")
    recipient_phone = models.CharField(max_length=30, verbose_name="收件人電話")
    shipping_address = models.CharField(max_length=255, verbose_name="收件地址")
    tracking_number = models.CharField(
        max_length=100,
        blank=True,
        verbose_name="物流追蹤單號",
    )
    shipped_at = models.DateTimeField(null=True, blank=True, verbose_name="出貨時間")
    
    def __str__(self):
        return f"Delivery for Order #{self.order_id} - {self.get_status_display()}"