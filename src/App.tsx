import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { AdminDisputesPage } from './components/AdminDisputesPage';
import { BrowseMarketplacePage } from './components/BrowseMarketplacePage';
import { MessagesPage } from './components/MessagesPage';
import { MyBorrowingPage } from './components/MyBorrowingPage';
import { MyLendingPage } from './components/MyLendingPage';
import { NotificationCenter } from './components/NotificationCenter';
import { createInitialSeedData } from './data/seedData';
import { AppPage, BorrowerOtpVault, PeerLinkState } from './types';
import {
  approveBorrowRequest,
  createBorrowRequest,
  getUnreadMessageCount,
  initiateReturn,
  markAllNotificationsRead,
  markConversationRead,
  markNotificationRead,
  raiseDispute,
  rejectBorrowRequest,
  resolveDispute,
  sendMessage,
  submitDisputeResponse,
  syncOverdueLoans,
  verifyReturnOtp,
} from './utils/peerlinkEngine';

const STATE_KEY = 'peerlink_state_v1';
const VAULT_KEY = 'peerlink_otp_vault_v1';
const USER_KEY = 'peerlink_active_user_v1';

function loadInitialAppData(): {
  state: PeerLinkState;
  otpVault: BorrowerOtpVault;
  userId: string;
} {
  const seed = createInitialSeedData();
  try {
    const rawState = localStorage.getItem(STATE_KEY);
    const rawVault = localStorage.getItem(VAULT_KEY);
    const rawUser = localStorage.getItem(USER_KEY);

    const parsedState: PeerLinkState = rawState ? JSON.parse(rawState) : seed.state;
    const syncedState = syncOverdueLoans(parsedState, new Date().toISOString());
    const parsedVault: BorrowerOtpVault = rawVault ? JSON.parse(rawVault) : seed.otpVault;
    const validUser =
      rawUser && syncedState.users.some((u) => u.id === rawUser) ? rawUser : 'u-liam';

    return { state: syncedState, otpVault: parsedVault, userId: validUser };
  } catch {
    return {
      state: syncOverdueLoans(seed.state, new Date().toISOString()),
      otpVault: seed.otpVault,
      userId: 'u-liam',
    };
  }
}

export default function App() {
  const [initial] = useState(loadInitialAppData);
  const [state, setState] = useState<PeerLinkState>(initial.state);
  const [otpVault, setOtpVault] = useState<BorrowerOtpVault>(initial.otpVault);
  const [currentUserId, setCurrentUserId] = useState<string>(initial.userId);
  const [activePage, setActivePage] = useState<AppPage>('browse');
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(VAULT_KEY, JSON.stringify(otpVault));
    } catch {
      // Ignore storage quota errors
    }
  }, [otpVault]);

  useEffect(() => {
    try {
      localStorage.setItem(USER_KEY, currentUserId);
    } catch {
      // Ignore storage quota errors
    }
  }, [currentUserId]);

  const currentUser =
    state.users.find((u) => u.id === currentUserId) ?? state.users[0];

  const unreadMsgCount = getUnreadMessageCount(state, currentUser.id);
  const openDisputesCount = state.disputes.filter((d) => d.status === 'OPEN').length;
  const userNotifications = state.notifications.filter((n) => n.userId === currentUser.id);

  const handleOpenConversation = (conversationId: string) => {
    setSelectedConversationId(conversationId);
    setState((prev) => markConversationRead(prev, { conversationId, userId: currentUser.id }));
    setActivePage('messages');
  };

  const handleResetDemo = () => {
    const seed = createInitialSeedData();
    const synced = syncOverdueLoans(seed.state, new Date().toISOString());
    setState(synced);
    setOtpVault(seed.otpVault);
    setSelectedConversationId(null);
  };

  const navItems: { id: AppPage; label: string; count?: number }[] = [
    { id: 'browse', label: 'Browse' },
    { id: 'borrowing', label: 'My Borrowing' },
    { id: 'lending', label: 'My Lending' },
    { id: 'messages', label: 'Messages', count: unreadMsgCount },
    { id: 'disputes', label: 'Admin Disputes', count: openDisputesCount },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActivePage('browse')}
            className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            PeerLink
          </button>

          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium"
            aria-label="Primary navigation"
          >
            {navItems.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'border-blue-700 text-blue-700 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{item.label}</span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span className="px-1.5 py-0.5 text-[11px] font-mono bg-slate-900 text-white rounded tabular-nums">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <NotificationCenter
              notifications={userNotifications}
              onMarkRead={(id) => setState((prev) => markNotificationRead(prev, id, currentUser.id))}
              onMarkAllRead={() =>
                setState((prev) => markAllNotificationsRead(prev, currentUser.id))
              }
              onNavigate={(page, relatedId) => {
                setActivePage(page);
                if (page === 'messages' && relatedId) {
                  handleOpenConversation(relatedId);
                }
              }}
            />
          </div>
        </div>

        <nav
          className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-2 overflow-x-auto"
          aria-label="Mobile navigation"
        >
          {navItems.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                  isActive ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {item.label}
                {typeof item.count === 'number' && item.count > 0 ? ` (${item.count})` : ''}
              </button>
            );
          })}
        </nav>
      </header>

      <div className="bg-slate-100/80 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <label htmlFor="active-account-select" className="font-medium text-slate-800">
              Active Account:
            </label>
            <select
              id="active-account-select"
              value={currentUser.id}
              onChange={(e) => {
                const nextId = e.target.value;
                setCurrentUserId(nextId);
                const nextUser = state.users.find((u) => u.id === nextId);
                if (nextUser?.role === 'admin') {
                  setActivePage('disputes');
                }
              }}
              className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {state.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role === 'admin' ? 'Admin' : u.department})
                </option>
              ))}
            </select>
            <span className="hidden sm:inline text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline">
              {currentUser.role === 'admin'
                ? 'Campus Trust & Safety Coordinator'
                : `${currentUser.department} · ${currentUser.year}`}
            </span>
          </div>

          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Reset Demo Data</span>
          </button>
        </div>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {activePage === 'browse' && (
          <BrowseMarketplacePage
            state={state}
            currentUser={currentUser}
            onCreateRequest={(payload) => {
              const res = createBorrowRequest(state, {
                ...payload,
                borrowerId: currentUser.id,
                nowIso: new Date().toISOString(),
              });
              if (res.ok) setState(res.state);
              return {
                ok: res.ok,
                error: res.error,
                conversationId: res.data?.conversation.id,
              };
            }}
            onOpenConversation={handleOpenConversation}
          />
        )}

        {activePage === 'borrowing' && (
          <MyBorrowingPage
            state={state}
            currentUser={currentUser}
            otpVault={otpVault}
            onInitiateReturn={(payload) => {
              const res = initiateReturn(state, {
                ...payload,
                borrowerId: currentUser.id,
                nowIso: new Date().toISOString(),
              });
              if (res.ok && res.data) {
                setState(res.state);
                setOtpVault((prev) => ({
                  ...prev,
                  [payload.loanId]: {
                    otp: res.data!.plainOtp,
                    expiresAt: res.data!.verification.expiresAt,
                    loanId: payload.loanId,
                  },
                }));
              }
              return { ok: res.ok, error: res.error };
            }}
            onRaiseDispute={(payload) => {
              const res = raiseDispute(state, {
                ...payload,
                raisedBy: currentUser.id,
                nowIso: new Date().toISOString(),
              });
              if (res.ok) setState(res.state);
              return { ok: res.ok, error: res.error };
            }}
            onSubmitDisputeResponse={(payload) => {
              const res = submitDisputeResponse(state, {
                ...payload,
                userId: currentUser.id,
                nowIso: new Date().toISOString(),
              });
              if (res.ok) setState(res.state);
              return { ok: res.ok, error: res.error };
            }}
            onOpenConversation={handleOpenConversation}
          />
        )}

        {activePage === 'lending' && (
          <MyLendingPage
            state={state}
            currentUser={currentUser}
            onApproveRequest={(requestId) => {
              const res = approveBorrowRequest(state, {
                requestId,
                ownerId: currentUser.id,
                nowIso: new Date().toISOString(),
              });
              if (res.ok) setState(res.state);
              return { ok: res.ok, error: res.error };
            }}
            onRejectRequest={(requestId, reason) => {
              const res = rejectBorrowRequest(state, {
                requestId,
                ownerId: currentUser.id,
                reason,
                nowIso: new Date().toISOString(),
              });
              if (res.ok) setState(res.state);
              return { ok: res.ok, error: res.error };
            }}
            onVerifyOtp={(loanId, otpInput) => {
              const res = verifyReturnOtp(state, {
                loanId,
                ownerId: currentUser.id,
                otpInput,
                nowIso: new Date().toISOString(),
              });
              // Persist state even on failed OTP attempts so attempt counts & audit trail persist
              setState(res.state);
              return { ok: res.ok, error: res.error };
            }}
            onRaiseDispute={(payload) => {
              const res = raiseDispute(state, {
                ...payload,
                raisedBy: currentUser.id,
                nowIso: new Date().toISOString(),
              });
              if (res.ok) setState(res.state);
              return { ok: res.ok, error: res.error };
            }}
            onSubmitDisputeResponse={(payload) => {
              const res = submitDisputeResponse(state, {
                ...payload,
                userId: currentUser.id,
                nowIso: new Date().toISOString(),
              });
              if (res.ok) setState(res.state);
              return { ok: res.ok, error: res.error };
            }}
            onOpenConversation={handleOpenConversation}
          />
        )}

        {activePage === 'messages' && (
          <MessagesPage
            state={state}
            currentUser={currentUser}
            selectedConversationId={selectedConversationId}
            onSelectConversation={setSelectedConversationId}
            onSendMessage={(conversationId, message) => {
              const res = sendMessage(state, {
                conversationId,
                senderId: currentUser.id,
                message,
                nowIso: new Date().toISOString(),
              });
              if (res.ok) setState(res.state);
              return { ok: res.ok, error: res.error };
            }}
            onMarkConversationRead={(conversationId) => {
              setState((prev) =>
                markConversationRead(prev, { conversationId, userId: currentUser.id }),
              );
            }}
          />
        )}

        {activePage === 'disputes' && (
          <AdminDisputesPage
            state={state}
            currentUser={currentUser}
            onSwitchToAdmin={() => setCurrentUserId('u-admin')}
            onSubmitResponse={(payload) => {
              const res = submitDisputeResponse(state, {
                ...payload,
                userId: currentUser.id,
                nowIso: new Date().toISOString(),
              });
              if (res.ok) setState(res.state);
              return { ok: res.ok, error: res.error };
            }}
            onResolveDispute={(payload) => {
              const res = resolveDispute(state, {
                ...payload,
                adminId: currentUser.id,
                nowIso: new Date().toISOString(),
              });
              if (res.ok) setState(res.state);
              return { ok: res.ok, error: res.error };
            }}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>PeerLink Campus Equipment Lending · Two-Sided Return Verification</span>
          <span>Personal contact details remain private across all transactions</span>
        </div>
      </footer>
    </div>
  );
}
