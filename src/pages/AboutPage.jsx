import { Link, useNavigate } from "react-router-dom";
import BlobBackground from "../components/BlobBackground";
import usePageMetadata from "../hooks/usePageMetadata";

function ChevronRight() {
  return (
    <svg width="16" height="16" viewBox="0 0 14 14" fill="none">
      <path
        d="M5 3l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const FEATURES = [
  {
    icon: "📝",
    title: "Questions by topic",
    text: "Pick a subject and topic, answer exam-style questions, and see an explanation for every option, not just the right one.",
  },
  {
    icon: "📖",
    title: "Quick reviews",
    text: "Short notes on each topic that you can read in a few minutes before or after a test. The public ones include a worked example and references.",
  },
  {
    icon: "🔁",
    title: "Your mistakes, saved",
    text: "Questions you get wrong are kept in one place so you can retry them later instead of hunting through old tests.",
  },
  {
    icon: "📊",
    title: "Progress you can see",
    text: "Scores, streaks and weak topics are tracked on your dashboard, so you know where to spend your next hour.",
  },
  {
    icon: "📩",
    title: "Ask for a topic",
    text: "If a subject or topic you need is missing, request it. Requests decide what gets added next.",
  },
  {
    icon: "⚕️",
    title: "For revision only",
    text: "Bambo is for studying and exam practice. It is not a guide to treating real patients.",
  },
];

const TRUST_POINTS = [
  {
    title: "Who runs Bambo",
    text: "Bambo is built and run by a medical student at Lagos State University College of Medicine (LASUCOM). It is an independent project, not an official LASUCOM resource.",
  },
  {
    title: "Who it is for",
    text: "Mainly LASUCOM students, but the public reviews, sample questions and study guide are free for any medical student to use.",
  },
  {
    title: "How the content is written",
    text: "Questions and notes are drafted with the help of AI tools and have not been reviewed by a qualified doctor. Use them alongside your lectures and current local guidance.",
  },
  {
    title: "How to reach us",
    text: "Use the contact form or email bamboexam@gmail.com for feedback, corrections, topic requests or problems with your account.",
  },
];

const S = {
  page: {
    minHeight: "100vh",
    background: "var(--bg-primary)",
    position: "relative",
    overflow: "hidden",
  },

  inner: {
    position: "relative",
    zIndex: 1,
    maxWidth: "1080px",
    margin: "0 auto",
    padding: "2.5rem 1.25rem 4rem",
  },
  backBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    marginBottom: "1.5rem",
    padding: "7px 14px",
    border: "0.5px solid var(--border-color)",
    borderRadius: "8px",
    background: "var(--bg-secondary)",
    color: "var(--text-secondary)",
    fontSize: "13px",
    fontWeight: "500",
    cursor: "pointer",
    transition: "all 0.2s",
  },
  hero: {
    background: "var(--bg-secondary)",
    border: "0.5px solid var(--border-color)",
    borderRadius: "20px",
    padding: "2.5rem",
    marginBottom: "2rem",
  },
  eyebrow: {
    display: "inline-block",
    fontSize: "11px",
    fontWeight: "600",
    color: "var(--button-primary)",
    background: "var(--surface-alt)",
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    padding: "6px 12px",
    borderRadius: "999px",
    marginBottom: "1rem",
  },
  title: {
    margin: 0,
    color: "var(--text-primary)",
    fontSize: "clamp(30px, 5.5vw, 46px)",
    lineHeight: 1.1,
    letterSpacing: "-0.03em",
    fontWeight: 600,
    maxWidth: "720px",
  },
  subtitle: {
    margin: "1rem 0 0",
    color: "var(--text-secondary)",
    fontSize: "15px",
    lineHeight: 1.75,
    maxWidth: "620px",
  },
  actions: {
    display: "flex",
    gap: "12px",
    flexWrap: "wrap",
    marginTop: "1.75rem",
  },
  primaryLink: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: "11px 18px",
    borderRadius: "10px",
    background: "var(--button-primary)",
    color: "#fff",
    textDecoration: "none",
    fontWeight: 600,
    fontSize: "13.5px",
    letterSpacing: "-0.01em",
    transition: "transform 0.15s",
  },
  secondaryLink: {
    padding: "11px 18px",
    borderRadius: "10px",
    background: "var(--surface-alt)",
    color: "var(--button-primary)",
    textDecoration: "none",
    fontWeight: 600,
    fontSize: "13.5px",
    letterSpacing: "-0.01em",
    transition: "transform 0.15s",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
    gap: "16px",
  },
  card: {
    background: "var(--bg-secondary)",
    border: "0.5px solid var(--border-color)",
    borderRadius: "14px",
    padding: "1.5rem",
    transition: "all 0.2s ease",
  },
  cardHover: {
    borderColor: "rgba(24, 95, 165, 0.25)",
    boxShadow: "0 8px 32px rgba(24,95,165,0.10), 0 2px 8px rgba(0,0,0,0.06)",
    transform: "translateY(-2px)",
  },
  iconBubble: {
    width: "44px",
    height: "44px",
    borderRadius: "11px",
    background: "var(--surface-alt)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: "1.1rem",
    fontSize: "20px",
  },
  cardTitle: {
    margin: "0 0 8px",
    color: "var(--text-primary)",
    fontSize: "16px",
    fontWeight: 600,
    letterSpacing: "-0.01em",
  },
  cardText: {
    margin: 0,
    color: "var(--text-secondary)",
    fontSize: "13.5px",
    lineHeight: 1.7,
  },
  statement: {
    maxWidth: "1080px",
    margin: "2rem auto 0",
    background: "var(--button-primary)",
    borderRadius: "20px",
    padding: "2.25rem",
    color: "#fff",
  },
  sectionTitle: {
    margin: "0 0 10px",
    fontSize: "20px",
    fontWeight: 600,
  },
  sectionText: {
    margin: 0,
    opacity: 0.92,
    lineHeight: 1.8,
    fontSize: "14.5px",
    maxWidth: "760px",
  },
  infoGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
    gap: "16px",
    marginTop: "2rem",
  },
  infoCard: {
    background: "var(--bg-secondary)",
    border: "0.5px solid var(--border-color)",
    borderRadius: "14px",
    padding: "1.5rem",
  },
};

function FeatureCard({ item, index }) {
  return (
    <div
      className="about-card-enter"
      style={{ ...S.card, animationDelay: `${index * 50}ms` }}
      onMouseEnter={(e) => Object.assign(e.currentTarget.style, S.cardHover)}
      onMouseLeave={(e) =>
        Object.assign(e.currentTarget.style, {
          borderColor: "var(--border-color)",
          boxShadow: "none",
          transform: "translateY(0)",
        })
      }
    >
      <div style={S.iconBubble}>{item.icon}</div>
      <h2 style={S.cardTitle}>{item.title}</h2>
      <p style={S.cardText}>{item.text}</p>
    </div>
  );
}

function AboutPage() {
  const navigate = useNavigate();
  usePageMetadata(
    "About Bambo Exam Practice | Bambo",
    "Who runs Bambo, what it offers LASUCOM and other medical students, how the content is written, and how to report a mistake.",
  );

  return (
    <>
      <style>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(14px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      <main style={S.page}>
        <BlobBackground amount="balanced" orientation="wide" />

        <div style={S.inner}>
          <button
            onClick={() => navigate("/")}
            style={S.backBtn}
            onMouseEnter={(e) =>
              (e.currentTarget.style.backgroundColor = "var(--surface-alt)")
            }
            onMouseLeave={(e) =>
              (e.currentTarget.style.backgroundColor = "var(--bg-secondary)")
            }
          >
            ← Back
          </button>

          <section className="about-hero" style={S.hero}>
            <span style={S.eyebrow}>About Bambo Exam Practice</span>
            <h1 style={S.title}>Practice questions made by a medical student, for medical students.</h1>
            <p style={S.subtitle}>
              Revising for medical exams usually means juggling lecture slides,
              past questions and notes, with no easy way to tell which topics
              you actually know. Bambo puts
              questions, explanations and short notes for each topic in one
              place, and keeps track of what you get wrong.
            </p>

            <div style={S.actions}>
              <Link
                className="about-primary-link"
                to="/user-signup"
                style={S.primaryLink}
              >
                <span>Create account</span>
                <ChevronRight />
              </Link>
              <Link to="/contact" style={S.secondaryLink}>
                Contact us
              </Link>
            </div>
          </section>

          <section style={S.grid}>
            {FEATURES.map((item, i) => (
              <FeatureCard key={item.title} item={item} index={i} />
            ))}
          </section>

          <section style={S.statement}>
            <h2 style={S.sectionTitle}>Why it exists</h2>
            <p style={S.sectionText}>
              Reading notes over and over feels like studying, but exams ask you
              to recall and apply what you know. Bambo is built around answering
              questions, understanding why each option is right or wrong, and
              coming back to your mistakes. It is free to start, and the public
              material is open to anyone.
            </p>
          </section>

          <section id="editorial" style={S.statement}><h2 style={S.sectionTitle}>Sources, limits and corrections</h2><p style={S.sectionText}>Bambo is an independent student project. It is not published by LASUCOM or any examination body, and it does not cover the whole syllabus, so check your course outline for what you need.</p><p style={S.sectionText}>The notes are written with AI assistance and have not been reviewed by a qualified doctor. Each review lists the references it draws on, and those organisations do not endorse Bambo. The date on a review shows when it was last edited, not that it was clinically checked. "Bambo" is used as the author name; no professional qualification is claimed.</p><p style={S.sectionText}>If you spot a mistake, send the review title, the sentence you think is wrong and a source through the <Link to="/contact">contact form</Link> or to <a href="mailto:bamboexam@gmail.com">bamboexam@gmail.com</a>. Corrections are made as soon as they are confirmed.</p></section>
          <section style={S.infoGrid}>
            {TRUST_POINTS.map((item) => (
              <article style={S.infoCard} key={item.title}>
                <h2 style={S.cardTitle}>{item.title}</h2>
                <p style={S.cardText}>{item.text}</p>
              </article>
            ))}
          </section>
        </div>
      </main>
    </>
  );
}

export default AboutPage;
