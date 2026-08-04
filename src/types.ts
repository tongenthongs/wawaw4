export type UserRole = 'CUSTOMER' | 'ADMIN' | 'WORKER' | 'OWNER';

export interface UserProfile {
  id: string;
  username: string;
  password?: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  avatar?: string;
  created: string;
  muted_until?: number;
}

export type OrderStatus = 'BELUM_ORDER' | 'BOOKING' | 'ANTRIAN_LOGIN' | 'PROSES_WORKER' | 'BUTUH_LOGIN_ULANG' | 'SELESAI' | 'BATAL';

export interface GameOrder {
  id: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  game_name: string;
  package_name: string;
  price: number;
  status: OrderStatus;
  game_username: string;
  game_password?: string;
  login_method?: string;
  note?: string;
  payment_method?: 'QRIS' | 'DANA' | 'CASH' | string;
  payment_proof?: string;
  worker_id?: string;
  worker_name?: string;
  cloud_number?: string;
  created: string;
  updated: string;
}

export interface ChatMessage {
  id: string;
  order_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: UserRole;
  message: string;
  is_read: boolean;
  created: string;
  media_url?: string;
  media_type?: 'IMAGE' | 'VIDEO';
}

export interface GameItem {
  id: string;
  game_name: string;
  package_name: string;
  category: string;
  price: number;
  description: string;
  estimated_time: string;
  is_closed?: boolean;
  is_open?: boolean;
}

export interface QuickReplyTemplate {
  id: string;
  shortcut: string;
  title: string;
  message: string;
}

export interface StaffAttendanceRecord {
  id: string;
  staff_id: string;
  staff_name: string;
  date: string;
  check_in: string;
  check_out?: string;
  status: 'HADIR' | 'IZIN' | 'SAKIT';
  notes?: string;
}

export interface FinanceRecord {
  id: string;
  type: 'INCOME' | 'EXPENSE';
  category: string;
  amount: number;
  description: string;
  date: string;
  created_by: string;
}
