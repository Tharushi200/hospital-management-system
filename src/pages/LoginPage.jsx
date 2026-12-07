import React, { useState } from 'react';
import { Lock, User, ShieldCheck, ArrowRight, ArrowLeft, Eye, EyeOff, KeyRound } from 'lucide-react';
import { apiFetch, setAuth } from '../api';
import { Modal, InputField, ErrorBanner } from '../components/UI';
import BrandLogo from '../components/BrandLogo';

const DEMO_ACCOUNTS = [
  { role: 'Administrator', username: 'admin', password: 'Admin@2026' },
  { role: 'Doctor', username: 'dr.nimal', password: 'DocNimal@2026' },
  { role: 'Nurse', username: 'nurse.asha', password: 'NurseAsha@2026' },
  { role: 'Receptionist', username: 'reception', password: 'Recep@2026' },
  { role: 'Lab Staff', username: 'lab.saman', password: 'LabSaman@2026' },
  { role: 'Pharmacist', username: 'pharma.dilani', password: 'Pharma@2026' },
  { role: 'Accountant', username: 'accounts', password: 'Acc@2026' }
];

export default function LoginPage({ onLogin, onBack }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('Admin@2026');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotForm, setForgotForm] = useState({ username: '', email: '', newPassword: '' });
  const [forgotError, setForgotError] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      setAuth(data.token, data.user);
      onLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotSubmit(e) {
    e.preventDefault();
    setForgotError('');
    setForgotSuccess('');
    setForgotLoading(true);
    try {
      const res = await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify(forgotForm)
      });
      setForgotSuccess(res.message);
      setUsername(forgotForm.username);
      setPassword(forgotForm.newPassword);
      setForgotForm({ username: '', email: '', newPassword: '' });
    } catch (err) {
      setForgotError(err.message);
    } finally {
      setForgotLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-gradient-to-br from-teal-50/60 via-slate-50 to-sky-50/70">
      {/* Left Hero Visual (Figma Split-Screen) */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-teal-900">
        <img
          src="/images/hospital-hero.jpg"
          alt="Modern Hospital Atrium"
          className="absolute inset-0 w-full h-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-teal-950/50 to-transparent" />
        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div className="flex items-center gap-3">
            <BrandLogo className="w-11 h-11" />
            <div>
              <span className="text-xl font-extrabold tracking-tight font-display">CarePulse HMS</span>
              <p className="text-xs text-teal-200">Hospital Management System</p>
            </div>
          </div>

          <div className="max-w-lg">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs font-medium text-teal-100 mb-4">
              <ShieldCheck className="w-4 h-4 text-teal-300" />
              Role-Based Access Control & Encrypted Sessions
            </div>
            <h1 className="text-4xl font-extrabold leading-tight font-display">
              Centralized Healthcare Operations, Built for Precision.
            </h1>
            <p className="text-slate-200 mt-4 text-sm leading-relaxed">
              Manage patient registration, doctor schedules, electronic medical records, laboratory diagnostics, pharmacy inventory, and hospital billing in one unified clinical workspace.
            </p>
          </div>
        </div>
      </div>

      {/* Right Login Panel */}
      <div className="lg:col-span-6 relative overflow-hidden flex items-center justify-center p-6 sm:p-12">
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-teal-300/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-sky-300/25 blur-3xl" />
        <div className="w-full max-w-md relative z-10">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <BrandLogo className="w-10 h-10" />
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">CarePulse HMS</h2>
              <p className="text-xs text-slate-500">Hospital Management System</p>
            </div>
          </div>

          <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-teal-100 shadow-2xl shadow-teal-900/10 overflow-hidden">
            <div className="h-2 bg-gradient-to-r from-teal-500 via-cyan-500 to-sky-500" />
            <div className="p-8">
              <div className="flex items-center justify-between mb-5">
                {onBack ? (
                  <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-teal-50 text-xs font-semibold text-slate-600 hover:text-teal-700 transition cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
                  </button>
                ) : <span />}
                <BrandLogo className="w-10 h-10" variant="light" />
              </div>
              <h2 className="text-2xl font-extrabold text-slate-900 font-display">Sign in to HMS</h2>
              <p className="text-sm text-slate-500 mt-1">Enter your hospital credentials to access your workspace.</p>

            {error && (
              <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Username</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g., admin"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotError('');
                      setForgotSuccess('');
                      setForgotForm({ username, email: '', newPassword: '' });
                      setForgotOpen(true);
                    }}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="e.g., Enter your password"
                    className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-200 text-sm placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-teal-600/25 transition disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'Authenticating...' : 'Login'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Quick Role Switcher for Testing All 7 Roles */}
            <div className="mt-7 pt-6 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
                Quick Demo Roles
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.username}
                    type="button"
                    onClick={() => {
                      setUsername(acc.username);
                      setPassword(acc.password);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      username === acc.username
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-teal-50 hover:text-teal-700 hover:border-teal-200'
                    }`}
                  >
                    {acc.role}
                  </button>
                ))}
              </div>
            </div>
            </div>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Password Management — Reset Password"
        subtitle="Verify your username and registered hospital email to set a new password."
        maxWidth="max-w-md"
      >
        <ErrorBanner message={forgotError} onClose={() => setForgotError('')} />
        {forgotSuccess && (
          <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            {forgotSuccess}
          </div>
        )}
        <form onSubmit={handleForgotSubmit} autoComplete="off" className="space-y-4">
          <InputField
            label="Username"
            required
            autoComplete="off"
            placeholder="e.g., dr.nimal"
            value={forgotForm.username}
            onChange={(e) => setForgotForm({ ...forgotForm, username: e.target.value })}
          />
          <InputField
            label="Registered Email"
            type="email"
            required
            autoComplete="off"
            placeholder="e.g., nimal.p@hms-care.org"
            value={forgotForm.email}
            onChange={(e) => setForgotForm({ ...forgotForm, email: e.target.value })}
          />
          <InputField
            label="New Password (min 6 characters)"
            type="password"
            required
            autoComplete="new-password"
            placeholder="e.g., NewPass@2026"
            value={forgotForm.newPassword}
            onChange={(e) => setForgotForm({ ...forgotForm, newPassword: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setForgotOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={forgotLoading}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              <KeyRound className="w-4 h-4" />
              {forgotLoading ? 'Resetting...' : 'Reset Password'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
