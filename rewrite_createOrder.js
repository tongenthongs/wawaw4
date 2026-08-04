import fs from 'fs';

let code = fs.readFileSync('src/context/AppContext.tsx', 'utf8');

code = code.replace(/  const createOrder = async[\s\S]*?setOrders\(prev => \[newOrder, \.\.\.prev\]\);\s*?\};/, 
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

fs.writeFileSync('src/context/AppContext.tsx', code, 'utf8');
