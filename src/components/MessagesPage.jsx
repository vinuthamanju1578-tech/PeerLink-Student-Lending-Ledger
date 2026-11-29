import { MessageCircle, Search } from "lucide-react";
import { useMemo, useState } from "react";
import ChatWindow from "./ChatWindow.jsx";

export default function MessagesPage({ conversations, messages, users, items, currentUser, onSend, onRead }) {
  const [selectedId, setSelectedId] = useState(null);
  const [query, setQuery] = useState("");
  const visible = useMemo(() => conversations.filter((conversation) =>
    [conversation.borrowerId, conversation.ownerId].includes(currentUser.id)
    && (users[conversation.borrowerId]?.name + users[conversation.ownerId]?.name + items[conversation.itemId]?.name)
      .toLowerCase().includes(query.toLowerCase()),
  ), [conversations, currentUser.id, items, query, users]);
  const selected = visible.find((conversation) => conversation.id === selectedId) ?? visible[0];
  const selectedMessages = selected ? messages.filter((message) => message.conversationId === selected.id) : [];

  return (
    <div className="messages-layout">
      <aside className={`conversation-list ${selected ? "has-selection" : ""}`}>
        <div className="messages-title"><div><span className="eyebrow">YOUR INBOX</span><h2>Messages</h2></div><span className="inbox-count">{visible.length}</span></div>
        <label className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search conversations" /></label>
        {visible.length === 0 && <div className="empty-state"><MessageCircle /><p>No conversations yet.</p><span>Chats are created when a borrowing request is submitted.</span></div>}
        {visible.map((conversation) => {
          const partnerId = currentUser.id === conversation.ownerId ? conversation.borrowerId : conversation.ownerId;
          const partner = users[partnerId];
          const item = items[conversation.itemId];
          const latest = messages.filter((message) => message.conversationId === conversation.id).at(-1);
          const unread = messages.filter((message) => message.conversationId === conversation.id && message.receiverId === currentUser.id && !message.isRead).length;
          return (
            <button key={conversation.id} className={`conversation-card ${selected?.id === conversation.id ? "conversation-selected" : ""}`} onClick={() => setSelectedId(conversation.id)}>
              <span className="avatar">{partner?.avatar ?? "P"}</span>
              <span className="conversation-copy"><strong>{partner?.name}</strong><span>{item?.name}</span><small>{latest?.message ?? "Start a conversation"}</small></span>
              <span className="conversation-side"><time>{latest ? new Date(latest.createdAt).toLocaleDateString([], { month: "short", day: "numeric" }) : ""}</time>{unread > 0 && <b className="unread-dot">{unread}</b>}</span>
            </button>
          );
        })}
      </aside>
      {selected ? (
        <ChatWindow
          conversation={selected}
          messages={selectedMessages}
          currentUser={currentUser}
          otherUser={users[currentUser.id === selected.ownerId ? selected.borrowerId : selected.ownerId]}
          item={items[selected.itemId]}
          onBack={() => setSelectedId(null)}
          onSend={onSend}
          onRead={onRead}
        />
      ) : <div className="no-chat"><MessageCircle size={34} /><strong>Your conversations live here</strong><span>Choose a chat to plan collection, discuss a return, or say hello.</span></div>}
    </div>
  );
}
