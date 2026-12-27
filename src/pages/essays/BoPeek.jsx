import study from "../../assets/bo/dr-bo-study.webp";
import support from "../../assets/bo/dr-bo-support.webp";
import encourage from "../../assets/bo/dr-bo-encourage.webp";
import celebrate from "../../assets/bo/dr-bo-celebrate.webp";
import think from "../../assets/bo/bo-think.webp";
import explain from "../../assets/bo/bo-explain.webp";

const POSES = { study, support, encourage, celebrate, think, explain };

// Bo looking over the top of a card, with one short line. The words are fixed (boMood.js): no AI, no credit.
export default function BoPeek({ pose, say, right = false }) {
  return (
    <div className={`es-peek${right ? " right" : ""}`}>
      <img key={pose} src={POSES[pose]} alt="" width="112" height="112" />
      <p>{say}</p>
    </div>
  );
}
