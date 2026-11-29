import { CheckCircle2, ClipboardList, XCircle } from "lucide-react";
import { useState } from "react";
import DisputeDetails from "./DisputeDetails.jsx";

export default function AdminDisputesPage({ disputes, loans, users, items, onResolve }) {
  const [reasonById, setReasonById] = useState({});
  const open = disputes.filter((dispute) => dispute.status === "OPEN");
  return (
    <div className="admin-page">
      <div className="page-heading"><div><span className="eyebrow">PEERLINK ADMIN</span><h1>Dispute management</h1><p>Review both accounts, evidence, and resolve reported returns fairly.</p></div><span className="inbox-count">{open.length} open</span></div>
      {disputes.length === 0 ? <div className="empty-state"><ClipboardList /><p>No disputes to review.</p><span>Borrower return disputes will appear here.</span></div> : <div className="admin-case-list">
        {[...disputes].sort((a, b) => (a.status === "OPEN" ? -1 : 1) - (b.status === "OPEN" ? -1 : 1)).map((dispute) => {
          const loan = loans.find((candidate) => candidate.id === dispute.loanId);
          if (!loan) return null;
          return <article className="admin-case" key={dispute.id}>
            <div className="case-summary"><div><span className="eyebrow">{loan.id} · {items[loan.itemId]?.name}</span><h2>{users[loan.borrowerId]?.name} <span>↔</span> {users[loan.ownerId]?.name}</h2></div><span className={`status-badge ${dispute.status === "OPEN" ? "status-waiting" : "status-returned"}`}>{dispute.status}</span></div>
            <DisputeDetails dispute={dispute} users={users} />
            {dispute.status === "OPEN" && <div className="resolution-controls"><label>Resolution reason<textarea rows="2" value={reasonById[dispute.id] ?? ""} onChange={(event) => setReasonById((current) => ({ ...current, [dispute.id]: event.target.value }))} placeholder="Summarize what you reviewed and why..." minLength="10" maxLength="800" /></label><div className="resolution-actions"><button className="approve-button" disabled={(reasonById[dispute.id] ?? "").trim().length < 10} onClick={() => onResolve(dispute.id, true, reasonById[dispute.id].trim())}><CheckCircle2 size={16} /> Approve return</button><button className="reject-button" disabled={(reasonById[dispute.id] ?? "").trim().length < 10} onClick={() => onResolve(dispute.id, false, reasonById[dispute.id].trim())}><XCircle size={16} /> Reject claim</button></div></div>}
          </article>;
        })}
      </div>}
    </div>
  );
}
