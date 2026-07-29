from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.authtoken.models import Token
from rest_framework.authentication import TokenAuthentication
from django.contrib.auth import get_user_model, authenticate, login
from django.shortcuts import get_object_or_404
from django.db.models import Q
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.http import require_GET
from .models import AgentProfile, Property, RegistryRecord, Transaction, MessageThread, Message, ActivityFeedItem
from .serializers import (
    UserSerializer, AgentProfileSerializer, PropertySerializer, 
    RegistryRecordSerializer, TransactionSerializer, MessageThreadSerializer, 
    MessageSerializer, ActivityFeedItemSerializer
)
import datetime

User = get_user_model()

@require_GET
def csrf_token_view(request):
    """Returns the CSRF cookie so the frontend can send it on POST requests."""
    return JsonResponse({'csrfToken': get_token(request)})

class RegisterView(APIView):
    # No session auth here — token-only, so CSRF is not enforced
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = UserSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            # If agent, initialize profile
            if user.role == 'agent':
                AgentProfile.objects.create(
                    user=user,
                    status='unverified',
                    license=request.data.get('license', ''),
                    experience=request.data.get('experience', '1 Year'),
                    role_type=request.data.get('role_type', 'Independent')
                )
            
            # Create Token
            token, _ = Token.objects.get_or_create(user=user)
            
            # Log activity
            ActivityFeedItem.objects.create(
                user_name=user.username,
                action=f"Signed up as a new {user.get_role_display()}",
                role=user.get_role_display()
            )
            
            return Response({
                'token': token.key,
                'user': serializer.data
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class LoginView(APIView):
    # No session auth here — token-only, so CSRF is not enforced
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        username_or_email = request.data.get('username') or request.data.get('email')
        password = request.data.get('password')
        
        # Fallback to email search if identifier looks like an email address
        if username_or_email and '@' in username_or_email:
            try:
                user_obj = User.objects.get(email__iexact=username_or_email)
                username_or_email = user_obj.username
            except User.DoesNotExist:
                pass

        user = authenticate(username=username_or_email, password=password)
        if user:
            login(request, user)
            token, _ = Token.objects.get_or_create(user=user)
            serializer = UserSerializer(user)
            return Response({
                'authenticated': True,
                'token': token.key,
                'user': serializer.data
            })
        return Response({'error': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)

class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)

    def patch(self, request):
        user = request.user
        serializer = UserSerializer(user, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

# Properties List and Creation View
class PropertyListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated()]

    def get(self, request):
        user = request.user
        
        # If user is authenticated, check their role filtering
        role = request.query_params.get('role')
        if not role and user and user.is_authenticated:
            role = user.role

        if role == 'agent' and user and user.is_authenticated:
            props = Property.objects.filter(agent=user)
        elif role == 'officer':
            props = Property.objects.filter(Q(status='pending') | Q(status='flagged'))
        else:
            props = Property.objects.filter(status='verified')

        # Optional search filtering
        location = request.query_params.get('location')
        type_filter = request.query_params.get('type')
        mode = request.query_params.get('mode')
        max_price = request.query_params.get('max_price')

        if location:
            props = props.filter(city__icontains=location)
        if type_filter and type_filter != 'all':
            props = props.filter(type=type_filter)
        if mode and mode != 'all':
            props = props.filter(mode=mode)
        if max_price:
            props = props.filter(price__lte=float(max_price))

        serializer = PropertySerializer(props, many=True)
        return Response(serializer.data)

    def post(self, request):
        user = request.user
        if user.role != 'agent':
            return Response({'error': 'Only registered agents can submit property deeds'}, status=status.HTTP_403_FORBIDDEN)
        
        data = request.data.copy()
        data['agent'] = user.id
        serializer = PropertySerializer(data=data)
        if serializer.is_valid():
            prop = serializer.save()
            ActivityFeedItem.objects.create(
                user_name=user.username,
                action=f"Listed new property: '{prop.title}'",
                role='Agent'
            )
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

class PropertyAuditView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        prop = get_object_or_404(Property, pk=pk)
        decision = request.data.get('decision')
        notes = request.data.get('notes', '')
        
        user = request.user
        if user.role != 'officer':
            return Response({'error': 'Only Lands Commission officers can audit deeds'}, status=status.HTTP_403_FORBIDDEN)

        prop.status = 'verified' if decision == 'approve' else 'rejected'
        prop.officer_notes = notes
        prop.save()

        ActivityFeedItem.objects.create(
            user_name=user.username,
            action=f"{'Approved' if decision == 'approve' else 'Flagged'} Property Title Certificate for '{prop.title}'",
            role='Officer'
        )
        return Response(PropertySerializer(prop).data)

# Agent Verification and Vetting
class AgentProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profiles = AgentProfile.objects.all()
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
        profile.evidence = ['Business_License.pdf', 'Broker_Authority.pdf']
        profile.save()

        ActivityFeedItem.objects.create(
            user_name=user.username,
            action="Submitted business credentials for Agent Certification pack",
            role='Agent'
        )
        return Response(AgentProfileSerializer(profile).data)

class AgentAuditView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        profile = get_object_or_404(AgentProfile, pk=pk)
        decision = request.data.get('decision')
        
        user = request.user
        if user.role != 'officer':
            return Response({'error': 'Only Lands Commission officers can clear agents'}, status=status.HTTP_403_FORBIDDEN)

        profile.status = 'pending_admin' if decision == 'approve' else 'unverified'
        profile.save()

        ActivityFeedItem.objects.create(
            user_name=user.username,
            action=f"{'Cleared' if decision == 'approve' else 'Rejected'} credentials application for Agent {profile.user.username}",
            role='Officer'
        )
        return Response(AgentProfileSerializer(profile).data)

class AgentAdminVerifyView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        profile = get_object_or_404(AgentProfile, pk=pk)
        action = request.data.get('action')
        
        user = request.user
        if user.role != 'admin':
            return Response({'error': 'Only Admin NITE Team can verify agents'}, status=status.HTTP_403_FORBIDDEN)

        profile.status = 'verified' if action == 'approve' else 'unverified'
        profile.save()

        ActivityFeedItem.objects.create(
            user_name=user.username,
            action=f"Confirmed and verified credentials status for Agent {profile.user.username}",
            role='System'
        )
        return Response(AgentProfileSerializer(profile).data)

# Transactions and Escrow Operations
class TransactionListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        txs = Transaction.objects.all()
        serializer = TransactionSerializer(txs, many=True)
        return Response(serializer.data)

    def post(self, request):
        user = request.user
        prop_id = request.data.get('property_id')
        prop = get_object_or_404(Property, id=prop_id)

        tx_id = f"TXN-{datetime.datetime.now().strftime('%M%S')}"
        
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

        ActivityFeedItem.objects.create(
            user_name=user.username,
            action=f"Deposited ${prop.price:,.2f} in Escrow hold for '{prop.title}'",
            role='Buyer'
        )
        return Response(TransactionSerializer(tx).data, status=status.HTTP_201_CREATED)

class TransactionSettleView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        prop = get_object_or_404(Property, pk=pk)
        action = request.data.get('action')
        
        user = request.user
        if user.role != 'admin':
            return Response({'error': 'Only NITE Admin can settle transactions'}, status=status.HTTP_403_FORBIDDEN)

        prop.escrow_status = 'released' if action == 'release' else 'refunded'
        prop.payout_status = 'released' if action == 'release' else 'refunded'
        prop.save()

        txn = Transaction.objects.filter(prop_id=str(prop.id), status='held').first()
        if txn:
            txn.status = 'released' if action == 'release' else 'refunded'
            txn.save()

            Transaction.objects.create(
                tx_id=f"TXN-{datetime.datetime.now().strftime('%M%S')}",
                buyer_name='NITE Escrow Hold' if action == 'release' else txn.buyer_name,
                seller_name=txn.seller_name if action == 'release' else 'NITE Escrow Hold',
                prop_title=prop.title,
                prop_id=str(prop.id),
                amount=prop.price,
                status=txn.status,
                type='payout' if action == 'release' else 'refund'
            )

        ActivityFeedItem.objects.create(
            user_name=user.username,
            action=f"{'Released Escrow Payout' if action == 'release' else 'Refunded Escrow Deposit'} of ${prop.price:,.2f} for '{prop.title}'",
            role='System'
        )
        return Response(PropertySerializer(prop).data)

# Lands Registry Source Data API
class RegistryRecordListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        query = request.query_params.get('search', '')
        records = RegistryRecord.objects.all()
        if query:
            records = records.filter(Q(owner_name__icontains=query) | Q(certificate_id__icontains=query))
        serializer = RegistryRecordSerializer(records, many=True)
        return Response(serializer.data)

# Chat Engine APIs
class MessageThreadListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        threads = MessageThread.objects.filter(participants=user)
        serializer = MessageThreadSerializer(threads, many=True)
        return Response(serializer.data)

class MessageSendView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user
        thread_id = request.data.get('thread_id')
        text = request.data.get('text')
        
        thread = MessageThread.objects.filter(thread_id=thread_id).first()
        if not thread:
            peer_id = request.data.get('peer_id')
            peer = get_object_or_404(User, id=peer_id)
            thread = MessageThread.objects.create(thread_id=thread_id)
            thread.participants.add(user, peer)

        msg = Message.objects.create(
            thread=thread,
            sender=user,
            sender_name=user.username,
            text=text,
            time=datetime.datetime.now().strftime('%I:%M %p')
        )
        return Response(MessageSerializer(msg).data, status=status.HTTP_201_CREATED)

class ActivityFeedListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        feeds = ActivityFeedItem.objects.all()
        serializer = ActivityFeedItemSerializer(feeds, many=True)
        return Response(serializer.data)

class ChangePasswordView(APIView):
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        current_password = request.data.get('current_password', '')
        new_password = request.data.get('new_password', '')

        # Validate new password length
        if len(new_password) < 8:
            return Response(
                {'error': 'New password must be at least 8 characters'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Verify current password
        user = request.user
        if not user.check_password(current_password):
            return Response(
                {'error': 'Current password is incorrect'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Update password
        try:
            user.set_password(new_password)
            user.save()
            # Refresh the auth token so the user stays logged in
            Token.objects.filter(user=user).delete()
            token, _ = Token.objects.get_or_create(user=user)
            return Response({'success': True, 'token': token.key}, status=status.HTTP_200_OK)
        except Exception as e:
            return Response(
                {'error': f'Password update failed: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
