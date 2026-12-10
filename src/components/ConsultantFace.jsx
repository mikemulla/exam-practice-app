import { consultantPhoto } from "../lib/consultants";

// A consultant's face in a circle. Falls back to initials for any other id.
export default function ConsultantFace({ consultant, size = 44, ring = true }) {
  const photo = consultantPhoto(consultant?.id);
  const style = { width: size, height: size };
  const cls = `ck-face${consultant?.strict ? " strict" : ""}${ring ? " ring" : ""}`;
  if (!photo) return <span className={cls} style={style} aria-hidden="true">{consultant?.initials || "Dr"}</span>;
  return (
    <span className={cls} style={style} aria-hidden="true">
      <img src={photo.face} alt="" width={size} height={size} loading="lazy" decoding="async" />
    </span>
  );
}
