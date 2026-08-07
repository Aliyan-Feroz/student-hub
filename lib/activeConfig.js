// lib/activeConfig.js
//
// Resolves which spreadsheet is "active" right now, so nothing in the
// parser or API route ever hardcodes a spreadsheet ID.
//
// Swap the body of getActiveConfig() for a real lookup later
// (a small "config" Google Sheet, Vercel KV, Edge Config, etc.)
// without touching anything else in the codebase.

async function getActiveConfig() {
  // TODO: replace with a real config source. For now this reads
  // from env vars so you can change semesters by editing Vercel
  // env vars only — no redeploy of parsing logic required.
  const spreadsheetId = process.env.ACTIVE_SPREADSHEET_ID;
  const semester = process.env.ACTIVE_SEMESTER || 'unknown';

  if (!spreadsheetId) {
    throw new Error('ACTIVE_SPREADSHEET_ID is not configured.');
  }

  return { semester, spreadsheetId };
}

module.exports = { getActiveConfig };
