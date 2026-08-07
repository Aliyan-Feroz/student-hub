// lib/parseCellText.js
//
// Second-pass parser: takes the "raw" free-text from one timetable
// cell (e.g. "Programming Fundamentals (CS02115)   BSCS-2A / BSMTS-IV
// Ms. Adeeba Aslam (20624)") and pulls out structured fields.
//
// This is inherently heuristic — the source text isn't consistently
// formatted. Treat this as a best-effort layer on top of `raw`, not
// a guaranteed-accurate parse. Keep `raw` in the output always so
// the frontend has a fallback to display verbatim if a field comes
// back null.

const CODE_RE = /\(?\b([A-Z]{2,6}[-\s]?\d{2,6}(?:\|\d{2})?)\)?/;
// Sections can end in a digit+letter (2A) or a roman numeral (IV) —
// e.g. "BSCS-2A", "BSMTS-IV". Matches each token in a "/"-joined list.
const SECTION_TOKEN_RE = /BS[A-Z]{2,5}-?(?:\d+[A-Z]?|[IVXLC]+)/;
const SECTION_RE = new RegExp(
  `\\b(${SECTION_TOKEN_RE.source}(?:\\s*\\/\\s*${SECTION_TOKEN_RE.source})*)\\b`
);
const ROOM_RE = /Room\s*#?\s*(\d+[A-Za-z]?)/i;
// "Sir" / "Madam" are common titles in this dataset alongside the
// more standard Mr./Ms./Mrs./Dr./Miss.
const TEACHER_HINT_RE = /\b(Mr\.|Ms\.|Mrs\.|Dr\.|Miss\.?|Sir|Madam)\s?[A-Za-z.\-'’ ]+/;

function parseCellText(raw) {
  if (!raw) {
    return { course: null, code: null, sections: [], teacher: null, roomOverride: null };
  }

  const text = raw;

  const roomMatch = text.match(ROOM_RE);
  const roomOverride = roomMatch ? roomMatch[1] : null;
  // Strip the whole "Room 403" phrase out before teacher-matching,
  // so it can't get swept into a greedy teacher-name match.
  const textWithoutRoom = roomMatch
    ? text.slice(0, roomMatch.index) + text.slice(roomMatch.index + roomMatch[0].length)
    : text;

  const codeMatch = text.match(CODE_RE);
  const code = codeMatch ? codeMatch[1].replace(/\s+/g, '') : null;

  const sectionMatch = text.match(SECTION_RE);
  const sections = sectionMatch
    ? sectionMatch[1].split('/').map((s) => s.trim())
    : [];

  const teacherMatch = textWithoutRoom.match(TEACHER_HINT_RE);
  const teacher = teacherMatch ? teacherMatch[0].trim() : null;

  // Course name: everything before the first matched code/section/
  // teacher token, whichever comes first in the string.
  const cutPoints = [codeMatch, sectionMatch, teacherMatch]
    .filter(Boolean)
    .map((m) => m.index)
    .sort((a, b) => a - b);
  const course = cutPoints.length
    ? text.slice(0, cutPoints[0]).trim().replace(/[-–,]+$/, '').trim()
    : text.trim();

  return {
    course: course || null,
    code,
    sections,
    teacher,
    roomOverride,
  };
}

module.exports = { parseCellText };
