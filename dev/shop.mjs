// A pretend shop for working on the theme without a store. Every coffee, farm and price here is made up.
const PLANS = (id) => ({ id: 'g1', name: 'Regular bags, 10% less', options: [{ name: 'Send a bag every', values: ['month', '2 weeks', '2 months'] }], selling_plans: [['month', 'Every month'], ['2 weeks', 'Every 2 weeks'], ['2 months', 'Every 2 months']].map(([v, n], i) => ({ id: 900 + i, name: n, options: [{ name: 'Send a bag every', value: v }], price_adjustments: [{ value: 10 }] })) })
const make = (id, handle, title, price, roast, origin, process, taste, brewers, description, available = true) => {
  const image = { src: `/images/bag-${handle}.webp`, alt: `A bag of ${title}`, width: 770, height: 1200 }, group = PLANS(id)
  const variants = [['250 g', price, 250], ['1 kg', Math.round(price * 3.4 / 50) * 50, 1000]].map(([name, p, weight], i) => ({ id: id * 10 + i, title: name, options: [name], option1: name, price: p, compare_at_price: null, weight, available, image: null, requires_selling_plan: false, selling_plan_allocations: group.selling_plans.map((s) => ({ selling_plan: s, selling_plan_group_id: 'g1', price: Math.round(p * .9), compare_at_price: p })) }))
  return { id, handle, title, type: 'Coffee', vendor: 'Coarse & Fine', url: `/products/${handle}`, price, price_min: price, price_varies: true, available, description: `<p>${description}</p>`, content: description, tags: brewers, featured_image: image, featured_media: { ...image, preview_image: image }, media: [{ ...image, preview_image: image }], images: [image], requires_selling_plan: false, has_only_default_variant: false, variants, selected_or_first_available_variant: variants[0], options: ['Size'], options_with_values: [{ name: 'Size', position: 1, values: ['250 g', '1 kg'] }], selling_plan_groups: [group], object_type: 'product', metafields: { coffee: { taste: { value: taste }, origin: { value: origin }, process: { value: process }, roast: { value: roast } } } }
}
export const products = [
  make(101, 'orchard', 'Orchard', 1250, 1, 'Guji, Ethiopia', 'Washed', 'Apricot, jasmine, lemon', ['Pour-over', 'AeroPress'], 'Bright and floral, like tea with a slice of apricot in it. Drink it black and let it cool a little.'),
  make(102, 'slow-sunday', 'Slow Sunday', 1100, 3, 'Huila, Colombia', 'Washed', 'Caramel, red apple', ['AeroPress', 'Pour-over', 'Drip machine', 'French press'], 'Sweet, round and hard to get wrong. The one we give people who say they are not fussy.'),
  make(103, 'workbench', 'Workbench', 1050, 4, 'Brazil and Guatemala', 'Natural and washed', 'Chocolate, hazelnut', ['Espresso', 'Moka pot'], 'Our espresso. Thick, chocolatey, and it stands up to milk.'),
  make(104, 'hedgerow', 'Hedgerow', 1350, 2, 'Nyeri, Kenya', 'Washed', 'Blackcurrant, grapefruit', ['Pour-over', 'AeroPress'], 'Sharp and juicy. If you like blackcurrant squash, start here.'),
  make(105, 'cocoa-road', 'Cocoa Road', 1100, 3, 'Huehuetenango, Guatemala', 'Washed', 'Cocoa, orange peel', ['Moka pot', 'Espresso', 'French press'], 'Dark chocolate with a bit of orange peel. Made for a moka pot.'),
  make(106, 'big-pot', 'Big Pot', 950, 3, 'Cerrado, Brazil', 'Natural', 'Biscuit, malt', ['Drip machine', 'French press'], 'A plain good coffee for making a lot of. Biscuits, malt, second cups.'),
  make(107, 'lights-out', 'Lights Out', 1150, 3, 'Cauca, Colombia', 'Decaf, sugar cane', 'Plum, brown sugar', ['Espresso', 'Moka pot', 'Pour-over', 'French press', 'Drip machine', 'AeroPress'], 'Decaf that tastes of something. For after dinner.'),
  make(108, 'driftwood', 'Driftwood', 1150, 5, 'Aceh, Sumatra', 'Wet hulled', 'Cedar, molasses', ['French press', 'Moka pot'], 'Heavy, woody and low in acid. Best in a French press on a wet day.'),
]
const all = (handle, title, list) => ({ handle, title, url: `/collections/${handle}`, description: '', products: list, products_count: list.length, all_products_count: list.length, all_tags: [...new Set(list.flatMap((p) => p.tags))], default_sort_by: 'manual', sort_options: [['manual', 'Our order'], ['price-ascending', 'Price, low to high'], ['price-descending', 'Price, high to low'], ['title-ascending', 'A to Z']].map(([value, name]) => ({ value, name })), featured_image: { src: '/images/roaster.jpg', alt: '', width: 1500, height: 1000 } })
export const collections = { coffee: all('coffee', 'Coffee', products), all: all('all', 'Everything', products) }
const menu = (...l) => ({ links: l.map(([title, url]) => ({ title, url, current: false })) })
export const menus = {
  'main-menu': menu(['Coffee', '/collections/coffee'], ['How to brew', '/pages/how-to-brew'], ['Our roastery', '/pages/our-roastery']),
  footer: menu(['All coffee', '/collections/coffee'], ['Espresso', '/collections/coffee/espresso'], ['Decaf', '/products/lights-out']),
  help: menu(['How to brew', '/pages/how-to-brew'], ['Our roastery', '/pages/our-roastery'], ['Write to us', '/pages/contact']),
}
export const pages = {
  'how-to-brew': { title: 'How to brew', template: 'brew', content: '' },
  'our-roastery': { title: 'Our roastery', template: 'roastery', content: '<p>Coarse &amp; Fine is a small roastery that asks one question before it sells you anything: how do you make your coffee? The answer decides the grind, and the grind decides the cup.</p>' },
  contact: { title: 'Write to us', template: 'contact', content: '<p>Wrong grind, late bag or just a question about a coffee. Write and we will sort it out.</p>' },
}
export const shop = { name: 'Coarse & Fine', url: '/', customer_accounts_enabled: true, enabled_payment_types: [], policies: [{ title: 'Delivery', url: '/policies/shipping-policy' }, { title: 'Refunds', url: '/policies/refund-policy' }], password_message: '' }
