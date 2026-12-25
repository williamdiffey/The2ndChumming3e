// SR3ERulesReference — launches the standalone rules-reference web page (rules-reference/index.html)
// in a Foundry window. The page is a self-contained static app (its own fetches/localStorage are
// scoped to the iframe), so this wrapper only needs to host it.
export class SR3ERulesReference extends foundry.applications.api.ApplicationV2 {

  static DEFAULT_OPTIONS = {
    id:      'sr3e-rules-reference',
    classes: ['sr3e', 'sr3e-rules-reference-app'],
    tag:     'div',
    window:  { title: 'SR3 Rules Reference', resizable: true },
    position:{ width: 1000, height: 760 },
    resizable: true,
  };

  static instance = null;

  // Bring an already-open window to front instead of re-rendering: re-rendering would replace
  // the iframe and reload the page, losing whatever the player was searching/browsing.
  static open() {
    if (SR3ERulesReference.instance?.rendered) {
      SR3ERulesReference.instance.bringToFront();
      return SR3ERulesReference.instance;
    }
    SR3ERulesReference.instance = new SR3ERulesReference();
    SR3ERulesReference.instance.render(true);
    return SR3ERulesReference.instance;
  }

  // Foundry serves .html files from a package folder as text/plain (v14), so pointing the iframe
  // at index.html shows its source code. Fetch the page, add a <base> pointing at its folder (so
  // its scripts, styles and data fetches still resolve) and load it from an HTML blob instead.
  // The <base> would also send the page's in-page links ("#rigging") to the raw index.html, which
  // shows blank: a capture-phase click handler keeps them as hash changes in the blob document.
  static HASH_LINKS = `<script>document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    location.hash = a.getAttribute('href').slice(1);
  }, true);</script>`;
  static PAGE_DIR = 'systems/The2ndChumming3e/rules-reference/';
  static _blobUrl = null;

  static async _pageUrl() {
    if (SR3ERulesReference._blobUrl) return SR3ERulesReference._blobUrl;
    const dir  = new URL(foundry.utils.getRoute(SR3ERulesReference.PAGE_DIR), window.location.href).href.replace(/\/?$/, '/');
    const html = await (await fetch(dir + 'index.html')).text();
    const withBase = html.replace(/<head([^>]*)>/i, `<head$1><base href="${dir}">${SR3ERulesReference.HASH_LINKS}`);
    SR3ERulesReference._blobUrl = URL.createObjectURL(new Blob([withBase], { type: 'text/html' }));
    return SR3ERulesReference._blobUrl;
  }

  async _renderHTML(_ctx, _opts) {
    const div = document.createElement('div');
    div.style.cssText = 'flex:1;min-height:0;display:flex;flex-direction:column;';
    div.innerHTML = `<iframe src="${await SR3ERulesReference._pageUrl()}"
      style="flex:1;min-height:0;border:0;width:100%;height:100%;background:#fff;"
      title="Shadowrun 3e reference"></iframe>`;
    return div;
  }

  _replaceHTML(result, content, _opts) {
    content.replaceChildren(result);
  }
}
