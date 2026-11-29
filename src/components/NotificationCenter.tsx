import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { AppNotification, AppPage } from '../types';
import { formatDateTime } from '../utils/formatters';

interface NotificationCenterProps {
  notifications: AppNotification[];
  onMarkRead: (notificationId: string) => void;
  onMarkAllRead: () => void;
  onNavigate: (page: AppPage, relatedId?: string) => void;
}

export function NotificationCenter({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onNavigate,
}: NotificationCenterProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Notifications (${unreadCount} unread)`}
        className="relative inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        <Bell className="w-4 h-4 text-slate-700" aria-hidden="true" />
        <span className="hidden sm:inline">Notifications</span>
        {unreadCount > 0 && (
          <span
            data-testid="unread-notifications-count"
            className="px-1.5 py-0.5 text-[11px] font-mono font-semibold bg-blue-700 text-white rounded tabular-nums"
          >
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 mt-2 w-88 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl z-40 overflow-hidden"
          role="region"
          aria-label="Notification center"
        >
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Notifications</h2>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {unreadCount} unread · {notifications.length} total
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No notifications yet for this account.
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 transition-colors ${
                    n.isRead ? 'bg-white' : 'bg-blue-50/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!n.isRead) onMarkRead(n.id);
                        onNavigate(n.relatedPage, n.relatedId);
                        setOpen(false);
                      }}
                      className="text-left flex-1 min-w-0"
                    >
                      <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                        <span>{n.title}</span>
                        {!n.isRead && (
                          <span className="text-[10px] font-mono text-blue-700 uppercase">
                            Unread
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 leading-snug">{n.body}</p>
                      <time
                        dateTime={n.createdAt}
                        className="block text-[11px] font-mono text-slate-400 tabular-nums mt-1.5"
                      >
                        {formatDateTime(n.createdAt)}
                      </time>
                    </button>

                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => onMarkRead(n.id)}
                        className="text-[11px] font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded border border-slate-200 bg-white shrink-0"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
