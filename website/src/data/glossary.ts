import glossaryData from "./glossary.json";

export interface GlossaryEntry {
  term: string;
  unit: number;
  subtopicId: string;
  definition: string;
  example?: string;
}

export const GLOSSARY_ENTRIES: GlossaryEntry[] =
  glossaryData as GlossaryEntry[];
