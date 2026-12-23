/* KU Loket inside our own frame: its blue bar goes, because our page already says where you are. In a tab of its own nothing changes. */
// "Bad Request": too many leftover sign-in cookies (see tidy in sw.js). They go, and the page is loaded again, once.
addEventListener('DOMContentLoaded', () => {
  if (!/^400\b|bad request/i.test(document.title || ((document.body && document.body.innerText) || '').trim().slice(0, 40)) || sessionStorage.getItem('tmx-400')) return;
  sessionStorage.setItem('tmx-400', '1');
  chrome.runtime.sendMessage({ op: 'tidy', all: true }).then((r) => { if (r && r.n) location.reload(); }, () => {});
});
const from = [...(location.ancestorOrigins || [])];
if (window.top !== window && from[from.length - 1] === 'https://toledo.kuleuven.be') {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync('#systemInfo-shellArea,#header-shellArea,#subHeader-shellArea{display:none!important}');
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}
