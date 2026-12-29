import json
import re
from decimal import Decimal, InvalidOperation
from functools import wraps

from django.contrib.auth.decorators import login_required
from django.db import transaction
from django.db.models import Count, F, Sum
from django.db.models.functions import TruncDate
from django.http import JsonResponse
from django.shortcuts import render
from django.utils import timezone
from django.views.decorators.http import require_GET, require_POST

from .models import Delivery, Order, OrderItem, PaymentGateway, Product

REF_PATTERN = re.compile(r"^CL-(\d+)$")


def api_login_required(view_func):
    @wraps(view_func)
    def _wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return JsonResponse(
                {"ok": False, "error": "Authentication required"},
                status=401,
            )
        return view_func(request, *args, **kwargs)

    return _wrapped


def _parse_json_body(request):
    if not request.body:
        return {}
    try:
        return json.loads(request.body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None


def _parse_decimal(value, default="0.00"):
    try:
        return Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        return Decimal(default)


def _parse_order_pk(ref):
    match = REF_PATTERN.match((ref or "").strip())
    if not match:
        return None
    return int(match.group(1))


@require_GET
def api_products(request):
    qs = Product.objects.filter(is_active=True).order_by("pk")
    items = [
        {
            "id": p.pk,
            "sku": f"P-{p.pk:04d}",
            "name": p.name,
            "type": p.product_type,
            "courier": p.courier,
            "priceHkd": float(p.price),
            "stock": p.stock,
            "requiresDelivery": p.requires_delivery,
            "img": p.product_image.url if p.product_image else "",
        }
        for p in qs
    ]
    return JsonResponse({"ok": True, "products": items})


@api_login_required
@require_POST
@transaction.atomic
def api_create_order(request):
    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({"ok": False, "error": "Invalid JSON"}, status=400)

    raw_items = payload.get("items") or []
    if not isinstance(raw_items, list) or not raw_items:
        return JsonResponse({"ok": False, "error": "Bag is empty"}, status=400)

    order = Order.objects.create(buyer=request.user, status=Order.Status.PENDING)
    subtotal = Decimal("0.00")
    needs_delivery = False

    for row in raw_items:
        if not isinstance(row, dict):
            continue
        try:
            qty = max(1, min(99, int(row.get("qty") or 1)))
        except (TypeError, ValueError):
            qty = 1

        raw_id = row.get("id") or row.get("productId")
        product = None
        if raw_id is not None and str(raw_id).strip() != "":
            try:
                product_pk = int(str(raw_id).strip())
            except (TypeError, ValueError):
                transaction.set_rollback(True)
                return JsonResponse(
                    {"ok": False, "error": f"Invalid product id: {raw_id}"},
                    status=400,
                )

            product = Product.objects.select_for_update().filter(pk=product_pk).first()
            if product is None:
                transaction.set_rollback(True)
                return JsonResponse(
                    {"ok": False, "error": f"Product {product_pk} not found"},
                    status=400,
                )
            if product.stock < qty:
                transaction.set_rollback(True)
                return JsonResponse(
                    {"ok": False, "error": f"Insufficient stock for {product.name}"},
                    status=400,
                )

            product.stock -= qty
            product.save(update_fields=["stock"])
            unit_price = product.price
            if product.requires_delivery:
                needs_delivery = True
        else:
            unit_price = max(Decimal("0.00"), _parse_decimal(row.get("priceHkd")))

        OrderItem.objects.create(
            order=order,
            product=product,
            quantity=qty,
            unit_price=unit_price,
        )
        subtotal += unit_price * qty

    shipping = max(Decimal("0.00"), _parse_decimal(payload.get("shippingHkd")))
    discount = max(Decimal("0.00"), _parse_decimal(payload.get("discountHkd")))
    order.total_amount = max(Decimal("0.00"), subtotal + shipping - discount)
    order.save(update_fields=["total_amount", "updated_at"])

    delivery_data = payload.get("delivery") or {}
    delivery_mode = str(
        delivery_data.get("mode") or payload.get("deliveryMode") or ""
    ).strip().lower()
    recipient_name = str(delivery_data.get("recipientName") or "").strip()
    recipient_phone = str(delivery_data.get("recipientPhone") or "").strip()
    shipping_address = str(delivery_data.get("shippingAddress") or "").strip()

    if delivery_mode == "pickup":
        Delivery.objects.create(
            order=order,
            recipient_name=recipient_name
            or (request.user.get_full_name() or request.user.username),
            recipient_phone=recipient_phone or "N/A",
            shipping_address=shipping_address or "門市自取（Pickup）",
        )
    elif needs_delivery or (recipient_name and recipient_phone and shipping_address):
        if not (recipient_name and recipient_phone and shipping_address):
            transaction.set_rollback(True)
            return JsonResponse(
                {"ok": False, "error": "Delivery details are incomplete"},
                status=400,
            )
        Delivery.objects.create(
            order=order,
            recipient_name=recipient_name,
            recipient_phone=recipient_phone,
            shipping_address=shipping_address,
        )

    ref = f"CL-{order.pk:06d}"
    return JsonResponse(
        {"ok": True, "ref": ref, "orderId": order.pk, "dbEnabled": True}
    )


@api_login_required
@require_POST
@transaction.atomic
def api_order_paid(request, ref):
    order_id = _parse_order_pk(ref)
    if not order_id:
        return JsonResponse({"ok": False, "error": "Invalid order ref"}, status=400)

    body = _parse_json_body(request)
    if body is None:
        return JsonResponse({"ok": False, "error": "Invalid JSON"}, status=400)

    order = (
        Order.objects.select_for_update()
        .prefetch_related("items__product")
        .filter(pk=order_id, buyer=request.user)
        .first()
    )
    if not order:
        return JsonResponse({"ok": False, "error": "Order not found"}, status=404)

    existing_payment = order.payments.filter(status=PaymentGateway.Status.SUCCESS).first()
    if order.status == Order.Status.PAID and existing_payment:
        return JsonResponse(
            {
                "ok": True,
                "ref": f"CL-{order.pk:06d}",
                "status": order.status,
                "idempotent": True,
            }
        )

    now = timezone.now()
    for item in order.items.all():
        if item.product_id:
            updated = Product.objects.filter(
                pk=item.product_id, stock__gte=item.quantity
            ).update(stock=F("stock") - item.quantity)
            if not updated:
                transaction.set_rollback(True)
                return JsonResponse(
                    {"ok": False, "error": "Insufficient stock"},
                    status=409,
                )

    order.status = Order.Status.PAID
    order.save(update_fields=["status", "updated_at"])

    PaymentGateway.objects.create(
        order=order,
        provider="stripe_test",
        transaction_id=str(body.get("paymentMethod") or ""),
        amount=order.total_amount,
        status=PaymentGateway.Status.SUCCESS,
        paid_at=now,
    )
    return JsonResponse(
        {"ok": True, "ref": f"CL-{order.pk:06d}", "status": order.status}
    )


@api_login_required
@require_GET
def api_orders_daily(request):
    qs = (
        Order.objects.filter(buyer=request.user)
        .select_related("delivery")
        .prefetch_related("items__product", "items__course", "payments")
        .order_by("-created_at")
    )
    grouped = {}

    for o in qs:
        day_str = timezone.localtime(o.created_at).strftime("%Y-%m-%d")
        bucket = grouped.setdefault(
            day_str,
            {
                "day": day_str,
                "orderCount": 0,
                "totalItems": 0,
                "totalDiscount": 0,
                "totalRevenue": 0,
                "orders": [],
            },
        )
        items_list = list(o.items.all())
        items_data = [
            {
                "sku": f"P-{it.product_id:04d}" if it.product_id else "ITEM",
                "nameEn": (
                    it.product.name
                    if it.product
                    else (it.course.title if it.course else "Item")
                ),
                "qty": it.quantity,
                "priceHkd": float(it.unit_price),
            }
            for it in items_list
        ]
        qty_sum = sum(it.quantity for it in items_list)
        payment = next(
            (p for p in o.payments.all() if p.status == PaymentGateway.Status.SUCCESS),
            None,
        )
        delivery = getattr(o, "delivery", None)

        bucket["orderCount"] += 1
        bucket["totalItems"] += qty_sum
        bucket["totalRevenue"] += float(o.total_amount)
        bucket["orders"].append(
            {
                "ref": f"CL-{o.pk:06d}",
                "status": o.status,
                "coupon": "",
                "subtotalHkd": float(o.total_amount),
                "shippingHkd": 0,
                "discountHkd": 0,
                "totalHkd": float(o.total_amount),
                "paidAt": payment.paid_at.isoformat() if payment and payment.paid_at else "",
                "paymentMethod": payment.transaction_id if payment else "",
                "deliveryStatus": delivery.status if delivery else "",
                "items": items_data,
            }
        )

    days = list(grouped.values())
    total_orders = sum(d["orderCount"] for d in days)
    total_revenue = sum(d["totalRevenue"] for d in days)
    total_items = sum(d["totalItems"] for d in days)
    day_count = len(days)

    return JsonResponse(
        {
            "summary": {
                "orderCount": total_orders,
                "totalRevenue": total_revenue,
                "totalDiscount": 0,
                "totalItems": total_items,
                "avgOrder": (total_revenue / total_orders) if total_orders else 0,
                "dayCount": day_count,
            },
            "days": days,
        }
    )


@api_login_required
@require_GET
def api_orders_charts(request):
    daily_rows = (
        Order.objects.filter(buyer=request.user)
        .annotate(day=TruncDate("created_at"))
        .values("day")
        .annotate(orders=Count("id"), revenue=Sum("total_amount"))
        .order_by("day")
    )
    status_rows = (
        Order.objects.filter(buyer=request.user)
        .values("status")
        .annotate(count=Count("id"))
    )
    return JsonResponse(
        {
            "daily": [
                {
                    "day": str(r["day"]),
                    "orders": r["orders"],
                    "revenue": float(r["revenue"] or 0),
                    "units": 0,
                }
                for r in daily_rows
                if r["day"]
            ],
            "top_skus_units": [],
            "top_skus_revenue": [],
            "categories": [],
            "coupons": [],
            "statuses": [
                {"status": r["status"], "count": r["count"]} for r in status_rows
            ],
        }
    )


def product_index(request):
    return render(request, "products/product_index.html")


def craftlink(request):
    return render(request, "products/craftlink.html")


@login_required
def orders(request):
    return render(request, "products/orders.html")


@login_required
def bag(request):
    return render(request, "products/bag.html")


@login_required
def payment(request):
    return render(request, "products/payment.html")