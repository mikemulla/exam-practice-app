import { Link } from "react-router-dom";
import usePageMetadata from "../hooks/usePageMetadata";

const WEEK = [
  ["Monday", "20 questions on a new topic, then read every explanation", "40 min"],
  ["Tuesday", "Quick review of the topic you scored lowest on, then 10 questions on it", "30 min"],
  ["Wednesday", "20 questions on a second new topic", "40 min"],
  ["Thursday", "Redo Monday's mistakes without looking at the answers", "20 min"],
  ["Friday", "Mixed test across both topics", "30 min"],
  ["Saturday", "Redo the week's mistakes; write one line on why each was wrong", "30 min"],
  ["Sunday", "Rest, or a light read of one quick review", "Optional"],
];

export default function StudyGuidePage() {
  usePageMetadata(
    "How to Revise for Medical Exams with Practice Questions | Bambo",
    "A practical guide to revising for medical school exams with practice questions: retrieval, spacing, mistake lists and a sample weekly plan.",
  );

  return (
    <main className="study-page">
      <article className="study-article">
        <nav aria-label="Breadcrumb" className="study-breadcrumb">
          <Link to="/">Home</Link><span aria-hidden="true"> / </span><span>Study guide</span>
        </nav>

        <header>
          <p className="study-eyebrow">Study guide</p>
          <h1>How to revise for medical exams with practice questions</h1>
          <p className="study-meta">By <Link to="/about">Bambo</Link> · Updated 29 November 2026</p>
          <p className="study-lead">
            Most students revise by rereading notes and highlighting. It feels productive, but it mostly
            tests whether a page looks familiar. Exams ask you to pull an answer out of memory and use it.
            This guide explains how to practise that directly, and how to use Bambo to do it.
          </p>
        </header>

        <section>
          <h2>1. Start with questions, not notes</h2>
          <p>
            Try questions on a topic before you feel ready. Getting some wrong early is useful: it shows you
            exactly which parts you do not know, so your reading afterwards has a purpose. Psychologists call
            this retrieval practice, and it is one of the most reliable ways to make knowledge stick.
          </p>
          <p>
            A simple rule: for every hour of revision, spend at least half of it answering questions or
            explaining answers out loud, and the rest reading.
          </p>
        </section>

        <section>
          <h2>2. Read every explanation, including the ones you got right</h2>
          <p>
            A correct answer can be a lucky guess. Before you open the explanation, say why you chose your
            answer and why each other option is wrong. If you could not explain an option, treat the question
            as one you need to revisit, even if you scored it.
          </p>
        </section>

        <section>
          <h2>3. Keep a list of your mistakes</h2>
          <p>
            Your mistakes are the most valuable part of your revision because they are specific to you. On
            Bambo, the <strong>Fix your mistakes</strong> section collects the questions you got wrong so you can
            retry them later. Outside Bambo, a notebook works: write the question topic and one line on why
            you got it wrong (did not know the fact, misread the stem, or confused two conditions).
          </p>
          <ul>
            <li><strong>Did not know it:</strong> read the quick review, then answer again the next day.</li>
            <li><strong>Misread the question:</strong> slow down and underline what the question actually asks.</li>
            <li><strong>Confused two things:</strong> write a two-column comparison and test yourself on the differences.</li>
          </ul>
        </section>

        <section>
          <h2>4. Space it out</h2>
          <p>
            Coming back to a topic after a gap is harder than repeating it the same evening, and that extra
            effort is what helps you remember it weeks later. A workable pattern is to revisit a topic about
            a day after you first study it, again after a week, and again after three or four weeks. Short,
            regular sessions beat one long session the night before.
          </p>
        </section>

        <section>
          <h2>5. Mix topics once the basics are in place</h2>
          <p>
            When you first learn a topic, practising it on its own is fine. Closer to the exam, mix topics
            together. Real papers do not tell you which chapter a question comes from, and mixed practice
            trains you to recognise the clues that separate one condition from another.
          </p>
        </section>

        <section>
          <h2>6. Practise under time in the last few weeks</h2>
          <p>
            Timing is a skill. In the final weeks, do full-length timed tests so you learn how long you can
            spend on each question and when to move on. Afterwards, look at where you ran out of time as well
            as which questions you got wrong.
          </p>
        </section>

        <section className="study-panel">
          <h2>A sample week</h2>
          <p>This plan covers two topics in about four hours. Adjust the numbers to fit your timetable.</p>
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead><tr><th>Day</th><th>What to do</th><th>Time</th></tr></thead>
              <tbody>{WEEK.map(([day, task, time]) => <tr key={day}><td>{day}</td><td>{task}</td><td>{time}</td></tr>)}</tbody>
            </table>
          </div>
        </section>

        <section>
          <h2>Habits that waste time</h2>
          <ul>
            <li><strong>Rereading the same notes</strong> until they look familiar. Familiar is not the same as remembered.</li>
            <li><strong>Only practising topics you like.</strong> Your weakest topics give the biggest gains.</li>
            <li><strong>Checking the answer straight away</strong> without committing to one first.</li>
            <li><strong>Cramming the night before</strong> and losing sleep. Sleep is when the day's learning is consolidated.</li>
          </ul>
        </section>

        <section className="study-panel">
          <h2>Try it now</h2>
          <p>
            Pick one of the <Link to="/sample-questions">sample questions</Link>, explain your answer before you
            open the explanation, then read the linked <Link to="/quick-reviews">quick review</Link>. Tomorrow,
            try the same question again without looking. That is the whole method in miniature.
          </p>
          <p>
            Want your scores and mistakes saved? <Link to="/user-signup">Create a free account</Link>.
          </p>
        </section>
      </article>
    </main>
  );
}
