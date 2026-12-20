CREATE TABLE jobalign_keywords (keyword TEXT PRIMARY KEY, type TEXT NOT NULL);
CREATE TABLE jobalign_variants (keyword TEXT REFERENCES jobalign_keywords, variant TEXT, PRIMARY KEY (keyword, variant));
CREATE TABLE jobalign_jobs (code TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE jobalign_titles (code TEXT REFERENCES jobalign_jobs, title TEXT, PRIMARY KEY (code, title));
CREATE TABLE jobalign_job_keywords (code TEXT REFERENCES jobalign_jobs, keyword TEXT REFERENCES jobalign_keywords, core BOOLEAN NOT NULL, PRIMARY KEY (code, keyword));
CREATE TABLE esco (label TEXT PRIMARY KEY);
CREATE TABLE esco_variants (label TEXT REFERENCES esco, variant TEXT, PRIMARY KEY (label, variant));

COPY jobalign_keywords FROM 'skills/jobalign-keywords.tsv' (DELIMITER '\t', HEADER, SKIP 1);
COPY jobalign_variants FROM 'skills/jobalign-variants.tsv' (DELIMITER '\t', HEADER, SKIP 1);
COPY jobalign_jobs FROM 'skills/jobalign-jobs.tsv' (DELIMITER '\t', HEADER, SKIP 1);
COPY jobalign_titles FROM 'skills/jobalign-titles.tsv' (DELIMITER '\t', HEADER, SKIP 1);
COPY jobalign_job_keywords FROM 'skills/jobalign-job-keywords.tsv' (DELIMITER '\t', HEADER, SKIP 1);
COPY esco FROM 'skills/esco.tsv' (DELIMITER '\t', HEADER, SKIP 1);
COPY esco_variants FROM 'skills/esco-variants.tsv' (DELIMITER '\t', HEADER, SKIP 1);
