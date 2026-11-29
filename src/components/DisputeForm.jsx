import { Camera, X } from "lucide-react";
import { useState } from "react";

export default function DisputeForm({ borrower, onClose, onSubmit }) {
  const [reason, setReason] = useState("");
  const [statement, setStatement] = useState("");
  const [evidence, setEvidence] = useState("");
  const [error, setError] = useState("");

  async function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 2 * 1024 * 1024) { setError("Choose an image smaller than 2 MB."); return; }
    setEvidence(await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Could not read the evidence image."));
      reader.readAsDataURL(file);
    }));
    setError("");
  }

  function submit(event) {
    event.preventDefault();
    if (!reason || statement.trim().length < 10) { setError("Select a reason and enter at least 10 characters."); return; }
    onSubmit({ reason, borrowerStatement: statement.trim(), evidence });
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="dispute-form-title">
        <button className="modal-close icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button>
        <span className="eyebrow">RETURN DISPUTE</span><h2 id="dispute-form-title">{borrower ? "Report an unconfirmed return" : "Respond to return dispute"}</h2>
        <p className="modal-item-name">Your statement will be visible to the other party and a PeerLink admin.</p>
        <form className="modal-form" onSubmit={submit}>
          {borrower && <label>What happened?<select value={reason} onChange={(event) => setReason(event.target.value)} required><option value="">Select a reason</option><option value="Owner has not confirmed">Owner has not confirmed</option><option value="Owner disputes the handover">Owner disputes the handover</option><option value="OTP could not be verified">OTP could not be verified</option><option value="Other">Other</option></select></label>}
          <label>{borrower ? "Your statement" : "Your response"}<textarea rows="5" minLength="10" maxLength={1800} value={statement} onChange={(event) => setStatement(event.target.value)} placeholder={borrower ? "Describe when and where you returned the item..." : "Share your account of the handover..."} required /></label>
          {borrower && <label className="file-input-label"><Camera size={16} /> {evidence ? "Evidence photo attached" : "Attach evidence"} <span className="optional-label">Optional · 2 MB max</span><input type="file" accept="image/*" onChange={handleFile} /></label>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button full-button" type="submit">{borrower ? "Submit dispute" : "Send response"}</button>
        </form>
        <p className="demo-disclaimer">An admin will review the report. Your original due date and return report are preserved.</p>
      </section>
    </div>
  );
}
