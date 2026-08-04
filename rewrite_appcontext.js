import fs from 'fs';

let code = fs.readFileSync('src/context/AppContext.tsx', 'utf8');

// Ensure firebase firestore methods are imported
if (!code.includes('addDoc')) {
  code = code.replace(
    "import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';",
    "import { collection, onSnapshot, query, orderBy, setDoc, doc, updateDoc, deleteDoc, addDoc } from 'firebase/firestore';"
  );
}

// 1. Fix createOrder
code = code.replace(/  const createOrder = async[\s\S]*?if \(isOnlinePB\) \{[\s\S]*?\} catch \(err\) \{[\s\S]*?\}[\s\S]*?setOrders\(prev => \[\.\.\.prev, newOrder\]\);\s*?\};/, 
`  const createOrder = async (orderData: Omit<GameOrder, 'id' | 'created' | 'updated'>) => {
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const currentCounter = orderCounter;
    const generatedId = \`ETG-\${todayStr}-\${currentCounter}\`;
    
    setOrderCounter(c => {
      const next = c + 1;
      localStorage.setItem('entong_order_counter', next.toString());
      return next;
    });

    const newOrder = {
      ...orderData,
      created: new Date().toISOString(),
      updated: new Date().toISOString()
    };

    if (isOnlinePB) {
      try {
        await setDoc(doc(db, 'orders', generatedId), newOrder);
      } catch (err) {
        console.log('Firebase create order error:', err);
      }
    }
  };`
);

// 2. Fix updateOrderStatus
code = code.replace(/  const updateOrderStatus = async[\s\S]*?if \(completedOrderToRecord\) \{[\s\S]*?\}[\s\S]*?\};/, 
`  const updateOrderStatus = async (orderId: string, status: OrderStatus, workerId?: string, workerName?: string) => {
    const orderToUpdate = orders.find(o => o.id === orderId);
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

    if (isOnlinePB) {
      try {
        await updateDoc(doc(db, 'orders', orderId), updateData);
      } catch (err) {
        console.log('Firebase update order status error:', err);
      }
    }

    if (completedOrderToRecord) {
      const target = completedOrderToRecord;
      addFinanceRecord({
        type: 'INCOME',
        category: \`Joki \${target.game_name}\`,
        amount: target.price,
        description: \`Order #\${target.id} (\${target.customer_name})\`,
        date: new Date().toISOString().split('T')[0],
        created_by: currentUser?.name || 'Sistem Toko'
      });
    }
  };`
);

// 3. Fix sendMessage
code = code.replace(/  const sendMessage = async[\s\S]*?setChats\(prev => \[\.\.\.prev, newMsg\]\);\s*?\};/,
`  const sendMessage = async (orderId: string, messageText: string, mediaUrl?: string, mediaType?: 'IMAGE' | 'VIDEO') => {
    if (!currentUser) return;
    const isOwner = currentUser.role === 'OWNER' || currentUser.username === 'own';
    const senderName = isOwner ? 'Ceo Entong' : currentUser.name;
    const senderRole = isOwner ? 'OWNER' : currentUser.role;

    const newMsg = {
      order_id: orderId,
      sender_id: currentUser.id,
      sender_name: senderName,
      sender_role: senderRole,
      message: messageText,
      media_url: mediaUrl || '',
      media_type: mediaType || '',
      is_read: false,
      created: new Date().toISOString()
    };

    if (isOnlinePB) {
      try {
        await addDoc(collection(db, 'chats'), newMsg);
      } catch (err) {
        console.log('Firebase chat create error:', err);
      }
    }
  };`
);

// 4. Fix deleteChat
code = code.replace(/  const deleteChat = async \(chatId: string\) => \{[\s\S]*?\};\n/g,
`  const deleteChat = async (chatId: string) => {
    if (isOnlinePB) {
      await deleteDoc(doc(db, 'chats', chatId)).catch(console.error);
    }
  };\n`
);

// 5. Fix markChatAsRead
code = code.replace(/  const markChatAsRead = async \(orderId: string, readerRole\?: UserRole\) => \{[\s\S]*?if \(isOnlinePB && chatsToUpdate\.length > 0\) \{[\s\S]*?\}\n  \};\n/g,
`  const markChatAsRead = async (orderId: string, readerRole?: UserRole) => {
    if (!orderId || !isOnlinePB) return;
    
    chats.forEach(async (c) => {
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
          try {
            await updateDoc(doc(db, 'chats', c.id), { is_read: true });
          } catch (err) {
            console.log('Firebase update chat read status error:', err);
          }
        }
      }
    });
  };\n`
);

// 6. Fix saveItem
code = code.replace(/  const saveItem = \(item: GameItem\) => \{[\s\S]*?\}\n  \};\n/g,
`  const saveItem = async (item: GameItem) => {
    if (isOnlinePB) {
      try {
        const { id, ...itemWithoutId } = item;
        await setDoc(doc(db, 'items', item.id), itemWithoutId);
      } catch (err) {
        console.log('Firebase save item error:', err);
      }
    }
  };\n`
);

// 7. Fix deleteItem
code = code.replace(/  const deleteItem = \(id: string\) => \{[\s\S]*?\};\n/g,
`  const deleteItem = async (id: string) => {
    if (isOnlinePB) {
      await deleteDoc(doc(db, 'items', id)).catch(console.error);
    }
  };\n`
);

// 8. Fix updateOrder
code = code.replace(/  const updateOrder = \(order: GameOrder\) => \{[\s\S]*?\};\n/g,
`  const updateOrder = async (order: GameOrder) => {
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
  };\n`
);

// 9. Fix deleteOrder
code = code.replace(/  const deleteOrder = \(id: string\) => \{[\s\S]*?\};\n/g,
`  const deleteOrder = async (id: string) => {
    if (isOnlinePB) {
      await deleteDoc(doc(db, 'orders', id)).catch(console.error);
    }
  };\n`
);

fs.writeFileSync('src/context/AppContext.tsx', code, 'utf8');
