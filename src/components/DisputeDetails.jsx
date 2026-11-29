import { Camera, Clock3, MessageSquareText, ShieldCheck } from "lucide-react";
import { useState } from "react";

export default function DisputeDetails({ dispute, users, onRespond }) {
  const [response, setResponse] = useState(false);
  const borrower = users[dispute.raisedBy];
  return (
    <section className="dispute-details">
      <div className="dispute-detail-head"><div><span className="eyebrow">CASE {dispute.id}</span><h3>{dispute.reason}</h3></div><span className={`status-badge ${dispute.status === "OPEN" ? "status-waiting" : "status-returned"}`}>{dispute.status}</span></div>
      <div className="statement-grid">
        <article className="statement-card"><span className="statement-label">{borrower?.name ?? "Borrower"} · statement</span><p>{dispute.borrowerStatement}</p>{dispute.evidence && <a className="evidence-link" href={dispute.evidence} target="_blank" rel="noreferrer"><Camera size={15} /> View submitted evidence</a>}</article>
        <article className="statement-card"><span className="statement-label">Lender · response</span><p>{dispute.ownerResponse || <em>Waiting for lender response.</em>}</p>{dispute.ownerEvidence && <a className="evidence-link" href={dispute.ownerEvidence} target="_blank" rel="noreferrer"><Camera size={15} /> View response evidence</a>}</article>
      </div>
      {dispute.status === "OPEN" && !dispute.ownerResponse && onRespond && (
        <div className="response-area">{response ? <form onSubmit={(event) => { event.preventDefault(); const text = event.currentTarget.elements.response.value.trim(); if (text.length >= 10) { onRespond(text); setResponse(false); } }}><label className="sr-only" htmlFor={`response-${dispute.id}`}>Your response to the dispute</label><textarea id={`response-${dispute.id}`} name="response" rows="3" minLength="10" maxLength="1800" placeholder="Share your response (at least 10 characters)..." required /><button className="secondary-button" type="submit">Submit response</button></form> : <button className="secondary-button" onClick={() => setResponse(true)}><MessageSquareText size={15} /> Respond to dispute</button>}</div>
      )}
      {dispute.resolution && <div className="resolution-note"><ShieldCheck size={16} /><span><strong>Resolution:</strong> {dispute.resolution}</span></div>}
      <div className="dispute-footer"><span><Clock3 size={13} /> Raised {new Date(dispute.createdAt).toLocaleString()}</span></div>
    </section>
  );
}
