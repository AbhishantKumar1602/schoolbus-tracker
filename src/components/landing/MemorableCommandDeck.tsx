import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Bus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  Lock,
  Radio,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import BorderGlow from '../reactbits/BorderGlow';
import CardSwap, { Card, type CardSwapHandle } from '../reactbits/CardSwap';
import Counter from '../reactbits/Counter';
import GridScan from '../reactbits/GridScan';
import MagicBento, { type MagicBentoItem } from '../reactbits/MagicBento';

interface MemorableCommandDeckProps {
  onOpenLogin: () => void;
}

interface TelemetryPreset {
  id: 'rush' | 'standby' | 'dropoff';
  label: string;
  badge: string;
  buses: number;
  students: number;
  pingsPerMin: number;
  summary: string;
}

const TELEMETRY_PRESETS: readonly TelemetryPreset[] = [
  {
    id: 'rush',
    label: 'Morning Rush (07:40 AM)',
    badge: '10s Moving Cadence',
    buses: 18,
    students: 542,
    pingsPerMin: 108,
    summary: 'All 18 buses active with OSRM live ETA, >10 km/h safety lock, and parent near-me geofence alerts.',
  },
  {
    id: 'standby',
    label: 'Midday Standby (11:15 AM)',
    badge: 'Zero Parent Telemetry',
    buses: 2,
    students: 0,
    pingsPerMin: 4,
    summary: 'Duty ended across main fleet. Empty-bus walk-through verified; parent map views sealed off-duty.',
  },
  {
    id: 'dropoff',
    label: 'Afternoon Drop-off (02:35 PM)',
    badge: '10s + Stop Verification',
    buses: 16,
    students: 498,
    pingsPerMin: 96,
    summary: 'Afternoon return shift live with per-stop handoff confirmation and 4-second GPS anti-spoof guard.',
  },
];

interface SnapshotCard {
  time: string;
  phase: string;
  title: string;
  detail: string;
  metric: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
}

const FIELD_SNAPSHOTS: readonly SnapshotCard[] = [
  {
    time: '07:28 AM',
    phase: 'Shift Start',
    title: 'Ignition & Screen Wake Lock',
    detail: 'Driver authenticates inside /dps-gurugram, binds HR-26-SC-4418, and locks GPS heartbeat before leaving depot.',
    metric: 'GPS Accuracy ±9m',
    accentBg: 'bg-[#FEF3C7]',
    accentText: 'text-[#B45309]',
    accentBorder: 'border-[#F59E0B]/40',
  },
  {
    time: '07:41 AM',
    phase: 'En Route',
    title: '640m Near-Me Geofence Alert',
    detail: '7 waiting parents at Sector 46 HUDA Market receive live arrival pings while unrelated routes remain strictly hidden.',
    metric: 'ETA 2 min · 24 km/h',
    accentBg: 'bg-[#EFF6FF]',
    accentText: 'text-[#1D4ED8]',
    accentBorder: 'border-[#1D4ED8]/25',
  },
  {
    time: '07:56 AM',
    phase: 'Campus Arrival',
    title: 'Empty-Bus Walk-Through Lock',
    detail: 'Duty cannot close until the driver physically walks to the rear seat and confirms zero children remain onboard.',
    metric: '19 / 19 Deboarded',
    accentBg: 'bg-[#ECFDF5]',
    accentText: 'text-[#047857]',
    accentBorder: 'border-[#047857]/25',
  },
  {
    time: '07:58 AM',
    phase: 'Privacy Cutoff',
    title: 'Instant Parent Telemetry Seal',
    detail: 'The moment the shift closes, live bus coordinates stop broadcasting to parent sessions until afternoon dispatch.',
    metric: '0 Active Leaks',
    accentBg: 'bg-[#F2EDE2]',
    accentText: 'text-[#141820]',
    accentBorder: 'border-[#E6E1D6]',
  },
];

const BENTO_ITEMS: MagicBentoItem[] = [
  {
    id: 'telemetry',
    label: 'Live Fleet',
    title: 'Adaptive GPS Cadence',
    description: '10s moving pings and 30s idle heartbeat with server-enforced 4s rate-limit guard.',
    visual: 'analytics',
    icon: <Radio className="h-4 w-4 text-[#D97706]" />,
  },
  {
    id: 'dispatch',
    label: 'School Admin',
    title: 'Multi-Route Fleet Pulse',
    description: 'Real-time bus occupancy, off-route watchdogs, and instant vehicle compliance badges.',
    visual: 'dashboard',
    icon: <Bus className="h-4 w-4 text-[#1D4ED8]" />,
  },
  {
    id: 'sync',
    label: '4-Role Coordination',
    title: 'Admin · Driver · Parent Sync',
    description: 'Every boarding scan, pickup request, and delay alert syncs across scoped role portals in real time.',
    visual: 'collaboration',
    icon: <Users className="h-4 w-4 text-[#047857]" />,
    colSpan: 2,
    rowSpan: 2,
  },
  {
    id: 'ttl',
    label: 'Automated Ops',
    title: '30-Day Audit TTL & Daily Cron',
    description: 'Authenticated daily cron purges expired trip telemetry and alerts while keeping active school records lean.',
    visual: 'automation',
    icon: <Clock className="h-4 w-4 text-[#D97706]" />,
    colSpan: 2,
    rowSpan: 2,
  },
  {
    id: 'routing',
    label: 'Map Engine',
    title: 'OSRM ETA & Tenant Mesh',
    description: 'Stop-by-stop route optimization, Leaflet rendering, and deep-link navigation for drivers.',
    visual: 'integration',
    icon: <Cpu className="h-4 w-4 text-[#1D4ED8]" />,
  },
  {
    id: 'dpdp',
    label: 'Zero-Trust RBAC',
    title: 'DPDP 2025 & Custom Claims',
    description: 'Per-child parental consent gate and strict Firestore tenant isolation on every query.',
    visual: 'security',
    icon: <ShieldCheck className="h-4 w-4 text-[#047857]" />,
  },
];

export const MemorableCommandDeck: React.FC<MemorableCommandDeckProps> = ({ onOpenLogin }) => {
  const [presetIdx, setPresetIdx] = useState(0);
  const [activeCardIdx, setActiveCardIdx] = useState(0);
  const cardSwapRef = useRef<CardSwapHandle | null>(null);
  const preset = TELEMETRY_PRESETS[presetIdx];

  return (
    <section
      id="command-deck"
      aria-label="Live Telemetry Command Deck"
      className="relative border-b border-[#E6E1D6] bg-[#FAF8F3] py-14 sm:py-20 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Interactive GridScan Telemetry Banner + Rolling Counter Odometers */}
        <div className="relative rounded-3xl border border-[#E6E1D6] bg-white overflow-hidden shadow-sm">
          {/* Interactive 3D WebGL GridScan Backdrop (webcam disabled for strict CSP) */}
          <div className="absolute inset-0 pointer-events-auto opacity-85">
            <GridScan
              lightMode={true}
              enableWebcam={false}
              showPreview={false}
              enableGyro={false}
              linesColor="#D6CFC2"
              scanColor="#D97706"
              cells={14}
              lineThickness={1}
              depth={0.9}
              depthFade={0.65}
              parallax={0.22}
              points={true}
              scanDirection="pingpong"
              scanDuration={2.8}
              scanDelay={1.2}
              scanWidth={1.6}
              trail={0.65}
              glow={0.35}
              autoScan={true}
              interactive={true}
              clickEffect="ping"
              intro={false}
              className="h-full w-full"
            />
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#FAF8F3]/75 via-[#FAF8F3]/60 to-white/95" />

          <div className="relative z-10 p-5 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/95 border border-[#E6E1D6] text-xs font-extrabold text-[#B45309] shadow-2xs">
                  <Sparkles className="h-3.5 w-3.5 text-[#D97706]" />
                  <span>Interactive Telemetry Radar · Click Grid to Ping</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#141820]">
                  Built to feel unmistakably live from the first second.
                </h2>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  Switch shift windows below to watch the fleet telemetry odometers respond in real time—backed by strict tenant isolation and instant post-duty privacy cutoff.
                </p>
              </div>

              {/* Shift Window Switcher */}
              <div className="flex flex-wrap items-center gap-2">
                {TELEMETRY_PRESETS.map((item, idx) => {
                  const active = idx === presetIdx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPresetIdx(idx)}
                      className={`px-3 py-2 min-h-[38px] rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                        active
                          ? 'bg-[#141820] text-[#FAF8F3] border-[#141820] shadow-xs'
                          : 'bg-white/90 text-slate-700 border-[#E6E1D6] hover:bg-[#F2EDE2] hover:text-[#141820]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3 Rolling Mechanical Odometer Counters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-white/95 border border-[#E6E1D6] p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                  <span>Active Buses On Duty</span>
                  <span className="px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[#B45309] text-[11px] font-extrabold">
                    {preset.badge}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <Counter
                    value={preset.buses}
                    fontSize={38}
                    fontWeight={900}
                    textColor="#141820"
                    duration={0.85}
                    bounce={0.25}
                    motionBlur={true}
                    minDigits={2}
                  />
                  <span className="text-xs font-bold text-[#D97706]">/ 18 fleet</span>
                </div>
              </div>

              <div className="rounded-2xl bg-white/95 border border-[#E6E1D6] p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                  <span>Students Verified Onboard</span>
                  <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#047857] text-[11px] font-extrabold">
                    Boarding Sync
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <Counter
                    value={preset.students}
                    fontSize={38}
                    fontWeight={900}
                    textColor="#047857"
                    duration={0.95}
                    bounce={0.25}
                    motionBlur={true}
                    minDigits={3}
                  />
                  <span className="text-xs font-bold text-slate-500">scoped to own parent</span>
                </div>
              </div>

              <div className="rounded-2xl bg-white/95 border border-[#E6E1D6] p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                  <span>Verified GPS Pings / Min</span>
                  <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1D4ED8] text-[11px] font-extrabold">
                    4s Guard Active
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <Counter
                    value={preset.pingsPerMin}
                    fontSize={38}
                    fontWeight={900}
                    textColor="#1D4ED8"
                    duration={0.9}
                    bounce={0.25}
                    motionBlur={true}
                    minDigits={3}
                  />
                  <span className="text-xs font-bold text-slate-500">pings/min</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#F2EDE2]/85 border border-[#E6E1D6] px-4 py-2.5 text-xs font-semibold text-[#141820] flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#047857] shrink-0" />
                {preset.summary}
              </span>
              <span className="font-mono text-[11px] text-slate-600">
                asia-south1 · bom1
              </span>
            </div>
          </div>
        </div>

        {/* BorderGlow Command Card + Interactive 3D CardSwap Field Deck */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-6">
            <BorderGlow
              backgroundColor="#FFFFFF"
              glowColor="38 92 50"
              colors={['#D97706', '#1D4ED8', '#047857']}
              borderRadius={24}
              glowRadius={28}
              glowIntensity={0.85}
              fillOpacity={0.22}
              animated={true}
              className="w-full"
            >
              <div className="p-6 sm:p-7 space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#B45309] text-xs font-extrabold">
                    <BellRing className="h-3.5 w-3.5" />
                    Real-Time Incident &amp; Safety Ledger
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-500">
                    Card {activeCardIdx + 1} / {FIELD_SNAPSHOTS.length}
                  </span>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl sm:text-2xl font-black tracking-tight text-[#141820]">
                    Every shift leaves a tamper-evident safety trail.
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    From morning ignition to empty-bus walk-through confirmation, SafeRide Control enforces driver safety locks and seals student privacy automatically—no manual toggle required.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-[#FAF8F3] border border-[#E6E1D6] p-3">
                    <div className="font-extrabold text-[#141820]">Parent Map Scope</div>
                    <div className="text-slate-600 mt-0.5">Own child&apos;s bus only, active trips only</div>
                  </div>
                  <div className="rounded-xl bg-[#FAF8F3] border border-[#E6E1D6] p-3">
                    <div className="font-extrabold text-[#141820]">Super Admin Scope</div>
                    <div className="text-slate-600 mt-0.5">Tenant registry only — zero child PII</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => cardSwapRef.current?.prev()}
                      aria-label="Previous field snapshot"
                      className="h-10 w-10 rounded-xl bg-[#F2EDE2] hover:bg-[#E6E1D6] text-[#141820] flex items-center justify-center transition cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => cardSwapRef.current?.next()}
                      aria-label="Next field snapshot"
                      className="h-10 w-10 rounded-xl bg-[#F2EDE2] hover:bg-[#E6E1D6] text-[#141820] flex items-center justify-center transition cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <span className="text-xs font-semibold text-slate-600 pl-1">
                      Drag or click cards
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#141820] hover:bg-slate-800 text-[#FAF8F3] text-xs font-extrabold transition cursor-pointer"
                  >
                    <Lock className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>Open Live Portal</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </BorderGlow>
          </div>

          <div className="lg:col-span-6 flex items-center justify-center min-h-[340px] sm:min-h-[370px] py-4">
            <CardSwap
              ref={cardSwapRef}
              width={340}
              height={265}
              cardDistance={36}
              verticalDistance={28}
              depth={42}
              skewAmount={3}
              visibleCards={4}
              delay={4200}
              autoplay={true}
              pauseOnHover={true}
              draggable={true}
              cardRadius={22}
              theme="light"
              onChange={setActiveCardIdx}
            >
              {FIELD_SNAPSHOTS.map((snap) => (
                <Card
                  key={snap.time}
                  customClass="bg-white border border-[#E6E1D6] p-5 flex flex-col justify-between text-[#141820] shadow-lg"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${snap.accentBg} ${snap.accentText} ${snap.accentBorder}`}
                    >
                      {snap.phase}
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-500">
                      {snap.time}
                    </span>
                  </div>

                  <div className="space-y-1.5 my-auto py-2">
                    <h4 className="text-base sm:text-lg font-black text-[#141820] leading-snug">
                      {snap.title}
                    </h4>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {snap.detail}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[#E6E1D6] flex items-center justify-between text-xs font-extrabold">
                    <span className={snap.accentText}>{snap.metric}</span>
                    <span className="text-slate-500 font-semibold">SafeRide Verified</span>
                  </div>
                </Card>
              ))}
            </CardSwap>
          </div>
        </div>

        {/* Full-Width Interactive MagicBento Platform Matrix */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#B45309]">
                Interactive Architecture Matrix
              </div>
              <h3 className="text-xl sm:text-2xl font-black tracking-tight text-[#141820]">
                Hover, tilt, and click every safeguard layer.
              </h3>
            </div>
            <p className="text-xs text-slate-600">
              Spotlight &amp; ripple feedback across all 6 core SafeRide subsystems
            </p>
          </div>

          <MagicBento
            items={BENTO_ITEMS}
            columns={4}
            rowHeight={195}
            gap={14}
            radius={22}
            theme="light"
            glowColor="#D97706"
            textAutoHide={false}
            enableBorderGlow={true}
            enableSpotlight={true}
            spotlightRadius={320}
            enableStars={true}
            particleCount={18}
            enableTilt={true}
            enableMagnetism={true}
            clickEffect={true}
            intro={true}
          />
        </div>
      </div>
    </section>
  );
};
