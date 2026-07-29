from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import AgentProfile, Property, RegistryRecord, Transaction, Message, MessageThread, ActivityFeedItem

User = get_user_model()

class UserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False)
    is_agent = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'role', 'momo_number', 'momo_provider', 'phone', 'location', 'first_name', 'last_name', 'password', 'is_agent')

    def get_is_agent(self, obj):
        try:
            return obj.agent_profile.role_type == 'Agent'
        except Exception:
            return False

    def create(self, validated_data):
        password = validated_data.pop('password', None)
        user = User.objects.create(**validated_data)
        if password:
            user.set_password(password)
            user.save()
        return user

class AgentProfileSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    email = serializers.CharField(source='user.email', read_only=True)
    phone = serializers.CharField(source='user.agent_profile.phone', read_only=True) # fallback compatibility
    first_name = serializers.CharField(source='user.first_name', read_only=True)
    last_name = serializers.CharField(source='user.last_name', read_only=True)

    class Meta:
        model = AgentProfile
        fields = ('id', 'user', 'username', 'email', 'phone', 'first_name', 'last_name', 'status', 'license', 'sales_volume', 'rating', 'reviews', 'experience', 'role_type', 'evidence')

class PropertySerializer(serializers.ModelSerializer):
    agent_name = serializers.CharField(source='agent.username', read_only=True)

    class Meta:
        model = Property
        fields = '__all__'

class RegistryRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = RegistryRecord
        fields = '__all__'

class TransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Transaction
        fields = '__all__'

class MessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Message
        fields = '__all__'

class MessageThreadSerializer(serializers.ModelSerializer):
    messages = MessageSerializer(many=True, read_only=True)
    participant_names = serializers.SerializerMethodField()

    class Meta:
        model = MessageThread
        fields = ('id', 'thread_id', 'participants', 'participant_names', 'messages')

    def get_participant_names(self, obj):
        names = {}
        for user in obj.participants.all():
            names[user.id] = user.username
        return names

class ActivityFeedItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = ActivityFeedItem
        fields = '__all__'
