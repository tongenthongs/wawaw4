import { GameItem, QuickReplyTemplate, GameOrder, ChatMessage, UserProfile, StaffAttendanceRecord, FinanceRecord } from '../types';

export const INITIAL_GAME_ITEMS: GameItem[] = [
  {
    id: 'item-1',
    game_name: 'Mobile Legends',
    package_name: 'Epic to Legend (Per Star)',
    category: 'Joki Rank',
    price: 15000,
    description: 'Pengerjaan cepat oleh pro player, winrate minimal 80%, bebas request hero.',
    estimated_time: '1-2 Jam / Bintang',
    is_closed: false
  },
  {
    id: 'item-2',
    game_name: 'Mobile Legends',
    package_name: 'Legend to Mythic (Per Star)',
    category: 'Joki Rank',
    price: 25000,
    description: 'Aman tanpa cheat, menggunakan hero andalan customer atau request.',
    estimated_time: '2-3 Jam / Bintang',
    is_closed: false
  },
  {
    id: 'item-3',
    game_name: 'Mobile Legends',
    package_name: 'Paket Mythic Honor 25 Star',
    category: 'Paket Bundling',
    price: 550000,
    description: 'Paket hemat kilat dari Mythic awal menuju Honor 25 bintang.',
    estimated_time: '2-3 Hari',
    is_closed: false
  },
  {
    id: 'item-4',
    game_name: 'Roblox',
    package_name: 'Blox Fruits Level Max (1-2550)',
    category: 'Joki Level',
    price: 95000,
    description: 'Level Max + Free Bonus Fragment 50K + Superhuman/Godhuman unlocked.',
    estimated_time: '1 Hari',
    is_closed: false
  },
  {
    id: 'item-5',
    game_name: 'Roblox',
    package_name: 'Blox Fruits Awakening Full Fruit',
    category: 'Joki Item',
    price: 45000,
    description: 'Awakening raid sampai full skill untuk Buddha, Dough, atau Magma.',
    estimated_time: '5-8 Jam',
    is_closed: false
  },
  {
    id: 'item-6',
    game_name: 'Free Fire',
    package_name: 'Gold ke Grandmaster',
    category: 'Joki Rank',
    price: 180000,
    description: 'Aman 100% device bersih, jaminan garansi rank turun uang kembali.',
    estimated_time: '2 Hari',
    is_closed: false
  }
];

export const INITIAL_QUICK_REPLIES: QuickReplyTemplate[] = [
  {
    id: 'qr-1',
    shortcut: '/login',
    title: 'Minta Login Ulang',
    message: 'Halo Kak, mohon maaf akun Kakak terkena verifikasi / ter-logout otomatis oleh sistem game. Mohon kirimkan kode verifikasi (OTP) terbaru atau login sebentar ya kak agar joki bisa dilanjutkan.'
  },
  {
    id: 'qr-2',
    shortcut: '/proses',
    title: 'Mulai Dikerjakan',
    message: 'Halo Kak! Pesanan joki Kakak sudah masuk antrian dan saat ini sedang dikerjakan oleh Worker profesional kami. Mohon jangan login ke dalam game dulu ya Kak selama proses berlangsung.'
  },
  {
    id: 'qr-3',
    shortcut: '/selesai',
    title: 'Pesanan Selesai',
    message: 'Yeay! Pesanan joki Kakak sudah SELESAI dikerjakan dengan hasil maksimal. Silakan cek akun gamenya ya Kak. Jangan lupa bintang 5 dan ulasannya! Terima kasih telah order di Entong Chat.'
  },
  {
    id: 'qr-4',
    shortcut: '/qris',
    title: 'Info Pembayaran QRIS',
    message: 'Silakan melakukan pembayaran melalui QRIS All Payment di bawah ini atau transfer Bank ke Rekening Toko kami. Kirim bukti transfer di sini ya Kak!'
  }
];

export const INITIAL_USERS: UserProfile[] = [
  {
    id: 'u-admin-entong',
    username: 'entong',
    name: 'Admin Entong',
    email: 'admin@entongstore.com',
    phone: '081234567890',
    role: 'ADMIN',
    created: new Date().toISOString()
  },
  {
    id: 'u-owner-own',
    username: 'own',
    name: 'Ceo Entong',
    email: 'owner@entongstore.com',
    phone: '081234567890',
    role: 'OWNER',
    created: new Date().toISOString()
  },
  {
    id: 'u-admin-1',
    username: 'admin_entong',
    name: 'Admin Entong Utama',
    email: 'sandibayu01@gmail.com',
    phone: '081234567890',
    role: 'ADMIN',
    created: new Date().toISOString()
  },
  {
    id: 'u-worker-1',
    username: 'worker_pro',
    name: 'Worker Pro Player',
    email: 'worker@entongchat.com',
    phone: '089876543210',
    role: 'WORKER',
    created: new Date().toISOString()
  },
  {
    id: 'u-cust-1',
    username: 'budi_gamer',
    name: 'Cust-3000 - Budi Santoso',
    email: 'budi@gmail.com',
    phone: '085612345678',
    role: 'CUSTOMER',
    created: new Date().toISOString()
  }
];

export const INITIAL_ORDERS: GameOrder[] = [
  {
    id: 'ETG-20260803-20000',
    customer_id: 'u-cust-1',
    customer_name: 'Budi Santoso',
    customer_phone: '085612345678',
    game_name: 'Mobile Legends',
    package_name: 'Epic to Legend (Per Star)',
    price: 30000,
    status: 'PROSES_WORKER',
    game_username: 'BudiML#1234',
    game_password: '••••••••',
    login_method: 'Moonton',
    note: 'Tolong pakai hero Chou / Gusion ya min',
    worker_id: 'u-worker-1',
    worker_name: 'Worker Pro Player',
    created: new Date(Date.now() - 3600000 * 2).toISOString(),
    updated: new Date().toISOString()
  },
  {
    id: 'ETG-20260803-20001',
    customer_id: 'u-cust-1',
    customer_name: 'Budi Santoso',
    customer_phone: '085612345678',
    game_name: 'Roblox',
    package_name: 'Blox Fruits Level Max (1-2550)',
    price: 95000,
    status: 'ANTRIAN_LOGIN',
    game_username: 'budi_roblox99',
    game_password: '••••••••',
    login_method: 'Kode Backup Roblox',
    note: 'Fruit sekarang Magma',
    created: new Date(Date.now() - 3600000 * 5).toISOString(),
    updated: new Date().toISOString()
  }
];

export const INITIAL_CHATS: ChatMessage[] = [
  {
    id: 'chat-1',
    order_id: 'ETG-20260803-20000',
    sender_id: 'u-cust-1',
    sender_name: 'Budi Santoso',
    sender_role: 'CUSTOMER',
    message: 'Halo min, apakah joki ML saya sudah mulai dikerjakan?',
    is_read: true,
    created: new Date(Date.now() - 3600000 * 2).toISOString()
  },
  {
    id: 'chat-2',
    order_id: 'ETG-20260803-20000',
    sender_id: 'u-admin-1',
    sender_name: 'Admin Entong Utama',
    sender_role: 'ADMIN',
    message: 'Halo Kak Budi! Sudah masuk antrian worker pro kami ya kak. Silakan dipantau statusnya.',
    is_read: true,
    created: new Date(Date.now() - 3600000 * 1.5).toISOString()
  },
  {
    id: 'chat-3',
    order_id: 'ETG-20260803-20000',
    sender_id: 'u-worker-1',
    sender_name: 'Worker Pro Player',
    sender_role: 'WORKER',
    message: 'Halo Kak, saya worker yang handle akun Kakak. Sekarang sedang proses star pertama ya!',
    is_read: false,
    created: new Date(Date.now() - 600000).toISOString()
  }
];

export const INITIAL_ATTENDANCE: StaffAttendanceRecord[] = [
  {
    id: 'att-1',
    staff_id: 'u-worker-1',
    staff_name: 'Worker Pro Player',
    date: new Date().toISOString().split('T')[0],
    check_in: '08:00 WIB',
    status: 'HADIR',
    notes: 'Siap ngerjain joki hari ini'
  }
];

export const INITIAL_FINANCE: FinanceRecord[] = [
  {
    id: 'fin-1',
    type: 'INCOME',
    category: 'Joki Mobile Legends',
    amount: 30000,
    description: 'Order #ord-101 Budi Santoso',
    date: new Date().toISOString().split('T')[0],
    created_by: 'Admin Entong Utama'
  },
  {
    id: 'fin-2',
    type: 'INCOME',
    category: 'Joki Roblox',
    amount: 95000,
    description: 'Order #ord-102 Budi Santoso',
    date: new Date().toISOString().split('T')[0],
    created_by: 'Admin Entong Utama'
  }
];
