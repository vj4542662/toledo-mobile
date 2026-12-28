/* The service worker of the extension: the part that keeps it up to date, and everything else. If that last part would not
   start after an update, the first one is still there to fetch a better version. */
importScripts('up.js');
try { importScripts('main.js'); } catch (e) { console.error('Toledo Desktop', e); }
