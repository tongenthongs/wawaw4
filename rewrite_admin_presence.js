import fs from 'fs';

let code = fs.readFileSync('src/context/AppContext.tsx', 'utf8');

code = code.replace(
/  \/\/ Realtime Admin Online Presence Sync\s*useEffect\(\(\) => \{[\s\S]*?  \}, \[currentUser\]\);/,
`  // Realtime Admin Online Presence Sync
  useEffect(() => {
    let interval: any;
    const syncAdminPresence = async () => {
      const isAdminUser = currentUser?.role === 'ADMIN' || currentUser?.role === 'OWNER';
      if (isAdminUser && isOnlinePB) {
        const now = Date.now();
        setAdminStatus('ONLINE');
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
  }, [currentUser, isOnlinePB]);`
);

fs.writeFileSync('src/context/AppContext.tsx', code, 'utf8');
console.log('Fixed admin presence');
