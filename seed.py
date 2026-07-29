import os
import django
import datetime

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'realty_backend.settings')
django.setup()

from django.contrib.auth import get_user_model
from api.models import AgentProfile, Property, RegistryRecord, Transaction, MessageThread, Message, ActivityFeedItem

User = get_user_model()

def seed_database():
    print("Clearing existing data...")
    ActivityFeedItem.objects.all().delete()
    Message.objects.all().delete()
    MessageThread.objects.all().delete()
    Transaction.objects.all().delete()
    Property.objects.all().delete()
    AgentProfile.objects.all().delete()
    User.objects.all().delete()
    RegistryRecord.objects.all().delete()

    print("Seeding Users & Agent Profiles...")
    
    # 1. Buyers
    alex = User.objects.create_user(
        username='buyer_alex',
        email='alex.smith@realty.com',
        role='buyer',
        first_name='Alex',
        last_name='Smith',
        momo_number='0244123456',
        momo_provider='momo'
    )
    alex.set_password('alex123')
    alex.save()

    # 2. Lands Officer
    kwame = User.objects.create_user(
        username='officer_kwame',
        email='kwame.mensah@landscommission.gov.gh',
        role='officer',
        first_name='Kwame',
        last_name='Mensah'
    )
    kwame.set_password('kwame123')
    kwame.save()

    # 3. Admin NITE team
    john = User.objects.create_user(
        username='admin_john',
        email='john.doe@nite.gov.gh',
        role='admin',
        first_name='John',
        last_name='Doe'
    )
    john.set_password('john123')
    john.save()

    # 4. Agents / Sellers
    agent_data = [
        {
            'id': 'LC-ACC-99281-ST',
            'name': 'Johnathan Sterling',
            'status': 'verified',
            'license': 'AG-99281-2022',
            'sales_volume': '$42.5M',
            'rating': 4.9,
            'reviews': 124,
            'experience': '12 Years',
            'role_type': 'Agent',
            'email': 'j.sterling@sterlingrealty.com',
            'phone': '+233 55 921 0044',
            'evidence': ['Business_License.pdf', 'Broker_Registration.pdf']
        },
        {
            'id': 'LC-ACC-7721-AS',
            'name': 'Akwasi Asante',
            'status': 'verified',
            'license': 'AG-5512-2021',
            'sales_volume': '$18.2M',
            'rating': 4.7,
            'reviews': 84,
            'experience': '8 Years',
            'role_type': 'Agent',
            'email': 'akwasi@asantehomes.com',
            'phone': '+233 24 411 2299',
            'evidence': ['Business_License.pdf']
        },
        {
            'id': 'LC-ACC-8812-SA',
            'name': 'Samuel Addo',
            'status': 'verified',
            'license': 'AG-8812-2023',
            'sales_volume': '$8.5M',
            'rating': 4.5,
            'reviews': 32,
            'experience': '4 Years',
            'role_type': 'Independent',
            'email': 'sam.addo@gmail.com',
            'phone': '+233 50 112 3344',
            'evidence': ['Business_License.pdf', 'National_ID.pdf']
        },
        {
            'id': 'LC-ACC-6612-KA',
            'name': 'Kofi Asare',
            'status': 'verified',
            'license': 'AG-6612-2020',
            'sales_volume': '$22.0M',
            'rating': 4.8,
            'reviews': 95,
            'experience': '10 Years',
            'role_type': 'Agent',
            'email': 'kofi.asare@realtynet.com',
            'phone': '+233 20 882 1199',
            'evidence': ['Business_License.pdf']
        },
        {
            'id': 'LC-ACC-772-SJ',
            'name': 'Sarah Jenkins',
            'status': 'pending_officer',
            'license': 'AG-772-2024',
            'sales_volume': '$0.0',
            'rating': 0.0,
            'reviews': 0,
            'experience': '1 Year',
            'role_type': 'Independent',
            'email': 'sarah.jenkins@outlook.com',
            'phone': '+233 27 554 1122',
            'evidence': ['Business_License.pdf', 'Identity_Passport_Scan.pdf']
        },
        {
            'id': 'LC-ACC-104-DO',
            'name': 'David Osei',
            'status': 'pending_admin',
            'license': 'AG-104-2024',
            'sales_volume': '$1.2M',
            'rating': 4.2,
            'reviews': 5,
            'experience': '3 Years',
            'role_type': 'Agent',
            'email': 'david.osei@oseirealestate.com',
            'phone': '+233 24 331 4455',
            'evidence': ['Business_License.pdf', 'Broker_License_DO.pdf']
        }
    ]

    user_map = {} # maps username to User model
    for ad in agent_data:
        # Create User entry
        names = ad['name'].split(' ', 1)
        first_name = names[0]
        last_name = names[1] if len(names) > 1 else ''
        u = User.objects.create_user(
            username=ad['id'], # Username matches Sterling/Agent ID string
            email=ad['email'],
            role='agent',
            first_name=first_name,
            last_name=last_name
        )
        u.set_password('password')
        u.save()
        user_map[ad['id']] = u

        # Create Profile entry
        AgentProfile.objects.create(
            user=u,
            status=ad['status'],
            license=ad['license'],
            sales_volume=ad['sales_volume'],
            rating=ad['rating'],
            reviews=ad['reviews'],
            experience=ad['experience'],
            role_type=ad['role_type'],
            evidence=ad['evidence']
        )

    print("Seeding Official Lands Registry Source...")
    registry_data = [
        { 'certificateId': 'LC-ACC-8821-MMV', 'ownerName': 'LC-ACC-99281-ST', 'plotDetails': 'Plot 44A, West Legon, Accra', 'size': '0.45 Acres', 'status': 'Registered', 'regDate': datetime.date(2015, 8, 12) },
        { 'certificateId': 'LC-ACC-0911-LPS', 'ownerName': 'Ama Serwaa', 'plotDetails': 'Penthouse Lot 12, Cantonments Road', 'size': 'N/A (Apartment)', 'status': 'Registered', 'regDate': datetime.date(2020, 4, 18) },
        { 'certificateId': 'LC-ACC-9011-UML', 'ownerName': 'LC-ACC-7721-AS', 'plotDetails': 'Plot 88B, Ring Road, Osu Crescent', 'size': '0.22 Acres', 'status': 'Registered', 'regDate': datetime.date(2019, 11, 22) },
        { 'certificateId': 'LC-ACC-4112-CFC', 'ownerName': 'LC-ACC-99281-ST', 'plotDetails': 'Plot 104, East Legon Estate', 'size': '0.35 Acres', 'status': 'Registered', 'regDate': datetime.date(2017, 2, 14) },
        { 'certificateId': 'LC-ACC-5524-GAE', 'ownerName': 'LC-ACC-99281-ST', 'plotDetails': 'Plot 12-B, Roman Ridge Road', 'size': '0.92 Acres', 'status': 'Registered', 'regDate': datetime.date(2012, 5, 30) },
        { 'certificateId': 'LC-ACC-2299-SHA', 'ownerName': 'LC-ACC-8812-SA', 'plotDetails': 'Plot 15, Boundary Road, East Legon', 'size': '0.50 Acres', 'status': 'Registered', 'regDate': datetime.date(2021, 3, 24) },
        { 'certificateId': 'LC-ACC-7744-DCH', 'ownerName': 'LC-ACC-6612-KA', 'plotDetails': 'Plot 200, Kojo Thompson Road, Downtown', 'size': '1.20 Acres', 'status': 'Registered', 'regDate': datetime.date(2018, 9, 15) }
    ]

    for rd in registry_data:
        RegistryRecord.objects.create(
            certificate_id=rd['certificateId'],
            owner_name=rd['ownerName'],
            plot_details=rd['plotDetails'],
            size=rd['size'],
            status=rd['status'],
            reg_date=rd['regDate']
        )

    print("Seeding Property Listings...")
    properties_data = [
        {
            'id': 1,
            'title': 'Modern Minimalist Villa',
            'price': 450000.00,
            'region': 'Greater Accra',
            'city': 'West Legon, Accra',
            'type': 'house',
            'mode': 'sale',
            'beds': 4,
            'baths': 3,
            'desc': 'A gorgeous modern home boasting floor-to-ceiling glass windows, smart home integration, custom stone facades, and a beautifully landscaped private garden. Located in the serene environment of West Legon.',
            'image': '/images/modern_villa.jpg',
            'status': 'verified',
            'deedCode': 'LC-ACC-8821-MMV',
            'agentId': 'LC-ACC-99281-ST',
            'escrowStatus': 'none',
            'payoutStatus': 'none',
            'officerNotes': ''
        },
        {
            'id': 2,
            'title': 'Luxury Penthouse Suite',
            'price': 850000.00,
            'region': 'Greater Accra',
            'city': 'Cantonments, Accra',
            'type': 'apartment',
            'mode': 'sale',
            'beds': 3,
            'baths': 4,
            'desc': 'Exclusive duplex penthouse featuring a modern Italian kitchen, private rooftop splash pool, wrap-around terraces, and stunning skyline views of Downtown Accra.',
            'image': '/images/luxury_penthouse.jpg',
            'status': 'flagged',
            'deedCode': 'LC-ACC-0911-LPS',
            'agentId': 'LC-ACC-99281-ST',
            'escrowStatus': 'none',
            'payoutStatus': 'none',
            'officerNotes': 'Discrepancy in parcel boundary certificate #9011. Owner needs to upload the corrected structural plan.'
        },
        {
            'id': 3,
            'title': 'Urban Minimalist Loft',
            'price': 275000.00,
            'region': 'Greater Accra',
            'city': 'Osu, Accra',
            'type': 'apartment',
            'mode': 'sale',
            'beds': 2,
            'baths': 2,
            'desc': 'Industrial loft featuring exposed brickwork, high-end concrete floors, custom light fittings, and open floor layouts in the heart of Osu.',
            'image': '/images/luxury_penthouse.jpg',
            'status': 'verified',
            'deedCode': 'LC-ACC-9011-UML',
            'agentId': 'LC-ACC-7721-AS',
            'escrowStatus': 'none',
            'payoutStatus': 'none',
            'officerNotes': ''
        },
        {
            'id': 4,
            'title': 'Cozy Family Cottage',
            'price': 320000.00,
            'region': 'Greater Accra',
            'city': 'East Legon, Accra',
            'type': 'house',
            'mode': 'sale',
            'beds': 3,
            'baths': 2,
            'desc': 'Warm and inviting single-family cottage featuring a spacious kitchen, private child-friendly yard, security gates, and brick accents.',
            'image': '/images/modern_villa.jpg',
            'status': 'verified',
            'deedCode': 'LC-ACC-4112-CFC',
            'agentId': 'LC-ACC-99281-ST',
            'escrowStatus': 'none',
            'payoutStatus': 'none',
            'officerNotes': ''
        },
        {
            'id': 5,
            'title': 'Grand Architectural Estate',
            'price': 1200000.00,
            'region': 'Greater Accra',
            'city': 'Roman Ridge, Accra',
            'type': 'house',
            'mode': 'sale',
            'beds': 6,
            'baths': 5,
            'desc': 'Stunning luxury mansion offering formal reception rooms, high ceilings, custom swimming pool with glowing night light systems, and smart biometric security gates.',
            'image': '/images/modern_villa.jpg',
            'status': 'verified',
            'deedCode': 'LC-ACC-5524-GAE',
            'agentId': 'LC-ACC-99281-ST',
            'escrowStatus': 'none',
            'payoutStatus': 'none',
            'officerNotes': ''
        },
        {
            'id': 6,
            'title': 'Serene Heights Apartment',
            'price': 420000.00,
            'region': 'Greater Accra',
            'city': 'East Legon, Accra',
            'type': 'apartment',
            'mode': 'sale',
            'beds': 3,
            'baths': 3,
            'desc': 'High-end glass condo apartment building, modern amenities, secure underground parking, and fully vetted structure deeds.',
            'image': '/images/luxury_penthouse.jpg',
            'status': 'pending',
            'deedCode': 'LC-ACC-2299-SHA',
            'agentId': 'LC-ACC-8812-SA',
            'escrowStatus': 'none',
            'payoutStatus': 'none',
            'officerNotes': ''
        },
        {
            'id': 7,
            'title': 'Downtown Commercial Hub',
            'price': 950000.00,
            'region': 'Greater Accra',
            'city': 'Downtown, Accra',
            'type': 'commercial',
            'mode': 'sale',
            'beds': 0,
            'baths': 8,
            'desc': 'Premium glass commercial office building in Accra financial district. Excellent business parking access and modern fiber line ready.',
            'image': '/images/luxury_penthouse.jpg',
            'status': 'pending',
            'deedCode': 'LC-ACC-7744-DCH',
            'agentId': 'LC-ACC-6612-KA',
            'escrowStatus': 'none',
            'payoutStatus': 'none',
            'officerNotes': ''
        }
    ]

    for pd in properties_data:
        Property.objects.create(
            id=pd['id'],
            title=pd['title'],
            price=pd['price'],
            region=pd['region'],
            city=pd['city'],
            type=pd['type'],
            mode=pd['mode'],
            beds=pd['beds'],
            baths=pd['baths'],
            desc=pd['desc'],
            image=pd['image'],
            status=pd['status'],
            deed_code=pd['deedCode'],
            agent=user_map[pd['agentId']],
            escrow_status=pd['escrowStatus'],
            payout_status=pd['payoutStatus'],
            officer_notes=pd['officerNotes']
        )

    print("Seeding Transactions ledger...")
    transactions_data = [
        { 'txId': 'TXN-8821', 'buyerName': 'Kwame Mensah', 'sellerName': 'Johnathan Sterling', 'propTitle': 'Cozy Family Cottage', 'propId': '4', 'amount': 45000.00, 'status': 'held', 'type': 'deposit' },
        { 'txId': 'TXN-8819', 'buyerName': 'Elena Rodriguez', 'sellerName': 'Realty Commission', 'propTitle': 'Security Escrow Fee', 'propId': '1', 'amount': 1200.00, 'status': 'released', 'type': 'fee' },
        { 'txId': 'TXN-8815', 'buyerName': 'James Wilson', 'sellerName': 'Johnathan Sterling', 'propTitle': 'Modern Minimalist Villa', 'propId': '1', 'amount': 380000.00, 'status': 'released', 'type': 'payout' },
        { 'txId': 'TXN-8884', 'buyerName': 'Sarah Boateng', 'sellerName': 'Akwasi Asante', 'propTitle': 'Urban Minimalist Loft', 'propId': '3', 'amount': 12500.00, 'status': 'held', 'type': 'deposit' },
        { 'txId': 'TXN-8798', 'buyerName': 'Robert Chen', 'sellerName': 'Ama Serwaa', 'propTitle': 'Luxury Penthouse Suite', 'propId': '2', 'amount': 5000.00, 'status': 'refunded', 'type': 'refund' }
    ]

    for td in transactions_data:
        Transaction.objects.create(
            tx_id=td['txId'],
            buyer_name=td['buyerName'],
            seller_name=td['sellerName'],
            prop_title=td['propTitle'],
            prop_id=td['propId'],
            amount=td['amount'],
            status=td['status'],
            type=td['type']
        )

    print("Seeding Activity Feed...")
    activity_data = [
        { 'user': 'Ama Serwaa', 'action': 'Listed new property in East Legon', 'role': 'Agent', 'time': '12 mins ago' },
        { 'user': 'Lands Commission', 'action': 'Verified Title #GL-2024-44', 'role': 'Officer', 'time': '45 mins ago' },
        { 'user': 'David Appiah', 'action': 'Initiated Escrow for "Villa Royale"', 'role': 'Buyer', 'time': '2 hours ago' },
        { 'user': 'System Audit', 'action': 'Automated KYC check completed (42 users)', 'role': 'System', 'time': '5 hours ago' }
    ]

    for act in activity_data:
        ActivityFeedItem.objects.create(
            user_name=act['user'],
            action=act['action'],
            role=act['role'],
            time=act['time']
        )

    print("Seeding Chat Threads...")
    # Thread 1: Alex Smith <-> Johnathan Sterling
    t1 = MessageThread.objects.create(thread_id='thread_alex_johnathan')
    t1.participants.add(alex, user_map['LC-ACC-99281-ST'])
    
    Message.objects.create(thread=t1, sender=alex, sender_name='Alex Smith', text='Hello Johnathan, I am interested in the Modern Minimalist Villa. Is the Lands Commission certification verified?', time='10:30 AM')
    Message.objects.create(thread=t1, sender=user_map['LC-ACC-99281-ST'], sender_name='Johnathan Sterling', text='Hi Alex! Yes, the property title is 100% verified. You can click on the listing details to view the Lands Commission digital validation tag.', time='10:34 AM')

    # Thread 2: Johnathan Sterling <-> Officer Kwame
    t2 = MessageThread.objects.create(thread_id='thread_sterling_officer')
    t2.participants.add(user_map['LC-ACC-99281-ST'], kwame)

    Message.objects.create(thread=t2, sender=user_map['LC-ACC-99281-ST'], sender_name='Johnathan Sterling', text='Kwame, could you check why my Luxury Penthouse Suite listing in Cantonments is flagged?', time='Yesterday')
    Message.objects.create(thread=t2, sender=kwame, sender_name='Officer Kwame Mensah', text='Hello Johnathan, there is a small parcel boundary overlap on Certificate #0911. Please upload the corrected structural site plan for audit.', time='Yesterday')

    print("Database Seed Completed Successfully!")

if __name__ == '__main__':
    seed_database()
