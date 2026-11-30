import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, Bus, ExternalLink, Lock, Mail, Search, ShieldCheck } from 'lucide-react';
import BlurText from './reactbits/BlurText';
import ClickSpark from './reactbits/ClickSpark';
import Magnet from './reactbits/Magnet';
import ShinyText from './reactbits/ShinyText';
import SpotlightCard from './reactbits/SpotlightCard';
import StarBorder from './reactbits/StarBorder';
import StatusMark from './reactbits/StatusMark';
import { LegalFooterLinks } from './LegalModal';
import { useTransport } from '../services/realtimeStore';

interface AuthScreenProps {
  onBackToLanding?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onBackToLanding }) => {
  const { isRootPortal, unknownSchoolSlug, activeOrg, organizations, loginPortal, requestPasswordReset } =
    useTransport();

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [schoolQuery, setSchoolQuery] = useState('');
  const [apiSchoolMatches, setApiSchoolMatches] = useState<{ slug: string; name: string }[]>([]);

  useEffect(() => {
    const q = schoolQuery.trim();
    if (!isRootPortal || q.length < 3) {
      setApiSchoolMatches([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/find-school?q=${encodeURIComponent(q)}`);
        if (!res.ok) return;
        const data = (await res.json()) as { matches?: { slug: string; name: string }[] };
        if (Array.isArray(data.matches)) {
          setApiSchoolMatches(data.matches);
        }
      } catch {
        // ignore network errors on lookup
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [schoolQuery, isRootPortal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await loginPortal(loginId, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError('');
    setNotice('');
    const cleanEmail = loginId.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Enter your registered email User ID above first, then tap Forgot Password.');
      return;
    }
    setResetting(true);
    try {
      await requestPasswordReset(cleanEmail);
      setNotice(
        'If an account exists for that email, a password reset link has been sent. Otherwise, ask your School Admin to reset your password.'
      );
    } catch {
      // Do not reveal account existence on reset requests
      setNotice(
        'If an account exists for that email, a password reset link has been sent. Otherwise, ask your School Admin to reset your password.'
      );
    } finally {
      setResetting(false);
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
    <div className="min-h-dvh flex flex-col justify-center bg-[#FAF8F3]/75 text-[#141820] px-4 py-8">
      <div className="w-full max-w-md mx-auto">
        <SpotlightCard
          theme="light"
          spotlightColor="rgba(217, 119, 6, 0.14)"
          borderGlow={0.5}
          intensity={0.2}
          className="!rounded-3xl !p-6 sm:!p-7 !bg-[#FFFFFF]/95 backdrop-blur-md border border-[#E6E1D6] shadow-[0_18px_48px_-16px_rgba(20,24,32,0.14)]"
        >
          <div className="space-y-6">
          <div className="flex items-center justify-between gap-2">
            {onBackToLanding ? (
              <button
                type="button"
                onClick={onBackToLanding}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#141820] transition cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Overview
              </button>
            ) : (
              <span />
            )}
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F2EDE2] border border-[#E6E1D6] text-[10px] font-bold uppercase tracking-wider text-[#141820]">
              <StatusMark status="running" color="#047857" size={12} />
              <ShinyText text="TLS Encrypted" speed={3} className="text-[10px] font-bold text-[#141820]" />
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#D97706] to-[#B45309] text-white flex items-center justify-center shrink-0 shadow-sm">
              <Bus className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <BlurText
                text={isSchoolPortal ? activeOrg.name : 'Transport Control Portal'}
                animateBy="words"
                delay={45}
                trigger="load"
                className="text-lg font-extrabold text-[#141820]"
              />
              <p className="text-xs text-[#475569]">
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
                  type="email"
                  autoComplete="username"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder={isSchoolPortal ? 'name@yourschool.org' : 'admin@yourdomain.org'}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-xl pl-10 pr-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-500 outline-none transition"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={resetting}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50"
                >
                  {resetting ? 'Sending...' : 'Forgot password?'}
                </button>
              </div>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-500 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  autoComplete="current-password"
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

            {notice && (
              <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5">
                {notice}
              </div>
            )}

            <Magnet padding={24} magnetStrength={4} className="w-full">
              <StarBorder
                as="div"
                color="#D97706"
                className="w-full rounded-xl"
              >
                <ClickSpark sparkColor="#F59E0B" sparkRadius={18} className="w-full">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[44px] bg-[#141820] hover:bg-[#1E293B] active:scale-[0.99] text-[#FAF8F3] font-bold py-3.5 rounded-xl text-sm transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4 text-[#F59E0B]" />
                    {loading ? 'Signing in...' : 'Sign In'}
                  </button>
                </ClickSpark>
              </StarBorder>
            </Magnet>
          </form>

          {isSchoolPortal ? (
            <p className="text-xs text-slate-500 text-center">
              Sign in with the credentials provided by your School Admin.
            </p>
          ) : (
            <div className="pt-3 border-t border-[#E6E1D6] space-y-2.5">
              <div className="text-xs font-bold text-[#141820]">
                Forgot your School Portal URL?
              </div>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[#475569] absolute left-3 top-3" />
                <input
                  type="text"
                  value={schoolQuery}
                  onChange={(e) => setSchoolQuery(e.target.value)}
                  placeholder="Search school name, email, or phone..."
                  className="w-full bg-[#FAF8F3] border border-[#E6E1D6] focus:border-[#D97706] rounded-xl pl-8 pr-3 py-2 text-xs text-[#141820] placeholder:text-[#64748B] outline-none transition"
                />
              </div>
              {schoolQuery.trim().length > 0 && (
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {(() => {
                    const q = schoolQuery.trim().toLowerCase();
                    const localMatches = organizations
                      .filter(
                        (o) =>
                          o.status === 'active' &&
                          (o.name.toLowerCase().includes(q) ||
                            o.slug.toLowerCase().includes(q) ||
                            (o.adminEmail || '').toLowerCase().includes(q))
                      )
                      .map((o) => ({ slug: o.slug, name: o.name }));
                    const merged = new Map<string, { slug: string; name: string }>();
                    for (const item of [...apiSchoolMatches, ...localMatches]) {
                      if (!merged.has(item.slug)) merged.set(item.slug, item);
                    }
                    return Array.from(merged.values()).slice(0, 6);
                  })()
                    .map((org) => {
                      const host = window.location.hostname.toLowerCase();
                      const isHexova =
                        host === 'bustracker.hexova.blog' ||
                        host.endsWith('.bustracker.hexova.blog');
                      const targetUrl = isHexova
                        ? `https://${org.slug}.bustracker.hexova.blog/`
                        : `/${org.slug}`;
                      return (
                        <a
                          key={org.slug}
                          href={targetUrl}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF8F3] hover:bg-[#F2EDE2] border border-[#E6E1D6] text-xs transition"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-[#141820] truncate">{org.name}</div>
                            <div className="text-[11px] font-mono text-[#1D4ED8] truncate">
                              {isHexova ? `${org.slug}.bustracker.hexova.blog` : `/${org.slug}`}
                            </div>
                          </div>
                          <ExternalLink className="h-3.5 w-3.5 text-[#D97706] shrink-0" />
                        </a>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          <LegalFooterLinks
            schoolName={isSchoolPortal ? activeOrg.name : undefined}
            schoolAdminEmail={isSchoolPortal ? activeOrg.adminEmail : undefined}
            className="pt-3 border-t border-slate-100"
          />
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
};
