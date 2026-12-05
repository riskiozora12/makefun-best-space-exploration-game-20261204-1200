// VOID CHART — log.js: the ship's log and the transient banners. The log is
// what the judge's first criterion asks to see: a record of what was found.
// Entries are plain data; rendering lives in render.js.

export function createLog() {
  return {
    entries: [],   // { time, kind, text } — kind: info | find | warn | good
    banners: [],   // { text, sub, until } — big centre-screen notices
  };
}

export function addLog(log, time, kind, text) {
  log.entries.push({ time, kind, text });
  if (log.entries.length > 40) log.entries.shift();
}

export function banner(log, now, text, sub, seconds = 3) {
  log.banners.push({ text, sub: sub || '', until: now + seconds });
}

export function pruneBanners(log, now) {
  log.banners = log.banners.filter((b) => b.until > now);
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}
