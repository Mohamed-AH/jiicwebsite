-- The paper is the credit on a press story; the paper's own byline only repeated its name.
UPDATE news SET author = NULL WHERE kind = 'press' AND updated_by = 'press-fill:done';
