import fs from 'fs';

let code = fs.readFileSync('src/context/AppContext.tsx', 'utf8');

const userSync = `
    const qUsers = query(collection(db, 'users'));
    const unsubscribeUsers = onSnapshot(qUsers, (snap) => {
      const docs = snap.docs.map(doc => {
        const u = doc.data();
        return {
          id: doc.id,
          username: u.username || '',
          name: u.name || '',
          email: u.email || '',
          phone: u.phone || '',
          role: u.role || 'CUSTOMER',
          created: u.created || new Date().toISOString()
        } as UserProfile;
      });
      setUsers(docs);
    }, (error) => {
      console.log('Firebase users sync error:', error);
    });

    // Admin Status Sync
    const unsubscribeAdmin = onSnapshot(doc(db, 'settings', 'admin_status'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const lastHeartbeat = data.last_heartbeat || 0;
        const isAlive = Date.now() - lastHeartbeat < 20000;
        
        // If we are admin, we just rely on our own heartbeat and set it ONLINE
        if (currentUser?.role !== 'ADMIN' && currentUser?.role !== 'OWNER') {
          setAdminStatus(isAlive ? 'ONLINE' : 'OFFLINE');
        } else {
          setAdminStatus('ONLINE');
        }
      }
    });
`;

code = code.replace(
  /const qOrders = query/,
  userSync + "\n    const qOrders = query"
);

code = code.replace(
  /unsubscribeChats\(\);\n\s*unsubscribeItems\(\);/,
  "unsubscribeChats();\n      unsubscribeItems();\n      unsubscribeUsers();\n      unsubscribeAdmin();"
);

fs.writeFileSync('src/context/AppContext.tsx', code, 'utf8');
console.log('Added user and admin sync');
