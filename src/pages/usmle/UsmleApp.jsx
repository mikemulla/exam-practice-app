import { Route, Routes, useParams } from "react-router-dom";
import UsmleTestPage from "./UsmleTestPage";
import UsmleCreatePage from "./UsmleCreatePage";
import { UsmleHubPage, UsmleHistoryPage, UsmlePerformancePage } from "./UsmlePages";
import { UsmleFlashcardsPage, UsmleCardReviewPage, UsmleAssessmentPage, UsmleReportPage } from "./UsmleStudyPages";
import UsmleNotebookPage from "./UsmleNotebookPage";
import { UsmleCoListPage, UsmleCoBlockPage } from "./UsmleCoBlockPage";
import NotFoundPage from "../NotFoundPage";
import { useVisibleViewport } from "./usmleKit";
import "../../styles/dashboard.css";
import "../../styles/usmle.css";

// Clinical ▾ → USMLE preparation. Loaded only when a student opens it.
export default function UsmleApp() {
  useVisibleViewport();
  return (
    <Routes>
      <Route index element={<UsmleHubPage />} />
      <Route path="create" element={<UsmleCreatePage />} />
      <Route path="test/:id" element={<TestPage />} />
      <Route path="tests" element={<UsmleHistoryPage />} />
      <Route path="performance" element={<UsmlePerformancePage />} />
      <Route path="flashcards" element={<UsmleFlashcardsPage />} />
      <Route path="flashcards/review" element={<UsmleCardReviewPage />} />
      <Route path="assessment" element={<UsmleAssessmentPage />} />
      <Route path="assessment/:id" element={<UsmleReportPage />} />
      <Route path="notebook" element={<UsmleNotebookPage />} />
      <Route path="co" element={<UsmleCoListPage />} />
      <Route path="co/:code" element={<UsmleCoBlockPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

// A fresh page for each block, so moving to a twin question and back starts clean.
function TestPage() {
  const { id } = useParams();
  return <UsmleTestPage key={id} />;
}
