import React, { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/layout/ProtectedRoute';
import AppShell from './components/layout/AppShell';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import MonitorDetailPage from './pages/MonitorDetailPage';
import IncidentsPage from './pages/IncidentsPage';
import incidentApi from './api/incidentApi';
import { INCIDENTS_UPDATED_EVENT } from './hooks/useIncidents';

function AuthenticatedAppShell() {
  const [openIncidentCount, setOpenIncidentCount] = useState(0);

  const loadOpenIncidentCount = useCallback(async () => {
    try {
      const data = await incidentApi.listIncidents({ status: 'ALL' });
      const list = Array.isArray(data?.incidents) ? data.incidents : [];
      const activeCount = list.filter(
        (item) => item?.status === 'OPEN' || item?.status === 'INVESTIGATING'
      ).length;
      setOpenIncidentCount(activeCount);
    } catch {
      // Keep the last known count on transient network failures
    }
  }, []);

  useEffect(() => {
    loadOpenIncidentCount();

    const handleUpdated = () => {
      loadOpenIncidentCount();
    };

    window.addEventListener(INCIDENTS_UPDATED_EVENT, handleUpdated);
    const interval = window.setInterval(loadOpenIncidentCount, 30000);

    return () => {
      window.removeEventListener(INCIDENTS_UPDATED_EVENT, handleUpdated);
      window.clearInterval(interval);
    };
  }, [loadOpenIncidentCount]);

  return <AppShell openIncidentCount={openIncidentCount} />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AuthenticatedAppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/monitors/:id" element={<MonitorDetailPage />} />
          <Route path="/incidents" element={<IncidentsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
