"""
Management command to seed the database with demo accounts and sample data.
Run once after migrations: python3 manage.py seed_demo

Demo credentials:
  buyer@landevo.com   / demo1234
  agent@landevo.com   / demo1234
  officer@landevo.com / demo1234
  admin@landevo.com   / demo1234
"""

import datetime
from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from rest_framework.authtoken.models import Token
from api.models import AgentProfile, Property, Transaction, RegistryRecord, ActivityFeedItem

User = get_user_model()


class Command(BaseCommand):
    help = 'Seed demo accounts and sample property/transaction data'

    def add_arguments(self, parser):
        parser.add_argument('--force', action='store_true', help='Re-seed even if data exists')

    def handle(self, *args, **options):
        force = options.get('force', False)

        if User.objects.exists() and not force:
            self.stdout.write(self.style.WARNING(
                'Database already has users. Use --force to re-seed.'
            ))
            return

        self.stdout.write('Seeding demo data...')

        # ── 1. Create demo users ──────────────────────────────────────────────
        users = {}

        demo_accounts = [
            {'email': 'buyer@landevo.com',   'username': 'buyer_demo',   'role': 'buyer',   'first_name': 'Alex',   'last_name': 'Smith',   'phone': '0244000001'},
            {'email': 'agent@landevo.com',   'username': 'agent_demo',   'role': 'agent',   'first_name': 'Kwame',  'last_name': 'Asante',  'phone': '0244000002'},
            {'email': 'officer@landevo.com', 'username': 'officer_demo', 'role': 'officer', 'first_name': 'Abena',  'last_name': 'Mensah',  'phone': '0244000003'},
            {'email': 'admin@landevo.com',   'username': 'admin_demo',   'role': 'admin',   'first_name': 'Kofi',   'last_name': 'Nkrumah', 'phone': '0244000004'},
        ]

        for acc in demo_accounts:
            user, created = User.objects.get_or_create(
                username=acc['username'],
                defaults={
                    'email': acc['email'],
                    'role': acc['role'],
                    'first_name': acc['first_name'],
                    'last_name': acc['last_name'],
                    'phone': acc['phone'],
                }
            )
            if created or force:
                user.set_password('demo1234')
                user.save()
            Token.objects.get_or_create(user=user)
            users[acc['role']] = user
            verb = 'Created' if created else 'Updated'
            self.stdout.write(f'  {verb} {acc["role"]}: {acc["email"]}')

        # ── 2. Create agent profile ───────────────────────────────────────────
        agent_user = users['agent']
        agent_profile, _ = AgentProfile.objects.get_or_create(user=agent_user)
        agent_profile.status = 'verified'
        agent_profile.license = 'REAC-GH-2024-0042'
        agent_profile.experience = '5 Years'
        agent_profile.role_type = 'Agent'
        agent_profile.sales_volume = 'GHS 1.2M'
        agent_profile.rating = 4.8
        agent_profile.reviews = 27
        agent_profile.evidence = ['Business_Reg.pdf', 'REAC_License.pdf', 'NationalID.jpg']
        agent_profile.save()
        self.stdout.write('  Agent profile verified')

        # ── 3. Create sample properties ───────────────────────────────────────
        IMAGES = [
            'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80',
            'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
            'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80',
            'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=800&q=80',
            'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80',
            'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80',
        ]

        sample_properties = [
            {
                'title': '4-Bedroom Executive Villa, East Legon',
                'price': 285000,
                'region': 'Greater Accra',
                'city': 'East Legon, Accra',
                'type': 'house',
                'mode': 'sale',
                'beds': 4,
                'baths': 3,
                'desc': 'A stunning executive villa in the prestigious East Legon neighborhood. Features modern architecture with open-plan living, a private pool, and full security. Deed certified by the Lands Commission.',
                'image': IMAGES[0],
                'images': IMAGES[:4],
                'status': 'verified',
                'deed_code': 'LC-ACC-88210-DEED',
                'gps_coordinates': {'nw': {'lat': '5.63842', 'lng': '0.14712'}, 'ne': {'lat': '5.63842', 'lng': '0.14667'}, 'sw': {'lat': '5.63797', 'lng': '0.14712'}, 'se': {'lat': '5.63797', 'lng': '0.14667'}},
            },
            {
                'title': '2 Plots of Serviced Land in Spintex',
                'price': 52000,
                'region': 'Greater Accra',
                'city': 'Spintex, Accra',
                'type': 'land',
                'mode': 'sale',
                'beds': 0,
                'baths': 0,
                'desc': 'Two adjoining plots of fully serviced land with water, electricity, and road access in the fast-growing Spintex corridor. Ideal for residential or commercial development. Clean title, no encumbrances.',
                'image': IMAGES[5],
                'images': [IMAGES[5], IMAGES[2]],
                'status': 'verified',
                'deed_code': 'LC-ACC-71430-DEED',
                'gps_coordinates': {'nw': {'lat': '5.60821', 'lng': '0.11845'}, 'ne': {'lat': '5.60821', 'lng': '0.11800'}, 'sw': {'lat': '5.60776', 'lng': '0.11845'}, 'se': {'lat': '5.60776', 'lng': '0.11800'}},
            },
            {
                'title': '3-Bedroom Luxury Penthouse, Cantonments',
                'price': 420000,
                'region': 'Greater Accra',
                'city': 'Cantonments, Accra',
                'type': 'apartment',
                'mode': 'sale',
                'beds': 3,
                'baths': 2,
                'desc': 'Top-floor penthouse apartment in the sought-after Cantonments diplomatic enclave. Floor-to-ceiling windows, private terrace, concierge service, and underground parking. Cryptographic deed registered.',
                'image': IMAGES[4],
                'images': IMAGES[3:6],
                'status': 'verified',
                'deed_code': 'LC-ACC-90120-DEED',
                'gps_coordinates': {'nw': {'lat': '5.57233', 'lng': '0.17541'}, 'ne': {'lat': '5.57233', 'lng': '0.17496'}, 'sw': {'lat': '5.57188', 'lng': '0.17541'}, 'se': {'lat': '5.57188', 'lng': '0.17496'}},
            },
            {
                'title': 'Commercial Plot — Kumasi Central Business District',
                'price': 135000,
                'region': 'Ashanti',
                'city': 'Kumasi Metro, Ashanti',
                'type': 'commercial',
                'mode': 'sale',
                'beds': 0,
                'baths': 0,
                'desc': 'Prime commercial land parcel in the Kumasi CBD. High-traffic location suitable for retail, hospitality, or office development. Full planning permit and Lands Commission clearance granted.',
                'image': IMAGES[2],
                'images': [IMAGES[2], IMAGES[1]],
                'status': 'verified',
                'deed_code': 'LC-KSI-44821-DEED',
                'gps_coordinates': {'nw': {'lat': '6.69482', 'lng': '1.61523'}, 'ne': {'lat': '6.69482', 'lng': '1.61478'}, 'sw': {'lat': '6.69437', 'lng': '1.61523'}, 'se': {'lat': '6.69437', 'lng': '1.61478'}},
            },
            {
                'title': '5-Bedroom Detached House, Labone',
                'price': 510000,
                'region': 'Greater Accra',
                'city': 'Labone, Accra',
                'type': 'house',
                'mode': 'sale',
                'beds': 5,
                'baths': 4,
                'desc': 'Grand 5-bedroom detached house in Labone\'s quiet residential streets. Mature garden, staff quarters, double garage, and solar installation. One of Accra\'s most established premium suburbs. Title deed registered.',
                'image': IMAGES[1],
                'images': IMAGES[1:5],
                'status': 'verified',
                'deed_code': 'LC-ACC-55109-DEED',
                'gps_coordinates': {'nw': {'lat': '5.56923', 'lng': '0.17210'}, 'ne': {'lat': '5.56923', 'lng': '0.17165'}, 'sw': {'lat': '5.56878', 'lng': '0.17210'}, 'se': {'lat': '5.56878', 'lng': '0.17165'}},
            },
            {
                'title': '1-Bedroom Studio Apartment, Madina',
                'price': 28500,
                'region': 'Greater Accra',
                'city': 'Madina, Accra',
                'type': 'apartment',
                'mode': 'rent',
                'beds': 1,
                'baths': 1,
                'desc': 'Fully furnished modern studio apartment in central Madina, close to markets, universities, and transport links. Perfect for young professionals and students. Annual rent payable via escrow.',
                'image': IMAGES[3],
                'images': [IMAGES[3], IMAGES[0]],
                'status': 'verified',
                'deed_code': 'LC-ACC-61982-DEED',
                'gps_coordinates': {'nw': {'lat': '5.67821', 'lng': '0.16540'}, 'ne': {'lat': '5.67821', 'lng': '0.16495'}, 'sw': {'lat': '5.67776', 'lng': '0.16540'}, 'se': {'lat': '5.67776', 'lng': '0.16495'}},
            },
            # Pending properties for officer queue
            {
                'title': '3 Plots Land at Tema Community 25',
                'price': 78000,
                'region': 'Greater Accra',
                'city': 'Tema Metro, Greater Accra',
                'type': 'land',
                'mode': 'sale',
                'beds': 0,
                'baths': 0,
                'desc': 'Three contiguous plots in the rapidly developing Tema Community 25. All utilities connected to main street. Full cadastral survey submitted. Awaiting Lands Commission boundary confirmation.',
                'image': IMAGES[5],
                'images': [IMAGES[5]],
                'status': 'pending',
                'deed_code': 'LC-TMA-28834-PEND',
                'gps_coordinates': None,
            },
            {
                'title': '2-Bedroom Apartment, Airport Hills',
                'price': 195000,
                'region': 'Greater Accra',
                'city': 'Airport Residential Area, Accra',
                'type': 'apartment',
                'mode': 'sale',
                'beds': 2,
                'baths': 2,
                'desc': 'Modern two-bedroom apartment in the Airport Hills development. Gated community with 24-hr security and swimming pool. Indenture filed with Lands Commission. Pending final verification.',
                'image': IMAGES[4],
                'images': [IMAGES[4], IMAGES[3]],
                'status': 'pending',
                'deed_code': 'LC-ACC-33401-PEND',
                'gps_coordinates': None,
            },
        ]

        created_props = []
        for p_data in sample_properties:
            prop, created = Property.objects.get_or_create(
                deed_code=p_data['deed_code'],
                defaults={
                    'title': p_data['title'],
                    'price': p_data['price'],
                    'region': p_data['region'],
                    'city': p_data['city'],
                    'type': p_data['type'],
                    'mode': p_data['mode'],
                    'beds': p_data['beds'],
                    'baths': p_data['baths'],
                    'desc': p_data['desc'],
                    'image': p_data['image'],
                    'images': p_data['images'],
                    'status': p_data['status'],
                    'agent': agent_user,
                    'gps_coordinates': p_data.get('gps_coordinates'),
                }
            )
            created_props.append(prop)
            if created:
                self.stdout.write(f'  Property: {prop.title[:50]}')

        # ── 4. Create sample transactions ─────────────────────────────────────
        buyer_user = users['buyer']
        verified_props = [p for p in created_props if p.status == 'verified']

        if verified_props:
            # Transaction 1: held escrow
            prop1 = verified_props[0]
            tx1, created = Transaction.objects.get_or_create(
                tx_id='TXN-DEMO-0001',
                defaults={
                    'buyer_name': buyer_user.username,
                    'seller_name': agent_user.username,
                    'prop_title': prop1.title,
                    'prop_id': str(prop1.id),
                    'amount': prop1.price,
                    'status': 'held',
                    'type': 'deposit',
                }
            )
            if created:
                prop1.escrow_status = 'held'
                prop1.payout_status = 'pending'
                prop1.save()
                self.stdout.write('  Transaction: TXN-DEMO-0001 (held)')

            # Transaction 2: released
            if len(verified_props) > 1:
                prop2 = verified_props[1]
                tx2, created = Transaction.objects.get_or_create(
                    tx_id='TXN-DEMO-0002',
                    defaults={
                        'buyer_name': buyer_user.username,
                        'seller_name': agent_user.username,
                        'prop_title': prop2.title,
                        'prop_id': str(prop2.id),
                        'amount': prop2.price,
                        'status': 'released',
                        'type': 'deposit',
                    }
                )
                if created:
                    prop2.escrow_status = 'released'
                    prop2.payout_status = 'released'
                    prop2.save()
                    # Payout leg
                    Transaction.objects.get_or_create(
                        tx_id='TXN-DEMO-0003',
                        defaults={
                            'buyer_name': 'NITE Escrow',
                            'seller_name': agent_user.username,
                            'prop_title': prop2.title,
                            'prop_id': str(prop2.id),
                            'amount': prop2.price,
                            'status': 'released',
                            'type': 'payout',
                        }
                    )
                    self.stdout.write('  Transaction: TXN-DEMO-0002 (released)')

        # ── 5. Create registry records ────────────────────────────────────────
        registry_records = [
            {
                'certificate_id': 'LC/ACC/2024/0042',
                'owner_name': 'Kwame Asante',
                'plot_details': 'East Legon, Block A, Plot 14, Accra',
                'size': '0.45 acres',
                'status': 'Registered',
                'reg_date': datetime.date(2024, 3, 15),
            },
            {
                'certificate_id': 'LC/ACC/2024/0087',
                'owner_name': 'Abena Osei-Bonsu',
                'plot_details': 'Spintex Road, Block D, Plot 7, Accra',
                'size': '0.28 acres',
                'status': 'Registered',
                'reg_date': datetime.date(2024, 5, 22),
            },
            {
                'certificate_id': 'LC/KSI/2024/0019',
                'owner_name': 'Yaw Darko Holdings Ltd',
                'plot_details': 'Kumasi CBD, Section C, Plot 3, Ashanti',
                'size': '0.61 acres',
                'status': 'Registered',
                'reg_date': datetime.date(2024, 7, 8),
            },
            {
                'certificate_id': 'LC/ACC/2023/0291',
                'owner_name': 'Efua Mensah-Asare',
                'plot_details': 'Labone, Plot 22, Greater Accra',
                'size': '0.52 acres',
                'status': 'Registered',
                'reg_date': datetime.date(2023, 11, 30),
            },
            {
                'certificate_id': 'LC/TMA/2024/0055',
                'owner_name': 'TemaPort Investments',
                'plot_details': 'Tema Community 25, Block B, Plots 8-10',
                'size': '1.2 acres',
                'status': 'Pending Survey',
                'reg_date': datetime.date(2024, 8, 14),
            },
        ]

        for r in registry_records:
            RegistryRecord.objects.get_or_create(
                certificate_id=r['certificate_id'],
                defaults=r
            )
        self.stdout.write(f'  Registry records: {len(registry_records)} entries')

        # ── 6. Seed activity feed ─────────────────────────────────────────────
        feed_items = [
            {'user_name': 'Alex Smith', 'action': 'Registered as a new Buyer on the platform', 'role': 'Buyer', 'time': '9:00 AM'},
            {'user_name': 'Kwame Asante', 'action': "Listed new property: '4-Bedroom Executive Villa, East Legon'", 'role': 'Agent', 'time': '9:15 AM'},
            {'user_name': 'Abena Mensah', 'action': "Approved Property Title Certificate for 'East Legon Villa'", 'role': 'Officer', 'time': '10:30 AM'},
            {'user_name': 'Alex Smith', 'action': "Deposited GHS 285,000.00 in Escrow hold for '4-Bedroom Executive Villa'", 'role': 'Buyer', 'time': '11:05 AM'},
            {'user_name': 'Kofi Nkrumah', 'action': "Released Escrow Payout of GHS 52,000.00 for 'Spintex Plots'", 'role': 'System', 'time': '2:45 PM'},
            {'user_name': 'Kwame Asante', 'action': 'Submitted business credentials for Agent Certification pack', 'role': 'Agent', 'time': '3:20 PM'},
        ]

        if not ActivityFeedItem.objects.exists():
            for item in feed_items:
                ActivityFeedItem.objects.create(**item)
            self.stdout.write(f'  Activity feed: {len(feed_items)} entries')

        self.stdout.write(self.style.SUCCESS('\n✓ Demo seed complete!'))
        self.stdout.write('\nDemo accounts (password: demo1234):')
        self.stdout.write('  buyer@landevo.com   → Buyer Portal')
        self.stdout.write('  agent@landevo.com   → Agent/Seller Portal')
        self.stdout.write('  officer@landevo.com → Lands Commission Portal')
        self.stdout.write('  admin@landevo.com   → Platform Admin Portal')
