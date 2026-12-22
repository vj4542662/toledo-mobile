/* KU Loket inside our own frame: its blue bar goes, because our page already says where you are. In a tab of its own nothing changes. */
const from = [...(location.ancestorOrigins || [])];
if (window.top !== window && from[from.length - 1] === 'https://toledo.kuleuven.be') {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync('#systemInfo-shellArea,#header-shellArea,#subHeader-shellArea{display:none!important}');
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}
