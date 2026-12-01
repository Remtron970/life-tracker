import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  Bell,
  ArrowRight,
  BookOpenCheck,
  CalendarClock,
  FlaskConical,
  Info,
  Mail,
  Moon,
  Newspaper,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunrise,
  X,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SECTION_BY_ID, type SectionId } from "../../app/sections";
import { InstallCard } from "../../components/InstallCard";
import {
  AnimatedNumber,
  Badge,
  Button,
  Card,
  EmptyState,
  IconButton,
  IconChip,
  SectionCard,
  Sheet,
  type Tone,
} from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { useInstall } from "../../lib/install";
import { itemVariants, listVariants, spring } from "../../lib/motion";
import { usePrefs } from "../../lib/prefs";
import { scheduleStatus } from "../../lib/schedule";
import type { DashboardSectionId } from "../../lib/sync";
import { formatClock, formatLongDate, greetingFor, useNow } from "../../lib/time";
import { DayTimeline } from "../schedule/Timeline";
import { CustomizeDashboard } from "./CustomizeDashboard";
import { useHomeData } from "./useHomeData";
import { useCenter } from "../notify/center";
import { BriefingView } from "../briefing/BriefingView";
import {
  buildBriefing,
  computeStats,
  importantItems,
  type HomeData,
  type ImportantKind,
} from "./homeData";

/** Where each section sits on wide screens: a two-column dashboard (stacked on phones, in the saved order). */
const PLACE: Record<DashboardSectionId, string> = {
  stats: "lg:col-span-12",
  important: "lg:col-span-7 lg:col-start-1",
  briefing: "lg:col-span-7 lg:col-start-1",
  schedule: "lg:col-span-5 lg:col-start-8 lg:row-span-2",
};

export function HomePage() {
  const { prefs, update } = usePrefs();
  const now = useNow(15_000); // data refresh; the clock and countdowns tick on their own
  const home = useHomeData();
  const data = useMemo(() => home.at(now), [home, now]);
  const [customizing, setCustomizing] = useState(false);

  const sections: Record<DashboardSectionId, ReactNode> = {
    briefing: <BriefingCard data={data} now={now} />,
    stats: <StatsGrid data={data} now={now} />,
    schedule: <ScheduleCard data={data} now={now} />,
    important: <ImportantCard data={data} now={now} />,
  };
  const visible = prefs.dashboard.filter((s) => s.visible);

  return (
    <>
      <Hero dayLabel={data.dayLabel?.(now) ?? null} onCustomize={() => setCustomizing(true)} />
      <InstallBanner />
      <ModeBanner demo={prefs.demo} onToggle={() => update({ demo: !prefs.demo })} />
      <NowStrip data={data} />

      <div className="grid grid-cols-1 gap-5 lg:grid-flow-row-dense lg:grid-cols-12 lg:items-start">
        <AnimatePresence initial={false}>
          {visible.map((s) => (
            <motion.div
              key={s.id}
              layout
              className={PLACE[s.id]}
              transition={spring.soft}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              {sections[s.id]}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <Sheet open={customizing} onClose={() => setCustomizing(false)} title="Customize Home">
        <CustomizeDashboard />
      </Sheet>
    </>
  );
}

// ---------------------------------------------------------------------------

function HeroBell() {
  const { unread } = useCenter();
  return (
    <Link
      to="/notifications"
      aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
      className="relative grid h-11 w-11 place-items-center rounded-full bg-surface text-ink shadow-card hover:shadow-pop"
    >
      <Bell size={19} aria-hidden />
      {unread > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-[18px] rounded-full bg-brand-strong px-1 text-center text-[11px] leading-[18px] font-bold text-on-brand" aria-hidden>
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}

function Hero({ dayLabel, onCustomize }: { dayLabel: string | null; onCustomize: () => void }) {
  const now = useNow(1000);
  const { prefs } = usePrefs();
  const name = prefs.name.trim();
  const hour = now.getHours();
  const TimeIcon = hour < 12 ? Sunrise : hour < 19 ? Sun : Moon;
  return (
    <section aria-label="Greeting" className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-[13.5px] font-semibold text-muted">
          <TimeIcon size={15} className="text-brand-ink" aria-hidden />
          {formatLongDate(now)}
          {dayLabel && (
            <span className="ml-1 rounded-full bg-brand-soft px-2 py-0.5 text-[12px] font-bold text-brand-ink">{dayLabel}</span>
          )}
        </p>
        <h1 className="mt-1.5 text-[32px] leading-[1.1] font-extrabold tracking-[-0.03em] md:text-[44px]">
          {greetingFor(now)}
          {name ? `, ${name}` : ""}
          <span className="text-brand">.</span>
        </h1>
      </div>
      <div className="flex items-center gap-2">
        <p className="tabular hidden rounded-full bg-surface px-4 py-2.5 text-[15px] font-bold shadow-card sm:block" aria-hidden>
          {formatClock(now)}
        </p>
        <HeroBell />
        <IconButton icon={SlidersHorizontal} label="Customize Home" className="h-11 w-11 rounded-full bg-surface shadow-card" onClick={onCustomize} />
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------

const timeOf = (d: Date) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const minsUntil = (d: Date, now: Date) => Math.max(0, Math.round((d.getTime() - now.getTime()) / 60000));
const roomText = (r: string) => (/^room\b/i.test(r.trim()) ? r.trim() : `Room ${r.trim()}`);
const inMins = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);

/** The "right now" strip: current or next class, what's due today, and the weather. */
function NowStrip({ data }: { data: HomeData }) {
  const now = useNow(30_000);
  const navigate = useNavigate();
  const source = data.scheduleFor ?? data.schedule;
  const hasSchedule = !!data.scheduleFor || data.schedule.length > 0;
  const st = scheduleStatus(source, now);
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);
  const dueToday = data.connected.school ? data.assignments.filter((a) => !a.done && a.dueAt >= now && a.dueAt <= endOfDay) : [];
  const w = data.weather;

  let main: { kicker: string; title: string; detail: string; progress?: number };
  if (st.current) {
    const left = minsUntil(st.current.end, now);
    main = { kicker: "Now", title: st.current.block.title, detail: [st.current.block.room && roomText(st.current.block.room), `ends in ${inMins(left)}`].filter(Boolean).join(" · "), progress: st.current.progress };
  } else if (st.next?.isToday) {
    main = { kicker: "Up next", title: st.next.block.title, detail: `starts in ${inMins(minsUntil(st.next.start, now))} · ${timeOf(st.next.start)}` };
  } else if (hasSchedule) {
    main = { kicker: st.doneForToday ? "School's out" : "Today", title: st.doneForToday ? "Classes are done" : "No classes today", detail: st.next ? `Next: ${st.next.block.title}, ${st.next.start.toLocaleDateString(undefined, { weekday: "long" })}` : "Enjoy the free time" };
  } else {
    main = { kicker: "Schedule", title: "Add your classes", detail: "See the current class and a countdown here" };
  }
  const upcoming = st.current && st.next?.isToday ? st.next : null;

  return (
    <section aria-label="Right now" className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <motion.button
        type="button"
        onClick={() => navigate("/schedule")}
        whileHover={{ y: -4 }}
        whileTap={{ scale: 0.97 }}
        transition={spring.bouncy}
        className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[var(--hero-from)] to-[var(--hero-to)] p-5 text-left text-white shadow-card col-span-2"
      >
        <span className="pointer-events-none absolute -top-16 -right-10 h-44 w-44 rounded-full bg-[#ffb070]/40 blur-3xl" aria-hidden />
        <span className="relative flex items-center gap-2 text-[12px] font-bold tracking-[0.12em] uppercase">
          {st.current && <span className="h-2 w-2 animate-pulse rounded-full bg-white motion-reduce:animate-none" aria-hidden />}
          {main.kicker}
        </span>
        <span className="relative mt-2 block truncate text-[26px] leading-tight font-extrabold tracking-tight">{main.title}</span>
        <span className="relative mt-1 block text-[14px] font-medium text-white/90">{main.detail}</span>
        {main.progress !== undefined && (
          <span className="relative mt-4 block h-2 rounded-full bg-white/30" aria-hidden>
            <span className="block h-2 rounded-full bg-white" style={{ width: `${Math.round(main.progress * 100)}%` }} />
          </span>
        )}
      </motion.button>

      {upcoming ? (
        <NowTile label="Then" title={upcoming.block.title} detail={`${timeOf(upcoming.start)}${upcoming.block.room ? ` · ${roomText(upcoming.block.room)}` : ""}`} onClick={() => navigate("/schedule")} />
      ) : (
        <NowTile
          label="Due today"
          title={data.connected.school ? (dueToday.length ? `${dueToday.length} assignment${dueToday.length === 1 ? "" : "s"}` : "Nothing due") : "—"}
          detail={data.connected.school ? dueToday.slice(0, 2).map((a) => a.title).join(" · ") || "You're all caught up" : "Add assignments to see them"}
          onClick={() => navigate("/assignments")}
        />
      )}
      {w ? (
        <NowTile label="Weather" title={`${Math.round(w.temp)}° · ${w.label}`} detail={[w.place, w.hi !== null && w.lo !== null ? `H ${Math.round(w.hi)}° L ${Math.round(w.lo)}°` : null].filter(Boolean).join(" · ")} onClick={() => navigate("/news")} />
      ) : upcoming ? (
        <NowTile
          label="Due today"
          title={data.connected.school ? (dueToday.length ? `${dueToday.length} assignment${dueToday.length === 1 ? "" : "s"}` : "Nothing due") : "—"}
          detail={data.connected.school ? dueToday.slice(0, 2).map((a) => a.title).join(" · ") || "You're all caught up" : "Add assignments to see them"}
          onClick={() => navigate("/assignments")}
        />
      ) : (
        <NowTile label="Weather" title="Add your city" detail="Today's forecast shows here" onClick={() => navigate("/news")} />
      )}
    </section>
  );
}

function NowTile({ label, title, detail, onClick }: { label: string; title: string; detail: string; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.97 }}
      transition={spring.bouncy}
      className="min-w-0 rounded-[24px] border border-line/70 bg-surface p-4 text-left shadow-card hover:shadow-pop sm:p-5"
    >
      <span className="block text-[12px] font-bold tracking-[0.12em] text-muted uppercase">{label}</span>
      <span className="mt-2 block truncate text-[17px] font-extrabold tracking-tight sm:text-[19px]">{title}</span>
      <span className="mt-1 block truncate text-[13.5px] text-muted">{detail}</span>
    </motion.button>
  );
}

function ModeBanner({ demo, onToggle }: { demo: boolean; onToggle: () => void }) {
  const navigate = useNavigate();
  const { enabled, user } = useAuth();
  const { prefs } = usePrefs();
  if (demo)
    return (
      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-[20px] border border-accent-purple/30 bg-surface px-4 py-3 shadow-card text-[13.5px]">
        <FlaskConical size={18} className="shrink-0 text-accent-purple" aria-hidden />
        <div className="min-w-0 flex-1">
          <Badge tone="demo">Demo mode</Badge>
          <p className="mt-1">Everything below is sample data — not yours.</p>
        </div>
        <Button size="sm" variant="secondary" onClick={onToggle}>
          Turn off
        </Button>
      </div>
    );
  return (
    <div className="mb-5 flex items-start gap-3 rounded-[20px] border border-brand/25 bg-brand-soft/60 px-4 py-3.5 text-[13.5px]">
      <Info size={18} className="mt-0.5 shrink-0 text-brand-ink" aria-hidden />
      <div className="min-w-0 flex-1">
        <p>
          <strong>Nothing connected yet.</strong> Add classes in Academics, connect email, health or news, or add tasks and events — Home fills in as you go.
          You can also preview Home with sample data.
          {!prefs.name && (
            <>
              {" "}
              <button className="font-semibold text-brand-ink underline underline-offset-2" onClick={() => navigate("/settings")}>
                Add your name
              </button>{" "}
              for a personal greeting.
            </>
          )}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" icon={FlaskConical} onClick={onToggle}>
            Try demo data
          </Button>
          {enabled && !user && (
            <Button size="sm" variant="secondary" onClick={() => navigate("/account")}>
              Sign in to sync
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function StatsGrid({ data, now }: { data: HomeData; now: Date }) {
  const navigate = useNavigate();
  const s = computeStats(data, now);
  const demo = data.mode === "demo";
  const cards: { label: string; section: SectionId; value?: number; decimals?: number; suffix?: string; extra?: string }[] = [
    { label: "Current GPA", section: "academics", value: s.gpa, decimals: 2 },
    { label: "Grade average", section: "academics", value: s.average, decimals: 1, suffix: "%" },
    { label: "Due this week", section: "assignments", value: s.assignmentsDue },
    { label: "Unread emails", section: "email", value: s.unreadEmails },
    { label: "Steps today", section: "health", value: s.stepsToday },
    { label: "Tasks done", section: "productivity", value: s.tasksDone?.done, extra: s.tasksDone ? `of ${s.tasksDone.total}` : undefined },
    { label: "Events this week", section: "calendar", value: s.upcomingEvents },
  ];
  return (
    <section aria-labelledby="stats-h">
      <h2 id="stats-h" className="mb-3 text-[17px] font-bold tracking-tight">
        At a glance
      </h2>
      <motion.ul variants={listVariants} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        {cards.map((c) => {
          const sec = SECTION_BY_ID[c.section];
          const has = c.value !== undefined;
          return (
            <motion.li key={c.label} variants={itemVariants}>
              <Card interactive onClick={() => navigate(sec.path)} className="h-full border border-line/70 md:p-4!">
                <div className="mb-3 flex items-center justify-between">
                  <IconChip icon={sec.icon} accent={sec.accent} />
                  {demo ? <Badge tone="demo">Demo</Badge> : <ArrowRight size={16} className="text-muted" aria-hidden />}
                </div>
                <p className="text-[13px] text-muted">{c.label}</p>
                {has ? (
                  <p className="mt-0.5 flex items-baseline gap-1.5">
                    <AnimatedNumber value={c.value!} decimals={c.decimals} suffix={c.suffix} className="text-[26px] font-extrabold tracking-tight" />
                    {c.extra && <span className="text-[13px] text-muted">{c.extra}</span>}
                  </p>
                ) : (
                  <>
                    <p className="tabular mt-0.5 text-[26px] font-bold text-muted" aria-hidden>
                      —
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-[12px] text-muted">Not connected</span>
                      {!demo && <span className="text-[12px] font-semibold text-brand-ink">Set up →</span>}
                    </div>
                  </>
                )}
              </Card>
            </motion.li>
          );
        })}
      </motion.ul>
    </section>
  );
}

// ---------------------------------------------------------------------------

function ScheduleCard({ data, now }: { data: HomeData; now: Date }) {
  const navigate = useNavigate();
  const sec = SECTION_BY_ID.schedule;
  const demo = data.mode === "demo";
  const source = data.scheduleFor ?? data.schedule;
  const hasSchedule = !!data.scheduleFor || data.schedule.length > 0;
  const st = scheduleStatus(source, now);
  const label = data.dayLabel?.(now);
  const count = st.today.filter((o) => o.block.title !== "Lunch").length;

  return (
    <SectionCard
      title="Today's schedule"
      subtitle={hasSchedule ? [label, st.today.length ? `${count} class${count === 1 ? "" : "es"}` : "No classes today"].filter(Boolean).join(" · ") : undefined}
      icon={sec.icon}
      accent={sec.accent}
      demo={demo}
      sync={demo ? { source: "Demo data", syncedAt: now } : hasSchedule ? undefined : { source: "Schedule", state: "not_connected" }}
      action={
        <Button variant="ghost" size="sm" onClick={() => navigate("/schedule")}>
          Open
        </Button>
      }
    >
      {!hasSchedule ? (
        <EmptyState
          compact
          icon={sec.icon}
          accent={sec.accent}
          title="No schedule yet"
          body="Set up your block schedule once and your classes, the current class and a countdown appear here."
          action={
            <Button size="sm" onClick={() => navigate("/schedule")}>
              Set up schedule
            </Button>
          }
        />
      ) : (
        <DayTimeline status={st} now={now} labelFor={data.dayLabel} />
      )}
    </SectionCard>
  );
}

// ---------------------------------------------------------------------------

const KIND: Record<ImportantKind, { icon: typeof Mail; tone: Tone; label: string; accent: string }> = {
  overdue: { icon: BookOpenCheck, tone: "danger", label: "Overdue", accent: "bg-accent-red/10 text-accent-red" },
  due: { icon: BookOpenCheck, tone: "warning", label: "Due soon", accent: "bg-accent-yellow/14 text-accent-yellow" },
  email: { icon: Mail, tone: "info", label: "Important email", accent: "bg-accent-blue/10 text-accent-blue" },
  grade: { icon: SECTION_BY_ID.academics.icon, tone: "success", label: "New grade", accent: "bg-accent-green/12 text-accent-green" },
  news: { icon: Newspaper, tone: "danger", label: "Breaking", accent: "bg-brand-soft text-brand-ink" },
  weather: { icon: AlertTriangle, tone: "danger", label: "Weather warning", accent: "bg-accent-red/10 text-accent-red" },
  event: { icon: CalendarClock, tone: "neutral", label: "Today", accent: "bg-surface-2 text-muted" },
};

function ImportantCard({ data, now }: { data: HomeData; now: Date }) {
  const navigate = useNavigate();
  const items = importantItems(data, now);
  const demo = data.mode === "demo";
  return (
    <SectionCard
      title="Important"
      subtitle="Deadlines, emails, grades and news that need attention"
      icon={Info}
      accent="bg-accent-red/10 text-accent-red"
      demo={demo}
      sync={demo ? { source: "Demo data", syncedAt: now } : undefined}
    >
      {items.length ? (
        <ul className="divide-y divide-line">
          {items.map((it) => {
            const k = KIND[it.kind];
            return (
              <li key={`${it.kind}-${it.id}`}>
                <button
                  type="button"
                  onClick={() => navigate(it.to)}
                  className="-mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-xl px-2 py-3 text-left hover:bg-surface-2 active:bg-surface-2"
                >
                  <IconChip icon={k.icon} accent={k.accent} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 block text-[15px] font-medium">{it.title}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Badge tone={k.tone}>{k.label}</Badge>
                      <span className="text-[13px] text-muted">{it.detail}</span>
                    </span>
                  </span>
                  <ArrowRight size={16} className="mt-1 shrink-0 text-muted" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          compact
          icon={Sparkles}
          accent="bg-surface-2 text-muted"
          title={data.mode === "live" ? "Nothing to show yet" : "All clear"}
          body={data.mode === "live" ? "Deadlines, important emails, grade updates and breaking news will collect here once sources are connected." : "Nothing needs your attention right now."}
        />
      )}
    </SectionCard>
  );
}

// ---------------------------------------------------------------------------

function BriefingCard({ data, now }: { data: HomeData; now: Date }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const b = buildBriefing(data, now);
  const demo = data.mode === "demo";
  return (
    <SectionCard
      title="Daily briefing"
      subtitle={now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
      icon={Sparkles}
      accent="bg-brand-soft text-brand-ink"
      demo={demo}
    >
      <p className="text-[15px] leading-relaxed">{b.summary}</p>
      {b.priorities.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-[12px] font-semibold tracking-wider text-muted uppercase">Suggested priorities</p>
          <ol className="list-inside list-decimal space-y-1 text-[14px]">
            {b.priorities.slice(0, 3).map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
        </div>
      )}
      {b.unavailable.length > 0 && (
        <p className="mt-3 text-[12.5px] text-muted">Not included (not connected): {b.unavailable.map((u) => u.label.split(" (")[0]).join(", ")}.</p>
      )}
      <div className="mt-3">
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          Read full briefing <ArrowRight size={15} aria-hidden />
        </Button>
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title="Daily briefing">
        <BriefingView b={b} demo={demo} />
        <div className="mt-5">
          <Button variant="secondary" size="sm" onClick={() => navigate("/briefing")}>
            Open full page & weekly recap <ArrowRight size={15} aria-hidden />
          </Button>
        </div>
      </Sheet>
    </SectionCard>
  );
}

// ---------------------------------------------------------------------------

const DISMISS_KEY = "lt.installBannerDismissed";

function InstallBanner() {
  const { installed, ios, canPrompt } = useInstall();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });
  if (import.meta.env.VITE_PREVIEW === "1" || installed || dismissed || !(ios || canPrompt)) return null;
  return (
    <SectionCard
      className="mb-5"
      title="Install Life Tracker"
      subtitle="Get the full-screen app on your Home Screen"
      action={
        <IconButton
          icon={X}
          label="Dismiss"
          size="sm"
          variant="ghost"
          onClick={() => {
            setDismissed(true);
            try {
              localStorage.setItem(DISMISS_KEY, "1");
            } catch {
              /* ignore */
            }
          }}
        />
      }
    >
      <InstallCard />
    </SectionCard>
  );
}

