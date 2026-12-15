// A whitelist reader for the dashboard's own markup strings. Pure: returns a plain tree.
// The renderers escape data with esc(); this is the second wall. Only the tags and attributes
// below survive - no script, no event handler, no style sheet, no link that runs code - so a
// spreadsheet cell that slipped past esc() still comes out as text, never as code.
// ponytail: a small tokenizer, not a full HTML parser; it handles what the renderers write.

const TAGS = new Set(['b', 'i', 'em', 'strong', 'small', 'span', 'div', 'p', 'br', 'ul', 'ol', 'li', 'table', 'thead',
  'tbody', 'tr', 'th', 'td', 'h2', 'h3', 'h4', 'mark', 'button', 'input', 'a', 'sup', 'sub', 'label', 'details', 'summary']);
const VOID = new Set(['br', 'input']);
const ATTRS = new Set(['class', 'style', 'title', 'colspan', 'rowspan', 'type', 'value', 'checked', 'disabled', 'placeholder', 'href']);
const INPUT_TYPES = new Set(['date', 'checkbox', 'number', 'text', 'search']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

export function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; }
    return ENT[e.toLowerCase()] ?? m;
  });
}

function attrsOf(tag, raw) {
  const out = {};
  for (const m of raw.matchAll(/([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
    const name = m[1].toLowerCase(), value = decode(m[2] ?? m[3] ?? m[4] ?? '');
    if (name.startsWith('data-') ? /^data-[a-z][\w-]*$/.test(name) : ATTRS.has(name)) {
      if (name === 'href' && value !== '#') continue;               // only in-page links
      if (name === 'type' && tag === 'input' && !INPUT_TYPES.has(value)) continue;
      if (name === 'style' && /url\s*\(|expression|@import/i.test(value)) continue;
      out[name] = value;
    }
  }
  return out;
}

/** Parse a markup string into [string | {tag, attrs, children}]. Unknown tags drop; their text stays. */
export function parseMarkup(str) {
  const root = { tag: '#root', children: [] }, stack = [root];
  const top = () => stack[stack.length - 1];
  const text = (t) => { if (t) top().children.push(decode(t)); };
  const re = /<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  let last = 0, m;
  while ((m = re.exec(str))) {
    text(str.slice(last, m.index)); last = re.lastIndex;
    const tag = m[2].toLowerCase();
    if (!TAGS.has(tag)) continue;
    if (m[1]) {                                                      // closing tag: pop to its opener
      const i = stack.map((n) => n.tag).lastIndexOf(tag);
      if (i > 0) stack.length = i;
      continue;
    }
    const node = { tag, attrs: attrsOf(tag, m[3]), children: [] };
    top().children.push(node);
    if (!VOID.has(tag) && !/\/\s*$/.test(m[3])) stack.push(node);
  }
  text(str.slice(last));
  return root.children;
}
