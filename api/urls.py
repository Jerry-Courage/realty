from django.urls import path
from .views import (
    RegisterView, LoginView, CurrentUserView, ChangePasswordView,
    PropertyListCreateView, PropertyDetailView, PropertyAuditView,
    AgentProfileView, AgentAuditView, AgentAdminVerifyView,
    TransactionListCreateView, TransactionSettleView,
    RegistryRecordListView,
    MessageThreadListView, MessageSendView,
    ActivityFeedListView,
    PlatformStatsView, AdminAccountsView,
    csrf_token_view,
)

urlpatterns = [
    # CSRF token for SPA clients
    path('csrf/', csrf_token_view, name='csrf-token'),

    # Authentication
    path('auth/register/', RegisterView.as_view(), name='register'),
    path('auth/login/', LoginView.as_view(), name='login'),
    path('auth/me/', CurrentUserView.as_view(), name='me'),
    path('auth/change-password/', ChangePasswordView.as_view(), name='change-password'),

    # Properties
    path('properties/', PropertyListCreateView.as_view(), name='properties-list'),
    path('properties/<int:pk>/', PropertyDetailView.as_view(), name='property-detail'),
    path('properties/<int:pk>/audit/', PropertyAuditView.as_view(), name='property-audit'),

    # Agent vetting
    path('agents/', AgentProfileView.as_view(), name='agents-list'),
    path('agents/<int:pk>/audit/', AgentAuditView.as_view(), name='agent-audit'),
    path('agents/<int:pk>/verify/', AgentAdminVerifyView.as_view(), name='agent-verify'),

    # Transactions & Escrow
    path('transactions/', TransactionListCreateView.as_view(), name='transactions-list'),
    path('transactions/<int:pk>/settle/', TransactionSettleView.as_view(), name='transaction-settle'),

    # Lands Registry lookup
    path('registry/', RegistryRecordListView.as_view(), name='registry-list'),

    # Chat engine
    path('messages/', MessageThreadListView.as_view(), name='messages-list'),
    path('messages/send/', MessageSendView.as_view(), name='message-send'),

    # Activity feed
    path('activity-feed/', ActivityFeedListView.as_view(), name='activity-feed'),

    # Admin
    path('stats/', PlatformStatsView.as_view(), name='platform-stats'),
    path('admin/accounts/', AdminAccountsView.as_view(), name='admin-accounts'),
    path('admin/accounts/<int:pk>/', AdminAccountsView.as_view(), name='admin-account-detail'),
]
