from django.urls import path
from . import views

app_name = "products"

urlpatterns = [
    path("products/", views.product_index, name="product_index"),
    path("products/craftlink", views.craftlink, name="craftlink"),
    path("products/bag", views.bag, name="bag"),
    path("products/orders", views.orders, name="orders"),
    path("products/payment", views.payment, name="payment"),
    path("api/orders", views.api_create_order, name="api_create_order"),
    path("api/orders/<str:ref>/paid", views.api_order_paid, name="api_order_paid"),
    path("api/orders/daily", views.api_orders_daily, name="api_orders_daily"),
    path("api/orders/charts", views.api_orders_charts, name="api_orders_charts"),
    path("api/products", views.api_products, name="api_products"),
]