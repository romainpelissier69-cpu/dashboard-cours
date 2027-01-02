import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { Layout } from './Layout';
import { TodayPage } from '../features/today/TodayPage';
import { PageSkeleton } from '../ui/PageSkeleton';
import type { SoonTab } from '../ui/SoonPage';
import { DeadlinesPage } from '../features/deadlines/DeadlinesPage';
import { FichePage } from '../features/fiches/FichePage';
import { ImportPage } from '../features/importer/ImportPage';
import { PlanningPage } from '../features/planner/PlanningPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { SubjectPage } from '../features/subjects/SubjectPage';
import { SubjectsPage } from '../features/subjects/SubjectsPage';
import { AgendaPage } from '../features/agenda/AgendaPage';
import { ChapterPage } from '../features/chapters/ChapterPage';
import { ChapterReaderPage, FicheReaderPage, TeacherProfilePage } from '../features/reader/ReaderPages';
import { openedItem, rememberOpened } from '../features/search/recent';
import { useAppStore } from '../store/useAppStore';

// « Focus cours » and the tabs to come (V4): Aujourd'hui alone is in the first load.
const CourseHomePage = lazy(() => import('../features/course/CourseHomePage').then((module) => ({ default: module.CourseHomePage })));
const SoonPage = lazy(() => import('../ui/SoonPage').then((module) => ({ default: module.SoonPage })));
const SOON_TABS: SoonTab[] = ['sante', 'soin-de-soi', 'objectifs', 'journal', 'argent', 'maison'];
// Loaded on demand: only a browser linked to an account ever opens it (keeps the first load light).
const SyncPage = lazy(() => import('../features/account/SyncPage').then((module) => ({ default: module.SyncPage })));
// The screens of the copies (P2-M23), with the code that makes photos smaller and sends them.
const copyPages = () => import('../features/copies/CopyPages');
const NewCopyPage = lazy(() => copyPages().then((module) => ({ default: module.NewCopyPage })));
const CopyPage = lazy(() => copyPages().then((module) => ({ default: module.CopyPage })));
const CopyViewerPage = lazy(() => copyPages().then((module) => ({ default: module.CopyViewerPage })));
// Consent page of the Claude connector (P2-M24): opened only from Claude, when it asks for access.
// « Cycle et suivi » (P2-M10): loaded on demand, and only routed when the account turned it on.
const TrackingPage = lazy(() => import('../features/tracking/TrackingPage').then((module) => ({ default: module.TrackingPage })));
// Daily life (P2-M30).
const HabitsPage = lazy(() => import('../features/habits/HabitsPage').then((module) => ({ default: module.HabitsPage })));
const SportPage = lazy(() => import('../features/sport/SportPage').then((module) => ({ default: module.SportPage })));
// A session of flashcards (P2-M28), full screen.
const CardSessionPage = lazy(() => import('../features/cards/CardSessionPage').then((module) => ({ default: module.CardSessionPage })));
const ClaudeConsentPage = lazy(() => import('../features/connector/ClaudeConsentPage').then((module) => ({ default: module.ClaudeConsentPage })));

function Loading({ children }: { children: ReactNode }) {
  return <Suspense fallback={<PageSkeleton />}>{children}</Suspense>;
}

export function AppRoutes() {
  // Turned off, « /suivi » does not exist: it goes back to the home screen like any unknown address.
  const cycleTracking = useAppStore((s) => s.settings.cycleTracking === true);
  const { pathname } = useLocation();
  // « Ouverts récemment » of the search (P2-M27), on this device only.
  useEffect(() => {
    const item = openedItem(pathname);
    if (item) rememberOpened(item);
  }, [pathname]);
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<TodayPage />} />
        <Route
          path="cours"
          element={
            <Loading>
              <CourseHomePage />
            </Loading>
          }
        />
        <Route path="cours/agenda" element={<AgendaPage key="cours" scope="cours" />} />
        <Route
          path="habitudes"
          element={
            <Loading>
              <HabitsPage />
            </Loading>
          }
        />
        <Route
          path="sport"
          element={
            <Loading>
              <SportPage />
            </Loading>
          }
        />
        {SOON_TABS.map((tab) => (
          <Route
            key={tab}
            path={tab}
            element={
              <Loading>
                <SoonPage tab={tab} />
              </Loading>
            }
          />
        ))}
        <Route path="agenda" element={<AgendaPage key="tout" />} />
        <Route path="semaine" element={<Navigate to="/agenda?vue=semaine" replace />} />
        <Route path="planning" element={<PlanningPage />} />
        <Route path="echeances" element={<DeadlinesPage />} />
        <Route path="matieres" element={<SubjectsPage />} />
        <Route path="matieres/:subjectId" element={<SubjectPage />} />
        <Route
          path="matieres/:subjectId/copies/nouvelle"
          element={
            <Loading>
              <NewCopyPage />
            </Loading>
          }
        />
        <Route
          path="copies/:copyId"
          element={
            <Loading>
              <CopyPage />
            </Loading>
          }
        />
        <Route path="chapitres/:chapterId" element={<ChapterPage />} />
        <Route path="fiches/:ficheId" element={<FichePage />} />
        <Route path="import" element={<ImportPage />} />
        <Route path="parametres" element={<SettingsPage />} />
        {cycleTracking && (
          <Route
            path="suivi"
            element={
              <Loading>
                <TrackingPage />
              </Loading>
            }
          />
        )}
        <Route
          path="synchro"
          element={
            <Loading>
              <SyncPage />
            </Loading>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      {/* Full-screen reading (P2-M21) and full teacher profile (P2-M22): outside the shell, no side bar nor bottom bar. */}
      <Route path="chapitres/:chapterId/plein-ecran" element={<ChapterReaderPage />} />
      <Route path="fiches/:ficheId/plein-ecran" element={<FicheReaderPage />} />
      <Route path="matieres/:subjectId/profil" element={<TeacherProfilePage />} />
      <Route
        path="cartes"
        element={
          <Loading>
            <CardSessionPage />
          </Loading>
        }
      />
      <Route
        path="connexion-claude"
        element={
          <Loading>
            <ClaudeConsentPage />
          </Loading>
        }
      />
      <Route
        path="copies/:copyId/plein-ecran"
        element={
          <Loading>
            <CopyViewerPage />
          </Loading>
        }
      />
    </Routes>
  );
}
