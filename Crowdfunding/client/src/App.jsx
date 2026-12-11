import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import Navbar from './components/Navbar.jsx';
import HomePage from './pages/HomePage.jsx';
import CampaignDetailPage from './pages/CampaignDetailPage.jsx';
import CreateCampaignPage from './pages/CreateCampaignPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import AuthPage from './pages/AuthPage.jsx';

export default function App() {
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(''), 3400);
    return () => clearTimeout(id);
  }, [toast]);

  return (
    <AuthProvider>
      <BrowserRouter>
        <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
          <Navbar />
          <main style={{ flex: 1 }}>
            <Routes>
              <Route path="/" element={<HomePage showToast={setToast} />} />
              <Route path="/campaigns/:id" element={<CampaignDetailPage showToast={setToast} />} />
              <Route path="/create" element={<CreateCampaignPage showToast={setToast} />} />
              <Route path="/dashboard" element={<DashboardPage showToast={setToast} />} />
              <Route path="/login" element={<AuthPage mode="login" showToast={setToast} />} />
              <Route path="/register" element={<AuthPage mode="register" showToast={setToast} />} />
            </Routes>
          </main>

          <footer className="footer">
            <div
              className="container"
              style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}
            >
              <span>CrowdConnect — Community-Powered Crowdfunding Platform</span>
              <span>Built with Node.js, Express, React &amp; SQLite</span>
            </div>
          </footer>

          {toast && (
            <div className="toast" role="status" aria-live="polite">
              {toast}
            </div>
          )}
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
