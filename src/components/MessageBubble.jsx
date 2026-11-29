import { Check, CheckCheck } from "lucide-react";

export default function MessageBubble({ message, own }) {
  return (
    <div className={`message-row ${own ? "message-row-own" : ""}`}>
      {!own && <span className="message-avatar">{message.senderName?.[0] ?? "P"}</span>}
      <div className={`message-bubble ${own ? "message-bubble-own" : ""}`}>
        <p>{message.message}</p>
        <span className="message-meta">
          {new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
          {own && (message.isRead ? <CheckCheck size={13} aria-label="Read" /> : <Check size={13} aria-label="Sent" />)}
        </span>
      </div>
    </div>
  );
}
