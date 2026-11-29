import { ArrowLeft, Send, ExternalLink, MapPin, Package } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import MessageBubble from "./MessageBubble.jsx";

export default function ChatWindow({ conversation, messages, currentUser, otherUser, item, onBack, onSend, onRead }) {
  const [draft, setDraft] = useState("");
  const endRef = useRef(null);

  useEffect(() => {
    onRead(conversation.id);
  }, [conversation.id, onRead]);

  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [messages]);

  function submit(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onSend(conversation, text);
    setDraft("");
  }

  const shareText = encodeURIComponent(`Hi ${otherUser.name}, let's coordinate about ${item.name} on PeerLink.`);

  return (
    <section className="chat-panel" aria-label={`Conversation with ${otherUser.name}`}>
      <header className="chat-header">
        <button className="icon-button mobile-back" onClick={onBack} aria-label="Back to conversations"><ArrowLeft /></button>
        <span className="avatar">{otherUser.avatar}</span>
        <div className="chat-person"><strong>{otherUser.name}</strong><span>PeerLink student</span></div>
        <a className="whatsapp-link" href={`https://wa.me/?text=${shareText}`} target="_blank" rel="noreferrer">
          <ExternalLink size={15} /> Share externally
        </a>
      </header>
      <div className="chat-item-card">
        <span className="item-mini-icon"><Package size={18} /></span>
        <div><strong>{item.name}</strong><span><MapPin size={12} /> Campus collection · {conversation.requestId}</span></div>
      </div>
      <div className="chat-messages" aria-live="polite">
        <div className="chat-date">Your messages about this item</div>
        {messages.length === 0 && <p className="empty-chat">Say hello and coordinate a convenient collection time.</p>}
        {messages.map((message) => <MessageBubble key={message.id} message={message} own={message.senderId === currentUser.id} />)}
        <div ref={endRef} />
      </div>
      <form className="chat-compose" onSubmit={submit}>
        <label className="sr-only" htmlFor="message-draft">Write a message</label>
        <input id="message-draft" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a message..." maxLength={1200} />
        <button className="send-button" type="submit" disabled={!draft.trim()} aria-label="Send message"><Send size={17} /> Send</button>
      </form>
    </section>
  );
}
