import { Bell, Check, CheckCheck, MessageCircle, Package, ShieldCheck } from "lucide-react";

function iconFor(type) {
  if (type?.includes("message")) return <MessageCircle size={17} />;
  if (type?.includes("return") || type?.includes("dispute")) return <ShieldCheck size={17} />;
  return <Package size={17} />;
}

export default function NotificationCenter({ notifications, onRead, onReadAll }) {
  const unread = notifications.filter((notification) => !notification.isRead).length;
  return (
    <section className="notification-page">
      <div className="page-heading"><div><span className="eyebrow">STAY IN THE LOOP</span><h1>Notifications</h1><p>Updates about your requests, conversations, and returns.</p></div><button className="secondary-button" onClick={onReadAll} disabled={!unread}><CheckCheck size={16} /> Mark all read</button></div>
      {notifications.length === 0 ? <div className="empty-state"><Bell /><p>You’re all caught up.</p><span>New updates will appear here.</span></div> : <div className="notification-list">
        {notifications.map((notification) => (
          <article className={`notification-card ${notification.isRead ? "" : "notification-unread"}`} key={notification.id}>
            <span className="notification-icon">{iconFor(notification.type)}</span>
            <div className="notification-copy"><strong>{notification.title}</strong><p>{notification.body}</p><time>{new Date(notification.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time></div>
            {!notification.isRead && <button className="icon-button" onClick={() => onRead(notification.id)} aria-label="Mark notification as read"><Check size={16} /></button>}
          </article>
        ))}
      </div>}
    </section>
  );
}
