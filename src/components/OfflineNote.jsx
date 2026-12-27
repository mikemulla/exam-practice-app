import "../styles/offline.css";

// On the results of a test taken from a saved topic.
export default function OfflineNote({ sent }) {
  return (
    <div className="rs-banner tutor" role="status">
      <span>
        {sent
          ? <><b>Sent.</b> This score is in your results, and what you missed is in Review.</>
          : <><b>Saved on this phone.</b> This score sends by itself when you&apos;re back online, and what you missed joins your Review.</>}
        {" "}Offline tests don&apos;t count on the leaderboard.
      </span>
    </div>
  );
}
