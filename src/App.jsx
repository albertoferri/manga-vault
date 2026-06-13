import { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

import Layout from './components/Layout.jsx';
import Splash from './components/Splash.jsx';
import { ToastProvider } from './components/Toast.jsx';

import Home from './pages/Home.jsx';
import Search from './pages/Search.jsx';
import MangaDetail from './pages/MangaDetail.jsx';
import Reader from './pages/Reader.jsx';
import Library from './pages/Library.jsx';
import ProgressPage from './pages/ProgressPage.jsx';
import Settings from './pages/Settings.jsx';

export default function App() {
  const [booted, setBooted] = useState(false);

  return (
    <ToastProvider>
      {!booted && <Splash onDone={() => setBooted(true)} />}

      <Routes>
        <Route element={<Layout />}>
          {/* Library is the landing page — the collection is the focus. */}
          <Route path="/" element={<Library />} />
          <Route path="/explore" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/manga/:id" element={<MangaDetail />} />
          <Route path="/reader/:chapterId" element={<Reader />} />
          <Route path="/library" element={<Navigate to="/" replace />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}
