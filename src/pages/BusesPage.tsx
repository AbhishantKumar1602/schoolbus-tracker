import React, { useState } from 'react';
import { Bus as BusIcon, Plus, Trash2, Edit2, Layers } from 'lucide-react';
import { useTransport } from '../services/realtimeStore';
import type { Bus, TransportLevel } from '../types/models';
import { useEscapeKey } from '../utils/useEscapeKey';

export const BusesPage: React.FC = () => {
  const { buses, drivers, routes, students, levels, saveBus, deleteBus, saveLevel, deleteLevel } =
    useTransport();

  const [editingBus, setEditingBus] = useState<Partial<Bus> | null>(null);
  const [busError, setBusError] = useState('');
  const [showLevels, setShowLevels] = useState(false);
  const [newLevelName, setNewLevelName] = useState('');
  const [newLevelDesc, setNewLevelDesc] = useState('');
  useEscapeKey(Boolean(editingBus), () => setEditingBus(null));

  const openNewBus = () => {
    setBusError('');
    setEditingBus({
      id: `bus-${Date.now()}`,
      busNumber: '',
      plate: '',
      capacity: 30,
      model: '',
      transportLevelId: levels[0]?.id || '',
      status: 'not_started',
    });
  };

  const handleSaveBus = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusError('');
    if (!editingBus?.busNumber || !editingBus.plate) return;
    const res = await saveBus({
      id: editingBus.id || `bus-${Date.now()}`,
      busNumber: editingBus.busNumber.trim(),
      plate: editingBus.plate.trim(),
      capacity: Number(editingBus.capacity) || 30,
      model: editingBus.model?.trim() || 'Standard Coach',
      transportLevelId: editingBus.transportLevelId || levels[0]?.id || '',
      driverId: editingBus.driverId || undefined,
      routeId: editingBus.routeId || undefined,
      attendantName: editingBus.attendantName?.trim() || undefined,
      attendantPhone: editingBus.attendantPhone?.trim() || undefined,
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

  const handleAddLevel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLevelName.trim()) return;
    const item: TransportLevel = {
      id: `lvl-${Date.now()}`,
      name: newLevelName.trim(),
      description: newLevelDesc.trim(),
    };
    await saveLevel(item);
    setNewLevelName('');
    setNewLevelDesc('');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Buses & Transport Levels</h2>
          <p className="text-xs text-slate-500">Manage fleet capacity, driver & route assignments</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowLevels((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
          >
            <Layers className="h-3.5 w-3.5" />
            Levels
          </button>
          <button
            onClick={openNewBus}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Add Bus
          </button>
        </div>
      </div>

      {busError && !editingBus && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium px-3.5 py-2.5 rounded-xl">
          {busError}
        </div>
      )}

      {showLevels && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-800">Transport Levels</h3>
          <div className="flex flex-wrap gap-2">
            {levels.map((lvl) => (
              <div
                key={lvl.id}
                className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-xl text-xs"
              >
                <span className="font-semibold text-slate-800">{lvl.name}</span>
                <button
                  onClick={() => deleteLevel(lvl.id)}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-500 hover:text-rose-600"
                  aria-label={`Delete ${lvl.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddLevel} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={newLevelName}
              onChange={(e) => setNewLevelName(e.target.value)}
              placeholder="Level name (e.g. Premium AC)"
              className="border border-slate-200 rounded-xl px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={newLevelDesc}
              onChange={(e) => setNewLevelDesc(e.target.value)}
              placeholder="Short description"
              className="border border-slate-200 rounded-xl px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="bg-slate-900 text-white rounded-xl px-3 py-2 text-xs font-semibold"
            >
              Add Level
            </button>
          </form>
        </div>
      )}

      {/* Bus List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {buses.map((bus) => {
          const driver = drivers.find((d) => d.id === bus.driverId);
          const route = routes.find((r) => r.id === bus.routeId);
          const level = levels.find((l) => l.id === bus.transportLevelId);
          const seatCount = students.filter((s) => s.busId === bus.id).length;
          const isFull = seatCount >= bus.capacity;

          return (
            <div
              key={bus.id}
              className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-3"
            >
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
                    <p className="text-xs text-slate-500">
                      {bus.model} • {level?.name || 'Standard'}
                    </p>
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
                <span className="text-[11px] capitalize text-slate-500">
                  Trip: {bus.status.replace('_', ' ')}
                </span>
              </div>
            </div>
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
                  onChange={(e) => setEditingBus({ ...editingBus, busNumber: e.target.value })}
                  placeholder="BUS-03"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Plate Number</label>
                <input
                  type="text"
                  required
                  value={editingBus.plate || ''}
                  onChange={(e) => setEditingBus({ ...editingBus, plate: e.target.value })}
                  placeholder="DL-1PC-9901"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Capacity</label>
                <input
                  type="number"
                  min={1}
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

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Transport Level</label>
              <select
                value={editingBus.transportLevelId || ''}
                onChange={(e) =>
                  setEditingBus({ ...editingBus, transportLevelId: e.target.value })
                }
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm bg-white"
              >
                {levels.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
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
                  value={editingBus.attendantPhone || ''}
                  onChange={(e) => setEditingBus({ ...editingBus, attendantPhone: e.target.value })}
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
