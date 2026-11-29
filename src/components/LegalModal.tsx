import React, { useState } from 'react';
import { FileText, ShieldCheck, X } from 'lucide-react';
import { useEscapeKey } from '../utils/useEscapeKey';

export type LegalDocTab = 'privacy' | 'terms' | 'grievance';

interface LegalModalProps {
  initialTab: LegalDocTab;
  schoolName?: string;
  schoolAdminEmail?: string;
  onClose: () => void;
}

const GRIEVANCE_NAME =
  import.meta.env.VITE_GRIEVANCE_OFFICER_NAME || 'Grievance Officer (Platform Compliance Desk)';
const GRIEVANCE_EMAIL =
  import.meta.env.VITE_GRIEVANCE_OFFICER_EMAIL || 'privacy@schoolbus-portal.in';
const GRIEVANCE_PHONE =
  import.meta.env.VITE_GRIEVANCE_OFFICER_PHONE || 'Contact your School Transport Desk';

export const LegalModal: React.FC<LegalModalProps> = ({
  initialTab,
  schoolName,
  schoolAdminEmail,
  onClose,
}) => {
  const [tab, setTab] = useState<LegalDocTab>(initialTab);
  useEscapeKey(true, onClose);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-xl flex flex-col max-h-[88dvh]"
      >
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Legal, Privacy &amp; Compliance
              </h2>
              <p className="text-[11px] text-slate-500">
                DPDP Act 2023 • Notice Version DPDP-2025-v1
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal modal"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 mx-5 mt-3 rounded-xl">
          <button
            type="button"
            onClick={() => setTab('privacy')}
            className={`py-1.5 rounded-lg text-xs font-bold transition ${
              tab === 'privacy' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => setTab('terms')}
            className={`py-1.5 rounded-lg text-xs font-bold transition ${
              tab === 'terms' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            Terms of Use
          </button>
          <button
            type="button"
            onClick={() => setTab('grievance')}
            className={`py-1.5 rounded-lg text-xs font-bold transition ${
              tab === 'grievance' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            Grievance &amp; SLA
          </button>
        </div>

        <div className="p-5 overflow-y-auto text-xs text-slate-700 leading-relaxed space-y-3.5">
          {tab === 'privacy' && (
            <>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm mb-1">
                  1. Roles under the DPDP Act, 2023
                </h3>
                <p>
                  For each onboarded school{schoolName ? ` (${schoolName})` : ''}, the{' '}
                  <strong>School is the Data Fiduciary</strong> and this transport platform acts
                  strictly as a <strong>Data Processor</strong> processing student, parent, and
                  driver records solely on the school&apos;s documented instructions.
                </p>
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm mb-1">
                  2. Data Collected &amp; Strict Purpose Limitation
                </h3>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    <strong>Students &amp; Parents:</strong> Name, admission number, class/section,
                    pickup stop/coordinates, boarding/drop timestamps, and parent/emergency phone
                    numbers. Used solely for child commute safety and attendance notifications
                    during active school trips (never for behavioural tracking, profiling, or ads).
                  </li>
                  <li>
                    <strong>Drivers:</strong> Name, phone, license details (visible only to School
                    Admin), and live vehicle GPS strictly while a trip is actively On Duty.
                  </li>
                  <li>
                    <strong>Zero Ad / Analytics SDKs:</strong> No third-party advertising, social
                    tracking, or behavioural analytics SDKs are bundled in this application.
                  </li>
                </ul>
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm mb-1">
                  3. Data Retention &amp; Erasure
                </h3>
                <p>
                  Completed trip records are stamped with a <strong>30-day TTL expiry</strong> for
                  granular GPS/trip cleanup (or per the school&apos;s configured retention policy).
                  Parents may withdraw consent directly in the portal and request data export or
                  erasure through their School Transport Desk.
                </p>
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm mb-1">
                  4. Sub-Processors &amp; Hosting
                </h3>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    <strong>Google Cloud / Firebase (asia-south1, Mumbai):</strong> Authentication
                    and isolated per-school Firestore database.
                  </li>
                  <li>
                    <strong>Vercel Inc.:</strong> Web application hosting and server-side admin
                    endpoints.
                  </li>
                  <li>
                    <strong>Map Tiles &amp; Routing Provider:</strong> Configured via school/platform
                    environment settings (commercial DPA-backed tile/routing provider recommended
                    for production traffic).
                  </li>
                </ul>
              </div>
            </>
          )}

          {tab === 'terms' && (
            <>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm mb-1">
                  1. AIS-140 &amp; Regulatory Hardware Notice (Important)
                </h3>
                <p className="bg-amber-50 border border-amber-200 text-amber-950 rounded-xl p-3">
                  This software application <strong>supplements and does NOT replace</strong>{' '}
                  legally mandated MoRTH <strong>AIS-140</strong> ARAI-certified vehicle tracking
                  hardware, physical SOS panic buttons, speed governors, CCTV cameras, or trained
                  bus attendants required under CBSE and state school-transport regulations.
                  Schools remain responsible for maintaining compliant vehicle hardware and may
                  connect AIS-140 hardware telemetry via our ingestion webhook.
                </p>
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm mb-1">
                  2. Authorized Use &amp; Tenant Isolation
                </h3>
                <p>
                  Each school portal (<code>/&lt;schoolslug&gt;</code>) is isolated to authorized
                  School Admins, assigned Drivers, and verified Parents/Guardians. Sharing login
                  credentials across families or attempting unauthorized access to other students
                  or vehicles is prohibited.
                </p>
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm mb-1">
                  3. Driver On-Duty GPS Rules
                </h3>
                <p>
                  Drivers must only enable live GPS while actively On Duty for a scheduled school
                  shift. Location sharing automatically stops when duty ends, and drivers must
                  complete the empty-bus walk-through check before closing a trip.
                </p>
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm mb-1">
                  4. School Onboarding Obligations
                </h3>
                <p>
                  Schools must execute a Data Processing Agreement (DPA), obtain verifiable
                  parental consent before onboarding students, and verify driver licensing and
                  background clearances prior to assigning vehicles.
                </p>
              </div>
            </>
          )}

          {tab === 'grievance' && (
            <>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm mb-1">
                  1. Grievance Officer Contact
                </h3>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
                  <div>
                    <strong>Platform Grievance Officer:</strong> {GRIEVANCE_NAME}
                  </div>
                  <div>
                    <strong>Email:</strong> <span className="font-mono">{GRIEVANCE_EMAIL}</span>
                  </div>
                  <div>
                    <strong>Phone:</strong> {GRIEVANCE_PHONE}
                  </div>
                  {schoolName && (
                    <div className="pt-1.5 border-t border-slate-200 mt-1.5">
                      <strong>School Transport Desk ({schoolName}):</strong>{' '}
                      {schoolAdminEmail ? (
                        <span className="font-mono">{schoolAdminEmail}</span>
                      ) : (
                        'Contact your School Administration Office'
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm mb-1">
                  2. Data Breach Notification SLA
                </h3>
                <p>
                  In the event of a confirmed personal data breach affecting a school&apos;s tenant
                  data, the Platform will notify the affected School&apos;s designated Data
                  Fiduciary contact within <strong>24 hours</strong> of confirmation—providing
                  incident scope, affected record categories, and containment steps so the School
                  can fulfill its <strong>72-hour</strong> reporting obligations to the Data
                  Protection Board of India and affected parents.
                </p>
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm mb-1">
                  3. Exercising Data Principal Rights
                </h3>
                <p>
                  Parents and drivers may request access, correction, data export (JSON), consent
                  withdrawal, or erasure through the School Transport Desk or by emailing the
                  Grievance Officer above. Verified requests are processed within statutory
                  timelines.
                </p>
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
            <FileText className="h-3.5 w-3.5" />
            Draft compliance notice — have legal counsel review before commercial launch
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

interface LegalFooterLinksProps {
  schoolName?: string;
  schoolAdminEmail?: string;
  className?: string;
}

export const LegalFooterLinks: React.FC<LegalFooterLinksProps> = ({
  schoolName,
  schoolAdminEmail,
  className = '',
}) => {
  const [openTab, setOpenTab] = useState<LegalDocTab | null>(null);

  return (
    <>
      <div
        className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-slate-400 ${className}`}
      >
        <button
          type="button"
          onClick={() => setOpenTab('privacy')}
          className="hover:text-slate-700 underline underline-offset-2"
        >
          Privacy Policy
        </button>
        <span>•</span>
        <button
          type="button"
          onClick={() => setOpenTab('terms')}
          className="hover:text-slate-700 underline underline-offset-2"
        >
          Terms of Use
        </button>
        <span>•</span>
        <button
          type="button"
          onClick={() => setOpenTab('grievance')}
          className="hover:text-slate-700 underline underline-offset-2"
        >
          Grievance Officer
        </button>
      </div>

      {openTab && (
        <LegalModal
          initialTab={openTab}
          schoolName={schoolName}
          schoolAdminEmail={schoolAdminEmail}
          onClose={() => setOpenTab(null)}
        />
      )}
    </>
  );
};
