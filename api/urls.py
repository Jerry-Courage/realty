from django.urls import path
from .views import (
    RegisterView, LoginView, CurrentUserView, PropertyListCreateView, 
    PropertyDetailView, PropertyAuditView, AgentProfileView, 
    AgentAuditView, AgentAdminVerifyView, TransactionListCreateView, 
    TransactionSettleView, RegistryRecordListView, MessageThreadListView, 
    MessageSendView, ActivityFeedListView, ChangePasswordView, csrf_token_view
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

    # Agents Vetting
    path('agents/', AgentProfileView.as_view(), name='agents-list'),
    path('agents/<int:pk>/audit/', AgentAuditView.as_view(), name='agent-audit'),
    path('agents/<int:pk>/verify/', AgentAdminVerifyView.as_view(), name='agent-verify'),

    # Transactions & Escrow holds
    path('transactions/', TransactionListCreateView.as_view(), name='transactions-list'),
    path('transactions/<int:pk>/settle/', TransactionSettleView.as_view(), name='transaction-settle'),

    # Lands Registry Lookup (Ghana registry source data)
    path('registry/', RegistryRecordListView.as_view(), name='registry-list'),

    # Chat Engine
    path('messages/', MessageThreadListView.as_view(), name='messages-list'),
    path('messages/send/', MessageSendView.as_view(), name='message-send'),

    # Activity Feed Logs
    path('activity-feed/', ActivityFeedListView.as_view(), name='activity-feed'),
]
