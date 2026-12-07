import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Stethoscope,
  CalendarClock,
  FileHeart,
  FlaskConical,
  Pill,
  Receipt,
  UserCog,
  BarChart3,
  ShieldCheck,
  LogOut,
  Menu,
  X
} from 'lucide-react';
import { apiFetch, clearAuth, getStoredUser, getToken } from './api';
import BrandLogo from './components/BrandLogo';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import PatientsPage from './pages/PatientsPage';
import DoctorsPage from './pages/DoctorsPage';
import AppointmentsPage from './pages/AppointmentsPage';
import EMRPage from './pages/EMRPage';
import LaboratoryPage from './pages/LaboratoryPage';
import PharmacyPage from './pages/PharmacyPage';
import BillingPage from './pages/BillingPage';
import StaffPage from './pages/StaffPage';
import ReportsPage from './pages/ReportsPage';
import AdminPage from './pages/AdminPage';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, perm: 'dashboard' },
  { id: 'patients', label: 'Patients', icon: Users, perm: 'patients' },
  { id: 'doctors', label: 'Doctors & Depts', icon: Stethoscope, perm: 'doctors' },
  { id: 'appointments', label: 'Appointments', icon: CalendarClock, perm: 'appointments' },
  { id: 'emr', label: 'EMR & Admissions', icon: FileHeart, perm: 'emr' },
  { id: 'laboratory', label: 'Laboratory', icon: FlaskConical, perm: 'laboratory' },
  { id: 'pharmacy', label: 'Pharmacy', icon: Pill, perm: 'pharmacy' },
  { id: 'billing', label: 'Billing & Payments', icon: Receipt, perm: 'billing' },
  { id: 'staff', label: 'Staff Management', icon: UserCog, perm: 'staff' },
  { id: 'reports', label: 'Reports & Analytics', icon: BarChart3, perm: 'reports' },
  { id: 'admin', label: 'Security & Backup', icon: ShieldCheck, perm: 'admin' }
];

export default function App() {
  const [user, setUser] = useState(() => (getToken() ? getStoredUser() : null));
  const [showLogin, setShowLogin] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onUnauth = () => setUser(null);
    window.addEventListener('hms-unauthorized', onUnauth);
    return () => window.removeEventListener('hms-unauthorized', onUnauth);
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    apiFetch('/api/auth/me')
      .then((res) => {
        if (res?.user) {
          localStorage.setItem('hms_user', JSON.stringify(res.user));
          setUser(res.user);
        }
      })
      .catch(() => {});
  }, []);

  // Automatic client-side inactivity timeout (30 mins)
  useEffect(() => {
    if (!user) return;
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        handleLogout();
      }, 30 * 60 * 1000);
    };
    window.addEventListener('mousemove', reset);
    window.addEventListener('keydown', reset);
    reset();
    return () => {
      clearTimeout(timer);
      window.removeEventListener('mousemove', reset);
      window.removeEventListener('keydown', reset);
    };
  }, [user]);

  async function handleLogout() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore if already expired
    }
    clearAuth();
    setUser(null);
    setShowLogin(true);
    setActiveTab('dashboard');
  }

  if (!user) {
    if (showLogin) {
      return <LoginPage onLogin={(u) => setUser(u)} onBack={() => setShowLogin(false)} />;
    }
    return <LandingPage onGoToLogin={() => setShowLogin(true)} />;
  }

  const allowedPerms = (user.permissions || '').split(',').map((s) => s.trim()).filter(Boolean);
  const isAdmin = user.role_name === 'Administrator';
  const hasPerm = (perm) => allowedPerms.includes('*') || allowedPerms.includes(perm);

  const visibleNav = NAV_ITEMS.filter((item) => {
    if (item.perm === 'admin') return true;
    if (item.perm === 'emr') return hasPerm('emr') || hasPerm('admissions');
    return hasPerm(item.perm);
  }).map((item) => {
    if (item.id === 'admin' && !isAdmin) return { ...item, label: 'Password Management' };
    if (item.id === 'emr' && !hasPerm('emr') && hasPerm('admissions')) return { ...item, label: 'Admissions' };
    if (item.id === 'doctors' && user.role_name === 'Doctors') return { ...item, label: 'My Schedule' };
    if (item.id === 'doctors' && user.role_name === 'Receptionists') return { ...item, label: 'Doctor Selection' };
    return item;
  });

  function renderPage() {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardPage user={user} onNavigate={setActiveTab} />;
      case 'patients':
        return <PatientsPage user={user} />;
      case 'doctors':
        return <DoctorsPage user={user} />;
      case 'appointments':
        return <AppointmentsPage user={user} />;
      case 'emr':
        return <EMRPage user={user} />;
      case 'laboratory':
        return <LaboratoryPage user={user} />;
      case 'pharmacy':
        return <PharmacyPage user={user} />;
      case 'billing':
        return <BillingPage user={user} />;
      case 'staff':
        return <StaffPage user={user} />;
      case 'reports':
        return <ReportsPage user={user} />;
      case 'admin':
        return <AdminPage user={user} />;
      default:
        return <DashboardPage user={user} onNavigate={setActiveTab} />;
    }
  }

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-slate-50 via-teal-50/40 to-sky-50/50">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-68 shrink-0 bg-white border-r border-teal-100 shadow-sm flex flex-col transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 bg-gradient-to-r from-teal-700 to-cyan-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandLogo className="w-10 h-10" variant="light" />
            <div>
              <span className="font-extrabold text-white font-display text-base block leading-tight">CarePulse HMS</span>
              <span className="text-[11px] font-medium text-teal-100">Hospital Management</span>
            </div>
          </div>
          <button onClick={() => setMobileOpen(false)} className="lg:hidden p-1.5 text-teal-100 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-md shadow-teal-600/25'
                    : 'text-slate-600 hover:bg-teal-50/80 hover:text-teal-800'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-teal-600/70'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-teal-100 bg-gradient-to-b from-teal-50/50 to-slate-50">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-teal-600 to-cyan-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
              {user.full_name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate">{user.full_name}</p>
              <p className="text-[11px] text-teal-700 font-semibold truncate">{user.role_name}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-semibold text-slate-700 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print lg:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
          <button onClick={() => setMobileOpen(true)} className="p-2 rounded-lg text-slate-600 hover:bg-slate-100">
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-slate-900 text-sm">CarePulse HMS</span>
          <span className="text-xs font-semibold text-teal-700">{user.role_name}</span>
        </header>

        <main className="flex-1 p-5 md:p-8 max-w-[1440px] w-full mx-auto">
          {renderPage()}
        </main>
      </div>
    </div>
  );
}
