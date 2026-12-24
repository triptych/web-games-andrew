// Change a piece of the page to match new HTML, touching only what differs. The buttons stay the same elements,
// so a finger that is halfway through a press, or the keyboard focus, never loses its button to a redraw.
const tpl = document.createElement('template');
export function morph(el, html) {
    if (el._html === html) return;
    el._html = html; tpl.innerHTML = html; kids(el, tpl.content);
}
function kids(a, b) {
    let x = a.firstChild, y = b.firstChild;
    while (y) {
        const next = y.nextSibling;
        if (!x) a.appendChild(y);
        else if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName || (x.dataset?.k !== y.dataset?.k)) { a.replaceChild(y, x); x = y.nextSibling; } else { node(x, y); x = x.nextSibling; }
        y = next;
    }
    while (x) { const n = x.nextSibling; a.removeChild(x); x = n; }
}
function node(x, y) {
    if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; return; }
    if ('keep' in x.dataset) return;                 // a canvas or a game board that looks after itself
    for (const { name, value } of [...y.attributes]) if (x.getAttribute(name) !== value) x.setAttribute(name, value);
    for (const { name } of [...x.attributes]) if (!y.hasAttribute(name)) x.removeAttribute(name);
    kids(x, y);
}
