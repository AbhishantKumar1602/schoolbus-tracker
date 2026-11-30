import React, { useState } from 'react';
import {
  Check,
  Copy,
  Edit2,
  KeyRound,
  Phone,
  Plus,
  Power,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import BlurText from '../components/reactbits/BlurText';
import ClickSpark from '../components/reactbits/ClickSpark';
import CountUp from '../components/reactbits/CountUp';
import Magnet from '../components/reactbits/Magnet';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import StatusMark from '../components/reactbits/StatusMark';
import { useTransport } from '../services/realtimeStore';
import type { Driver } from '../types/models';
import { useEscapeKey } from '../utils/useEscapeKey';
import {
  hasLettersAndDigits,
  isValidPhone,
  sanitizePhoneInput,
  sanitizeUpperCodeInput,
} from '../utils/validation';

export const DriversPage: React.FC = () => {
  const { drivers, buses, activeOrg, saveDriver, deleteDriver } = useTransport();
  const [editing, setEditing] = useState<Partial<Driver> | null>(null);
  const [portalPassword, setPortalPassword] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [driverError, setDriverError] = useState('');
  useEscapeKey(Boolean(editing), () => setEditing(null));

  const openNew = () => {
    setDriverError('');
    setPortalPassword('');
    setEditing({
      id: `drv-${Date.now()}`,
      name: '',
      phone: '',
      licenseNumber: '',
      licenseExpiry: '',
      address: '',
      emergencyContact: '',
      loginMethod: 'username_password',
      username: '',
      active: true,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setDriverError('');
    if (!editing?.name || !editing.phone) return;

    const cleanPhone = sanitizePhoneInput(editing.phone).trim();
    if (!isValidPhone(cleanPhone)) {
      setDriverError('Phone Number must contain 10–15 digits (no letters).');
      return;
    }

    const cleanEmergency = editing.emergencyContact
      ? sanitizePhoneInput(editing.emergencyContact).trim()
      : '';
    if (cleanEmergency && !isValidPhone(cleanEmergency)) {
      setDriverError('Emergency Contact must contain 10–15 digits (no letters).');
      return;
    }

    const cleanLicense = editing.licenseNumber
      ? sanitizeUpperCodeInput(editing.licenseNumber, true).trim()
      : '';
    if (cleanLicense && !hasLettersAndDigits(cleanLicense)) {
      setDriverError('License No. must contain both capital letters and numbers (e.g. HR-26-2020001234).');
      return;
    }

    const firstWord =
      editing.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '') || 'driver';
    const idSuffix = (editing.id || String(Date.now()))
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(-4);
    const fallbackLogin = `${firstWord}.${idSuffix}@${activeOrg.slug}.portal.invalid`;
    const res = await saveDriver(
      {
        id: editing.id || `drv-${Date.now()}`,
        name: editing.name.trim(),
        phone: cleanPhone,
        licenseNumber: cleanLicense,
        licenseExpiry: editing.licenseExpiry || '',
        address: editing.address?.trim() || '',
        emergencyContact: cleanEmergency,
        loginMethod: 'username_password',
        username: editing.username?.trim() || fallbackLogin,
        active: editing.active ?? true,
        assignedBusId: editing.assignedBusId,
        policeVerificationStatus: editing.policeVerificationStatus || 'pending',
        policeVerificationRef: editing.policeVerificationRef?.trim() || undefined,
        policeVerificationDate: editing.policeVerificationDate || undefined,
        medicalExpiry: editing.medicalExpiry || undefined,
        badgeNumber: editing.badgeNumber?.trim() || undefined,
      },
      portalPassword.trim() || undefined
    );
    if (!res.ok) {
      setDriverError(res.error || 'Could not save driver.');
      return;
    }
    setPortalPassword('');
    setEditing(null);
  };

  const toggleActive = async (driver: Driver) => {
    await saveDriver({ ...driver, active: !driver.active });
  };

  const copyDriverCreds = (driver: Driver) => {
    const portalUrl = `${window.location.origin}/${activeOrg.slug}`;
    const text = `Portal URL: ${portalUrl}\nUser ID: ${driver.username || driver.phone}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(driver.id);
    window.setTimeout(() => setCopiedId(null), 2500);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <BlurText as="h2" text="Drivers" animateBy="words" delay={40} trigger="load" className="text-lg font-extrabold text-[#141820]" />
          <p className="text-xs text-slate-500">
            Admin-managed driver accounts, portal credentials & licenses
          </p>
        </div>
        <Magnet padding={14} magnetStrength={4}>
          <ClickSpark sparkColor="#F59E0B" sparkCount={8} sparkRadius={16}>
            <button
              onClick={openNew}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#141820] hover:bg-[#1E293B] text-[#FAF8F3] text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <Plus className="h-4 w-4 text-[#F59E0B]" />
              Add Driver
            </button>
          </ClickSpark>
        </Magnet>
      </div>

      {driverError && !editing && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium px-3.5 py-2.5 rounded-xl">
          {driverError}
        </div>
      )}

      {/* Animated Drivers KPI Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <SpotlightCard theme="light" spotlightColor="rgba(29, 78, 216, 0.12)" borderGlow={0.3} className="!rounded-2xl !p-3 border border-[#E6E1D6]">
          <div className="text-[11px] font-bold uppercase text-slate-500">Total Drivers</div>
          <div className="text-xl font-black text-[#141820] mt-0.5"><CountUp to={drivers.length} duration={0.8} trigger="load" /></div>
        </SpotlightCard>
        <SpotlightCard theme="light" spotlightColor="rgba(4, 120, 87, 0.14)" borderGlow={0.3} className="!rounded-2xl !p-3 border border-[#E6E1D6]">
          <div className="text-[11px] font-bold uppercase text-emerald-700">Active</div>
          <div className="text-xl font-black text-[#047857] mt-0.5"><CountUp to={drivers.filter((d) => d.active).length} duration={0.8} trigger="load" /></div>
        </SpotlightCard>
        <SpotlightCard theme="light" spotlightColor="rgba(217, 119, 6, 0.14)" borderGlow={0.3} className="!rounded-2xl !p-3 border border-[#E6E1D6]">
          <div className="text-[11px] font-bold uppercase text-amber-700">Police Verified</div>
          <div className="text-xl font-black text-[#B45309] mt-0.5"><CountUp to={drivers.filter((d) => d.policeVerificationStatus === 'verified').length} duration={0.8} trigger="load" /></div>
        </SpotlightCard>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {drivers.map((driver) => {
          const bus = buses.find((b) => b.driverId === driver.id);
          return (
            <SpotlightCard
              key={driver.id}
              theme="light"
              spotlightColor={driver.active ? 'rgba(29, 78, 216, 0.12)' : 'rgba(100, 116, 139, 0.08)'}
              borderGlow={0.32}
              className={`!rounded-2xl !p-4 border border-[#E6E1D6] shadow-sm ${driver.active ? '' : 'opacity-70'}`}
            >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div
                    className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                      driver.active
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{driver.name}</span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                          driver.active
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        <StatusMark decorative status={driver.active ? 'running' : 'pending'} progress={1} color={driver.active ? '#047857' : '#64748b'} size={10} />
                        {driver.active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                      <Phone className="h-3 w-3" />
                      <span>{driver.phone}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleActive(driver)}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                    title={driver.active ? 'Deactivate' : 'Activate'}
                  >
                    <Power className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => {
                      setDriverError('');
                      setPortalPassword('');
                      setEditing(driver);
                    }}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={async () => {
                      setDriverError('');
                      const res = await deleteDriver(driver.id);
                      if (!res.ok) setDriverError(res.error || 'Could not delete driver.');
                    }}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-2.5">
                <div>
                  <span className="text-slate-500 block text-xs uppercase">License</span>
                  <span className="font-mono text-slate-800">{driver.licenseNumber || 'N/A'}</span>
                  {driver.licenseExpiry &&
                    (() => {
                      const daysLeft = Math.ceil(
                        (new Date(driver.licenseExpiry).getTime() - Date.now()) /
                          (1000 * 60 * 60 * 24)
                      );
                      if (daysLeft < 0) {
                        return (
                          <span className="block text-xs font-bold text-rose-600 mt-0.5">
                            Expired ({driver.licenseExpiry})
                          </span>
                        );
                      }
                      if (daysLeft <= 60) {
                        return (
                          <span className="block text-xs font-bold text-amber-600 mt-0.5">
                            Expires in {daysLeft}d
                          </span>
                        );
                      }
                      return (
                        <span className="block text-xs text-slate-500 mt-0.5">
                          Exp: {driver.licenseExpiry}
                        </span>
                      );
                    })()}
                </div>
                <div>
                  <span className="text-slate-500 block text-xs uppercase">Assigned Bus</span>
                  <span className="font-medium text-slate-800">
                    {bus?.busNumber || 'Unassigned'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
                  Police Verification
                </span>
                <span
                  className={`font-bold uppercase text-xs px-2 py-0.5 rounded-full ${
                    driver.policeVerificationStatus === 'verified'
                      ? 'bg-emerald-100 text-emerald-700'
                      : driver.policeVerificationStatus === 'expired'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {driver.policeVerificationStatus || 'pending'}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                <span className="inline-flex items-center gap-1 font-mono text-slate-700 truncate">
                  <KeyRound className="h-3 w-3 text-blue-600 shrink-0" />
                  {driver.username || driver.phone}
                </span>
                <button
                  type="button"
                  onClick={() => copyDriverCreds(driver)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold shrink-0"
                >
                  {copiedId === driver.id ? (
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
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSave}
            className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-3 max-h-[90dvh] overflow-y-auto shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">
              {drivers.some((d) => d.id === editing.id) ? 'Edit Driver' : 'Register Driver'}
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editing.name || ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Phone Number</label>
                <input
                  type="tel"
                  inputMode="tel"
                  required
                  value={editing.phone || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, phone: sanitizePhoneInput(e.target.value) })
                  }
                  placeholder="+91 98765 43210"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">License No.</label>
                <input
                  type="text"
                  value={editing.licenseNumber || ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      licenseNumber: sanitizeUpperCodeInput(e.target.value, true),
                    })
                  }
                  placeholder="HR-26-2020001234"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm uppercase font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">License Expiry</label>
                <input
                  type="date"
                  value={editing.licenseExpiry || ''}
                  onChange={(e) => setEditing({ ...editing, licenseExpiry: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Address</label>
              <input
                type="text"
                value={editing.address || ''}
                onChange={(e) => setEditing({ ...editing, address: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Emergency Contact
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={editing.emergencyContact || ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    emergencyContact: sanitizePhoneInput(e.target.value),
                  })
                }
                placeholder="+91 98765 00001"
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Police Verification
                </label>
                <select
                  value={editing.policeVerificationStatus || 'pending'}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      policeVerificationStatus: e.target.value as 'verified' | 'pending' | 'expired',
                    })
                  }
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm bg-white"
                >
                  <option value="pending">Pending</option>
                  <option value="verified">Verified</option>
                  <option value="expired">Expired</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Verification Ref / Badge #
                </label>
                  <input
                    type="text"
                    value={editing.policeVerificationRef || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        policeVerificationRef: sanitizeUpperCodeInput(e.target.value, true),
                      })
                    }
                    placeholder="PCC-2025-XXXX"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm uppercase font-mono"
                  />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Police Verification Date
                </label>
                <input
                  type="date"
                  value={editing.policeVerificationDate || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, policeVerificationDate: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Medical Fitness Expiry
                </label>
                <input
                  type="date"
                  value={editing.medicalExpiry || ''}
                  onChange={(e) => setEditing({ ...editing, medicalExpiry: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Portal Login ID
                </label>
                <input
                  type="text"
                  value={editing.username || ''}
                  onChange={(e) => setEditing({ ...editing, username: e.target.value })}
                  placeholder="driver@yourschool.org"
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

            {driverError && (
              <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {driverError}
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
                Save Driver
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
