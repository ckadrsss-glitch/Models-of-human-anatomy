// Which Steiner timeline is rendered: ?part=s (standalone film, default) | 1 | 2 in the browser, PART=… in node tools.
export const PART = typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('part') || 's') : ((typeof process !== 'undefined' && process.env.PART) || 's');
export const MOD = await import(`./p${PART}/timeline.js`);
