import React, { useState } from 'react';
import { CalendarOff, MapPin, Plus, School, Trash2, Navigation, X } from 'lucide-react';
import { LeafletMap, type MapPinItem } from '../components/LeafletMap';
import BlurText from '../components/reactbits/BlurText';
import ClickSpark from '../components/reactbits/ClickSpark';
import Magnet from '../components/reactbits/Magnet';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import StatusMark from '../components/reactbits/StatusMark';
import { useTransport } from '../services/realtimeStore';
import type { Route, RouteStop } from '../types/models';
import { isValidPhone, sanitizePhoneInput } from '../utils/validation';

export const RoutesPage: React.FC = () => {
  const { routes, school, updateSchool, saveRoute, deleteRoute } = useTransport();
  const [selectedRouteId, setSelectedRouteId] = useState<string>(routes[0]?.id || '');
  const [pinMode, setPinMode] = useState<'none' | 'school' | 'add_stop'>('none');
  const [newRouteName, setNewRouteName] = useState('');
  const [newStopName, setNewStopName] = useState('');
  const [newStopTime, setNewStopTime] = useState('07:30');
  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [routeError, setRouteError] = useState('');
  const [editingSchool, setEditingSchool] = useState(false);
  const [schoolName, setSchoolName] = useState(school.name);
  const [schoolAddr, setSchoolAddr] = useState(school.address);
  const [schoolPhone, setSchoolPhone] = useState(school.phone || '');
  const [morningStart, setMorningStart] = useState(school.morningWindowStart);
  const [morningEnd, setMorningEnd] = useState(school.morningWindowEnd);
  const [afternoonStart, setAfternoonStart] = useState(school.afternoonWindowStart);
  const [afternoonEnd, setAfternoonEnd] = useState(school.afternoonWindowEnd);

  const activeRoute: Route | undefined = routes.find((r) => r.id === selectedRouteId) || routes[0];

  const pins: MapPinItem[] = [
    {
      id: 'school-pin',
      lat: school.lat,
      lng: school.lng,
      label: school.name,
      sublabel: `Fixed Drop • ${school.address}`,
      kind: 'school',
    },
    ...(activeRoute?.stops.map((s) => ({
      id: s.id,
      lat: s.lat,
      lng: s.lng,
      label: s.name,
      sublabel: `Stop #${s.order} • ETA ${s.expectedTime}`,
      kind: 'stop' as const,
      order: s.order,
    })) || []),
  ];

  const polyline: [number, number][] = activeRoute
    ? [
        ...activeRoute.stops
          .slice()
          .sort((a, b) => a.order - b.order)
          .map((s) => [s.lat, s.lng] as [number, number]),
        ...(activeRoute.dropAtSchool ? [[school.lat, school.lng] as [number, number]] : []),
      ]
    : [];

  const handleMapClick = async (lat: number, lng: number) => {
    if (pinMode === 'school') {
      await updateSchool({ ...school, lat, lng });
      setPinMode('none');
      return;
    }
    if (pinMode === 'add_stop' && activeRoute) {
      const stopName = newStopName.trim() || `Stop #${activeRoute.stops.length + 1}`;
      const nextStop: RouteStop = {
        id: `stp-${Date.now()}`,
        name: stopName,
        lat,
        lng,
        expectedTime: newStopTime || '07:30',
        order: activeRoute.stops.length + 1,
      };
      await saveRoute({
        ...activeRoute,
        stops: [...activeRoute.stops, nextStop],
      });
      setNewStopName('');
      setPinMode('none');
    }
  };

  const handleCreateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRouteName.trim()) return;
    const created: Route = {
      id: `rte-${Date.now()}`,
      name: newRouteName.trim(),
      dropAtSchool: true,
      stops: [],
    };
    await saveRoute(created);
    setSelectedRouteId(created.id);
    setNewRouteName('');
  };

  const removeStop = async (stopId: string) => {
    if (!activeRoute) return;
    const filtered = activeRoute.stops
      .filter((s) => s.id !== stopId)
      .map((s, idx) => ({ ...s, order: idx + 1 }));
    await saveRoute({ ...activeRoute, stops: filtered });
  };

  const handleSaveSchoolDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setRouteError('');
    const cleanPhone = schoolPhone ? sanitizePhoneInput(schoolPhone).trim() : '';
    if (cleanPhone && !isValidPhone(cleanPhone)) {
      setRouteError('School phone must contain 10–15 digits (no letters).');
      return;
    }
    await updateSchool({
      ...school,
      name: schoolName.trim() || school.name,
      address: schoolAddr.trim() || school.address,
      phone: cleanPhone || undefined,
      morningWindowStart: morningStart || school.morningWindowStart,
      morningWindowEnd: morningEnd || school.morningWindowEnd,
      afternoonWindowStart: afternoonStart || school.afternoonWindowStart,
      afternoonWindowEnd: afternoonEnd || school.afternoonWindowEnd,
    });
    setEditingSchool(false);
  };

  const addHoliday = async () => {
    if (!newHolidayDate) return;
    const existing = school.holidays || [];
    if (existing.includes(newHolidayDate)) return;
    await updateSchool({
      ...school,
      holidays: [...existing, newHolidayDate].sort(),
    });
    setNewHolidayDate('');
  };

  const removeHoliday = async (dateStr: string) => {
    await updateSchool({
      ...school,
      holidays: (school.holidays || []).filter((d) => d !== dateStr),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <BlurText as="h2" text="Routes & Pinned Stops" animateBy="words" delay={40} trigger="load" className="text-lg font-extrabold text-[#141820]" />
          <p className="text-xs text-slate-500">Tap the map to pin pickup stops or update School drop</p>
        </div>
      </div>

      {/* Light Fixed School Drop Card */}
      <SpotlightCard
        theme="light"
        spotlightColor="rgba(29, 78, 216, 0.12)"
        borderGlow={0.35}
        className="!rounded-2xl !p-4 border border-[#E6E1D6] shadow-sm"
      >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 relative">
              <School className="h-5 w-5" />
              <span className="absolute -bottom-1 -right-1 bg-white rounded-full p-0.5 shadow-xs">
                <StatusMark decorative status="done" doneColor="#047857" size={10} />
              </span>
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-900">{school.name} (Fixed Drop)</div>
              <div className="text-xs text-slate-500">
                {school.address}
                {school.phone ? ` • ${school.phone}` : ''}
              </div>
              <div className="text-[11px] text-blue-700 font-medium mt-0.5">
                Morning {school.morningWindowStart}–{school.morningWindowEnd} • Afternoon{' '}
                {school.afternoonWindowStart}–{school.afternoonWindowEnd}
              </div>
            </div>
          </div>
          <div className="flex gap-1.5 shrink-0">
            <button
              onClick={() => {
                if (!editingSchool) {
                  setSchoolName(school.name);
                  setSchoolAddr(school.address);
                  setSchoolPhone(school.phone || '');
                  setMorningStart(school.morningWindowStart);
                  setMorningEnd(school.morningWindowEnd);
                  setAfternoonStart(school.afternoonWindowStart);
                  setAfternoonEnd(school.afternoonWindowEnd);
                }
                setEditingSchool((v) => !v);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
            >
              Edit
            </button>
            <button
              onClick={() => setPinMode(pinMode === 'school' ? 'none' : 'school')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                pinMode === 'school'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-blue-50 text-blue-700 border border-blue-200'
              }`}
            >
              {pinMode === 'school' ? 'Tap Map...' : 'Re-pin'}
            </button>
          </div>
        </div>

        {editingSchool && (
          <form onSubmit={handleSaveSchoolDetails} className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="School name"
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
              />
              <input
                type="text"
                value={schoolAddr}
                onChange={(e) => setSchoolAddr(e.target.value)}
                placeholder="Campus address"
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
              />
              <input
                type="tel"
                inputMode="tel"
                value={schoolPhone}
                onChange={(e) => setSchoolPhone(sanitizePhoneInput(e.target.value))}
                placeholder="School phone (for parents)"
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center">
              <label className="text-[11px] text-slate-500">
                Morning Start
                <input
                  type="time"
                  value={morningStart}
                  onChange={(e) => setMorningStart(e.target.value)}
                  className="mt-0.5 w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900"
                />
              </label>
              <label className="text-[11px] text-slate-500">
                Morning End
                <input
                  type="time"
                  value={morningEnd}
                  onChange={(e) => setMorningEnd(e.target.value)}
                  className="mt-0.5 w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900"
                />
              </label>
              <label className="text-[11px] text-slate-500">
                Afternoon Start
                <input
                  type="time"
                  value={afternoonStart}
                  onChange={(e) => setAfternoonStart(e.target.value)}
                  className="mt-0.5 w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900"
                />
              </label>
              <label className="text-[11px] text-slate-500">
                Afternoon End
                <input
                  type="time"
                  value={afternoonEnd}
                  onChange={(e) => setAfternoonEnd(e.target.value)}
                  className="mt-0.5 w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900"
                />
              </label>
              <button
                type="submit"
                className="col-span-2 sm:col-span-1 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl py-2.5 text-xs mt-2 sm:mt-4"
              >
                Save Campus
              </button>
            </div>
          </form>
        )}

        {/* FUN-04: School Holidays / No-School Days Calendar */}
        <div className="pt-2.5 border-t border-slate-100 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <CalendarOff className="h-3.5 w-3.5 text-amber-600" />
              School Holidays ({(school.holidays || []).length})
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={newHolidayDate}
                onChange={(e) => setNewHolidayDate(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-800"
              />
              <button
                type="button"
                onClick={addHoliday}
                disabled={!newHolidayDate}
                className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold disabled:opacity-45"
              >
                + Add
              </button>
            </div>
          </div>
          {(school.holidays || []).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {(school.holidays || []).map((d) => (
                <span
                  key={d}
                  className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold px-2.5 py-1 rounded-full"
                >
                  {d}
                  <button
                    type="button"
                    onClick={() => removeHoliday(d)}
                    aria-label={`Remove holiday ${d}`}
                    className="text-amber-700 hover:text-rose-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
      </SpotlightCard>

      {routeError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium px-3.5 py-2.5 rounded-xl">
          {routeError}
        </div>
      )}

      {/* Route Selector + Create */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex gap-2 overflow-x-auto pb-1 flex-1">
          {routes.map((r) => (
            <button
              key={r.id}
              onClick={() => setSelectedRouteId(r.id)}
              className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                activeRoute?.id === r.id
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {r.name} ({r.stops.length})
            </button>
          ))}
        </div>

        <form onSubmit={handleCreateRoute} className="flex gap-2">
          <input
            type="text"
            value={newRouteName}
            onChange={(e) => setNewRouteName(e.target.value)}
            placeholder="New route name"
            className="border border-slate-200 bg-white rounded-xl px-3 py-2 text-xs flex-1"
          />
          <Magnet padding={10} magnetStrength={0.18}>
            <ClickSpark sparkColor="#F59E0B" sparkRadius={14}>
              <button
                type="submit"
                className="inline-flex items-center gap-1 bg-[#141820] hover:bg-slate-800 text-[#FAF8F3] px-3 py-2 rounded-xl text-xs font-semibold shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#F59E0B]" />
                Route
              </button>
            </ClickSpark>
          </Magnet>
        </form>
      </div>

      {/* Interactive Map */}
      <SpotlightCard
        theme="light"
        spotlightColor="rgba(217, 119, 6, 0.1)"
        borderGlow={0.3}
        className="!rounded-2xl !p-3 border border-[#E6E1D6] shadow-sm"
      >
      <div className="space-y-3">
        {pinMode !== 'none' && (
          <div className="bg-blue-50 border border-blue-200 text-blue-800 text-xs font-medium px-3 py-2 rounded-xl flex items-center justify-between">
            <span>
              {pinMode === 'school'
                ? 'Tap anywhere on the map to set the School Drop pin.'
                : 'Tap anywhere on the map to drop the new Pickup Stop pin.'}
            </span>
            <button onClick={() => setPinMode('none')} className="underline font-semibold">
              Cancel
            </button>
          </div>
        )}

        <LeafletMap
          center={[school.lat, school.lng]}
          zoom={13}
          pins={pins}
          polyline={polyline}
          onMapClick={handleMapClick}
          className="h-72 w-full rounded-xl overflow-hidden border border-slate-200"
        />

        {activeRoute && (
          <div className="space-y-3 pt-1">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newStopName}
                onChange={(e) => setNewStopName(e.target.value)}
                placeholder="Stop name (e.g. Sector 14 Gate)"
                className="border border-slate-200 rounded-xl px-3 py-2 text-xs flex-1"
              />
              <input
                type="time"
                value={newStopTime}
                onChange={(e) => setNewStopTime(e.target.value)}
                className="border border-slate-200 rounded-xl px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => setPinMode(pinMode === 'add_stop' ? 'none' : 'add_stop')}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold ${
                  pinMode === 'add_stop'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-blue-600 text-white'
                }`}
              >
                <MapPin className="h-3.5 w-3.5" />
                {pinMode === 'add_stop' ? 'Now Tap Map' : 'Pin Stop on Map'}
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Ordered Pickup Stops ({activeRoute.stops.length})
                </span>
                {routes.length > 1 && (
                  <button
                    onClick={async () => {
                      setRouteError('');
                      const res = await deleteRoute(activeRoute.id);
                      if (!res.ok) setRouteError(res.error || 'Could not delete route.');
                    }}
                    className="text-xs text-rose-600 font-medium"
                  >
                    Delete Route
                  </button>
                )}
              </div>

              {activeRoute.stops.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  No stops yet. Enter a stop name and click "Pin Stop on Map".
                </p>
              ) : (
                activeRoute.stops
                  .slice()
                  .sort((a, b) => a.order - b.order)
                  .map((stop) => (
                    <div
                      key={stop.id}
                      className="flex items-center justify-between bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="h-6 w-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">
                          {stop.order}
                        </span>
                        <div>
                          <div className="text-xs font-semibold text-slate-900">{stop.name}</div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1">
                            <Navigation className="h-3 w-3" />
                            ETA {stop.expectedTime} • {stop.lat.toFixed(4)}, {stop.lng.toFixed(4)}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => removeStop(stop.id)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-500 hover:text-rose-600"
                        aria-label={`Remove ${stop.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
              )}
            </div>
          </div>
        )}
      </div>
      </SpotlightCard>
    </div>
  );
};
