-- Index per department (README «Индекс и дельта подразделения»). NULL department = company.
ALTER TABLE index_snapshot ADD COLUMN department TEXT;
CREATE INDEX index_snapshot_department_ts ON index_snapshot (department, ts);
