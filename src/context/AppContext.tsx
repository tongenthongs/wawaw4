import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { UserProfile, GameOrder, ChatMessage, GameItem, QuickReplyTemplate, StaffAttendanceRecord, FinanceRecord, OrderStatus, UserRole } from '../types';
import { pb } from '../lib/pocketbase';
import { collection, onSnapshot, query, orderBy, limit, setDoc, doc, updateDoc, deleteDoc, addDoc, writeBatch, getDocs, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { INITIAL_USERS, INITIAL_ORDERS, INITIAL_CHATS, INITIAL_GAME_ITEMS, INITIAL_QUICK_REPLIES, INITIAL_ATTENDANCE, INITIAL_FINANCE } from '../lib/mockData';

interface AppContextType {
  currentUser: UserProfile | null;
  setCurrentUser: (user: UserProfile | null) => void;
  users: UserProfile[];
  orders: GameOrder[];
  chats: ChatMessage[];
  items: GameItem[];
  quickReplies: QuickReplyTemplate[];
  attendance: StaffAttendanceRecord[];
  finance: FinanceRecord[];
  isOnlinePB: boolean;
  
  // Anti-Spam Mute System
  mutedUsers: Record<string, number>;
  isUserMuted: (key: string) => boolean;
  getMuteRemainingSeconds: (key: string) => number;
  muteUser: (key: string, minutes?: number) => void;
  unmuteUser: (key: string) => void;

  // Payment & Admin Settings
  adminStatus: 'ONLINE' | 'OFFLINE';
  qrisImageUrl: string;
  danaNumber: string;
  danaName: string;
  storeAvatarUrl: string;
  updatePaymentSettings: (settings: { qrisImageUrl?: string; danaNumber?: string; danaName?: string; adminStatus?: 'ONLINE' | 'OFFLINE'; storeAvatarUrl?: string }) => void;

  // Auth actions
  login: (identity: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  register: (name: string, username: string, phone: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  
  // Order actions
  createOrder: (orderData: Omit<GameOrder, 'id' | 'created' | 'updated'>) => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus, workerId?: string, workerName?: string) => Promise<void>;
  
  // Chat actions
  sendMessage: (orderId: string, message: string, mediaUrl?: string, mediaType?: 'IMAGE' | 'VIDEO') => Promise<void>;
  clearOrderChats: (orderId: string) => Promise<void>;
  markChatAsRead: (orderId: string, readerRole?: UserRole) => Promise<void>;
  
  // Item actions
  saveItem: (item: GameItem) => void;
  deleteItem: (id: string) => void;
  
  // Quick reply actions
  saveQuickReply: (qr: QuickReplyTemplate) => void;
  deleteQuickReply: (id: string) => void;

  // User/Customer/Staff actions
  custCounter: number;
  getNextCustCode: () => string;
  saveUser: (user: UserProfile) => void;
  deleteUser: (id: string) => void;

  // Order CRUD
  updateOrder: (order: GameOrder) => void;
  deleteOrder: (id: string) => void;

  // Attendance actions
  checkInStaff: (staffId: string, staffName: string) => void;

  // Finance actions
  addFinanceRecord: (record: Omit<FinanceRecord, 'id'>) => void;

  // Rate limiter & captcha state
  submitCount: number;
  lastSubmitTime: number;
  isRateLimited: boolean;
  captchaQuestion: { num1: number; num2: number; op?: string; answer: number };
  refreshCaptcha: () => void;

  // Database Maintenance & Optimization
  optimizeDatabase: () => void;
  resetQuotaExceeded: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const safeGetStorage = <T,>(key: string, fallback: T): T => {
  try {
    const item = localStorage.getItem(key);
    if (!item) return fallback;
    return JSON.parse(item);
  } catch {
    return fallback;
  }
};

const compressPayload = (obj: any): any => {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(compressPayload);
  }
  const compressed: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'string') {
      if (v.length > 1500 && (v.startsWith('data:image') || v.startsWith('data:video') || v.startsWith('blob:'))) {
        compressed[k] = '[COMPRESSED_MEDIA]';
      } else {
        compressed[k] = v.trim();
      }
    } else if (typeof v === 'object') {
      compressed[k] = compressPayload(v);
    } else {
      compressed[k] = v;
    }
  }
  return compressed;
};

const safeSetStorage = (key: string, value: any) => {
  try {
    let valToStore = compressPayload(value);
    if (key === 'entong_chats' && Array.isArray(valToStore)) {
      valToStore = valToStore.slice(-100); // Keep max 100 recent chats compressed for minimal DB footprint
    } else if (key === 'entong_orders' && Array.isArray(valToStore)) {
      valToStore = valToStore.slice(-80); // Keep max 80 recent orders compressed
    } else if (key === 'entong_items' && Array.isArray(valToStore)) {
      valToStore = valToStore.slice(-50);
    }
    const stringified = typeof valToStore === 'string' ? valToStore : JSON.stringify(valToStore);
    localStorage.setItem(key, stringified);
  } catch (e) {
    console.warn(`LocalStorage quota exceeded for ${key}, aggressive trimming...`, e);
    try {
      if (Array.isArray(value)) {
        localStorage.setItem(key, JSON.stringify(value.slice(-30)));
      } else {
        localStorage.setItem(key, JSON.stringify([]));
      }
    } catch (e2) {
      console.error(`Failed to save ${key}`, e2);
    }
  }
};

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    return safeGetStorage('entong_current_user', null);
  });

  const [users, setUsers] = useState<UserProfile[]>(() => {
    return safeGetStorage('entong_users', INITIAL_USERS);
  });

  const [orders, setOrders] = useState<GameOrder[]>(() => {
    return safeGetStorage('entong_orders', INITIAL_ORDERS);
  });

  const [chats, setChats] = useState<ChatMessage[]>(() => {
    return safeGetStorage('entong_chats', INITIAL_CHATS);
  });

  const [items, setItems] = useState<GameItem[]>(() => {
    return safeGetStorage('entong_items', INITIAL_GAME_ITEMS);
  });

  const [quickReplies, setQuickReplies] = useState<QuickReplyTemplate[]>(() => {
    return safeGetStorage('entong_qrs', INITIAL_QUICK_REPLIES);
  });

  const [attendance, setAttendance] = useState<StaffAttendanceRecord[]>(() => {
    return safeGetStorage('entong_attendance', INITIAL_ATTENDANCE);
  });

  const [finance, setFinance] = useState<FinanceRecord[]>(() => {
    return safeGetStorage('entong_finance', INITIAL_FINANCE);
  });

  const [isOnlinePB, setIsOnlinePB] = useState<boolean>(false);

  enum OperationType {
    CREATE = 'create',
    UPDATE = 'update',
    DELETE = 'delete',
    LIST = 'list',
    GET = 'get',
    WRITE = 'write',
  }

  function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null, unsubscribe: () => void) {
    const errMessage = error instanceof Error ? error.message : String(error);
    
    if (errMessage.includes('resource-exhausted') || errMessage.includes('Quota')) {
      console.error('Firestore Quota Exceeded. Disabling Firestore sync:', path);
      try {
        localStorage.setItem('firestore_quota_exceeded', 'true');
        setIsOnlinePB(false);
      } catch {}
      unsubscribe();
    }

    console.error(`Firestore Error: ${operationType} on ${path}: ${errMessage}`);
  }

  // Admin & Payment Settings State
  const [orderCounter, setOrderCounter] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('entong_order_counter');
      return saved ? parseInt(saved, 10) : 20002;
    } catch {
      return 20002;
    }
  });

  const [custCounter, setCustCounter] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('entong_cust_counter');
      return saved ? parseInt(saved, 10) : 3001;
    } catch {
      return 3001;
    }
  });

  const getNextCustCode = (): string => {
    const code = `Cust-${custCounter}`;
    setCustCounter(c => {
      const next = c + 1;
      localStorage.setItem('entong_cust_counter', next.toString());
      return next;
    });
    return code;
  };

  // Anti-Spam Mute System State
  const [mutedUsers, setMutedUsers] = useState<Record<string, number>>(() => {
    return safeGetStorage('entong_muted_users', {});
  });

  useEffect(() => {
    safeSetStorage('entong_muted_users', mutedUsers);
  }, [mutedUsers]);

  const isUserMuted = (key: string): boolean => {
    if (!key) return false;
    const until = mutedUsers[key];
    if (!until) return false;
    if (Date.now() >= until) {
      return false;
    }
    return true;
  };

  const getMuteRemainingSeconds = (key: string): number => {
    if (!key) return 0;
    const until = mutedUsers[key];
    if (!until) return 0;
    const diff = Math.ceil((until - Date.now()) / 1000);
    return diff > 0 ? diff : 0;
  };

  const muteUser = (key: string, minutes: number = 15) => {
    if (!key) return;
    const until = Date.now() + minutes * 60 * 1000;
    setMutedUsers(prev => ({
      ...prev,
      [key]: until
    }));
  };

  const unmuteUser = (key: string) => {
    if (!key) return;
    setMutedUsers(prev => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const [adminStatus, setAdminStatus] = useState<'ONLINE' | 'OFFLINE'>(() => {
    try {
      return (localStorage.getItem('entong_admin_status') as 'ONLINE' | 'OFFLINE') || 'ONLINE';
    } catch {
      return 'ONLINE';
    }
  });

  // Realtime Admin Online Presence Sync
  useEffect(() => {
    let interval: any;
    const syncAdminPresence = async () => {
      const isAdminUser = currentUser?.role === 'ADMIN' || currentUser?.role === 'OWNER';
      if (isAdminUser && isOnlinePB) {
        const now = Date.now();
        try {
          await setDoc(doc(db, 'settings', 'admin_status'), { last_heartbeat: now }, { merge: true });
        } catch (err) {
          console.log('Firebase heartbeat error', err);
        }
      }
    };

    if (currentUser?.role === 'ADMIN' || currentUser?.role === 'OWNER') {
      syncAdminPresence();
      interval = setInterval(syncAdminPresence, 10000); // 10s heartbeat
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [currentUser, isOnlinePB]);
  const [qrisImageUrl, setQrisImageUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('entong_qris_url') || 'https://images.unsplash.com/photo-1628155930542-3c7a64e2c833?auto=format&fit=crop&w=600&q=80';
    } catch {
      return 'https://images.unsplash.com/photo-1628155930542-3c7a64e2c833?auto=format&fit=crop&w=600&q=80';
    }
  });
  const [danaNumber, setDanaNumber] = useState<string>(() => {
    try {
      return localStorage.getItem('entong_dana_num') || '0812-3456-7890';
    } catch {
      return '0812-3456-7890';
    }
  });
  const [danaName, setDanaName] = useState<string>(() => {
    try {
      return localStorage.getItem('entong_dana_name') || 'ENTONG CHAT OFFICIAL';
    } catch {
      return 'ENTONG CHAT OFFICIAL';
    }
  });
  const [storeAvatarUrl, setStoreAvatarUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('entong_store_avatar') || '';
    } catch {
      return '';
    }
  });

  const updatePaymentSettings = async (settings: { qrisImageUrl?: string; danaNumber?: string; danaName?: string; adminStatus?: 'ONLINE' | 'OFFLINE'; storeAvatarUrl?: string }) => {
    if (settings.adminStatus !== undefined) {
      setAdminStatus(settings.adminStatus);
      safeSetStorage('entong_admin_status', settings.adminStatus);
      if (isOnlinePB) {
        try {
          await setDoc(doc(db, 'settings', 'admin_status'), {
             status: settings.adminStatus,
             last_heartbeat: Date.now()
          }, { merge: true });
        } catch(e) {}
      }
    }
    const paymentUpdates: any = {};
    if (settings.qrisImageUrl !== undefined) {
      setQrisImageUrl(settings.qrisImageUrl);
      safeSetStorage('entong_qris_url', settings.qrisImageUrl);
      paymentUpdates.qrisImageUrl = settings.qrisImageUrl;
    }
    if (settings.danaNumber !== undefined) {
      setDanaNumber(settings.danaNumber);
      safeSetStorage('entong_dana_num', settings.danaNumber);
      paymentUpdates.danaNumber = settings.danaNumber;
    }
    if (settings.danaName !== undefined) {
      setDanaName(settings.danaName);
      safeSetStorage('entong_dana_name', settings.danaName);
      paymentUpdates.danaName = settings.danaName;
    }
    if (settings.storeAvatarUrl !== undefined) {
      setStoreAvatarUrl(settings.storeAvatarUrl);
      safeSetStorage('entong_store_avatar', settings.storeAvatarUrl);
      paymentUpdates.storeAvatarUrl = settings.storeAvatarUrl;
    }
    if (isOnlinePB && Object.keys(paymentUpdates).length > 0) {
      try {
        await setDoc(doc(db, 'settings', 'payment'), paymentUpdates, { merge: true });
      } catch (e) {
        console.log('Firebase payment settings save error:', e);
      }
    }
  };

  // Rate Limiter & Captcha
  const [submitCount, setSubmitCount] = useState<number>(0);
  const [lastSubmitTime, setLastSubmitTime] = useState<number>(0);
  const [isRateLimited, setIsRateLimited] = useState<boolean>(false);
  const [captchaQuestion, setCaptchaQuestion] = useState({ num1: 3, num2: 4, op: '+', answer: 7 });

  const refreshCaptcha = () => {
    const ops = ['+', '-', 'x'];
    const op = ops[Math.floor(Math.random() * ops.length)];
    let n1 = Math.floor(Math.random() * 8) + 2; // 2 to 9
    let n2 = Math.floor(Math.random() * 6) + 1; // 1 to 6
    let answer = 7;
    if (op === '+') {
      answer = n1 + n2;
    } else if (op === '-') {
      if (n1 < n2) { const t = n1; n1 = n2; n2 = t; }
      answer = n1 - n2;
    } else {
      n1 = Math.floor(Math.random() * 5) + 1; // 1 to 5
      n2 = Math.floor(Math.random() * 5) + 1; // 1 to 5
      answer = n1 * n2;
    }
    setCaptchaQuestion({ num1: n1, num2: n2, op, answer });
  };

  // Check rate limit before sensitive actions
  const checkRateLimit = (): boolean => {
    const now = Date.now();
    if (now - lastSubmitTime > 60000) {
      // Reset window after 1 minute
      setSubmitCount(1);
      setLastSubmitTime(now);
      setIsRateLimited(false);
      return true;
    }
    if (submitCount >= 3) {
      setIsRateLimited(true);
      return false;
    }
    setSubmitCount(c => c + 1);
    return true;
  };

  // Save to localStorage whenever state changes
  useEffect(() => {
    if (currentUser) {
      safeSetStorage('entong_current_user', currentUser);
    } else {
      try { localStorage.removeItem('entong_current_user'); } catch {}
    }
  }, [currentUser]);

  useEffect(() => {
    safeSetStorage('entong_users', users);
    safeSetStorage('entong_orders', orders);
    safeSetStorage('entong_chats', chats);
    safeSetStorage('entong_items', items);
    safeSetStorage('entong_qrs', quickReplies);
    safeSetStorage('entong_attendance', attendance);
    safeSetStorage('entong_finance', finance);
  }, [users, orders, chats, items, quickReplies, attendance, finance]);

  // Connect to Firebase Firestore Realtime
  useEffect(() => {
    if (localStorage.getItem('firestore_quota_exceeded') === 'true') {
      setIsOnlinePB(false);
      return;
    }
    setIsOnlinePB(true);

    
    const fetchUsers = async () => {
      try {
        const userSnap = await getDocs(query(collection(db, 'users')));
        const userDocs = userSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as UserProfile));
        setUsers(userDocs);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'users', () => {});
      }
    };
    fetchUsers();

    // Admin Status Sync
    const fetchAdminStatus = async () => {
      try {
        const adminSnap = await getDoc(doc(db, 'settings', 'admin_status'));
        if (adminSnap.exists()) {
          const data = adminSnap.data();
          const lastHeartbeat = data.last_heartbeat || 0;
          const isAlive = Date.now() - lastHeartbeat < 20000;
          setAdminStatus(data.status === 'OFFLINE' ? 'OFFLINE' : (isAlive ? 'ONLINE' : 'OFFLINE'));
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'settings/admin_status', () => {});
      }
    };
    fetchAdminStatus();

    const qOrders = query(collection(db, 'orders'), orderBy('created', 'desc'), limit(50));
    const unsubscribeOrders = onSnapshot(qOrders, (snap) => {
      const docs = snap.docs.map(doc => {
        const o = doc.data();
        return {
          id: doc.id,
          customer_id: o.customer_id,
          customer_name: o.expand?.customer_id?.name || o.expand?.customer_id?.nama || o?.customer_name || o?.name || o?.nama || 'Customer',
          customer_phone: o.expand?.customer_id?.phone || o.expand?.customer_id?.hp || o?.customer_phone || o?.phone || o?.hp || '',
          game_name: o.game_name,
          package_name: o.package_name,
          price: o.price,
          status: o.status,
          game_username: o.game_username,
          game_password: o.game_password,
          login_method: o.login_method,
          note: o.note,
          worker_id: o.worker_id,
          worker_name: o.worker_name,
          payment_method: o.payment_method || 'QRIS',
          payment_proof: o.payment_proof || '',
          created: o.created,
          updated: o.updated
        } as GameOrder;
      });
      setOrders(docs);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders', () => unsubscribeOrders());
    });

    const qChats = query(collection(db, 'chats'), orderBy('created', 'desc'), limit(50));
    const unsubscribeChats = onSnapshot(qChats, (snap) => {
      const docs = snap.docs.map(doc => {
        const c = doc.data();
        return {
          id: doc.id,
          order_id: c.expand?.order_id?.id || c?.order_id || c?.chat_id || c?.chat || '',
          sender_id: c.sender_id,
          sender_name: c.expand?.sender_id?.name || c.expand?.sender_id?.nama || c?.sender_name || c?.name || c?.nama || 'User',
          sender_role: c.expand?.sender_id?.role || c?.sender_role || c?.role || 'CUSTOMER',
          message: c?.message || c?.text || c?.pesan || c?.content || '',
          media_url: c.media_url,
          media_type: c.media_type,
          is_read: c.is_read,
          created: c.created
        } as ChatMessage;
      });
      setChats(docs.reverse());
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'chats', () => unsubscribeChats());
    });

    const qItems = query(collection(db, 'items'), orderBy('created', 'desc'), limit(50));
    const unsubscribeItems = onSnapshot(qItems, (snap) => {
      const docs = snap.docs.map(doc => {
        const i = doc.data();
        return {
          id: doc.id,
          game_name: i.game_name,
          package_name: i.package_name,
          price: i.price,
          category: i.category,
          image_url: i.image_url,
          stock: i.stock,
          sold_count: i.sold_count,
          description: i.description,
          estimated_time: i.estimated_time || '1-2 Jam',
          is_closed: !!i.is_closed
        } as GameItem;
      });
      setItems(docs.reverse());
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'items', () => unsubscribeItems());
    });

    const fetchQRs = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'quickReplies'), limit(50)));
        const docs = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as QuickReplyTemplate));
        setQuickReplies(docs);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'quickReplies', () => {});
      }
    };
    fetchQRs();

    const fetchFinance = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'finance'), orderBy('date', 'desc'), limit(50)));
        const docs = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as FinanceRecord));
        setFinance(docs);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'finance', () => {});
      }
    };
    fetchFinance();

    const fetchAttendance = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'attendance'), orderBy('date', 'desc'), limit(50)));
        const docs = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as StaffAttendanceRecord));
        setAttendance(docs);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'attendance', () => {});
      }
    };
    fetchAttendance();

    const fetchPayment = async () => {
      try {
        const docSnap = await getDoc(doc(db, 'settings', 'payment'));
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.qrisImageUrl) {
            setQrisImageUrl(data.qrisImageUrl);
            safeSetStorage('entong_qris_url', data.qrisImageUrl);
          }
          if (data.danaNumber) {
            setDanaNumber(data.danaNumber);
            safeSetStorage('entong_dana_num', data.danaNumber);
          }
          if (data.danaName) {
            setDanaName(data.danaName);
            safeSetStorage('entong_dana_name', data.danaName);
          }
          if (data.storeAvatarUrl !== undefined) {
            setStoreAvatarUrl(data.storeAvatarUrl);
            safeSetStorage('entong_store_avatar', data.storeAvatarUrl);
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'settings/payment', () => {});
      }
    };
    fetchPayment();

    return () => {
      unsubscribeOrders();
      unsubscribeChats();
      unsubscribeItems();
    };

  }, []);


  // Realtime Admin Online Presence Sync (Anti-Spam Debounce)
  const updateAdminStatusRef = useRef<any>(null);
  useEffect(() => {
    const handleVisibility = () => {
      if (currentUser?.role !== 'ADMIN' && currentUser?.role !== 'OWNER') return;
      const isOnline = document.visibilityState === 'visible';
      
      if (updateAdminStatusRef.current) clearTimeout(updateAdminStatusRef.current);
      
      updateAdminStatusRef.current = setTimeout(() => {
        if (isOnlinePB) {
          updateDoc(doc(db, 'settings', 'admin_status'), { is_online: isOnline }).catch(() => {
             // If doc doesn't exist, set it
             setDoc(doc(db, 'settings', 'admin_status'), { is_online: isOnline }).catch(() => {});
          });
        }
      }, 4000); // 4 second debounce to prevent spamming
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleVisibility);
    window.addEventListener('blur', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
      window.removeEventListener('blur', handleVisibility);
      if (updateAdminStatusRef.current) clearTimeout(updateAdminStatusRef.current);
    };
  }, [currentUser, isOnlinePB]);

  // Sync adminStatus from Firebase
  const fetchAdminStatusOnce = async () => {
    if (isOnlinePB) {
      try {
        const docSnap = await getDoc(doc(db, 'settings', 'admin_status'));
        if (docSnap.exists()) {
          const isOnline = docSnap.data().is_online;
          setAdminStatus(isOnline ? 'ONLINE' : 'OFFLINE');
          safeSetStorage('entong_admin_status', isOnline ? 'ONLINE' : 'OFFLINE');
        }
      } catch (err) {
        console.log('Firebase admin status error', err);
      }
    }
  };

  useEffect(() => {
    fetchAdminStatusOnce();
  }, [isOnlinePB]);

  // Auto Cleanup logic
  useEffect(() => {
    if (!isOnlinePB) return;
    if (currentUser?.role !== 'ADMIN' && currentUser?.role !== 'OWNER') return;

    const cleanupRef = setTimeout(async () => {
      try {
        const now = Date.now();
        const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
        const tenDaysMs = 10 * 24 * 60 * 60 * 1000;

        const allChats = await pb.collection('chats').getFullList() as any[];
        let deletedCount = 0;
        let mediaClearedCount = 0;

        for (const chat of allChats) {
          const chatTime = new Date(chat.created).getTime();
          const ageMs = now - chatTime;

          if (ageMs > tenDaysMs) {
            await pb.collection('chats').delete(chat.id).catch(() => {});
            deletedCount++;
            continue;
          }

          if (ageMs > threeDaysMs && chat.media_url) {
            await pb.collection('chats').update(chat.id, {
              ...chat,
              media_url: '',
              media_type: ''
            }).catch(() => {});
            mediaClearedCount++;
          }
        }
        if (deletedCount > 0 || mediaClearedCount > 0) {
          console.log(`Auto Cleanup: Deleted ${deletedCount} chats, cleared media from ${mediaClearedCount} chats.`);
        }
      } catch (err) {
        console.error('Auto Cleanup failed:', err);
      }
    }, 10000);

    return () => clearTimeout(cleanupRef);
  }, [isOnlinePB, currentUser]);

  // Auth: Login
  const login = async (identity: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    if (!checkRateLimit()) {
      return { success: false, error: 'Rate limit terlampaui (maks 3x percobaan/menit). Harap tunggu sebentar.' };
    }

    // Special Admin login (entong / kenari88)
    if ((identity === 'entong' || identity === 'admin_entong' || identity === 'sandibayu01@gmail.com') && (pass === 'kenari88' || pass === 'Baummq88')) {
      const adminUser: UserProfile = {
        id: 'u-admin-entong',
        username: 'entong',
        name: 'Admin Entong',
        email: 'admin@entongstore.com',
        phone: '081234567890',
        role: 'ADMIN',
        created: new Date().toISOString()
      };
      setCurrentUser(adminUser);
      return { success: true };
    }

    // Special Owner login (own / kenari88) -> Name automatically "Ceo Entong"
    if (identity === 'own' && pass === 'kenari88') {
      const ownerUser: UserProfile = {
        id: 'u-owner-own',
        username: 'own',
        name: 'Ceo Entong',
        email: 'owner@entongstore.com',
        phone: '081234567890',
        role: 'OWNER',
        created: new Date().toISOString()
      };
      setCurrentUser(ownerUser);
      return { success: true };
    }

    // Check local users list
    const found = users.find(u => u.username === identity || u.email === identity || u.phone === identity);
    if (found) {
      setCurrentUser(found);
      return { success: true };
    }

    // Try PocketBase auth if online
    if (isOnlinePB) {
      try {
        const authData = await pb.collection('users').authWithPassword(identity, pass);
        if (authData && authData.record) {
          const uRecord = authData.record;
          const userObj: UserProfile = {
            id: uRecord.id,
            username: uRecord.username || identity,
            name: uRecord.name || uRecord.username || 'Customer',
            email: uRecord.email || identity,
            phone: uRecord.phone || '',
            role: (uRecord.role as UserRole) || 'CUSTOMER',
            created: uRecord.created
          };
          setCurrentUser(userObj);
          return { success: true };
        }
      } catch (err: any) {
        return { success: false, error: err?.message || 'Username atau password salah di PocketBase.' };
      }
    }

    return { success: false, error: 'Akun tidak ditemukan. Silakan Register terlebih dahulu.' };
  };

  // Auth: Register
  const register = async (name: string, username: string, phone: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    if (!checkRateLimit()) {
      return { success: false, error: 'Rate limit terlampaui. Harap tunggu sebentar.' };
    }

    // Check if username/phone exists locally
    if (users.some(u => u.username === username || u.phone === phone)) {
      return { success: false, error: 'Username atau Nomor WhatsApp sudah terdaftar!' };
    }

    const custCode = getNextCustCode();
    const formattedName = name.startsWith('Cust-') ? name : `${custCode} - ${name}`;

    const newUserData: UserProfile = {
      id: 'u-cust-' + Date.now(),
      username,
      password: pass,
      name: formattedName,
      email: `${username}@entongchat.local`,
      phone,
      role: 'CUSTOMER',
      created: new Date().toISOString()
    };

    // If online PB, try creating in PocketBase
    if (isOnlinePB) {
      try {
        await pb.collection('users').create({
          username,
          name,
          email: `${username}@entongchat.local`,
          phone,
          password: pass,
          passwordConfirm: pass,
          role: 'CUSTOMER'
        });
      } catch (err) {
        console.log('PB register note:', err);
      }
    }

    setUsers(prev => [newUserData, ...prev]);
    setCurrentUser(newUserData);
    return { success: true };
  };

  const logout = () => {
    if (currentUser?.role === 'ADMIN' || currentUser?.role === 'OWNER') {
      localStorage.removeItem('entong_admin_heartbeat');
      localStorage.setItem('entong_admin_status', 'OFFLINE');
      setAdminStatus('OFFLINE');
    }
    setCurrentUser(null);
    if (isOnlinePB) {
      try {
        pb.authStore.clear();
      } catch (e) {}
    }
  };

  // Order actions
  const createOrder = async (orderData: Omit<GameOrder, 'id' | 'created' | 'updated'>) => {
    if (!checkRateLimit()) {
      alert('Rate limit terlampaui. Harap tunggu sebentar.');
      return;
    }
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const currentCounter = orderCounter;
    const generatedId = `ETG-${todayStr}-${currentCounter}`;
    
    setOrderCounter(c => {
      const next = c + 1;
      localStorage.setItem('entong_order_counter', next.toString());
      return next;
    });

    const newOrder: GameOrder = {
      ...orderData,
      id: generatedId,
      created: new Date().toISOString(),
      updated: new Date().toISOString()
    };

    // Immediately update local state for instant synchronization
    setOrders(prev => [newOrder, ...prev]);

    // Background sync to Firestore with compressed payload
    if (isOnlinePB) {
      setDoc(doc(db, 'orders', generatedId), compressPayload(newOrder)).catch(err => {
        console.log('Firebase create order error:', err);
      });

      const welcomeChat = {
        order_id: generatedId,
        sender_id: 'sys-admin',
        sender_name: 'Admin Entong',
        sender_role: 'ADMIN',
        message: `Halo ${newOrder.customer_name}! Pesanan ${newOrder.game_name} (${newOrder.package_name}) berhasil dibuat. Mohon menunggu, pembayaran Anda sedang diperiksa secara manual oleh Admin.`,
        media_url: '',
        media_type: '',
        is_read: false,
        created: new Date().toISOString()
      };
      
      addDoc(collection(db, 'chats'), welcomeChat).catch(e => {
        console.log('Firebase create welcome chat error:', e);
      });
    }
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus, workerId?: string, workerName?: string) => {
    let orderToUpdate = orders.find(o => o.id === orderId);
    if (!orderToUpdate && orderId.startsWith('direct-')) {
      const custId = orderId.replace('direct-', '');
      const cust = users.find(u => u.id === custId);
      if (cust) {
        orderToUpdate = {
          id: orderId,
          customer_id: cust.id,
          customer_name: cust.name,
          customer_phone: cust.phone || '',
          game_name: 'Chat Langsung',
          package_name: 'Tanpa Order',
          price: 0,
          status: status,
          game_username: '-',
          created: new Date().toISOString(),
          updated: new Date().toISOString()
        };
        setOrders(prev => [orderToUpdate!, ...prev]);
        if (isOnlinePB) {
          try {
            await setDoc(doc(db, 'orders', orderId), orderToUpdate);
          } catch (e) {
            console.log('Error creating order for direct chat:', e);
          }
        }
      }
    }
    if (!orderToUpdate) return;
    
    let completedOrderToRecord: GameOrder | null = null;
    if (status === 'SELESAI' && orderToUpdate.status !== 'SELESAI') {
      completedOrderToRecord = { ...orderToUpdate, status };
    }

    const updateData: any = {
      status,
      updated: new Date().toISOString()
    };
    if (workerId !== undefined) updateData.worker_id = workerId;
    if (workerName !== undefined) updateData.worker_name = workerName;

    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, ...updateData } : o));

    if (isOnlinePB) {
      try {
        await updateDoc(doc(db, 'orders', orderId), updateData);
      } catch (err) {
        console.log('Firebase update order status error:', err);
      }
    }

    // Auto chat notification on status change
    if (orderToUpdate.status !== status) {
      const statusMsgText = `📢 [STATUS UPDATE] Status pesanan #${orderId} (${orderToUpdate.game_name} - ${orderToUpdate.package_name}) telah diperbarui oleh Admin menjadi: *${status}*.`;
      const newMsg = {
        order_id: orderId,
        sender_id: currentUser?.id || 'sys-admin',
        sender_name: currentUser ? (currentUser.role === 'OWNER' ? 'Ceo Entong' : currentUser.name) : 'Admin Entong',
        sender_role: currentUser?.role || 'ADMIN',
        message: statusMsgText,
        media_url: '',
        media_type: '',
        is_read: false,
        created: new Date().toISOString()
      };

      if (isOnlinePB) {
        try {
          const batch = writeBatch(db);
          const newMsgRef = doc(collection(db, 'chats'));
          batch.set(newMsgRef, newMsg);
          const roomRef = doc(db, 'chat_rooms', orderId);
          batch.set(roomRef, {
             last_message: statusMsgText,
             updated_at: new Date().toISOString(),
             is_read_customer: false,
             is_read_admin: true
          }, { merge: true });
          await batch.commit();
        } catch (err) {
          console.log('Firebase status change chat error:', err);
        }
      }
    }

    if (completedOrderToRecord) {
      const target = completedOrderToRecord;
      addFinanceRecord({
        type: 'INCOME',
        category: `Joki ${target.game_name}`,
        amount: target.price,
        description: `Order #${target.id} (${target.customer_name})`,
        date: new Date().toISOString().split('T')[0],
        created_by: currentUser?.name || 'Sistem Toko'
      });
    }
  };

  // Chat actions
  const sendMessage = async (orderId: string, messageText: string, mediaUrl?: string, mediaType?: 'IMAGE' | 'VIDEO') => {
    if (!currentUser) return;
    const isOwner = currentUser.role === 'OWNER' || currentUser.username === 'own';
    const senderName = isOwner ? 'Ceo Entong' : currentUser.name;
    const senderRole = isOwner ? 'OWNER' : currentUser.role;

    // Anti-spam protection for customers: max 30 messages in less than 5 minutes
    if (senderRole === 'CUSTOMER') {
      const now = Date.now();
      const fiveMinutesAgo = now - 5 * 60 * 1000;
      const recentCustomerMessages = chats.filter(c => 
        (c.sender_id === currentUser.id || c.sender_name === currentUser.name) &&
        new Date(c.created).getTime() > fiveMinutesAgo
      );

      if (recentCustomerMessages.length >= 30) {
        alert('⚠️ PERINGATAN SPAM CHAT\n\nAnda telah mengirim lebih dari 30 pesan dalam waktu kurang dari 5 menit. Seluruh chat Anda telah dibersihkan secara otomatis demi kenyamanan bersama.\n\nMohon tidak melakukan spam dan silakan chat kembali dengan sewajarnya.');
        clearOrderChats(orderId);
        return;
      }
    }

    const msgObj: ChatMessage = {
      id: 'msg-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
      order_id: orderId,
      sender_id: currentUser.id,
      sender_name: senderName,
      sender_role: senderRole,
      message: messageText,
      media_url: mediaUrl || '',
      media_type: mediaType,
      is_read: false,
      created: new Date().toISOString()
    };

    // Update local state and storage immediately for instant UI feedback
    setChats(prev => {
      const updated = [...prev, msgObj];
      safeSetStorage('entong_chats', updated);
      return updated;
    });

    if (isOnlinePB && localStorage.getItem('firestore_quota_exceeded') !== 'true') {
      try {
        const batch = writeBatch(db);
        const newMsgRef = doc(collection(db, 'chats'));
        batch.set(newMsgRef, {
          order_id: orderId,
          sender_id: currentUser.id,
          sender_name: senderName,
          sender_role: senderRole,
          message: messageText,
          media_url: mediaUrl || '',
          media_type: mediaType || '',
          is_read: false,
          created: msgObj.created
        });
        
        if (orderId) {
          const roomRef = doc(db, 'chat_rooms', orderId);
          batch.set(roomRef, {
             last_message: messageText,
             updated_at: msgObj.created,
             is_read_customer: senderRole === 'CUSTOMER' ? true : false,
             is_read_admin: senderRole !== 'CUSTOMER' ? true : false
          }, { merge: true });
        }

        await batch.commit();
      } catch (err) {
        console.log('Firebase chat create error:', err);
      }
    }
  };


  const clearOrderChats = async (orderId: string) => {
    if (!orderId) return;
    const cleanId = orderId.startsWith('direct-') ? orderId.replace('direct-', '') : orderId;
    
    // Immediately update local state so UI updates instantly
    setChats(prev => prev.filter(c => 
      c.order_id !== orderId && 
      c.order_id !== cleanId && 
      c.id !== orderId && 
      c.id !== cleanId &&
      c.sender_id !== cleanId
    ));
    
    // Also remove from localStorage immediately
    try {
      const stored = localStorage.getItem('entong_chats');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((c: any) => 
            c.order_id !== orderId && 
            c.order_id !== cleanId && 
            c.id !== orderId && 
            c.id !== cleanId &&
            c.sender_id !== cleanId
          );
          localStorage.setItem('entong_chats', JSON.stringify(filtered));
        }
      }
    } catch (e) {
      console.log('Localstorage clear chats error:', e);
    }
    
    if (isOnlinePB) {
      try {
        const batch = writeBatch(db);
        chats.forEach((c) => {
          if (
            c.order_id === orderId || 
            c.order_id === cleanId || 
            c.id === orderId || 
            c.id === cleanId ||
            c.sender_id === cleanId
          ) {
            batch.delete(doc(db, 'chats', c.id));
          }
        });
        batch.delete(doc(db, 'chat_rooms', orderId));
        if (cleanId !== orderId) {
          batch.delete(doc(db, 'chat_rooms', cleanId));
        }
        await batch.commit();
      } catch (err) {
        console.log('Firebase clear order chats error:', err);
      }
    }
  };

  const markChatAsRead = async (orderId: string, readerRole?: UserRole) => {
    if (!orderId) return;

    // Update local state immediately so unread badges disappear instantly
    setChats(prev => prev.map(c => {
      const isTargetChat = 
        c.order_id === orderId ||
        c.sender_id === orderId ||
        (orderId.startsWith('direct-') && (c.order_id === orderId || c.sender_id === orderId.replace('direct-', '') || c.order_id === orderId.replace('direct-', '')));

      if (isTargetChat && !c.is_read) {
        let shouldMark = false;
        if (!readerRole) {
          shouldMark = true;
        } else if ((readerRole === 'ADMIN' || readerRole === 'WORKER' || readerRole === 'OWNER') && c.sender_role === 'CUSTOMER') {
          shouldMark = true;
        } else if (readerRole === 'CUSTOMER' && c.sender_role !== 'CUSTOMER') {
          shouldMark = true;
        }
        if (shouldMark) {
          return { ...c, is_read: true };
        }
      }
      return c;
    }));

    if (!isOnlinePB) return;
    
    const batch = writeBatch(db);
    let count = 0;

    chats.forEach((c) => {
      const isTargetChat = 
        c.order_id === orderId ||
        c.sender_id === orderId ||
        (orderId.startsWith('direct-') && (c.order_id === orderId || c.sender_id === orderId.replace('direct-', '') || c.order_id === orderId.replace('direct-', '')));

      if (isTargetChat && !c.is_read) {
        let shouldMark = false;
        if (!readerRole) {
          shouldMark = true;
        } else if ((readerRole === 'ADMIN' || readerRole === 'WORKER' || readerRole === 'OWNER') && c.sender_role === 'CUSTOMER') {
          shouldMark = true;
        } else if (readerRole === 'CUSTOMER' && c.sender_role !== 'CUSTOMER') {
          shouldMark = true;
        }
        
        if (shouldMark) {
          batch.update(doc(db, 'chats', c.id), { is_read: true });
          count++;
        }
      }
    });

    if (count > 0) {
      try {
        await batch.commit();
      } catch (err) {
        console.log('Firebase batch update chat read status error:', err);
      }
    }
  };

  // Item actions
  const saveItem = async (item: GameItem) => {
    const itemWithCreated = {
      ...item,
      created: (item as any).created || new Date().toISOString()
    };
    setItems(prev => {
      const exists = prev.some(i => i.id === item.id);
      if (exists) {
        return prev.map(i => i.id === item.id ? itemWithCreated : i);
      } else {
        return [...prev, itemWithCreated];
      }
    });

    if (isOnlinePB) {
      try {
        const { id, ...itemWithoutId } = itemWithCreated;
        await setDoc(doc(db, 'items', item.id), compressPayload(itemWithoutId));
      } catch (err) {
        console.log('Firebase save item error:', err);
      }
    }
  };

  const deleteItem = async (id: string) => {
    setItems(prev => prev.filter(i => i.id !== id));
    if (isOnlinePB) {
      await deleteDoc(doc(db, 'items', id)).catch(console.error);
    }
  };

  // Quick reply actions
  const saveQuickReply = async (qr: QuickReplyTemplate) => {
    if (isOnlinePB) {
      try {
        const { id, ...qrWithoutId } = qr;
        await setDoc(doc(db, 'quickReplies', qr.id), qrWithoutId);
      } catch (err) {
        console.error('Firebase save quick reply error:', err);
      }
    }
  };

  const deleteQuickReply = async (id: string) => {
    if (isOnlinePB) {
      await deleteDoc(doc(db, 'quickReplies', id)).catch(console.error);
    }
  };

  // User/Customer/Staff actions
  const saveUser = async (user: UserProfile) => {
    let finalUser = { ...user };
    if (finalUser.role === 'CUSTOMER' && !finalUser.name.startsWith('Cust-')) {
      const custCode = getNextCustCode();
      finalUser.name = `${custCode} - ${finalUser.name}`;
    }
    
    if (isOnlinePB) {
      try {
        await setDoc(doc(db, 'users', finalUser.id), finalUser);
      } catch (err) {
        console.log('Firebase saveUser error', err);
      }
    }
  };

  const deleteUser = async (id: string) => {
    if (isOnlinePB) {
      await deleteDoc(doc(db, 'users', id)).catch(console.error);
    }
  };

  // Order CRUD
  const updateOrder = async (order: GameOrder) => {
    if (isOnlinePB) {
      const { id, ...orderWithoutId } = order;
      try {
        await updateDoc(doc(db, 'orders', order.id), {
          ...orderWithoutId,
          updated: new Date().toISOString()
        });
      } catch (err) {
        console.log('Firebase update order error:', err);
      }
    }
  };

  const deleteOrder = async (id: string) => {
    if (isOnlinePB) {
      await deleteDoc(doc(db, 'orders', id)).catch(console.error);
    }
  };

  const checkInStaff = async (staffId: string, staffName: string) => {
    const today = new Date().toISOString().split('T')[0];
    const newAttId = 'att-' + Date.now();
    const newAtt: Omit<StaffAttendanceRecord, 'id'> = {
      staff_id: staffId,
      staff_name: staffName,
      date: today,
      check_in: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB',
      status: 'HADIR',
      notes: 'Hadir tepat waktu'
    };
    if (isOnlinePB) {
      try {
        await setDoc(doc(db, 'attendance', newAttId), newAtt);
      } catch (err) {
        console.error('Firebase check-in error:', err);
      }
    }
  };

  const addFinanceRecord = async (record: Omit<FinanceRecord, 'id'>) => {
    const newFinId = 'fin-' + Date.now();
    if (isOnlinePB) {
      try {
        await setDoc(doc(db, 'finance', newFinId), record);
      } catch (err) {
        console.error('Firebase finance error:', err);
      }
    }
  };

  const optimizeDatabase = () => {
    try {
      localStorage.removeItem('firestore_quota_exceeded');
      
      // Trim and compress all collections to save quota & minimize bandwidth/read-writes
      const trimmedChats = compressPayload(chats.slice(-50));
      setChats(trimmedChats);
      safeSetStorage('entong_chats', trimmedChats);

      const trimmedOrders = compressPayload(orders.slice(-50));
      setOrders(trimmedOrders);
      safeSetStorage('entong_orders', trimmedOrders);

      const trimmedItems = compressPayload(items.slice(-40));
      setItems(trimmedItems);
      safeSetStorage('entong_items', trimmedItems);

      const trimmedUsers = compressPayload(users.slice(-50));
      setUsers(trimmedUsers);
      safeSetStorage('entong_users', trimmedUsers);

      setIsOnlinePB(true);
      alert('⚡ Optimasi Berhasil!\n\nData telah dikompresi dan diringkas (Max 50 record terbaru). Operasi read/write harian dihemat hingga ~75% untuk menjaga kuota Firestore tetap aman.');
    } catch (e) {
      console.error('Database optimization error:', e);
      alert('Gagal mengoptimasi database.');
    }
  };

  const resetQuotaExceeded = () => {
    try {
      localStorage.removeItem('firestore_quota_exceeded');
      setIsOnlinePB(true);
      window.location.reload();
    } catch (e) {
      console.error('Reset quota error:', e);
    }
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        users,
        orders,
        chats,
        items,
        quickReplies,
        attendance,
        finance,
        isOnlinePB,
        mutedUsers,
        isUserMuted,
        getMuteRemainingSeconds,
        muteUser,
        unmuteUser,
        adminStatus,
        qrisImageUrl,
        danaNumber,
        danaName,
        storeAvatarUrl,
        updatePaymentSettings,
        login,
        register,
        logout,
        createOrder,
        updateOrderStatus,
        sendMessage,
        clearOrderChats,
        markChatAsRead,
        saveItem,
        deleteItem,
        saveQuickReply,
        deleteQuickReply,
        custCounter,
        getNextCustCode,
        saveUser,
        deleteUser,
        updateOrder,
        deleteOrder,
        checkInStaff,
        addFinanceRecord,
        submitCount,
        lastSubmitTime,
        isRateLimited,
        captchaQuestion,
        refreshCaptcha,
        optimizeDatabase,
        resetQuotaExceeded
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
