import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bus,
  CheckCircle2,
  Clock,
  Cpu,
  KeyRound,
  Lock,
  MapPin,
  Navigation,
  Radio,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Timer,
  UserCheck,
} from 'lucide-react';
import BlurText from '../reactbits/BlurText';
import ClickSpark from '../reactbits/ClickSpark';
import CountUp from '../reactbits/CountUp';
import DecryptedText from '../reactbits/DecryptedText';
import GradientText from '../reactbits/GradientText';
import Magnet from '../reactbits/Magnet';
import PillNav, { type PillNavItem } from '../reactbits/PillNav';
import RotatingText from '../reactbits/RotatingText';
import ScrollVelocity from '../reactbits/ScrollVelocity';
import ShinyText from '../reactbits/ShinyText';
import SpecularButton from '../reactbits/SpecularButton';
import StarBorder from '../reactbits/StarBorder';
import TiltedCard from '../reactbits/TiltedCard';
import Topography from '../reactbits/Topography';
import TrueFocus from '../reactbits/TrueFocus';

interface HeroAndQuickLoginProps {
  onOpenLogin: () => void;
}

interface RouteStopPreview {
  id: string;
  name: string;
  sublabel: string;
  eta: string;
  studentsLabel: string;
  status: 'cleared' | 'approaching' | 'campus';
}

const ROUTE_STOPS: RouteStopPreview[] = [
  {
    id: 's45',
    name: 'Sector 45 Greenwood Gate',
    sublabel: 'Stop 01 · Morning Boarding Verified',
    eta: '07:32 AM · Cleared',
    studentsLabel: '12 / 12 Boarded',
    status: 'cleared',
  },
  {
    id: 's46',
    name: 'Sector 46 HUDA Market',
    sublabel: 'Stop 02 · Bus Approaching (640m)',
    eta: 'ETA 2 min',
    studentsLabel: '7 Waiting · Near-Me Alert Sent',
    status: 'approaching',
  },
  {
    id: 'campus',
    name: 'DPS Campus',
    sublabel: 'Final Destination · Walk-Through Lock',
    eta: '07:55 AM ETA',
    studentsLabel: 'Campus Gate Drop-off',
    status: 'campus',
  },
];

const SAFEGUARD_ITEMS = [
  { label: 'Zero Cross-School Data Leaks', tone: 'bg-[#047857]' },
  { label: 'Empty-Bus Walk-Through Lock', tone: 'bg-[#D97706]' },
  { label: 'Parent Telemetry Cutoff at Duty End', tone: 'bg-[#1D4ED8]' },
  { label: '4s GPS Rate-Limit Guard', tone: 'bg-[#047857]' },
  { label: 'Driving Mode >10 km/h Safety Lock', tone: 'bg-[#D97706]' },
  { label: 'DPDP 2025 Per-Child Consent Gate', tone: 'bg-[#1D4ED8]' },
  { label: '30-Day Audit TTL Auto Purge', tone: 'bg-[#047857]' },
  { label: 'Live OSRM ETA & Off-Route Watchdog', tone: 'bg-[#D97706]' },
];

const sanitizeSlug = (raw: string): string => {
  const clean = raw
    .trim()
    .toLowerCase()
    .replace(/^\/+/, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean;
};

export const HeroAndQuickLogin: React.FC<HeroAndQuickLoginProps> = ({ onOpenLogin }) => {
  const pilotEmail = (import.meta.env.VITE_PILOT_CONTACT_EMAIL || '').trim();
  const pilotHref = /^[^@\s?&]+@[^@\s?&]+\.[^@\s?&]+$/.test(pilotEmail)
    ? `mailto:${pilotEmail}?subject=SafeRide%20school%20pilot`
    : undefined;
  const [navSlug, setNavSlug] = useState('');
  const [heroSlug, setHeroSlug] = useState('');
  const [activeStopIdx, setActiveStopIdx] = useState(1);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveStopIdx((prev) => (prev + 1) % ROUTE_STOPS.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, []);

  const navigateToSchool = (rawSlug: string) => {
    const target = sanitizeSlug(rawSlug);
    if (target) window.location.assign(`/${target}`);
  };

  const handleNavSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateToSchool(navSlug);
  };

  const handleHeroSchoolSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateToSchool(heroSlug);
  };

  const cardHeight = isMobile ? '508px' : '456px';

  const safeguardRibbonNode = (
    <span className="inline-flex items-center gap-6">
      {SAFEGUARD_ITEMS.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-2 text-xs font-extrabold text-[#141820]">
          <span className={`h-2 w-2 rounded-full ${item.tone} shrink-0`} />
          <span>{item.label}</span>
          <span className="text-[#D97706] pl-3 select-none" aria-hidden="true">
            •
          </span>
        </span>
      ))}
    </span>
  );

  return (
    <div id="top" className="relative bg-[#FAF8F3] text-[#141820]">
      {/* Top Sticky Warm-Ivory Navbar */}
      <header className="sticky top-0 z-40 bg-[#FAF8F3]/92 backdrop-blur-md border-b border-[#E6E1D6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand Emblem */}
          <a href="#top" className="flex items-center gap-2.5 min-w-0 group shrink-0">
            <div className="h-9 w-9 rounded-xl bg-[#D97706] text-white flex items-center justify-center shadow-sm shadow-amber-900/15 group-hover:bg-[#B45309] transition shrink-0">
              <Bus className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold tracking-tight text-[#141820] leading-tight truncate">
                SafeRide Control
              </div>
              <div className="text-xs font-medium text-slate-600 leading-tight truncate hidden sm:block">
                School Bus Tracking &amp; Dispatch
              </div>
            </div>
          </a>

          {/* Editorial Spring-Physics PillNav */}
          <div className="hidden xl:flex items-center">
            <PillNav
              items={
                [
                  { label: 'Simulator', href: '#demo' },
                  { label: 'Command Deck', href: '#command-deck' },
                  { label: 'Lifecycle', href: '#lifecycle' },
                  { label: 'Safeguards', href: '#capabilities' },
                  { label: 'Legal & DPDP', href: '#legal' },
                ] as PillNavItem[]
              }
              theme="light"
              size="sm"
              surface="solid"
              itemStyle="pill"
              hoverEffect="glide"
              indicator="dot"
              highlightColor="#FEF3C7"
              highlightTextColor="#B45309"
              barColor="#FFFFFF"
              textColor="#141820"
              collapse="never"
              intro={false}
              ariaLabel="Primary navigation"
            />
          </div>

          {/* Right Controls: Inline /<schoolslug> Quick School Login + Admin / Portal Sign In */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <form
              onSubmit={handleNavSubmit}
              className="hidden md:flex items-center bg-white border border-[#E6E1D6] focus-within:border-[#D97706] focus-within:ring-2 focus-within:ring-amber-500/15 rounded-xl pl-2.5 pr-1 py-1 transition"
            >
              <span className="text-xs font-mono font-bold text-[#D97706] select-none">/</span>
              <input
                type="text"
                required
                value={navSlug}
                onChange={(e) => setNavSlug(e.target.value)}
                placeholder="dps-gurugram"
                aria-label="School portal slug"
                className="w-24 lg:w-28 bg-transparent text-xs font-mono text-[#141820] placeholder:text-slate-400 outline-none px-1"
              />
              <button
                type="submit"
                title="Jump to School Login"
                className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-[#F2EDE2] hover:bg-[#E6E1D6] text-xs font-bold text-[#141820] inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
              >
                <span>School Login</span>
                <ArrowRight className="h-3 w-3 text-[#D97706]" />
              </button>
            </form>

            <Magnet padding={20} magnetStrength={0.18}>
              <StarBorder
                as="button"
                type="button"
                onClick={onOpenLogin}
                theme="light"
                color="#d97706"
                trailColor="#1d4ed8"
                backgroundColor="#ffffff"
                textColor="#141820"
                borderColor="#e6e1d6"
                radius={12}
                className="!px-3 sm:!px-4 !py-2.5 min-h-[44px] text-xs font-extrabold cursor-pointer shadow-sm"
              >
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <ShieldCheck className="h-4 w-4 text-[#1D4ED8] shrink-0" />
                  <span>Admin / Portal Sign In</span>
                </span>
              </StarBorder>
            </Magnet>
          </div>
        </div>
      </header>

      {/* Editorial 2-Column Hero */}
      <section className="relative overflow-hidden border-b border-[#E6E1D6]">
        {/* Interactive Topographic Contour Map Background */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <Topography
            lightMode={true}
            color="#B45309"
            lineCount={22}
            lineWidth={1.15}
            majorLines={true}
            elevation={1.1}
            scale={1.15}
            detail={0.35}
            tilt={34}
            speed={0.16}
            morph={0.18}
            glow={0.12}
            fog={0.35}
            brightness={1}
            opacity={0.34}
            mouseInteraction={true}
            hoverEffect="trace"
            mouseRadius={1.1}
            mouseStrength={0.65}
            markers="dots"
            className="absolute inset-0 w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#FAF8F3]/45 via-[#FAF8F3]/15 to-[#FAF8F3]/95" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#FAF8F3]/75 via-[#FAF8F3]/35 to-transparent" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 sm:pt-11 sm:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Column: Editorial Headline, TrueFocus Safeguards, Architecture Summary & Login CTAs */}
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/95 border border-[#E6E1D6] shadow-xs">
                <span className="h-2 w-2 rounded-full bg-[#047857] animate-pulse shrink-0" />
                <ShinyText
                  text="School Transport · Role-Based Access"
                  color="#475569"
                  shineColor="#141820"
                  speed={3.2}
                  className="text-xs font-bold tracking-tight"
                />
              </div>

              <div className="space-y-3">
                <h1 className="text-3xl sm:text-4xl lg:text-[2.7rem] font-black tracking-tight text-[#141820] leading-[1.12]">
                  <BlurText
                    text="Accountable school bus dispatch for "
                    animateBy="words"
                    delay={35}
                    trigger="load"
                    className="inline text-[#141820]"
                  />
                  <span className="inline-block align-baseline mt-1 sm:mt-0">
                    <RotatingText
                      texts={[
                        'School Admins',
                        'Bus Drivers',
                        'Parents & Students',
                        'Multi-School Trusts',
                      ]}
                      effect="slide"
                      splitBy="words"
                      animatePresenceMode={'popLayout' as unknown as 'sync'}
                      animatePresenceInitial={false}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      rotationInterval={2400}
                      mainClassName="inline-flex items-center px-3 py-0.5 rounded-xl bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B]/40 font-black shadow-2xs overflow-hidden"
                    />
                  </span>
                </h1>

                <div className="text-lg sm:text-xl font-extrabold tracking-tight">
                  <GradientText
                    colors={['#b45309', '#d97706', '#1d4ed8']}
                    animationSpeed={6}
                    className="font-extrabold"
                  >
                    Live GPS while the bus rolls. Strict privacy cutoff the moment duty ends.
                  </GradientText>
                </div>

                {/* Core Safety Highlights via TrueFocus (unblurred & readable) */}
                <div className="pt-1 [&_div.relative]:!justify-start [&_div.relative]:!gap-x-4 sm:[&_div.relative]:!gap-x-5 [&_div.relative]:!gap-y-2 [&_span.relative]:!text-xs sm:[&_span.relative]:!text-sm [&_span.relative]:!font-extrabold [&_span.relative]:!tracking-tight [&_span.relative]:!text-[#141820]">
                  <TrueFocus
                    sentence="Zero Data Leaks|Empty-Bus Lock|Live OSRM ETA"
                    separator="|"
                    focusStyle="highlight"
                    highlightColor="#f59e0b"
                    borderColor="#d97706"
                    blurAmount={0}
                    unfocusedOpacity={0.78}
                    focusScale={1.03}
                    animationDuration={0.42}
                    pauseBetweenAnimations={1.6}
                  />
                </div>
              </div>

              <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed max-w-xl">
                Built around a <strong className="font-bold text-[#141820]">3-portal school architecture</strong>{' '}
                under a strict <strong className="font-bold text-[#141820]">Super Admin</strong> registry:
                School Admins dispatch fleets and verify vehicle compliance, Drivers run safety-locked
                boarding and walk-through checks, and Parents track siblings only during active duty—all
                isolated inside each school&apos;s{' '}
                <code className="font-mono text-xs bg-[#F2EDE2] border border-[#E6E1D6] px-1.5 py-0.5 rounded text-[#B45309] font-semibold">
                  /&lt;schoolslug&gt;
                </code>{' '}
                workspace.
              </p>

              {/* Primary Super Admin Login + Inline Enter School Portal Controls */}
              <div className="bg-white/95 border border-[#E6E1D6] rounded-2xl p-4 shadow-sm space-y-3.5 max-w-xl">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <ClickSpark
                    sparkColor="#d97706"
                    sparkRadius={18}
                    className="!w-full sm:!w-auto !h-auto shrink-0"
                  >
                    <SpecularButton
                      type="button"
                      onClick={onOpenLogin}
                      size="sm"
                      radius={12}
                      tint="#141820"
                      tintOpacity={0.97}
                      textColor="#ffffff"
                      lineColor="#f59e0b"
                      baseColor="#334155"
                      intensity={0.85}
                      idleIntensity={0.3}
                      className="w-full sm:w-auto min-h-[44px] !px-5 !py-2.5 !text-xs sm:!text-sm !font-extrabold shadow-sm"
                    >
                      <Lock className="h-4 w-4 text-[#F59E0B] shrink-0" />
                      <span>Super Admin Login</span>
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </SpecularButton>
                  </ClickSpark>

                  <span className="text-xs text-slate-600 font-medium hidden sm:inline">
                    or jump straight into a school portal:
                  </span>
                </div>

                <form
                  onSubmit={handleHeroSchoolSubmit}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1.5 border-t border-[#E6E1D6]/80"
                >
                  <label htmlFor="hero-school-slug" className="sr-only">
                    Enter School Portal Slug
                  </label>
                  <div className="flex-1 min-w-0 flex items-center bg-[#FAF8F3] border border-[#E6E1D6] focus-within:border-[#1D4ED8] focus-within:bg-white rounded-xl px-3 min-h-[44px] transition">
                    <span className="text-xs font-mono font-bold text-[#1D4ED8] select-none mr-1">
                      /
                    </span>
                    <input
                      id="hero-school-slug"
                      type="text"
                      required
                      value={heroSlug}
                      onChange={(e) => setHeroSlug(e.target.value)}
                      placeholder="dps-gurugram"
                      className="w-full bg-transparent text-xs sm:text-sm font-mono text-[#141820] placeholder:text-slate-400 outline-none"
                    />
                  </div>
                  <ClickSpark
                    sparkColor="#1d4ed8"
                    sparkRadius={16}
                    className="!w-full sm:!w-auto !h-auto shrink-0"
                  >
                    <button
                      type="submit"
                      className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs"
                    >
                      <span>School Login</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </ClickSpark>
                </form>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span>
                    Sample-data preview:{' '}
                    <a
                      href="#demo"
                      className="font-mono font-bold text-[#1D4ED8] hover:underline"
                    >
                      Try the simulator
                    </a>
                  </span>
                  {pilotHref && (
                    <a href={pilotHref} className="font-bold text-[#1D4ED8] hover:underline">
                      Request a school pilot
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Interactive Flippable TiltedCard + 4 CountUp KPI Tiles */}
            <div className="lg:col-span-6 space-y-4">
              <TiltedCard
                flipOnClick={true}
                flipped={cardFlipped}
                onFlip={setCardFlipped}
                rotateAmplitude={8}
                glare={0.22}
                glareColor="#fef3c7"
                shadow={0.25}
                intro={false}
                scaleOnHover={1.015}
                radius={24}
                showTooltip={false}
                containerWidth="100%"
                imageWidth="100%"
                containerHeight={cardHeight}
                imageHeight={cardHeight}
                captionText="Live Route Dispatch and Security Telemetry Card"
                backContent={
                  <div className="h-full w-full bg-[#FAF8F3] border border-[#E6E1D6] rounded-3xl p-4 sm:p-5 flex flex-col justify-between text-[#141820]">
                    {/* Back Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6E1D6]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-10 w-10 rounded-2xl bg-[#141820] text-[#F59E0B] flex items-center justify-center shrink-0">
                          <ShieldCheck className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                            Verified Live Security Telemetry
                          </div>
                          <div className="text-sm sm:text-base font-black text-[#141820] truncate">
                            Tenant &amp; Stream Cryptographic Proof
                          </div>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-[#047857]/25 text-[#047857] text-[11px] font-extrabold shrink-0">
                        <span className="h-2 w-2 rounded-full bg-[#047857]" />
                        RBAC + DPDP Active
                      </span>
                    </div>

                    {/* Security Proofs */}
                    <div className="space-y-2.5 my-auto py-2">
                      <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#141820]">
                            <KeyRound className="h-3.5 w-3.5 text-[#D97706]" />
                            Firebase Custom Claims
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[#B45309]">
                            schoolId Isolated
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Signed JWT claims bind every read/write to one tenant slug.
                        </p>
                        <div className="font-mono text-[11px] text-[#1D4ED8] bg-[#EFF6FF] border border-[#1D4ED8]/15 rounded-lg px-2.5 py-1.5 truncate">
                          <DecryptedText
                            text="claims_sha256: 8F4C-29B1-DPSG-E91A"
                            animateOn="view"
                            speed={32}
                            maxIterations={8}
                            sequential={true}
                            revealDirection="start"
                          />
                        </div>
                      </div>

                      <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#141820]">
                            <Timer className="h-3.5 w-3.5 text-[#1D4ED8]" />
                            4s GPS Rate Guard
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1D4ED8]">
                            RTDB Rule Enforced
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Rejects coordinates &lt;4s apart or &gt;85m accuracy; auto-expires stale beacons.
                        </p>
                        <div className="font-mono text-[11px] text-[#047857] bg-[#ECFDF5] border border-[#047857]/15 rounded-lg px-2.5 py-1.5 truncate">
                          <DecryptedText
                            text="rtdb_sig: 0x4A9E_RATE_4000MS_LIVE"
                            animateOn="view"
                            speed={32}
                            maxIterations={8}
                            sequential={true}
                            revealDirection="start"
                          />
                        </div>
                      </div>

                      <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#141820]">
                            <Cpu className="h-3.5 w-3.5 text-[#047857]" />
                            Empty-Bus Cutoff &amp; 30d TTL
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#047857]">
                            Zero Leak Mode
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-[#B45309] bg-[#FEF3C7]/60 border border-[#F59E0B]/25 rounded-lg px-2.5 py-1.5 truncate">
                          <DecryptedText
                            text="cutoff_hash: WALKTHROUGH_OK_TTL30D"
                            animateOn="view"
                            speed={32}
                            maxIterations={8}
                            sequential={true}
                            revealDirection="start"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Back Footer Hint */}
                    <div className="pt-2 border-t border-[#E6E1D6] flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600 font-medium">All telemetry passes server rules</span>
                      <span className="inline-flex items-center gap-1.5 font-extrabold text-[#1D4ED8]">
                        <RotateCw className="h-3.5 w-3.5" />
                        <span>Click card to flip route</span>
                      </span>
                    </div>
                  </div>
                }
              >
                {/* Front Face: Live Route Dispatch Map Card */}
                <div className="h-full w-full bg-white border border-[#E6E1D6] rounded-3xl p-4 sm:p-5 flex flex-col justify-between text-[#141820]">
                  {/* Card Top Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#E6E1D6]">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-2xl bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#B45309] flex items-center justify-center shrink-0">
                        <Navigation className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#B45309]">
                            Live Route Dispatch
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">HR-26-SC-4418</span>
                        </div>
                        <div className="text-sm sm:text-base font-black text-[#141820] truncate">
                          Route 04 · Morning Campus Run
                        </div>
                      </div>
                    </div>

                    {/* Live Telemetry Pill */}
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#047857]/25 text-[#047857] text-xs font-extrabold shrink-0">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#047857] opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#047857]" />
                      </span>
                      <span>24 km/h • GPS Live</span>
                    </div>
                  </div>

                  {/* Route Stops Timeline */}
                  <div className="space-y-2 my-auto py-2">
                    {ROUTE_STOPS.map((stop, idx) => {
                      const isHighlighted = idx === activeStopIdx;
                      const badgeStyle =
                        stop.status === 'cleared'
                          ? 'bg-[#ECFDF5] text-[#047857] border-[#047857]/25'
                          : stop.status === 'approaching'
                            ? 'bg-[#FEF3C7] text-[#B45309] border-[#F59E0B]/40'
                            : 'bg-[#EFF6FF] text-[#1D4ED8] border-[#1D4ED8]/25';
                      const dotStyle =
                        stop.status === 'cleared'
                          ? 'bg-[#047857] ring-emerald-100'
                          : stop.status === 'approaching'
                            ? 'bg-[#D97706] ring-amber-100'
                            : 'bg-[#1D4ED8] ring-blue-100';

                      return (
                        <button
                          key={stop.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveStopIdx(idx);
                          }}
                          className={`w-full text-left rounded-2xl border p-2.5 sm:p-3 transition flex items-start justify-between gap-2.5 cursor-pointer ${
                            isHighlighted
                              ? 'bg-[#FAF8F3] border-[#D97706]/60 shadow-xs'
                              : 'bg-white border-[#E6E1D6] hover:bg-[#FAF8F3]/60'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="pt-1 shrink-0">
                              <span
                                className={`block h-2.5 w-2.5 rounded-full ring-4 ${dotStyle} ${
                                  stop.status === 'approaching' ? 'animate-pulse' : ''
                                }`}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-extrabold text-[#141820] flex items-center gap-1.5 flex-wrap">
                                <span>{stop.name}</span>
                                {stop.status === 'cleared' && (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-[#047857] shrink-0" />
                                )}
                                {stop.status === 'approaching' && (
                                  <Radio className="h-3.5 w-3.5 text-[#D97706] shrink-0" />
                                )}
                                {stop.status === 'campus' && (
                                  <MapPin className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0" />
                                )}
                              </div>
                              <div className="text-[11px] sm:text-xs text-slate-600 mt-0.5 truncate">
                                {stop.sublabel}
                              </div>
                              <div className="text-[11px] font-semibold text-slate-700 mt-0.5">
                                {stop.studentsLabel}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border shrink-0 ${badgeStyle}`}
                          >
                            {stop.eta}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Driver / Attendant Strip & Flip Telemetry Cue */}
                  <div className="space-y-2 pt-1">
                    <div className="rounded-xl bg-[#F2EDE2]/80 border border-[#E6E1D6] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs">
                      <div className="flex items-center gap-1.5 text-[#141820] font-semibold">
                        <UserCheck className="h-3.5 w-3.5 text-[#047857] shrink-0" />
                        <span>Driver: R. Kumar · Attendant: S. Devi</span>
                      </div>
                      <div className="inline-flex items-center gap-1 text-[#1D4ED8] font-bold">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>&gt;10 km/h Guard Active</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 px-1">
                      <span>OSRM live path · 640m to next stop</span>
                      <span className="inline-flex items-center gap-1 font-extrabold text-[#B45309]">
                        <RotateCw className="h-3 w-3" />
                        <span>Click card to flip telemetry</span>
                      </span>
                    </div>
                  </div>
                </div>
              </TiltedCard>

              {/* 4 Institutional CountUp Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white border border-[#E6E1D6] rounded-2xl p-3.5 shadow-2xs">
                  <div className="text-xl sm:text-2xl font-black text-[#141820] tabular-nums">
                    <CountUp to={4} duration={1.1} trigger="load" />
                  </div>
                  <div className="text-xs font-bold text-[#B45309] mt-0.5">Roles Isolated</div>
                  <div className="text-xs text-slate-600 mt-0.5 leading-snug">
                    Custom Auth claims
                  </div>
                </div>

                <div className="bg-white border border-[#E6E1D6] rounded-2xl p-3.5 shadow-2xs">
                  <div className="text-xl sm:text-2xl font-black text-[#141820] tabular-nums">
                    <CountUp to={30} duration={1.1} trigger="load" suffix="s/" />
                    <CountUp to={10} duration={1.1} trigger="load" suffix="s" />
                  </div>
                  <div className="text-xs font-bold text-[#1D4ED8] mt-0.5">Adaptive GPS</div>
                  <div className="text-xs text-slate-600 mt-0.5 leading-snug">
                    Idle / Moving cadence
                  </div>
                </div>

                <div className="bg-white border border-[#E6E1D6] rounded-2xl p-3.5 shadow-2xs">
                  <div className="text-xl sm:text-2xl font-black text-[#047857] tabular-nums">
                    <CountUp to={100} duration={1.2} trigger="load" suffix="%" />
                  </div>
                  <div className="text-xs font-bold text-[#047857] mt-0.5">DPDP Gate</div>
                  <div className="text-xs text-slate-600 mt-0.5 leading-snug">
                    Per-child consent
                  </div>
                </div>

                <div className="bg-white border border-[#E6E1D6] rounded-2xl p-3.5 shadow-2xs">
                  <div className="text-xl sm:text-2xl font-black text-[#141820] tabular-nums flex items-center gap-1">
                    <CountUp to={30} duration={1.2} trigger="load" suffix="d" />
                    <Clock className="h-4 w-4 text-[#D97706]" />
                  </div>
                  <div className="text-xs font-bold text-[#141820] mt-0.5">Auto TTL</div>
                  <div className="text-xs text-slate-600 mt-0.5 leading-snug">
                    Daily cron cleanup
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Safeguard Ribbon below Hero */}
      <div
        aria-label="Live platform safeguards"
        className="w-full bg-[#F2EDE2] border-b border-[#E6E1D6]"
      >
        <ScrollVelocity
          texts={[safeguardRibbonNode]}
          velocity={40}
          pauseOnHover={true}
          fadeEdges={true}
          numCopies={4}
          gap={24}
          fontSize={13}
          fontWeight={700}
          color="#141820"
          scrollerClassName="!drop-shadow-none !tracking-normal py-3"
        />
      </div>
    </div>
  );
};
