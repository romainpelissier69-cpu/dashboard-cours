import { Navigate, Route, Routes } from 'react-router';
import { Layout } from './Layout';
import { HomePage } from './pages/HomePage';
import { DeadlinesPage } from '../features/deadlines/DeadlinesPage';
import { FichePage } from '../features/fiches/FichePage';
import { ImportPage } from '../features/importer/ImportPage';
import { PlanningPage } from '../features/planner/PlanningPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { SubjectPage } from '../features/subjects/SubjectPage';
import { SubjectsPage } from '../features/subjects/SubjectsPage';
import { AgendaPage } from '../features/agenda/AgendaPage';
import { ChapterPage } from '../features/chapters/ChapterPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="agenda" element={<AgendaPage />} />
        <Route path="semaine" element={<Navigate to="/agenda?vue=semaine" replace />} />
        <Route path="planning" element={<PlanningPage />} />
        <Route path="echeances" element={<DeadlinesPage />} />
        <Route path="matieres" element={<SubjectsPage />} />
        <Route path="matieres/:subjectId" element={<SubjectPage />} />
        <Route path="chapitres/:chapterId" element={<ChapterPage />} />
        <Route path="fiches/:ficheId" element={<FichePage />} />
        <Route path="import" element={<ImportPage />} />
        <Route path="parametres" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
