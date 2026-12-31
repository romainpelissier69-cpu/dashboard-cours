import { useEffect, useRef } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { SyncIndicator } from '../features/account/SyncIndicator';
import { SearchHost } from '../features/search/SearchHost';
import { SearchButton } from '../features/search/SearchTriggers';
import { TimerBar } from '../features/study/TimerBar';
import { PracticeRatingHost } from '../features/mastery/PracticeRatingDialog';
import { Stagger } from '../ui/Stagger';
import { AppearanceButton, AppearancePanelHost } from '../ui/Appearance';
import { Toaster } from '../ui/Toaster';
import { useOpening } from '../lib/opening';
import { useAppStore } from '../store/useAppStore';
import { LogoMark } from './LogoMark';
import { courseTabs, hasCourseTabs, navFor } from './navigation';
import { BottomBar, CourseTabs } from './PhoneNav';
import { SideMenu } from './SideMenu';
import { UpdateNotice } from './UpdateNotice';
import { useSideMenu } from './useSideMenu';

const MAIN_ID = 'contenu';

export function Layout() {
  const { pathname } = useLocation();
  // « Cycle et suivi » (P2-M10) is listed only when the account turned it on.
  const cycleTracking = useAppStore((s) => s.settings.cycleTracking === true);
  const entries = navFor({ cycleTracking });
  const { open, overlay, toggle, closeOverlay, pageRef } = useSideMenu();
  const mainRef = useRef<HTMLElement>(null);
  const covered = overlay && open;
  const home = pathname === '/';
  // The page is already in place behind the opening animation, which has to land on its banner.
  const opening = useOpening((state) => state.phase !== 'done');

  // Under the open menu of a tablet, the page can be neither clicked nor reached with the keyboard.
  useEffect(() => {
    if (mainRef.current) mainRef.current.inert = covered;
  }, [covered]);

  return (
    <div className="flex min-h-screen">
      {/* A button rather than a "#contenu" link: with HashRouter, a hash link would change the route. */}
      <button
        type="button"
        onClick={() => document.getElementById(MAIN_ID)?.focus()}
        className="sr-only rounded-control bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50"
      >
        Aller au contenu
      </button>
      <SideMenu entries={entries} pathname={pathname} open={open} overlay={overlay} onToggle={toggle} onChoose={closeOverlay} />
      <main
        ref={mainRef}
        id={MAIN_ID}
        tabIndex={-1}
        className={`pb-bottom-nav page-gutter min-w-0 flex-1 overflow-x-clip pt-[max(1.25rem,env(safe-area-inset-top))] focus:outline-none md:pb-12 ${home ? 'md:pt-3' : 'md:pt-10'}`}
      >
        <div ref={pageRef}>
          <div className={`mb-5 flex items-center gap-2 md:hidden ${home ? 'justify-end' : 'justify-between'}`}>
            {/* The banner of Aujourd'hui already says where we are. */}
            {!home && (
              <Link to="/" className="flex min-w-0 items-center gap-2.5 rounded-control">
                <LogoMark size="h-8 w-8" />
                <span className="min-w-0 truncate text-[0.95rem] font-bold tracking-tight text-brand">Dashboard</span>
              </Link>
            )}
            <div className="flex shrink-0 items-center">
              <SyncIndicator compact />
              <SearchButton />
              <AppearanceButton className="h-11 w-11 justify-center" />
            </div>
          </div>
          {hasCourseTabs(pathname) && <CourseTabs pathname={pathname} tabs={courseTabs({ cycleTracking })} />}
          <UpdateNotice />
          {/* Remounted on each screen: short page transition, then the blocks in cascade. */}
          <Stagger key={pathname} initial={opening ? 'show' : 'hidden'}>
            <Outlet />
          </Stagger>
        </div>
        {/* Outside the sliding page: a fixed bar inside a moving block would move with it. */}
        <TimerBar hidden={pathname === '/cours'} />
        <PracticeRatingHost />
      </main>
      <BottomBar pathname={pathname} entries={entries} />
      <AppearancePanelHost />
      <SearchHost />
      <Toaster />
    </div>
  );
}
