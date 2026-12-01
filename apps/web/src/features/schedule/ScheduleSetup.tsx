import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge, Button, Chip, IconButton, SectionCard, Select, Sheet, Switch, TextField, useToast } from "../../components/ui";
import { usePrefs } from "../../lib/prefs";
import { formatTime } from "../../lib/schedule";
import { store } from "../../lib/store/schema";
import { localDate } from "../academics/grades";
import { findOrCreateCourse, markNotClasses } from "../academics/useAcademics";
import { LEVEL_LABEL, type CourseLevel } from "../academics/types";
import { isTime, overlaps, PRESETS, type DayType, type ScheduleBlock, type ScheduleSettings } from "./blockSchedule";
import { useSchedule } from "./useSchedule";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const at = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return formatTime(new Date(2000, 0, 1, h, m));
};

/** One-tap start for common patterns. */
export function PatternPicker({ onDone }: { onDone: () => void }) {
  const { update } = usePrefs();
  const toast = useToast();
  const start = (key: keyof typeof PRESETS) => {
    const preset = PRESETS[key];
    const ids: string[] = [];
    store.dayTypes.batch(() => preset.types.forEach((t, i) => ids.push(store.dayTypes.put({ name: t.name, short: t.short, sort: i } as DayType).id)));
    const today = localDate(new Date());
    const settings: ScheduleSettings =
      key === "modified"
        ? { schoolDays: [1, 2, 3, 4, 5], fixed: { "1": ids[0] }, rotation: [ids[1], ids[2]], anchorDate: today, anchorIndex: 0, termStart: null, termEnd: null }
        : key === "ab"
          ? { schoolDays: [1, 2, 3, 4, 5], fixed: {}, rotation: [ids[0], ids[1]], anchorDate: today, anchorIndex: 0, termStart: null, termEnd: null }
          : { schoolDays: [1, 2, 3, 4, 5], fixed: {}, rotation: [ids[0]], anchorDate: null, anchorIndex: 0, termStart: null, termEnd: null };
    update({ schedule: settings });
    toast({ tone: "success", title: `${preset.label} set up`, body: "Next: add your class times to each day, then check which day today is." });
    onDone();
  };
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {(
        [
          ["modified", "Modified block", "One day with all classes (often Monday), other days alternate A/B."],
          ["ab", "A/B block", "Days alternate A and B, each with its own long classes."],
          ["same", "Same every day", "The same classes at the same times each school day."],
        ] as const
      ).map(([k, title, body]) => (
        <button key={k} type="button" onClick={() => start(k)} className="rounded-2xl border border-line bg-surface p-4 text-left shadow-card hover:border-brand-ink">
          <p className="text-[15px] font-semibold">{title}</p>
          <p className="mt-1 text-[13px] text-muted">{body}</p>
        </button>
      ))}
    </div>
  );
}

export function ScheduleSetup() {
  const s = useSchedule();
  const { prefs, update } = usePrefs();
  const [editing, setEditing] = useState<{ dayTypeId: string; block?: ScheduleBlock } | null>(null);
  const settings = prefs.schedule;
  const setSettings = (patch: Partial<ScheduleSettings>) => update({ schedule: { ...settings, ...patch } });

  if (!s.dayTypes.length)
    return (
      <SectionCard title="What kind of schedule do you have?">
        <PatternPicker onDone={() => undefined} />
      </SectionCard>
    );

  const rotating = settings.rotation.filter((id) => s.typeName.has(id));
  const todayInfo = s.info(new Date());

  return (
    <div className="space-y-4">
      {/* 1. Classes for each day type */}
      {s.dayTypes.map((t) => {
        const mine = s.blocks.filter((b) => b.dayTypeId === t.id).sort((a, b) => a.start.localeCompare(b.start));
        const clash = new Set(overlaps(mine).flat());
        return (
          <SectionCard
            key={t.id}
            title={t.name}
            subtitle={`${mine.length} class${mine.length === 1 ? "" : "es"}`}
            action={
              <Button size="sm" icon={Plus} onClick={() => setEditing({ dayTypeId: t.id })}>
                Add class
              </Button>
            }
          >
            {mine.length === 0 ? (
              <div className="space-y-2">
                <p className="text-[14px] text-muted">No classes yet. Add the classes and times for a {t.name}.</p>
                <CopyClasses to={t} from={s.dayTypes.filter((o) => o.id !== t.id && s.blocks.some((b) => b.dayTypeId === o.id))} />
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {mine.map((b) => (
                  <li key={b.id}>
                    <button type="button" onClick={() => setEditing({ dayTypeId: t.id, block: b })} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-surface-2">
                      <span className="tabular w-[124px] shrink-0 text-[13px] text-muted">
                        {at(b.start)}–{at(b.end)}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{b.title}</span>
                      {clash.has(b.id) && <Badge tone="warning">Overlaps</Badge>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <DayTypeName type={t} />
          </SectionCard>
        );
      })}

      {/* 2. Which days are which */}
      <SectionCard title="Which day is which?" subtitle="Fixed weekdays always use one day type; the rest rotate.">
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-[13px] font-semibold">School days</p>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((w, i) => (
                <Chip
                  key={w}
                  selected={settings.schoolDays.includes(i)}
                  onClick={() => setSettings({ schoolDays: settings.schoolDays.includes(i) ? settings.schoolDays.filter((d) => d !== i) : [...settings.schoolDays, i].sort() })}
                >
                  {w}
                </Chip>
              ))}
            </div>
          </div>
          {settings.schoolDays.length === 0 && (
            <p className="rounded-xl bg-accent-yellow/14 px-3 py-2 text-[13.5px]" role="alert">
              No school days are picked, so every day shows as no school. Tap the days you have school (they turn orange).
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {settings.schoolDays.map((d) => (
              <Select
                key={d}
                id={`fixed-${d}`}
                label={WEEKDAYS[d]}
                value={settings.fixed[String(d)] ?? ""}
                onChange={(e) => {
                  const fixed = { ...settings.fixed };
                  if (e.target.value) fixed[String(d)] = e.target.value;
                  else delete fixed[String(d)];
                  setSettings({ fixed });
                }}
              >
                <option value="">Rotates ({rotating.map((id) => s.typeName.get(id)?.short || s.typeName.get(id)?.name).join("/") || "set up below"})</option>
                {s.dayTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    Always {t.name}
                  </option>
                ))}
              </Select>
            ))}
          </div>

          <div>
            <p className="mb-1.5 text-[13px] font-semibold">Rotation order</p>
            <ul className="space-y-1.5">
              {s.dayTypes.map((t) => {
                const pos = settings.rotation.indexOf(t.id);
                return (
                  <li key={t.id} className="flex items-center gap-2 rounded-xl bg-surface-2/60 px-3 py-1.5">
                    <Chip
                      selected={pos >= 0}
                      onClick={() => setSettings({ rotation: pos >= 0 ? settings.rotation.filter((x) => x !== t.id) : [...settings.rotation, t.id], anchorIndex: 0 })}
                    >
                      {pos >= 0 ? `${pos + 1}. ${t.name}` : t.name}
                    </Chip>
                    <span className="flex-1" />
                    {pos >= 0 && (
                      <>
                        <IconButton icon={ArrowUp} label={`Move ${t.name} earlier`} size="sm" variant="ghost" disabled={pos === 0} onClick={() => setSettings({ rotation: swap(settings.rotation, pos, pos - 1) })} />
                        <IconButton icon={ArrowDown} label={`Move ${t.name} later`} size="sm" variant="ghost" disabled={pos === settings.rotation.length - 1} onClick={() => setSettings({ rotation: swap(settings.rotation, pos, pos + 1) })} />
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {rotating.length > 1 && (
            <div className="rounded-2xl border border-line p-3">
              <p className="mb-2 text-[13px] font-semibold">Line up the rotation with a real day</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField id="anchor-date" label="On this school day…" type="date" value={settings.anchorDate ?? ""} onChange={(e) => setSettings({ anchorDate: e.target.value || null })} />
                <Select id="anchor-type" label="…it was" value={String(settings.anchorIndex)} onChange={(e) => setSettings({ anchorIndex: Number(e.target.value) })}>
                  {rotating.map((id, i) => (
                    <option key={id} value={i}>
                      {s.typeName.get(id)?.name}
                    </option>
                  ))}
                </Select>
              </div>
              <p className="mt-2 text-[13px]" role="status">
                Check: today ({new Date().toLocaleDateString(undefined, { weekday: "long" })}) is{" "}
                <strong>{todayInfo.school ? s.typeName.get(todayInfo.dayTypeId)?.name : "not a school day"}</strong>. Days off don't use up a rotation day.
              </p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <TextField id="term-start" label="First day of classes (optional)" type="date" value={settings.termStart ?? ""} onChange={(e) => setSettings({ termStart: e.target.value || null })} />
            <TextField id="term-end" label="Last day of classes (optional)" type="date" value={settings.termEnd ?? ""} onChange={(e) => setSettings({ termEnd: e.target.value || null })} />
          </div>
        </div>
      </SectionCard>

      <AddDayType />

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing?.block ? "Edit class time" : `Add a class to ${s.typeName.get(editing?.dayTypeId ?? "")?.name ?? ""}`}>
        {editing && <BlockForm dayTypeId={editing.dayTypeId} block={editing.block} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  );
}

/** Start an empty day type from another one's classes (times can be changed after). */
function CopyClasses({ to, from }: { to: DayType; from: DayType[] }) {
  const toast = useToast();
  if (!from.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {from.map((o) => (
        <Button
          key={o.id}
          size="sm"
          variant="secondary"
          onClick={() => {
            const src = store.blocks.list().filter((b) => b.dayTypeId === o.id);
            store.blocks.batch(() => src.forEach(({ id: _id, externalId: _ext, ...b }) => store.blocks.put({ ...b, source: "manual", dayTypeId: to.id } as ScheduleBlock)));
            toast({ tone: "success", title: `Copied ${src.length} class${src.length === 1 ? "" : "es"} to ${to.name}`, body: "Tap a class to change its time." });
          }}
        >
          Copy classes from {o.name}
        </Button>
      ))}
    </div>
  );
}

function swap<T>(a: T[], i: number, j: number) {
  const x = [...a];
  [x[i], x[j]] = [x[j], x[i]];
  return x;
}

function DayTypeName({ type }: { type: DayType }) {
  const [name, setName] = useState(type.name);
  const [short, setShort] = useState(type.short);
  const [open, setOpen] = useState(false);
  const { prefs, update } = usePrefs();
  if (!open)
    return (
      <div className="mt-2">
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
          Rename or remove {type.name}
        </Button>
      </div>
    );
  return (
    <form
      className="mt-3 flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        store.dayTypes.patch(type.id, { name: name.trim().slice(0, 40), short: short.trim().slice(0, 6) });
        setOpen(false);
      }}
    >
      <div className="min-w-[140px] flex-1">
        <TextField id={`dt-name-${type.id}`} label="Name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="w-20">
        <TextField id={`dt-short-${type.id}`} label="Short" value={short} onChange={(e) => setShort(e.target.value)} maxLength={6} />
      </div>
      <Button type="submit">Save</Button>
      <IconButton
        icon={Trash2}
        label={`Delete ${type.name}`}
        variant="danger"
        onClick={() => {
          store.blocks.batch(() => store.blocks.list().filter((b) => b.dayTypeId === type.id).forEach((b) => store.blocks.remove(b.id)));
          store.dayTypes.remove(type.id);
          const fixed = Object.fromEntries(Object.entries(prefs.schedule.fixed).filter(([, v]) => v !== type.id));
          update({ schedule: { ...prefs.schedule, fixed, rotation: prefs.schedule.rotation.filter((x) => x !== type.id), anchorIndex: 0 } });
        }}
      />
    </form>
  );
}

function AddDayType() {
  const [name, setName] = useState("");
  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        store.dayTypes.put({ name: name.trim().slice(0, 40), short: name.trim().slice(0, 1).toUpperCase(), sort: store.dayTypes.list().length } as DayType);
        setName("");
      }}
    >
      <div className="flex-1">
        <TextField id="new-day-type" label="Add another day type" placeholder="e.g. C day, Early release" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <Button type="submit" variant="secondary" icon={Plus}>
        Add
      </Button>
    </form>
  );
}

type DayTimes = { on: boolean; start: string; end: string };

function BlockForm({ dayTypeId, block, onDone }: { dayTypeId: string; block?: ScheduleBlock; onDone: () => void }) {
  const courses = store.courses.list().filter((c) => !c.archived).sort((a, b) => a.name.localeCompare(b.name));
  const dayTypes = store.dayTypes.list().sort((a, b) => a.sort - b.sort);
  const toast = useToast();
  const [courseId, setCourseId] = useState(block?.courseId ?? "");
  const [title, setTitle] = useState(block?.title ?? "");
  // One row per day type: adding a class can put it on several days at once, each with its own times.
  const [days, setDays] = useState<Record<string, DayTimes>>(() =>
    Object.fromEntries(dayTypes.map((t) => [t.id, { on: t.id === dayTypeId, start: t.id === dayTypeId ? (block?.start ?? "") : "", end: t.id === dayTypeId ? (block?.end ?? "") : "" }])),
  );
  const [room, setRoom] = useState(block?.room ?? "");
  const [trackGrades, setTrackGrades] = useState(true);
  const [level, setLevel] = useState<CourseLevel>("regular");
  const [tried, setTried] = useState(false);
  const course = courses.find((c) => c.id === courseId);
  const name = (course?.name ?? title).trim();
  const chosen = block ? [dayTypeId] : dayTypes.filter((t) => days[t.id]?.on).map((t) => t.id);
  const many = chosen.length > 1;
  const timeError = (d: DayTimes) => ({
    start: !isTime(d.start) ? "Enter a start time." : undefined,
    end: !isTime(d.end) ? "Enter an end time." : d.end <= d.start ? "End time must be after the start time." : undefined,
  });
  const nameError = !name ? "Pick a class or type a name (e.g. Lunch)." : undefined;
  const valid = !nameError && chosen.length > 0 && chosen.every((id) => { const e = timeError(days[id]); return !e.start && !e.end; });
  const clashes = chosen
    .map((id) => {
      const d = days[id];
      if (!isTime(d.start) || !isTime(d.end) || d.end <= d.start) return null;
      const hit = store.blocks.list().find((b) => b.dayTypeId === id && b.id !== block?.id && b.start < d.end && d.start < b.end);
      return hit ? { day: dayTypes.find((t) => t.id === id)?.name ?? "", hit } : null;
    })
    .filter((x): x is { day: string; hit: ScheduleBlock } => !!x);
  const setDay = (id: string, patch: Partial<DayTimes>) =>
    setDays((cur) => {
      const next = { ...cur, [id]: { ...cur[id], ...patch } };
      // Turning a day on starts it with the times already entered for another day.
      if (patch.on && !cur[id].start && !cur[id].end) {
        const from = dayTypes.map((t) => cur[t.id]).find((d) => d.on && (d.start || d.end));
        if (from) next[id] = { ...next[id], start: from.start, end: from.end };
      }
      return next;
    });
  const showTrack = !course && !!title.trim() && !courses.some((c) => c.name.trim().toLowerCase() === title.trim().toLowerCase());

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (!valid) return;
        const linked = course ?? (showTrack && trackGrades ? findOrCreateCourse(name, room, "", level) : courses.find((c) => c.name.trim().toLowerCase() === name.toLowerCase()));
        store.blocks.batch(() => {
          for (const id of chosen)
            store.blocks.put({
              ...(block ?? {}),
              dayTypeId: id,
              courseId: linked?.id ?? null,
              title: (linked?.name ?? name).slice(0, 80),
              teacher: linked?.teacher ?? block?.teacher ?? "",
              room: (room || linked?.room || "").slice(0, 40),
              start: days[id].start,
              end: days[id].end,
            } as ScheduleBlock);
        });
        if (showTrack && !trackGrades) markNotClasses([name]);
        if (linked && !course && !block && showTrack && trackGrades) toast({ tone: "success", title: `${linked.name} added to Academics`, body: "You can enter its grades there." });
        onDone();
      }}
    >
      {courses.length > 0 && (
        <Select id="block-course" label="Class" value={courseId} onChange={(e) => setCourseId(e.target.value)} hint="Linking a class shows its grade and assignments with it.">
          <option value="">Something else (type a name)</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      )}
      {!course && <TextField id="block-title" label="Name" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Biology, Lunch, Advisory" error={tried ? nameError : undefined} data-autofocus />}
      {showTrack && !block && (
        <Switch checked={trackGrades} onChange={setTrackGrades} label="Track grades for this class" description="Also adds it to Academics. Turn off for things like Lunch." />
      )}
      {showTrack && !block && trackGrades && (
        <Select id="block-level" label="Level" value={level} onChange={(e) => setLevel(e.target.value as CourseLevel)} hint="Honors and AP add the bonus point to your weighted GPA.">
          {(Object.keys(LEVEL_LABEL) as CourseLevel[]).map((l) => (
            <option key={l} value={l}>
              {LEVEL_LABEL[l]}
            </option>
          ))}
        </Select>
      )}

      {!block && dayTypes.length > 1 && (
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-semibold">Which days does it meet?</legend>
          <div className="flex flex-wrap gap-2">
            {dayTypes.map((t) => (
              <Chip key={t.id} selected={days[t.id]?.on} onClick={() => setDay(t.id, { on: !days[t.id]?.on })}>
                {t.name}
              </Chip>
            ))}
          </div>
          {tried && chosen.length === 0 && <p className="mt-1.5 text-[13px] text-accent-red">Pick at least one day.</p>}
        </fieldset>
      )}

      {(block ? [dayTypeId] : chosen).map((id) => {
        const d = days[id];
        const err = timeError(d);
        const label = dayTypes.find((t) => t.id === id)?.name ?? "";
        return (
          <div key={id}>
            {many && <p className="mb-1.5 text-[13px] font-semibold">{label}</p>}
            <div className="grid grid-cols-2 gap-3">
              <TextField id={`block-start-${id}`} label={many ? `${label} starts` : "Starts"} type="time" value={d.start} onChange={(e) => setDay(id, { start: e.target.value })} error={tried ? err.start : undefined} />
              <TextField id={`block-end-${id}`} label={many ? `${label} ends` : "Ends"} type="time" value={d.end} onChange={(e) => setDay(id, { end: e.target.value })} error={tried ? err.end : undefined} />
            </div>
          </div>
        );
      })}
      <TextField id="block-room" label="Room" value={room} onChange={(e) => setRoom(e.target.value)} placeholder={course?.room || "Optional"} />
      {clashes.map(({ day, hit }) => (
        <p key={day} className="rounded-xl bg-accent-yellow/14 px-3 py-2 text-[13px]" role="status">
          {many ? `${day}: overlaps` : "Overlaps"} with {hit.title} ({at(hit.start)}–{at(hit.end)}). Save anyway if that's right.
        </p>
      ))}
      <div className="flex gap-2">
        {block && (
          <Button
            variant="danger"
            icon={Trash2}
            onClick={() => {
              store.blocks.remove(block.id);
              onDone();
            }}
          >
            Delete
          </Button>
        )}
        <Button type="submit" fullWidth>
          {block ? "Save" : "Add class"}
        </Button>
      </div>
    </form>
  );
}
