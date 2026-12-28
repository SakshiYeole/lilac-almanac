/* Loaded before Firebase: keeps a copy of everything that is sent to the sign-in server. */
export const sent = [], realFetch = globalThis.fetch;
globalThis.fetch = (u, o) => { sent.push(String(u) + ' ' + ((o && o.body) || '')); return realFetch(u, o); };
