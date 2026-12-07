import React from 'react';
import {
  ArrowRight,
  ShieldCheck,
  Users,
  Stethoscope,
  CalendarClock,
  FileHeart,
  FlaskConical,
  Pill,
  Receipt,
  BedDouble,
  BarChart3,
  CheckCircle2,
  Lock,
  Database,
  Clock
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';

const SCOPE_MODULES = [
  { icon: Users, title: 'Patient Registration', desc: 'Fast registration, profile search, medical history & clinical document uploads.', color: 'from-teal-500 to-cyan-600', ring: 'hover:border-teal-300' },
  { icon: Stethoscope, title: 'Doctor Management', desc: 'Specialist directory, department assignments & weekly schedule management.', color: 'from-sky-500 to-blue-600', ring: 'hover:border-sky-300' },
  { icon: CalendarClock, title: 'Appointment Scheduling', desc: 'Real-time booking, rescheduling, status tracking & interactive calendar view.', color: 'from-indigo-500 to-violet-600', ring: 'hover:border-indigo-300' },
  { icon: FileHeart, title: 'Electronic Medical Records', desc: 'Centralized patient diagnosis, prescriptions, vitals & treatment history.', color: 'from-rose-500 to-pink-600', ring: 'hover:border-rose-300' },
  { icon: FlaskConical, title: 'Laboratory Management', desc: 'Test requests, sample collection tracking, result entry & printable reports.', color: 'from-amber-500 to-orange-500', ring: 'hover:border-amber-300' },
  { icon: Pill, title: 'Pharmacy Management', desc: 'Medicine inventory, prescription dispensing, stock control & expiry alerts.', color: 'from-emerald-500 to-teal-600', ring: 'hover:border-emerald-300' },
  { icon: Receipt, title: 'Billing & Payments', desc: 'Consultation, lab, pharmacy & admission charges with instant receipt printing.', color: 'from-cyan-500 to-sky-600', ring: 'hover:border-cyan-300' },
  { icon: BedDouble, title: 'Inpatient & Outpatient', desc: 'Ward & bed allocation, admission tracking & streamlined patient discharge.', color: 'from-violet-500 to-purple-600', ring: 'hover:border-violet-300' },
  { icon: BarChart3, title: 'Reports & Analytics', desc: 'Patient, appointment, revenue, pharmacy, lab & staff insights for decisions.', color: 'from-blue-500 to-indigo-600', ring: 'hover:border-blue-300' }
];

const ROLES = [
  'Administrator',
  'Doctors',
  'Nurses',
  'Receptionists',
  'Laboratory Staff',
  'Pharmacists',
  'Accountants'
];

export default function LandingPage({ onGoToLogin }) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-18 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandLogo className="w-10 h-10" />
            <div>
              <span className="font-extrabold text-lg text-slate-900 font-display block leading-none">CarePulse HMS</span>
              <span className="text-[11px] font-medium text-slate-500">Hospital Management System</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#modules" className="hover:text-teal-700 transition">Modules</a>
            <a href="#clinical" className="hover:text-teal-700 transition">Clinical Care</a>
            <a href="#roles" className="hover:text-teal-700 transition">User Roles</a>
            <a href="#security" className="hover:text-teal-700 transition">Security & Benefits</a>
          </nav>

          <button
            onClick={onGoToLogin}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm shadow-teal-600/20 transition cursor-pointer"
          >
            Staff Portal Login <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 lg:pt-20 lg:pb-28 bg-gradient-to-br from-teal-50/70 via-[#F8FAFC] to-sky-50/80">
        <div className="pointer-events-none absolute -top-28 -left-24 w-96 h-96 rounded-full bg-teal-300/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-0 w-96 h-96 rounded-full bg-sky-300/25 blur-3xl" />
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid lg:grid-cols-12 gap-12 items-center relative z-10">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-teal-200 text-teal-800 text-xs font-semibold shadow-xs">
              <ShieldCheck className="w-4 h-4 text-teal-600" />
              Integrated Healthcare & Hospital Automation
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 font-display leading-[1.12] tracking-tight">
              Centralized Hospital Operations,{' '}
              <span className="bg-gradient-to-r from-teal-600 to-cyan-600 bg-clip-text text-transparent">
                Built for Better Care.
              </span>
            </h1>

            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              CarePulse HMS automates and unifies patient information, doctor appointments, electronic medical records, laboratory diagnostics, pharmacy inventory, billing, and administrative workflows in one secure platform.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                onClick={onGoToLogin}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 text-white font-semibold text-sm shadow-lg shadow-teal-600/25 transition cursor-pointer"
              >
                Staff Portal Login <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#modules"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-slate-200 hover:border-teal-300 text-slate-700 font-semibold text-sm shadow-xs transition"
              >
                Explore 10+ Modules
              </a>
            </div>

            <div className="grid grid-cols-3 gap-3.5 pt-4 max-w-md">
              <div className="bg-white/90 border border-teal-100 rounded-2xl p-3.5 shadow-xs">
                <p className="text-xl font-extrabold text-teal-700 font-display">24/7</p>
                <p className="text-[11px] font-medium text-slate-500 mt-0.5">Clinical Support</p>
              </div>
              <div className="bg-white/90 border border-sky-100 rounded-2xl p-3.5 shadow-xs">
                <p className="text-xl font-extrabold text-sky-700 font-display">10+</p>
                <p className="text-[11px] font-medium text-slate-500 mt-0.5">Care Departments</p>
              </div>
              <div className="bg-white/90 border border-indigo-100 rounded-2xl p-3.5 shadow-xs">
                <p className="text-xl font-extrabold text-indigo-700 font-display">Fast</p>
                <p className="text-[11px] font-medium text-slate-500 mt-0.5">Digital Care</p>
              </div>
            </div>
          </div>

          {/* Hero Visual Card */}
          <div className="lg:col-span-6 relative">
            <div className="relative rounded-3xl overflow-hidden shadow-2xl shadow-teal-900/15 border-4 border-white">
              <img
                src="/images/hospital-hero.jpg"
                alt="CarePulse Modern Hospital Atrium"
                className="w-full h-[460px] object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
              <div className="absolute top-4 right-4 px-3 py-1.5 rounded-full bg-white/90 backdrop-blur-md text-xs font-bold text-teal-800 shadow-sm flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live Clinical System
              </div>
              <div className="absolute bottom-5 left-5 right-5 bg-white/95 backdrop-blur-md rounded-2xl p-4 border border-slate-100 shadow-lg flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">Real-Time Clinical Sync</p>
                    <p className="text-[11px] text-slate-500">OPD • Inpatient Wards • Lab • Pharmacy</p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200">
                  System Online
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* System Scope & Modules */}
      <section id="modules" className="py-20 bg-white border-y border-slate-200/80">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-widest text-teal-600">System Scope</span>
            <h2 className="text-3xl font-extrabold text-slate-900 font-display mt-2">
              Everything Your Hospital Needs in One System
            </h2>
            <p className="text-sm text-slate-500 mt-3">
              Designed strictly around the 4-layer HMS architecture (Presentation, Application, Business Logic, and Database Layers).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SCOPE_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.title}
                  className={`p-6 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 ${mod.ring} hover:bg-white hover:shadow-xl hover:shadow-slate-200/50 transition-all`}
                >
                  <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${mod.color} text-white flex items-center justify-center mb-4 shadow-md`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{mod.title}</h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">{mod.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Clinical & Diagnostic Visual Showcase */}
      <section id="clinical" className="py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid lg:grid-cols-2 gap-10 items-center">
          <div className="grid grid-cols-2 gap-4">
            <img
              src="/images/medical-team.jpg"
              alt="Doctors and Nurses"
              className="rounded-2xl h-64 w-full object-cover shadow-md border border-slate-200"
            />
            <img
              src="/images/lab-pharmacy.jpg"
              alt="Laboratory and Pharmacy"
              className="rounded-2xl h-64 w-full object-cover shadow-md border border-slate-200 mt-8"
            />
          </div>

          <div className="space-y-5">
            <span className="text-xs font-bold uppercase tracking-widest text-teal-600">Seamless Care Delivery</span>
            <h2 className="text-3xl font-extrabold text-slate-900 font-display">
              Connected Diagnostics, Pharmacy & Patient Records
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              From the moment a patient registers at reception to doctor consultation, laboratory sample collection, pharmacy dispensing, and final billing — every department shares accurate, real-time data.
            </p>
            <ul className="space-y-3 text-sm text-slate-700">
              {[
                'Faster Patient Registration & Search',
                'Improved Appointment & Doctor Schedule Management',
                'Accurate Itemized Billing & Instant Receipt Printing',
                'Automated Pharmacy Stock & Expiry Monitoring'
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 7 User Roles Section */}
      <section id="roles" className="py-16 bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-teal-400">System Overview</span>
          <h2 className="text-3xl font-extrabold font-display mt-2">Dedicated Access for All 7 Hospital Roles</h2>
          <p className="text-sm text-slate-400 mt-2 max-w-xl mx-auto">
            Role-Based Access Control (RBAC) ensures every team member sees the exact tools and patient data they are authorized to manage.
          </p>
          <div className="flex flex-wrap justify-center gap-3 mt-8">
            {ROLES.map((role) => (
              <span
                key={role}
                className="px-4 py-2 rounded-xl bg-white/10 border border-white/15 text-sm font-semibold text-teal-100"
              >
                {role}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Security & Backup Section */}
      <section id="security" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl border border-slate-200/80 bg-[#F8FAFC]">
            <Lock className="w-6 h-6 text-teal-600 mb-3" />
            <h3 className="font-bold text-slate-900">Encrypted Security</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Scrypt password encryption, automatic 30-minute session timeout, and complete user action audit logs.
            </p>
          </div>
          <div className="p-6 rounded-2xl border border-slate-200/80 bg-[#F8FAFC]">
            <Database className="w-6 h-6 text-teal-600 mb-3" />
            <h3 className="font-bold text-slate-900">Backup & Recovery</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Instant MariaDB database backup exports and full disaster recovery support for hospital continuity.
            </p>
          </div>
          <div className="p-6 rounded-2xl border border-slate-200/80 bg-[#F8FAFC]">
            <BarChart3 className="w-6 h-6 text-teal-600 mb-3" />
            <h3 className="font-bold text-slate-900">Data-Driven Decisions</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Comprehensive Patient, Appointment, Revenue, Pharmacy, Laboratory, and Staff analytical reports.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 flex flex-col md:flex-row items-start justify-between gap-10">
          <div className="space-y-3 max-w-sm">
            <div className="flex items-center gap-2.5">
              <BrandLogo className="w-9 h-9" />
              <div>
                <span className="font-extrabold text-white font-display text-base block leading-none">CarePulse HMS</span>
                <span className="text-[11px] text-teal-400">Hospital Management System</span>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Automating patient care, clinical diagnostics, pharmacy inventory, and hospital billing in one unified platform.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">Quick Links</h4>
            <ul className="space-y-2 text-xs text-slate-400">
              <li><a href="#modules" className="hover:text-teal-400 transition">System Modules</a></li>
              <li><a href="#clinical" className="hover:text-teal-400 transition">Clinical Care</a></li>
              <li><a href="#roles" className="hover:text-teal-400 transition">User Roles</a></li>
              <li><a href="#security" className="hover:text-teal-400 transition">Security & Backup</a></li>
            </ul>
          </div>

          <div className="space-y-3 md:text-right">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">Staff Access</h4>
            <p className="text-xs text-slate-400">24/7 Helpdesk: support@hms-care.org</p>
            <button
              onClick={onGoToLogin}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition cursor-pointer"
            >
              Sign in to Staff Portal <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="border-t border-slate-800/80">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>© {new Date().getFullYear()} CarePulse Hospital Management System (HMS). All rights reserved.</span>
            <span>Role-Based Access • MariaDB Powered</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
