import {
  ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Bell, BookOpen, Check, ChevronDown,
  CircleHelp, Clock3, Coffee, Compass, Home, Laptop, LogOut, MessageCircle,
  Package, Plus, Search, ShieldCheck, Sparkles, UserRound, Users, Wrench,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import AdminDisputesPage from "./components/AdminDisputesPage.jsx";
import DisputeDetails from "./components/DisputeDetails.jsx";
import DisputeForm from "./components/DisputeForm.jsx";
import MessagesPage from "./components/MessagesPage.jsx";
import NotificationCenter from "./components/NotificationCenter.jsx";
import ReturnStatusTracker from "./components/ReturnStatusTracker.jsx";
import ReturnVerificationModal from "./components/ReturnVerificationModal.jsx";

const STORAGE_KEY = "peerlink-demo-v1";
const people = {
  "u-alex": { id: "u-alex", name: "Alex Morgan", avatar: "AM", initials: "AM", email: "alex.morgan@campus.edu", year: "3rd year · Design" },
  "u-maya": { id: "u-maya", name: "Maya Chen", avatar: "MC", initials: "MC", email: "maya.chen@campus.edu", year: "2nd year · Computer Science" },
  "u-admin": { id: "u-admin", name: "Campus Admin", avatar: "CA", initials: "CA", email: "admin@campus.edu", year: "PeerLink team" },
};
const itemCatalog = {
  "item-camera": { id: "item-camera", name: "Canon EOS M50", category: "Photography", icon: "camera", description: "Mirrorless camera with 15–45mm lens. Great for campus projects and weekend adventures.", ownerId: "u-alex", quantity: 1, available: 0, color: "lavender", location: "Arts Building" },
  "item-drill": { id: "item-drill", name: "Cordless drill set", category: "Tools", icon: "tools", description: "18V cordless drill with a full bit set. Borrow it for your next small fix.", ownerId: "u-alex", quantity: 1, available: 1, color: "peach", location: "West Hall" },
  "item-books": { id: "item-books", name: "Calculus textbook", category: "Books", icon: "books", description: "Calculus: Early Transcendentals, 9th edition. Lightly used, notes included.", ownerId: "u-maya", quantity: 1, available: 1, color: "mint", location: "North Library" },
  "item-coffee": { id: "item-coffee", name: "Pour-over coffee kit", category: "Kitchen", icon: "coffee", description: "Ceramic dripper, reusable filter, and carafe. Everything for a slow morning.", ownerId: "u-maya", quantity: 1, available: 1, color: "blue", location: "Maple Residence" },
};
const starterLoan = {
  id: "REQ-24018", requestId: "REQ-24018", itemId: "item-camera", borrowerId: "u-maya", ownerId: "u-alex",
  status: "ACTIVE", requestedAt: "2026-10-28T15:15:00.000Z", approvedAt: "2026-10-29T10:00:00.000Z",
  dueDate: "2026-11-18T18:00:00.000Z", returnedAt: null, returnReport: null, inventoryRestored: false,
};
function seedData() {
  const conversation = { id: "conv-24018", requestId: starterLoan.requestId, itemId: starterLoan.itemId, borrowerId: starterLoan.borrowerId, ownerId: starterLoan.ownerId, createdAt: "2026-10-28T15:15:00.000Z", lastMessageAt: "2026-11-06T17:20:00.000Z" };
  return {
    users: people, items: itemCatalog, loans: [starterLoan], conversations: [conversation],
    messages: [
      { id: "msg-seed-1", conversationId: conversation.id, senderId: "u-alex", receiverId: "u-maya", message: "Hey Maya! The camera is ready. We can meet by the Arts Building entrance.", createdAt: "2026-11-06T17:18:00.000Z", isRead: true, senderName: people["u-alex"].name },
      { id: "msg-seed-2", conversationId: conversation.id, senderId: "u-maya", receiverId: "u-alex", message: "Perfect, thank you! I’ll message you when I’m nearby.", createdAt: "2026-11-06T17:20:00.000Z", isRead: true, senderName: people["u-maya"].name },
    ],
    returnVerifications: [], disputes: [], auditLogs: [
      { id: "audit-seed-1", loanId: starterLoan.id, from: null, to: "ACTIVE", actorId: "u-alex", note: "Loan approved", createdAt: starterLoan.approvedAt },
    ],
    notifications: [
      { id: "notice-seed-1", userId: "u-maya", type: "request-approved", title: "Request approved", body: "Alex approved your request for the Canon EOS M50.", createdAt: starterLoan.approvedAt, isRead: false },
      { id: "notice-seed-2", userId: "u-alex", type: "new-message", title: "New message from Maya", body: "Perfect, thank you! I’ll message you when I’m nearby.", createdAt: "2026-11-06T17:20:00.000Z", isRead: false },
    ],
    currentUserId: "u-maya",
  };
}
function readData() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return seedData();
    const parsed = JSON.parse(stored);
    if (!parsed.users || !parsed.loans || !parsed.items) throw new Error("Saved demo data is incomplete.");
    return parsed;
  } catch (error) {
    console.error("Could not load PeerLink demo data.", error);
    return seedData();
  }
}
function makeId(prefix) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
}
function createNotification(userId, type, title, body) {
  return { id: makeId("notice"), userId, type, title, body, createdAt: new Date().toISOString(), isRead: false };
}
async function hashOtp(value) {
  if (!globalThis.crypto?.subtle) throw new Error("Secure OTP hashing is unavailable in this browser. Use localhost or a secure browser.");
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
function createOtp() {
  const values = new Uint32Array(1);
  globalThis.crypto.getRandomValues(values);
  return String(values[0] % 1_000_000).padStart(6, "0");
}
function iconForItem(icon) {
  if (icon === "camera") return <Sparkles size={21} />;
  if (icon === "tools") return <Wrench size={21} />;
  if (icon === "books") return <BookOpen size={21} />;
  return <Coffee size={21} />;
}
function displayStatus(status) {
  if (status === "RETURN_REPORTED") return "AWAITING_VERIFICATION";
  if (status === "DISPUTED") return "RETURN_DISPUTED";
  return status ?? "ACTIVE";
}
function StatusBadge({ status }) {
  const normalized = displayStatus(status);
  const classes = {
    ACTIVE: "status-active", PENDING: "status-pending", AWAITING_VERIFICATION: "status-waiting",
    RETURN_DISPUTED: "status-disputed", RETURNED: "status-returned", RETURN_VERIFIED: "status-returned",
    OVERDUE: "status-overdue", REJECTED: "status-rejected",
  };
  return <span className={`status-badge ${classes[normalized] ?? ""}`}>{normalized.replaceAll("_", " ")}</span>;
}
function formatDate(value, options = { month: "short", day: "numeric", year: "numeric" }) {
  return value ? new Date(value).toLocaleDateString([], options) : "Not set";
}

export default function App() {
  const [data, setData] = useState(readData);
  const [page, setPage] = useState("home");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All items");
  const [returnModal, setReturnModal] = useState(null);
  const [disputeModal, setDisputeModal] = useState(null);
  const [disputeResponse, setDisputeResponse] = useState(null);
  const [newOtp, setNewOtp] = useState("");
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
    catch (error) { console.error("Could not persist PeerLink demo data.", error); setActionError("Changes could not be saved in this browser. Check local storage is enabled."); }
  }, [data]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const currentUser = data.users[data.currentUserId] ?? data.users["u-maya"];
  const isAdmin = currentUser.id === "u-admin";
  const unreadNotifications = data.notifications.filter((notification) => notification.userId === currentUser.id && !notification.isRead).length;
  const unreadMessages = data.messages.filter((message) => message.receiverId === currentUser.id && !message.isRead).length;
  const ownedLoans = data.loans.filter((loan) => loan.ownerId === currentUser.id);
  const borrowedLoans = data.loans.filter((loan) => loan.borrowerId === currentUser.id);
  const myNotifications = data.notifications.filter((notification) => notification.userId === currentUser.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const conversations = data.conversations.filter((conversation) => [conversation.borrowerId, conversation.ownerId].includes(currentUser.id));
  const inventory = Object.values(data.items);
  const filteredItems = inventory.filter((item) =>
    item.available > 0
    && (category === "All items" || item.category === category)
    && `${item.name} ${item.category} ${item.description}`.toLowerCase().includes(query.toLowerCase()),
  );
  const activeBorrowed = borrowedLoans.filter((loan) => loan.status === "ACTIVE" || loan.status === "AWAITING_VERIFICATION" || loan.status === "RETURN_REPORTED" || loan.status === "RETURN_DISPUTED" || loan.status === "DISPUTED");
  const categories = ["All items", ...new Set(inventory.map((item) => item.category))];

  function pushToast(message) { setToast(message); setActionError(""); }
  function recordStatus(state, loanId, next, actorId, note) {
    const loan = state.loans.find((candidate) => candidate.id === loanId);
    if (!loan) return state;
    const previous = loan.status;
    return {
      ...state,
      loans: state.loans.map((candidate) => candidate.id === loanId ? { ...candidate, status: next } : candidate),
      auditLogs: [...state.auditLogs, { id: makeId("audit"), loanId, from: previous, to: next, actorId, note, createdAt: new Date().toISOString() }],
    };
  }
  function getOrCreateConversation(state, loan) {
    const existing = state.conversations.find((conversation) => conversation.requestId === loan.requestId);
    if (existing) return { state, conversation: existing };
    const conversation = { id: makeId("conv"), requestId: loan.requestId, itemId: loan.itemId, borrowerId: loan.borrowerId, ownerId: loan.ownerId, createdAt: new Date().toISOString(), lastMessageAt: new Date().toISOString() };
    return { state: { ...state, conversations: [...state.conversations, conversation] }, conversation };
  }
  function sendMessage(conversation, text) {
    if (![conversation.borrowerId, conversation.ownerId].includes(currentUser.id)) return;
    const receiverId = currentUser.id === conversation.borrowerId ? conversation.ownerId : conversation.borrowerId;
    const now = new Date().toISOString();
    setData((state) => ({
      ...state,
      messages: [...state.messages, { id: makeId("msg"), conversationId: conversation.id, senderId: currentUser.id, receiverId, message: text, createdAt: now, isRead: false, senderName: currentUser.name }],
      conversations: state.conversations.map((entry) => entry.id === conversation.id ? { ...entry, lastMessageAt: now } : entry),
      notifications: [...state.notifications, createNotification(receiverId, "new-message", `New message from ${currentUser.name}`, text.slice(0, 130))],
    }));
  }
  const markConversationRead = useCallback((conversationId) => {
    setData((state) => ({
      ...state,
      messages: state.messages.map((message) => message.conversationId === conversationId && message.receiverId === data.currentUserId ? { ...message, isRead: true } : message),
    }));
  }, [data.currentUserId]);
  function markNotificationRead(notificationId) {
    setData((state) => ({ ...state, notifications: state.notifications.map((notice) => notice.id === notificationId && notice.userId === currentUser.id ? { ...notice, isRead: true } : notice) }));
  }
  function markAllNotificationsRead() {
    setData((state) => ({ ...state, notifications: state.notifications.map((notice) => notice.userId === currentUser.id ? { ...notice, isRead: true } : notice) }));
  }

  async function initiateReturn(loan, report) {
    if (loan.borrowerId !== currentUser.id || !["ACTIVE", "AWAITING_VERIFICATION", "RETURN_REPORTED"].includes(loan.status)) throw new Error("Only the borrower can report an active loan return.");
    const otp = createOtp();
    const otpHash = await hashOtp(otp);
    const now = new Date().toISOString();
    setData((state) => {
      const withStatus = recordStatus(state, loan.id, "AWAITING_VERIFICATION", currentUser.id, "Borrower reported a physical handover; awaiting lender OTP verification.");
      return {
        ...withStatus,
        loans: withStatus.loans.map((candidate) => candidate.id === loan.id ? { ...candidate, returnedAt: report.returnedAt, returnReport: { ...report, reportedAt: now }, status: "AWAITING_VERIFICATION" } : candidate),
        returnVerifications: [...withStatus.returnVerifications.filter((verification) => verification.loanId !== loan.id || verification.status === "VERIFIED"), {
          id: makeId("return"), loanId: loan.id, borrowerId: loan.borrowerId, ownerId: loan.ownerId, otpHash,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), attempts: 0, status: "PENDING", reportedAt: now, verifiedAt: null,
        }],
        notifications: [...withStatus.notifications,
          createNotification(loan.ownerId, "return-initiation", "Return verification requested", `${currentUser.name} reported handing back ${data.items[loan.itemId].name}. Ask for the six-digit handover code.`),
          createNotification(loan.borrowerId, "return-initiation", "Return report saved", `Your handover report for ${data.items[loan.itemId].name} is awaiting lender verification.`),
        ],
      };
    });
    setNewOtp(otp);
    pushToast("Return report saved. Waiting for the lender to verify.");
  }

  async function verifyReturn(loan, enteredOtp) {
    if (loan.ownerId !== currentUser.id) return "Only the item owner can verify this return.";
    const verification = data.returnVerifications.find((entry) => entry.loanId === loan.id && entry.status === "PENDING");
    if (!verification) return "There is no active return code for this loan.";
    if (Date.now() > Date.parse(verification.expiresAt)) {
      setData((state) => ({ ...state, returnVerifications: state.returnVerifications.map((entry) => entry.id === verification.id ? { ...entry, status: "EXPIRED" } : entry) }));
      return "This code has expired. Ask the borrower to initiate the return again.";
    }
    if (verification.attempts >= 5) return "Too many incorrect attempts. This code is locked; ask the borrower to report the return again.";
    const enteredHash = await hashOtp(enteredOtp);
    if (enteredHash !== verification.otpHash) {
      setData((state) => ({ ...state, returnVerifications: state.returnVerifications.map((entry) => entry.id === verification.id ? { ...entry, attempts: entry.attempts + 1, status: entry.attempts + 1 >= 5 ? "LOCKED" : "PENDING" } : entry) }));
      return verification.attempts + 1 >= 5 ? "Incorrect code. Maximum attempts reached; this code is locked." : `Incorrect code. ${4 - verification.attempts} attempt${verification.attempts === 3 ? "" : "s"} remaining.`;
    }
    const now = new Date().toISOString();
    setData((state) => {
      let updated = recordStatus(state, loan.id, "RETURNED", currentUser.id, "Owner verified the borrower's single-use return OTP.");
      const target = updated.loans.find((entry) => entry.id === loan.id);
      if (target && !target.inventoryRestored) {
        updated = {
          ...updated,
          loans: updated.loans.map((entry) => entry.id === loan.id ? { ...entry, status: "RETURNED", inventoryRestored: true, verifiedAt: now } : entry),
          items: { ...updated.items, [loan.itemId]: { ...updated.items[loan.itemId], available: Math.min(updated.items[loan.itemId].quantity, updated.items[loan.itemId].available + 1) } },
        };
      }
      return {
        ...updated,
        returnVerifications: updated.returnVerifications.map((entry) => entry.id === verification.id ? { ...entry, status: "VERIFIED", verifiedAt: now } : entry),
        notifications: [...updated.notifications,
          createNotification(loan.borrowerId, "return-confirmation", "Return confirmed", `${data.items[loan.itemId].name} was verified and marked returned.`),
          createNotification(loan.ownerId, "return-confirmation", "Return confirmed", `You verified ${data.items[loan.itemId].name}. The item is available again.`),
        ],
      };
    });
    pushToast("Return verified. The item is available again.");
    return true;
  }

  function openDispute(loan) {
    if (loan.borrowerId !== currentUser.id) return;
    setDisputeModal(loan);
  }
  function submitDispute(loan, details) {
    const now = new Date().toISOString();
    const dispute = { id: makeId("CASE"), loanId: loan.id, raisedBy: currentUser.id, reason: details.reason, borrowerStatement: details.borrowerStatement, ownerResponse: "", evidence: details.evidence, status: "OPEN", resolution: "", resolvedBy: null, createdAt: now, resolvedAt: null };
    setData((state) => {
      let updated = state;
      const currentLoan = state.loans.find((entry) => entry.id === loan.id);
      if (currentLoan && currentLoan.status !== "RETURN_DISPUTED") updated = recordStatus(state, loan.id, "RETURN_DISPUTED", currentUser.id, "Borrower raised a return dispute; inventory remains unavailable pending review.");
      const conversationEntry = updated.conversations.find((conversation) => conversation.requestId === loan.requestId);
      return {
        ...updated,
        loans: updated.loans.map((entry) => entry.id === loan.id ? { ...entry, returnedAt: entry.returnedAt ?? now, returnReport: entry.returnReport ?? { returnedAt: now, reportedAt: now, location: "Not provided", notes: "Return reported through dispute" } } : entry),
        disputes: [...updated.disputes, dispute],
        returnVerifications: updated.returnVerifications.map((entry) => entry.loanId === loan.id && entry.status === "PENDING" ? { ...entry, status: "DISPUTED" } : entry),
        notifications: [...updated.notifications,
          createNotification("u-admin", "dispute-update", "New return dispute", `${currentUser.name} raised a return dispute for ${data.items[loan.itemId].name}.`),
          createNotification(loan.ownerId, "dispute-update", "Return dispute raised", `${currentUser.name} submitted a statement for ${data.items[loan.itemId].name}.`),
        ],
        conversations: conversationEntry ? updated.conversations : [...updated.conversations, { id: makeId("conv"), requestId: loan.requestId, itemId: loan.itemId, borrowerId: loan.borrowerId, ownerId: loan.ownerId, createdAt: now, lastMessageAt: now }],
      };
    });
    setDisputeModal(null);
    pushToast("Dispute submitted. A campus admin has been notified.");
  }
  function respondToDispute(dispute, response) {
    const now = new Date().toISOString();
    setData((state) => ({
      ...state,
      disputes: state.disputes.map((entry) => entry.id === dispute.id ? { ...entry, ownerResponse: response, respondedAt: now } : entry),
      notifications: [...state.notifications,
        createNotification("u-admin", "dispute-update", "Lender response submitted", `${currentUser.name} responded to dispute ${dispute.id}.`),
        createNotification(dispute.raisedBy, "dispute-update", "Lender responded to dispute", `${currentUser.name} added a response to your return case.`),
      ],
    }));
    pushToast("Your response was sent to the admin for review.");
  }
  function resolveDispute(disputeId, approve, reason) {
    const dispute = data.disputes.find((entry) => entry.id === disputeId);
    const loan = data.loans.find((entry) => entry.id === dispute?.loanId);
    if (!dispute || !loan || currentUser.id !== "u-admin" || reason.trim().length < 10) return;
    const now = new Date().toISOString();
    setData((state) => {
      let updated = state;
      if (approve && !loan.inventoryRestored) updated = recordStatus(state, loan.id, "RETURNED", currentUser.id, `Admin approved return: ${reason.trim()}`);
      const currentLoan = updated.loans.find((entry) => entry.id === loan.id);
      if (approve && currentLoan && !currentLoan.inventoryRestored) {
        updated = {
          ...updated,
          loans: updated.loans.map((entry) => entry.id === loan.id ? { ...entry, status: "RETURNED", inventoryRestored: true, verifiedAt: now } : entry),
          items: { ...updated.items, [loan.itemId]: { ...updated.items[loan.itemId], available: Math.min(updated.items[loan.itemId].quantity, updated.items[loan.itemId].available + 1) } },
        };
      }
      return {
        ...updated,
        disputes: updated.disputes.map((entry) => entry.id === disputeId ? { ...entry, status: approve ? "APPROVED" : "REJECTED", resolution: reason.trim(), resolvedBy: currentUser.id, resolvedAt: now } : entry),
        notifications: [...updated.notifications,
          createNotification(loan.borrowerId, "dispute-update", approve ? "Return claim approved" : "Return claim rejected", reason.trim()),
          createNotification(loan.ownerId, "dispute-update", approve ? "Return claim approved" : "Return claim rejected", reason.trim()),
        ],
      };
    });
    pushToast(approve ? "Return approved; inventory restored once." : "Claim rejected. The return remains disputed; inventory was not restored.");
  }
  function setRole(userId) {
    setData((state) => ({ ...state, currentUserId: userId }));
    setPage(userId === "u-admin" ? "admin" : "home");
    setActionError("");
  }
  function createRequest(item) {
    if (item.ownerId === currentUser.id) { pushToast("You cannot request to borrow an item you own."); return; }
    const requestId = `REQ-${Math.floor(10000 + Math.random() * 90000)}`;
    const now = new Date().toISOString();
    const loan = { id: requestId, requestId, itemId: item.id, borrowerId: currentUser.id, ownerId: item.ownerId, status: "PENDING", requestedAt: now, approvedAt: null, dueDate: new Date(Date.now() + 7 * 86400000).toISOString(), returnedAt: null, returnReport: null, inventoryRestored: false };
    const conversation = { id: makeId("conv"), requestId, itemId: item.id, borrowerId: currentUser.id, ownerId: item.ownerId, createdAt: now, lastMessageAt: now };
    setData((state) => ({
      ...state,
      loans: [...state.loans, loan],
      conversations: [...state.conversations, conversation],
      notifications: [...state.notifications, createNotification(item.ownerId, "new-request", "New borrowing request", `${currentUser.name} requested your ${item.name}.`)],
    }));
    setPage("loans");
    pushToast("Request sent! A conversation was created so you can coordinate.");
  }
  function decideRequest(loan, approved) {
    const now = new Date().toISOString();
    if (approved) {
      setData((state) => {
        const statusUpdated = recordStatus(state, loan.id, "ACTIVE", currentUser.id, "Owner approved the borrowing request.");
        return {
          ...statusUpdated,
          loans: statusUpdated.loans.map((entry) => entry.id === loan.id ? { ...entry, approvedAt: now } : entry),
          items: { ...statusUpdated.items, [loan.itemId]: { ...statusUpdated.items[loan.itemId], available: Math.max(0, statusUpdated.items[loan.itemId].available - 1) } },
          notifications: [...statusUpdated.notifications, createNotification(loan.borrowerId, "request-approved", "Request approved", `${currentUser.name} approved your request for ${data.items[loan.itemId].name}.`)],
        };
      });
      pushToast("Request approved.");
    } else {
      setData((state) => {
        const statusUpdated = recordStatus(state, loan.id, "REJECTED", currentUser.id, "Owner declined the borrowing request.");
        return { ...statusUpdated, notifications: [...statusUpdated.notifications, createNotification(loan.borrowerId, "request-rejected", "Request declined", `${currentUser.name} declined your request for ${data.items[loan.itemId].name}.`)] };
      });
      pushToast("Request declined.");
    }
  }

  function renderHome() {
    return <>
      <section className="hero-card">
        <div className="hero-content"><span className="hero-kicker"><Sparkles size={14} /> CAMPUS SHARING, MADE SIMPLE</span><h1>Good things are<br />better <em>shared.</em></h1><p>Borrow what you need. Lend what you love. Make campus life a little lighter.</p><button className="hero-button" onClick={() => setPage("discover")}>Explore what's nearby <ArrowUpRight size={16} /></button></div>
        <div className="hero-art" aria-hidden="true"><div className="hero-circle circle-one"></div><div className="hero-circle circle-two"></div><div className="hero-item-card hero-item-camera"><Sparkles size={23} /><span>CREATIVE KIT</span></div><div className="hero-item-card hero-item-book"><BookOpen size={25} /><span>GOOD READS</span></div><div className="hero-spark">✳</div><div className="hero-label">a more thoughtful<br />way to borrow <ArrowDownLeft size={17} /></div></div>
        <span className="hero-index">01 — CAMPUS COMMUNITY</span>
      </section>
      <div className="section-heading"><div><span className="eyebrow">THE GOOD STUFF</span><h2>Find your next borrow</h2></div><button className="text-button" onClick={() => setPage("discover")}>Browse all <ArrowUpRight size={15} /></button></div>
      <ItemGrid items={filteredItems.slice(0, 3)} users={data.users} onRequest={createRequest} />
      <div className="home-bottom-grid"><article className="home-tip"><span className="eyebrow">A LITTLE REMINDER</span><h3>Borrow kindly.<br /><em>Return thoughtfully.</em></h3><p>Keep your neighbors in the loop. A quick message makes every handoff easier.</p><button className="secondary-button" onClick={() => setPage("messages")}><MessageCircle size={16} /> Open messages</button></article><article className="home-stat"><span className="stat-icon"><Users size={18} /></span><span className="eyebrow">YOUR LITTLE COMMUNITY</span><strong>{Object.keys(data.items).length}</strong><p>Useful things shared around campus</p><span className="stat-foot"><span className="online-dot"></span> A nicer way to get things done</span></article></div>
    </>;
  }

  function renderDiscover() {
    return <><div className="page-heading"><div><span className="eyebrow">GOOD THINGS, CLOSE BY</span><h1>Explore the campus shelf</h1><p>Borrow from a neighbor instead of buying something new.</p></div><span className="result-count">{filteredItems.length} available</span></div>
      <div className="discovery-controls"><label className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search useful things..." /></label><div className="filter-chips" aria-label="Filter by category">{categories.map((option) => <button key={option} onClick={() => setCategory(option)} className={`filter-chip ${category === option ? "filter-chip-active" : ""}`}>{option}</button>)}</div></div>
      <ItemGrid items={filteredItems} users={data.users} onRequest={createRequest} />
      {filteredItems.length === 0 && <div className="empty-state"><Search /><p>No available items found.</p><span>Try another search or category.</span></div>}
    </>;
  }

  function renderLoans() {
    return <><div className="page-heading"><div><span className="eyebrow">YOUR BORROWING SHELF</span><h1>My loans</h1><p>Keep track of what you’ve borrowed and coordinate returns.</p></div><span className="inbox-count">{borrowedLoans.length} total</span></div>
      {borrowedLoans.length === 0 ? <div className="empty-state"><Package /><p>Your shelf is still empty.</p><span>Explore campus items to request your first borrow.</span><button className="secondary-button" onClick={() => setPage("discover")}>Explore items</button></div> : <div className="loan-list">{[...borrowedLoans].sort((a,b) => b.requestedAt.localeCompare(a.requestedAt)).map((loan) => <BorrowLoanCard key={loan.id} loan={loan} item={data.items[loan.itemId]} owner={data.users[loan.ownerId]} disputes={data.disputes.filter((dispute) => dispute.loanId === loan.id)} users={data.users} onReturn={() => { setNewOtp(""); setReturnModal({ loan, role: "borrower" }); }} onDispute={() => openDispute(loan)} onMessage={() => setPage("messages")} />)}</div>}
    </>;
  }

  function renderLending() {
    const pending = ownedLoans.filter((loan) => loan.status === "PENDING");
    const verifications = ownedLoans.filter((loan) => loan.status === "AWAITING_VERIFICATION" || loan.status === "RETURN_REPORTED");
    const other = ownedLoans.filter((loan) => loan.status !== "PENDING" && loan.status !== "AWAITING_VERIFICATION" && loan.status !== "RETURN_REPORTED");
    return <><div className="page-heading"><div><span className="eyebrow">YOUR LENDING SHELF</span><h1>Lending</h1><p>Requests, handovers, and conversations with your borrowers.</p></div><span className="inbox-count">{ownedLoans.length} loans</span></div>
      {pending.length > 0 && <section className="loan-group"><div className="group-heading"><span className="eyebrow">NEEDS YOUR ATTENTION</span><span className="attention-count">{pending.length} request{pending.length === 1 ? "" : "s"}</span></div>{pending.map((loan) => <PendingRequestCard key={loan.id} loan={loan} item={data.items[loan.itemId]} borrower={data.users[loan.borrowerId]} onDecide={decideRequest} onMessage={() => setPage("messages")} />)}</section>}
      {verifications.length > 0 && <section className="loan-group"><div className="group-heading"><span className="eyebrow">RETURN VERIFICATION</span><span className="attention-count">{verifications.length} awaiting</span></div>{verifications.map((loan) => <LendingVerificationCard key={loan.id} loan={loan} item={data.items[loan.itemId]} borrower={data.users[loan.borrowerId]} onVerify={() => { setActionError(""); setReturnModal({ loan, role: "owner" }); }} onMessage={() => setPage("messages")} onDispute={() => openDispute(loan)} />)}</section>}
      <section className="loan-group"><div className="group-heading"><span className="eyebrow">ALL LENDING ACTIVITY</span></div>{other.map((loan) => <LendingLoanCard key={loan.id} loan={loan} item={data.items[loan.itemId]} borrower={data.users[loan.borrowerId]} disputes={data.disputes.filter((dispute) => dispute.loanId === loan.id)} users={data.users} onRespond={respondToDispute} onMessage={() => setPage("messages")} />)}{other.length === 0 && pending.length === 0 && verifications.length === 0 && <div className="empty-state"><ArrowLeftRight /><p>No lending activity yet.</p><span>Requests for your listed items will appear here.</span></div>}</section>
    </>;
  }

  let pageContent;
  if (page === "discover") pageContent = renderDiscover();
  else if (page === "loans") pageContent = renderLoans();
  else if (page === "lending") pageContent = renderLending();
  else if (page === "messages") pageContent = <MessagesPage conversations={conversations} messages={data.messages} users={data.users} items={data.items} currentUser={currentUser} onSend={sendMessage} onRead={markConversationRead} />;
  else if (page === "notifications") pageContent = <NotificationCenter notifications={myNotifications} onRead={markNotificationRead} onReadAll={markAllNotificationsRead} />;
  else if (page === "admin") pageContent = isAdmin ? <AdminDisputesPage disputes={data.disputes} loans={data.loans} users={data.users} items={data.items} onResolve={resolveDispute} /> : <NotAllowed onHome={() => setPage("home")} />;
  else pageContent = renderHome();

  const navSections = [
    { title: "DISCOVER", links: [{ id: "home", label: "Home", icon: Home }, { id: "discover", label: "Explore items", icon: Compass }] },
    { title: "YOUR ACTIVITY", links: [{ id: "loans", label: "My loans", icon: ArrowDownLeft, badge: activeBorrowed.length }, { id: "lending", label: "Lending", icon: ArrowUpRight, badge: ownedLoans.length }, { id: "messages", label: "Messages", icon: MessageCircle, badge: unreadMessages }, { id: "notifications", label: "Notifications", icon: Bell, badge: unreadNotifications }] },
    ...(isAdmin ? [{ title: "CAMPUS TEAM", links: [{ id: "admin", label: "Disputes", icon: ShieldCheck, badge: data.disputes.filter((dispute) => dispute.status === "OPEN").length }] }] : []),
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a href="#home" className="brand" onClick={(event) => { event.preventDefault(); setPage("home"); }}><span className="brand-mark"><ArrowLeftRight size={19} /></span><span>peerlink<span className="brand-period">.</span><small>SHARE A LITTLE MORE</small></span></a>
        <div className="campus-switch"><span className="campus-emblem">N</span><span><strong>Northwood</strong><small>University campus</small></span><ChevronDown size={15} /></div>
        <nav className="side-nav" aria-label="Main navigation">
          {navSections.map((section) => <div className="nav-section" key={section.title}><span className="nav-label">{section.title}</span>{section.links.map((link) => { const Icon = link.icon; return <button key={link.id} onClick={() => setPage(link.id)} className={`nav-link ${page === link.id ? "nav-link-active" : ""}`} aria-current={page === link.id ? "page" : undefined}><Icon size={17} strokeWidth={1.8} /><span>{link.label}</span>{link.badge > 0 && <span className="nav-badge">{link.badge}</span>}</button>; })}</div>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><span className="help-icon"><CircleHelp size={17} /></span><strong>Here to help</strong><p>Something unclear? We’re just around the corner.</p><button onClick={() => setPage("messages")}>Talk to the team <ArrowUpRight size={13} /></button></div>
          <label className="role-switch"><span>DEMO VIEW AS</span><select aria-label="Switch demo user" value={currentUser.id} onChange={(event) => setRole(event.target.value)}><option value="u-maya">Maya · borrower</option><option value="u-alex">Alex · lender</option><option value="u-admin">Campus admin</option></select></label>
          <button className="profile-button" onClick={() => setRole(currentUser.id === "u-maya" ? "u-alex" : "u-maya")}><span className="avatar avatar-profile">{currentUser.avatar}</span><span><strong>{currentUser.name}</strong><small>{currentUser.year}</small></span><LogOut size={15} /></button>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar"><div className="breadcrumb">Campus community <span>/</span> <strong>{page === "home" ? "A little good, shared" : page === "admin" ? "Dispute management" : page[0].toUpperCase() + page.slice(1)}</strong></div><div className="topbar-actions"><span className="term-label"><span className="online-dot"></span> Fall term · 2026</span><button className="topbar-icon" onClick={() => setPage("notifications")} aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ""}`}><Bell size={18} />{unreadNotifications > 0 && <i />}</button><button className="topbar-avatar" onClick={() => setRole(currentUser.id === "u-maya" ? "u-alex" : "u-maya")} aria-label={`Signed in as ${currentUser.name}`}>{currentUser.avatar}</button></div></header>
        <main className="main-content">{actionError && <div className="alert-error" role="alert">{actionError}</div>}{pageContent}<footer className="page-footer"><span>Made for neighbors, by neighbors.</span><span>PEERLINK · NORTHWOOD UNIVERSITY</span></footer></main>
      </div>
      {returnModal && <ReturnVerificationModal key={`${returnModal.loan.id}-${returnModal.role}`} loan={{ ...returnModal.loan, itemName: data.items[returnModal.loan.itemId].name, ownerName: data.users[returnModal.loan.ownerId].name, borrowerName: data.users[returnModal.loan.borrowerId].name }} role={returnModal.role} otp={newOtp} onClose={() => setReturnModal(null)} onInitiate={(report) => initiateReturn(returnModal.loan, report)} onVerify={(otp) => verifyReturn(returnModal.loan, otp)} busy={false} />}
      {disputeModal && <DisputeForm borrower onClose={() => setDisputeModal(null)} onSubmit={(details) => submitDispute(disputeModal, details)} />}
      {disputeResponse && <DisputeForm borrower={false} onClose={() => setDisputeResponse(null)} onSubmit={(details) => { respondToDispute(disputeResponse, details.borrowerStatement); setDisputeResponse(null); }} />}
      {toast && <div className="toast-message" role="status"><Check size={16} /> {toast}</div>}
    </div>
  );
}

function ItemGrid({ items, users, onRequest }) {
  return <div className="item-grid">{items.map((item, index) => <article className="item-card" key={item.id}><div className={`item-image item-image-${item.color}`}><span className="item-number">0{index + 1}</span><span className="item-art-icon">{iconForItem(item.icon)}</span><span className="item-image-category">{item.category}</span><span className="item-decoration" aria-hidden="true">✳</span></div><div className="item-card-body"><div className="item-card-title"><h3>{item.name}</h3><span className="available-pill">Available</span></div><p>{item.description}</p><div className="item-owner"><span className="avatar avatar-small">{users[item.ownerId]?.avatar}</span><span><strong>{users[item.ownerId]?.name}</strong><small>{item.location} · on campus</small></span></div><button className="item-request-button" onClick={() => onRequest(item)}><Plus size={16} /> Request to borrow</button></div></article>)}</div>;
}
function BorrowLoanCard({ loan, item, owner, disputes, users, onReturn, onDispute, onMessage }) {
  const tracked = ["ACTIVE", "RETURN_REPORTED", "AWAITING_VERIFICATION", "RETURN_DISPUTED", "DISPUTED"].includes(loan.status);
  return <article className="loan-card"><div className="loan-card-top"><div className={`loan-art item-image-${item?.color}`}><span>{iconForItem(item?.icon)}</span></div><div className="loan-main"><div className="loan-title-line"><div><span className="eyebrow">{loan.id}</span><h2>{item?.name}</h2></div><StatusBadge status={loan.status} /></div><div className="loan-meta"><span><UserRound size={14} /> Lender: {owner?.name}</span><span><Clock3 size={14} /> Due {formatDate(loan.dueDate)}</span></div><p className="loan-description">{item?.description}</p></div></div>
    {tracked && <ReturnStatusTracker loan={loan} />}
    {loan.returnReport && <div className="return-report-summary"><strong>Reported handover</strong><span>{formatDate(loan.returnReport.returnedAt, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })} · {loan.returnReport.location}</span>{loan.returnReport.notes && <p>{loan.returnReport.notes}</p>}</div>}
    {disputes.map((dispute) => <DisputeDetails key={dispute.id} dispute={dispute} users={users} onRespond={null} />)}
    <div className="loan-actions">{loan.status === "ACTIVE" && <button className="primary-button" onClick={onReturn}><ShieldCheck size={16} /> Initiate return</button>}{tracked && loan.status !== "RETURNED" && <button className="secondary-button" onClick={onDispute}><ShieldCheck size={15} /> I returned it, but it’s unconfirmed</button>}<button className="secondary-button" onClick={onMessage}><MessageCircle size={15} /> Message lender</button></div>
  </article>;
}
function PendingRequestCard({ loan, item, borrower, onDecide, onMessage }) {
  return <article className="attention-card"><div className={`loan-art item-image-${item?.color}`}><span>{iconForItem(item?.icon)}</span></div><div className="attention-copy"><span className="eyebrow">{loan.id} · {item?.category}</span><h3>{borrower?.name} wants to borrow {item?.name}</h3><p>Requested {formatDate(loan.requestedAt)} · Proposed return by {formatDate(loan.dueDate)}</p><button className="plain-message-button" onClick={onMessage}><MessageCircle size={14} /> Message borrower</button></div><div className="attention-actions"><button className="primary-button" onClick={() => onDecide(loan, true)}>Approve</button><button className="secondary-button" onClick={() => onDecide(loan, false)}>Decline</button></div></article>;
}
function LendingVerificationCard({ loan, item, borrower, onVerify, onMessage, onDispute }) {
  return <article className="attention-card"><div className={`loan-art item-image-${item?.color}`}><span>{iconForItem(item?.icon)}</span></div><div className="attention-copy"><span className="eyebrow">{loan.id} · {item?.category}</span><h3>{borrower?.name} reported returning {item?.name}</h3><p>{loan.returnReport ? `${formatDate(loan.returnReport.returnedAt, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })} · ${loan.returnReport.location}` : "Awaiting verification"} · Due date {formatDate(loan.dueDate)}</p><div className="attention-subactions"><button className="plain-message-button" onClick={onMessage}><MessageCircle size={14} /> Message borrower</button><button className="plain-message-button" onClick={onDispute}>Raise a concern</button></div></div><button className="primary-button" onClick={onVerify}><ShieldCheck size={15} /> Verify OTP</button></article>;
}
function LendingLoanCard({ loan, item, borrower, disputes, users, onRespond, onMessage }) {
  const openDispute = disputes.find((dispute) => dispute.status === "OPEN");
  return <div className="lending-entry"><article className="lending-row"><span className={`loan-row-icon item-image-${item?.color}`}>{iconForItem(item?.icon)}</span><div className="lending-row-main"><strong>{item?.name}</strong><span>{borrower?.name} · {loan.id} · {formatDate(loan.status === "RETURNED" ? loan.verifiedAt : loan.dueDate)}</span></div><StatusBadge status={loan.status} /><button className="icon-button" onClick={onMessage} aria-label={`Message ${borrower?.name}`}><MessageCircle size={17} /></button></article>{openDispute && <DisputeDetails dispute={openDispute} users={users} onRespond={(text) => onRespond(openDispute, text)} />}</div>;
}
function NotAllowed({ onHome }) {
  return <div className="empty-state"><ShieldCheck /><p>Admin access only.</p><span>Switch to the Campus admin demo profile to manage disputes.</span><button className="secondary-button" onClick={onHome}>Back home</button></div>;
}
