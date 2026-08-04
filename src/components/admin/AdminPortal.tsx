import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { GameOrder, OrderStatus, ChatMessage, GameItem, QuickReplyTemplate, UserProfile, UserRole } from '../../types';
import { 
  MessageSquare, ShoppingBag, Users, Settings, LogOut, Send, Plus, Search, Zap, 
  DollarSign, Calendar, Bell, UserCheck, FileText, Lock, ShieldCheck, CheckCircle2, 
  Clock, AlertCircle, Gamepad2, Smartphone, Laptop, Eye, EyeOff, Check, Edit2, Trash2, History,
  Filter, CheckCheck, ShoppingCart, User, Paperclip, RefreshCw, X, ChevronLeft, ChevronRight,
  Database, CreditCard
} from 'lucide-react';
import { compressImage, compressVideo } from '../../lib/mediaUtils';

export const AdminPortal: React.FC = () => {
  const { 
    currentUser, logout, orders, chats, items, quickReplies, users, attendance, finance,
    updateOrderStatus, sendMessage, clearOrderChats, markChatAsRead, saveItem, deleteItem, saveQuickReply, deleteQuickReply,
    saveUser, deleteUser, updateOrder, deleteOrder,
    checkInStaff, addFinanceRecord, createOrder,
    adminStatus, qrisImageUrl, danaNumber, danaName, updatePaymentSettings, storeAvatarUrl,
    custCounter, getNextCustCode, isUserMuted, getMuteRemainingSeconds, muteUser, unmuteUser,
    optimizeDatabase, resetQuotaExceeded
  } = useApp();

  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'OWNER';

  // Live timer tick for mute countdowns
  const [nowTick, setNowTick] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatCountdown = (seconds: number): string => {
    if (seconds <= 0) return '0s';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  const [activeMenu, setActiveMenu] = useState<'chat' | 'pos' | 'orders' | 'history' | 'customers' | 'staff' | 'items' | 'qrs' | 'attendance' | 'finance' | 'settings' | 'database-quota'>('chat');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isItemLoading, setIsItemLoading] = useState(false);
  const [isJokiLoading, setIsJokiLoading] = useState(false);
  const [isPosLoading, setIsPosLoading] = useState(false);
  
  // Mobile bottom dock tab for small screens (< 768px)
  const [mobileTab, setMobileTab] = useState<'chat' | 'orders' | 'history' | 'pos' | 'manage' | 'customers' | 'items' | 'qrs' | 'attendance' | 'finance' | 'settings'>('chat');

  // Selected order for chat / detail view
  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id || '');
  const [chatInput, setChatInput] = useState('');

  // Admin chat media upload
  const fileInputAdminRef = useRef<HTMLInputElement>(null);
  const adminChatEndRef = useRef<HTMLDivElement>(null);
  const [isUploadingAdminMedia, setIsUploadingAdminMedia] = useState(false);
  const [expandedMediaUrl, setExpandedMediaUrl] = useState<string | null>(null);

  // Unread chat filter & search
  const [chatFilterTab, setChatFilterTab] = useState<'all' | 'unread'>('all');
  const [chatSearchQuery, setChatSearchQuery] = useState('');

  // Auto mark chat as read when opened & auto scroll
  useEffect(() => {
    if (selectedOrderId) {
      markChatAsRead(selectedOrderId, currentUser?.role || 'ADMIN');
      adminChatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [selectedOrderId, chats.length]);

  const handleAdminMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedOrderId) return;

    setIsUploadingAdminMedia(true);
    try {
      if (file.type.startsWith('image/')) {
        const compressedUrl = await compressImage(file, 800, 0.7);
        await sendMessage(selectedOrderId, '', compressedUrl, 'IMAGE');
      } else if (file.type.startsWith('video/')) {
        const compressedUrl = await compressVideo(file);
        await sendMessage(selectedOrderId, '', compressedUrl, 'VIDEO');
      } else {
        alert('Format file tidak didukung. Harap pilih foto atau video.');
      }
    } catch (err: any) {
      alert(err?.message || 'Gagal memproses file media.');
    } finally {
      setIsUploadingAdminMedia(false);
      if (fileInputAdminRef.current) fileInputAdminRef.current.value = '';
    }
  };

  // Total unread messages from customers across all chats
  const totalUnreadMessages = chats.filter(c => c.sender_role === 'CUSTOMER' && !c.is_read).length;

  // Build clean list of all chat conversations (Decoupled from Orders, using all chats)
  const uniqueOrderIds = Array.from(new Set(chats.map(c => c.order_id))).filter(id => id);
  
  const allChatConversations = uniqueOrderIds.map(orderId => {
    const channelChats = chats.filter(c => c.order_id === orderId);
    const lastChat = channelChats.slice(-1)[0];
    const unreadCount = channelChats.filter(c => c.sender_role === 'CUSTOMER' && !c.is_read).length;
    
    let name = 'Chat Langsung';
    let tag = 'Direct Chat';
    let type: 'direct' | 'order' = 'direct';
    let phone = '';

    if (orderId.startsWith('direct-')) {
       const uId = orderId.replace('direct-', '');
       const user = users.find(u => u.id === uId);
       if (user) {
         name = user.name;
         phone = user.phone;
       } else {
         const custMsg = channelChats.find(c => c.sender_role === 'CUSTOMER');
         name = custMsg ? custMsg.sender_name : 'Customer Baru';
       }
    } else {
       const ord = orders.find(o => o.id === orderId);
       if (ord) {
         name = ord.customer_name;
         tag = `#${ord.id.slice(-6)} - ${ord.game_name}`;
         type = 'order';
         phone = ord.customer_phone;
       } else {
         const custMsg = channelChats.find(c => c.sender_role === 'CUSTOMER');
         name = custMsg ? custMsg.sender_name : 'Order Unknown';
       }
    }

    return { id: orderId, name, tag, lastChat, unreadCount, type, phone };
  }).sort((a, b) => {
    const timeA = a.lastChat ? new Date(a.lastChat.created).getTime() : 0;
    const timeB = b.lastChat ? new Date(b.lastChat.created).getTime() : 0;
    return timeB - timeA;
  });

  const unreadConversations = allChatConversations.filter(c => c.unreadCount > 0);

  const searchFilteredConversations = allChatConversations.filter(conv => {
    if (!chatSearchQuery.trim()) return true;
    const q = (chatSearchQuery || '')?.toLowerCase?.();
    return (conv.name || '')?.toLowerCase?.().includes(q) || (conv.tag || '')?.toLowerCase?.().includes(q) || (conv.id || '')?.toLowerCase?.().includes(q);
  });

  const filteredConversations = chatFilterTab === 'unread' 
    ? searchFilteredConversations.filter(c => c.unreadCount > 0) 
    : searchFilteredConversations;
  
  // Mobile Chat view mode (LIST or ROOM)
  const [mobileChatView, setMobileChatView] = useState<'LIST' | 'ROOM'>('LIST');
  const [showRightSidebar, setShowRightSidebar] = useState<boolean>(false);

  // POS Order form state
  const [posCustType, setPosCustType] = useState<'NEW' | 'EXISTING'>('NEW');
  const [selectedExistingCustId, setSelectedExistingCustId] = useState<string>('');
  const [posCustSearch, setPosCustSearch] = useState<string>('');
  const [posCustomerName, setPosCustomerName] = useState('');
  const [posCustomerPhone, setPosCustomerPhone] = useState('');
  const [posCreateAccount, setPosCreateAccount] = useState<boolean>(true);
  const [posUsername, setPosUsername] = useState<string>('');
  const [posPassword, setPosPassword] = useState<string>('');
  const [posSelectedItemId, setPosSelectedItemId] = useState(items[0]?.id || '');
  const [posGameUsername, setPosGameUsername] = useState('');
  const [posGamePassword, setPosGamePassword] = useState('');
  const [posNote, setPosNote] = useState('');
  const [posCloudNumber, setPosCloudNumber] = useState('');

  // Item modal
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<GameItem | null>(null);

  // Quick Reply modal (Admin only)
  const [showQrModal, setShowQrModal] = useState(false);
  const [editingQr, setEditingQr] = useState<QuickReplyTemplate | null>(null);

  // Customer modal
  const [showCustModal, setShowCustModal] = useState(false);
  const [editingCust, setEditingCust] = useState<UserProfile | null>(null);

  // Edit Paket Joki Modal (Kelola Customer)
  const [showEditJokiModal, setShowEditJokiModal] = useState(false);
  const [editingJokiOrder, setEditingJokiOrder] = useState<GameOrder | null>(null);

  // Staff modal (Admin only)
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<UserProfile | null>(null);

  // Order modal (Edit order)
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [editingOrder, setEditingOrder] = useState<GameOrder | null>(null);

  // Lightbox view for payment proof
  const [viewingProofOrder, setViewingProofOrder] = useState<GameOrder | null>(null);

  // Finance Filter & Add Modal state
  const [financeFilterMode, setFinanceFilterMode] = useState<'ALL' | 'DAILY' | 'MONTHLY' | 'CUSTOM_DATE'>('ALL');
  const [financeCustomDate, setFinanceCustomDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [showFinanceModal, setShowFinanceModal] = useState<boolean>(false);
  const [finType, setFinType] = useState<'INCOME' | 'EXPENSE'>('INCOME');
  const [finCategory, setFinCategory] = useState<string>('Joki Game');
  const [finAmount, setFinAmount] = useState<string>('');
  const [finDesc, setFinDesc] = useState<string>('');
  const [finDate, setFinDate] = useState<string>(new Date().toISOString().split('T')[0]);

  // History Filter states
  const [historyFilterMode, setHistoryFilterMode] = useState<'ALL' | 'DAILY' | 'CUSTOM_DATE'>('ALL');
  const [historyCustomDate, setHistoryCustomDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'ALL' | 'SELESAI' | 'PROSES' | 'BATAL'>('ALL');

  // Auto-fill Customer Name in POS form according to sequence code
  useEffect(() => {
    if (posCustType === 'NEW' && !posCustomerName) {
      setPosCustomerName(getNextCustCode());
    }
  }, [posCustType, custCounter]);

  const todayStr = new Date().toISOString().split('T')[0];

  const filteredHistoryOrders = orders.filter(o => {
    // Date filter
    const oDate = (o.created || o.updated || todayStr).split('T')[0];
    if (historyFilterMode === 'DAILY') {
      if (oDate !== todayStr) return false;
    } else if (historyFilterMode === 'CUSTOM_DATE') {
      if (oDate !== historyCustomDate) return false;
    }

    // Status filter
    if (historyStatusFilter === 'SELESAI' && o.status !== 'SELESAI') return false;
    if (historyStatusFilter === 'BATAL' && o.status !== 'BATAL') return false;
    if (historyStatusFilter === 'PROSES' && (o.status === 'SELESAI' || o.status === 'BATAL')) return false;

    return true;
  });

  const directCustId = selectedOrderId?.startsWith('direct-') ? selectedOrderId.replace('direct-', '') : null;
  const directCust = directCustId ? users.find(u => u.id === directCustId) : null;
  const foundOrder = orders.find(o => o.id === selectedOrderId);
  const foundConv = allChatConversations.find(c => c.id === selectedOrderId);

  const activeOrder = foundOrder || (directCust ? {
    id: 'direct-' + directCust.id,
    customer_id: directCust.id,
    customer_name: directCust.name,
    customer_phone: directCust.phone || '',
    game_name: 'Chat Langsung',
    package_name: 'Tanpa Order',
    price: 0,
    status: 'BELUM_ORDER',
    created: directCust.created,
    game_username: '',
    updated: Date.now()
  } as unknown as GameOrder : (foundConv ? {
    id: foundConv.id,
    customer_id: '',
    customer_name: foundConv.name,
    customer_phone: foundConv.phone || '',
    game_name: foundConv.type === 'order' ? foundConv.tag : 'Chat Langsung',
    package_name: '',
    price: 0,
    status: foundConv.type === 'order' ? 'BOOKING' : 'BELUM_ORDER',
    created: Date.now(),
    game_username: '',
    updated: Date.now()
  } as unknown as GameOrder : (orders[0] || null)));
  const orderChats = chats.filter(c => c.order_id === selectedOrderId);

  const renderStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'BELUM_ORDER':
        return <span className="px-2.5 py-1 bg-slate-500/20 text-slate-300 border border-slate-500/40 rounded-full text-[11px] font-bold inline-flex items-center gap-1 shadow-sm">⏳ Belum Order</span>;
      case 'BOOKING':
        return <span className="px-2.5 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full text-[11px] font-bold inline-flex items-center gap-1 shadow-sm">⏳ Booking</span>;
      case 'ANTRIAN_LOGIN':
        return <span className="px-2.5 py-1 bg-blue-500/20 text-blue-300 border border-blue-500/40 rounded-full text-[11px] font-bold inline-flex items-center gap-1 shadow-sm">🕒 Antrian Login</span>;
      case 'PROSES_WORKER':
        return <span className="px-2.5 py-1 bg-emerald-500/20 text-[#00E676] border border-[#00E676]/40 rounded-full text-[11px] font-bold inline-flex items-center gap-1 shadow-sm">⚡ Proses Worker</span>;
      case 'BUTUH_LOGIN_ULANG':
        return <span className="px-2.5 py-1 bg-rose-500/20 text-rose-300 border border-rose-500/40 rounded-full text-[11px] font-bold inline-flex items-center gap-1 shadow-sm">⚠️ Butuh Login Ulang</span>;
      case 'SELESAI':
        return <span className="px-2.5 py-1 bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 rounded-full text-[11px] font-bold inline-flex items-center gap-1 shadow-sm">✓ Selesai</span>;
      case 'BATAL':
        return <span className="px-2.5 py-1 bg-red-500/20 text-red-300 border border-red-500/40 rounded-full text-[11px] font-bold inline-flex items-center gap-1 shadow-sm">✕ Batal / Tolak</span>;
      default:
        return <span className="px-2.5 py-1 bg-slate-700 text-slate-300 rounded-full text-[11px] font-bold">{status}</span>;
    }
  };

  const activeCustId = activeOrder?.customer_id || (selectedOrderId.startsWith('direct-') ? selectedOrderId.replace('direct-', '') : '');
  const activeCustPhone = activeOrder?.customer_phone || '';
  const isMutedActive = isUserMuted(activeCustId) || (activeCustPhone ? isUserMuted(activeCustPhone) : false);
  const muteSecsActive = Math.max(getMuteRemainingSeconds(activeCustId), activeCustPhone ? getMuteRemainingSeconds(activeCustPhone) : 0);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderId || !chatInput.trim()) return;
    sendMessage(selectedOrderId, chatInput.trim());
    setChatInput('');
  };

  const handleApplyQuickReply = (qrMessage: string) => {
    if (!isAdmin) {
      alert('Akses Quick Reply hanya untuk Admin.');
      return;
    }
    setChatInput(prev => prev ? prev + ' ' + qrMessage : qrMessage);
  };

  const handlePosSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPosLoading) return;
    
    const item = items.find(i => i.id === posSelectedItemId);
    if (!item) return;

    setIsPosLoading(true);
    try {
      let custUserId = 'cust-manual-' + Date.now();
      let finalCustName = posCustomerName;
      let finalCustPhone = posCustomerPhone;
      let newUserObj: any = null;

      if (posCustType === 'EXISTING') {
        const existingUser = users.find(u => u.id === selectedExistingCustId);
        if (existingUser) {
          custUserId = existingUser.id;
          finalCustName = existingUser.name;
          finalCustPhone = existingUser.phone || posCustomerPhone || '081234567890';
        } else {
          alert('Silakan pilih customer terdaftar terlebih dahulu!');
          return;
        }
      } else {
        const rawName = posCustomerName.trim() || 'Pelanggan Baru';
        if (posCreateAccount) {
          const custCode = getNextCustCode();
          finalCustName = rawName.startsWith('Cust-') ? rawName : `${custCode} - ${rawName}`;
          const finalUsername = posUsername.trim() || `cust_${custCode.replace('Cust-', '')}`;
          const finalPassword = posPassword.trim() || '123456';
          finalCustPhone = posCustomerPhone.trim() || '081234567890';
          
          newUserObj = {
            id: 'u-cust-' + Date.now(),
            username: finalUsername,
            password: finalPassword,
            name: finalCustName,
            email: `${finalUsername}@entongchat.local`,
            phone: finalCustPhone,
            role: 'CUSTOMER',
            created: new Date().toISOString()
          };
          custUserId = newUserObj.id;
        } else {
          const custCode = getNextCustCode();
          finalCustName = rawName.startsWith('Cust-') ? rawName : `${custCode} - ${rawName}`;
        }
      }

      const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const orderCounter = parseInt(localStorage.getItem('entong_order_counter') || '100', 10);
      const generatedOrderId = `ETG-${todayStr}-${orderCounter}`;
      localStorage.setItem('entong_order_counter', (orderCounter + 1).toString());

      const newOrder = {
        id: generatedOrderId,
        customer_id: custUserId,
        customer_name: finalCustName || 'Pelanggan POS',
        customer_phone: finalCustPhone || '081234567890',
        game_name: item.game_name,
        package_name: item.package_name,
        price: item.price,
        status: 'PROSES_WORKER',
        game_username: posGameUsername,
        game_password: posGamePassword,
        login_method: '',
        note: posNote,
        cloud_number: posCloudNumber.trim() || undefined,
        worker_id: currentUser?.id,
        worker_name: currentUser?.name,
        created: new Date().toISOString(),
        updated: new Date().toISOString()
      };

      const welcomeChat = {
        order_id: generatedOrderId,
        sender_id: 'sys-admin',
        sender_name: 'Admin Entong',
        sender_role: 'ADMIN',
        message: `Halo ${newOrder.customer_name}! Pesanan ${newOrder.game_name} (${newOrder.package_name}) berhasil dibuat. Mohon menunggu, pembayaran Anda sedang diperiksa secara manual oleh Admin.`,
        media_url: '',
        media_type: '',
        is_read: false,
        created: new Date().toISOString()
      };

      const newFin = {
        id: 'fin-' + Date.now(),
        type: 'INCOME',
        category: `Joki ${item.game_name}`,
        amount: item.price,
        description: `POS Order oleh ${currentUser?.name} untuk ${finalCustName}`,
        date: new Date().toISOString().split('T')[0],
        created_by: currentUser?.name || 'Admin'
      };

      if (true) {
        const { writeBatch, doc, collection } = await import('firebase/firestore');
        const { db } = await import('../../lib/firebase');
        const batch = writeBatch(db);

        if (newUserObj) {
           batch.set(doc(db, 'users', newUserObj.id), newUserObj);
        }

        const { id, ...orderWithoutId } = newOrder;
        batch.set(doc(db, 'orders', generatedOrderId), {
          ...orderWithoutId,
          name: newOrder.customer_name,
          nama: newOrder.customer_name,
          chat_id: newOrder.id,
          chat: newOrder.id
        });

        const newMsgRef = doc(collection(db, 'chats'));
        batch.set(newMsgRef, welcomeChat);

        const newFinRef = doc(db, 'finance', newFin.id);
        batch.set(newFinRef, newFin);
        
        await batch.commit();
      }

      alert(`✓ Order POS Berhasil Simpan!\nNama Customer: ${finalCustName}\n${posCustType === 'NEW' && posCreateAccount ? 'Akun login baru berhasil dibuat & tersinkron ke database!' : ''}`);

      setPosCustomerName(getNextCustCode());
      setPosCustomerPhone('');
      setPosCreateAccount(false);
      setPosUsername('');
      setPosPassword('');
      setPosGameUsername('');
      setPosGamePassword('');
      setPosNote('');
      setPosCloudNumber('');
      setActiveMenu('chat');
    } catch (err) {
      console.error('POS Submit Error:', err);
      alert('Gagal memproses order POS. Coba lagi.');
    } finally {
      setIsPosLoading(false);
    }
  };

  return (
    <div className="h-screen max-h-screen overflow-hidden bg-[#0b141a] text-slate-100 flex flex-col md:flex-row font-sans selection:bg-[#00E676] selection:text-[#111b21]">
      
      {/* ========================================================= */}
      {/* DESKTOP LEFT SIDEBAR (Screen >= 768px)                     */}
      {/* ========================================================= */}
      <aside className={`hidden md:flex ${isSidebarCollapsed ? 'w-20' : 'w-64'} bg-[#111b21] border-r border-slate-800 flex-col shrink-0 transition-all duration-300 relative`}>
        
        {/* Brand Header */}
        <div className={`p-4 border-b border-slate-800 flex items-center ${isSidebarCollapsed ? 'justify-center' : 'justify-between'} bg-[#00E676]/10`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#00E676] text-[#111b21] font-black flex items-center justify-center text-lg shadow shrink-0">
              EC
            </div>
            {!isSidebarCollapsed && (
              <div className="min-w-0">
                <h1 className="text-sm font-black tracking-wider text-[#00E676] truncate">ENTONG STORE</h1>
                <p className="text-[10px] text-slate-400 font-medium truncate">Standard Android Portal</p>
              </div>
            )}
          </div>
          <button
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className="p-1.5 bg-[#202c33] hover:bg-slate-700 text-slate-300 hover:text-[#00E676] rounded-lg transition-colors shadow shrink-0"
            title={isSidebarCollapsed ? "Luaskan Sidebar" : "Kecilkan Sidebar"}
          >
            {isSidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto text-xs font-semibold">
          <button
            onClick={() => setActiveMenu('chat')}
            title="Chat"
            className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center px-0 py-3' : 'justify-between px-3.5 py-2.5'} rounded-xl transition-all ${activeMenu === 'chat' ? 'bg-[#00E676] text-[#111b21] font-bold shadow-lg shadow-[#00E676]/20' : 'text-slate-300 hover:bg-[#202c33]'}`}
          >
            <div className="flex items-center gap-3">
              <MessageSquare className="w-4 h-4 shrink-0" />
              {!isSidebarCollapsed && <span>Chat</span>}
            </div>
            {!isSidebarCollapsed && totalUnreadMessages > 0 && (
              <span className="px-2 py-0.5 bg-rose-500 text-white font-black text-[10px] rounded-full shadow-md animate-pulse">
                {totalUnreadMessages}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveMenu('pos')}
            title="Tambah Order"
            className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center px-0 py-3' : 'gap-3 px-3.5 py-2.5'} rounded-xl transition-all ${activeMenu === 'pos' ? 'bg-[#00E676] text-[#111b21] font-bold shadow-lg shadow-[#00E676]/20' : 'text-slate-300 hover:bg-[#202c33]'}`}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && <span>Tambah Order</span>}
          </button>

          <button
            onClick={() => setActiveMenu('orders')}
            title="Database Orderan"
            className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center px-0 py-3' : 'gap-3 px-3.5 py-2.5'} rounded-xl transition-all ${activeMenu === 'orders' ? 'bg-[#00E676] text-[#111b21] font-bold shadow-lg shadow-[#00E676]/20' : 'text-slate-300 hover:bg-[#202c33]'}`}
          >
            <FileText className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && <span>Database Orderan</span>}
          </button>

          <button
            onClick={() => setActiveMenu('history')}
            title="Riwayat Orderan"
            className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center px-0 py-3' : 'gap-3 px-3.5 py-2.5'} rounded-xl transition-all ${activeMenu === 'history' ? 'bg-[#00E676] text-[#111b21] font-bold shadow-lg shadow-[#00E676]/20' : 'text-slate-300 hover:bg-[#202c33]'}`}
          >
            <History className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && <span>Riwayat Orderan</span>}
          </button>

          <button
            onClick={() => setActiveMenu('customers')}
            title="Kelola Customer"
            className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center px-0 py-3' : 'gap-3 px-3.5 py-2.5'} rounded-xl transition-all ${activeMenu === 'customers' ? 'bg-[#00E676] text-[#111b21] font-bold shadow-lg shadow-[#00E676]/20' : 'text-slate-300 hover:bg-[#202c33]'}`}
          >
            <Users className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && <span>Kelola Customer</span>}
          </button>

          <button
            onClick={() => setActiveMenu('staff')}
            title="Kelola Staf"
            className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center px-0 py-3' : 'gap-3 px-3.5 py-2.5'} rounded-xl transition-all ${activeMenu === 'staff' ? 'bg-[#00E676] text-[#111b21] font-bold shadow-lg shadow-[#00E676]/20' : 'text-slate-300 hover:bg-[#202c33]'}`}
          >
            <UserCheck className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && <span>Kelola Staf</span>}
          </button>

          <button
            onClick={() => setActiveMenu('items')}
            title="Kelola Paket Joki"
            className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center px-0 py-3' : 'gap-3 px-3.5 py-2.5'} rounded-xl transition-all ${activeMenu === 'items' ? 'bg-[#00E676] text-[#111b21] font-bold shadow-lg shadow-[#00E676]/20' : 'text-slate-300 hover:bg-[#202c33]'}`}
          >
            <Gamepad2 className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && <span>Kelola Paket Joki</span>}
          </button>

          {isAdmin && (
            <button
              onClick={() => setActiveMenu('qrs')}
              title="Quick Reply"
              className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center px-0 py-3' : 'gap-3 px-3.5 py-2.5'} rounded-xl transition-all ${activeMenu === 'qrs' ? 'bg-[#00E676] text-[#111b21] font-bold shadow-lg shadow-[#00E676]/20' : 'text-slate-300 hover:bg-[#202c33]'}`}
            >
              <Zap className="w-4 h-4 shrink-0" />
              {!isSidebarCollapsed && <span>Quick Reply</span>}
            </button>
          )}

          <button
            onClick={() => setActiveMenu('attendance')}
            title="Absensi Staf"
            className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center px-0 py-3' : 'gap-3 px-3.5 py-2.5'} rounded-xl transition-all ${activeMenu === 'attendance' ? 'bg-[#00E676] text-[#111b21] font-bold shadow-lg shadow-[#00E676]/20' : 'text-slate-300 hover:bg-[#202c33]'}`}
          >
            <Calendar className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && <span>Absensi Staf</span>}
          </button>

          <button
            onClick={() => setActiveMenu('finance')}
            title="Keuangan Toko"
            className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center px-0 py-3' : 'justify-between px-3.5 py-2.5'} rounded-xl transition-all ${activeMenu === 'finance' ? 'bg-[#00E676] text-[#111b21] font-bold shadow-lg shadow-[#00E676]/20' : 'text-slate-300 hover:bg-[#202c33]'}`}
          >
            <div className="flex items-center gap-3">
              <DollarSign className="w-4 h-4 shrink-0" />
              {!isSidebarCollapsed && <span>Keuangan Toko</span>}
            </div>
            {!isSidebarCollapsed && currentUser?.role !== 'OWNER' && (
              <span className="text-[9px] bg-rose-950/80 text-rose-300 px-1.5 py-0.5 rounded border border-rose-800 font-semibold">Owner</span>
            )}
          </button>

          <button
            onClick={() => setActiveMenu('settings')}
            title="Pengaturan QRIS & Status"
            className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center px-0 py-3' : 'gap-3 px-3.5 py-2.5'} rounded-xl transition-all ${activeMenu === 'settings' ? 'bg-[#00E676] text-[#111b21] font-bold shadow-lg shadow-[#00E676]/20' : 'text-slate-300 hover:bg-[#202c33]'}`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && <span>Pengaturan QRIS & Status</span>}
          </button>

          <button
            onClick={() => setActiveMenu('database-quota')}
            title="Monitor Kuota DB"
            className={`w-full flex items-center ${isSidebarCollapsed ? 'justify-center px-0 py-3' : 'gap-3 px-3.5 py-2.5'} rounded-xl transition-all ${activeMenu === 'database-quota' ? 'bg-[#00E676] text-[#111b21] font-bold shadow-lg shadow-[#00E676]/20' : 'text-slate-300 hover:bg-[#202c33]'}`}
          >
            <Database className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && <span>Monitor Kuota DB</span>}
          </button>
        </nav>

        {/* User Info & Logout */}
        <div className={`p-3.5 border-t border-slate-800 bg-[#0b141a] flex items-center ${isSidebarCollapsed ? 'justify-center' : 'justify-between'}`}>
          {!isSidebarCollapsed && (
            <div className="truncate">
              <span className="text-xs font-bold text-slate-100 block truncate">{currentUser?.name}</span>
              <span className="text-[10px] text-[#00E676] font-semibold uppercase">{currentUser?.role}</span>
            </div>
          )}
          <button
            onClick={logout}
            className="p-2 bg-[#202c33] hover:bg-red-950/60 hover:text-red-400 text-slate-300 rounded-xl transition-colors"
            title="Keluar"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* ========================================================= */}
      {/* MOBILE VIEW (Standard Android / iOS Layout - No Sidebars)   */}
      {/* ========================================================= */}
      <div className="md:hidden flex flex-col h-screen max-h-screen overflow-hidden shrink-0 w-full">
        
        {/* Mobile Header */}
        <header className="bg-[#111b21] border-b border-slate-800 px-4 py-3 flex items-center justify-between shrink-0 z-30 shadow-md">
          <div className="flex items-center gap-2.5">
            <div className="relative shrink-0">
              {storeAvatarUrl ? (
                <img src={storeAvatarUrl} alt="Store Avatar" className="w-8 h-8 rounded-full object-cover border border-[#00E676]/60 shadow" />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-[#00E676] text-[#111b21] font-extrabold flex items-center justify-center text-xs shadow">
                  EC
                </div>
              )}
              <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#111b21] ${adminStatus === 'ONLINE' ? 'bg-[#00E676] animate-pulse' : 'bg-amber-400'}`} />
            </div>
            <div>
              <h1 className="text-xs font-bold text-slate-100">Entong Store Admin</h1>
              <p className="text-[10px] text-[#00E676]">{currentUser?.name} ({currentUser?.role})</p>
            </div>
          </div>
          <button onClick={logout} className="p-1.5 bg-[#202c33] text-slate-300 rounded-lg">
            <LogOut className="w-4 h-4" />
          </button>
        </header>

        {/* Mobile Content Area */}
        <div className={`flex-1 overflow-hidden min-h-0 flex flex-col ${mobileTab === 'chat' && mobileChatView === 'ROOM' ? 'p-0 bg-[#0b141a]' : 'p-3 overflow-y-auto'}`}>
          
          {/* Back button for Manage Sub-views */}
          {['customers', 'items', 'qrs', 'attendance', 'finance', 'settings'].includes(mobileTab) && (
            <button
              onClick={() => setMobileTab('manage')}
              className="mb-3 px-3 py-1.5 bg-[#202c33] hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 border border-slate-700 w-fit shadow"
            >
              ← Kembali ke Menu Manage
            </button>
          )}

          {mobileTab === 'chat' && (
            <div className={mobileChatView === 'ROOM' ? "flex flex-col flex-1 min-h-0 w-full bg-[#0b141a] overflow-hidden" : "flex flex-col flex-1 min-h-0 w-full overflow-hidden"}>
              {mobileChatView === 'LIST' || !activeOrder ? (
                /* LIST CHAT VIEW (WHATSAPP STYLE FOR MOBILE) */
                <div className="flex-1 flex flex-col bg-[#111b21] rounded-2xl border border-slate-800 overflow-hidden">
                  {/* Top Search & Filter Bar */}
                  <div className="p-3 border-b border-slate-800 space-y-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
                      <input
                        type="text"
                        value={chatSearchQuery}
                        onChange={e => setChatSearchQuery(e.target.value)}
                        placeholder="Cari chat atau customer..."
                        className="w-full pl-9 pr-3 py-2 bg-[#202c33] border border-slate-700 rounded-xl text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#00E676]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#202c33] rounded-xl border border-slate-700 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setChatFilterTab('all')}
                        className={`py-1.5 px-2 rounded-lg transition-all text-center ${
                          chatFilterTab === 'all'
                            ? 'bg-[#00E676] text-[#111b21] font-extrabold shadow'
                            : 'text-slate-300 hover:text-slate-100'
                        }`}
                      >
                        Semua ({allChatConversations.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setChatFilterTab('unread')}
                        className={`py-1.5 px-2 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 ${
                          chatFilterTab === 'unread'
                            ? 'bg-rose-500 text-white font-extrabold shadow'
                            : 'text-slate-300 hover:text-rose-400'
                        }`}
                      >
                        <span>Belum Dibaca</span>
                        {unreadConversations.length > 0 && (
                          <span className="px-1.5 py-0.2 bg-white text-rose-600 font-extrabold text-[10px] rounded-full">
                            {unreadConversations.length}
                          </span>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Conversation List */}
                  <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
                    {filteredConversations.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        {chatFilterTab === 'unread' ? 'Semua pesan sudah dibaca Admin ✨' : 'Belum ada obrolan chat.'}
                      </div>
                    ) : (
                      filteredConversations.map(conv => {
                        const isSelected = conv.id === selectedOrderId;
                        const customerId = conv.id.replace('direct-', '');
                        const hasOrder = orders.some(o => 
                          o.customer_id === customerId || 
                          (o.customer_name || '')?.toLowerCase?.() === (conv.name || '')?.toLowerCase?.() ||
                          (conv.phone && o.customer_phone === conv.phone) ||
                          conv.type === 'order'
                        );

                        return (
                          <div
                            key={conv.id}
                            onClick={() => {
                              setSelectedOrderId(conv.id);
                              markChatAsRead(conv.id, currentUser?.role || 'ADMIN');
                              setMobileChatView('ROOM');
                            }}
                            className={`p-3.5 cursor-pointer transition-all flex items-center gap-3 relative border-l-4 ${
                              isSelected
                                ? 'bg-[#202c33] border-[#00E676]'
                                : conv.unreadCount > 0
                                ? 'bg-rose-950/20 border-rose-500 hover:bg-rose-900/30'
                                : 'border-transparent hover:bg-[#202c33]/50'
                            }`}
                          >
                            <div className="w-10 h-10 rounded-full bg-[#005C4B] text-white font-bold flex items-center justify-center shrink-0 relative">
                              {String(conv?.name || 'A')?.charAt?.(0)?.toUpperCase?.()}
                              {conv.unreadCount > 0 && (
                                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-rose-500 rounded-full border-2 border-[#111b21] animate-ping" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-0.5 gap-1">
                                <div className="flex items-center gap-1.5 truncate">
                                  <h4 className={`text-xs truncate ${conv.unreadCount > 0 ? 'font-black text-rose-300' : 'font-bold text-slate-100'}`}>
                                    {conv.name}
                                  </h4>
                                </div>
                                <span className="text-[10px] text-slate-400 shrink-0">
                                  {conv.lastChat ? new Date(conv.lastChat.created).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : ''}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-1">
                                <p className={`text-[11px] truncate ${conv.unreadCount > 0 ? 'font-bold text-slate-200' : 'text-slate-400'}`}>
                                  {conv.lastChat ? conv.lastChat.message : (conv.type === 'direct' ? 'Chat langsung' : conv.tag)}
                                </p>
                                {conv.unreadCount > 0 && (
                                  <span className="px-2 py-0.5 bg-rose-500 text-white font-black text-[10px] rounded-full shrink-0 shadow-lg animate-pulse">
                                    {conv.unreadCount}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : (
                /* CHAT ROOM VIEW */
                <div className="flex-1 flex flex-col bg-[#0b141a] w-full h-[calc(100vh-130px)] md:h-full overflow-hidden pb-12 md:pb-0">
                  {/* Header with Back Button */}
                  <div className="bg-[#111b21] p-2.5 border-b border-slate-800 text-xs flex items-center justify-between gap-1.5 shadow-md">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setMobileChatView('LIST')}
                        className="px-2 py-1 bg-[#202c33] hover:bg-slate-700 text-slate-200 font-bold rounded-lg text-xs shrink-0 border border-slate-700"
                      >
                        ←
                      </button>
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-slate-100 block truncate text-xs">{activeOrder.customer_name}</span>
                        <span className="text-[10px] text-emerald-400 block truncate">{activeOrder.game_name}</span>
                      </div>
                    </div>

                    {isAdmin ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm('Yakin ingin menghapus semua riwayat chat dan room chat ini? Data customer akan tetap aman di Kelola Customer.')) {
                              clearOrderChats(activeOrder.id);
                              setSelectedOrderId('');
                              setMobileChatView('LIST');
                            }
                          }}
                          className="p-1.5 bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white rounded-lg border border-red-500/35 transition-colors text-xs font-bold flex items-center justify-center shrink-0"
                          title="Hapus Semua Chat"
                        >
                          <Trash2 size={13} />
                        </button>
                        <select
                          value={activeOrder.status}
                          onChange={e => updateOrderStatus(activeOrder.id, e.target.value as OrderStatus)}
                          className="bg-[#202c33] border border-slate-700 text-[10px] text-[#00E676] rounded-lg px-1.5 py-1 font-bold shadow max-w-[105px] truncate"
                        >
                          <option value="BELUM_ORDER">⏳ Belum Order</option>
                          <option value="BOOKING">⏳ Booking</option>
                          <option value="ANTRIAN_LOGIN">🕒 Antrian</option>
                          <option value="PROSES_WORKER">⚡ Proses</option>
                          <option value="BUTUH_LOGIN_ULANG">⚠️ Login Ulang</option>
                          <option value="SELESAI">✓ Selesai</option>
                          <option value="BATAL">✕ Batal</option>
                        </select>
                      </div>
                    ) : (
                      renderStatusBadge(activeOrder.status)
                    )}
                  </div>

                  {/* Cek Bukti Pembayaran Button in Admin Chat Panel */}
                  {(() => {
                    const matchingOrder = orders.find(o => o.id === selectedOrderId || o.customer_id === activeCustId);
                    const proofUrl = activeOrder.payment_proof || matchingOrder?.payment_proof;
                    const targetOrderForProof = foundOrder || matchingOrder || activeOrder;
                    return (
                      <div className="bg-[#202c33] px-3 py-1.5 border-b border-slate-800 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5 text-slate-300">
                          <CreditCard className="w-3.5 h-3.5 text-[#00E676]" />
                          <span>Status: <strong className="text-[#00E676]">{targetOrderForProof.status || 'BELUM_ORDER'}</strong></span>
                        </div>
                        {proofUrl ? (
                          <button
                            type="button"
                            onClick={() => setViewingProofOrder(targetOrderForProof)}
                            className="px-2.5 py-1 bg-[#00E676] hover:bg-[#00c853] text-[#111b21] font-black rounded-lg text-xs flex items-center gap-1 shadow transition-transform active:scale-95 animate-pulse"
                          >
                            <FileText className="w-3.5 h-3.5" /> 💳 Cek Bukti Bayar
                          </button>
                        ) : (
                          <span className="text-[10px] text-amber-400 italic">Belum ada bukti upload</span>
                        )}
                      </div>
                    );
                  })()}

                  {/* Chat Bubbles */}
                  <div className="flex-1 p-3 overflow-y-auto space-y-2 bg-[#0b141a]" style={{ backgroundImage: 'radial-gradient(circle, #202c33 1px, transparent 1px)', backgroundSize: '20px 20px' }}>
                    {orderChats.map(c => {
                      const isMe = c.sender_role !== 'CUSTOMER';
                      return (
                        <div key={c.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                          <div className={`relative group max-w-[85%] rounded-2xl px-3.5 py-2 text-xs shadow-md ${isMe ? 'bg-[#005C4B] text-white rounded-br-none' : 'bg-[#202c33] text-slate-100 rounded-bl-none border border-slate-700'}`}>
                            {(() => {
                              const isOwner = c.sender_role === 'OWNER' || c.sender_name === 'Ceo Entong' || c.sender_id === 'u-owner-own';
                              return (
                                <div className={`text-[9px] font-bold mb-0.5 flex items-center gap-1 ${isOwner ? 'text-amber-400 font-extrabold' : 'text-emerald-300'}`}>
                                  {isOwner ? '👑 Ceo Entong (Owner)' : `${c.sender_name} (${c.sender_role})`}
                                </div>
                              );
                            })()}

                            {c.message && <p className="whitespace-pre-wrap leading-relaxed">{c.message}</p>}
                            
                            {/* Media Attachments */}
                            {c.media_url && (
                              <div className="my-1.5 max-w-xs">
                                {c.media_type === 'IMAGE' ? (
                                  <img
                                    src={c.media_url}
                                    alt="Foto Chat"
                                    onClick={() => setExpandedMediaUrl(c.media_url!)}
                                    className="w-full max-h-52 object-cover rounded-xl border border-slate-700/80 cursor-pointer hover:opacity-90 transition-opacity shadow"
                                  />
                                ) : (
                                  <video
                                    src={c.media_url}
                                    controls
                                    className="w-full max-h-52 rounded-xl border border-slate-700/80 bg-black shadow"
                                  />
                                )}
                              </div>
                            )}

                            <div className="text-[9px] text-right mt-1 flex items-center justify-end gap-1">
                              <span className={isMe ? 'text-emerald-200' : 'text-slate-400'}>
                                {new Date(c.created).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                              {isMe && (
                                <span className={`font-bold ${c.is_read ? 'text-[#00E676]' : 'text-emerald-200/60'}`} title={c.is_read ? 'Pesan telah dibaca' : 'Pesan belum dibaca'}>
                                  {c.is_read ? '✓✓' : '✓'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={adminChatEndRef} />
                  </div>

                  {/* Quick Reply (Admin only) */}
                  {isAdmin && quickReplies.length > 0 && (
                    <div className="bg-[#111b21] px-2 py-1.5 border-t border-slate-800 flex gap-1.5 overflow-x-auto">
                      {quickReplies.map(qr => (
                        <button
                          key={qr.id}
                          onClick={() => handleApplyQuickReply(qr.message)}
                          className="px-2.5 py-1 bg-[#202c33] hover:bg-slate-700 text-[#00E676] rounded-lg text-[10px] whitespace-nowrap border border-slate-700 shrink-0 font-medium"
                        >
                          ⚡ {qr.title}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Chat Input */}
                  <form onSubmit={handleSendMessage} className="bg-[#111b21] p-2 flex items-center gap-2 border-t border-slate-800">
                    <input
                      type="file"
                      ref={fileInputAdminRef}
                      onChange={handleAdminMediaUpload}
                      accept="image/*,video/*"
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputAdminRef.current?.click()}
                      disabled={isUploadingAdminMedia}
                      className="p-2 bg-[#202c33] hover:bg-slate-700 text-slate-300 hover:text-[#00E676] rounded-xl border border-slate-700 transition-colors shrink-0"
                      title="Kirim Foto / Video"
                    >
                      <Paperclip className="w-4 h-4" />
                    </button>

                    <input
                      type="text"
                      value={chatInput}
                      onChange={e => setChatInput(e.target.value)}
                      placeholder="Balas WhatsApp..."
                      className="flex-1 px-3 py-2 bg-[#202c33] border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-[#00E676]"
                    />
                    <button type="submit" className="p-2 bg-[#00E676] text-[#111b21] rounded-xl font-bold shadow shrink-0">
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {mobileTab === 'orders' && (
            <div className="space-y-3 pb-20">
              <h2 className="text-sm font-bold text-slate-100">Database Orderan Joki</h2>
              {orders.map(o => (
                <div key={o.id} className="bg-[#111b21] border border-slate-800 p-3.5 rounded-xl space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-[#00E676]">#{o.id}</span>
                    <div>{renderStatusBadge(o.status)}</div>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-100">{o.customer_name}</span> ({o.customer_phone})
                    <p className="text-slate-400">{o.game_name} - {o.package_name}</p>
                    <p className="text-emerald-400 font-bold mt-1">Rp {(o?.price ?? 0)?.toLocaleString?.('id-ID')}</p>
                  </div>
                  {isAdmin && (
                    <div className="flex gap-2 pt-1">
                      <select
                        value={o.status}
                        onChange={e => updateOrderStatus(o.id, e.target.value as OrderStatus)}
                        className="flex-1 bg-[#202c33] border border-slate-700 text-xs rounded-xl p-2 text-emerald-400 font-bold shadow"
                      >
                        <option value="BOOKING">⏳ BOOKING</option>
                        <option value="ANTRIAN_LOGIN">🕒 ANTRIAN LOGIN</option>
                        <option value="PROSES_WORKER">⚡ PROSES WORKER</option>
                        <option value="BUTUH_LOGIN_ULANG">⚠️ BUTUH LOGIN ULANG</option>
                        <option value="SELESAI">✓ SELESAI</option>
                        <option value="BATAL">✕ BATAL</option>
                      </select>
                      <button
                        onClick={() => {
                          setEditingOrder(o);
                          setShowOrderModal(true);
                        }}
                        className="px-3 py-1.5 bg-[#202c33] text-amber-400 rounded-lg font-bold"
                      >
                        Edit
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {mobileTab === 'history' && (
            <div className="space-y-3 pb-20">
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <History className="w-4 h-4 text-[#00E676]" /> Riwayat Orderan Masuk Toko
              </h2>

              {/* Mobile History Filters */}
              <div className="bg-[#111b21] border border-slate-800 p-3 rounded-xl space-y-2 text-xs">
                <div className="grid grid-cols-3 gap-1 bg-[#202c33] p-1 rounded-lg font-bold text-[11px]">
                  <button
                    onClick={() => setHistoryFilterMode('ALL')}
                    className={`py-1 rounded text-center ${historyFilterMode === 'ALL' ? 'bg-[#00E676] text-[#111b21]' : 'text-slate-300'}`}
                  >
                    Semua
                  </button>
                  <button
                    onClick={() => setHistoryFilterMode('DAILY')}
                    className={`py-1 rounded text-center ${historyFilterMode === 'DAILY' ? 'bg-[#00E676] text-[#111b21]' : 'text-slate-300'}`}
                  >
                    Hari Ini
                  </button>
                  <button
                    onClick={() => setHistoryFilterMode('CUSTOM_DATE')}
                    className={`py-1 rounded text-center ${historyFilterMode === 'CUSTOM_DATE' ? 'bg-[#00E676] text-[#111b21]' : 'text-slate-300'}`}
                  >
                    Tanggal
                  </button>
                </div>

                {historyFilterMode === 'CUSTOM_DATE' && (
                  <input
                    type="date"
                    value={historyCustomDate}
                    onChange={e => setHistoryCustomDate(e.target.value)}
                    className="w-full p-2 bg-[#202c33] border border-slate-700 rounded-lg text-slate-100 text-xs"
                  />
                )}

                <select
                  value={historyStatusFilter}
                  onChange={e => setHistoryStatusFilter(e.target.value as any)}
                  className="w-full p-2 bg-[#202c33] border border-slate-700 rounded-lg text-slate-100 font-bold text-xs"
                >
                  <option value="ALL">Semua Status Order</option>
                  <option value="SELESAI">Selesai</option>
                  <option value="PROSES">Dalam Proses</option>
                  <option value="BATAL">Batal</option>
                </select>
              </div>

              {filteredHistoryOrders.length === 0 ? (
                <div className="p-6 bg-[#111b21] rounded-2xl border border-slate-800 text-center text-slate-400 text-xs italic">
                  Belum ada riwayat orderan untuk filter yang dipilih.
                </div>
              ) : (
                filteredHistoryOrders.map(o => (
                  <div key={o.id} className="bg-[#111b21] border border-slate-800 p-3.5 rounded-xl space-y-2 text-xs shadow-md">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-[#00E676]">#{o.id}</span>
                      <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${o.status === 'SELESAI' ? 'bg-emerald-500/20 text-[#00E676]' : o.status === 'BATAL' ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-300'}`}>
                        {o.status}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-100">{o.customer_name}</span> ({o.customer_phone})
                      <p className="text-slate-400">{o.game_name} - {o.package_name}</p>
                      <p className="text-emerald-400 font-bold mt-1">Rp {(o?.price ?? 0)?.toLocaleString?.('id-ID')}</p>
                      <p className="text-slate-500 text-[10px] mt-0.5">{(o?.created || o?.updated ? new Date(o.created || o.updated)?.toLocaleString?.('id-ID') : '-')}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Manage Hub Screen on Mobile */}
          {mobileTab === 'manage' && (
            <div className="space-y-4 pb-20">
              <div className="bg-[#111b21] border border-slate-800 p-4 rounded-2xl shadow-lg">
                <h2 className="text-base font-black text-slate-100 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#00E676]" /> Kelola Toko & Fitur Staf
                </h2>
                <p className="text-xs text-slate-400 mt-1">Pilih menu manajemen di bawah untuk mengoperasikan toko.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setMobileTab('customers')}
                  className="bg-[#111b21] hover:bg-[#202c33] border border-slate-800 p-4 rounded-2xl flex flex-col items-center text-center gap-2 transition-all shadow-md active:scale-95"
                >
                  <div className="p-3 bg-[#00E676]/20 text-[#00E676] rounded-xl border border-[#00E676]/30">
                    <Users className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-bold text-slate-100">Database Pelanggan</span>
                  <span className="text-[10px] text-slate-400">{users.filter(u => u.role === 'CUSTOMER').length} Terdaftar</span>
                </button>

                <button
                  onClick={() => setMobileTab('items')}
                  className="bg-[#111b21] hover:bg-[#202c33] border border-slate-800 p-4 rounded-2xl flex flex-col items-center text-center gap-2 transition-all shadow-md active:scale-95"
                >
                  <div className="p-3 bg-blue-500/20 text-blue-400 rounded-xl border border-blue-500/30">
                    <Gamepad2 className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-bold text-slate-100">Paket Joki</span>
                  <span className="text-[10px] text-slate-400">{items.length} Katalog</span>
                </button>

                <button
                  onClick={() => setMobileTab('qrs')}
                  className="bg-[#111b21] hover:bg-[#202c33] border border-slate-800 p-4 rounded-2xl flex flex-col items-center text-center gap-2 transition-all shadow-md active:scale-95"
                >
                  <div className="p-3 bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30">
                    <Zap className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-bold text-slate-100">Quick Reply Chat</span>
                  <span className="text-[10px] text-slate-400">{quickReplies.length} Template</span>
                </button>

                <button
                  onClick={() => setMobileTab('attendance')}
                  className="bg-[#111b21] hover:bg-[#202c33] border border-slate-800 p-4 rounded-2xl flex flex-col items-center text-center gap-2 transition-all shadow-md active:scale-95"
                >
                  <div className="p-3 bg-emerald-500/20 text-[#00E676] rounded-xl border border-emerald-500/30">
                    <Calendar className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-bold text-slate-100">Absensi Staff</span>
                  <span className="text-[10px] text-slate-400">Check-In Harian</span>
                </button>

                <button
                  onClick={() => setMobileTab('finance')}
                  className="bg-[#111b21] hover:bg-[#202c33] border border-slate-800 p-4 rounded-2xl flex flex-col items-center text-center gap-2 transition-all shadow-md active:scale-95 col-span-2"
                >
                  <div className="p-3 bg-purple-500/20 text-purple-400 rounded-xl border border-purple-500/30">
                    <DollarSign className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-bold text-slate-100">Keuangan Toko</span>
                  <span className="text-[10px] text-slate-400">Laporan Pemasukan, Pengeluaran & Profit</span>
                </button>
              </div>
            </div>
          )}

          {mobileTab === 'customers' && (
            <div className="space-y-3 pb-20">
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Users className="w-4 h-4 text-[#00E676]" /> Database Pelanggan Toko
              </h2>
              <div className="space-y-2">
                {users.filter(u => u.role === 'CUSTOMER').map(u => (
                  <div key={u.id} className="bg-[#111b21] p-3.5 rounded-xl border border-slate-800 space-y-1 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-100">{u.name}</span>
                      <span className="text-[10px] bg-[#202c33] text-emerald-400 px-2 py-0.5 rounded-full font-mono">{u.username}</span>
                    </div>
                    <div className="text-slate-400">WhatsApp: {u.phone || '—'}</div>
                    <div className="text-slate-500 text-[10px]">Terdaftar: {new Date(u.created).toLocaleDateString('id-ID')}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {mobileTab === 'items' && (
            <div className="space-y-3 pb-20">
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Gamepad2 className="w-4 h-4 text-[#00E676]" /> Kelola Paket Joki Game
              </h2>
              <div className="space-y-2">
                {items.map(item => (
                  <div key={item.id} className="bg-[#111b21] p-3.5 rounded-xl border border-slate-800 flex justify-between items-center text-xs">
                    <div>
                      <div className="font-bold text-slate-100">{item.game_name}</div>
                      <div className="text-slate-400">{item.package_name}</div>
                      <div className="text-[#00E676] font-bold mt-0.5">Rp {(item?.price ?? 0)?.toLocaleString?.('id-ID')}</div>
                    </div>
                    <span className="px-2 py-1 bg-[#202c33] text-slate-300 rounded text-[10px] font-bold">{item.category}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {mobileTab === 'qrs' && (
            <div className="space-y-3 pb-20">
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#00E676]" /> Template Quick Reply
              </h2>
              <div className="space-y-2">
                {quickReplies.map(qr => (
                  <div key={qr.id} className="bg-[#111b21] p-3.5 rounded-xl border border-slate-800 space-y-1 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-100">{qr.title}</span>
                      <span className="text-[10px] bg-[#202c33] text-[#00E676] px-2 py-0.5 rounded font-mono">{qr.shortcut}</span>
                    </div>
                    <p className="text-slate-300 bg-[#202c33]/50 p-2 rounded-lg text-[11px] whitespace-pre-wrap">{qr.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {mobileTab === 'attendance' && (
            <div className="space-y-3 pb-20">
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#00E676]" /> Absensi Staff Toko
              </h2>
              <button
                onClick={() => currentUser && checkInStaff(currentUser.id, currentUser.name)}
                className="w-full py-3 bg-[#00E676] text-[#111b21] font-bold rounded-xl text-xs shadow-md flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" /> Absen Masuk (Check-In) Hari Ini
              </button>
              <div className="space-y-2 pt-2">
                <div className="text-xs font-bold text-slate-400">Riwayat Check-In:</div>
                {attendance.length === 0 ? (
                  <div className="p-4 bg-[#111b21] rounded-xl border border-slate-800 text-center text-slate-500 text-xs italic">
                    Belum ada data absensi.
                  </div>
                ) : (
                  attendance.map(a => (
                    <div key={a.id} className="bg-[#111b21] p-3 rounded-xl border border-slate-800 text-xs">
                      <div className="font-bold text-slate-100">{a.staff_name}</div>
                      <div className="text-slate-400">Tanggal: {a.date} | Jam: {a.check_in}</div>
                      <span className="px-2 py-0.5 bg-emerald-500/20 text-[#00E676] rounded text-[10px] mt-1 inline-block font-bold">{a.status}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {mobileTab === 'finance' && (
            currentUser?.role !== 'OWNER' ? (
              <div className="bg-[#111b21] p-6 rounded-2xl border border-rose-500/40 text-center space-y-3 shadow-xl my-4">
                <div className="w-12 h-12 rounded-2xl bg-rose-950 text-rose-400 mx-auto flex items-center justify-center border border-rose-500/50">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-slate-100">Akses Terbatas Keuangan Toko</h3>
                <p className="text-xs text-slate-400">
                  Laporan Keuangan Toko hanya dapat diakses oleh <strong className="text-rose-400">Role OWNER</strong> (Ceo Entong).
                </p>
                <div className="p-2 bg-[#202c33] rounded-xl text-xs text-slate-400">
                  Role Anda: <span className="font-bold text-[#00E676]">{currentUser?.role || 'GUEST'}</span>
                </div>
              </div>
            ) : (
              <div className="space-y-3 pb-20">
                <div className="flex justify-between items-center">
                  <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-[#00E676]" /> Keuangan Toko
                  </h2>
                  <button
                    onClick={() => setShowFinanceModal(true)}
                    className="px-3 py-1.5 bg-[#00E676] text-[#111b21] font-bold text-xs rounded-xl shadow"
                  >
                    + Catat
                  </button>
                </div>

                <div className="bg-[#111b21] p-3 rounded-xl border border-slate-800 space-y-2 text-xs">
                  <div className="text-[#00E676] font-bold">Total Record: {finance.length} Transaksi</div>
                </div>
              </div>
            )
          )}

          {mobileTab === 'pos' && (
            <div className="pb-20">
              <h2 className="text-sm font-bold text-slate-100 mb-3 flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#00E676]" /> Tambah Order (POS)
              </h2>
              <form onSubmit={handlePosSubmit} className="space-y-3 bg-[#111b21] p-4 rounded-2xl border border-slate-800 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Nama Customer</label>
                  <input
                    type="text"
                    required
                    value={posCustomerName}
                    onChange={e => setPosCustomerName(e.target.value)}
                    placeholder="Nama Pelanggan"
                    className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">No WhatsApp</label>
                  <input
                    type="tel"
                    required
                    value={posCustomerPhone}
                    onChange={e => setPosCustomerPhone(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Pilih Paket Joki</label>
                  <select
                    value={posSelectedItemId}
                    onChange={e => setPosSelectedItemId(e.target.value)}
                    className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                  >
                    {items.map(i => (
                      <option key={i.id} value={i.id}>{(i?.game_name || '')} - {(i?.package_name || '')} (Rp {(i?.price ?? 0)?.toLocaleString?.('id-ID')})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Username / Email Akun Game</label>
                  <input
                    type="text"
                    required
                    value={posGameUsername}
                    onChange={e => setPosGameUsername(e.target.value)}
                    placeholder="Username game"
                    className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Password Game</label>
                  <input
                    type="password"
                    required
                    value={posGamePassword}
                    onChange={e => setPosGamePassword(e.target.value)}
                    placeholder="Password"
                    className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                  />
                </div>
                <button type="submit" disabled={isPosLoading} className="w-full py-3 bg-[\#00E676] hover:bg-[\#00c853] text-[\#111b21] font-bold rounded-xl shadow-md disabled:opacity-50 disabled:cursor-not-allowed">
                  {isPosLoading ? "Menyimpan..." : "Simpan Order"} POS
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Mobile Bottom Dock (Hidden when inside a chat room to let admin type & reply easily) */}
        {!(mobileTab === 'chat' && mobileChatView === 'ROOM') && (
          <div className="bg-[#111b21] border-t border-slate-800 flex justify-around py-2.5 fixed bottom-0 left-0 right-0 z-40">
          <button
            onClick={() => setMobileTab('chat')}
            className={`flex flex-col items-center gap-1 text-[10px] font-semibold relative ${mobileTab === 'chat' ? 'text-[#00E676]' : 'text-slate-400'}`}
          >
            <div className="relative">
              <MessageSquare className="w-5 h-5" />
              {totalUnreadMessages > 0 && (
                <span className="absolute -top-1 -right-2 px-1.5 py-0.2 bg-rose-500 text-white font-extrabold text-[9px] rounded-full animate-pulse shadow">
                  {totalUnreadMessages}
                </span>
              )}
            </div>
            <span>Chat</span>
          </button>

          <button
            onClick={() => setMobileTab('orders')}
            className={`flex flex-col items-center gap-1 text-[10px] font-semibold ${mobileTab === 'orders' ? 'text-[#00E676]' : 'text-slate-400'}`}
          >
            <FileText className="w-5 h-5" />
            <span>Orderan</span>
          </button>

          <button
            onClick={() => setMobileTab('history')}
            className={`flex flex-col items-center gap-1 text-[10px] font-semibold ${mobileTab === 'history' ? 'text-[#00E676]' : 'text-slate-400'}`}
          >
            <History className="w-5 h-5" />
            <span>Riwayat</span>
          </button>

          <button
            onClick={() => setMobileTab('pos')}
            className={`flex flex-col items-center gap-1 text-[10px] font-semibold ${mobileTab === 'pos' ? 'text-[#00E676]' : 'text-slate-400'}`}
          >
            <ShoppingBag className="w-5 h-5" />
            <span>Tambah</span>
          </button>

          <button
            onClick={() => setMobileTab('manage')}
            className={`flex flex-col items-center gap-1 text-[10px] font-semibold ${
              ['manage', 'customers', 'items', 'qrs', 'attendance', 'finance', 'settings'].includes(mobileTab)
                ? 'text-[#00E676]'
                : 'text-slate-400'
            }`}
          >
            <Settings className="w-5 h-5" />
            <span>Manage</span>
          </button>
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* DESKTOP MULTI-PANE SPLIT SCREEN (Screen >= 768px)          */}
      {/* ========================================================= */}
      <main className="hidden md:flex flex-1 overflow-hidden">
        
        {activeMenu === 'chat' && (
          <div className="flex-1 flex overflow-hidden">
            {/* Left Pane: Chat List */}
            <div className="w-80 bg-[#111b21] border-r border-slate-800 flex flex-col shrink-0">
              <div className="p-3 border-b border-slate-800 space-y-2">
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <Search className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    value={chatSearchQuery}
                    onChange={e => setChatSearchQuery(e.target.value)}
                    placeholder="Cari chat atau customer..."
                    className="w-full pl-9 pr-3 py-2 bg-[#202c33] border border-slate-700 rounded-xl text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#00E676]"
                  />
                </div>

                {/* UI Filter Tabs: Semua vs Belum Dibaca */}
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#202c33] rounded-xl border border-slate-700 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setChatFilterTab('all')}
                    className={`py-1.5 px-2 rounded-lg transition-all text-center ${
                      chatFilterTab === 'all'
                        ? 'bg-[#00E676] text-[#111b21] font-extrabold shadow'
                        : 'text-slate-300 hover:text-slate-100'
                    }`}
                  >
                    Semua ({allChatConversations.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatFilterTab('unread')}
                    className={`py-1.5 px-2 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 ${
                      chatFilterTab === 'unread'
                        ? 'bg-rose-500 text-white font-extrabold shadow'
                        : 'text-slate-300 hover:text-rose-400'
                    }`}
                  >
                    <span>Belum Dibaca</span>
                    {unreadConversations.length > 0 && (
                      <span className="px-1.5 py-0.2 bg-white text-rose-600 font-extrabold text-[10px] rounded-full">
                        {unreadConversations.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* Chat Conversation Items */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
                {filteredConversations.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    {chatFilterTab === 'unread' ? 'Semua pesan sudah dibaca Admin ✨' : 'Belum ada obrolan chat.'}
                  </div>
                ) : (
                  filteredConversations.map(conv => {
                    const isSelected = conv.id === selectedOrderId;
                    const customerId = conv.id.replace('direct-', '');
                    const hasOrder = orders.some(o => 
                      o.customer_id === customerId || 
                      (o.customer_name || '')?.toLowerCase?.() === (conv.name || '')?.toLowerCase?.() ||
                      (conv.phone && o.customer_phone === conv.phone) ||
                      conv.type === 'order'
                    );

                    const muteKey1 = customerId;
                    const muteKey2 = conv.phone || '';
                    const isConvMuted = isUserMuted(muteKey1) || isUserMuted(muteKey2);
                    const convMuteSecs = Math.max(getMuteRemainingSeconds(muteKey1), getMuteRemainingSeconds(muteKey2));

                    return (
                      <div
                        key={conv.id}
                        onClick={() => {
                          setSelectedOrderId(conv.id);
                          markChatAsRead(conv.id);
                        }}
                        className={`p-3.5 cursor-pointer transition-all flex items-center gap-3 relative border-l-4 ${
                          isSelected
                            ? 'bg-[#202c33] border-[#00E676]'
                            : conv.unreadCount > 0
                            ? 'bg-rose-950/20 border-rose-500 hover:bg-rose-900/30'
                            : 'border-transparent hover:bg-[#202c33]/50'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-full bg-[#005C4B] text-white font-bold flex items-center justify-center shrink-0 relative">
                          {String(conv?.name || 'A')?.charAt?.(0)?.toUpperCase?.()}
                          {conv.unreadCount > 0 && (
                            <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-rose-500 rounded-full border-2 border-[#111b21] animate-ping" />
                          )}
                          {isConvMuted && (
                            <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-rose-600 rounded-full border border-[#111b21] flex items-center justify-center text-[9px] text-white font-black" title="Sedang Muted">
                              🚫
                            </span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-0.5 gap-1">
                            <div className="flex items-center gap-1.5 truncate">
                              <h4 className={`text-xs truncate ${conv.unreadCount > 0 ? 'font-black text-rose-300' : 'font-bold text-slate-100'}`}>
                                {conv.name}
                              </h4>
                              {isConvMuted && (
                                <span className="px-1.5 py-0.2 bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[9px] font-black rounded shrink-0 animate-pulse">
                                  🚫 Muted ({formatCountdown(convMuteSecs)})
                                </span>
                              )}
                              
                            </div>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {conv.lastChat ? new Date(conv.lastChat.created).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : ''}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1">
                            <p className={`text-[11px] truncate ${conv.unreadCount > 0 ? 'font-bold text-slate-200' : 'text-slate-400'}`}>
                              {conv.lastChat ? conv.lastChat.message : (conv.type === 'direct' ? 'Chat langsung' : conv.tag)}
                            </p>
                            {conv.unreadCount > 0 && (
                              <span className="px-2 py-0.5 bg-rose-500 text-white font-black text-[10px] rounded-full shrink-0 shadow-lg animate-pulse">
                                {conv.unreadCount}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Center Pane: WhatsApp Chat Room */}
            <div className="flex-1 min-w-0 flex flex-col bg-[#0b141a]">
              {activeOrder ? (
                <>
                  <div className="bg-[#202c33] px-5 py-3 border-b border-slate-700 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-[#005C4B] text-white font-bold flex items-center justify-center relative shrink-0">
                              {String(activeOrder?.customer_name || 'C')?.charAt?.(0)?.toUpperCase?.()}
                              {isMutedActive && (
                                <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-600 rounded-full border border-[#111b21] flex items-center justify-center text-[10px]" title="Muted">🚫</span>
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="text-sm font-bold text-slate-100">{activeOrder.customer_name}</h3>
                                {isMutedActive && (
                                  <span className="px-2 py-0.5 bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-extrabold rounded-full animate-pulse flex items-center gap-1">
                                    🚫 Muted ({formatCountdown(muteSecsActive)})
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-emerald-400 flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-[#00E676] animate-pulse" />
                                Game: {activeOrder.game_name} ({activeOrder.package_name}) | WA: {activeOrder.customer_phone}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {isMutedActive && (
                              <button
                                type="button"
                                onClick={() => {
                                  unmuteUser(activeCustId);
                                  if (activeCustPhone) unmuteUser(activeCustPhone);
                                  alert(`Mute untuk ${activeOrder.customer_name} telah berhasil dibuka.`);
                                }}
                                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow transition-all flex items-center gap-1"
                                title="Unmute Customer Sekarang"
                              >
                                <span>Unmute Customer</span>
                              </button>
                            )}
                            {isAdmin ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (window.confirm('Yakin ingin menghapus semua riwayat chat dan room chat ini? Data customer akan tetap aman di Kelola Customer.')) {
                                      clearOrderChats(activeOrder.id);
                                      setSelectedOrderId('');
                                      setMobileChatView('LIST');
                                    }
                                  }}
                                  className="px-3 py-1.5 bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white rounded-xl border border-red-500/30 transition-colors text-xs font-bold flex items-center gap-1.5"
                                  title="Hapus Semua Chat"
                                >
                                  <Trash2 size={13} />
                                  <span>Hapus Semua Chat</span>
                                </button>
                                <select
                                  value={activeOrder.status}
                                  onChange={e => updateOrderStatus(activeOrder.id, e.target.value as OrderStatus)}
                                  className="bg-[#111b21] border border-slate-700 text-xs text-[#00E676] rounded-xl px-3 py-1.5 font-bold"
                                >
                                  <option value="BOOKING">BOOKING</option>
                                  <option value="ANTRIAN_LOGIN">ANTRIAN_LOGIN</option>
                                  <option value="PROSES_WORKER">PROSES_WORKER</option>
                                  <option value="BUTUH_LOGIN_ULANG">BUTUH_LOGIN_ULANG</option>
                                  <option value="SELESAI">SELESAI</option>
                                  <option value="BATAL">BATAL</option>
                                </select>
                              </div>
                            ) : (
                              <div className="flex flex-col items-end">
                                <span className="px-3 py-1 bg-[#111b21] text-[#00E676] rounded-xl text-xs font-bold border border-slate-700 shadow">
                                  Status: {activeOrder.status}
                                </span>
                                <span className="text-[10px] text-slate-400 mt-0.5">Hanya Admin yang dapat mengubah</span>
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => setShowRightSidebar(!showRightSidebar)}
                              className="px-3 py-1.5 bg-[#111b21] hover:bg-slate-700 text-slate-300 hover:text-[#00E676] rounded-xl border border-slate-700 transition-colors text-xs font-bold flex items-center gap-1.5"
                              title="Sembunyikan / Tampilkan Sidebar Kanan"
                            >
                              <span>{showRightSidebar ? '▶ Hide Info' : '◀ Show Info'}</span>
                            </button>
                          </div>
                        </div>

                        {/* Chat Bubbles */}
                        <div className="flex-1 p-5 overflow-y-auto space-y-3 bg-[#0b141a]" style={{ backgroundImage: 'radial-gradient(circle, #202c33 1px, transparent 1px)', backgroundSize: '24px 24px' }}>
                          {orderChats.map(c => {
                            const isMe = c.sender_role !== 'CUSTOMER';
                            return (
                              <div key={c.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                                <div className={`relative group max-w-[70%] rounded-2xl px-4 py-2.5 shadow-md text-xs ${isMe ? 'bg-[#005C4B] text-white rounded-br-none' : 'bg-[#202c33] text-slate-100 rounded-bl-none border border-slate-700'}`}>
                                  {(() => {
                                    const isOwner = c.sender_role === 'OWNER' || c.sender_name === 'Ceo Entong' || c.sender_id === 'u-owner-own';
                                    return (
                                      <div className={`text-[10px] font-bold mb-0.5 flex items-center gap-1 ${isOwner ? 'text-amber-400 font-extrabold' : 'text-emerald-300'}`}>
                                        {isOwner ? '👑 Ceo Entong (Owner)' : `${c.sender_name} (${c.sender_role})`}
                                      </div>
                                    );
                                  })()}

                                  {c.message && <p className="whitespace-pre-wrap leading-relaxed">{c.message}</p>}
                            
                            {/* MEDIA ATTACHMENT */}
                            {c.media_url && (
                              <div className="my-1.5 max-w-xs">
                                {c.media_type === 'IMAGE' ? (
                                  <img
                                    src={c.media_url}
                                    alt="Foto Chat"
                                    onClick={() => setExpandedMediaUrl(c.media_url!)}
                                    className="w-full max-h-60 object-cover rounded-xl border border-slate-700/80 cursor-pointer hover:opacity-90 transition-opacity shadow"
                                  />
                                ) : (
                                  <video
                                    src={c.media_url}
                                    controls
                                    className="w-full max-h-60 rounded-xl border border-slate-700/80 bg-black shadow"
                                  />
                                )}
                              </div>
                            )}

                            <div className="text-[9px] text-right mt-1 flex items-center justify-end gap-1">
                              <span className={isMe ? 'text-emerald-200' : 'text-slate-400'}>
                                {new Date(c.created).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                              {isMe && (
                                <span className={`font-bold flex items-center gap-0.5 ${c.is_read ? 'text-[#00E676]' : 'text-emerald-200/60'}`} title={c.is_read ? 'Pesan telah dibaca customer' : 'Pesan terkirim'}>
                                  {c.is_read ? '✓✓' : '✓'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Quick Reply Toolbar */}
                  {quickReplies.length > 0 && (
                    <div className="bg-[#111b21] px-4 py-2 border-t border-slate-800 flex gap-2 flex-wrap items-center">
                      <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1 shrink-0"><Zap className="w-3 h-3 text-[#00E676]" /> Quick Reply:</span>
                      {quickReplies.map(qr => (
                        <button
                          key={qr.id}
                          onClick={() => handleApplyQuickReply(qr.message)}
                          className="px-3 py-1 bg-[#202c33] hover:bg-slate-700 text-[#00E676] rounded-xl text-xs whitespace-nowrap border border-slate-700 transition-colors"
                        >
                          {qr.shortcut} - {qr.title}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Chat Input */}
                  <form onSubmit={handleSendMessage} className="bg-[#202c33] p-3 border-t border-slate-700 flex items-center gap-2">
                    <input
                      type="file"
                      ref={fileInputAdminRef}
                      onChange={handleAdminMediaUpload}
                      accept="image/*,video/*"
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputAdminRef.current?.click()}
                      disabled={isUploadingAdminMedia}
                      className="p-3 bg-[#111b21] hover:bg-slate-700 text-slate-300 hover:text-[#00E676] rounded-xl border border-slate-700 transition-colors shrink-0"
                      title="Kirim Foto / Video (Dikompres)"
                    >
                      {isUploadingAdminMedia ? <RefreshCw className="w-4 h-4 animate-spin text-[#00E676]" /> : <Paperclip className="w-4 h-4" />}
                    </button>
                    <input
                      type="text"
                      value={chatInput}
                      onChange={e => setChatInput(e.target.value)}
                      placeholder="Ketik pesan WhatsApp ke customer..."
                      className="flex-1 px-4 py-3 bg-[#111b21] border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-[#00E676]"
                    />
                    <button type="submit" className="px-5 py-3 bg-[#00E676] hover:bg-[#00c853] text-[#111b21] font-bold rounded-xl text-xs shadow-lg flex items-center gap-2">
                      <Send className="w-4 h-4" /> Kirim
                    </button>
                  </form>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-slate-500 text-xs">Pilih percakapan di panel kiri.</div>
              )}
            </div>

            {/* Right Pane: Credentials & Order Details */}
            {showRightSidebar && (
              <div className="w-80 bg-[#111b21] border-l border-slate-800 p-4 overflow-y-auto space-y-4 shrink-0">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Kredensial & Detail Order</h3>
              {activeOrder ? (
                <div className="space-y-4 text-xs">
                  <div className="bg-[#202c33] p-3.5 rounded-xl border border-slate-700 space-y-2">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase">Customer</span>
                      <span className="font-bold text-slate-100">{activeOrder.customer_name}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase">No WhatsApp</span>
                      <span className="font-bold text-[#00E676]">{activeOrder.customer_phone}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase">Game & Paket</span>
                      <span className="font-bold text-slate-100">{activeOrder.game_name} - {activeOrder.package_name}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase">Harga</span>
                      <span className="font-bold text-emerald-400">Rp {(activeOrder?.price ?? 0)?.toLocaleString?.('id-ID')}</span>
                    </div>

                    <div className="pt-2 border-t border-slate-700/60">
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Nomor Cloud Joki</span>
                      <div className="flex items-center justify-between mt-1">
                        <span className="font-extrabold text-sky-300 font-mono bg-sky-950/60 border border-sky-500/40 px-2.5 py-1 rounded-lg text-xs flex items-center gap-1 shadow">
                          ☁️ {activeOrder.cloud_number || 'Belum diatur'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const val = prompt('Edit Nomor Cloud untuk Order #' + activeOrder.id, activeOrder.cloud_number || '');
                            if (val !== null) {
                              updateOrder({ ...activeOrder, cloud_number: val.trim() });
                            }
                          }}
                          className="text-[11px] bg-[#111b21] hover:bg-slate-700 text-[#00E676] px-2.5 py-1 rounded-lg font-bold border border-slate-700 transition-colors"
                        >
                          + Edit Cloud
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#202c33] p-3.5 rounded-xl border border-slate-700 space-y-2">
                    <h4 className="font-bold text-[#00E676] uppercase text-[10px]">Kredensial Akun Game</h4>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Username / Email</span>
                      <span className="font-mono text-slate-100 bg-[#111b21] p-1.5 rounded block mt-0.5">{activeOrder.game_username}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Password</span>
                      <span className="font-mono text-slate-100 bg-[#111b21] p-1.5 rounded block mt-0.5">{activeOrder.game_password || '••••••••'}</span>
                    </div>
                    {activeOrder.note && (
                      <div>
                        <span className="text-slate-400 block text-[10px]">Catatan</span>
                        <span className="text-amber-300 italic">{activeOrder.note}</span>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Tidak ada order dipilih.</p>
              )}
            </div>
          )}
          </div>
        )}

        {activeMenu === 'pos' && (
          <div className="flex-1 p-6 overflow-y-auto max-w-2xl mx-auto space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-100 mb-1 flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-[#00E676]" /> POS Catat Order & Registrasi Customer
              </h2>
              <p className="text-xs text-slate-400">
                Catat orderan joki baru atau pilih pelanggan lama. Semua akun baru otomatis mendapat format ID <span className="text-[#00E676] font-mono font-bold">Cust-XXXX</span> (mulai 3000) dan tersinkron ke database.
              </p>
            </div>

            <form onSubmit={handlePosSubmit} className="bg-[#111b21] border border-slate-800 p-6 rounded-2xl space-y-4 shadow-xl text-xs">
              
              {/* Customer Type Selector */}
              <div>
                <label className="block font-bold text-slate-200 mb-2">Pilih Jenis Pelanggan</label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-[#202c33] border border-slate-700 rounded-xl font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setPosCustType('NEW');
                      setPosCustomerName(getNextCustCode());
                      setPosCustomerPhone('');
                    }}
                    className={`py-2 px-3 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 ${
                      posCustType === 'NEW'
                        ? 'bg-[#00E676] text-[#111b21] shadow font-black'
                        : 'text-slate-300 hover:text-slate-100'
                    }`}
                  >
                    <span>+ Pelanggan Baru</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPosCustType('EXISTING')}
                    className={`py-2 px-3 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 ${
                      posCustType === 'EXISTING'
                        ? 'bg-[#00E676] text-[#111b21] shadow font-black'
                        : 'text-slate-300 hover:text-slate-100'
                    }`}
                  >
                    <span>Pelanggan Lama</span>
                  </button>
                </div>
              </div>

              {/* Pelanggan Lama Selector */}
              {posCustType === 'EXISTING' ? (
                <div className="p-3.5 bg-[#202c33]/80 border border-slate-700 rounded-xl space-y-2.5">
                  <label className="block font-bold text-slate-200">Pilih / Cari Akun Customer Terdaftar</label>
                  
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Cari nama, WA, atau Cust-XXXX..."
                      value={posCustSearch}
                      onChange={e => setPosCustSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-[#111b21] border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-none focus:border-[#00E676]"
                    />
                  </div>

                  <select
                    value={selectedExistingCustId}
                    onChange={e => {
                      const uid = e.target.value;
                      setSelectedExistingCustId(uid);
                      const u = users.find(usr => usr.id === uid);
                      if (u) {
                        setPosCustomerName(u.name);
                        setPosCustomerPhone(u.phone || '');
                      }
                    }}
                    required={posCustType === 'EXISTING'}
                    className="w-full p-2.5 bg-[#111b21] border border-slate-700 rounded-xl text-slate-100 font-semibold text-xs"
                  >
                    <option value="">-- Pilih Pelanggan ({users.filter(u => u.role === 'CUSTOMER').length} Terdaftar) --</option>
                    {users
                      .filter(u => u.role === 'CUSTOMER')
                      .filter(c => {
                        if (!posCustSearch.trim()) return true;
                        const q = (posCustSearch || '')?.toLowerCase?.();
                        return (c.name || '')?.toLowerCase?.().includes(q) || (c.phone && c.phone.includes(q)) || (c.username || '')?.toLowerCase?.().includes(q);
                      })
                      .map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name} - WA: {c.phone || '-'} (@{c.username})
                        </option>
                      ))}
                  </select>
                  {posCustomerName && (
                    <div className="text-[11px] text-[#00E676] font-semibold pt-0.5 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Terpilih: <span className="font-bold">{posCustomerName}</span> (WA: {posCustomerPhone})
                    </div>
                  )}
                </div>
              ) : (
                /* Pelanggan Baru Fields & Registrasi Akun */
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-300 mb-1">
                        Nama Customer <span className="text-slate-500 font-normal">(Otomatis Cust-{custCounter})</span>
                      </label>
                      <input
                        type="text"
                        required={posCustType === 'NEW'}
                        value={posCustomerName}
                        onChange={e => setPosCustomerName(e.target.value)}
                        placeholder={`Misal: Cust-${custCounter} - Budi`}
                        className="w-full px-4 py-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100 font-semibold"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-300 mb-1">No WhatsApp Customer</label>
                      <input
                        type="tel"
                        required={posCustType === 'NEW'}
                        value={posCustomerPhone}
                        onChange={e => setPosCustomerPhone(e.target.value)}
                        placeholder="Contoh: 081234567890"
                        className="w-full px-4 py-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                      />
                    </div>
                  </div>

                  {/* Account Creation Box */}
                  <div className="p-3.5 bg-[#202c33]/70 border border-[#00E676]/30 rounded-xl space-y-2">
                    <label className="flex items-center gap-2 text-slate-200 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={posCreateAccount}
                        onChange={e => setPosCreateAccount(e.target.checked)}
                        className="w-4 h-4 accent-[#00E676] rounded cursor-pointer"
                      />
                      <span className="text-xs text-[#00E676]">Daftarkan Akun Login Web Ini (Singkron ke Database)</span>
                    </label>
                    <p className="text-[11px] text-slate-400 pl-6">
                      Bisa langsung dipakai login oleh customer untuk cek progres joki & riwayat order.
                    </p>

                    {posCreateAccount && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 pl-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">Username Login Web</label>
                          <input
                            type="text"
                            required={posCreateAccount}
                            value={posUsername}
                            onChange={e => setPosUsername(e.target.value)}
                            placeholder={`cust_${custCounter}`}
                            className="w-full px-3 py-2 bg-[#111b21] border border-slate-700 rounded-lg text-slate-100 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">Password Login Web</label>
                          <input
                            type="text"
                            required={posCreateAccount}
                            value={posPassword}
                            onChange={e => setPosPassword(e.target.value)}
                            placeholder="Password (misal: 123456)"
                            className="w-full px-3 py-2 bg-[#111b21] border border-slate-700 rounded-lg text-slate-100 text-xs font-mono"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Pilih Paket Joki</label>
                <select
                  value={posSelectedItemId}
                  onChange={e => setPosSelectedItemId(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100 font-semibold"
                >
                  {items.map(i => (
                    <option key={i.id} value={i.id}>{(i?.game_name || '')} - {(i?.package_name || '')} (Rp {(i?.price ?? 0)?.toLocaleString?.('id-ID')})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">User/Email Game</label>
                  <input
                    type="text"
                    required
                    value={posGameUsername}
                    onChange={e => setPosGameUsername(e.target.value)}
                    placeholder="Username/Email Game"
                    className="w-full px-3 py-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Pass Akun Game</label>
                  <input
                    type="text"
                    required
                    value={posGamePassword}
                    onChange={e => setPosGamePassword(e.target.value)}
                    placeholder="Password Game"
                    className="w-full px-3 py-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Nomor Cloud (Joki Cloud)</label>
                  <input
                    type="text"
                    value={posCloudNumber}
                    onChange={e => setPosCloudNumber(e.target.value)}
                    placeholder="Contoh: Cloud 01 / Cloud 05"
                    className="w-full px-4 py-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Catatan Tambahan</label>
                  <input
                    type="text"
                    value={posNote}
                    onChange={e => setPosNote(e.target.value)}
                    placeholder="Catatan pengerjaan"
                    className="w-full px-4 py-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 bg-[#00E676] hover:bg-[#00c853] text-[#111b21] font-black text-sm rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5" /> Catat Order & Daftarkan Customer
              </button>
            </form>
          </div>
        )}

        {activeMenu === 'orders' && (
          <div className="flex-1 p-6 overflow-y-auto space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-lg font-bold text-slate-100">Database Seluruh Orderan Joki</h2>
                <p className="text-xs text-slate-400">Kelola, ubah status, edit, atau hapus data order.</p>
              </div>
              <button
                onClick={() => {
                  setEditingOrder({
                    id: 'ord-' + Date.now(),
                    customer_id: 'cust-manual',
                    customer_name: getNextCustCode(),
                    customer_phone: '',
                    game_name: 'Mobile Legends',
                    package_name: 'Epic to Legend',
                    price: 50000,
                    status: 'BOOKING',
                    game_username: '',
                    game_password: '',
                    login_method: 'Moonton',
                    created: new Date().toISOString(),
                    updated: new Date().toISOString()
                  });
                  setShowOrderModal(true);
                }}
                className="px-4 py-2 bg-[#00E676] text-[#111b21] font-bold rounded-xl text-xs shadow-lg"
              >
                + Tambah Order Baru
              </button>
            </div>

            <div className="bg-[#111b21] rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#202c33] text-slate-300 border-b border-slate-700">
                  <tr>
                    <th className="p-3.5">ID Order</th>
                    <th className="p-3.5">Cloud #</th>
                    <th className="p-3.5">Customer</th>
                    <th className="p-3.5">Game & Paket</th>
                    <th className="p-3.5">Harga</th>
                    <th className="p-3.5">Bukti Bayar</th>
                    <th className="p-3.5">Status (Admin Only)</th>
                    <th className="p-3.5">Worker</th>
                    <th className="p-3.5">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {orders.map(ord => (
                    <tr key={ord.id} className="hover:bg-[#202c33]/40">
                      <td className="p-3.5 font-mono text-[#00E676]">#{ord.id}</td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 bg-sky-950/80 text-sky-300 border border-sky-500/40 rounded-lg text-[11px] font-mono font-extrabold flex items-center gap-1 shadow">
                            ☁️ {ord.cloud_number || 'No Cloud'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const val = prompt('Ubah Nomor Cloud untuk Order #' + ord.id, ord.cloud_number || '');
                              if (val !== null) {
                                updateOrder({ ...ord, cloud_number: val.trim() });
                              }
                            }}
                            className="text-[10px] text-slate-400 hover:text-[#00E676] underline font-semibold"
                            title="Edit Cloud Number"
                          >
                            Edit
                          </button>
                        </div>
                      </td>
                      <td className="p-3.5 font-semibold text-slate-100">{ord.customer_name}</td>
                      <td className="p-3.5 text-slate-300">{ord.game_name} - {ord.package_name}</td>
                      <td className="p-3.5 font-bold text-emerald-400">Rp {(ord?.price ?? 0)?.toLocaleString?.('id-ID')}</td>
                      <td className="p-3.5">
                        {ord.payment_proof ? (
                          <button
                            onClick={() => setViewingProofOrder(ord)}
                            className="px-2.5 py-1 bg-[#005C4B]/40 hover:bg-[#005C4B] text-[#00E676] rounded border border-[#00E676]/40 flex items-center gap-1 text-[11px] font-bold shadow"
                          >
                            <FileText className="w-3.5 h-3.5" /> Cek Bukti
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-500 italic">Tanpa Foto</span>
                        )}
                      </td>
                      <td className="p-3.5">
                        {isAdmin ? (
                          <select
                            value={ord.status}
                            onChange={e => updateOrderStatus(ord.id, e.target.value as OrderStatus)}
                            className="bg-[#202c33] border border-slate-700 text-xs text-[#00E676] rounded-xl px-3 py-2 font-bold shadow"
                          >
                            <option value="BOOKING">⏳ BOOKING</option>
                            <option value="ANTRIAN_LOGIN">🕒 ANTRIAN LOGIN</option>
                            <option value="PROSES_WORKER">⚡ PROSES WORKER</option>
                            <option value="BUTUH_LOGIN_ULANG">⚠️ BUTUH LOGIN ULANG</option>
                            <option value="SELESAI">✓ SELESAI</option>
                            <option value="BATAL">✕ BATAL</option>
                          </select>
                        ) : (
                          renderStatusBadge(ord.status)
                        )}
                      </td>
                      <td className="p-3.5 text-slate-300">{ord.worker_name || '-'}</td>
                      <td className="p-3.5 flex gap-2">
                        <button
                          onClick={() => {
                            setEditingOrder(ord);
                            setShowOrderModal(true);
                          }}
                          className="px-2.5 py-1 bg-[#202c33] text-amber-400 rounded hover:bg-slate-700"
                        >
                          Edit
                        </button>
                        {isAdmin && (
                          <button
                            onClick={() => {
                              if (confirm('Hapus order ini?')) deleteOrder(ord.id);
                            }}
                            className="px-2.5 py-1 bg-red-950/50 text-red-400 rounded hover:bg-red-900"
                          >
                            Hapus
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeMenu === 'history' && (
          <div className="flex-1 p-6 overflow-y-auto space-y-4">
            <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
              <History className="w-5 h-5 text-[#00E676]" /> Panel Riwayat Orderan Toko
            </h2>

            {/* Filter Bar */}
            <div className="bg-[#111b21] border border-slate-800 p-3.5 rounded-2xl shadow-md flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 bg-[#202c33] p-1 rounded-xl border border-slate-700 text-xs font-bold">
                <button
                  onClick={() => setHistoryFilterMode('ALL')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${historyFilterMode === 'ALL' ? 'bg-[#00E676] text-[#111b21] shadow font-black' : 'text-slate-300 hover:text-slate-100'}`}
                >
                  Semua Waktu
                </button>
                <button
                  onClick={() => setHistoryFilterMode('DAILY')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${historyFilterMode === 'DAILY' ? 'bg-[#00E676] text-[#111b21] shadow font-black' : 'text-slate-300 hover:text-slate-100'}`}
                >
                  Hari Ini ({todayStr})
                </button>
                <button
                  onClick={() => setHistoryFilterMode('CUSTOM_DATE')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${historyFilterMode === 'CUSTOM_DATE' ? 'bg-[#00E676] text-[#111b21] shadow font-black' : 'text-slate-300 hover:text-slate-100'}`}
                >
                  Pilih Tanggal
                </button>
              </div>

              {historyFilterMode === 'CUSTOM_DATE' && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 font-semibold">Pilih Tanggal:</span>
                  <input
                    type="date"
                    value={historyCustomDate}
                    onChange={e => setHistoryCustomDate(e.target.value)}
                    className="px-3 py-1.5 bg-[#202c33] border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-[#00E676]"
                  />
                </div>
              )}

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-semibold">Filter Status:</span>
                <select
                  value={historyStatusFilter}
                  onChange={e => setHistoryStatusFilter(e.target.value as any)}
                  className="px-3 py-1.5 bg-[#202c33] border border-slate-700 rounded-xl text-xs text-slate-100 font-bold"
                >
                  <option value="ALL">Semua Status Order</option>
                  <option value="SELESAI">Selesai</option>
                  <option value="PROSES">Dalam Proses Worker</option>
                  <option value="BATAL">Batal</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#111b21] border border-slate-800 p-5 rounded-2xl shadow-xl">
                <span className="text-xs text-slate-400 uppercase font-semibold">Total Order Terfilter</span>
                <div className="text-2xl font-black text-[#00E676] mt-1">
                  {filteredHistoryOrders.length} Order
                </div>
              </div>
              <div className="bg-[#111b21] border border-slate-800 p-5 rounded-2xl shadow-xl">
                <span className="text-xs text-slate-400 uppercase font-semibold">Total Nilai Transaksi</span>
                <div className="text-2xl font-black text-emerald-400 mt-1">
                  Rp {(filteredHistoryOrders?.reduce((acc, o) => acc + (o?.price ?? 0), 0) ?? 0)?.toLocaleString?.('id-ID')}
                </div>
              </div>
            </div>

            <div className="bg-[#111b21] rounded-2xl border border-slate-800 overflow-hidden shadow-xl mt-4">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#202c33] text-slate-300 border-b border-slate-700">
                  <tr>
                    <th className="p-3.5">ID Order</th>
                    <th className="p-3.5">Customer</th>
                    <th className="p-3.5">Game & Paket</th>
                    <th className="p-3.5">Harga</th>
                    <th className="p-3.5">Bukti Bayar</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filteredHistoryOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-500 italic">
                        Tidak ada riwayat orderan untuk filter yang dipilih.
                      </td>
                    </tr>
                  ) : (
                    filteredHistoryOrders.map(ord => (
                      <tr key={ord.id} className="hover:bg-[#202c33]/40">
                        <td className="p-3.5 font-mono text-[#00E676]">#{ord.id}</td>
                        <td className="p-3.5 font-semibold text-slate-100">{ord.customer_name}</td>
                        <td className="p-3.5 text-slate-300">{ord.game_name} - {ord.package_name}</td>
                        <td className="p-3.5 font-bold text-emerald-400">Rp {(ord?.price ?? 0)?.toLocaleString?.('id-ID')}</td>
                        <td className="p-3.5">
                          {ord.payment_proof ? (
                            <button
                              onClick={() => setViewingProofOrder(ord)}
                              className="px-2 py-1 bg-[#202c33] hover:bg-slate-700 text-[#00E676] rounded border border-slate-700 flex items-center gap-1 text-[11px] font-bold"
                            >
                              <FileText className="w-3.5 h-3.5" /> Lihat Bukti
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-500 italic">Tidak ada</span>
                          )}
                        </td>
                        <td className="p-3.5">
                          {renderStatusBadge(ord.status)}
                        </td>
                        <td className="p-3.5 text-slate-400">{(ord?.created || ord?.updated ? new Date(ord.created || ord.updated)?.toLocaleString?.('id-ID') : '-')}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeMenu === 'customers' && (
          <div className="flex-1 p-6 overflow-y-auto space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                  <User className="w-5 h-5 text-[#00E676]" /> Kelola Customer & Paket Joki
                </h2>
                <p className="text-xs text-slate-400">Semua customer terdaftar dengan nama format Cust-XXXX. Anda dapat mengedit paket joki masing-masing customer di sini.</p>
              </div>
              <button
                onClick={() => {
                  setEditingCust({
                    id: 'cust-' + Date.now(),
                    username: '',
                    name: `Cust-${custCounter} - `,
                    email: '',
                    phone: '',
                    role: 'CUSTOMER',
                    created: new Date().toISOString()
                  });
                  setShowCustModal(true);
                }}
                className="px-4 py-2 bg-[#00E676] text-[#111b21] font-bold rounded-xl text-xs shadow-lg flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Tambah Customer
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {users.filter(u => u.role === 'CUSTOMER').map(u => {
                const custOrders = orders.filter(o => 
                  o.customer_id === u.id || 
                  (o.customer_name || '')?.toLowerCase?.() === (u.name || '')?.toLowerCase?.() || 
                  (u.phone && o.customer_phone === u.phone)
                );

                const isCustMuted = isUserMuted(u.id) || (u.phone && isUserMuted(u.phone));
                const custMuteSecs = Math.max(getMuteRemainingSeconds(u.id), u.phone ? getMuteRemainingSeconds(u.phone) : 0);

                return (
                  <div key={u.id} className="bg-[#111b21] border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="w-10 h-10 rounded-full bg-[#00E676]/20 text-[#00E676] font-extrabold flex items-center justify-center border border-[#00E676]/30">
                          {String(u?.name || 'U')?.charAt?.(0)?.toUpperCase?.()}
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => {
                              setEditingCust(u);
                              setShowCustModal(true);
                            }}
                            className="p-1.5 bg-[#202c33] text-amber-400 rounded-lg hover:bg-slate-700"
                            title="Edit Data Akun Customer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {isAdmin && (
                            <button
                              onClick={() => {
                                if (confirm(`Hapus customer ${u.name}?`)) deleteUser(u.id);
                              }}
                              className="p-1.5 bg-red-950/50 text-red-400 rounded-lg hover:bg-red-900"
                              title="Hapus Customer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-slate-100">{u.name}</h3>
                        <p className="text-xs text-[#00E676] font-mono">@{u.username}</p>
                      </div>

                      {/* Anti-Spam Mute Status Controls */}
                      {isCustMuted ? (
                        <div className="p-2.5 bg-rose-950/70 border border-rose-500/50 rounded-xl flex items-center justify-between text-xs shadow-md">
                          <div className="flex items-center gap-1.5 text-rose-300 font-extrabold text-[11px]">
                            <AlertCircle className="w-3.5 h-3.5 text-rose-400 animate-pulse shrink-0" />
                            <span>🚫 Muted ({formatCountdown(custMuteSecs)})</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              unmuteUser(u.id);
                              if (u.phone) unmuteUser(u.phone);
                            }}
                            className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white font-bold text-[10px] rounded-lg shadow transition-colors"
                          >
                            Unmute
                          </button>
                        </div>
                      ) : (
                        <div className="p-2 bg-[#202c33]/40 border border-slate-800 rounded-xl flex items-center justify-between text-xs">
                          <span className="text-emerald-400 font-semibold text-[11px] flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#00E676]" /> Status Chat Normal
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              muteUser(u.id, 15);
                              if (u.phone) muteUser(u.phone, 15);
                            }}
                            className="px-2 py-0.5 bg-slate-800 hover:bg-rose-950 text-slate-300 hover:text-rose-300 border border-slate-700 hover:border-rose-700 font-bold text-[10px] rounded-lg transition-colors"
                            title="Mute Customer ini selama 15 menit"
                          >
                            Mute 15m
                          </button>
                        </div>
                      )}

                      <div className="text-xs text-slate-300 space-y-0.5 bg-[#202c33]/50 p-2.5 rounded-xl border border-slate-800">
                        <div><span className="text-slate-500">WA:</span> {u.phone || '-'}</div>
                        <div><span className="text-slate-500">Email:</span> {u.email}</div>
                      </div>

                      {/* Section Paket Joki Customer */}
                      <div className="pt-2 border-t border-slate-800/80 space-y-2">
                        <div className="flex justify-between items-center text-[11px] font-bold text-slate-300">
                          <span className="flex items-center gap-1 text-[#00E676]">
                            <Gamepad2 className="w-3.5 h-3.5" /> Paket Joki Customer ({custOrders.length})
                          </span>
                        </div>

                        {custOrders.length > 0 ? (
                          <div className="space-y-2">
                            {custOrders.map(ord => (
                              <div key={ord.id} className="p-2.5 bg-[#202c33] border border-slate-700/80 rounded-xl space-y-1.5">
                                <div className="flex justify-between items-start">
                                  <div>
                                    <div className="font-bold text-slate-100 text-xs">{ord.game_name}</div>
                                    <div className="text-[11px] text-slate-400">{ord.package_name}</div>
                                  </div>
                                  <span className="px-2 py-0.5 bg-[#00E676]/20 text-[#00E676] text-[10px] font-bold rounded">
                                    {ord.status}
                                  </span>
                                </div>

                                <div className="flex justify-between items-center pt-1 border-t border-slate-800">
                                  <span className="text-xs font-bold text-emerald-400">Rp {(ord?.price ?? 0)?.toLocaleString?.('id-ID')}</span>
                                  <button
                                    onClick={() => {
                                      setEditingJokiOrder(ord);
                                      setShowEditJokiModal(true);
                                    }}
                                    className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-lg text-[11px] font-bold flex items-center gap-1 shadow"
                                  >
                                    <Edit2 className="w-3 h-3" /> Edit Paket Joki
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="p-3 bg-[#202c33]/40 border border-slate-800 rounded-xl text-center space-y-2">
                            <span className="text-[11px] text-slate-500 italic block">Belum ada paket joki terdaftar</span>
                            <button
                              onClick={() => {
                                setEditingJokiOrder({
                                  id: 'ord-' + Date.now(),
                                  customer_id: u.id,
                                  customer_name: u.name,
                                  customer_phone: u.phone || '',
                                  game_name: 'Mobile Legends',
                                  package_name: 'Epic to Legend (Per Star)',
                                  price: 30000,
                                  status: 'PROSES_WORKER',
                                  game_username: '',
                                  game_password: '',
                                  login_method: 'Moonton',
                                  created: new Date().toISOString(),
                                  updated: new Date().toISOString()
                                });
                                setShowEditJokiModal(true);
                              }}
                              className="w-full py-1.5 bg-[#202c33] hover:bg-slate-700 text-[#00E676] border border-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1"
                            >
                              <Plus className="w-3.5 h-3.5" /> + Buat / Edit Paket Joki
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-800 flex justify-end">
                      <button
                        onClick={() => {
                          setSelectedOrderId('direct-' + u.id);
                          setActiveMenu('chat');
                        }}
                        className="w-full py-2 bg-[#005C4B] hover:bg-[#004d40] text-white font-bold rounded-xl flex items-center justify-center gap-1.5 shadow"
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> Chat Langsung
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeMenu === 'staff' && (
          <div className="flex-1 p-6 overflow-y-auto space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-lg font-bold text-slate-100">Kelola Staf & Worker (Editable)</h2>
                <p className="text-xs text-slate-400">Tambah staf baru, edit role, atau hapus staf.</p>
              </div>
              <button
                onClick={() => {
                  setEditingStaff({
                    id: 'staff-' + Date.now(),
                    username: '',
                    name: '',
                    email: '',
                    phone: '',
                    role: 'WORKER',
                    created: new Date().toISOString()
                  });
                  setShowStaffModal(true);
                }}
                className="px-4 py-2 bg-[#00E676] text-[#111b21] font-bold rounded-xl text-xs shadow-lg"
              >
                + Tambah Staf Baru
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {users.filter(u => u.role === 'ADMIN' || u.role === 'WORKER' || u.role === 'OWNER').map(staf => (
                <div key={staf.id} className="bg-[#111b21] border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-10 h-10 rounded-full bg-blue-500/20 text-blue-400 font-bold flex items-center justify-center">
                      {String(staf?.name || 'S')?.charAt?.(0)}
                    </span>
                    <span className="px-2.5 py-1 bg-[#202c33] text-blue-400 rounded-full text-[10px] font-bold uppercase">{staf.role}</span>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-100">{staf.name}</h3>
                    <p className="text-xs text-slate-400 font-mono">@{staf.username}</p>
                  </div>
                  <div className="pt-2 border-t border-slate-800 text-xs text-slate-300 space-y-1">
                    <div>WhatsApp: {staf.phone || '-'}</div>
                    <div>Email: {staf.email}</div>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={() => {
                        setEditingStaff(staf);
                        setShowStaffModal(true);
                      }}
                      className="flex-1 py-1.5 bg-[#202c33] text-amber-400 rounded-lg text-xs font-semibold hover:bg-slate-700"
                    >
                      Edit Staf
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => {
                          if (confirm(`Hapus staf ${staf.name}?`)) deleteUser(staf.id);
                        }}
                        className="px-3 py-1.5 bg-red-950/50 text-red-400 rounded-lg text-xs hover:bg-red-900"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeMenu === 'items' && (
          <div className="flex-1 p-6 overflow-y-auto space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-lg font-bold text-slate-100">Kelola Katalog Paket Joki (Editable)</h2>
                <p className="text-xs text-slate-400">Tambah, edit, atau hapus paket layanan joki game.</p>
              </div>
              <button
                onClick={() => {
                  setEditingItem({
                    id: 'item-' + Date.now(),
                    game_name: 'Mobile Legends',
                    package_name: '',
                    category: 'Joki Rank',
                    price: 20000,
                    description: '',
                    estimated_time: '1 Hari'
                  });
                  setShowItemModal(true);
                }}
                className="px-4 py-2 bg-[#00E676] text-[#111b21] font-bold rounded-xl text-xs shadow-lg"
              >
                + Tambah Paket Baru
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {items.map(item => (
                <div key={item.id} className={`bg-[#111b21] border rounded-2xl p-5 space-y-3 shadow-xl transition-all ${item.is_closed ? 'border-rose-500/50 bg-rose-950/10' : 'border-slate-800'}`}>
                  <div className="flex justify-between items-center">
                    <span className="px-2.5 py-0.5 bg-[#00E676]/10 text-[#00E676] border border-[#00E676]/30 rounded text-[10px] font-bold uppercase">{item.game_name}</span>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${item.is_closed ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40' : 'bg-emerald-500/20 text-[#00E676] border border-emerald-500/40'}`}>
                        {item.is_closed ? '🔴 TUTUP (TIDAK TERSEDIA)' : '🟢 BUKA (OPEN)'}
                      </span>
                      <span className="text-xs font-mono text-slate-400">{item.estimated_time}</span>
                    </div>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-100">{item.package_name}</h3>
                    <p className="text-xs text-slate-400 mt-1">{item.description}</p>
                  </div>
                  <div className="flex justify-between items-center pt-3 border-t border-slate-800">
                    <span className="text-emerald-400 font-bold text-sm">Rp {(item?.price ?? 0)?.toLocaleString?.('id-ID')}</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={async () => {
                          const updated = { ...item, is_closed: !item.is_closed };
                          await saveItem(updated);
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${item.is_closed ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-rose-600/20 text-rose-300 hover:bg-rose-600 hover:text-white border border-rose-500/40'}`}
                      >
                        {item.is_closed ? 'Buka Order' : 'Tutup Order'}
                      </button>
                      <button
                        onClick={() => {
                          setEditingItem(item);
                          setShowItemModal(true);
                        }}
                        className="px-3 py-1 bg-[#202c33] text-amber-400 rounded-lg text-xs hover:bg-slate-700 font-bold"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteItem(item.id)}
                        className="px-3 py-1 bg-red-950/50 text-red-400 rounded-lg text-xs border border-red-500/30 hover:bg-red-900 font-bold"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeMenu === 'qrs' && isAdmin && (
          <div className="flex-1 p-6 overflow-y-auto space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-lg font-bold text-slate-100">Quick Reply Templates (Admin Only)</h2>
                <p className="text-xs text-slate-400">Template balasan cepat WhatsApp untuk admin.</p>
              </div>
              <button
                onClick={() => {
                  setEditingQr({
                    id: 'qr-' + Date.now(),
                    shortcut: '/s...',
                    title: '',
                    message: ''
                  });
                  setShowQrModal(true);
                }}
                className="px-4 py-2 bg-[#00E676] text-[#111b21] font-bold rounded-xl text-xs shadow-lg"
              >
                + Tambah Quick Reply
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {quickReplies.map(qr => (
                <div key={qr.id} className="bg-[#111b21] border border-slate-800 rounded-2xl p-5 space-y-2 shadow-xl">
                  <div className="flex justify-between items-center">
                    <span className="px-2.5 py-1 bg-[#00E676]/20 text-[#00E676] rounded font-mono text-xs font-bold">{qr.shortcut}</span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setEditingQr(qr);
                          setShowQrModal(true);
                        }}
                        className="p-1 bg-[#202c33] text-amber-400 rounded hover:bg-slate-700 text-xs"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteQuickReply(qr.id)}
                        className="p-1 bg-red-950/50 text-red-400 rounded hover:bg-red-900 text-xs"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                  <h3 className="text-sm font-bold text-slate-100">{qr.title}</h3>
                  <p className="text-xs text-slate-300 bg-[#202c33] p-3 rounded-xl border border-slate-700/60">{qr.message}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeMenu === 'attendance' && (
          <div className="flex-1 p-6 overflow-y-auto space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-slate-100">Absensi Staf & Pekerja Toko</h2>
              <button
                onClick={() => currentUser && checkInStaff(currentUser.id, currentUser.name)}
                className="px-4 py-2 bg-[#00E676] text-[#111b21] font-bold rounded-xl text-xs shadow-lg"
              >
                Absen Masuk (Check-In) Hari Ini
              </button>
            </div>

            <div className="bg-[#111b21] rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#202c33] text-slate-300 border-b border-slate-700">
                  <tr>
                    <th className="p-3.5">Nama Staf</th>
                    <th className="p-3.5">Tanggal</th>
                    <th className="p-3.5">Jam Check-In</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {attendance.map(a => (
                    <tr key={a.id} className="hover:bg-[#202c33]/40">
                      <td className="p-3.5 font-bold text-slate-100">{a.staff_name}</td>
                      <td className="p-3.5 text-slate-300">{a.date}</td>
                      <td className="p-3.5 text-emerald-400 font-semibold">{a.check_in}</td>
                      <td className="p-3.5">
                        <span className="px-2 py-0.5 bg-emerald-500/20 text-[#00E676] rounded font-bold">{a.status}</span>
                      </td>
                      <td className="p-3.5 text-slate-400">{a.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeMenu === 'finance' && (() => {
          const todayStr = new Date().toISOString().split('T')[0];
          const currentMonthStr = todayStr.substring(0, 7);

          const filteredFinance = finance.filter(f => {
            const fDate = f.date || todayStr;
            if (financeFilterMode === 'DAILY') {
              return fDate === todayStr;
            }
            if (financeFilterMode === 'MONTHLY') {
              return fDate.startsWith(currentMonthStr);
            }
            if (financeFilterMode === 'CUSTOM_DATE') {
              return fDate === financeCustomDate;
            }
            return true; // 'ALL'
          });

          const totalInc = filteredFinance.filter(f => f.type !== 'EXPENSE').reduce((acc, f) => acc + f.amount, 0);
          const totalExp = filteredFinance.filter(f => f.type === 'EXPENSE').reduce((acc, f) => acc + f.amount, 0);
          const netProfit = totalInc - totalExp;

          const handleSaveFinance = (e: React.FormEvent) => {
            e.preventDefault();
            const amt = parseFloat(finAmount);
            if (isNaN(amt) || amt <= 0) {
              alert('Jumlah nominal harus berupa angka lebih dari 0.');
              return;
            }
            addFinanceRecord({
              type: finType,
              category: finCategory || 'Umum',
              amount: amt,
              description: finDesc || (finType === 'INCOME' ? 'Pemasukan Manual' : 'Pengeluaran Toko'),
              date: finDate || todayStr,
              created_by: currentUser?.name || 'Admin'
            });
            setShowFinanceModal(false);
            setFinAmount('');
            setFinDesc('');
          };

          return (
            <div className="flex-1 p-6 overflow-y-auto space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black text-slate-100 flex items-center gap-2">
                    <DollarSign className="w-6 h-6 text-[#00E676]" />
                    Laporan Keuangan Toko
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">Filter dan pantau pendapatan, pengeluaran, serta laba bersih toko secara realtime.</p>
                </div>
                <button
                  onClick={() => setShowFinanceModal(true)}
                  className="px-4 py-2.5 bg-[#00E676] hover:bg-[#00c853] text-[#111b21] font-extrabold text-xs rounded-xl shadow-lg flex items-center gap-1.5 transition-all"
                >
                  <Plus className="w-4 h-4" /> Catat Transaksi Manual
                </button>
              </div>

              {/* Filter Controls Bar */}
              <div className="bg-[#111b21] border border-slate-800 p-3.5 rounded-2xl shadow-md flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 bg-[#202c33] p-1 rounded-xl border border-slate-700 text-xs font-bold">
                  <button
                    onClick={() => setFinanceFilterMode('ALL')}
                    className={`px-3 py-1.5 rounded-lg transition-all ${financeFilterMode === 'ALL' ? 'bg-[#00E676] text-[#111b21] shadow font-black' : 'text-slate-300 hover:text-slate-100'}`}
                  >
                    Semua Waktu
                  </button>
                  <button
                    onClick={() => setFinanceFilterMode('DAILY')}
                    className={`px-3 py-1.5 rounded-lg transition-all ${financeFilterMode === 'DAILY' ? 'bg-[#00E676] text-[#111b21] shadow font-black' : 'text-slate-300 hover:text-slate-100'}`}
                  >
                    Hari Ini ({todayStr})
                  </button>
                  <button
                    onClick={() => setFinanceFilterMode('MONTHLY')}
                    className={`px-3 py-1.5 rounded-lg transition-all ${financeFilterMode === 'MONTHLY' ? 'bg-[#00E676] text-[#111b21] shadow font-black' : 'text-slate-300 hover:text-slate-100'}`}
                  >
                    Bulan Ini ({currentMonthStr})
                  </button>
                  <button
                    onClick={() => setFinanceFilterMode('CUSTOM_DATE')}
                    className={`px-3 py-1.5 rounded-lg transition-all ${financeFilterMode === 'CUSTOM_DATE' ? 'bg-[#00E676] text-[#111b21] shadow font-black' : 'text-slate-300 hover:text-slate-100'}`}
                  >
                    Pilih Tanggal
                  </button>
                </div>

                {financeFilterMode === 'CUSTOM_DATE' && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400 font-semibold">Pilih Tanggal:</span>
                    <input
                      type="date"
                      value={financeCustomDate}
                      onChange={e => setFinanceCustomDate(e.target.value)}
                      className="px-3 py-1.5 bg-[#202c33] border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-[#00E676]"
                    />
                  </div>
                )}
              </div>

              {/* Dynamic Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#111b21] border border-emerald-500/30 p-5 rounded-2xl shadow-xl">
                  <span className="text-xs text-emerald-400 uppercase font-bold tracking-wider">Total Pemasukan</span>
                  <div className="text-2xl font-black text-[#00E676] mt-1">
                    Rp {(totalInc ?? 0)?.toLocaleString?.('id-ID')}
                  </div>
                </div>

                <div className="bg-[#111b21] border border-red-500/30 p-5 rounded-2xl shadow-xl">
                  <span className="text-xs text-red-400 uppercase font-bold tracking-wider">Total Pengeluaran</span>
                  <div className="text-2xl font-black text-red-400 mt-1">
                    Rp {(totalExp ?? 0)?.toLocaleString?.('id-ID')}
                  </div>
                </div>

                <div className="bg-[#111b21] border border-blue-500/30 p-5 rounded-2xl shadow-xl">
                  <span className="text-xs text-blue-400 uppercase font-bold tracking-wider">Laba Bersih Toko</span>
                  <div className={`text-2xl font-black mt-1 ${netProfit >= 0 ? 'text-blue-400' : 'text-rose-400'}`}>
                    Rp {(netProfit ?? 0)?.toLocaleString?.('id-ID')}
                  </div>
                </div>

                <div className="bg-[#111b21] border border-slate-800 p-5 rounded-2xl shadow-xl">
                  <span className="text-xs text-slate-400 uppercase font-bold tracking-wider">Total Transaksi</span>
                  <div className="text-2xl font-black text-amber-400 mt-1">
                    {filteredFinance.length} Record
                  </div>
                </div>
              </div>

              {/* Finance Data Table */}
              <div className="bg-[#111b21] rounded-2xl border border-slate-800 overflow-hidden shadow-xl mt-2">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#202c33] text-slate-300 border-b border-slate-700">
                    <tr>
                      <th className="p-3.5">Tanggal</th>
                      <th className="p-3.5">Tipe</th>
                      <th className="p-3.5">Kategori</th>
                      <th className="p-3.5">Deskripsi</th>
                      <th className="p-3.5">Jumlah (Rp)</th>
                      <th className="p-3.5">Pencatat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {filteredFinance.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-slate-500 italic">
                          Tidak ada data transaksi keuangan untuk filter yang dipilih.
                        </td>
                      </tr>
                    ) : (
                      filteredFinance.map(f => (
                        <tr key={f.id} className="hover:bg-[#202c33]/40">
                          <td className="p-3.5 text-slate-300 font-mono">{f.date}</td>
                          <td className="p-3.5">
                            <span className={`px-2 py-0.5 rounded font-extrabold text-[10px] ${f.type === 'EXPENSE' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-emerald-500/20 text-[#00E676] border border-emerald-500/30'}`}>
                              {f.type === 'EXPENSE' ? 'PENGELUARAN' : 'PEMASUKAN'}
                            </span>
                          </td>
                          <td className="p-3.5 font-bold text-slate-100">{f.category}</td>
                          <td className="p-3.5 text-slate-300">{f.description}</td>
                          <td className={`p-3.5 font-black text-sm ${f.type === 'EXPENSE' ? 'text-red-400' : 'text-[#00E676]'}`}>
                            {f.type === 'EXPENSE' ? '-' : '+'}Rp {(f?.amount ?? 0)?.toLocaleString?.('id-ID')}
                          </td>
                          <td className="p-3.5 text-slate-400">{f.created_by}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Modal Catat Transaksi Finance */}
              {showFinanceModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                  <div className="bg-[#111b21] border border-slate-700 w-full max-w-md rounded-2xl shadow-2xl p-6 text-slate-100 space-y-4">
                    <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                      <h3 className="text-base font-black text-[#00E676] flex items-center gap-2">
                        <DollarSign className="w-5 h-5" /> Catat Transaksi Keuangan
                      </h3>
                      <button onClick={() => setShowFinanceModal(false)} className="text-slate-400 hover:text-slate-200">
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <form onSubmit={handleSaveFinance} className="space-y-3 text-xs">
                      <div>
                        <label className="block text-slate-300 font-bold mb-1">Jenis Transaksi</label>
                        <div className="grid grid-cols-2 gap-2 p-1 bg-[#202c33] rounded-xl border border-slate-700">
                          <button
                            type="button"
                            onClick={() => setFinType('INCOME')}
                            className={`py-2 text-center rounded-lg font-extrabold ${finType === 'INCOME' ? 'bg-[#00E676] text-[#111b21]' : 'text-slate-400'}`}
                          >
                            + Pemasukan
                          </button>
                          <button
                            type="button"
                            onClick={() => setFinType('EXPENSE')}
                            className={`py-2 text-center rounded-lg font-extrabold ${finType === 'EXPENSE' ? 'bg-red-500 text-white' : 'text-slate-400'}`}
                          >
                            - Pengeluaran
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-slate-300 font-bold mb-1">Tanggal Transaksi</label>
                        <input
                          type="date"
                          required
                          value={finDate}
                          onChange={e => setFinDate(e.target.value)}
                          className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-300 font-bold mb-1">Kategori</label>
                        <input
                          type="text"
                          required
                          value={finCategory}
                          onChange={e => setFinCategory(e.target.value)}
                          placeholder="Contoh: Joki Mobile Legends / Gaji Worker / Operasional"
                          className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-300 font-bold mb-1">Nominal Jumlah (Rp)</label>
                        <input
                          type="number"
                          required
                          value={finAmount}
                          onChange={e => setFinAmount(e.target.value)}
                          placeholder="Contoh: 150000"
                          className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100 font-bold text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-300 font-bold mb-1">Deskripsi / Keterangan</label>
                        <textarea
                          rows={2}
                          value={finDesc}
                          onChange={e => setFinDesc(e.target.value)}
                          placeholder="Keterangan transaksi..."
                          className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                        />
                      </div>

                      <div className="flex gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setShowFinanceModal(false)}
                          className="flex-1 py-3 bg-[#202c33] text-slate-300 font-bold rounded-xl"
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          className="flex-1 py-3 bg-[#00E676] text-[#111b21] font-black rounded-xl shadow-lg"
                        >
                          Simpan Record
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {activeMenu === 'settings' && (
          <div className="flex-1 p-6 overflow-y-auto space-y-6 max-w-4xl">
            <div>
              <h2 className="text-xl font-black text-slate-100 flex items-center gap-2">
                <Settings className="w-6 h-6 text-[#00E676]" />
                Pengaturan Admin & Metode Pembayaran
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Kelola status keaktifan Admin (Online/Offline) dan rekening pembayaran QRIS / DANA yang akan tampil secara dinamis pada UI Customer.
              </p>
            </div>

            {/* 0. Admin Profile / Store Avatar Setting */}
            <div className="bg-[#111b21] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
              <h3 className="text-sm font-bold text-slate-200 flex items-center justify-between">
                <span>Foto Profile Admin / Logo Bar Atas Customer</span>
                <span className="text-xs text-[#00E676] font-semibold">Tampil di Header HP & Customer</span>
              </h3>

              <div className="flex flex-col sm:flex-row items-center gap-4">
                <div className="relative shrink-0">
                  {storeAvatarUrl ? (
                    <img 
                      src={storeAvatarUrl} 
                      alt="Avatar Admin" 
                      className="w-16 h-16 rounded-full object-cover border-2 border-[#00E676] shadow-lg"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-[#005C4B] border-2 border-[#00E676] flex items-center justify-center text-[#00E676] font-black text-xl shadow-lg">
                      ES
                    </div>
                  )}
                  <span className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-[#111b21] ${adminStatus === 'ONLINE' ? 'bg-[#00E676] animate-pulse' : 'bg-amber-400'}`} />
                </div>

                <div className="flex-1 w-full space-y-2">
                  <input
                    type="text"
                    value={storeAvatarUrl || ''}
                    onChange={e => updatePaymentSettings({ storeAvatarUrl: e.target.value })}
                    placeholder="Masukkan URL Foto Profil Admin..."
                    className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#00E676]"
                  />
                  <label className="block w-full text-center py-2 bg-[#202c33] hover:bg-slate-700 text-slate-200 font-bold rounded-xl text-xs cursor-pointer border border-slate-600 transition-colors">
                    Upload Foto Profil Baru
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async e => {
                        const file = e.target.files?.[0];
                        if (file) {
                          try {
                            const compressed = await compressImage(file, 400, 0.8);
                            updatePaymentSettings({ storeAvatarUrl: compressed });
                          } catch (err) {
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              updatePaymentSettings({ storeAvatarUrl: reader.result as string });
                            };
                            reader.readAsDataURL(file);
                          }
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* 1. Admin Status Toggle */}
            <div className="bg-[#111b21] border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
              <h3 className="text-sm font-bold text-slate-200 flex items-center justify-between">
                <span>Status Keaktifan Admin & Worker</span>
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${adminStatus === 'ONLINE' ? 'bg-emerald-500/20 text-[#00E676] border border-[#00E676]/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'}`}>
                  <span className={`w-2 h-2 rounded-full ${adminStatus === 'ONLINE' ? 'bg-[#00E676] animate-pulse' : 'bg-amber-400'}`} />
                  {adminStatus === 'ONLINE' ? 'ONLINE • SIAP MELAYANI' : 'OFFLINE • BALAS SLOW'}
                </span>
              </h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => updatePaymentSettings({ adminStatus: 'ONLINE' })}
                  className={`p-4 rounded-xl border flex items-center gap-3 transition-all ${adminStatus === 'ONLINE' ? 'bg-[#005C4B]/40 border-[#00E676] text-white shadow-lg' : 'bg-[#202c33]/50 border-slate-700 text-slate-400 hover:text-slate-200'}`}
                >
                  <div className="w-3 h-3 rounded-full bg-[#00E676] shadow-lg shadow-[#00E676]/50" />
                  <div className="text-left">
                    <div className="text-xs font-bold">Set ONLINE</div>
                    <div className="text-[10px] text-slate-300">Indikator hijau menyala di Customer Chat</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => updatePaymentSettings({ adminStatus: 'OFFLINE' })}
                  className={`p-4 rounded-xl border flex items-center gap-3 transition-all ${adminStatus === 'OFFLINE' ? 'bg-amber-950/40 border-amber-500 text-white shadow-lg' : 'bg-[#202c33]/50 border-slate-700 text-slate-400 hover:text-slate-200'}`}
                >
                  <div className="w-3 h-3 rounded-full bg-amber-400 shadow-lg shadow-amber-400/50" />
                  <div className="text-left">
                    <div className="text-xs font-bold">Set OFFLINE</div>
                    <div className="text-[10px] text-slate-300">Notifikasi slow respon di Customer Chat</div>
                  </div>
                </button>
              </div>
            </div>

            {/* 2. QRIS & DANA Payment Settings */}
            <div className="bg-[#111b21] border border-slate-800 rounded-2xl p-5 space-y-5 shadow-xl">
              <h3 className="text-sm font-bold text-slate-200">Konfigurasi Metode Pembayaran Customer</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* QRIS Upload / URL */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-300">1. Gambar Barcode QRIS All Payment</label>
                  <div className="bg-[#202c33] p-3 rounded-2xl border border-slate-700 flex flex-col items-center justify-center space-y-3">
                    <img 
                      src={qrisImageUrl} 
                      alt="QRIS Preview" 
                      className="w-48 h-48 object-contain rounded-xl bg-white p-2 border border-slate-600 shadow-md"
                      onError={(e) => {
                        (e.target as HTMLElement).setAttribute('src', 'https://images.unsplash.com/photo-1628155930542-3c7a64e2c833?auto=format&fit=crop&w=600&q=80');
                      }}
                    />
                    <div className="w-full space-y-2">
                      <input
                        type="text"
                        value={qrisImageUrl}
                        onChange={e => updatePaymentSettings({ qrisImageUrl: e.target.value })}
                        placeholder="Masukkan URL Gambar QRIS..."
                        className="w-full p-2.5 bg-[#111b21] border border-slate-700 rounded-xl text-xs text-slate-100"
                      />
                      <label className="block w-full text-center py-2 bg-[#202c33] hover:bg-slate-700 text-slate-200 font-bold rounded-xl text-xs cursor-pointer border border-slate-600">
                        Upload Foto QRIS dari HP / PC
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={e => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onloadend = () => {
                                updatePaymentSettings({ qrisImageUrl: reader.result as string });
                              };
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* DANA Account Settings */}
                <div className="space-y-4">
                  <label className="block text-xs font-bold text-slate-300">2. Akun E-Wallet DANA</label>
                  <div className="bg-[#202c33] p-4 rounded-2xl border border-slate-700 space-y-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Nomor DANA Admin</label>
                      <input
                        type="text"
                        value={danaNumber}
                        onChange={e => updatePaymentSettings({ danaNumber: e.target.value })}
                        placeholder="Contoh: 0812-3456-7890"
                        className="w-full p-2.5 bg-[#111b21] border border-slate-700 rounded-xl text-xs text-slate-100 font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Nama Pemilik Akun DANA</label>
                      <input
                        type="text"
                        value={danaName}
                        onChange={e => updatePaymentSettings({ danaName: e.target.value })}
                        placeholder="Contoh: ENTONG CHAT OFFICIAL"
                        className="w-full p-2.5 bg-[#111b21] border border-slate-700 rounded-xl text-xs text-slate-100 font-bold"
                      />
                    </div>
                    
                    <div className="p-3 bg-blue-950/40 border border-blue-500/30 rounded-xl text-[11px] text-blue-200">
                      Data ini akan tampil otomatis di checkout customer saat memilih metode pembayaran DANA.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeMenu === 'database-quota' && (
          <div className="flex-1 p-6 overflow-y-auto bg-[#111b21] text-slate-100">
            <div className="max-w-5xl mx-auto space-y-6">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-xl font-black text-slate-100 flex items-center gap-2">
                    <Database className="w-6 h-6 text-[#00E676]" /> Realtime Database & Quota Monitor
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Pantau penggunaan kuota database Firestore, jumlah dokumen, dan status sinkronisasi secara real-time.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-[#00E676] border border-[#00E676]/30 rounded-xl text-xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-[#00E676] animate-ping" />
                    Connected (Firestore Live)
                  </span>
                </div>
              </div>

              {/* Grid Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#1f2c34] p-4 rounded-2xl border border-slate-800 shadow">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-slate-400 font-semibold">Total Orderan</span>
                    <ShoppingBag className="w-4 h-4 text-[#00E676]" />
                  </div>
                  <div className="text-2xl font-black text-slate-100">{orders.length}</div>
                  <div className="text-[10px] text-emerald-400 mt-1">~{Math.round(orders.length * 0.5)} KB payload</div>
                </div>

                <div className="bg-[#1f2c34] p-4 rounded-2xl border border-slate-800 shadow">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-slate-400 font-semibold">Total Pesan Chat</span>
                    <MessageSquare className="w-4 h-4 text-blue-400" />
                  </div>
                  <div className="text-2xl font-black text-slate-100">{chats.length}</div>
                  <div className="text-[10px] text-blue-400 mt-1">Max 200 buffered locally</div>
                </div>

                <div className="bg-[#1f2c34] p-4 rounded-2xl border border-slate-800 shadow">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-slate-400 font-semibold">Total Pelanggan</span>
                    <Users className="w-4 h-4 text-purple-400" />
                  </div>
                  <div className="text-2xl font-black text-slate-100">{users.length}</div>
                  <div className="text-[10px] text-purple-400 mt-1">Terdaftar & tersinkron</div>
                </div>

                <div className="bg-[#1f2c34] p-4 rounded-2xl border border-slate-800 shadow">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-slate-400 font-semibold">Total Katalog Item</span>
                    <Gamepad2 className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="text-2xl font-black text-slate-100">{items.length}</div>
                  <div className="text-[10px] text-amber-400 mt-1">Paket joki aktif</div>
                </div>
              </div>

              {/* Quota Usage Bars */}
              <div className="bg-[#1f2c34] p-5 rounded-2xl border border-slate-800 shadow space-y-4">
                <h3 className="text-sm font-bold text-slate-100">Estimasi Kuota & Kapasitas Firestore Free Tier</h3>
                
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300 font-semibold">Kapasitas Dokumen Database</span>
                      <span className="text-[#00E676] font-bold">{orders.length + chats.length + users.length + items.length} / 50,000 Dokumen</span>
                    </div>
                    <div className="w-full bg-[#111b21] h-2.5 rounded-full overflow-hidden border border-slate-700">
                      <div 
                        className="bg-[#00E676] h-full rounded-full transition-all duration-500" 
                        style={{ width: `${Math.min(100, Math.max(2, ((orders.length + chats.length + users.length + items.length) / 50000) * 100))}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300 font-semibold">Perkiraan Penyimpanan Data (Storage)</span>
                      <span className="text-blue-400 font-bold">~{Math.round((orders.length * 1.5 + chats.length * 0.8 + users.length * 0.5) / 1024 * 100) / 100} MB / 1024 MB (1 GB)</span>
                    </div>
                    <div className="w-full bg-[#111b21] h-2.5 rounded-full overflow-hidden border border-slate-700">
                      <div 
                        className="bg-blue-500 h-full rounded-full transition-all duration-500" 
                        style={{ width: `${Math.min(100, Math.max(1, ((orders.length * 1.5 + chats.length * 0.8) / 1024 / 1024) * 100))}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-800 text-xs">
                  <div className="bg-[#111b21] p-3 rounded-xl border border-slate-800">
                    <span className="text-slate-400 block mb-1">Read Operations / Hari</span>
                    <span className="text-slate-100 font-black text-sm">~{Math.round((chats.length + orders.length) * 12)} / 50,000</span>
                  </div>
                  <div className="bg-[#111b21] p-3 rounded-xl border border-slate-800">
                    <span className="text-slate-400 block mb-1">Write Operations / Hari</span>
                    <span className="text-slate-100 font-black text-sm">~{Math.round(orders.length + chats.length * 0.5)} / 20,000</span>
                  </div>
                  <div className="bg-[#111b21] p-3 rounded-xl border border-slate-800">
                    <span className="text-slate-400 block mb-1">Status Keamanan & Rules</span>
                    <span className="text-emerald-400 font-black text-sm">✓ Secure & Active</span>
                  </div>
                </div>
              </div>

              {/* Maintenance Actions */}
              <div className="bg-[#1f2c34] p-5 rounded-2xl border border-slate-800 shadow space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h4 className="text-sm font-bold text-slate-100">Pemeliharaan & Optimasi Database & Auto Clear Cache</h4>
                    <p className="text-xs text-slate-400 mt-0.5">Optimalkan memori lokal, bersihkan cache chat berlebih, dan reset kuota Firestore.</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => optimizeDatabase()}
                      className="px-4 py-2 bg-[#00E676] hover:bg-[#00c853] text-[#111b21] font-black rounded-xl text-xs transition-colors flex items-center gap-1.5 shadow-lg shadow-[#00E676]/20"
                    >
                      ⚡ Optimasi Total & Vacuum DB
                    </button>
                    <button
                      type="button"
                      onClick={() => resetQuotaExceeded()}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs transition-colors flex items-center gap-1.5"
                    >
                      🔄 Reset Quota & Reconnect
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Hapus seluruh cache chat & order lama di LocalStorage untuk mengosongkan memori?')) {
                          try {
                            localStorage.removeItem('entong_chats');
                            localStorage.removeItem('entong_orders');
                            localStorage.removeItem('firestore_quota_exceeded');
                            alert('Cache lokal berhasil dibersihkan total!');
                            window.location.reload();
                          } catch (e) {
                            alert('Gagal membersihkan cache.');
                          }
                        }
                      }}
                      className="px-4 py-2 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white font-bold rounded-xl text-xs border border-rose-500/40 transition-colors flex items-center gap-1.5"
                    >
                      🧹 Auto Clear Cache (Vacuum)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* ========================================================= */}
      {/* MODALS                                                    */}
      {/* ========================================================= */}

      {/* Item Modal */}
      {showItemModal && editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-[#111b21] border border-slate-700 rounded-2xl p-6 text-slate-100">
            <h3 className="text-base font-bold mb-4">Tambah / Edit Paket Joki</h3>
            <form onSubmit={async e => {
              e.preventDefault();
              if (isItemLoading) return;
              setIsItemLoading(true);
              try {
                await saveItem(editingItem);
                setShowItemModal(false);
                alert('Item berhasil disimpan!');
              } catch (err) {
                 alert('Gagal menyimpan item.');
              } finally {
                setIsItemLoading(false);
              }
            }} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Nama Game</label>
                <input
                  type="text"
                  required
                  value={editingItem.game_name}
                  onChange={e => setEditingItem({ ...editingItem, game_name: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Nama Paket</label>
                <input
                  type="text"
                  required
                  value={editingItem.package_name}
                  onChange={e => setEditingItem({ ...editingItem, package_name: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Harga (Rp)</label>
                <input
                  type="number"
                  required
                  value={editingItem.price}
                  onChange={e => setEditingItem({ ...editingItem, price: Number(e.target.value) })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Estimasi Pengerjaan</label>
                <input
                  type="text"
                  required
                  value={editingItem.estimated_time}
                  onChange={e => setEditingItem({ ...editingItem, estimated_time: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Status Ketersediaan (Buka / Tutup Order)</label>
                <button
                  type="button"
                  onClick={() => setEditingItem({ ...editingItem, is_closed: !editingItem.is_closed })}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold border flex items-center justify-between transition-all ${!editingItem.is_closed ? 'bg-emerald-500/20 text-[#00E676] border-emerald-500/50' : 'bg-rose-500/20 text-rose-300 border-rose-500/50'}`}
                >
                  <span>{editingItem.is_closed ? '🔴 TUTUP (Produk tidak tersedia)' : '🟢 BUKA (Order tersedia)'}</span>
                  <span className="underline font-normal">Klik untuk Ubah</span>
                </button>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="item_is_closed"
                  checked={!!editingItem.is_closed}
                  onChange={e => setEditingItem({ ...editingItem, is_closed: e.target.checked })}
                  className="w-4 h-4 accent-[#00E676] rounded"
                />
                <label htmlFor="item_is_closed" className="text-slate-300 font-bold cursor-pointer">
                  Tutup Order (Produk Tidak Tersedia / Tulis: Produk tidak tersedia, tunggu admin open order lagi)
                </label>
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowItemModal(false)} className="flex-1 py-2 bg-[#202c33] text-slate-300 rounded-xl">Batal</button>
                <button type="submit" className="flex-1 py-2 bg-[#00E676] text-[#111b21] font-bold rounded-xl">Simpan Paket</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Reply Modal */}
      {showQrModal && editingQr && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-[#111b21] border border-slate-700 rounded-2xl p-6 text-slate-100">
            <h3 className="text-base font-bold mb-4">Tambah / Edit Quick Reply</h3>
            <form onSubmit={e => {
              e.preventDefault();
              saveQuickReply(editingQr);
              setShowQrModal(false);
            }} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Shortcut (misal: /salam)</label>
                <input
                  type="text"
                  required
                  value={editingQr.shortcut}
                  onChange={e => setEditingQr({ ...editingQr, shortcut: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Judul / Kategori</label>
                <input
                  type="text"
                  required
                  value={editingQr.title}
                  onChange={e => setEditingQr({ ...editingQr, title: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Pesan Balasan</label>
                <textarea
                  required
                  value={editingQr.message}
                  onChange={e => setEditingQr({ ...editingQr, message: e.target.value })}
                  rows={3}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowQrModal(false)} className="flex-1 py-2 bg-[#202c33] text-slate-300 rounded-xl">Batal</button>
                <button type="submit" className="flex-1 py-2 bg-[#00E676] text-[#111b21] font-bold rounded-xl">Simpan Template</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Modal */}
      {showCustModal && editingCust && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-[#111b21] border border-slate-700 rounded-2xl p-6 text-slate-100">
            <h3 className="text-base font-bold mb-4">Tambah / Edit Data Customer</h3>
            <form onSubmit={e => {
              e.preventDefault();
              saveUser(editingCust);
              setShowCustModal(false);
            }} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={editingCust.name}
                  onChange={e => setEditingCust({ ...editingCust, name: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={editingCust.username}
                  onChange={e => setEditingCust({ ...editingCust, username: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Password Baru (Opsional)</label>
                <input
                  type="text"
                  placeholder="Kosongkan jika tidak diubah"
                  value={editingCust.password || ''}
                  onChange={e => setEditingCust({ ...editingCust, password: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">No WhatsApp</label>
                <input
                  type="tel"
                  required
                  value={editingCust.phone}
                  onChange={e => setEditingCust({ ...editingCust, phone: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={editingCust.email}
                  onChange={e => setEditingCust({ ...editingCust, email: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowCustModal(false)} className="flex-1 py-2 bg-[#202c33] text-slate-300 rounded-xl">Batal</button>
                <button type="submit" className="flex-1 py-2 bg-[#00E676] text-[#111b21] font-bold rounded-xl">Simpan Customer</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Paket Joki Modal (Kelola Customer) */}
      {showEditJokiModal && editingJokiOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-[#111b21] border border-[#00E676]/30 rounded-2xl p-6 text-slate-100 shadow-2xl space-y-4 my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <Gamepad2 className="w-5 h-5 text-[#00E676]" /> Edit Paket Joki Customer
                </h3>
                <p className="text-xs text-slate-400">Customer: <span className="text-[#00E676] font-bold">{editingJokiOrder.customer_name}</span></p>
              </div>
              <button type="button" onClick={() => setShowEditJokiModal(false)} className="text-slate-400 hover:text-slate-100 text-lg font-bold">✕</button>
            </div>

            <form onSubmit={async e => {
              e.preventDefault();
              if (isJokiLoading) return;
              setIsJokiLoading(true);
              try {
                const exists = orders.some(o => o.id === editingJokiOrder.id);
                if (exists) {
                  await updateOrder(editingJokiOrder);
                } else {
                  await createOrder(editingJokiOrder);
                }
                setShowEditJokiModal(false);
                alert(`✓ Paket joki untuk ${editingJokiOrder.customer_name} berhasil disimpan!`);
              } catch (err) {
                 alert('Gagal menyimpan pesanan.');
              } finally {
                setIsJokiLoading(false);
              }
            }} className="space-y-3 text-xs">
              
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Nama Game</label>
                  <input
                    type="text"
                    required
                    value={editingJokiOrder.game_name}
                    onChange={e => setEditingJokiOrder({ ...editingJokiOrder, game_name: e.target.value })}
                    className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Pilih dari Katalog (Opsional)</label>
                  <select
                    onChange={e => {
                      const item = items.find(i => i.id === e.target.value);
                      if (item) {
                        setEditingJokiOrder({
                          ...editingJokiOrder,
                          game_name: item.game_name,
                          package_name: item.package_name,
                          price: item.price
                        });
                      }
                    }}
                    className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                  >
                    <option value="">-- Preset Paket Katalog --</option>
                    {items.map(i => (
                      <option key={i.id} value={i.id}>{(i?.game_name || '')} - {(i?.package_name || '')} (Rp {(i?.price ?? 0)?.toLocaleString?.('id-ID')})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Nama Paket Joki</label>
                <input
                  type="text"
                  required
                  value={editingJokiOrder.package_name}
                  onChange={e => setEditingJokiOrder({ ...editingJokiOrder, package_name: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Harga Paket (Rp)</label>
                  <input
                    type="number"
                    required
                    value={editingJokiOrder.price}
                    onChange={e => setEditingJokiOrder({ ...editingJokiOrder, price: Number(e.target.value) })}
                    className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100 font-bold text-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Status Pengerjaan</label>
                  <select
                    value={editingJokiOrder.status}
                    onChange={e => setEditingJokiOrder({ ...editingJokiOrder, status: e.target.value as OrderStatus })}
                    className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-[#00E676] font-bold"
                  >
                    <option value="BOOKING">BOOKING</option>
                    <option value="ANTRIAN_LOGIN">ANTRIAN_LOGIN</option>
                    <option value="PROSES_WORKER">PROSES_WORKER</option>
                    <option value="BUTUH_LOGIN_ULANG">BUTUH_LOGIN_ULANG</option>
                    <option value="SELESAI">SELESAI</option>
                    <option value="BATAL">BATAL</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Username / Email Akun Game</label>
                  <input
                    type="text"
                    value={editingJokiOrder.game_username || ''}
                    onChange={e => setEditingJokiOrder({ ...editingJokiOrder, game_username: e.target.value })}
                    className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                    placeholder="Username game"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Password Akun Game</label>
                  <input
                    type="text"
                    value={editingJokiOrder.game_password || ''}
                    onChange={e => setEditingJokiOrder({ ...editingJokiOrder, game_password: e.target.value })}
                    className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                    placeholder="Password game"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Nomor Cloud Joki (Cloud #)</label>
                <input
                  type="text"
                  value={editingJokiOrder.cloud_number || ''}
                  onChange={e => setEditingJokiOrder({ ...editingJokiOrder, cloud_number: e.target.value })}
                  placeholder="Contoh: Cloud 01 / Cloud 05"
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Petugas / Worker Joki</label>
                <select
                  value={editingJokiOrder.worker_id || ''}
                  onChange={e => {
                    const w = users.find(usr => usr.id === e.target.value);
                    setEditingJokiOrder({
                      ...editingJokiOrder,
                      worker_id: e.target.value,
                      worker_name: w ? w.name : ''
                    });
                  }}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                >
                  <option value="">-- Belum Ditugaskan --</option>
                  {users.filter(u => u.role === 'WORKER' || u.role === 'ADMIN').map(w => (
                    <option key={w.id} value={w.id}>{w.name} ({w.role})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Catatan Pengerjaan Joki</label>
                <textarea
                  value={editingJokiOrder.note || ''}
                  onChange={e => setEditingJokiOrder({ ...editingJokiOrder, note: e.target.value })}
                  rows={2}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                  placeholder="Request hero, jam online, dll"
                />
              </div>

              <div className="flex gap-2 pt-3 border-t border-slate-800">
                <button type="button" onClick={() => setShowEditJokiModal(false)} className="flex-1 py-2.5 bg-[#202c33] text-slate-300 rounded-xl font-bold">
                  Batal
                </button>
                <button type="submit" className="flex-1 py-2.5 bg-[#00E676] hover:bg-[#00c853] text-[#111b21] font-black rounded-xl shadow-lg">
                  Simpan Perubahan Paket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Staff Modal */}
      {showStaffModal && editingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-[#111b21] border border-slate-700 rounded-2xl p-6 text-slate-100">
            <h3 className="text-base font-bold mb-4">Tambah / Edit Staf / Worker</h3>
            <form onSubmit={e => {
              e.preventDefault();
              saveUser(editingStaff);
              setShowStaffModal(false);
            }} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Nama Staf</label>
                <input
                  type="text"
                  required
                  value={editingStaff.name}
                  onChange={e => setEditingStaff({ ...editingStaff, name: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={editingStaff.username}
                  onChange={e => setEditingStaff({ ...editingStaff, username: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Password Baru (Opsional)</label>
                <input
                  type="text"
                  placeholder="Kosongkan jika tidak diubah"
                  value={editingStaff.password || ''}
                  onChange={e => setEditingStaff({ ...editingStaff, password: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Role / Jabatan</label>
                <select
                  value={editingStaff.role}
                  onChange={e => setEditingStaff({ ...editingStaff, role: e.target.value as UserRole })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100 font-bold"
                >
                  <option value="WORKER">WORKER (Pekerja Joki)</option>
                  <option value="ADMIN">ADMIN</option>
                  <option value="OWNER">OWNER</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">No WhatsApp</label>
                <input
                  type="tel"
                  required
                  value={editingStaff.phone}
                  onChange={e => setEditingStaff({ ...editingStaff, phone: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={editingStaff.email}
                  onChange={e => setEditingStaff({ ...editingStaff, email: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowStaffModal(false)} className="flex-1 py-2 bg-[#202c33] text-slate-300 rounded-xl">Batal</button>
                <button type="submit" className="flex-1 py-2 bg-[#00E676] text-[#111b21] font-bold rounded-xl">Simpan Staf</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Modal (Edit) */}
      {showOrderModal && editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-[#111b21] border border-slate-700 rounded-2xl p-6 text-slate-100">
            <h3 className="text-base font-bold mb-4">Edit Data Orderan</h3>
            <form onSubmit={e => {
              e.preventDefault();
              updateOrder(editingOrder);
              setShowOrderModal(false);
            }} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Nama Customer</label>
                <input
                  type="text"
                  required
                  value={editingOrder.customer_name}
                  onChange={e => setEditingOrder({ ...editingOrder, customer_name: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">No WhatsApp</label>
                <input
                  type="tel"
                  required
                  value={editingOrder.customer_phone}
                  onChange={e => setEditingOrder({ ...editingOrder, customer_phone: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Game & Paket</label>
                <input
                  type="text"
                  required
                  value={editingOrder.package_name}
                  onChange={e => setEditingOrder({ ...editingOrder, package_name: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Harga (Rp)</label>
                <input
                  type="number"
                  required
                  value={editingOrder.price}
                  onChange={e => setEditingOrder({ ...editingOrder, price: Number(e.target.value) })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Username Game</label>
                <input
                  type="text"
                  required
                  value={editingOrder.game_username}
                  onChange={e => setEditingOrder({ ...editingOrder, game_username: e.target.value })}
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Nomor Cloud Joki (Cloud #)</label>
                <input
                  type="text"
                  value={editingOrder.cloud_number || ''}
                  onChange={e => setEditingOrder({ ...editingOrder, cloud_number: e.target.value })}
                  placeholder="Contoh: Cloud 01 / Cloud 05"
                  className="w-full p-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-slate-100 font-mono"
                />
              </div>

              {editingOrder.payment_proof && (
                <div className="pt-2 border-t border-slate-800">
                  <label className="block text-slate-400 mb-1">Foto Bukti Transfer Customer:</label>
                  <img src={editingOrder.payment_proof} alt="Bukti Transfer" className="h-28 mx-auto rounded-lg border border-slate-700 shadow" />
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowOrderModal(false)} className="flex-1 py-2 bg-[#202c33] text-slate-300 rounded-xl">Batal</button>
                <button type="submit" className="flex-1 py-2 bg-[#00E676] text-[#111b21] font-bold rounded-xl">Simpan Perubahan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Lightbox Bukti Pembayaran untuk Admin */}
      {viewingProofOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
          <div className="relative bg-[#111b21] p-6 rounded-2xl border border-slate-700 max-w-md w-full shadow-2xl text-slate-100">
            <button 
              onClick={() => setViewingProofOrder(null)}
              className="absolute top-3 right-3 text-slate-400 hover:text-white p-1"
            >
              ✕
            </button>

            <div className="flex items-center gap-2 mb-3">
              <FileText className="w-5 h-5 text-[#00E676]" />
              <h3 className="text-base font-bold text-slate-100">Verifikasi Bukti Pembayaran</h3>
            </div>
            
            <div className="bg-[#202c33] p-3 rounded-xl border border-slate-700 text-xs space-y-1 mb-4">
              <div className="flex justify-between"><span className="text-slate-400">ID Order:</span> <span className="font-mono text-[#00E676]">#{(viewingProofOrder?.id || '')}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Customer:</span> <span className="font-bold">{viewingProofOrder.customer_name} ({viewingProofOrder.customer_phone})</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Game & Paket:</span> <span>{(viewingProofOrder?.game_name || '')} - {(viewingProofOrder?.package_name || '')}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Nominal:</span> <span className="text-emerald-400 font-bold">Rp {(viewingProofOrder?.price ?? 0)?.toLocaleString?.('id-ID')}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Metode:</span> <span className="uppercase font-semibold text-slate-200">{viewingProofOrder.payment_method || 'QRIS'}</span></div>
            </div>

            {viewingProofOrder.payment_proof ? (
              <div className="bg-slate-950 p-2 rounded-xl border border-slate-800 text-center mb-4">
                <img 
                  src={viewingProofOrder.payment_proof} 
                  alt="Foto Bukti Pembayaran Customer" 
                  className="w-full max-h-80 object-contain rounded-lg mx-auto"
                />
              </div>
            ) : (
              <div className="p-8 bg-[#202c33] rounded-xl text-center text-slate-400 text-xs mb-4 italic">
                Belum ada foto bukti pembayaran yang diunggah customer.
              </div>
            )}

            {/* Quick Approval Actions */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-slate-400">Ubah Status Pengerjaan Order:</div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <button
                  onClick={() => {
                    updateOrderStatus((viewingProofOrder?.id || ''), 'PROSES_WORKER');
                    sendMessage(
                      (viewingProofOrder?.id || ''),
                      `✅ Pembayaran sebesar Rp ${(viewingProofOrder?.price ?? 0)?.toLocaleString?.('id-ID')} untuk order #${(viewingProofOrder?.id || '')} (${(viewingProofOrder?.game_name || '')} - ${(viewingProofOrder?.package_name || '')}) telah kami terima & diverifikasi!\n\nPesanan Kakak sekarang otomatis berstatus SUDAH DIBAYAR dan sedang diproses oleh worker kami. Terima kasih! 🙏`
                    );
                    setViewingProofOrder(null);
                  }}
                  className="py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow"
                >
                  ✓ Terima & Proses
                </button>
                <button
                  onClick={() => {
                    updateOrderStatus((viewingProofOrder?.id || ''), 'SELESAI');
                    sendMessage(
                      (viewingProofOrder?.id || ''),
                      `🎉 Orderan #${(viewingProofOrder?.id || '')} (${(viewingProofOrder?.game_name || '')} - ${(viewingProofOrder?.package_name || '')}) telah SELESAI dikerjakan!\n\nTerima kasih telah order di Entong Store!`
                    );
                    setViewingProofOrder(null);
                  }}
                  className="py-2 bg-[#00E676] hover:bg-[#00c853] text-[#111b21] font-bold rounded-xl shadow"
                >
                  ★ Selesai
                </button>
                <button
                  onClick={() => {
                    updateOrderStatus((viewingProofOrder?.id || ''), 'BATAL');
                    sendMessage(
                      (viewingProofOrder?.id || ''),
                      `❌ Pembayaran sebesar Rp ${(viewingProofOrder?.price ?? 0)?.toLocaleString?.('id-ID')} untuk order #${(viewingProofOrder?.id || '')} belum masuk atau tidak berhasil diverifikasi.\n\nMohon kirimkan ulang foto/bukti bayar yang jelas secara manual lewat chat ini. Terima kasih!`
                    );
                    setViewingProofOrder(null);
                  }}
                  className="py-2 bg-rose-950/60 hover:bg-rose-900 text-rose-300 font-bold rounded-xl border border-rose-800"
                >
                  ✕ Tolak / Batal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LIGHTBOX MODAL CHAT MEDIA (FOTO/VIDEO) */}
      {expandedMediaUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={() => setExpandedMediaUrl(null)}>
          <div className="relative max-w-2xl w-full text-center" onClick={e => e.stopPropagation()}>
            <button 
              onClick={() => setExpandedMediaUrl(null)}
              className="absolute -top-10 right-0 text-slate-300 hover:text-white p-2"
            >
              <X className="w-6 h-6" />
            </button>
            <img 
              src={expandedMediaUrl} 
              alt="Preview Gambar Chat" 
              className="w-full max-h-[85vh] object-contain rounded-2xl border border-slate-700 shadow-2xl mx-auto" 
            />
          </div>
        </div>
      )}

    </div>
  );
};
