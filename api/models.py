from django.db import models
from django.contrib.auth.models import AbstractUser

class User(AbstractUser):
    ROLE_CHOICES = (
        ('buyer', 'Buyer'),
        ('agent', 'Seller / Agent'),
        ('officer', 'Lands Commission Officer'),
        ('admin', 'Platform Admin'),
    )
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='buyer')
    momo_number = models.CharField(max_length=20, blank=True, null=True)
    momo_provider = models.CharField(max_length=20, blank=True, null=True)
    phone = models.CharField(max_length=20, blank=True, null=True)
    location = models.CharField(max_length=100, blank=True, null=True)

class AgentProfile(models.Model):
    STATUS_CHOICES = (
        ('unverified', 'Unverified'),
        ('pending_officer', 'Pending Officer Review'),
        ('pending_admin', 'Pending Admin Approval'),
        ('verified', 'Verified Agent'),
    )
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='agent_profile')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='unverified')
    license = models.CharField(max_length=50, blank=True, null=True)
    sales_volume = models.CharField(max_length=50, default='$0.0')
    rating = models.FloatField(default=0.0)
    reviews = models.IntegerField(default=0)
    experience = models.CharField(max_length=30, default='1 Year')
    role_type = models.CharField(max_length=30, default='Independent') # Agent or Independent
    evidence = models.JSONField(default=list, blank=True)

    def __str__(self):
        return f"{self.user.username} - {self.status}"

class Property(models.Model):
    TYPE_CHOICES = (
        ('house', 'House'),
        ('apartment', 'Apartment'),
        ('commercial', 'Commercial'),
        ('land', 'Land'),
    )
    STATUS_CHOICES = (
        ('verified', 'Verified'),
        ('pending', 'Pending Review'),
        ('flagged', 'Flagged'),
        ('rejected', 'Rejected'),
    )
    ESCROW_CHOICES = (
        ('none', 'None'),
        ('held', 'Held'),
        ('released', 'Released'),
        ('refunded', 'Refunded'),
    )
    
    title = models.CharField(max_length=150)
    price = models.DecimalField(max_digits=12, decimal_places=2)
    region = models.CharField(max_length=100)
    city = models.CharField(max_length=100)
    type = models.CharField(max_length=20, choices=TYPE_CHOICES, default='house')
    mode = models.CharField(max_length=20, choices=(('sale', 'For Sale'), ('rent', 'For Rent')), default='sale')
    beds = models.IntegerField(default=0)
    baths = models.IntegerField(default=0)
    desc = models.TextField()
    image = models.CharField(max_length=500, default='/images/modern_villa.jpg')
    images = models.JSONField(default=list, blank=True)  # list of additional image URLs
    gps_coordinates = models.JSONField(null=True, blank=True)  # {ne, nw, se, sw} corner coords
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    deed_code = models.CharField(max_length=100, unique=True)
    agent = models.ForeignKey(User, on_delete=models.CASCADE, related_name='listings')
    escrow_status = models.CharField(max_length=20, choices=ESCROW_CHOICES, default='none')
    payout_status = models.CharField(max_length=20, default='none')
    officer_notes = models.TextField(blank=True, null=True)
    submitted_date = models.DateField(auto_now_add=True)

    def __str__(self):
        return self.title

class RegistryRecord(models.Model):
    certificate_id = models.CharField(max_length=100, unique=True)
    owner_name = models.CharField(max_length=150)
    plot_details = models.TextField()
    size = models.CharField(max_length=50)
    status = models.CharField(max_length=50, default='Registered')
    reg_date = models.DateField()

    def __str__(self):
        return f"{self.certificate_id} - {self.owner_name}"

class Transaction(models.Model):
    STATUS_CHOICES = (
        ('held', 'Held'),
        ('released', 'Released'),
        ('refunded', 'Refunded'),
    )
    TYPE_CHOICES = (
        ('deposit', 'Deposit'),
        ('payout', 'Payout'),
        ('refund', 'Refund'),
        ('fee', 'Fee'),
    )
    tx_id = models.CharField(max_length=50, unique=True)
    buyer_name = models.CharField(max_length=150)
    seller_name = models.CharField(max_length=150)
    prop_title = models.CharField(max_length=150)
    prop_id = models.CharField(max_length=50) # reference property ID string
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    date = models.DateField(auto_now_add=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES)
    type = models.CharField(max_length=20, choices=TYPE_CHOICES)

    def __str__(self):
        return f"{self.tx_id} - {self.status}"

class MessageThread(models.Model):
    thread_id = models.CharField(max_length=100, unique=True)
    participants = models.ManyToManyField(User, related_name='threads')
    
    def __str__(self):
        return self.thread_id

class Message(models.Model):
    thread = models.ForeignKey(MessageThread, on_delete=models.CASCADE, related_name='messages')
    sender = models.ForeignKey(User, on_delete=models.CASCADE)
    sender_name = models.CharField(max_length=150)
    text = models.TextField()
    time = models.CharField(max_length=20) # stored as standard time string for display

    def __str__(self):
        return f"{self.sender_name}: {self.text[:20]}"

class ActivityFeedItem(models.Model):
    user_name = models.CharField(max_length=150)
    action = models.TextField()
    role = models.CharField(max_length=50)
    time = models.CharField(max_length=50, default='Just now')
    created_at = models.DateTimeField(auto_now_add=True, null=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user_name} ({self.role}) - {self.action[:30]}"
