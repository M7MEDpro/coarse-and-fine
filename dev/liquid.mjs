// The parts of Shopify's Liquid this theme uses, on top of LiquidJS
import { Liquid, Value, TagToken } from 'liquidjs'
import { readFileSync, existsSync } from 'node:fs'
const ROOT = new URL('..', import.meta.url), file = (p) => readFileSync(new URL(p, ROOT), 'utf8'), json = (p) => JSON.parse(file(p))
export const handle = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'), named = (a) => Object.fromEntries(a.filter(Array.isArray))
const attrs = (o) => Object.entries(o).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => ` ${k}="${esc(v)}"`).join('')
export const money = (p) => (p === undefined || p === null ? '' : `£${(p / 100).toFixed(2)}`)
export const SCHEMA = Object.fromEntries(json('config/settings_schema.json').flatMap((g) => g.settings ?? []).filter((s) => s.id).map((s) => [s.id, s.default ?? null]))

export function engine(words, from = () => '') {
  const L = new Liquid({ root: [new URL('snippets/', ROOT).pathname.replace(/^\/(\w:)/, '$1')], extname: '.liquid', jsTruthy: false, strictFilters: true, cache: true, ownPropertyOnly: false })
  const split = (s) => s.match(/(?:[^,"']|"[^"]*"|'[^']*')+/g)?.map((x) => x.trim()).filter(Boolean) ?? []
  const block = (name, render) => L.registerTag(name, { parse(t, rest) { this.args = split(t.args); this.raw = t.args; this.tpl = []; const s = this.liquid.parser.parseStream(rest).on(`tag:end${name}`, () => s.stop()).on('template', (x) => this.tpl.push(x)).on('end', () => { throw new Error(`${name} not closed`) }); s.start() }, render, ...{} })
  const skip = (name) => L.registerTag(name, { parse(t, rest) { while (rest.length) { const x = rest.shift(); if (x instanceof TagToken && x.name === `end${name}`) return } }, render: () => '' })
  skip('schema'); skip('doc')
  const val = function* (tag, ctx, e) { return yield new Value(e, tag.liquid).value(ctx) }
  block('form', function* (ctx, em) {
    const type = yield* val(this, ctx, this.args[0]), at = {}; let obj
    for (const a of this.args.slice(1)) { const m = a.match(/^([\w-]+)\s*:\s*(.+)$/s); if (m) at[m[1]] = yield* val(this, ctx, m[2]); else obj = yield* val(this, ctx, a) }
    const to = { product: '/cart/add', customer: '/contact#contact_form', contact: '/contact#contact_form', storefront_password: '/password' }[type]
    em.write(`<form method="post" action="${to}" accept-charset="UTF-8"${attrs(at)}><input type="hidden" name="form_type" value="${type}">`); ctx.push({ form: { 'posted_successfully?': false, errors: null } }); yield this.liquid.renderer.renderTemplates(this.tpl, ctx, em); ctx.pop(); em.write('</form>')
  })
  block('paginate', function* (ctx, em) {
    const [, path, by] = this.raw.match(/^(\S+)\s+by\s+(\S+)$/), n = yield* val(this, ctx, by), list = (yield* val(this, ctx, path)) ?? [], [owner, key] = path.split('.'), page = ctx.globals.current_page ?? 1, pages = Math.ceil(list.length / n), q = (i) => `?page=${i}`
    const parts = [...(page > 1 ? [{ is_link: true, title: 'Previous', url: q(page - 1) }] : []), ...Array.from({ length: pages }, (_, i) => ({ is_link: i + 1 !== page, title: i + 1, url: q(i + 1) })), ...(page < pages ? [{ is_link: true, title: 'Next', url: q(page + 1) }] : [])]
    ctx.push({ paginate: { pages, current_page: page, parts }, [owner]: { ...(yield* val(this, ctx, owner)), [key]: list.slice((page - 1) * n, page * n) } }); yield this.liquid.renderer.renderTemplates(this.tpl, ctx, em); ctx.pop()
  })
  L.registerTag('section', { parse(t) { this.name = t.args.replace(/['"\s]/g, '') }, *render(ctx, em) { em.write(yield ctx.globals.__section(this.name, this.name)) } })
  L.registerTag('sections', { parse(t) { this.name = t.args.replace(/['"\s]/g, '') }, *render(ctx, em) { em.write(yield ctx.globals.__group(this.name)) } })
  const src = (i) => (typeof i === 'string' ? i : i?.src ?? i?.featured_image?.src)
  const F = {
    t(key, ...a) { const o = named(a); let s = key.split('.').reduce((x, k) => x?.[k], words); if (s && typeof s === 'object') s = s[o.count === 1 ? 'one' : 'other']; if (s === undefined) throw new Error(`No wording for ${key}`); return s.replace(/{{\s*(\w+)\s*}}/g, (_, k) => o[k] ?? '') },
    money, handle, handleize: handle, asset_url: (f) => `${from()}/assets/${f}`, stylesheet_tag: (u) => `<link rel="stylesheet" href="${u}">`,
    image_url(i, ...a) { if (!src(i)) throw new Error('image_url without an image'); return { url: src(i), w: named(a).width, i, toString() { return this.url } } },
    image_tag(u, ...a) { const o = named(a), i = u.i ?? {}, w = u.w ?? i.width, h = o.height ?? (i.height ? Math.round((i.height * (o.width ?? w)) / i.width) : undefined); delete o.widths; return `<img src="${u.url ?? u}"${attrs({ alt: i.alt ?? '', width: w, height: h, ...o })}>` },
    placeholder_svg_tag: (n, c) => `<svg class="${c}" viewBox="0 0 100 100"><path d="M30 20h40l4 62H26z"/></svg>`, payment_type_svg_tag: () => '', payment_button: () => '', structured_data: (p) => JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: p.title }), time_tag: (d) => `<time>${d}</time>`, format_code: (c) => c.match(/.{1,4}/g).join(' '), font_face: () => '', font_modify: (f) => f,
    json: (v) => JSON.stringify(v ?? null),
  }
  for (const [k, f] of Object.entries(F)) L.registerFilter(k, f)
  return L
}
export { file, json, existsSync, ROOT }
