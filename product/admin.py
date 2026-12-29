from django.contrib import admin
from django.utils.html import format_html

from .models import Delivery, Order, OrderItem, PaymentGateway, Product


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    autocomplete_fields = ("product", "course")
    readonly_fields = ("subtotal_display",)

    @admin.display(description="小計")
    def subtotal_display(self, obj):
        if not obj.pk:
            return "-"
        return f"HK${obj.subtotal}"


class DeliveryInline(admin.StackedInline):
    model = Delivery
    extra = 0
    can_delete = False
    fields = (
        "status",
        "recipient_name",
        "recipient_phone",
        "shipping_address",
        "tracking_number",
        "shipped_at",
    )


class PaymentGatewayInline(admin.TabularInline):
    model = PaymentGateway
    extra = 0
    readonly_fields = ("provider", "transaction_id", "amount", "status", "paid_at", "created_at")
    can_delete = False


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "image_preview",
        "name",
        "product_type",
        "courier",
        "price",
        "stock",
        "requires_delivery",
        "is_active",
    )
    list_filter = ("product_type", "courier", "requires_delivery", "is_active")
    search_fields = ("name",)
    list_editable = ("price", "stock", "is_active")
    ordering = ("pk",)

    @admin.display(description="圖片")
    def image_preview(self, obj):
        if obj.product_image:
            return format_html(
                '<img src="{}" style="width:44px;height:44px;object-fit:cover;border-radius:6px;" />',
                obj.product_image.url,
            )
        return "-"


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "ref_code",
        "buyer",
        "status",
        "total_amount",
        "delivery_status",
        "created_at",
    )
    list_filter = ("status", "created_at")
    search_fields = ("id", "buyer__username", "delivery__recipient_name", "delivery__recipient_phone")
    readonly_fields = ("created_at", "updated_at")
    inlines = (OrderItemInline, DeliveryInline, PaymentGatewayInline)
    ordering = ("-created_at",)

    @admin.display(description="訂單編號")
    def ref_code(self, obj):
        return f"CL-{obj.pk:06d}"

    @admin.display(description="配送狀態")
    def delivery_status(self, obj):
        delivery = getattr(obj, "delivery", None)
        return delivery.get_status_display() if delivery else "未建立"


@admin.register(Delivery)
class DeliveryAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "order_ref",
        "recipient_name",
        "recipient_phone",
        "status",
        "tracking_number",
        "shipped_at",
    )
    list_filter = ("status",)
    search_fields = ("recipient_name", "recipient_phone", "shipping_address", "tracking_number")
    raw_id_fields = ("order",)

    @admin.display(description="訂單編號")
    def order_ref(self, obj):
        return f"CL-{obj.order_id:06d}"


@admin.register(PaymentGateway)
class PaymentGatewayAdmin(admin.ModelAdmin):
    list_display = ("id", "order_ref", "provider", "transaction_id", "amount", "status", "paid_at")
    list_filter = ("provider", "status")
    search_fields = ("transaction_id", "order__id")
    raw_id_fields = ("order",)

    @admin.display(description="訂單編號")
    def order_ref(self, obj):
        return f"CL-{obj.order_id:06d}"