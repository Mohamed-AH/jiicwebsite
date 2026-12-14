import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

/** Long-lived pages. Editors change these in Sveltia CMS at /admin; each save is a commit. */
const section = z.object({
  heading: z.string(),
  heading_ml: z.string().optional(),
  intro_ml: z.string().optional(),
  points_ml: z.array(z.string()).default([]),
  /** English versions for the English pages; without them, English pages show the Malayalam. */
  intro: z.string().optional(),
  points: z.array(z.string()).default([]),
  facts: z.array(z.object({ label: z.string(), value: z.string(), label_ml: z.string().optional(), value_ml: z.string().optional() })).default([]),
});

const programmes = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/programmes" }),
  schema: z.object({
    title: z.string(),
    title_ml: z.string(),
    summary: z.string(),
    summary_ml: z.string().optional(),
    order: z.number(),
    icon: z.string().default("book"),
    applying_for: z.array(z.string()).default([]),
    hidden: z.boolean().optional(),
    sections: z.array(section).default([]),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/pages" }),
  schema: z.object({
    title: z.string(),
    title_ml: z.string().optional(),
    lede: z.string().optional(),
    lede_ml: z.string().optional(),
    sections: z.array(z.object({ id: z.string(), heading: z.string(), heading_ml: z.string().optional(), paragraphs_ml: z.array(z.string()), paragraphs: z.array(z.string()).default([]) })).default([]),
  }),
});

export const collections = { programmes, pages };
