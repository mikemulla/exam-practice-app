import { Link } from "react-router-dom";

// Shown on Bambo practice sets (see lib/practice.js). Students are pointed to the request form
// for their school's own questions.
export function PracticeTag() {
  return <span className="ps-tag" title="Written from the national curriculum (NUC CCMAS), not your school's past questions">Practice set</span>;
}

export default function PracticeSetNote({ compact = false }) {
  return (
    <div className={`ps-note${compact ? " ps-note--compact" : ""}`} role="note">
      <b>Bambo practice set.</b>{" "}
      Written from the national curriculum (NUC CCMAS), not your school&apos;s past questions.{" "}
      {!compact && (
        <>
          Want your school&apos;s own questions here? <Link to="/request-subject">Send them to us</Link> and get 5 AI credits for each upload we accept.
        </>
      )}
    </div>
  );
}
