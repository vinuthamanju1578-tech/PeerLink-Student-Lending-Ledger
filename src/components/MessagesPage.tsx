import { useEffect, useState } from 'react';
import { Lock, MessageSquare, Search } from 'lucide-react';
import { PeerLinkState, User } from '../types';
import { formatShortTime } from '../utils/formatters';
import {
  getAccessibleConversations,
  getUnreadMessageCount,
} from '../utils/peerlinkEngine';
import { ChatWindow } from './ChatWindow';

interface MessagesPageProps {
  state: PeerLinkState;
  currentUser: User;
  selectedConversationId: string | null;
  onSelectConversation: (conversationId: string) => void;
  onSendMessage: (conversationId: string, text: string) => { ok: boolean; error?: string };
  onMarkConversationRead: (conversationId: string) => void;
}

export function MessagesPage({
  state,
  currentUser,
  selectedConversationId,
  onSelectConversation,
  onSendMessage,
  onMarkConversationRead,
}: MessagesPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const accessible = getAccessibleConversations(state, currentUser.id);

  const filtered = accessible.filter((conv) => {
    if (!searchQuery.trim()) return true;
    const item = state.items.find((i) => i.id === conv.itemId);
    const otherId = conv.borrowerId === currentUser.id ? conv.ownerId : conv.borrowerId;
    const other = state.users.find((u) => u.id === otherId);
    const q = searchQuery.toLowerCase();
    return (
      (item?.title.toLowerCase().includes(q) ?? false) ||
      (other?.name.toLowerCase().includes(q) ?? false)
    );
  });

  const activeConv =
    filtered.find((c) => c.id === selectedConversationId) ??
    accessible.find((c) => c.id === selectedConversationId) ??
    filtered[0] ??
    null;

  // Automatically mark messages read when opening/viewing a conversation
  useEffect(() => {
    if (!activeConv) return;
    const unread = getUnreadMessageCount(state, currentUser.id, activeConv.id);
    if (unread > 0) {
      onMarkConversationRead(activeConv.id);
    }
  }, [activeConv?.id, currentUser.id, state.messages.length]);

  const activeItem = activeConv
    ? state.items.find((i) => i.id === activeConv.itemId)
    : undefined;
  const activeOtherUser = activeConv
    ? state.users.find(
        (u) =>
          u.id ===
          (activeConv.borrowerId === currentUser.id
            ? activeConv.ownerId
            : activeConv.borrowerId),
      )
    : undefined;
  const activeRequest = activeConv
    ? state.requests.find((r) => r.id === activeConv.requestId)
    : undefined;
  const activeLoan = activeConv
    ? state.loans.find((l) => l.requestId === activeConv.requestId)
    : undefined;
  const activeMessages = activeConv
    ? state.messages.filter((m) => m.conversationId === activeConv.id)
    : [];

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Messages</h1>
          <p className="text-sm text-slate-600 mt-1">
            Private borrower-lender threads created automatically for each borrowing request.
            Phone numbers are never exposed publicly.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
          <Lock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          <span>Participant-only access enforced</span>
        </div>
      </div>

      {accessible.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <MessageSquare className="w-8 h-8 text-slate-400 mx-auto mb-3" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">No accessible conversations</h2>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
            Only the borrower and owner linked to a transaction can view its messages. Submit a
            borrowing request from Browse to start a new thread.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
            <div className="p-3.5 border-b border-slate-200">
              <label htmlFor="conv-search" className="sr-only">
                Search conversations
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="conv-search"
                  type="search"
                  placeholder="Filter by item or student..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-100 overflow-y-auto max-h-[520px]" role="list">
              {filtered.map((conv) => {
                const item = state.items.find((i) => i.id === conv.itemId);
                const otherId =
                  conv.borrowerId === currentUser.id ? conv.ownerId : conv.borrowerId;
                const other = state.users.find((u) => u.id === otherId);
                const convMessages = state.messages.filter(
                  (m) => m.conversationId === conv.id,
                );
                const lastMsg = convMessages[convMessages.length - 1];
                const unread = getUnreadMessageCount(state, currentUser.id, conv.id);
                const isSelected = activeConv?.id === conv.id;
                const roleLabel = conv.ownerId === currentUser.id ? 'Borrower' : 'Owner';

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      onSelectConversation(conv.id);
                      onMarkConversationRead(conv.id);
                    }}
                    className={`w-full text-left px-4 py-3.5 transition-colors flex items-start gap-3 ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                      {other?.avatarInitials ?? 'ST'}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {other?.name ?? 'Student'}
                        </span>
                        <time
                          dateTime={conv.lastMessageAt}
                          className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0"
                        >
                          {formatShortTime(conv.lastMessageAt)}
                        </time>
                      </div>
                      <p className="text-xs font-medium text-slate-700 truncate mt-0.5">
                        {item?.title ?? 'Campus Item'} · {roleLabel}
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <p className="text-xs text-slate-500 truncate">
                          {lastMsg ? lastMsg.message : 'No messages yet — say hello'}
                        </p>
                        {unread > 0 && (
                          <span className="px-1.5 py-0.5 text-[11px] font-mono font-semibold bg-blue-700 text-white rounded tabular-nums shrink-0">
                            {unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          <div className="lg:col-span-8">
            {activeConv && activeItem && activeOtherUser ? (
              <ChatWindow
                conversation={activeConv}
                item={activeItem}
                request={activeRequest}
                loan={activeLoan}
                currentUser={currentUser}
                otherUser={activeOtherUser}
                messages={activeMessages}
                unreadCount={getUnreadMessageCount(state, currentUser.id, activeConv.id)}
                onSendMessage={onSendMessage}
                onMarkRead={onMarkConversationRead}
              />
            ) : (
              <div className="h-full min-h-[400px] bg-white border border-slate-200 rounded-xl flex items-center justify-center p-8 text-sm text-slate-500">
                Select a conversation to view messages.
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
