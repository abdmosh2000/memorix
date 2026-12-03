import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './lib/auth';
import { SiteLayout } from './components/Layout';
import { RequireAuth } from './components/RequireAuth';
import { Landing } from './pages/Landing';
import { SignIn } from './pages/SignIn';
import { Dashboard } from './pages/Dashboard';
import { NewEvent } from './pages/NewEvent';
import { EventPage } from './pages/EventPage';
import { PrintCard } from './pages/PrintCard';
import { GuestPage } from './pages/GuestPage';
import { Example } from './pages/Example';
import { NotFound, Privacy } from './pages/Simple';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          {/* Guest-facing pages: no site chrome, the couple's names are the header. */}
          <Route path="/w/:slug" element={<GuestPage />} />
          <Route path="/example" element={<Example />} />

          <Route element={<SiteLayout />}>
            <Route index element={<Landing />} />
            <Route path="sign-in" element={<SignIn />} />
            <Route path="privacy" element={<Privacy />} />
            <Route
              path="events"
              element={
                <RequireAuth>
                  <Dashboard />
                </RequireAuth>
              }
            />
            <Route
              path="events/new"
              element={
                <RequireAuth>
                  <NewEvent />
                </RequireAuth>
              }
            />
            <Route
              path="events/:id"
              element={
                <RequireAuth>
                  <EventPage />
                </RequireAuth>
              }
            />
            <Route
              path="events/:id/card"
              element={
                <RequireAuth>
                  <PrintCard />
                </RequireAuth>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
