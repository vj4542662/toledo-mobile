/* A file of a course. Blackboard passes the request on to the place where the file is kept, and that place only answers a page
   when no cookies go along ("same-origin": ours stay at the first stop, where they are needed). A few files are kept at
   Blackboard itself; there it is the other way around. */
export async function openFile(url) {
  let err;
  for (const credentials of ['same-origin', 'include']) {
    try { const r = await fetch(url, { credentials }); if (r.ok && !(/text\/html/.test(r.headers.get('content-type') || '') && !/\.html?($|\?)/i.test(url))) return r; err = new Error('HTTP ' + r.status); } catch (e) { err = e; }
  }
  throw err;
}
