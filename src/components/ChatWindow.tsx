import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Calendar, ExternalLink, MapPin, Send } from 'lucide-react';
import { BorrowRequest, Conversation, Item, Loan, Message, User } from '../types';
import { buildWhatsAppShareUrl } from '../utils/crypto';
import { formatDateTime } from '../utils/formatters';
import { MessageBubble } from './MessageBubble';
import { StatusBadge } from './StatusBadge';

interface ChatWindowProps {
  conversation: Conversation;
  item: Item;
  request?: BorrowRequest;
  loan?: Loan;
  currentUser: User;
  otherUser: User;
  messages: Message[];
  unreadCount: number;
  onSendMessage: (conversationId: string, text: string) => { ok: boolean; error?: string };
  onMarkRead: (conversationId: string) => void;
}

export function ChatWindow({
  conversation,
  item,
  request,
  loan,
  currentUser,
  otherUser,
  messages,
  unreadCount,
  onSendMessage,
  onMarkRead,
}: ChatWindowProps) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, conversation.id]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!draft.trim()) {
      setError('Type a message before sending.');
      return;
    }
    const res = onSendMessage(conversation.id, draft);
    if (!res.ok) {
      setError(res.error ?? 'Failed to send message.');
      return;
    }
    setDraft('');
  };

  const whatsappUrl = buildWhatsAppShareUrl(
    item.title,
    `Hi ${otherUser.name}, coordinating handover at ${item.locationHint}.`,
  );

  return (
    <div className="flex flex-col h-full min-h-[540px] bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/60">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <img
            src={item.imageUrl}
            alt={item.title}
            referrerPolicy="no-referrer"
            className="w-12 h-9 object-cover rounded-md border border-slate-200 shrink-0 bg-slate-100"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 truncate">{item.title}</h2>
              {loan ? (
                <StatusBadge status={loan.status} compact />
              ) : (
                request && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded border border-slate-200 bg-white text-slate-700">
                    REQUEST: {request.status}
                  </span>
                )
              )}
            </div>
            <p className="text-xs text-slate-600 mt-0.5 truncate">
              Chatting with <strong className="text-slate-800">{otherUser.name}</strong> (
              {otherUser.department}) · Pickup: {item.locationHint}
              {loan ? ` · Due ${formatDateTime(loan.dueDate)}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => onMarkRead(conversation.id)}
              className="px-3 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 whitespace-nowrap shrink-0"
            >
              Mark as read ({unreadCount})
            </button>
          )}
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Share coordination details for ${item.title} on WhatsApp without exposing phone numbers`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 whitespace-nowrap shrink-0"
          >
            <span>Share via WhatsApp</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      <div
        className="flex-1 overflow-y-auto p-5 space-y-4 bg-white"
        aria-label="Conversation messages"
      >
        {messages.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-slate-800">Conversation started</p>
            <p className="text-xs text-slate-500 mt-1">
              Coordinate campus collection location or return timing with {otherUser.name}. No
              personal phone numbers are shared publicly.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              isOwn={msg.senderId === currentUser.id}
              sender={msg.senderId === currentUser.id ? currentUser : otherUser}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/70 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setDraft((prev) =>
                prev
                  ? `${prev} Let's meet at ${item.locationHint}.`
                  : `Can we meet at ${item.locationHint} for handover?`,
              )
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap"
          >
            <MapPin className="w-3 h-3 text-slate-500" aria-hidden="true" />
            <span>Suggest collection spot</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setDraft((prev) =>
                prev
                  ? `${prev} Confirming return timing.`
                  : 'Checking in to confirm the return date and handover time.',
              )
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap"
          >
            <Calendar className="w-3 h-3 text-slate-500" aria-hidden="true" />
            <span>Coordinate return date</span>
          </button>
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-700">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <label htmlFor="chat-message-input" className="sr-only">
            Message to {otherUser.name}
          </label>
          <input
            id="chat-message-input"
            type="text"
            placeholder={`Message ${otherUser.name} about "${item.title}"...`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="flex-1 px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
