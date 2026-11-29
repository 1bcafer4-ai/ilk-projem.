import { HashRouter, Route, Routes } from 'react-router-dom';
import { ProgressProvider } from './hooks/useProgress';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { Journey } from './pages/Journey';
import { Lessons } from './pages/Lessons';
import { LessonDetail } from './pages/LessonDetail';
import { Lab } from './pages/Lab';
import { Quizzes } from './pages/Quizzes';
import { FinalProject } from './pages/FinalProject';
import { Progress } from './pages/Progress';
import { NotFound } from './pages/NotFound';

// HashRouter keeps every page reachable on static hosting (GitHub Pages) without server rewrites.
export default function App() {
  return (
    <ProgressProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="yolculuk" element={<Journey />} />
            <Route path="dersler" element={<Lessons />} />
            <Route path="ders/:lessonId" element={<LessonDetail />} />
            <Route path="laboratuvar" element={<Lab />} />
            <Route path="testler" element={<Quizzes />} />
            <Route path="final" element={<FinalProject />} />
            <Route path="ilerleme" element={<Progress />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </HashRouter>
    </ProgressProvider>
  );
}
