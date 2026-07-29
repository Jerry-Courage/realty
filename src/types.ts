export interface Property {
    id: string;
    title: string;
    price: number;
    region: string;
    city: string;
    type: 'house' | 'apartment' | 'commercial' | 'land';
    mode: 'sale' | 'rent';
    beds: number;
    baths: number;
    desc: string;
    image: string;
    images?: string[];
    status: 'verified' | 'pending' | 'flagged' | 'rejected';
    deedCode: string;
    agentId: string;
    agentName?: string;
    escrowStatus: 'none' | 'held' | 'released' | 'refunded';
    payoutStatus: 'none' | 'pending' | 'released' | 'refunded';
    officerNotes?: string;
    submittedDate: string;
    gpsCoordinates?: {
      nw: { lat: string; lng: string };
      ne: { lat: string; lng: string };
      sw: { lat: string; lng: string };
      se: { lat: string; lng: string };
    } | null;
}

export interface Agent {
    id: string;
    name: string;
    status: 'verified' | 'pending_officer' | 'pending_admin' | 'unverified';
    license: string;
    salesVolume: string;
    rating: number;
    reviews: number;
    experience: string;
    role: 'Agent' | 'Independent';
    email: string;
    phone: string;
    evidence: string[];
}

export interface RegistryRecord {
    certificate_id: string;
    owner_name: string;
    plot_details: string;
    size: string;
    status: string;
    reg_date?: string;
}

export interface Transaction {
    txId: string;
    buyerName: string;
    sellerName: string;
    propTitle: string;
    propId: string;
    amount: number;
    date: string;
    status: 'held' | 'released' | 'refunded';
    type: 'deposit' | 'payout' | 'refund' | 'fee';
}

export interface ActivityFeedItem {
    id: number;
    user: string;
    action: string;
    role: string;
    time: string;
}

export interface Message {
    sender: string;
    senderName: string;
    text: string;
    time: string;
}

export interface MessageThread {
    threadId: string;
    participants: string[];
    participantNames: Record<string, string>;
    messages: Message[];
}
