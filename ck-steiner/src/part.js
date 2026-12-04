// Which Steiner part is rendered: ?part=1|2 in the browser, PART=1|2 in node tools.
export const PART = typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('part') || '1') : ((typeof process !== 'undefined' && process.env.PART) || '1');
export const MOD = await import(`./p${PART}/timeline.js`);
