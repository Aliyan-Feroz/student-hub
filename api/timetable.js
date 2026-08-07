// api/timetable.js
//
// GET /api/timetable
//
// Frontend contract: this is the ONLY endpoint the frontend ever
// calls. It never sees a spreadsheet ID or a sheet name.

const { getSheetsClient } = require('../lib/sheetsClient');
const { getActiveConfig } = require('../lib/activeConfig');
const { parseTabToRecords } = require('../lib/parseTimetable');
const { parseCellText } = require('../lib/parseCellText');

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

// NOTE: this cache lives in the serverless function's memory, so it
// only helps within a warm instance — a cold start starts empty.
// That's fine for cutting down request volume under normal traffic,
// but if you need a guaranteed shared cache across instances, swap
// this for Vercel KV or Edge Config later without changing anything
// below this block.
let cache = { data: null, expiresAt: 0 };

async function fetchAllTabs(sheets, spreadsheetId) {
  // Discover tab names dynamically instead of hardcoding day names —
  // if a tab is renamed or a new one is added, this picks it up with
  // no code change.
  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const tabNames = meta.data.sheets.map((s) => s.properties.title);

  const { data } = await sheets.spreadsheets.values.batchGet({
    spreadsheetId,
    ranges: tabNames.map((name) => `${name}!A1:Z200`),
  });

  return tabNames.map((name, i) => ({
    name,
    rows: data.valueRanges[i].values || [],
  }));
}

async function buildTimetable() {
  const { spreadsheetId, semester } = await getActiveConfig();
  const sheets = getSheetsClient();

  const tabs = await fetchAllTabs(sheets, spreadsheetId);

  const records = tabs.flatMap(({ name, rows }) =>
    parseTabToRecords(rows, name)
  );

  // Second pass: split each record's raw text into structured fields.
  const enriched = records.map((r) => {
    const parsed = parseCellText(r.raw);
    return {
      ...r,
      course: parsed.course,
      code: parsed.code,
      sections: parsed.sections,
      teacher: parsed.teacher,
      room: parsed.roomOverride || r.room,
    };
  });

  return { semester, generatedAt: new Date().toISOString(), classes: enriched };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const now = Date.now();
    if (cache.data && cache.expiresAt > now) {
      res.setHeader('X-Cache', 'HIT');
      res.status(200).json(cache.data);
      return;
    }

    const timetable = await buildTimetable();
    cache = { data: timetable, expiresAt: now + CACHE_TTL_MS };

    res.setHeader('X-Cache', 'MISS');
    res.status(200).json(timetable);
  } catch (err) {
    console.error('Failed to build timetable:', err);
    res.status(500).json({ error: 'Failed to fetch timetable data' });
  }
};
