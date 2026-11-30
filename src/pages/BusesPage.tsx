import React, { useState } from 'react';
import { Bus as BusIcon, Plus, Trash2, Edit2 } from 'lucide-react';
import BlurText from '../components/reactbits/BlurText';
import ClickSpark from '../components/reactbits/ClickSpark';
import CountUp from '../components/reactbits/CountUp';
import Magnet from '../components/reactbits/Magnet';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import StatusMark from '../components/reactbits/StatusMark';
import { useTransport } from '../services/realtimeStore';
import type { Bus } from '../types/models';
import { useEscapeKey } from '../utils/useEscapeKey';
import {
  hasLettersAndDigits,
  isValidPhone,
  sanitizePhoneInput,
  sanitizeUpperCodeInput,
} from '../utils/validation';

export const BusesPage: React.FC = () => {
  const { buses, drivers, routes, students, saveBus, deleteBus } = useTransport();

  const [editingBus, setEditingBus] = useState<Partial<Bus> | null>(null);
  const [busError, setBusError] = useState('');
  useEscapeKey(Boolean(editingBus), () => setEditingBus(null));

  const openNewBus = () => {
    setBusError('');
    setEditingBus({
      id: `bus-${Date.now()}`,
      busNumber: '',
      plate: '',
      capacity: 30,
      model: '',
      transportLevelId: '',
      status: 'not_started',
    });
  };

  const handleSaveBus = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusError('');
    if (!editingBus?.busNumber || !editingBus.plate) return;

    const cleanBusNumber = sanitizeUpperCodeInput(editingBus.busNumber).trim();
    const cleanPlate = sanitizeUpperCodeInput(editingBus.plate).trim();
    if (!hasLettersAndDigits(cleanPlate)) {
      setBusError('Plate Number must contain both capital letters and numbers (e.g. DL-1PC-9901).');
      return;
    }

    const cleanAttendantPhone = editingBus.attendantPhone
      ? sanitizePhoneInput(editingBus.attendantPhone).trim()
      : '';
    if (cleanAttendantPhone && !isValidPhone(cleanAttendantPhone)) {
      setBusError('Attendant Phone must contain 10–15 digits.');
      return;
    }

    const capacityNum = Number(editingBus.capacity);
    if (!Number.isFinite(capacityNum) || capacityNum < 1 || capacityNum > 100) {
      setBusError('Bus capacity must be between 1 and 100 seats.');
      return;
    }

    const res = await saveBus({
      id: editingBus.id || `bus-${Date.now()}`,
      busNumber: cleanBusNumber,
      plate: cleanPlate,
      capacity: capacityNum,
      model: editingBus.model?.trim() || 'Standard Coach',
      transportLevelId: editingBus.transportLevelId || '',
      driverId: editingBus.driverId || undefined,
      routeId: editingBus.routeId || undefined,
      attendantName: editingBus.attendantName?.trim() || undefined,
      attendantPhone: cleanAttendantPhone || undefined,
      fitnessExpiry: editingBus.fitnessExpiry || undefined,
      insuranceExpiry: editingBus.insuranceExpiry || undefined,
      pucExpiry: editingBus.pucExpiry || undefined,
      permitExpiry: editingBus.permitExpiry || undefined,
      status: editingBus.status || 'not_started',
      liveLocation: editingBus.liveLocation,
    });
    if (!res.ok) {
      setBusError(res.error || 'Could not save bus.');
      return;
    }
    setEditingBus(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <BlurText as="h2" text="Buses" animateBy="words" delay={40} trigger="load" className="text-lg font-extrabold text-[#141820]" />
          <p className="text-xs text-slate-500">Manage fleet capacity, driver & route assignments</p>
        </div>
        <Magnet padding={14} magnetStrength={4}>
          <ClickSpark sparkColor="#F59E0B" sparkCount={8} sparkRadius={16}>
            <button
              onClick={openNewBus}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#141820] hover:bg-[#1E293B] text-[#FAF8F3] text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <Plus className="h-4 w-4 text-[#F59E0B]" />
              Add Bus
            </button>
          </ClickSpark>
        </Magnet>
      </div>

      {busError && !editingBus && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium px-3.5 py-2.5 rounded-xl">
          {busError}
        </div>
      )}

      {/* Animated Fleet KPI Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <SpotlightCard theme="light" spotlightColor="rgba(217, 119, 6, 0.14)" borderGlow={0.3} className="!rounded-2xl !p-3 border border-[#E6E1D6]">
          <div className="text-[11px] font-bold uppercase text-slate-500">Total Buses</div>
          <div className="text-xl font-black text-[#141820] mt-0.5"><CountUp to={buses.length} duration={0.8} trigger="load" /></div>
        </SpotlightCard>
        <SpotlightCard theme="light" spotlightColor="rgba(4, 120, 87, 0.14)" borderGlow={0.3} className="!rounded-2xl !p-3 border border-[#E6E1D6]">
          <div className="text-[11px] font-bold uppercase text-emerald-700">On Duty</div>
          <div className="text-xl font-black text-[#047857] mt-0.5"><CountUp to={buses.filter((b) => b.status === 'running').length} duration={0.8} trigger="load" /></div>
        </SpotlightCard>
        <SpotlightCard theme="light" spotlightColor="rgba(29, 78, 216, 0.12)" borderGlow={0.3} className="!rounded-2xl !p-3 border border-[#E6E1D6]">
          <div className="text-[11px] font-bold uppercase text-blue-700">Fleet Capacity</div>
          <div className="text-xl font-black text-[#1D4ED8] mt-0.5"><CountUp to={buses.reduce((sum, b) => sum + b.capacity, 0)} duration={0.8} trigger="load" /></div>
        </SpotlightCard>
      </div>

      {/* Bus List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {buses.map((bus) => {
          const driver = drivers.find((d) => d.id === bus.driverId);
          const route = routes.find((r) => r.id === bus.routeId);
          const seatCount = students.filter((s) => s.busId === bus.id).length;
          const isFull = seatCount >= bus.capacity;

          return (
            <SpotlightCard
              key={bus.id}
              theme="light"
              spotlightColor={bus.status === 'running' ? 'rgba(4, 120, 87, 0.13)' : 'rgba(217, 119, 6, 0.12)'}
              borderGlow={0.32}
              className="!rounded-2xl !p-4 border border-[#E6E1D6] shadow-sm"
            >
            <div className="flex flex-col justify-between gap-3 h-full">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <BusIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">{bus.busNumber}</span>
                      <span className="text-[11px] font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">
                        {bus.plate}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{bus.model}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setBusError('');
                      setEditingBus(bus);
                    }}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                    aria-label="Edit bus"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={async () => {
                      setBusError('');
                      const res = await deleteBus(bus.id);
                      if (!res.ok) setBusError(res.error || 'Could not delete bus.');
                    }}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete bus"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-2.5">
                <div>
                  <span className="text-slate-500 block text-xs uppercase">Driver</span>
                  <span className="font-medium text-slate-800">{driver?.name || 'Unassigned'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs uppercase">Route</span>
                  <span className="font-medium text-slate-800">{route?.name || 'Unassigned'}</span>
                </div>
                {(bus.attendantName || bus.attendantPhone) && (
                  <div className="col-span-2 pt-1 border-t border-slate-200/70">
                    <span className="text-slate-500 block text-xs uppercase">Attendant</span>
                    <span className="font-medium text-slate-800">
                      {bus.attendantName || 'Unnamed'}
                      {bus.attendantPhone ? ` • ${bus.attendantPhone}` : ''}
                    </span>
                  </div>
                )}
              </div>

              {(() => {
                const todayStr = new Date().toISOString().slice(0, 10);
                const soonDate = new Date();
                soonDate.setDate(soonDate.getDate() + 30);
                const soonStr = soonDate.toISOString().slice(0, 10);
                const docs: { label: string; date?: string }[] = [
                  { label: 'Fitness', date: bus.fitnessExpiry },
                  { label: 'Insurance', date: bus.insuranceExpiry },
                  { label: 'PUC', date: bus.pucExpiry },
                  { label: 'Permit', date: bus.permitExpiry },
                ];
                const expired = docs.filter((d) => d.date && d.date < todayStr);
                const expiringSoon = docs.filter(
                  (d) => d.date && d.date >= todayStr && d.date <= soonStr
                );
                const hasAny = docs.some((d) => Boolean(d.date));
                if (!hasAny) return null;
                return (
                  <div className="flex flex-wrap gap-1.5">
                    {expired.map((d) => (
                      <span
                        key={d.label}
                        className="text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700"
                      >
                        {d.label} Expired ({d.date})
                      </span>
                    ))}
                    {expiringSoon.map((d) => (
                      <span
                        key={d.label}
                        className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800"
                      >
                        {d.label} Expiring ({d.date})
                      </span>
                    ))}
                    {expired.length === 0 && expiringSoon.length === 0 && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                        Docs Valid
                      </span>
                    )}
                  </div>
                );
              })()}

              <div className="flex items-center justify-between text-xs pt-1">
                <span
                  className={`font-semibold px-2.5 py-1 rounded-full ${
                    isFull
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  Seats: {seatCount} / {bus.capacity}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] capitalize text-slate-600 font-semibold">
                  <StatusMark decorative status={bus.status === 'running' ? 'running' : 'pending'} progress={1} color={bus.status === 'running' ? '#047857' : '#D97706'} size={12} />
                  Trip: {bus.status.replace('_', ' ')}
                </span>
              </div>
            </div>
            </SpotlightCard>
          );
        })}
      </div>

      {/* Add/Edit Modal */}
      {editingBus && (
        <div
          onClick={() => setEditingBus(null)}
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveBus}
            className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-3 max-h-[90dvh] overflow-y-auto"
          >
            <h3 className="text-base font-bold text-slate-900">
              {buses.some((b) => b.id === editingBus.id) ? 'Edit Bus' : 'Add New Bus'}
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Bus Number</label>
                <input
                  type="text"
                  required
                  value={editingBus.busNumber || ''}
                  onChange={(e) =>
                    setEditingBus({
                      ...editingBus,
                      busNumber: sanitizeUpperCodeInput(e.target.value),
                    })
                  }
                  placeholder="BUS-03"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Plate Number
                </label>
                <input
                  type="text"
                  required
                  value={editingBus.plate || ''}
                  onChange={(e) =>
                    setEditingBus({
                      ...editingBus,
                      plate: sanitizeUpperCodeInput(e.target.value),
                    })
                  }
                  placeholder="DL-1PC-9901"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm uppercase font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Capacity</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={editingBus.capacity || 30}
                  onChange={(e) =>
                    setEditingBus({ ...editingBus, capacity: Number(e.target.value) })
                  }
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Model</label>
                <input
                  type="text"
                  value={editingBus.model || ''}
                  onChange={(e) => setEditingBus({ ...editingBus, model: e.target.value })}
                  placeholder="Tata Starbus"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Assign Driver</label>
                <select
                  value={editingBus.driverId || ''}
                  onChange={(e) => setEditingBus({ ...editingBus, driverId: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm bg-white"
                >
                  <option value="">Unassigned</option>
                  {drivers
                    .filter((d) => d.active)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Assign Route</label>
                <select
                  value={editingBus.routeId || ''}
                  onChange={(e) => setEditingBus({ ...editingBus, routeId: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm bg-white"
                >
                  <option value="">Unassigned</option>
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Attendant Name</label>
                <input
                  type="text"
                  value={editingBus.attendantName || ''}
                  onChange={(e) => setEditingBus({ ...editingBus, attendantName: e.target.value })}
                  placeholder="Optional"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Attendant Phone</label>
                <input
                  type="tel"
                  inputMode="tel"
                  value={editingBus.attendantPhone || ''}
                  onChange={(e) =>
                    setEditingBus({
                      ...editingBus,
                      attendantPhone: sanitizePhoneInput(e.target.value),
                    })
                  }
                  placeholder="10-digit phone"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="pt-1 border-t border-slate-100 space-y-2">
              <div className="text-xs font-semibold text-slate-700">Bus Document Expiry Dates</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Fitness Expiry</label>
                  <input
                    type="date"
                    value={editingBus.fitnessExpiry || ''}
                    onChange={(e) => setEditingBus({ ...editingBus, fitnessExpiry: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Insurance Expiry</label>
                  <input
                    type="date"
                    value={editingBus.insuranceExpiry || ''}
                    onChange={(e) => setEditingBus({ ...editingBus, insuranceExpiry: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">PUC Expiry</label>
                  <input
                    type="date"
                    value={editingBus.pucExpiry || ''}
                    onChange={(e) => setEditingBus({ ...editingBus, pucExpiry: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Permit Expiry</label>
                  <input
                    type="date"
                    value={editingBus.permitExpiry || ''}
                    onChange={(e) => setEditingBus({ ...editingBus, permitExpiry: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            {busError && (
              <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {busError}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingBus(null)}
                className="flex-1 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold"
              >
                Save Bus
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
