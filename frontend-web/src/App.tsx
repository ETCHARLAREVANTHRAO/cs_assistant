import { Suspense, lazy } from 'react';
import { BrowserRouter, HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';

const Login = lazy(() => import('./pages/Login'));
const Landing = lazy(() => import('./pages/Landing'));
const Chat = lazy(() => import('./pages/Chat'));
const Documents = lazy(() => import('./pages/Documents'));
const Learning = lazy(() => import('./pages/Learning'));
const LearningLesson = lazy(() => import('./pages/LearningLesson'));
const Doubts = lazy(() => import('./pages/Doubts'));
const RevisionPlanner = lazy(() => import('./pages/RevisionPlanner'));
const Resources = lazy(() => import('./pages/Resources'));
const AIFeatures = lazy(() => import('./pages/AIFeatures'));
const Home = lazy(() => import('./pages/Home'));
const Messages = lazy(() => import('./pages/Messages'));
const Community = lazy(() => import('./pages/Community'));
const ExamInfo = lazy(() => import('./pages/ExamInfo'));
const Motivation = lazy(() => import('./pages/Motivation'));
const Revision = lazy(() => import('./pages/Revision'));
const QuizSetup = lazy(() => import('./pages/QuizSetup'));
const QuizResults = lazy(() => import('./pages/QuizResults'));
const MockTestSession = lazy(() => import('./pages/MockTestSession'));
const MockTestResults = lazy(() => import('./pages/MockTestResults'));
const PYQHome = lazy(() => import('./pages/PYQHome'));
const PYQInstructions = lazy(() => import('./pages/PYQInstructions'));
const PYQSession = lazy(() => import('./pages/PYQSession'));
const PYQResult = lazy(() => import('./pages/PYQResult'));
const PYQReview = lazy(() => import('./pages/PYQReview'));
const Progress = lazy(() => import('./pages/Progress'));
const Downloads = lazy(() => import('./pages/Downloads'));
const Settings = lazy(() => import('./pages/Settings'));
const Account = lazy(() => import('./pages/Account'));
const Billing = lazy(() => import('./pages/Billing'));
const Research = lazy(() => import('./pages/Research'));
const ResumeBuilder = lazy(() => import('./pages/ResumeBuilder'));
const UsageDashboard = lazy(() => import('./pages/UsageDashboard'));
const AdminDriveSync = lazy(() => import('./pages/AdminDriveSync'));
const AdminContent = lazy(() => import('./pages/AdminContent'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const MockInterview = lazy(() => import('./pages/MockInterview'));
const AlgorithmVisualizer = lazy(() => import('./pages/AlgorithmVisualizer'));
const Flashcards = lazy(() => import('./pages/Flashcards'));
const SpeedBattle = lazy(() => import('./pages/SpeedBattle'));
const RankPredictor = lazy(() => import('./pages/RankPredictor'));
const OfflineAI = lazy(() => import('./pages/OfflineAI'));
const CalculatorTrainer = lazy(() => import('./pages/CalculatorTrainer'));
const AutomataStudio = lazy(() => import('./pages/AutomataStudio'));
const KnowledgeGraph = lazy(() => import('./pages/KnowledgeGraph'));
const CodeSandbox = lazy(() => import('./pages/CodeSandbox'));
const AudioStudy = lazy(() => import('./pages/AudioStudy'));
const NotesScanner = lazy(() => import('./pages/NotesScanner'));
const GitHubAnalyzer = lazy(() => import('./pages/GitHubAnalyzer'));
const ProjectStudio = lazy(() => import('./pages/ProjectStudio'));
const TechnologyWorkbench = lazy(() => import('./pages/TechnologyWorkbench'));

// "/" always shows the public landing page — no redirect needed here

function AppRoutes() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background text-text-muted flex items-center justify-center">Loading...</div>}>
      <Routes>
        {/* Public routes */}
        <Route path="/landing" element={<Landing />} />
        <Route path="/login" element={<Login />} />

        {/* Protected routes */}
        <Route path="/home" element={<ProtectedRoute><Home /></ProtectedRoute>} />
        <Route path="/feed" element={<ProtectedRoute><Home /></ProtectedRoute>} />
        <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
        <Route path="/chat" element={<ProtectedRoute><Chat /></ProtectedRoute>} />
        <Route path="/documents" element={<ProtectedRoute><Documents /></ProtectedRoute>} />
        <Route path="/learning" element={<ProtectedRoute><Learning /></ProtectedRoute>} />
        <Route path="/learning/lessons/:namespace/:lessonSlug" element={<ProtectedRoute><LearningLesson /></ProtectedRoute>} />
        <Route path="/doubts" element={<ProtectedRoute><Doubts /></ProtectedRoute>} />
        <Route path="/revision-planner" element={<ProtectedRoute><RevisionPlanner /></ProtectedRoute>} />
        <Route path="/resources" element={<ProtectedRoute><Resources /></ProtectedRoute>} />
        <Route path="/ai" element={<ProtectedRoute><AIFeatures /></ProtectedRoute>} />
        <Route path="/community" element={<ProtectedRoute><Community /></ProtectedRoute>} />
        <Route path="/exam-info" element={<ProtectedRoute><ExamInfo /></ProtectedRoute>} />
        <Route path="/motivation" element={<ProtectedRoute><Motivation /></ProtectedRoute>} />
        <Route path="/revision" element={<ProtectedRoute><Revision /></ProtectedRoute>} />
        <Route path="/quiz" element={<ProtectedRoute><QuizSetup /></ProtectedRoute>} />
        <Route path="/quiz/results" element={<ProtectedRoute><QuizResults /></ProtectedRoute>} />
        <Route path="/mock-test" element={<ProtectedRoute><MockTestSession /></ProtectedRoute>} />
        <Route path="/mock-test/results" element={<ProtectedRoute><MockTestResults /></ProtectedRoute>} />
        <Route path="/pyq" element={<ProtectedRoute><PYQHome /></ProtectedRoute>} />
        <Route path="/pyq/:paperId/instructions" element={<ProtectedRoute><PYQInstructions /></ProtectedRoute>} />
        <Route path="/pyq/attempt/:attemptId" element={<ProtectedRoute><PYQSession /></ProtectedRoute>} />
        <Route path="/pyq/result/:attemptId" element={<ProtectedRoute><PYQResult /></ProtectedRoute>} />
        <Route path="/pyq/review/:attemptId" element={<ProtectedRoute><PYQReview /></ProtectedRoute>} />
        <Route path="/progress" element={<ProtectedRoute><Progress /></ProtectedRoute>} />
        <Route path="/downloads" element={<ProtectedRoute><Downloads /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
        <Route path="/account" element={<ProtectedRoute><Account /></ProtectedRoute>} />
        <Route path="/billing" element={<ProtectedRoute><Billing /></ProtectedRoute>} />
        <Route path="/research" element={<ProtectedRoute><Research /></ProtectedRoute>} />
        <Route path="/resume" element={<ProtectedRoute><ResumeBuilder /></ProtectedRoute>} />
        <Route path="/resume-builder" element={<ProtectedRoute><ResumeBuilder /></ProtectedRoute>} />
        <Route path="/interview" element={<ProtectedRoute><MockInterview /></ProtectedRoute>} />
        <Route path="/algorithms" element={<ProtectedRoute><AlgorithmVisualizer /></ProtectedRoute>} />
        <Route path="/flashcards" element={<ProtectedRoute><Flashcards /></ProtectedRoute>} />
        <Route path="/battle" element={<ProtectedRoute><SpeedBattle /></ProtectedRoute>} />
        <Route path="/predictor" element={<ProtectedRoute><RankPredictor /></ProtectedRoute>} />
        <Route path="/offline-ai" element={<ProtectedRoute><OfflineAI /></ProtectedRoute>} />
        <Route path="/calculator" element={<ProtectedRoute><CalculatorTrainer /></ProtectedRoute>} />
        <Route path="/automata" element={<ProtectedRoute><AutomataStudio /></ProtectedRoute>} />
        <Route path="/knowledge-graph" element={<ProtectedRoute><KnowledgeGraph /></ProtectedRoute>} />
        <Route path="/sandbox" element={<ProtectedRoute><CodeSandbox /></ProtectedRoute>} />
        <Route path="/audio-study" element={<ProtectedRoute><AudioStudy /></ProtectedRoute>} />
        <Route path="/notes-scanner" element={<ProtectedRoute><NotesScanner /></ProtectedRoute>} />
        <Route path="/github-analyzer" element={<ProtectedRoute><GitHubAnalyzer /></ProtectedRoute>} />
        <Route path="/projects/:projectId?" element={<ProtectedRoute><ProjectStudio /></ProtectedRoute>} />
        <Route path="/technology-workbench" element={<ProtectedRoute><TechnologyWorkbench /></ProtectedRoute>} />
        <Route path="/usage" element={<ProtectedRoute><UsageDashboard /></ProtectedRoute>} />
        {/* Admin only routes */}
        <Route path="/admin/drive-sync" element={<AdminRoute><AdminDriveSync /></AdminRoute>} />
        <Route path="/admin/content" element={<AdminRoute><AdminContent /></AdminRoute>} />
        <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboard /></AdminRoute>} />

        {/* Root: shows public landing page */}
        <Route path="/" element={<Landing />} />
        {/* Unknown routes fall back to landing */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

function App() {
  const Router = window.location.protocol === 'file:' ? HashRouter : BrowserRouter;

  return (
    <Router>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </Router>
  );
}

export default App;
