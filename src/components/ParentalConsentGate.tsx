import React, { useState } from 'react';
import { CheckCircle2, FileText, ShieldCheck, UserCheck } from 'lucide-react';
import ClickSpark from './reactbits/ClickSpark';
import SpotlightCard from './reactbits/SpotlightCard';
import type { ParentalConsentRecord, SchoolConfig, Student } from '../types/models';
import { usePortalLang } from '../utils/i18n';

export const DPDP_NOTICE_VERSION = 'DPDP-2025-v1';

interface ParentalConsentGateProps {
  student: Student;
  school: SchoolConfig;
  adminEmail?: string;
  onGrantConsent: (record: ParentalConsentRecord) => Promise<void>;
  onSignOut: () => void;
}

export const ParentalConsentGate: React.FC<ParentalConsentGateProps> = ({
  student,
  school,
  adminEmail,
  onGrantConsent,
  onSignOut,
}) => {
  const { lang, toggleLang } = usePortalLang();
  const [guardianName, setGuardianName] = useState(student.parentName || '');
  const [isAdultConfirmed, setIsAdultConfirmed] = useState(false);
  const [isPurposeConfirmed, setIsPurposeConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const isWithdrawn = student.parentalConsent?.status === 'withdrawn';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmed = guardianName.trim();
    if (trimmed.length < 2) {
      setError('Please enter your full name as the parent or lawful guardian.');
      return;
    }
    if (!isAdultConfirmed || !isPurposeConfirmed) {
      setError('Please confirm both declarations to continue.');
      return;
    }
    setSaving(true);
    try {
      await onGrantConsent({
        status: 'granted',
        noticeVersion: DPDP_NOTICE_VERSION,
        guardianName: trimmed,
        guardianPhone: student.parentPhone,
        verificationMethod: 'parent_portal_declaration',
        purposeCommuteSafety: true,
        grantedAt: Date.now(),
        recordedBy: 'parent',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save consent. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-[80dvh] flex flex-col justify-center max-w-lg mx-auto py-4">
      <SpotlightCard
        theme="light"
        spotlightColor="rgba(79, 70, 229, 0.12)"
        borderGlow={0.35}
        className="!rounded-3xl !p-5 sm:!p-6 border border-slate-200"
      >
        <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-slate-900">
                Parental Consent & Data Notice
              </h1>
              <p className="text-xs text-slate-500">
                {school.name} • Notice {DPDP_NOTICE_VERSION}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="text-xs font-extrabold text-slate-700 bg-slate-100 hover:bg-slate-200 px-2.5 py-1.5 rounded-xl"
            >
              {lang === 'en' ? 'हिंदी' : 'EN'}
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl shrink-0"
            >
              {lang === 'hi' ? 'लॉग आउट' : 'Sign Out'}
            </button>
          </div>
        </div>

        {lang === 'hi' && (
          <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-3 text-xs text-indigo-950 leading-relaxed">
            <strong>अभिभावक सहमति सूचना ({DPDP_NOTICE_VERSION}):</strong> {school.name} आपके बच्चे ({student.name}) की बस लोकेशन, पिकअप स्टॉप और बोर्डिंग/ड्रॉप समय केवल स्कूल यात्रा सुरक्षा के लिए प्रोसेस करता है। आप कभी भी <em>Bus &amp; Log</em> से सहमति वापस ले सकते हैं।
          </div>
        )}

        {isWithdrawn && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-3 text-xs">
            <strong>Consent previously withdrawn:</strong> Live bus tracking is paused for{' '}
            <strong>{student.name}</strong>. You may re-grant consent below at any time, or contact
            your School Transport Desk for data erasure.
          </div>
        )}

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5 text-xs text-slate-700 leading-relaxed">
          <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
            <FileText className="h-3.5 w-3.5 text-indigo-600" />
            How {school.name} processes your child&apos;s transport data
          </div>
          <ul className="list-disc pl-4 space-y-1.5">
            <li>
              <strong>Data processed:</strong> Student name ({student.name}), class/section,
              assigned bus &amp; pickup coordinates, boarding/drop timestamps, and parent/emergency
              contact numbers.
            </li>
            <li>
              <strong>Purpose limitation:</strong> Used strictly for child commute safety, live bus
              tracking during active school trips, and boarding/drop confirmations. Never used for
              behavioural tracking, profiling, or advertising.
            </li>
            <li>
              <strong>Your rights:</strong> You can view this data, request corrections under{' '}
              <em>Update Req</em>, or withdraw consent at any time under <em>Bus &amp; Log</em>.
            </li>
            <li>
              <strong>School Contact / Grievance Desk:</strong> {school.name}
              {adminEmail ? ` (${adminEmail})` : ''}.
            </li>
          </ul>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Parent / Lawful Guardian Full Name
            </label>
            <input
              type="text"
              required
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
              placeholder="Enter your full name"
              className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl px-3.5 py-2.5 text-sm text-slate-900 outline-none"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Registered Guardian Phone: <span className="font-mono">{student.parentPhone}</span>
            </p>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isAdultConfirmed}
              onChange={(e) => setIsAdultConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span className="text-xs text-slate-700 leading-relaxed">
              I confirm that I am aged 18+ and am the parent or lawful guardian of{' '}
              <strong>{student.name}</strong> (Admission No. {student.admissionNo}).
            </span>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-indigo-50/60 border border-indigo-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isPurposeConfirmed}
              onChange={(e) => setIsPurposeConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span className="text-xs text-slate-800 leading-relaxed">
              I have read the Data Notice ({DPDP_NOTICE_VERSION}) and grant consent to{' '}
              <strong>{school.name}</strong> to process my child&apos;s transport details strictly
              for school commute safety.
            </span>
          </label>

          {error && (
            <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {error}
            </div>
          )}

          <ClickSpark sparkColor="#4f46e5" sparkRadius={18} className="w-full">
            <button
              type="submit"
              disabled={saving || !isAdultConfirmed || !isPurposeConfirmed}
              className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-bold flex items-center justify-center gap-2 transition"
            >
              {saving ? (
                'Recording Consent...'
              ) : (
                <>
                  <UserCheck className="h-4 w-4" />
                  Confirm Guardian Identity &amp; Continue
                </>
              )}
            </button>
          </ClickSpark>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            Timestamped consent record stored for DPDP compliance
          </div>
        </form>
        </div>
      </SpotlightCard>
    </div>
  );
};
