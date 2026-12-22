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

  async _renderHTML(_ctx, _opts) {
    const div = document.createElement('div');
    div.style.cssText = 'flex:1;min-height:0;display:flex;flex-direction:column;';
    div.innerHTML = `<iframe src="systems/The2ndChumming3e/rules-reference/index.html"
      style="flex:1;min-height:0;border:0;width:100%;height:100%;background:#fff;"
      title="Shadowrun 3e reference"></iframe>`;
    return div;
  }

  _replaceHTML(result, content, _opts) {
    content.replaceChildren(result);
  }
}
