import { Camera, CheckCircle2, KeyRound, MapPin, X } from "lucide-react";
import { useState } from "react";

export default function ReturnVerificationModal({ loan, role, otp, onClose, onInitiate, onVerify, busy }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 16));
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [evidence, setEvidence] = useState("");
  const [enteredOtp, setEnteredOtp] = useState("");
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);

  async function handleEvidence(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setError("Choose an image smaller than 2 MB."); return; }
    if (!file.type.startsWith("image/")) { setError("Evidence must be an image."); return; }
    setEvidence(await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Could not read the selected image."));
      reader.readAsDataURL(file);
    }));
    setError("");
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      if (role === "borrower") {
        if (!location.trim()) { setError("Add the physical handover location."); return; }
        await onInitiate({ returnedAt: new Date(date).toISOString(), location: location.trim(), notes: notes.trim(), evidence });
        setComplete(true);
      } else {
        const result = await onVerify(enteredOtp);
        if (result !== true) setError(result);
        else setComplete(true);
      }
    } catch (issue) {
      setError(issue.message || "Could not complete the return action. Please try again.");
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="return-modal-title">
        <button className="modal-close icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button>
        {complete && role === "borrower" ? (
          <div className="success-panel">
            <span className="success-icon"><CheckCircle2 size={26} /></span><span className="eyebrow">HANDOVER CODE</span><h2 id="return-modal-title">Share this code with {loan.ownerName}</h2><p>The lender enters this one-time code to verify the physical return.</p>
            <div className="otp-display" aria-label={`Return code ${otp}`}>{otp?.slice(0, 3)} {otp?.slice(3)}</div>
            <div className="privacy-note"><KeyRound size={15} /> Code expires in 24 hours. Never share it before handing back the item.</div>
            <button className="primary-button full-button" onClick={onClose}>Done</button>
          </div>
        ) : complete ? (
          <div className="success-panel"><span className="success-icon"><CheckCircle2 size={26} /></span><span className="eyebrow">RETURN VERIFIED</span><h2 id="return-modal-title">Handover confirmed</h2><p>{loan.itemName} is now marked as returned and available again.</p><button className="primary-button full-button" onClick={onClose}>Done</button></div>
        ) : (
          <>
            <span className="eyebrow">{role === "borrower" ? "REPORT A HANDOVER" : "CONFIRM THE HANDOVER"}</span>
            <h2 id="return-modal-title">{role === "borrower" ? "Initiate return" : "Verify return OTP"}</h2>
            <p className="modal-item-name">{loan.itemName} · with {role === "borrower" ? loan.ownerName : loan.borrowerName}</p>
            <form className="modal-form" onSubmit={submit}>
              {role === "borrower" ? <>
                <label>Actual return date & time<input type="datetime-local" value={date} max={new Date().toISOString().slice(0, 16)} onChange={(event) => setDate(event.target.value)} required /></label>
                <label>Physical handover location<span className="input-with-icon"><MapPin size={15} /><input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="e.g. North Library entrance" maxLength={160} required /></span></label>
                <label>Return notes <span className="optional-label">Optional</span><textarea rows="3" maxLength={800} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Condition, handover details..." /></label>
                <label className="file-input-label"><Camera size={16} /> {evidence ? "Evidence photo attached" : "Add photo evidence"} <span className="optional-label">Optional · 2 MB max</span><input type="file" accept="image/*" onChange={handleEvidence} /></label>
              </> : <>
                <div className="otp-help"><KeyRound size={17} /><span>Enter the six-digit code the borrower shared at handover. This code expires after 24 hours and allows up to five attempts.</span></div>
                <label>Six-digit return OTP<input className="otp-input" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" value={enteredOtp} onChange={(event) => setEnteredOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" required /></label>
              </>}
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="primary-button full-button" type="submit" disabled={busy}>{busy ? "Please wait..." : role === "borrower" ? "Report return & generate code" : "Verify return"}</button>
            </form>
            <p className="demo-disclaimer">Demo mode: records persist in this browser’s local storage; this is not a production-secured server.</p>
          </>
        )}
      </section>
    </div>
  );
}
