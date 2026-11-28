import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { CourseLayout } from './components/layout/CourseLayout';
import Home from './pages/Home';
import ChapterPage from './pages/ChapterPage';
import LessonPage from './pages/LessonPage';
import ChallengePage from './pages/ChallengePage';
import QuizPage from './pages/QuizPage';
import NotFound from './pages/NotFound';

const PlaygroundPage = lazy(() => import('./pages/PlaygroundPage'));
const ReferencePage = lazy(() => import('./pages/ReferencePage'));
const WidgetGallery = lazy(() => import('./pages/WidgetGallery'));

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Home />} />
        <Route
          path="playground"
          element={
            <Suspense fallback={null}>
              <PlaygroundPage />
            </Suspense>
          }
        />
        <Route
          path="reference"
          element={
            <Suspense fallback={null}>
              <ReferencePage />
            </Suspense>
          }
        />
        <Route
          path="widgets"
          element={
            <Suspense fallback={null}>
              <WidgetGallery />
            </Suspense>
          }
        />
        <Route path="learn/:chapter" element={<CourseLayout />}>
          <Route index element={<ChapterPage />} />
          <Route path="quiz" element={<QuizPage />} />
          <Route path="challenge/:id" element={<ChallengePage />} />
          <Route path=":lesson" element={<LessonPage />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
