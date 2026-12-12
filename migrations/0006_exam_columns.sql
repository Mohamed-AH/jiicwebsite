-- Remembers how each exam's spreadsheet columns were matched, so a corrected sheet uploads in one step.
ALTER TABLE exams ADD COLUMN column_map TEXT;
