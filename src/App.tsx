/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthModal } from './components/auth/AuthModal';
import { CustomerPortal } from './components/customer/CustomerPortal';
import { AdminPortal } from './components/admin/AdminPortal';
import { ErrorBoundary } from './components/common/ErrorBoundary';

function MainAppRouter() {
  const { currentUser } = useApp();

  return (
    <div className="min-h-screen bg-[#0b141a] text-slate-100 font-sans relative">
      {!currentUser ? (
        <AuthModal />
      ) : currentUser.role === 'CUSTOMER' ? (
        <CustomerPortal />
      ) : (
        <AdminPortal />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <MainAppRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
