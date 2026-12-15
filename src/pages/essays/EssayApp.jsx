import { Navigate, Route, Routes, useParams } from "react-router-dom";
import StudentHeader from "../../components/StudentHeader";
import EssayLibraryPage from "./EssayLibraryPage";
import EssayPaperPage from "./EssayPaperPage";
import EssayQuestionPage from "./EssayQuestionPage";
import EssaySendPage from "./EssaySendPage";
import "../../styles/dashboard.css";
import "../../styles/student.css";
import "../../styles/essay.css";

// A fresh page for every question or paper, so nothing typed carries over to the next one.
function Question() {
  const { id } = useParams();
  return <EssayQuestionPage key={id} id={id} />;
}
function Paper() {
  const { id } = useParams();
  return <EssayPaperPage key={id} />;
}

// Study ▾ → Essay past questions (/essays/*).
export default function EssayApp() {
  return (
    <div className="db">
      <StudentHeader active="essays" />
      <Routes>
        <Route index element={<EssayLibraryPage />} />
        <Route path="paper/:id" element={<Paper />} />
        <Route path="q/:id" element={<Question />} />
        <Route path="send" element={<EssaySendPage />} />
        <Route path="*" element={<Navigate to="/essays" replace />} />
      </Routes>
    </div>
  );
}
