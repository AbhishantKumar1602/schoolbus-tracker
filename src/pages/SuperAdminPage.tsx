import React, { useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  Power,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import BlurText from '../components/reactbits/BlurText';
import CountUp from '../components/reactbits/CountUp';
import Magnet from '../components/reactbits/Magnet';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import StatusMark from '../components/reactbits/StatusMark';
import { useTransport } from '../services/realtimeStore';
import type { Organization } from '../types/models';
import { useEscapeKey } from '../utils/useEscapeKey';

export const SuperAdminPage: React.FC = () => {
  const {
    organizations,
    session,
    logoutPortal,
    registerOrganization,
    toggleOrganizationStatus,
    deleteOrganization,
    resetSchoolAdminPassword,
    switchOrganization,
  } = useTransport();

  const [showAddModal, setShowAddModal] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [orgAddress, setOrgAddress] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [submittingCreate, setSubmittingCreate] = useState(false);
  const [togglingSlug, setTogglingSlug] = useState<string | null>(null);
  const [deletingSlug, setDeletingSlug] = useState(false);
  const [submittingReset, setSubmittingReset] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string | null>(null);
  const [resetTarget, setResetTarget] = useState<Organization | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [oneTimeNotice, setOneTimeNotice] = useState<string | null>(null);

  useEscapeKey(showAddModal && !submittingCreate, () => setShowAddModal(false));
  useEscapeKey(Boolean(confirmDeleteSlug) && !deletingSlug, () => setConfirmDeleteSlug(null));
  useEscapeKey(Boolean(resetTarget) && !submittingReset, () => setResetTarget(null));

  const activeCount = organizations.filter((o) => o.status === 'active').length;
  const suspendedCount = organizations.length - activeCount;

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingCreate) return;
    setError('');
    setSubmittingCreate(true);
    try {
      const slug = (orgSlug || orgName)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '');
      const emailToUse = adminEmail || `admin@${slug}.portal.invalid`;
      await registerOrganization({
        orgName,
        slug,
        address: orgAddress,
        adminName,
        adminEmail: emailToUse,
        adminPassword,
      });
      setOneTimeNotice(
        `Created /${slug} (${emailToUse}). Password is stored securely in Firebase Auth—share it now or use Reset Password later.`
      );
      setOrgName('');
      setOrgSlug('');
      setOrgAddress('');
      setAdminName('');
      setAdminEmail('');
      setAdminPassword('');
      setShowAddModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add school.');
    } finally {
      setSubmittingCreate(false);
    }
  };

  const handleToggleStatus = async (org: Organization) => {
    if (togglingSlug) return;
    setActionError(null);
    setTogglingSlug(org.slug);
    try {
      await toggleOrganizationStatus(org.slug);
      const nextLabel = org.status === 'active' ? 'suspended' : 'activated';
      setOneTimeNotice(`School /${org.slug} (${org.name}) ${nextLabel} successfully.`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : `Could not update status for /${org.slug}.`
      );
    } finally {
      setTogglingSlug(null);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || resetPasswordVal.trim().length < 8 || submittingReset) return;
    setActionError(null);
    setSubmittingReset(true);
    try {
      await resetSchoolAdminPassword(resetTarget.slug, resetPasswordVal.trim());
      setOneTimeNotice(
        `Password reset for ${resetTarget.adminEmail} (/${resetTarget.slug}). Existing sessions have been revoked.`
      );
      setResetTarget(null);
      setResetPasswordVal('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setSubmittingReset(false);
    }
  };

  const copySchoolInvite = (org: Organization) => {
    const portalUrl = `${window.location.origin}/${org.slug}`;
    const text = `School: ${org.name}\nPortal URL: ${portalUrl}\nAdmin Login ID: ${org.adminEmail}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedSlug(org.slug);
    window.setTimeout(() => setCopiedSlug(null), 2500);
  };

  return (
    <div className="min-h-dvh bg-[#FAF8F3]/75 text-[#141820]">
      {/* Top CEO Bar */}
      <header className="sticky top-0 z-20 bg-[#FAF8F3]/90 backdrop-blur-md border-b border-[#E6E1D6] px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#D97706] to-[#B45309] text-white flex items-center justify-center shrink-0 shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <BlurText
                  text="Super Admin Console"
                  animateBy="words"
                  delay={40}
                  trigger="load"
                  className="text-sm font-extrabold text-[#141820]"
                />
                <StatusMark status="running" color="#047857" size={14} />
              </div>
              <p className="text-[11px] text-[#475569] truncate">
                Organization Registry • {session?.loginId}
              </p>
            </div>
          </div>

          <Magnet padding={16} magnetStrength={4}>
            <button
              type="button"
              onClick={logoutPortal}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F2EDE2] hover:bg-[#E6E1D6] text-[#141820] border border-[#E6E1D6] text-xs font-bold transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </Magnet>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 pb-12 space-y-5">
        {actionError && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3 text-xs text-rose-800 flex items-center justify-between gap-2">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-rose-700 font-bold hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {oneTimeNotice && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 text-xs text-emerald-900 flex items-center justify-between gap-2">
            <span>{oneTimeNotice}</span>
            <button
              type="button"
              onClick={() => setOneTimeNotice(null)}
              className="text-emerald-700 font-bold hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Privacy / Isolation Banner */}
        <div className="bg-blue-50 border border-blue-200 rounded-2xl px-4 py-3 text-xs text-blue-900 flex items-center justify-between gap-2">
          <span>
            <strong>Tenant Isolation Active:</strong> Super Admin manages school registrations,
            portal URLs (<span className="font-mono">/schoolname</span>), and School Admin
            credentials only. Child school data (students, drivers, live maps) remains private to
            each school.
          </span>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-3 gap-3">
          <SpotlightCard
            theme="light"
            spotlightColor="rgba(59, 130, 246, 0.14)"
            borderGlow={0.35}
            className="!rounded-2xl !p-4 border border-slate-200"
          >
            <div className="text-xs text-slate-500 font-medium">Registered Schools</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">
              <CountUp to={organizations.length} trigger="load" duration={0.7} />
            </div>
          </SpotlightCard>
          <SpotlightCard
            theme="light"
            spotlightColor="rgba(16, 185, 129, 0.14)"
            borderGlow={0.35}
            className="!rounded-2xl !p-4 border border-slate-200"
          >
            <div className="text-xs text-slate-500 font-medium">Active Portals</div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">
              <CountUp to={activeCount} trigger="load" duration={0.7} />
            </div>
          </SpotlightCard>
          <SpotlightCard
            theme="light"
            spotlightColor="rgba(245, 158, 11, 0.14)"
            borderGlow={0.35}
            className="!rounded-2xl !p-4 border border-slate-200"
          >
            <div className="text-xs text-slate-500 font-medium">Suspended</div>
            <div className="text-2xl font-extrabold text-amber-600 mt-1">
              <CountUp to={suspendedCount} trigger="load" duration={0.7} />
            </div>
          </SpotlightCard>
        </div>

        {/* Section Header + Add School Button */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Registered Schools</h2>
            <p className="text-xs text-slate-500">
              Add schools, issue School Admin credentials, or revoke access
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setError('');
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition"
          >
            <Plus className="h-4 w-4" />
            Add School
          </button>
        </div>

        {/* Registered Schools Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {organizations.map((org) => {
            const isActive = org.status === 'active';
            const isToggling = togglingSlug === org.slug;
            return (
              <SpotlightCard
                key={org.id}
                theme="light"
                spotlightColor={isActive ? 'rgba(37, 99, 235, 0.11)' : 'rgba(245, 158, 11, 0.12)'}
                borderGlow={0.3}
                className={`border !rounded-2xl !p-4 transition ${
                  isActive ? 'border-slate-200' : 'border-amber-200 !bg-amber-50/20 opacity-85'
                }`}
              >
                <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}
                    >
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-900 truncate">
                          {org.name}
                        </span>
                        <span
                          className={`text-xs font-bold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                            isActive
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {isActive ? 'Active' : 'Suspended'}
                        </span>
                      </div>
                      <div className="text-xs font-mono text-blue-700 mt-0.5">/{org.slug}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={Boolean(togglingSlug)}
                      onClick={() => handleToggleStatus(org)}
                      title={isActive ? 'Suspend school portal' : 'Activate school portal'}
                      className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg transition disabled:opacity-50 ${
                        isActive
                          ? 'text-emerald-600 hover:bg-amber-50 hover:text-amber-700'
                          : 'text-amber-600 hover:bg-emerald-50 hover:text-emerald-700'
                      }`}
                    >
                      {isToggling ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Power className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSlug(org.slug)}
                      title="Delete school"
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {org.address && <div className="text-xs text-slate-500 truncate">{org.address}</div>}

                {/* School Admin Credentials Box */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-500">
                      School Admin Credentials
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setResetTarget(org);
                        setResetPasswordVal('');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-700"
                    >
                      <KeyRound className="h-3 w-3" /> Reset Password
                    </button>
                  </div>
                  <div className="font-mono text-slate-800">ID: {org.adminEmail}</div>
                  <div className="text-[11px] text-slate-500">
                    Password hashed in Firebase Auth (never stored in plaintext)
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => copySchoolInvite(org)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition"
                  >
                    {copiedSlug === org.slug ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Copied Credentials
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy Link & Login
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => switchOrganization(org.slug)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    /{org.slug}
                  </button>
                </div>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      </main>

      {/* Add New School Modal */}
      {showAddModal && (
        <div
          onClick={() => !submittingCreate && setShowAddModal(false)}
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateSchool}
            className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-3.5 shadow-xl border border-slate-200 max-h-[92dvh] overflow-y-auto"
          >
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Register New School</h3>
              <p className="text-xs text-slate-500">
                Creates an isolated <span className="font-mono">/schoolname</span> portal and
                School Admin login.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                School / Organization Name
              </label>
              <input
                type="text"
                required
                value={orgName}
                onChange={(e) => {
                  const val = e.target.value;
                  setOrgName(val);
                  const autoSlug = val
                    .trim()
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-+|-+$/g, '')
                    .slice(0, 24);
                  setOrgSlug(autoSlug);
                  if (!adminEmail || adminEmail.startsWith('admin@')) {
                    setAdminEmail(autoSlug ? `admin@${autoSlug}.portal.invalid` : '');
                  }
                }}
                placeholder="e.g. Delhi Public School"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Portal URL Path
              </label>
              <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
                <span className="px-3 text-xs font-mono text-slate-500 bg-slate-100 py-2.5 border-r border-slate-200">
                  /
                </span>
                <input
                  type="text"
                  required
                  value={orgSlug}
                  onChange={(e) => setOrgSlug(e.target.value)}
                  placeholder="dps-gurugram"
                  className="flex-1 bg-transparent px-3 py-2.5 text-sm font-mono text-slate-900 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Campus Address
              </label>
              <input
                type="text"
                value={orgAddress}
                onChange={(e) => setOrgAddress(e.target.value)}
                placeholder="Sector 45, Gurugram, Haryana"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  School Admin Name
                </label>
                <input
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  placeholder="Transport Admin"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  School Admin Login ID
                </label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@school.com"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-mono text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  School / Admin Mobile Number
                </label>
                <input
                  type="tel"
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  placeholder="9876543210"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-mono text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                School Admin Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                placeholder="Min 8 characters"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-mono text-slate-900"
              />
            </div>

            {error && (
              <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {error}
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={submittingCreate}
                onClick={() => setShowAddModal(false)}
                className="flex-1 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingCreate}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-70 text-white text-sm font-bold"
              >
                {submittingCreate && <Loader2 className="h-4 w-4 animate-spin" />}
                {submittingCreate ? 'Creating...' : 'Create School Portal'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete School Modal */}
      {confirmDeleteSlug && (
        <div
          onClick={() => !deletingSlug && setConfirmDeleteSlug(null)}
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-sm rounded-3xl p-5 space-y-4 shadow-xl border border-slate-200"
          >
            <h3 className="text-base font-extrabold text-slate-900">Delete School Portal?</h3>
            <p className="text-xs text-slate-600">
              This will permanently remove{' '}
              <span className="font-mono font-bold">/{confirmDeleteSlug}</span> and revoke access
              for its Admin, Drivers, and Students.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={deletingSlug}
                onClick={() => setConfirmDeleteSlug(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingSlug}
                onClick={async () => {
                  setActionError(null);
                  setDeletingSlug(true);
                  try {
                    await deleteOrganization(confirmDeleteSlug);
                    setConfirmDeleteSlug(null);
                  } catch (err) {
                    setActionError(
                      err instanceof Error ? err.message : 'Could not delete school.'
                    );
                    setConfirmDeleteSlug(null);
                  } finally {
                    setDeletingSlug(false);
                  }
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-70 text-white text-xs font-bold"
              >
                {deletingSlug && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {deletingSlug ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset School Admin Password Modal */}
      {resetTarget && (
        <div
          onClick={() => !submittingReset && setResetTarget(null)}
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleResetPassword}
            className="bg-white w-full max-w-sm rounded-3xl p-5 space-y-4 shadow-xl border border-slate-200"
          >
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Reset Admin Password</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {resetTarget.name} (<span className="font-mono">/{resetTarget.slug}</span>)
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                New Password for {resetTarget.adminEmail}
              </label>
              <input
                type="password"
                required
                minLength={8}
                placeholder="Min 8 characters"
                value={resetPasswordVal}
                onChange={(e) => setResetPasswordVal(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-mono text-slate-900"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={submittingReset}
                onClick={() => setResetTarget(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReset}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-70 text-white text-xs font-bold"
              >
                {submittingReset && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {submittingReset ? 'Saving...' : 'Save Password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
