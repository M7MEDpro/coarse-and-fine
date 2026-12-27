// One question runs the shop: how do you make your coffee? The answer is kept here and everything on the page follows it.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const { list: brewers, first, words, routes } = JSON.parse($('#brewers')?.textContent ?? '{"list":[],"words":{},"routes":{}}')
const calm = matchMedia('(prefers-reduced-motion: reduce)'), KEY = 'coarse-and-fine:brewer'
const beds = new Set()
let mine = brewers.find((b) => b.id === Number(read())) ?? brewers.find((b) => b.id === first) ?? brewers[0], chosen = Boolean(read())

function read() { try { return localStorage.getItem(KEY) } catch { return null } }
function keep(id) { try { localStorage.setItem(KEY, id) } catch { /* private window: it lasts until the page closes */ } }
const say = (b) => (b.feel ? `${b.grind}, ${words.like.replace('[feel]', b.feel)}` : b.grind)

// ---------- the brewer ----------
function setBrewer(id, { save = true } = {}) {
  const next = brewers.find((b) => b.id === Number(id)); if (!next) return
  const changed = next !== mine; mine = next; if (save) { keep(next.id); chosen = true }
  show(document); if (changed) for (const bed of beds) bed.go(next.size, calm.matches ? 0 : 1100)
}
function show(root) {
  if (!mine) return
  for (const r of $$('[data-brewer]', root)) r.checked = Number(r.dataset.brewer) === mine.id
  for (const e of $$('[data-grind-value]', root)) e.value = mine.value
  for (const e of $$('[data-say]', root)) e.textContent = say(mine)
  for (const e of $$('[data-my-brewer]', root)) e.textContent = mine.name
  for (const e of $$('[data-my-dot] .dot', root)) e.dataset.size = mine.size
  for (const e of $$('[data-goes]', root)) { const n = $('[data-goes-note]', e); if (n) { n.hidden = !(chosen && mine.size && e.dataset.goes.split(' ').includes(mine.handle)); n.textContent = words.good_in.replace('[brewer]', mine.name) } }
  for (const [a, k] of [['pick', 'pick'], ['picture', 'picture']]) { const all = $$(`[data-${a}]`, root); if (all.some((e) => Number(e.dataset[k]) === mine.id)) for (const e of all) e.hidden = Number(e.dataset[k]) !== mine.id }
  for (const e of $$('[data-recipe-name]', root)) e.textContent = mine.name
  for (const e of $$('[data-recipe-band]', root)) e.hidden = !mine.steps.length
  $$('[data-recipe]', root).forEach(recipe); $$('[data-monthly]', root).forEach(monthly); $$('[data-product]', root).forEach(price)
}
function recipe(e) {
  const cups = Number($('input', e).value) || 1
  $('[data-dose]', e).textContent = mine.dose * cups; $('[data-water]', e).textContent = mine.water * cups
  for (const k of ['heat', 'time']) { $(`[data-${k}]`, e).textContent = mine[k] ?? ''; $(`[data-${k}-row]`, e).hidden = !mine[k] }
  const steps = $('[data-steps]', e), now = mine.steps.join('|'); if (steps.dataset.now !== now) { steps.dataset.now = now; steps.replaceChildren(...mine.steps.map((s) => Object.assign(document.createElement('li'), { textContent: s.trim() }))) }
}
function monthly(e) {
  const cups = Number($('input', e).value) || 1, n = Math.max(1, Math.ceil((cups * mine.dose * 30) / (Number(e.dataset.bag) || 250))), row = $('[data-bag-row]', e)
  $('[data-bags]', e).textContent = n === 1 ? words.bag : words.bags.replace('[count]', n)
  const kinds = (row.kinds ??= [...row.children].map((i) => i.cloneNode())); if (!kinds.length) return
  while (row.children.length > n) row.lastElementChild.remove()
  while (row.children.length < Math.min(n, 24)) row.append(kinds[row.children.length % kinds.length].cloneNode())
  row.style.setProperty('--n', Math.min(n, 24))
}

// ---------- the coffee itself ----------
async function lay(canvas) {
  if (canvas.laid) return; canvas.laid = true
  try {
    const [{ Grind }, beans] = await Promise.all([import(canvas.dataset.script), new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.crossOrigin = 'anonymous'; i.src = canvas.dataset.beans })])
    const bed = Grind(canvas, { beans }); if (!bed) return
    canvas.bed = bed; bed.at(0, 0, 1); canvas.classList.add('is-laid'); beds.add(bed); new ResizeObserver(() => bed.size()).observe(canvas)
    if (calm.matches) bed.at(mine.size, mine.size, 1); else setTimeout(() => bed.go(mine.size, 1300), 450)
  } catch { canvas.remove() }
}
async function pourInto(form) {
  const root = form.closest('[data-hero],[data-product]'), bed = $('[data-bed]', root ?? document.createElement('i'))?.bed; if (!bed || calm.matches) return
  const bag = $$('.pick:not([hidden]) img, .product-bag img', root)[0]?.getBoundingClientRect(); if (!bag) return
  bed.pour(bag.left + bag.width / 2, bag.top + bag.height * .32, 900)
  $$('.pick:not([hidden]) .pick-bag, .product-bag', root)[0]?.animate([{ transform: 'none' }, { transform: 'scale(1.035) rotate(-.6deg)', offset: .6 }, { transform: 'none' }], { duration: 1000, delay: 250, easing: 'cubic-bezier(.3,0,.2,1)' })
  await new Promise((ok) => setTimeout(ok, 1000))
}

// ---------- the product page ----------
function price(root) {
  const d = (root.about ??= JSON.parse($('[data-variants]', root).textContent)), picked = $$('[data-option]', root).map((f) => $('input:checked', f)?.value)
  const v = picked.length ? d.variants.find((x) => x.options.every((o, i) => o === picked[i])) : d.variants[0], buy = $('[data-buy-button]', root), way = $('[data-often] input:checked', root)
  let plan = ''
  if (way?.value) { const want = $$(`[data-plans="${way.dataset.group}"]`, root).map((s) => s.value); plan = String(d.plans.find((p) => p.group === way.dataset.group && p.options.every((o, i) => o === want[i]))?.id ?? way.value) }
  if (buy) { buy.disabled = !v?.available; $('[data-buy-text]', buy).textContent = v?.available ? d.add : d.sold_out }
  if (!v) return
  for (const i of $$('[data-variant]', root)) i.value = v.id
  const hidden = $('[data-plan]', root); if (hidden) hidden.value = plan
  const each = $('[data-price]', root), once = $('[data-once]', root); if (each) each.textContent = v.plans[plan]?.[0] ?? v.price; if (once) once.textContent = v.price
  for (const r of $$('[data-often] input[data-group]', root)) { const a = v.plans[r.value], box = r.closest('label'); if (a) { $('[data-each]', box).textContent = a[0]; $('[data-was]', box).textContent = a[1] } }
  const left = $('[data-cups-left]', root); if (left) left.textContent = v.grams && mine?.dose ? words.cups.replace('[cups]', Math.floor(v.grams / mine.dose)) : ''
}

// ---------- the basket ----------
const tell = (t) => { const e = $('#said'); e.textContent = ''; setTimeout(() => { e.textContent = t }, 60) }
function refresh(sections) {
  for (const box of $$('[data-basket]')) {
    const html = sections?.[box.dataset.section]; if (!html) continue
    const fresh = $('[data-basket]', new DOMParser().parseFromString(html, 'text/html')), focus = box.contains(document.activeElement) && document.activeElement, line = focus?.closest?.('[data-line]'), at = line && [$$('[data-line]', box).indexOf(line), focus.matches('select') ? 'select' : `[data-by="${focus.dataset.by}"]`]
    box.replaceChildren(...fresh.childNodes); box.dataset.items = fresh.dataset.items
    if (focus) (at && $$('[data-line]', box)[Math.min(at[0], $$('[data-line]', box).length - 1)]?.querySelector(at[1]) || $('h1,h2', box))?.focus?.({ preventScroll: true })
    for (const c of $$('[data-count]')) c.textContent = box.dataset.items
  }
}
async function send(url, body) {
  const r = await fetch(`${url}.js`, { method: 'POST', headers: { accept: 'application/json', ...(body instanceof FormData ? {} : { 'content-type': 'application/json' }) }, body: body instanceof FormData ? body : JSON.stringify(body) }), d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(typeof d.description === 'string' ? d.description : words.wrong); return d
}
async function add(form, button) {
  if (form.busy) return; form.busy = true; button?.setAttribute('aria-busy', 'true'); form.parentElement.querySelector('.wrong')?.remove()
  const body = new FormData(form); body.append('sections', 'basket')
  try {
    const [d] = await Promise.all([send(routes.add, body), pourInto(form)]), drawer = $('#basket'); refresh(d.sections); tell(words.added)
    if (drawer) open(drawer); else location.href = '/cart'
  } catch (e) { const p = Object.assign(document.createElement('p'), { className: 'wrong', textContent: e.message || words.wrong }); p.setAttribute('role', 'alert'); (button?.closest('.buy, .pick, .card') ?? form).append(p) }
  form.busy = false; button?.removeAttribute('aria-busy')
}
async function change(line, more) {
  const box = line.closest('[data-basket]'); if (box.busy) return; box.busy = true; line.classList.add('is-busy')
  try { refresh((await send(routes.change, { id: line.dataset.line, ...more, sections: [box.dataset.section] })).sections) }
  catch (e) { line.classList.remove('is-busy'); const p = Object.assign(document.createElement('p'), { className: 'wrong', textContent: e.message || words.wrong }); p.setAttribute('role', 'alert'); line.querySelector('.wrong')?.remove(); line.append(p); const i = $('input', line); i.value = i.defaultValue }
  box.busy = false
}

// ---------- drawers and dialogs ----------
function open(d) { if (d.open) return; clearTimeout(d.wait); d.classList.remove('is-going'); d.showModal() }
function shut(d) { if (!d.open || d.classList.contains('is-going')) return; if (calm.matches) return d.close(); d.classList.add('is-going'); d.wait = setTimeout(() => { d.classList.remove('is-going'); d.close() }, 220) }

document.addEventListener('click', (e) => {
  const to = e.target.closest('[data-open]'); if (to) { const d = document.getElementById(to.dataset.open); if (d && !e.metaKey && !e.ctrlKey) { e.preventDefault(); return open(d) } }
  if (e.target.closest('[data-close]')) return shut(e.target.closest('dialog'))
  if (e.target.matches('dialog') && e.target.open) { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return shut(e.target) }
  const by = e.target.closest('[data-by]')
  if (by) { const i = $('input', by.parentElement), n = Math.max(Number(i.min), Math.min(Number(i.max), Number(i.value) + Number(by.dataset.by))); if (n !== Number(i.value)) { i.value = n; i.dispatchEvent(new Event('change', { bubbles: true })) } return }
  const pic = e.target.closest('[data-picture-to]')
  if (pic) { const main = $('[data-main]', pic.closest('[data-product]')); main.removeAttribute('srcset'); main.src = pic.dataset.pictureTo; main.alt = pic.dataset.alt; for (const b of $$('[data-picture-to]', pic.closest('ul'))) b.toggleAttribute('aria-current', b === pic); return }
  // The bag on the card becomes the bag on the next page
  const bag = e.target.closest('.card-link, .pick-bag'); if (bag && !e.metaKey && !e.ctrlKey) { const b = $('.card-bag', bag) ?? bag; b.style.viewTransitionName = 'bag'; const m = $('.product-bag'); if (m) m.style.viewTransitionName = 'none' }
})
document.addEventListener('cancel', (e) => { if (e.target.matches('dialog')) { e.preventDefault(); shut(e.target) } }, true)
document.addEventListener('change', (e) => {
  const t = e.target
  if (t.dataset.brewer) return setBrewer(t.dataset.brewer)
  if (t.matches('[data-regrind]')) { const line = t.closest('[data-line]'), label = t.closest('.line-grind').dataset.name; return change(line, { quantity: Number($('input', line).value), properties: { [label]: t.value } }) }
  if (t.closest('[data-line]') && t.type === 'number') return change(t.closest('[data-line]'), { quantity: Math.max(0, Number(t.value) || 0) })
  if (t.closest('[data-recipe]')) return recipe(t.closest('[data-recipe]'))
  if (t.closest('[data-monthly]')) return monthly(t.closest('[data-monthly]'))
  if (t.closest('[data-submit-on-change]')) return t.form.requestSubmit()
  if (t.closest('[data-product]')) { const p = t.closest('[data-product]'); price(p); const v = $('[data-variant]', p)?.value; if (t.closest('[data-option]') && v) { const u = new URL(location); u.searchParams.set('variant', v); history.replaceState({}, '', u) } }
})
document.addEventListener('submit', (e) => {
  if (e.target.matches('[data-add]')) { e.preventDefault(); add(e.target, e.submitter) }
  if (e.target.closest('#brewer-dialog')) { e.preventDefault(); if (!chosen) setBrewer(mine.id); shut($('#brewer-dialog')) }
})
addEventListener('pageshow', (e) => { if (e.persisted) { for (const x of $$('[style*="view-transition-name"]')) x.style.viewTransitionName = ''; if ($('[data-basket]')) fetch(`${location.pathname}?sections=${$('[data-basket]').dataset.section}`).then((r) => r.json()).then(refresh).catch(() => {}) } })

function start(root) {
  show(root); $$('[data-bed]', root).forEach(lay)
  for (const e of $$('[data-related]', root)) if (!e.children.length) new IntersectionObserver(async ([i], o) => { if (!i.isIntersecting) return; o.disconnect(); try { const h = new DOMParser().parseFromString(await (await fetch(e.dataset.url)).text(), 'text/html'), f = $('[data-related]', h); if (f) { e.replaceChildren(...f.childNodes); show(e) } } catch { /* nothing to suggest */ } e.hidden = !$('.card', e) }, { rootMargin: '500px' }).observe(e)
}
start(document)
document.addEventListener('shopify:section:load', (e) => start(e.target))
document.addEventListener('shopify:section:select', (e) => { const d = e.target.closest('dialog') ?? $('dialog', e.target); if (d?.id === 'basket') open(d) })
document.addEventListener('shopify:section:deselect', (e) => { const d = e.target.closest('dialog'); if (d?.open) d.close() })
document.addEventListener('shopify:block:select', (e) => { const n = e.target.dataset.pick ?? e.target.dataset.picture; if (n) setBrewer(n, { save: false }) })
