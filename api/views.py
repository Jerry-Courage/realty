import uuid
import datetime

from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.authtoken.models import Token
from rest_framework.authentication import TokenAuthentication
from django.contrib.auth import get_user_model, authenticate, login
from django.shortcuts import get_object_or_404
from django.db.models import Q, Sum
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.http import require_GET

from .models import AgentProfile, Property, RegistryRecord, Transaction, MessageThread, Message, ActivityFeedItem
from .serializers import (
    UserSerializer, AgentProfileSerializer, PropertySerializer,
    RegistryRecordSerializer, TransactionSerializer, MessageThreadSerializer,
    MessageSerializer, ActivityFeedItemSerializer
)

User = get_user_model()


def _log_activity(username, action, role):
    """Helper to create an activity feed entry."""
    ActivityFeedItem.objects.create(
        user_name=username,
        action=action,
        role=role,
        time=datetime.datetime.now().strftime('%I:%M %p')
    )


def _make_tx_id():
    """Generate a unique transaction ID."""
    return 'TXN-' + uuid.uuid4().hex[:8].upper()


@require_GET
def csrf_token_view(request):
    """Returns the CSRF cookie so the frontend can send it on POST requests."""
    return JsonResponse({'csrfToken': get_token(request)})


# ─── Auth ────────────────────────────────────────────────────────────────────

class RegisterView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = UserSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            if user.role == 'agent':
                AgentProfile.objects.create(
                    user=user,
                    status='unverified',
                    license=request.data.get('license', ''),
                    experience=request.data.get('experience', '1 Year'),
                    role_type=request.data.get('role_type', 'Independent')
                )
            token, _ = Token.objects.get_or_create(user=user)
            _log_activity(user.username, f"Signed up as a new {user.get_role_display()}", user.get_role_display())
            return Response({'token': token.key, 'user': serializer.data}, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        identifier = request.data.get('username') or request.data.get('email', '')
        password = request.data.get('password', '')

        # Allow login by email address
        if '@' in identifier:
            try:
                user_obj = User.objects.get(email__iexact=identifier)
                identifier = user_obj.username
            except User.DoesNotExist:
                pass

        user = authenticate(username=identifier, password=password)
        if user:
            login(request, user)
            token, _ = Token.objects.get_or_create(user=user)
            serializer = UserSerializer(user)
            return Response({'authenticated': True, 'token': token.key, 'user': serializer.data})
        return Response({'error': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)

    def patch(self, request):
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class ChangePasswordView(APIView):
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        current_password = request.data.get('current_password', '')
        new_password = request.data.get('new_password', '')

        if len(new_password) < 8:
            return Response({'error': 'New password must be at least 8 characters'}, status=status.HTTP_400_BAD_REQUEST)

        user = request.user
        if not user.check_password(current_password):
            return Response({'error': 'Current password is incorrect'}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.save()
        Token.objects.filter(user=user).delete()
        token, _ = Token.objects.get_or_create(user=user)
        return Response({'success': True, 'token': token.key})


# ─── Properties ──────────────────────────────────────────────────────────────

class PropertyListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated()]

    def get(self, request):
        user = request.user
        role = request.query_params.get('role')
        if not role and user and user.is_authenticated:
            role = user.role

        if role == 'agent' and user and user.is_authenticated:
            props = Property.objects.filter(agent=user)
        elif role in ('officer', 'admin'):
            props = Property.objects.all()
        else:
            props = Property.objects.filter(status='verified')

        location = request.query_params.get('location')
        type_filter = request.query_params.get('type')
        mode = request.query_params.get('mode')
        max_price = request.query_params.get('max_price')
        status_filter = request.query_params.get('status')

        if location:
            props = props.filter(Q(city__icontains=location) | Q(region__icontains=location))
        if type_filter and type_filter != 'all':
            props = props.filter(type=type_filter)
        if mode and mode != 'all':
            props = props.filter(mode=mode)
        if max_price:
            try:
                props = props.filter(price__lte=float(max_price))
            except ValueError:
                pass
        if status_filter and status_filter != 'all':
            props = props.filter(status=status_filter)

        serializer = PropertySerializer(props, many=True)
        return Response(serializer.data)

    def post(self, request):
        user = request.user
        if user.role != 'agent':
            return Response({'error': 'Only registered agents can submit property deeds'}, status=status.HTTP_403_FORBIDDEN)

        data = request.data.copy()
        data['agent'] = user.id
        # Accept camelCase gpsCoordinates from frontend
        if 'gpsCoordinates' in data and 'gps_coordinates' not in data:
            data['gps_coordinates'] = data.pop('gpsCoordinates')

        serializer = PropertySerializer(data=data)
        if serializer.is_valid():
            prop = serializer.save()
            _log_activity(user.username, f"Listed new property: '{prop.title}'", 'Agent')
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class PropertyDetailView(APIView):
    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated()]

    def get(self, request, pk):
        prop = get_object_or_404(Property, pk=pk)
        serializer = PropertySerializer(prop)
        return Response(serializer.data)

    def patch(self, request, pk):
        prop = get_object_or_404(Property, pk=pk)
        user = request.user
        if user.role != 'agent' or prop.agent != user:
            return Response({'error': 'You can only edit your own listings'}, status=status.HTTP_403_FORBIDDEN)
        serializer = PropertySerializer(prop, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class PropertyAuditView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        user = request.user
        if user.role != 'officer':
            return Response({'error': 'Only Lands Commission officers can audit deeds'}, status=status.HTTP_403_FORBIDDEN)

        prop = get_object_or_404(Property, pk=pk)
        decision = request.data.get('decision')
        notes = request.data.get('notes', '')

        if decision == 'approve':
            prop.status = 'verified'
        elif decision == 'reject':
            prop.status = 'rejected'
        elif decision == 'flag':
            prop.status = 'flagged'
        else:
            return Response({'error': 'Decision must be approve, reject, or flag'}, status=status.HTTP_400_BAD_REQUEST)

        prop.officer_notes = notes
        prop.save()

        verb = {'approve': 'Approved', 'reject': 'Rejected', 'flag': 'Flagged'}[decision]
        _log_activity(user.username, f"{verb} Property Title Certificate for '{prop.title}'", 'Officer')
        return Response(PropertySerializer(prop).data)


# ─── Agent Verification ───────────────────────────────────────────────────────

class AgentProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        # Agents see only their own profile; officers/admins see all
        if user.role == 'agent':
            try:
                profile = AgentProfile.objects.get(user=user)
                return Response(AgentProfileSerializer(profile).data)
            except AgentProfile.DoesNotExist:
                return Response({})
        profiles = AgentProfile.objects.select_related('user').all()
        serializer = AgentProfileSerializer(profiles, many=True)
        return Response(serializer.data)

    def post(self, request):
        user = request.user
        if user.role != 'agent':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)

        profile, _ = AgentProfile.objects.get_or_create(user=user)
        profile.status = 'pending_officer'
        profile.license = request.data.get('license', profile.license)
        profile.experience = request.data.get('experience', profile.experience)
        profile.role_type = request.data.get('role_type', profile.role_type)
        profile.evidence = request.data.get('evidence', ['Business_License.pdf', 'Broker_Authority.pdf'])
        profile.save()

        _log_activity(user.username, "Submitted business credentials for Agent Certification pack", 'Agent')
        return Response(AgentProfileSerializer(profile).data)


class AgentAuditView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        user = request.user
        if user.role != 'officer':
            return Response({'error': 'Only Lands Commission officers can clear agents'}, status=status.HTTP_403_FORBIDDEN)

        profile = get_object_or_404(AgentProfile, pk=pk)
        decision = request.data.get('decision')
        profile.status = 'pending_admin' if decision == 'approve' else 'unverified'
        profile.save()

        verb = 'Cleared' if decision == 'approve' else 'Rejected'
        _log_activity(user.username, f"{verb} credentials application for Agent {profile.user.username}", 'Officer')
        return Response(AgentProfileSerializer(profile).data)


class AgentAdminVerifyView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        user = request.user
        if user.role != 'admin':
            return Response({'error': 'Only Admin NITE Team can verify agents'}, status=status.HTTP_403_FORBIDDEN)

        profile = get_object_or_404(AgentProfile, pk=pk)
        action = request.data.get('action')
        profile.status = 'verified' if action == 'approve' else 'unverified'
        profile.save()

        _log_activity(user.username, f"Confirmed and verified credentials status for Agent {profile.user.username}", 'System')
        return Response(AgentProfileSerializer(profile).data)


# ─── Transactions & Escrow ────────────────────────────────────────────────────

class TransactionListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        # Buyers see only their own transactions; admins see all
        if user.role == 'buyer':
            txs = Transaction.objects.filter(buyer_name=user.username)
        elif user.role == 'agent':
            txs = Transaction.objects.filter(seller_name=user.username)
        else:
            txs = Transaction.objects.all()
        serializer = TransactionSerializer(txs, many=True)
        return Response(serializer.data)

    def post(self, request):
        user = request.user
        prop_id = request.data.get('property_id')
        prop = get_object_or_404(Property, id=prop_id)

        # Prevent duplicate escrow deposits on the same property
        if prop.escrow_status == 'held':
            return Response({'error': 'Escrow already held for this property'}, status=status.HTTP_400_BAD_REQUEST)

        tx_id = _make_tx_id()
        prop.escrow_status = 'held'
        prop.payout_status = 'pending'
        prop.save()

        tx = Transaction.objects.create(
            tx_id=tx_id,
            buyer_name=user.username,
            seller_name=prop.agent.username,
            prop_title=prop.title,
            prop_id=str(prop.id),
            amount=prop.price,
            status='held',
            type='deposit'
        )

        _log_activity(user.username, f"Deposited GHS {prop.price:,.2f} in Escrow hold for '{prop.title}'", 'Buyer')
        return Response(TransactionSerializer(tx).data, status=status.HTTP_201_CREATED)


class TransactionSettleView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        user = request.user
        if user.role != 'admin':
            return Response({'error': 'Only NITE Admin can settle transactions'}, status=status.HTTP_403_FORBIDDEN)

        prop = get_object_or_404(Property, pk=pk)
        action = request.data.get('action')

        if action not in ('release', 'refund'):
            return Response({'error': 'Action must be release or refund'}, status=status.HTTP_400_BAD_REQUEST)

        prop.escrow_status = 'released' if action == 'release' else 'refunded'
        prop.payout_status = 'released' if action == 'release' else 'refunded'
        prop.save()

        txn = Transaction.objects.filter(prop_id=str(prop.id), status='held').first()
        if txn:
            txn.status = 'released' if action == 'release' else 'refunded'
            txn.save()

            # Record payout/refund leg
            Transaction.objects.create(
                tx_id=_make_tx_id(),
                buyer_name='NITE Escrow' if action == 'release' else txn.buyer_name,
                seller_name=txn.seller_name if action == 'release' else 'NITE Escrow',
                prop_title=prop.title,
                prop_id=str(prop.id),
                amount=prop.price,
                status=txn.status,
                type='payout' if action == 'release' else 'refund'
            )

        verb = 'Released Escrow Payout' if action == 'release' else 'Refunded Escrow Deposit'
        _log_activity(user.username, f"{verb} of GHS {prop.price:,.2f} for '{prop.title}'", 'System')
        return Response(PropertySerializer(prop).data)


# ─── Registry ─────────────────────────────────────────────────────────────────

class RegistryRecordListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        query = request.query_params.get('search', '')
        records = RegistryRecord.objects.all()
        if query:
            records = records.filter(
                Q(owner_name__icontains=query) |
                Q(certificate_id__icontains=query) |
                Q(plot_details__icontains=query)
            )
        serializer = RegistryRecordSerializer(records, many=True)
        return Response(serializer.data)


# ─── Messaging ────────────────────────────────────────────────────────────────

class MessageThreadListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        threads = MessageThread.objects.filter(participants=user).prefetch_related('messages', 'participants')
        serializer = MessageThreadSerializer(threads, many=True)
        return Response(serializer.data)


class MessageSendView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user
        # Accept both camelCase (threadId) and snake_case (thread_id) from frontend
        thread_id = request.data.get('thread_id') or request.data.get('threadId')
        text = request.data.get('text', '').strip()
        peer_id = request.data.get('peer_id') or request.data.get('recipientId')

        if not text:
            return Response({'error': 'Message text is required'}, status=status.HTTP_400_BAD_REQUEST)

        thread = MessageThread.objects.filter(thread_id=thread_id).first() if thread_id else None

        if not thread:
            if not peer_id:
                return Response({'error': 'peer_id required to start a new thread'}, status=status.HTTP_400_BAD_REQUEST)
            peer = get_object_or_404(User, id=peer_id)
            new_thread_id = thread_id or f"thread_{user.id}_{peer.id}_{uuid.uuid4().hex[:6]}"
            thread = MessageThread.objects.create(thread_id=new_thread_id)
            thread.participants.add(user, peer)

        msg = Message.objects.create(
            thread=thread,
            sender=user,
            sender_name=user.get_full_name() or user.username,
            text=text,
            time=datetime.datetime.now().strftime('%I:%M %p')
        )
        return Response(MessageSerializer(msg).data, status=status.HTTP_201_CREATED)


# ─── Activity Feed ────────────────────────────────────────────────────────────

class ActivityFeedListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        feeds = ActivityFeedItem.objects.all()[:50]  # latest 50
        serializer = ActivityFeedItemSerializer(feeds, many=True)
        return Response(serializer.data)


# ─── Platform Stats (Admin) ───────────────────────────────────────────────────

class PlatformStatsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role != 'admin':
            return Response({'error': 'Admin only'}, status=status.HTTP_403_FORBIDDEN)

        total_props = Property.objects.count()
        verified = Property.objects.filter(status='verified').count()
        pending = Property.objects.filter(status='pending').count()
        flagged = Property.objects.filter(status='flagged').count()

        escrow_total = Transaction.objects.filter(type='deposit').aggregate(total=Sum('amount'))['total'] or 0
        released_total = Transaction.objects.filter(type='payout').aggregate(total=Sum('amount'))['total'] or 0

        total_users = User.objects.count()
        total_agents = User.objects.filter(role='agent').count()
        verified_agents = AgentProfile.objects.filter(status='verified').count()
        pending_agents = AgentProfile.objects.filter(status__in=['pending_officer', 'pending_admin']).count()

        return Response({
            'totalProperties': total_props,
            'verifiedProperties': verified,
            'pendingAudits': pending + flagged,
            'flaggedProperties': flagged,
            'totalEscrowVolume': float(escrow_total),
            'releasedEscrowVolume': float(released_total),
            'activeProperties': verified,
            'verifiedLandPercentage': round((verified / total_props * 100), 1) if total_props else 0,
            'totalUsers': total_users,
            'totalAgents': total_agents,
            'verifiedAgents': verified_agents,
            'pendingAgents': pending_agents,
        })


# ─── Admin Accounts ───────────────────────────────────────────────────────────

class AdminAccountsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role != 'admin':
            return Response({'error': 'Admin only'}, status=status.HTTP_403_FORBIDDEN)

        users = User.objects.all().order_by('role', 'username')
        data = []
        for u in users:
            entry = {
                'id': u.id,
                'username': u.username,
                'email': u.email,
                'role': u.role,
                'first_name': u.first_name,
                'last_name': u.last_name,
                'phone': u.phone,
                'is_active': u.is_active,
            }
            # Attach agent status if applicable
            try:
                entry['agent_status'] = u.agent_profile.status
            except Exception:
                entry['agent_status'] = None
            data.append(entry)
        return Response(data)

    def patch(self, request, pk):
        """Toggle user active status."""
        user = request.user
        if user.role != 'admin':
            return Response({'error': 'Admin only'}, status=status.HTTP_403_FORBIDDEN)

        target = get_object_or_404(User, pk=pk)
        is_active = request.data.get('is_active')
        if is_active is not None:
            target.is_active = is_active
            target.save()
        return Response({'id': target.id, 'is_active': target.is_active})
