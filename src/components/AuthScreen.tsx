import React, { useState } from 'react';
import { AlertTriangle, Bus, Lock, Mail, ShieldCheck } from 'lucide-react';
import { LegalFooterLinks } from './LegalModal';
import { useTransport } from '../services/realtimeStore';

export const AuthScreen: React.FC = () => {
  const { isRootPortal, unknownSchoolSlug, activeOrg, loginPortal } = useTransport();

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginPortal(loginId, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  // Unknown or suspended /schoolname path
  if (unknownSchoolSlug || (!isRootPortal && activeOrg.status === 'suspended')) {
    const slugLabel = unknownSchoolSlug || activeOrg.slug;
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 text-center space-y-3 shadow-sm">
          <div className="h-12 w-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-extrabold text-slate-900">
            {unknownSchoolSlug ? 'School Portal Not Found' : 'School Portal Suspended'}
          </h1>
          <p className="text-xs text-slate-500">
            {unknownSchoolSlug
              ? `No registered school portal exists at /${slugLabel}. Please check the URL provided by your school.`
              : `The portal for /${slugLabel} is currently inactive. Please contact the platform administrator.`}
          </p>
        </div>
      </div>
    );
  }

  const isSchoolPortal = !isRootPortal;

  return (
    <div className="min-h-dvh flex flex-col justify-center bg-slate-50 text-slate-900 px-4 py-8">
      <div className="w-full max-w-md mx-auto">
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 shadow-sm space-y-6">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Bus className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold text-slate-900 truncate">
                {isSchoolPortal ? activeOrg.name : 'Transport Control Portal'}
              </h1>
              <p className="text-xs text-slate-500">
                {isSchoolPortal ? 'School Portal Sign In' : 'Platform Admin Sign In'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                User ID / Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-500 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder={isSchoolPortal ? `user@${activeOrg!.slug}.com` : 'admin@admin.com'}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-xl pl-10 pr-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-500 outline-none transition"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-500 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-xl pl-10 pr-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-500 outline-none transition"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2.5">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-bold py-3.5 rounded-xl text-sm transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {isSchoolPortal && (
            <p className="text-xs text-slate-500 text-center">
              Sign in with the credentials provided by your School Admin.
            </p>
          )}

          <LegalFooterLinks
            schoolName={isSchoolPortal ? activeOrg.name : undefined}
            schoolAdminEmail={isSchoolPortal ? activeOrg.adminEmail : undefined}
            className="pt-3 border-t border-slate-100"
          />
        </div>
      </div>
    </div>
  );
};
