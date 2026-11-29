import { Check, Clock3, ShieldAlert, ShieldCheck } from "lucide-react";

const steps = [
  { status: "ACTIVE", label: "On loan", icon: Clock3 },
  { status: "AWAITING_VERIFICATION", label: "Return reported", icon: Clock3 },
  { status: "RETURNED", label: "Return verified", icon: ShieldCheck },
];

export default function ReturnStatusTracker({ loan }) {
  const current = loan.status === "RETURN_REPORTED" ? "AWAITING_VERIFICATION" : loan.status;
  const index = current === "ACTIVE" ? 0 : ["RETURNED", "RETURN_VERIFIED"].includes(current) ? 2 : 1;
  const disputed = current === "RETURN_DISPUTED" || current === "DISPUTED";
  return (
    <div className="tracker-wrap" aria-label={`Return status: ${current.replaceAll("_", " ")}`}>
      <div className="tracker">
        {steps.map((step, position) => {
          const Icon = position < index ? Check : step.icon;
          return <div key={step.status} className={`tracker-step ${position <= index ? "tracker-step-done" : ""} ${position === index ? "tracker-step-current" : ""}`}><span className="tracker-node"><Icon size={15} /></span><span>{step.label}</span></div>;
        })}
      </div>
      {disputed && <div className="tracker-dispute"><ShieldAlert size={16} /> Return claim is under review. Your due date and report history are preserved.</div>}
      {current === "AWAITING_VERIFICATION" && <div className="tracker-note">Waiting for the lender to verify. This report alone will not mark the loan overdue.</div>}
    </div>
  );
}
