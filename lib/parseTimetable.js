// lib/parseTimetable.js
//
// Converts one day-tab's raw grid (array of arrays of cell strings, as
// returned by the Sheets API) into flat timetable records.
//
// The sheet is NOT a clean table — it's a stateful visual grid:
//   [department header row]
//   [time-slot header row]
//   [room row] [room row] [room row] ...
//   [department header row]
//   ...repeat...
//
// So we walk rows top to bottom, tracking "what block are we in"
// and "what do these columns mean right now", and only emit a
// record when a cell actually has class text in it.

const TIME_RANGE_RE = /^\s*\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}\s*$/;

function isBlank(cell) {
  return !cell || !String(cell).trim();
}

function rowIsBlank(row) {
  return !row || row.every(isBlank);
}

// A time-header row: first cell mentions "Room", and at least one
// other cell looks like "08:30-09:30".
function isTimeHeaderRow(row) {
  const first = (row[0] || '').toLowerCase();
  if (!first.includes('room')) return false;
  return row.slice(1).some((c) => TIME_RANGE_RE.test(c || ''));
}

// A department/day header row: exactly one non-empty cell, and it's
// in column A. (e.g. "PHARM-D Monday", "CS & IT - Monday")
function isDepartmentHeaderRow(row) {
  if (isBlank(row[0])) return false;
  return row.slice(1).every(isBlank);
}

// Strip a trailing day name off a header if present, so department
// names are clean even though day now comes from the tab, not the
// header text (kept for informational/debug purposes only).
function stripTrailingDay(text) {
  return text.replace(/[-–]?\s*(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s*$/i, '').trim();
}

/**
 * @param {string[][]} rows   - raw grid values for one tab
 * @param {string} dayName    - the tab name, e.g. "Monday"
 * @returns {object[]}        - flat records, one per occupied cell
 */
function parseTabToRecords(rows, dayName) {
  const records = [];

  let currentDepartment = null;
  let columnTimeMap = null; // { 1: "08:30-09:30", 2: "09:30-10:30", ... }
  let lastRoomLabel = null; // for continuation rows where col A is blank

  for (const row of rows) {
    if (rowIsBlank(row)) continue;

    if (isDepartmentHeaderRow(row)) {
      currentDepartment = stripTrailingDay(String(row[0]).trim());
      columnTimeMap = null;
      lastRoomLabel = null;
      continue;
    }

    if (isTimeHeaderRow(row)) {
      columnTimeMap = {};
      row.forEach((cell, idx) => {
        if (idx === 0) return;
        if (TIME_RANGE_RE.test(cell || '')) {
          columnTimeMap[idx] = cell.trim();
        }
      });
      continue;
    }

    // Room / data row — only meaningful once we've seen both a
    // department header and a time-header row for this block.
    if (!columnTimeMap) continue;

    const roomLabel = !isBlank(row[0]) ? String(row[0]).trim() : lastRoomLabel;
    lastRoomLabel = roomLabel;

    for (const [idxStr, timeRange] of Object.entries(columnTimeMap)) {
      const idx = Number(idxStr);
      const cellText = row[idx];
      if (isBlank(cellText)) continue; // empty slot = no class

      const [start, end] = timeRange.split('-').map((s) => s.trim());

      records.push({
        department: currentDepartment,
        day: dayName,
        room: roomLabel || null,
        start,
        end,
        raw: String(cellText).trim(),
      });
    }
  }

  return records;
}

module.exports = { parseTabToRecords };
