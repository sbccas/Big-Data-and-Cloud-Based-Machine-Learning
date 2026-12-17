import path from "node:path";
import { pathToFileURL } from "node:url";
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const lectureBase = process.env.CLOUDML_REPO_ROOT
  ? pathToFileURL(
      path.join(process.env.CLOUDML_REPO_ROOT, "2_Lecture_Notes") + path.sep,
    )
  : "../2_Lecture_Notes";

const lessons = defineCollection({
  loader: glob({
    pattern: "Unit-*/[0-9]*.md",
    base: lectureBase,
  }),
  schema: z.object({
    id: z.string(),
    slug: z.string(),
    unit: z.number().int().min(1).max(4),
    unitTitle: z.string(),
    topicGroup: z.string(),
    title: z.string(),
    subtopics: z.array(z.string()).min(1),
    courseOutcomes: z.array(z.string()).min(1),
    functionsCovered: z.array(z.string()),
    prerequisites: z.array(z.string()),
    objectives: z.array(z.string()).min(1),
    estimatedMinutes: z.number().int().positive(),
    status: z.enum([
      "planned",
      "in_development",
      "implemented",
      "technically_verified",
      "awaiting_academic_review",
      "faculty_approved",
      "published",
    ]),
    facultyApproved: z.boolean(),
    author: z.string(),
  }),
});

export const collections = { lessons };
