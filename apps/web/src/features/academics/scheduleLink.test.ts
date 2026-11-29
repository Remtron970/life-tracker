import { beforeEach, describe, expect, it } from "vitest";
import { store } from "../../lib/store/schema";
import type { ScheduleBlock } from "../schedule/blockSchedule";
import { findOrCreateCourse, linkScheduleClasses, unlinkedScheduleClasses } from "./useAcademics";

const block = (dayTypeId: string, title: string, courseId: string | null = null) =>
  store.blocks.put({ dayTypeId, courseId, title, room: "", teacher: "", start: "08:00", end: "09:00" } as ScheduleBlock);

describe("schedule classes ↔ Academics", () => {
  beforeEach(() => {
    store.blocks.list().forEach((b) => store.blocks.remove(b.id));
    store.courses.list().forEach((c) => store.courses.remove(c.id));
  });

  it("lists each unlinked class once, whatever the day or capitalisation", () => {
    block("all", "Biology");
    block("a", "biology ");
    block("a", "Lunch");
    const linked = findOrCreateCourse("English");
    block("b", "English", linked.id);
    expect(unlinkedScheduleClasses(store.blocks.list())).toEqual(["Biology", "Lunch"]);
  });

  it("reuses a class with the same name instead of making a duplicate", () => {
    const a = findOrCreateCourse("Chemistry");
    const b = findOrCreateCourse("  chemistry");
    expect(b.id).toBe(a.id);
    expect(store.courses.list()).toHaveLength(1);
  });

  it("adds picked classes once and links every day's block to them", () => {
    block("all", "Biology");
    block("a", "Biology");
    block("a", "Lunch");
    expect(linkScheduleClasses(["Biology"])).toBe(2);
    const courses = store.courses.list();
    expect(courses.map((c) => c.name)).toEqual(["Biology"]);
    const bio = store.blocks.list().filter((b) => b.title === "Biology");
    expect(bio.every((b) => b.courseId === courses[0].id)).toBe(true);
    expect(store.blocks.list().find((b) => b.title === "Lunch")?.courseId).toBeNull();
    expect(courses[0]).toMatchObject({ credits: 1, level: "regular", gradingMode: "points", archived: false });
  });
});
