/*
 * Ishmin cockpit runtime  -  renders a cockpit template and exposes a control API.
 * No dependencies. Works offline in an Android WebView (file:///android_asset/...).
 *
 * Control from Android (Kotlin):
 *   webView.evaluateJavascript("Cockpit.set({gear:'D', speed:48, battery:70})", null)
 *
 * Every prop:  dark (bool), console ('Battery'|'Energy'|'Media'), gear ('P'|'N'|'D'|'R'),
 *              speed (0-120), battery (0-100), belt (bool), indicator ('Off'|'Left'|'Right'|'Hazard'),
 *              highBeam (bool), bulbCheck (bool)
 */
(function () {
  'use strict';

  // Base class the template logic extends (same shape as in the design tool).
  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(s) { Object.assign(this.state, s); if (window.Cockpit) window.Cockpit.render(); }
    forceUpdate() { if (window.Cockpit) window.Cockpit.render(); }
  }
  window.DCLogic = DCLogic;
  window.__components = window.__components || {};   // name -> { logic: class, template: <template>, defaults: {} }

  const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  const WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;

  function resolve(expr, scope) {
    expr = expr.trim();
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
    if (/^'.*'$|^".*"$/.test(expr)) return expr.slice(1, -1);
    let v = scope;
    for (const part of expr.split('.')) {
      if (v == null) return undefined;
      v = v[part];
    }
    return v;
  }
  const interp = (str, scope) => str.replace(HOLE, (_, e) => { const v = resolve(e, scope); return v == null ? '' : String(v); });
  const PFX = 'data-dc-';
  const attr = (el, n) => el.hasAttribute(PFX + n) ? el.getAttribute(PFX + n) : el.getAttribute(n);
  const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

  function renderComponent(name, props) {
    const comp = window.__components[name];
    if (!comp) throw new Error('Unknown cockpit component: ' + name);
    const full = Object.assign({}, comp.defaults, props);
    const logic = new comp.logic(full);
    const vals = logic.renderVals();
    const frag = comp.template.content.cloneNode(true);
    renderChildren(frag, vals);
    return frag;
  }

  function renderChildren(parent, scope) {
    for (const node of Array.from(parent.childNodes)) renderNode(node, scope);
  }

  function renderNode(node, scope) {
    if (node.nodeType === 3) {                       // text
      if (node.nodeValue.indexOf('{{') !== -1) node.nodeValue = interp(node.nodeValue, scope);
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = node.localName;

    if (tag === 'sc-for') {
      const list = resolve((attr(node, 'list') || '').replace(WHOLE, '$1'), scope) || [];
      const as = node.getAttribute('as') || 'item';
      const out = document.createDocumentFragment();
      list.forEach((item, i) => {
        const piece = document.createDocumentFragment();
        for (const ch of Array.from(node.childNodes)) piece.appendChild(ch.cloneNode(true));
        const inner = Object.assign(Object.create(scope), { [as]: item, $index: i });
        renderChildren(piece, inner);
        out.appendChild(piece);
      });
      node.replaceWith(out);
      return;
    }
    if (tag === 'sc-if') {
      const v = resolve((attr(node, 'value') || '').replace(WHOLE, '$1'), scope);
      if (v) {
        const piece = document.createDocumentFragment();
        while (node.firstChild) piece.appendChild(node.firstChild);
        renderChildren(piece, scope);
        node.replaceWith(piece);
      } else node.remove();
      return;
    }
    if (tag === 'dc-import') {
      const props = {};
      for (const a of Array.from(node.attributes)) {
        const n = a.name.indexOf(PFX) === 0 ? a.name.slice(PFX.length) : a.name;
        if (n === 'name' || n.indexOf('hint-') === 0) continue;
        const m = a.value.match(WHOLE);
        props[camel(n)] = m ? resolve(m[1], scope) : interp(a.value, scope);
      }
      node.replaceWith(renderComponent(node.getAttribute('name'), props));
      return;
    }
    for (const a of Array.from(node.attributes)) {
      if (a.name.indexOf(PFX) === 0) {
        node.setAttribute(a.name.slice(PFX.length), interp(a.value, scope));
        node.removeAttribute(a.name);
      } else if (a.value.indexOf('{{') !== -1) node.setAttribute(a.name, interp(a.value, scope));
    }
    renderChildren(node, scope);
  }

  // Scale the fixed 1280x480 design to fill whatever screen the WebView has.
  function fit(stage) {
    const s = Math.min(window.innerWidth / 1280, window.innerHeight / 480);
    stage.style.transform = 'scale(' + s + ')';
    stage.style.left = Math.round((window.innerWidth - 1280 * s) / 2) + 'px';
    stage.style.top = Math.round((window.innerHeight - 480 * s) / 2) + 'px';
  }

  window.Cockpit = {
    props: {},
    root: null,
    /** Mount the named template into #stage. Called by each template page. */
    mount(name) {
      this.root = name;
      this.props = Object.assign({}, window.__components[name].defaults);
      const stage = document.getElementById('stage');
      window.addEventListener('resize', () => fit(stage));
      fit(stage);
      this.render();
      // Also accept postMessage({cockpit:{...}}) for WebMessage-based bridges.
      window.addEventListener('message', (e) => { if (e.data && e.data.cockpit) this.set(e.data.cockpit); });
      if (window.AndroidCockpit && window.AndroidCockpit.onReady) window.AndroidCockpit.onReady(name);
    },
    /** Change any props and redraw, e.g. Cockpit.set({gear:'D', speed:62}) */
    set(changes) {
      if (typeof changes === 'string') changes = JSON.parse(changes);
      Object.assign(this.props, changes);
      this.render();
      return this.props;
    },
    get() { return Object.assign({}, this.props); },
    render() {
      if (!this.root) return;
      const stage = document.getElementById('stage');
      stage.replaceChildren(renderComponent(this.root, this.props));
    }
  };
})();
