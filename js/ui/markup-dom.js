// Turns the whitelisted tree from ../markup.js into elements, one createElement at a time.
export function toNodes(tree) {
  return tree.map((n) => {
    if (typeof n === 'string') return document.createTextNode(n);
    const node = document.createElement(n.tag);
    for (const [k, v] of Object.entries(n.attrs)) node.setAttribute(k, v);
    if (n.tag === 'input' && 'value' in n.attrs) node.value = n.attrs.value;
    node.append(...toNodes(n.children));
    return node;
  });
}
