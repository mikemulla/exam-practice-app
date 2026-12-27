import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import RouteMetadata from "./components/RouteMetadata";
import HomePage from "./pages/HomePage";
import AdminPage from "./pages/AdminPage";
import UserPage from "./pages/UserPage";
import SettingsPage from "./pages/SettingsPage";
import AdminLeaderboardPage from "./pages/AdminLeaderboardPage";
import AdminGrowthPage from "./pages/AdminGrowthPage";
import AdminPicturesPage from "./pages/AdminPicturesPage";
import AdminAiPicturesPage from "./pages/AdminAiPicturesPage";
import AddQuestionPage from "./pages/AddQuestionPage";
import ManageQuestionsPage from "./pages/ManageQuestionsPage";
import SubjectTestPage from "./pages/SubjectTestPage";
import SubjectRequestPage from "./pages/SubjectRequestPage";
import TopicSelectionPage from "./pages/TopicSelectionPage";
import AdminLoginPage from "./pages/AdminLoginPage";
import ProtectedAdminRoute from "./components/ProtectedAdminRoute";
import AdminQuestionReportsPage from "./pages/AdminQuestionReportsPage";
import MistakesPage from "./pages/MistakesPage";
import ClerkingPage from "./pages/ClerkingPage";
import ClerkingSessionPage from "./pages/ClerkingSessionPage";
import EmailPreferencesPage from "./pages/EmailPreferencesPage";
import AdminDigestPage from "./pages/AdminDigestPage";
import AdminRequestsPage from "./pages/AdminRequestdPage";
import AdminUsersPage from "./pages/AdminUsersPage";
import AdminNotifyUsersPage from "./pages/AdminNotifyUsersPage";
import UserLoginPage from "./pages/UserLoginPage";
import UserSignupPage from "./pages/UserSignupPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import ProtectedUserRoute from "./components/ProtectedUserRoute";
import UserDashboardPage from "./pages/UserDashboardPage";
import AdminCoursesPage from "./pages/AdminCoursesPage";
import NotFoundPage from "./pages/NotFoundPage";
import AccessDeniedPage from "./pages/AccessDeniedPage";
import ServerErrorPage from "./pages/ServerErrorPage";
import NetworkErrorPage from "./pages/NetworkErrorPage";
import ContactPage from "./pages/ContactPage";
import TermsPage from "./pages/TermsPage";
import PrivacyPolicyPage from "./pages/PrivacyPolicyPage";
import AboutPage from "./pages/AboutPage";
import QuickReviewListPage from "./pages/QuickReviewListPage";
import QuickReviewDetailPage from "./pages/QuickReviewDetailPage";
import AdminQuickReviewsPage from "./pages/AdminQuickReviewsPage";
import PublicLayout from "./components/PublicLayout";
import PublicQuickReviewsPage from "./pages/PublicQuickReviewsPage";
import PublicQuickReviewDetailPage from "./pages/PublicQuickReviewDetailPage";
import SampleQuestionsPage from "./pages/SampleQuestionsPage";
import StudyGuidePage from "./pages/StudyGuidePage";
import BamboLoader from "./components/BamboLoader";
import JoinPage from "./pages/JoinPage";
import ChallengePage from "./pages/ChallengePage";
import SavedPage from "./pages/SavedPage"; // saved for offline: must be in the main bundle
import OfflineGuard from "./components/OfflineGuard";

// three.js is large, so the 3D viewers are only downloaded when someone opens them.
import { AnatomyNotesIndex, AnatomyNotesRegion } from "./anatomy/AnatomyNotesPage";
import SupportChat from "./components/SupportChat"; // floating help chat on student pages
const AnatomyLibraryPage = lazy(() => import("./anatomy/AnatomyLibraryPage"));
const RegionViewer = lazy(() => import("./anatomy/RegionViewer"));
const KneeJointViewer = lazy(() => import("./anatomy/KneeJointViewer")); // By joint: knee ligaments + menisci
const JointViewer = lazy(() => import("./anatomy/JointViewer")); // By joint: elbow, ankle, shoulder, hip, wrist
const AnatomyGuesserPage = lazy(() => import("./anatomy/AnatomyGuesserPage")); // 3D Anatomy Guesser game
const AnatomyViewer = lazy(() => import("./anatomy/AnatomyViewer")); // fetal development viewer
const UsmleApp = lazy(() => import("./pages/usmle/UsmleApp")); // Clinical ▾ → USMLE preparation
const AdminUsmlePage = lazy(() => import("./pages/AdminUsmlePage")); // Admin → USMLE preparation
const AdFreePage = lazy(() => import("./pages/AdFreePage")); // ₦1,000 for 30 days without ads
const CreditsPage = lazy(() => import("./pages/CreditsPage")); // buy AI credits (tutor and Bo on essays)
const AdminPaymentsPage = lazy(() => import("./pages/AdminPaymentsPage")); // Admin → Payments
const AdminSupportPage = lazy(() => import("./pages/AdminSupportPage")); // Admin → Support chats
const EssayApp = lazy(() => import("./pages/essays/EssayApp")); // Study ▾ → Essay past questions
const StudyPlanPage = lazy(() => import("./pages/StudyPlanPage")); // Study ▾ → Study planner
const PqInsightsPage = lazy(() => import("./pages/PqInsightsPage")); // Study ▾ → PQ insights
const AdminEventsPage = lazy(() => import("./pages/AdminEventsPage")); // Admin → Upcoming events
const AdminEssaysPage = lazy(() => import("./pages/AdminEssaysPage")); // Admin → Essay past questions

export function AppRoutes() {
  return (
    <>
      <RouteMetadata />
      <OfflineGuard />
      <Routes>
        {/* Public routes */}
        <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
        <Route path="/privacy-policy" element={<Navigate to="/privacy" replace />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/quick-reviews" element={<PublicQuickReviewsPage />} />
        <Route
          path="/quick-reviews/:slug"
          element={<PublicQuickReviewDetailPage />}
        />
        <Route path="/sample-questions" element={<SampleQuestionsPage />} />
        <Route path="/study-guide" element={<StudyGuidePage />} />
        <Route path="/anatomy-notes" element={<AnatomyNotesIndex />} />
        <Route path="/anatomy-notes/:region" element={<AnatomyNotesRegion />} />
        </Route>
        <Route path="/admin-login" element={<AdminLoginPage />} />
        <Route path="/user-login" element={<UserLoginPage />} />
        <Route path="/user-signup" element={<UserSignupPage />} />
        <Route path="/join/:code" element={<JoinPage />} />
        <Route path="/c/:code" element={<ChallengePage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/email-preferences" element={<EmailPreferencesPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
        {/* Protected user routes */}
        <Route
          path="/user-dashboard"
          element={
            <ProtectedUserRoute>
              <UserDashboardPage />
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/saved"
          element={
            <ProtectedUserRoute>
              <SavedPage />
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedUserRoute>
              <SettingsPage />
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/ad-free"
          element={
            <ProtectedUserRoute>
              <Suspense fallback={<BamboLoader message="Opening" />}>
                <AdFreePage />
              </Suspense>
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/credits"
          element={
            <ProtectedUserRoute>
              <Suspense fallback={<BamboLoader message="Opening" />}>
                <CreditsPage />
              </Suspense>
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/admin-leaderboard"
          element={
            <ProtectedAdminRoute>
              <AdminLeaderboardPage />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin-growth"
          element={
            <ProtectedAdminRoute>
              <AdminGrowthPage />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin-pictures"
          element={
            <ProtectedAdminRoute>
              <AdminPicturesPage />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin-ai-pictures"
          element={
            <ProtectedAdminRoute>
              <AdminAiPicturesPage />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin-events"
          element={
            <ProtectedAdminRoute>
              <Suspense fallback={<BamboLoader />}>
                <AdminEventsPage />
              </Suspense>
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/user"
          element={
            <ProtectedUserRoute>
              <UserPage />
            </ProtectedUserRoute>
          }
        />
        {/* 3D anatomy: the library and region viewers are open to everyone */}
        <Route
          path="/anatomy"
          element={
            <Suspense fallback={<BamboLoader />}>
              <AnatomyLibraryPage />
            </Suspense>
          }
        />
        <Route
          path="/anatomy/guesser"
          element={
            <Suspense fallback={<BamboLoader />}>
              <AnatomyGuesserPage />
            </Suspense>
          }
        />
        <Route
          path="/anatomy/knee"
          element={
            <Suspense fallback={<BamboLoader />}>
              <KneeJointViewer />
            </Suspense>
          }
        />
        <Route
          path="/anatomy/elbow"
          element={<Suspense fallback={<BamboLoader />}><JointViewer jointSlug="elbow" /></Suspense>}
        />
        <Route
          path="/anatomy/ankle"
          element={<Suspense fallback={<BamboLoader />}><JointViewer jointSlug="ankle" /></Suspense>}
        />
        <Route
          path="/anatomy/shoulder"
          element={<Suspense fallback={<BamboLoader />}><JointViewer jointSlug="shoulder" /></Suspense>}
        />
        <Route
          path="/anatomy/hip"
          element={<Suspense fallback={<BamboLoader />}><JointViewer jointSlug="hip" /></Suspense>}
        />
        <Route
          path="/anatomy/wrist"
          element={<Suspense fallback={<BamboLoader />}><JointViewer jointSlug="wrist" /></Suspense>}
        />
        <Route
          path="/anatomy/:region"
          element={
            <Suspense fallback={<BamboLoader />}>
              <RegionViewer />
            </Suspense>
          }
        />
        <Route
          path="/anatomy/fetal-development"
          element={
            <ProtectedUserRoute>
              <Suspense fallback={<BamboLoader />}>
                <AnatomyViewer />
              </Suspense>
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/mistakes"
          element={
            <ProtectedUserRoute>
              <MistakesPage />
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/study-plan"
          element={
            <ProtectedUserRoute>
              <Suspense fallback={<BamboLoader />}>
                <StudyPlanPage />
              </Suspense>
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/pq-insights"
          element={
            <ProtectedUserRoute>
              <Suspense fallback={<BamboLoader />}>
                <PqInsightsPage />
              </Suspense>
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/pq-insights/:topicId"
          element={
            <ProtectedUserRoute>
              <Suspense fallback={<BamboLoader />}>
                <PqInsightsPage />
              </Suspense>
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/clerking"
          element={
            <ProtectedUserRoute>
              <ClerkingPage />
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/clerking/session/:id"
          element={
            <ProtectedUserRoute>
              <ClerkingSessionPage />
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/essays/*"
          element={
            <ProtectedUserRoute>
              <Suspense fallback={<BamboLoader message="Opening essay past questions" tip="Tip: jot your own points first, even rough ones. Comparing them with the answer is how it sticks." />}>
                <EssayApp />
              </Suspense>
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/usmle/*"
          element={
            <ProtectedUserRoute>
              <Suspense fallback={<BamboLoader message="Opening USMLE preparation" tip="Tip: timed mode gives you 90 seconds a question, the same pace as the real exam." />}>
                <UsmleApp />
              </Suspense>
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/request-subject"
          element={
            <ProtectedUserRoute>
              <SubjectRequestPage />
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/subject/:subjectId/topics"
          element={
            <ProtectedUserRoute>
              <TopicSelectionPage />
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/test/challenge/:code"
          element={
            <ProtectedUserRoute>
              <SubjectTestPage />
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/test/subject/:subjectId"
          element={
            <ProtectedUserRoute>
              <SubjectTestPage />
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/subject/:subjectId/quick-review"
          element={
            <ProtectedUserRoute>
              <QuickReviewListPage />
            </ProtectedUserRoute>
          }
        />

        <Route
          path="/quick-review/topic/:topicId"
          element={
            <ProtectedUserRoute>
              <QuickReviewDetailPage />
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/test/topic/:topicId"
          element={
            <ProtectedUserRoute>
              <SubjectTestPage />
            </ProtectedUserRoute>
          }
        />
        <Route
          path="/test/:subjectId"
          element={
            <ProtectedUserRoute>
              <SubjectTestPage />
            </ProtectedUserRoute>
          }
        />

        {/* Protected admin routes */}
        <Route
          path="/admin"
          element={
            <ProtectedAdminRoute>
              <AdminPage />
            </ProtectedAdminRoute>
          }
        />
        <Route path="/add-subject" element={<Navigate to="/admin-courses" replace />} />
        <Route
          path="/admin-quick-reviews"
          element={
            <ProtectedAdminRoute>
              <AdminQuickReviewsPage />
            </ProtectedAdminRoute>
          }
        />
        <Route path="/add-topic" element={<Navigate to="/admin-courses" replace />} />
        <Route
          path="/add-question"
          element={
            <ProtectedAdminRoute>
              <AddQuestionPage />
            </ProtectedAdminRoute>
          }
        />
        <Route path="/bulk-import" element={<Navigate to="/add-question?tab=bulk" replace />} />
        <Route path="/manage-subjects" element={<Navigate to="/admin-courses" replace />} />
        <Route path="/manage-topics" element={<Navigate to="/admin-courses" replace />} />
        <Route
          path="/admin-digest"
          element={
            <ProtectedAdminRoute>
              <AdminDigestPage />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin-usmle"
          element={
            <ProtectedAdminRoute>
              <Suspense fallback={<BamboLoader message="Opening USMLE admin" />}>
                <AdminUsmlePage />
              </Suspense>
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin-essays"
          element={
            <ProtectedAdminRoute>
              <Suspense fallback={<BamboLoader message="Opening essay papers" />}>
                <AdminEssaysPage />
              </Suspense>
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin-support"
          element={
            <ProtectedAdminRoute>
              <Suspense fallback={<BamboLoader message="Opening chats" />}>
                <AdminSupportPage />
              </Suspense>
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin-payments"
          element={
            <ProtectedAdminRoute>
              <Suspense fallback={<BamboLoader message="Opening payments" />}>
                <AdminPaymentsPage />
              </Suspense>
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin-reports"
          element={
            <ProtectedAdminRoute>
              <AdminQuestionReportsPage />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin-requests"
          element={
            <ProtectedAdminRoute>
              <AdminRequestsPage />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/manage-questions"
          element={
            <ProtectedAdminRoute>
              <ManageQuestionsPage />
            </ProtectedAdminRoute>
          }
        />
        <Route path="/admin-user-management" element={<Navigate to="/admin-users" replace />} />
        <Route
          path="/admin-notifications"
          element={
            <ProtectedAdminRoute>
              <AdminNotifyUsersPage />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin-courses"
          element={
            <ProtectedAdminRoute>
              <AdminCoursesPage />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin-users"
          element={
            <ProtectedAdminRoute>
              <AdminUsersPage />
            </ProtectedAdminRoute>
          }
        />
        <Route path="/403" element={<AccessDeniedPage />} />
        <Route path="/500" element={<ServerErrorPage />} />
        <Route path="/network-error" element={<NetworkErrorPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <SupportChat />
    </>
  );
}

function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>;
}

export default App;
