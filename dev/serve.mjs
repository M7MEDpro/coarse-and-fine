// Runs the theme on your own machine with a pretend shop: node dev/serve.mjs, then open http://localhost:9292
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { engine, file, json, handle, SCHEMA, ROOT } from './liquid.mjs'
import { products, collections, menus, pages, shop } from './shop.mjs'

const TYPES = { css: 'text/css', js: 'text/javascript', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2' }
const routes = { root_url: '/', cart_url: '/cart', cart_add_url: '/cart/add', cart_change_url: '/cart/change', search_url: '/search', account_url: '/account', all_products_collection_url: '/collections/all', product_recommendations_url: '/recommendations/products' }
const image = (u) => (u ? { src: `/images/${u.split('/').pop()}`, alt: '', width: 1500, height: 1000 } : null)
const link = (u) => (u ?? '').replace('shopify://', '/')
const variantOf = (id) => { for (const p of products) { const v = p.variants.find((x) => x.id === Number(id)); if (v) return [p, v] } return [] }
const schemas = {}, schemaOf = (type) => (schemas[type] ??= JSON.parse(file(`sections/${type}.liquid`).match(/{% schema %}([\s\S]*){% endschema %}/)[1]))
const settle = (defs = [], given = {}) => Object.fromEntries(defs.filter((d) => d.id).map((d) => { const v = given[d.id] ?? d.default ?? null; return [d.id, { collection: () => collections[v], product: () => products.find((p) => p.handle === v), image_picker: () => image(v), link_list: () => menus[v], url: () => link(v) || null }[d.type]?.() ?? (d.type in { collection: 1, product: 1, image_picker: 1, link_list: 1 } ? null : d.type === 'url' ? link(v) || null : v)] }))

// cdn: hand out the theme's files from another address, the way Shopify does
export function createShop({ settings: changed = {}, cdn = false, alone = false } = {}) {
  const carts = new Map(), L = engine(json('locales/en.default.json'), () => (cdn ? `//127.0.0.1:${server.address().port}` : '')), settings = { ...SCHEMA, ...changed }
  const cartFor = (lines) => {
    const items = lines.map((l) => { const [product, variant] = variantOf(l.id), a = variant.selling_plan_allocations.find((x) => x.selling_plan.id === l.plan), price = a?.price ?? variant.price; return { key: l.key, quantity: l.quantity, product, variant, title: product.title, url: `${product.url}?variant=${variant.id}`, image: product.featured_image, properties: Object.entries(l.properties), selling_plan_allocation: a ?? null, final_line_price: price * l.quantity } })
    return { items, item_count: items.reduce((n, i) => n + i.quantity, 0), total_price: items.reduce((n, i) => n + i.final_line_price, 0), cart_level_discount_applications: [], note: '' }
  }
  const change = (lines, l) => { l.key = `${l.id}:${handle(JSON.stringify([l.properties, l.plan ?? 0]))}`; const same = lines.find((x) => x !== l && x.key === l.key); if (same) { same.quantity += l.quantity; const at = lines.indexOf(l); if (at > -1) lines.splice(at, 1) } else if (!lines.includes(l)) lines.push(l) }

  async function render(url, lines) {
    const u = new URL(url, 'http://x'), [, a, b, c] = u.pathname.split('/'), q = u.searchParams
    const g = { shop, settings, routes, request: { locale: { iso_code: 'en' }, page_type: '' }, cart: cartFor(lines), collections, linklists: menus, current_page: Number(q.get('page') ?? 1), canonical_url: u.pathname, page_title: shop.name, content_for_header: '', current_tags: null, recommendations: { performed: false }, search: { performed: false } }
    let t = '404', status = 200
    if (!a) t = 'index'
    else if (a === 'products') { const p = products.find((x) => x.handle === b); if (p) { t = 'product'; const v = p.variants.find((x) => x.id === Number(q.get('variant'))) ?? p.variants[0]; g.product = { ...p, selected_or_first_available_variant: v, options_with_values: p.options_with_values.map((o) => ({ ...o, values: o.values.map((n) => ({ selected: v.options.includes(n), toString: () => n })) })) }; g.page_title = p.title; g.page_description = p.content; g.page_image = p.featured_image } }
    else if (a === 'collections' && !b) { t = 'list-collections'; g.collections = Object.values(collections) }
    else if (a === 'collections') { const col = collections[b], tag = c && col?.all_tags.find((x) => handle(x) === c), roast = q.getAll('filter.p.m.coffee.roast'); if (col && (!c || tag)) { t = 'collection'; g.current_tags = tag ? [tag] : null; let list = col.products.filter((p) => (!tag || p.tags.includes(tag)) && (!roast.length || roast.includes(String(p.metafields.coffee.roast.value)))); const s = q.get('sort_by'); if (s) list = [...list].sort((x, y) => ({ 'price-ascending': x.price - y.price, 'price-descending': y.price - x.price, 'title-ascending': x.title.localeCompare(y.title) })[s] ?? 0)
      const values = [1, 2, 3, 4, 5].map((r) => ({ label: ['Light', 'Medium light', 'Medium', 'Medium dark', 'Dark'][r - 1], param_name: 'filter.p.m.coffee.roast', value: String(r), active: roast.includes(String(r)), count: col.products.filter((p) => p.metafields.coffee.roast.value === r).length })); g.collection = { ...col, products: list, sort_by: s, filters: [{ type: 'list', label: 'Roast', values, active_values: values.filter((v) => v.active) }] }; g.page_title = col.title } }
    else if (a === 'pages' && pages[b]) { t = `page.${pages[b].template}`; g.page = pages[b]; g.page_title = pages[b].title }
    else if (a === 'cart') t = 'cart'
    else if (a === 'search') { t = 'search'; const terms = q.get('q') ?? '', hit = terms ? products.filter((p) => terms.toLowerCase().split(/\s+/).every((w) => JSON.stringify([p.title, p.content, p.tags, p.metafields]).toLowerCase().includes(w))) : []; g.search = { performed: q.has('q'), terms, results: hit, results_count: hit.length } }
    else if (a === 'password') t = 'password'
    else if (a === 'recommendations') { t = 'product'; g.product = products.find((p) => p.id === Number(q.get('product_id'))); const list = alone ? [] : products.filter((p) => p !== g.product && p.tags.some((x) => g.product.tags.includes(x))).slice(0, Number(q.get('limit') ?? 4)); g.recommendations = { performed: true, products: list, products_count: list.length } }
    if (t === '404') status = 404
    g.template = { name: t.split('.')[0], suffix: t.split('.')[1] ?? null }; g.request.page_type = g.template.name
    const tpl = json(`templates/${t}.json`)
    const section = async (id, type, data = {}) => {
      const s = schemaOf(type), order = data.block_order ?? [], blocks = order.map((k) => { const x = data.blocks[k]; return { id: k, type: x.type, shopify_attributes: '', settings: settle(s.blocks.find((d) => d.type === x.type)?.settings, x.settings) } })
      const html = await L.parseAndRender(file(`sections/${type}.liquid`), { section: { id, settings: settle(s.settings, data.settings), blocks } }, { globals: g }); return `<div id="shopify-section-${id}" class="shopify-section">${html}</div>`
    }
    const named = async (id) => { const k = id.replace('template--1__', ''); return tpl.sections[k] ? section(id, tpl.sections[k].type, tpl.sections[k]) : section(id, id) }
    g.__section = (id, type) => section(id, type)
    g.__group = async (name) => { const gr = json(`sections/${name}.json`); let o = ''; for (const k of gr.order) o += await section(`sections--1__${k}`, gr.sections[k].type, gr.sections[k]); return o }
    if (q.get('section_id')) return { status, body: await named(q.get('section_id')) }
    if (q.get('sections')) return { status, json: Object.fromEntries(await Promise.all(q.get('sections').split(',').map(async (k) => [k, await named(k)]))) }
    let main = ''; for (const k of tpl.order) main += await named(`template--1__${k}`)
    return { status, body: await L.parseAndRender(file(`layout/${t === 'password' ? 'password' : 'theme'}.liquid`), {}, { globals: { ...g, content_for_layout: main } }) }
  }

  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x'), send = (status, body, type = 'text/html; charset=utf-8', more = {}) => { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', ...more }); res.end(body) }
    try {
      if (u.pathname === '/favicon.ico') return send(204, '')
      const at = u.pathname.match(/^\/(assets|images)\/([\w.-]+)$/)
      if (at) return send(200, await readFile(new URL((at[1] === 'images' ? 'dev/images/' : 'assets/') + at[2], ROOT)), TYPES[at[2].split('.').pop()], { 'access-control-allow-origin': '*' })
      let id = req.headers.cookie?.match(/cart=(\w+)/)?.[1]; const set = id ? {} : { 'set-cookie': `cart=${(id = Math.random().toString(36).slice(2))}; Path=/` }
      if (!carts.has(id)) carts.set(id, []); const lines = carts.get(id)
      if (req.method === 'POST') {
        const chunks = []; for await (const c of req) chunks.push(c); const raw = Buffer.concat(chunks), type = req.headers['content-type'] ?? '', d = {}
        if (type.includes('json')) Object.assign(d, JSON.parse(raw)); else for (const [k, v] of await new Response(raw, { headers: { 'content-type': type } }).formData()) { const p = k.match(/^properties\[(.*)\]$/); if (p) (d.properties ??= {})[p[1]] = v; else if (k.endsWith('[]')) (d[k] ??= []).push(v); else d[k] = v }
        if (d.properties) for (const k in d.properties) if (d.properties[k] === '') delete d.properties[k]
        const extra = async () => (d.sections?.length ? { sections: (await render(`${new URL(req.headers.referer ?? 'http://x/').pathname}?sections=${[].concat(d.sections).join(',')}`, lines)).json } : {})
        const js = (status, o) => send(status, JSON.stringify(o), 'application/json', set)
        if (u.pathname.startsWith('/cart/add')) {
          const [product, v] = variantOf(d.id), quantity = Number(d.quantity ?? 1); if (!v?.available) return js(422, { status: 422, message: 'Cart Error', description: `${product?.title ?? 'That coffee'} is sold out` })
          change(lines, { id: v.id, quantity, properties: d.properties ?? {}, plan: Number(d.selling_plan) || null }); if (u.pathname.endsWith('.js')) return js(200, { id: v.id, quantity, ...(await extra()) }); return send(303, '', undefined, { location: '/cart', ...set })
        }
        if (u.pathname.startsWith('/cart/change')) { const l = lines.find((x) => x.key === d.id); if (!l) return js(400, { status: 400, description: 'That bag is not in the basket' }); if (d.quantity !== undefined) l.quantity = Number(d.quantity); if (d.properties) l.properties = d.properties; if (l.quantity < 1) lines.splice(lines.indexOf(l), 1); else change(lines, l); return js(200, { item_count: lines.reduce((n, x) => n + x.quantity, 0), ...(await extra()) }) }
        if (u.pathname === '/cart') { (d['updates[]'] ?? []).forEach((n, i) => { lines[i].quantity = Number(n) }); carts.set(id, lines.filter((l) => l.quantity > 0)); return 'checkout' in d ? send(200, '<h1>Checkout is on Shopify</h1>', undefined, set) : send(303, '', undefined, { location: '/cart', ...set }) }
        return send(303, '', undefined, { location: req.headers.referer ?? '/', ...set })
      }
      const r = await render(req.url, lines); r.json ? send(r.status, JSON.stringify(r.json), 'application/json', set) : send(r.status, r.body, undefined, set)
    } catch (e) { if (e.code === 'ENOENT') return send(404, 'Not here'); console.error(u.pathname, e.message.slice(0, 600)); send(500, `<pre>${e.message.replace(/</g, '&lt;')}</pre>`) }
  })
  return { server, listen: (port = 0) => new Promise((ok) => server.listen(port, () => ok(server.address().port))), close: () => new Promise((ok) => { server.closeAllConnections(); server.close(ok) }) }
}
if (process.argv[1]?.endsWith('serve.mjs')) { const s = createShop(); console.log(`http://localhost:${await s.listen(Number(process.env.PORT ?? 9292))}`) }
