import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit2,
  GraduationCap,
  KeyRound,
  Lock,
  MapPin,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DPDP_NOTICE_VERSION } from '../components/ParentalConsentGate';
import BlurText from '../components/reactbits/BlurText';
import ClickSpark from '../components/reactbits/ClickSpark';
import CountUp from '../components/reactbits/CountUp';
import Magnet from '../components/reactbits/Magnet';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import { callAdminApi } from '../services/adminApi';
import { useTransport } from '../services/realtimeStore';
import type { Student } from '../types/models';
import { neutralizeCsvCell, parseCsv } from '../utils/csv';
import { useEscapeKey } from '../utils/useEscapeKey';
import { isValidPhone, sanitizePhoneInput, sanitizeUpperCodeInput } from '../utils/validation';

const MAX_CSV_BYTES = 1024 * 1024; // 1 MB
const MAX_CSV_ROWS = 500;

export const StudentsPage: React.FC = () => {
  const {
    students,
    buses,
    routes,
    levels,
    trips,
    activeOrg,
    pickupRequests,
    saveStudent,
    bulkImportStudents,
    deleteStudent,
    submitPickupChangeRequest,
    reviewPickupChangeRequest,
  } = useTransport();

  const [query, setQuery] = useState('');
  const [consentFilter, setConsentFilter] = useState<'all' | 'pending' | 'withdrawn'>('all');
  const [copiedReminder, setCopiedReminder] = useState(false);
  const [editing, setEditing] = useState<Partial<Student> | null>(null);
  const [portalPassword, setPortalPassword] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  useEscapeKey(Boolean(editing), () => setEditing(null));

  const pendingRequests = pickupRequests.filter((r) => r.status === 'pending');
  const pendingConsentStudents = students.filter(
    (s) => (s.parentalConsent?.status || 'pending') === 'pending'
  );
  const withdrawnConsentStudents = students.filter(
    (s) => s.parentalConsent?.status === 'withdrawn'
  );

  const filtered = students.filter((s) => {
    const consentStatus = s.parentalConsent?.status || 'pending';
    if (consentFilter === 'pending' && consentStatus !== 'pending') return false;
    if (consentFilter === 'withdrawn' && consentStatus !== 'withdrawn') return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.admissionNo.toLowerCase().includes(q) ||
      s.parentName.toLowerCase().includes(q) ||
      s.parentPhone.toLowerCase().includes(q) ||
      s.className.toLowerCase().includes(q)
    );
  });

  const copyPendingConsentReminder = () => {
    const portalUrl = `${window.location.origin}/${activeOrg.slug}`;
    const names = pendingConsentStudents
      .map((s) => `${s.name} (${s.parentPhone})`)
      .join(', ');
    const text = `Dear Parent, please log in to ${activeOrg.name} Bus Portal (${portalUrl}) to complete your DPDP parental consent for live bus tracking. Pending: ${names}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedReminder(true);
    window.setTimeout(() => setCopiedReminder(false), 2500);
  };

  const openNew = () => {
    setError('');
    setPortalPassword('');
    setEditing({
      id: `stu-${Date.now()}`,
      admissionNo: `${activeOrg.slug.toUpperCase()}-${new Date().getFullYear()}-${String(students.length + 101).padStart(4, '0')}`,
      name: '',
      className: '',
      section: '',
      homeAddress: '',
      pickupLocked: true,
      parentName: '',
      parentPhone: '',
      emergencyPhone: '',
      loginId: '',
      transportLevelId: levels[0]?.id || '',
    });
  };

  const copyStudentCreds = (st: Student) => {
    const portalUrl = `${window.location.origin}/${activeOrg.slug}`;
    const text = `Portal URL: ${portalUrl}\nUser ID: ${st.loginId || st.admissionNo}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(st.id);
    window.setTimeout(() => setCopiedId(null), 2500);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setError('');
    if (!editing?.name || !editing.parentName || !editing.parentPhone) return;

    const cleanParentPhone = sanitizePhoneInput(editing.parentPhone).trim();
    if (!isValidPhone(cleanParentPhone)) {
      setError('Parent Phone must contain 10–15 digits (no letters).');
      return;
    }

    const cleanEmergencyPhone = editing.emergencyPhone
      ? sanitizePhoneInput(editing.emergencyPhone).trim()
      : '';
    if (cleanEmergencyPhone && !isValidPhone(cleanEmergencyPhone)) {
      setError('Emergency Contact must contain 10–15 digits (no letters).');
      return;
    }

    const cleanAdmissionNo = sanitizeUpperCodeInput(editing.admissionNo || '').trim();
    const selectedRoute = routes.find((r) => r.id === editing.routeId);
    const selectedStop = selectedRoute?.stops.find((st) => st.id === editing.pickupStopId);
    const firstWord =
      editing.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '') || 'student';
    const admSlug = (cleanAdmissionNo || editing.id || String(Date.now()))
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    const fallbackLogin = `${firstWord}.${admSlug}@${activeOrg.slug}.portal.invalid`;

    const res = await saveStudent(
      {
        id: editing.id || `stu-${Date.now()}`,
        admissionNo: cleanAdmissionNo || `${activeOrg.slug.toUpperCase()}-${Date.now()}`,
        name: editing.name.trim(),
        className: editing.className?.trim() || '',
        section: editing.section?.trim() || '',
        homeAddress: editing.homeAddress?.trim() || '',
        pickupLocked: editing.pickupLocked ?? true,
        parentName: editing.parentName.trim(),
        parentPhone: cleanParentPhone,
        emergencyPhone: cleanEmergencyPhone || undefined,
        loginId: editing.loginId?.trim() || fallbackLogin,
        busId: editing.busId || undefined,
        routeId: editing.routeId || undefined,
        pickupStopId: editing.pickupStopId || undefined,
        pickupLat: selectedStop?.lat ?? editing.pickupLat,
        pickupLng: selectedStop?.lng ?? editing.pickupLng,
        transportLevelId: editing.transportLevelId || levels[0]?.id,
        parentalConsent: editing.parentalConsent,
      },
      portalPassword.trim() || undefined
    );

    if (!res.ok) {
      setError(res.error || 'Could not save student.');
      return;
    }
    setPortalPassword('');
    setEditing(null);
  };

  const exportCsv = () => {
    const header = [
      'admissionNo',
      'name',
      'className',
      'section',
      'homeAddress',
      'parentName',
      'parentPhone',
      'emergencyPhone',
      'busNumber',
      'routeName',
    ];
    const rows = students.map((s) => {
      const bus = buses.find((b) => b.id === s.busId)?.busNumber || '';
      const route = routes.find((r) => r.id === s.routeId)?.name || '';
      return [
        s.admissionNo,
        s.name,
        s.className,
        s.section,
        s.homeAddress,
        s.parentName,
        s.parentPhone,
        s.emergencyPhone || '',
        bus,
        route,
      ]
        .map((v) => neutralizeCsvCell(v))
        .join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'school-students-dataset.csv';
    a.click();
    URL.revokeObjectURL(url);
    callAdminApi('logAuditEvent', {
      orgSlug: activeOrg.slug,
      eventType: 'exportStudentsCsv',
      detail: `Exported ${students.length} student record(s)`,
    }).catch(() => {});
  };

  // LEG-03: DPDP Right of Access / Portable JSON export scoped strictly to a single student
  const exportStudentJson = (st: Student) => {
    const studentReqs = pickupRequests.filter((r) => r.studentId === st.id);
    const studentTrips = trips
      .filter((t) => Boolean(t.attendance[st.id]))
      .map((t) => ({
        tripId: t.id,
        type: t.type,
        status: t.status,
        startedAt: t.startedAt,
        endedAt: t.endedAt,
        attendance: t.attendance[st.id],
      }));
    const payload = {
      exportedAt: new Date().toISOString(),
      school: activeOrg.name,
      student: st,
      pickupRequests: studentReqs,
      tripAttendance: studentTrips,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `student-${st.admissionNo.replace(/[^a-zA-Z0-9_-]/g, '_')}-data.json`;
    a.click();
    URL.revokeObjectURL(url);
    callAdminApi('logAuditEvent', {
      orgSlug: activeOrg.slug,
      eventType: 'exportStudentDataJson',
      detail: `Exported portable JSON for ${st.admissionNo}`,
    }).catch(() => {});
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (file.size > MAX_CSV_BYTES) {
      setBanner('CSV rejected: file exceeds the 1 MB maximum size limit.');
      setTimeout(() => setBanner(''), 5000);
      return;
    }

    const text = await file.text();
    const parsedRows = parseCsv(text);
    if (parsedRows.length < 2) {
      setBanner('CSV has no data rows to import.');
      setTimeout(() => setBanner(''), 4000);
      return;
    }

    const dataRows = parsedRows.slice(1);
    if (dataRows.length > MAX_CSV_ROWS) {
      setBanner(`CSV rejected: ${dataRows.length} rows exceeds the ${MAX_CSV_ROWS}-row cap.`);
      setTimeout(() => setBanner(''), 5000);
      return;
    }

    const cleanPhone = (raw: string) => raw.replace(/[^+0-9\s-]/g, '').trim().slice(0, 20);
    const imported: Student[] = [];
    let skipped = 0;

    for (let i = 0; i < dataRows.length; i++) {
      const cols = dataRows[i];
      const name = (cols[1] || '').trim().slice(0, 100);
      if (name.length < 2) {
        skipped++;
        continue;
      }
      const admissionNo = (cols[0] || `${activeOrg.slug.toUpperCase()}-IMP-${i + 1}`)
        .trim()
        .slice(0, 40);
      const emergencyPhone = cleanPhone(cols[7] || '');
      imported.push({
        id: `stu-${Date.now()}-${i}`,
        admissionNo,
        name,
        className: (cols[2] || '1').trim().slice(0, 20),
        section: (cols[3] || 'A').trim().slice(0, 10),
        homeAddress: (cols[4] || '').trim().slice(0, 250),
        parentName: (cols[5] || 'Parent').trim().slice(0, 100),
        parentPhone: cleanPhone(cols[6] || ''),
        emergencyPhone: emergencyPhone || undefined,
        pickupLocked: true,
        transportLevelId: levels[0]?.id,
      });
    }

    if (imported.length > 0) {
      const res = await bulkImportStudents(imported);
      callAdminApi('logAuditEvent', {
        orgSlug: activeOrg.slug,
        eventType: 'bulkImportStudents',
        detail: `Imported ${res.imported} student(s), skipped ${skipped}`,
      }).catch(() => {});
      setBanner(
        skipped > 0
          ? `Imported ${res.imported} student(s) (${skipped} invalid row(s) skipped).`
          : `Imported ${res.imported} student(s) into dataset.`
      );
      setTimeout(() => setBanner(''), 4500);
    } else {
      setBanner('No valid student rows found in CSV (student name is required).');
      setTimeout(() => setBanner(''), 4500);
    }
  };

  const simulateParentChangeRequest = async () => {
    if (!import.meta.env.DEV) return;
    const target = students[0];
    if (!target) return;
    await submitPickupChangeRequest({
      studentId: target.id,
      studentName: target.name,
      requestedBy: `${target.parentName} (Parent)`,
      reason: 'Home shifted near Sector 47 Main Gate',
      newAddress: 'Plot 14, Sector 47, Gurugram',
      newLat: 28.4272,
      newLng: 77.0445,
    });
  };

  const selectedModalRoute = routes.find((r) => r.id === editing?.routeId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <BlurText as="h2" text="Student Dataset & Approvals" animateBy="words" delay={40} trigger="load" className="text-lg font-extrabold text-[#141820]" />
          <p className="text-xs text-slate-500">
            Full profiles, CSV import/export & locked pickup change approvals
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleImportCsv}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
          >
            <Upload className="h-3.5 w-3.5" />
            Import CSV
          </button>
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
          <Magnet padding={12} magnetStrength={0.18}>
            <ClickSpark sparkColor="#F59E0B" sparkRadius={16}>
              <button
                onClick={openNew}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#141820] hover:bg-slate-800 text-[#FAF8F3] text-xs font-semibold shadow-sm cursor-pointer"
              >
                <Plus className="h-4 w-4 text-[#F59E0B]" />
                Add Student
              </button>
            </ClickSpark>
          </Magnet>
        </div>
      </div>

      {/* Animated Student KPI Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <SpotlightCard theme="light" spotlightColor="rgba(29, 78, 216, 0.12)" borderGlow={0.3} className="!rounded-2xl !p-3 border border-[#E6E1D6]">
          <div className="text-[11px] font-bold uppercase text-slate-500">Total Students</div>
          <div className="text-xl font-black text-[#141820] mt-0.5"><CountUp to={students.length} duration={0.8} trigger="load" /></div>
        </SpotlightCard>
        <SpotlightCard theme="light" spotlightColor="rgba(217, 119, 6, 0.14)" borderGlow={0.3} className="!rounded-2xl !p-3 border border-[#E6E1D6]">
          <div className="text-[11px] font-bold uppercase text-amber-700">Consent Pending</div>
          <div className="text-xl font-black text-[#B45309] mt-0.5"><CountUp to={pendingConsentStudents.length} duration={0.8} trigger="load" /></div>
        </SpotlightCard>
        <SpotlightCard theme="light" spotlightColor="rgba(4, 120, 87, 0.12)" borderGlow={0.3} className="!rounded-2xl !p-3 border border-[#E6E1D6]">
          <div className="text-[11px] font-bold uppercase text-emerald-700">Update Requests</div>
          <div className="text-xl font-black text-[#047857] mt-0.5"><CountUp to={pendingRequests.length} duration={0.8} trigger="load" /></div>
        </SpotlightCard>
      </div>

      {banner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium px-3 py-2.5 rounded-xl">
          {banner}
        </div>
      )}

      {/* Pending Student Profile & Pickup Change Requests */}
      <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-amber-700" />
            <span className="text-xs font-bold text-amber-950">
              Student Update & Pickup Requests ({pendingRequests.length} pending)
            </span>
          </div>
          {import.meta.env.DEV && (
            <button
              onClick={simulateParentChangeRequest}
              className="text-[11px] font-semibold text-amber-800 underline"
            >
              + Simulate Parent Request
            </button>
          )}
        </div>

        {pendingRequests.length === 0 ? (
          <p className="text-xs text-amber-800/80">
            No pending requests. All student details & pickup pins remain locked until Admin approves.
          </p>
        ) : (
          <div className="space-y-2">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="bg-white border border-amber-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="text-xs space-y-0.5">
                  <div className="font-bold text-slate-900">
                    {req.studentName}{' '}
                    <span className="font-normal text-slate-500">• {req.requestedBy}</span>
                  </div>
                  {req.newStudentName && (
                    <div className="text-slate-700">
                      New Student Name: <span className="font-semibold">{req.newStudentName}</span>
                    </div>
                  )}
                  {req.newParentName && (
                    <div className="text-slate-700">
                      New Parent Name: <span className="font-semibold">{req.newParentName}</span>
                    </div>
                  )}
                  {req.newParentPhone && (
                    <div className="text-slate-700">
                      New Phone: <span className="font-mono font-semibold">{req.newParentPhone}</span>
                    </div>
                  )}
                  {req.newEmergencyPhone && (
                    <div className="text-slate-700">
                      New Emergency Phone:{' '}
                      <span className="font-mono font-semibold">{req.newEmergencyPhone}</span>
                    </div>
                  )}
                  {req.newAddress && (
                    <div className="text-slate-700">
                      New Address: <span className="font-semibold">{req.newAddress}</span>
                    </div>
                  )}
                  {req.newLat !== undefined && req.newLng !== undefined && (
                    <div className="text-[11px] text-blue-700 font-mono">
                      New Pin: {req.newLat.toFixed(4)}, {req.newLng.toFixed(4)}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-500">Reason: {req.reason}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => reviewPickupChangeRequest(req.id, 'approved')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                  >
                    <Check className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button
                    onClick={() => reviewPickupChangeRequest(req.id, 'rejected')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs font-semibold"
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="relative">
        <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-3" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, admission no, class, or parent phone..."
          className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-sm"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${students.length})` },
              { id: 'pending', label: `Consent Pending (${pendingConsentStudents.length})` },
              { id: 'withdrawn', label: `Withdrawn (${withdrawnConsentStudents.length})` },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setConsentFilter(chip.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                consentFilter === chip.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {pendingConsentStudents.length > 0 && (
          <button
            type="button"
            onClick={copyPendingConsentReminder}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-semibold"
          >
            {copiedReminder ? (
              <>
                <Check className="h-3.5 w-3.5" /> Copied Reminder
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Copy Pending Consent Reminder
              </>
            )}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {filtered.map((student) => {
          const bus = buses.find((b) => b.id === student.busId);
          const route = routes.find((r) => r.id === student.routeId);
          const stop = route?.stops.find((st) => st.id === student.pickupStopId);

          return (
            <SpotlightCard
              key={student.id}
              theme="light"
              spotlightColor="rgba(124, 58, 237, 0.10)"
              borderGlow={0.3}
              className="!rounded-2xl !p-4 border border-[#E6E1D6] shadow-sm"
            >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{student.name}</span>
                      <span className="text-xs font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                        {student.admissionNo}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      Class {student.className}
                      {student.section ? `-${student.section}` : ''} • {student.homeAddress}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="Export Student Data (DPDP JSON)"
                    onClick={() => exportStudentJson(student)}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    title="Edit Student"
                    onClick={() => {
                      setError('');
                      setPortalPassword('');
                      setEditing(student);
                    }}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    title="Erase Student Data"
                    onClick={() => {
                      if (
                        window.confirm(
                          `Permanently erase ${student.name} (${student.admissionNo}), revoke portal access, and delete their pickup requests & attendance entries?`
                        )
                      ) {
                        deleteStudent(student.id);
                      }
                    }}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-2.5">
                <div>
                  <span className="text-slate-500 block text-xs uppercase">Bus & Route</span>
                  <span className="font-medium text-slate-800">
                    {bus?.busNumber || 'Unassigned'} {route ? `• ${route.name}` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs uppercase">Fixed Pickup</span>
                  <span className="font-medium text-slate-800 inline-flex items-center gap-1">
                    <Lock className="h-3 w-3 text-amber-600" />
                    {stop?.name || 'Custom Pin'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Parent: {student.parentName}</span>
                <span className="inline-flex items-center gap-1 font-mono text-slate-700">
                  <Phone className="h-3 w-3" />
                  {student.parentPhone}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                  DPDP Parental Consent
                </span>
                <span
                  className={`font-bold uppercase text-xs px-2 py-0.5 rounded-full ${
                    student.parentalConsent?.status === 'granted'
                      ? 'bg-emerald-100 text-emerald-700'
                      : student.parentalConsent?.status === 'withdrawn'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {student.parentalConsent?.status || 'pending'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] pt-1.5 border-t border-slate-100">
                <span className="inline-flex items-center gap-1 font-mono text-slate-600 truncate">
                  <KeyRound className="h-3 w-3 text-indigo-600 shrink-0" />
                  {student.loginId || student.admissionNo}
                </span>
                <button
                  type="button"
                  onClick={() => copyStudentCreds(student)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold shrink-0"
                >
                  {copiedId === student.id ? (
                    <>
                      <Check className="h-3 w-3" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy Login
                    </>
                  )}
                </button>
              </div>
            </div>
            </SpotlightCard>
          );
        })}
      </div>

      {editing && (
        <div
          onClick={() => setEditing(null)}
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSave}
            className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-3 max-h-[90dvh] overflow-y-auto"
          >
            <h3 className="text-base font-bold text-slate-900">
              {students.some((s) => s.id === editing.id) ? 'Edit Student' : 'Register Student'}
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Admission No</label>
                <input
                  type="text"
                  required
                  value={editing.admissionNo || ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      admissionNo: sanitizeUpperCodeInput(e.target.value),
                    })
                  }
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Student Name</label>
                <input
                  type="text"
                  required
                  value={editing.name || ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Class</label>
                <input
                  type="text"
                  value={editing.className || ''}
                  onChange={(e) => setEditing({ ...editing, className: e.target.value })}
                  placeholder="5"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Section</label>
                <input
                  type="text"
                  value={editing.section || ''}
                  onChange={(e) => setEditing({ ...editing, section: e.target.value })}
                  placeholder="A"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Home Address</label>
              <input
                type="text"
                value={editing.homeAddress || ''}
                onChange={(e) => setEditing({ ...editing, homeAddress: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Parent Name</label>
                <input
                  type="text"
                  required
                  value={editing.parentName || ''}
                  onChange={(e) => setEditing({ ...editing, parentName: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Parent Phone</label>
                <input
                  type="tel"
                  inputMode="tel"
                  required
                  value={editing.parentPhone || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, parentPhone: sanitizePhoneInput(e.target.value) })
                  }
                  placeholder="+91 98100 11223"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Emergency Contact</label>
              <input
                type="tel"
                inputMode="tel"
                value={editing.emergencyPhone || ''}
                onChange={(e) =>
                  setEditing({ ...editing, emergencyPhone: sanitizePhoneInput(e.target.value) })
                }
                placeholder="+91 ..."
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Portal Login ID</label>
                <input
                  type="text"
                  value={editing.loginId || ''}
                  onChange={(e) => setEditing({ ...editing, loginId: e.target.value })}
                  placeholder="parent@example.com"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Set / Reset Password (min 8)
                </label>
                <input
                  type="password"
                  minLength={8}
                  value={portalPassword}
                  onChange={(e) => setPortalPassword(e.target.value)}
                  placeholder="Min 8 chars (blank = keep)"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Assign Bus</label>
                <select
                  value={editing.busId || ''}
                  onChange={(e) => {
                    const busId = e.target.value || undefined;
                    const bus = buses.find((b) => b.id === busId);
                    setEditing({
                      ...editing,
                      busId,
                      routeId: bus?.routeId ?? editing.routeId,
                      transportLevelId: bus?.transportLevelId ?? editing.transportLevelId,
                    });
                  }}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm bg-white"
                >
                  <option value="">Unassigned</option>
                  {buses.map((b) => {
                    const count = students.filter(
                      (st) => st.busId === b.id && st.id !== editing.id
                    ).length;
                    return (
                      <option key={b.id} value={b.id}>
                        {b.busNumber} ({count}/{b.capacity})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Route</label>
                <select
                  value={editing.routeId || ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      routeId: e.target.value || undefined,
                      pickupStopId: undefined,
                    })
                  }
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm bg-white"
                >
                  <option value="">Select route</option>
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedModalRoute && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Pickup Stop</label>
                <select
                  value={editing.pickupStopId || ''}
                  onChange={(e) => setEditing({ ...editing, pickupStopId: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm bg-white"
                >
                  <option value="">Select stop</option>
                  {selectedModalRoute.stops.map((st) => (
                    <option key={st.id} value={st.id}>
                      #{st.order} {st.name} ({st.expectedTime})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                DPDP Parental Consent ({DPDP_NOTICE_VERSION})
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Consent Status</label>
                  <select
                    value={editing.parentalConsent?.status || 'pending'}
                    onChange={(e) => {
                      const status = e.target.value as 'pending' | 'granted' | 'withdrawn';
                      setEditing({
                        ...editing,
                        parentalConsent: {
                          status,
                          noticeVersion: DPDP_NOTICE_VERSION,
                          guardianName: editing.parentName || '',
                          guardianPhone: editing.parentPhone || '',
                          verificationMethod:
                            editing.parentalConsent?.verificationMethod ||
                            'school_verified_guardian',
                          verificationRef: editing.parentalConsent?.verificationRef,
                          purposeCommuteSafety: status === 'granted',
                          grantedAt:
                            status === 'granted'
                              ? editing.parentalConsent?.grantedAt ?? Date.now()
                              : editing.parentalConsent?.grantedAt,
                          withdrawnAt: status === 'withdrawn' ? Date.now() : undefined,
                          recordedBy: 'school_admin',
                        },
                      });
                    }}
                    className="w-full border border-slate-200 rounded-xl px-2.5 py-2 text-xs bg-white"
                  >
                    <option value="pending">Pending (Parent signs in portal)</option>
                    <option value="granted">Granted (School-verified)</option>
                    <option value="withdrawn">Withdrawn</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Verification Ref (Optional)
                  </label>
                  <input
                    type="text"
                    value={editing.parentalConsent?.verificationRef || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        parentalConsent: {
                          status: editing.parentalConsent?.status || 'pending',
                          noticeVersion: DPDP_NOTICE_VERSION,
                          guardianName: editing.parentName || '',
                          guardianPhone: editing.parentPhone || '',
                          verificationMethod: 'school_verified_guardian',
                          verificationRef: e.target.value.trim() || undefined,
                          purposeCommuteSafety:
                            (editing.parentalConsent?.status || 'pending') === 'granted',
                          grantedAt: editing.parentalConsent?.grantedAt,
                          recordedBy: 'school_admin',
                        },
                      })
                    }
                    placeholder="Form # / DigiLocker Ref"
                    className="w-full border border-slate-200 rounded-xl px-2.5 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            {error && (
              <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {error}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="flex-1 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold"
              >
                Save Student
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
