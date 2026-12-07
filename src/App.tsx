import { useEffect } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { Home as HomeIcon, Library, Search as SearchIcon, Upload } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { PlayerBar } from './components/PlayerBar';
import { RightPanel } from './components/RightPanel';
import { Overlays } from './components/Overlays';
import { useShortcuts } from './components/Shortcuts';
import { Home } from './pages/Home';
import { Search } from './pages/Search';
import { SubjectPage, TopicPage } from './pages/SubjectPage';
import { PlaylistPage } from './pages/PlaylistPage';
import { EpisodePage } from './pages/EpisodePage';
import { LikedPage, MixPage, UserPlaylistPage } from './pages/Collections';
import { MorePage, PapersPage } from './pages/PracticePages';
import { LyricsPage } from './pages/LyricsPage';
import { ImportPage } from './pages/ImportPage';
import { Onboarding, Settings, Wrapped } from './pages/Settings';
import { AuthPage } from './pages/AuthPage';
import { ProfilePage, PublicPlaylistPage } from './pages/ProfilePage';
import { NotFound } from './pages/NotFound';
import { useLibrary } from './store/library';
import { useAuth } from './store/auth';
import { usePaperFiles } from './store/paperFiles';
import { restore } from './store/player';

function MobileLibrary() {
  // On phones the library is its own tab, reusing the sidebar component.
  return (
    <div style={{ height: '100%', display: 'flex' }} className="mobile-lib">
      <Sidebar />
    </div>
  );
}

export function App() {
  const onboarded = useLibrary((s) => s.onboarded);
  const loc = useLocation();
  useShortcuts();
  useEffect(() => {
    usePaperFiles.getState().load();
    useAuth
      .getState()
      .init()
      .then(() => restore());
  }, []);
  return (
    <div className="app">
      <TopBar />
      <Sidebar />
      <main className="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/subject/:id" element={<SubjectPage />} />
          <Route path="/subject/:id/more" element={<MorePage />} />
          <Route path="/subject/:id/papers" element={<PapersPage />} />
          <Route path="/topic/:id" element={<TopicPage />} />
          <Route path="/playlist/:id" element={<PlaylistPage />} />
          <Route path="/episode/:id" element={<EpisodePage />} />
          <Route path="/collection/episodes" element={<LikedPage />} />
          <Route path="/mix/:id" element={<MixPage />} />
          <Route path="/my/:id" element={<UserPlaylistPage />} />
          <Route path="/pub/:id" element={<PublicPlaylistPage />} />
          <Route path="/login" element={<AuthPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/u/:handle" element={<ProfilePage />} />
          <Route path="/lyrics" element={<LyricsPage />} />
          <Route path="/import" element={<ImportPage />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/wrapped" element={<Wrapped />} />
          <Route path="/library" element={<MobileLibrary />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <RightPanel />
      <PlayerBar />
      <nav className="bottom-nav">
        <NavLink to="/" end>
          <HomeIcon size={24} />
          Home
        </NavLink>
        <NavLink to="/search">
          <SearchIcon size={24} />
          Search
        </NavLink>
        <NavLink to="/library">
          <Library size={24} />
          Your Library
        </NavLink>
        <NavLink to="/import">
          <Upload size={24} />
          Import
        </NavLink>
      </nav>
      <Overlays />
      {!onboarded && loc.pathname === '/' && <Onboarding />}
    </div>
  );
}
