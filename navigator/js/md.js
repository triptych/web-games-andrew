/**
 * A small Markdown renderer for the repo's docs, READMEs and changelog:
 * headings, paragraphs, nested lists, task boxes, fenced code, blockquotes,
 * tables, rules, links, pictures, bold, italic, strike and inline code.
 * Raw HTML in the source is shown as text, never run.
 *
 * Links and pictures are resolved against the document's folder; `link(path)`
 * decides what a repo path becomes (the Navigator opens files it knows in its
 * preview), and `asset(path)` gives the URL to load a picture from.
 */

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function slug(text) {
    return text.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '')
        .replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s+/g, '-');
}

/** Join a relative href onto a folder ('' is the repo root); null if it leaves the repo. */
export function resolvePath(dir, href) {
    const parts = href.startsWith('/') ? [] : (dir ? dir.split('/') : []);
    for (const seg of href.replace(/^\/+/, '').split('/')) {
        if (seg === '' || seg === '.') continue;
        if (seg === '..') { if (!parts.length) return null; parts.pop(); } else parts.push(seg);
    }
    return parts.join('/');
}

const EXTERNAL = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

export function renderMarkdown(src, opts = {}) {
    const ctx = {
        dir: opts.dir || '',
        link: opts.link || (() => null),
        asset: opts.asset || ((p) => p),
        ids: new Map(),
    };
    return blocks(src.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n'), ctx);
}

/* ── inline ───────────────────────────────────────────────── */

function inline(text, ctx) {
    const keep = [];
    const stash = (html) => `\u0000${keep.push(html) - 1}\u0000`;

    // code spans first: nothing inside them is Markdown
    text = text.replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g, (_, __, code) => stash(`<code>${esc(code.trim() || code)}</code>`));
    // autolinks <https://…>
    text = text.replace(/<(https?:\/\/[^\s>]+)>/g, (_, url) => stash(anchor(url, esc(url), ctx)));
    text = esc(text);
    // pictures, then links (one level of nested brackets, for [![img](a)](b))
    text = text.replace(/!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\s*\)/g, (_, alt, href, title) => stash(picture(unesc(href), alt, title, ctx)));
    text = text.replace(/\[((?:[^[\]]|\[[^\]]*\])*)\]\(\s*([^)\s]*(?:\([^)\s]*\)[^)\s]*)*)(?:\s+&quot;[^&]*&quot;)?\s*\)/g,
        (_, label, href) => stash(anchor(unesc(href), label, ctx)));
    // bare URLs
    text = text.replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?'"])/g, (_, pre, url) => pre + stash(anchor(unesc(url), url, ctx)));
    // emphasis
    text = text
        .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|[^\w])__(?=\S)([\s\S]*?\S)__(?!\w)/g, '$1<strong>$2</strong>')
        .replace(/(^|[^*\w])\*(?=[^\s*])([^*]*?[^\s*])\*(?!\*)/g, '$1<em>$2</em>')
        .replace(/(^|[^\w])_(?=[^\s_])([^_]*?[^\s_])_(?!\w)/g, '$1<em>$2</em>')
        .replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>')
        .replace(/ {2,}\n/g, '<br>\n')
        .replace(/\\\n/g, '<br>\n')
        .replace(/\\([\\`*_{}[\]()#+\-.!|>~])/g, '$1');
    // stashed pieces can hold other stashed pieces ([![img](a)](b)), so unwind until none are left
    for (let i = 0; i < 3 && text.includes('\u0000'); i++) {
        text = text.replace(/\u0000(\d+)\u0000/g, (_, n) => keep[n]);
    }
    return text;
}

function unesc(s) {
    return s.replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
}

function anchor(href, label, ctx) {
    if (href.startsWith('#')) return `<a href="#" data-anchor="${esc(href.slice(1))}">${label}</a>`;
    if (EXTERNAL.test(href)) {
        return `<a href="${esc(href)}" target="_blank" rel="noopener">${label}</a>`;
    }
    const [pathPart, hash = ''] = href.split('#');
    let path;
    try { path = resolvePath(ctx.dir, decodeURIComponent(pathPart)); } catch { path = resolvePath(ctx.dir, pathPart); }
    if (path === null) return label;
    const to = ctx.link(path, hash);
    if (to) return `<a class="internal" href="${esc(to.href)}"${to.path ? ` data-path="${esc(to.path)}"` : ''}${to.external ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`;
    return label;
}

function picture(href, alt, title, ctx) {
    let url = href;
    if (!EXTERNAL.test(href)) {
        const path = resolvePath(ctx.dir, href.split('#')[0]);
        if (path === null) return esc(alt);
        url = ctx.asset(path);
    } else if (!/^https?:/i.test(href)) return esc(alt);
    return `<img src="${esc(url)}" alt="${alt}"${title ? ` title="${title}"` : ''} loading="lazy">`;
}

/* ── blocks ───────────────────────────────────────────────── */

const RE = {
    fence: /^ {0,3}(`{3,}|~{3,})\s*([\w+#.-]*)/,
    heading: /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/,
    hr: /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/,
    quote: /^ {0,3}>\s?/,
    item: /^( *)([-*+]|\d{1,9}[.)])(\s+|$)/,
    tableSep: /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/,
    setext: /^ {0,3}(=+|-+)\s*$/,
};

function startsBlock(line) {
    return RE.fence.test(line) || RE.heading.test(line) || RE.hr.test(line) || RE.quote.test(line) || RE.item.test(line);
}

function blocks(lines, ctx) {
    let out = '';
    let i = 0;
    while (i < lines.length) {
        const line = lines[i];
        if (!line.trim()) { i++; continue; }

        let m = line.match(RE.fence);
        if (m) {
            const fence = m[1];
            const lang = m[2];
            const body = [];
            i++;
            while (i < lines.length && !lines[i].trimStart().startsWith(fence)) body.push(lines[i++]);
            i++;
            out += `<pre><code${lang ? ` data-lang="${esc(lang)}"` : ''}>${esc(body.join('\n'))}</code></pre>\n`;
            continue;
        }
        if ((m = line.match(RE.heading))) {
            out += heading(m[1].length, m[2], ctx);
            i++;
            continue;
        }
        if (RE.hr.test(line)) { out += '<hr>\n'; i++; continue; }
        if (RE.quote.test(line)) {
            const body = [];
            while (i < lines.length && (RE.quote.test(lines[i]) || (lines[i].trim() && !startsBlock(lines[i]) && body.length))) {
                body.push(lines[i].replace(RE.quote, ''));
                i++;
            }
            out += `<blockquote>${blocks(body, ctx)}</blockquote>\n`;
            continue;
        }
        if (RE.item.test(line)) {
            const r = list(lines, i, ctx);
            out += r.html;
            i = r.next;
            continue;
        }
        if (line.includes('|') && i + 1 < lines.length && RE.tableSep.test(lines[i + 1])) {
            const r = table(lines, i, ctx);
            out += r.html;
            i = r.next;
            continue;
        }
        // paragraph (or setext heading)
        const para = [line];
        i++;
        while (i < lines.length && lines[i].trim() && !startsBlock(lines[i]) &&
            !(lines[i].includes('|') && i + 1 < lines.length && RE.tableSep.test(lines[i + 1]))) {
            if (RE.setext.test(lines[i]) && para.length) break;
            para.push(lines[i]);
            i++;
        }
        if (i < lines.length && RE.setext.test(lines[i]) && lines[i].trim()[0] === '=' ) {
            out += heading(1, para.join(' '), ctx);
            i++;
            continue;
        }
        if (i < lines.length && /^ {0,3}-{2,}\s*$/.test(lines[i]) && para.length) {
            out += heading(2, para.join(' '), ctx);
            i++;
            continue;
        }
        out += `<p>${inline(para.map((l) => l.replace(/^ +/, '')).join('\n'), ctx)}</p>\n`;
    }
    return out;
}

function heading(level, text, ctx) {
    const html = inline(text, ctx);
    let id = slug(html) || 'section';
    const n = ctx.ids.get(id) || 0;
    ctx.ids.set(id, n + 1);
    if (n) id += `-${n}`;
    return `<h${level} id="md-${esc(id)}">${html}</h${level}>\n`;
}

function list(lines, start, ctx) {
    const first = lines[start].match(RE.item);
    const indent = first[1].length;
    const ordered = /\d/.test(first[2]);
    const startNum = ordered ? parseInt(first[2], 10) : 1;
    const items = [];
    let loose = false;
    let i = start;

    while (i < lines.length) {
        const m = lines[i].match(RE.item);
        if (!m || m[1].length < indent || m[1].length > indent + 1 || /\d/.test(m[2]) !== ordered) break;
        const contentIndent = m[1].length + m[2].length + Math.max(1, Math.min(m[3].length, 4));
        const body = [lines[i].slice(Math.min(lines[i].length, m[0].length))];
        i++;
        let sawBlank = false;
        while (i < lines.length) {
            const l = lines[i];
            if (!l.trim()) {
                // a blank line stays in the item only if indented content follows it
                let j = i + 1;
                while (j < lines.length && !lines[j].trim()) j++;
                if (j < lines.length && leading(lines[j]) >= contentIndent) {
                    for (; i < j; i++) body.push('');
                    sawBlank = true;
                    continue;
                }
                const nm = j < lines.length ? lines[j].match(RE.item) : null;
                if (nm && nm[1].length >= indent && nm[1].length <= indent + 1 && /\d/.test(nm[2]) === ordered) loose = true;
                break;
            }
            const lead = leading(l);
            if (lead >= contentIndent || (lead > indent && RE.item.test(l))) {
                body.push(l.slice(Math.min(lead, contentIndent)));
                i++;
                continue;
            }
            if (RE.item.test(l) && lead <= indent + 1) break;
            // lazy continuation of the item's paragraph
            if (!sawBlank && !startsBlock(l) && body[body.length - 1].trim()) {
                body.push(l.trim());
                i++;
                continue;
            }
            break;
        }
        if (sawBlank) loose = true;
        items.push(body);
        while (i < lines.length && !lines[i].trim()) {
            let j = i;
            while (j < lines.length && !lines[j].trim()) j++;
            const nm = j < lines.length ? lines[j].match(RE.item) : null;
            if (nm && nm[1].length >= indent && nm[1].length <= indent + 1 && /\d/.test(nm[2]) === ordered) { loose = true; i = j; }
            break;
        }
    }

    const tag = ordered ? 'ol' : 'ul';
    let html = `<${tag}${ordered && startNum !== 1 ? ` start="${startNum}"` : ''}>`;
    for (const body of items) {
        let check = '';
        const t = body[0].match(/^\[([ xX])\]\s+/);
        if (t) {
            check = `<input type="checkbox" disabled${t[1] !== ' ' ? ' checked' : ''}> `;
            body[0] = body[0].slice(t[0].length);
        }
        let inner = blocks(body, ctx);
        if (!loose) inner = inner.replace(/^<p>([\s\S]*?)<\/p>\n?/, '$1');
        html += `<li>${check}${inner}</li>`;
    }
    return { html: `${html}</${tag}>\n`, next: i };
}

function leading(l) { return l.length - l.trimStart().length; }

function cells(row) {
    let r = row.trim();
    if (r.startsWith('|')) r = r.slice(1);
    if (r.endsWith('|') && !r.endsWith('\\|')) r = r.slice(0, -1);
    const out = [];
    let cur = '';
    let tick = false;
    for (let k = 0; k < r.length; k++) {
        const c = r[k];
        if (c === '\\' && r[k + 1] === '|') { cur += '|'; k++; continue; }
        if (c === '`') tick = !tick;
        if (c === '|' && !tick) { out.push(cur.trim()); cur = ''; continue; }
        cur += c;
    }
    out.push(cur.trim());
    return out;
}

function table(lines, start, ctx) {
    const head = cells(lines[start]);
    const align = cells(lines[start + 1]).map((c) => (c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : ''));
    let i = start + 2;
    const al = (k) => (align[k] ? ` style="text-align:${align[k]}"` : '');
    let html = '<table><thead><tr>' + head.map((c, k) => `<th${al(k)}>${inline(c, ctx)}</th>`).join('') + '</tr></thead><tbody>';
    while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        const row = cells(lines[i]);
        html += '<tr>' + head.map((_, k) => `<td${al(k)}>${inline(row[k] || '', ctx)}</td>`).join('') + '</tr>';
        i++;
    }
    return { html: html + '</tbody></table>\n', next: i };
}
