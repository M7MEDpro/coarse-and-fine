# Coarse & Fine

A Shopify theme for coffee roasters. It asks how you make your coffee before it shows you anything, and from then on every bag you look at is already set to the right grind. Liquid, plain JavaScript and WebGL.

[![Watch the promo](media/preview.webp)](media/promo.mp4)

[Watch the full promo, with sound](media/promo.mp4)

![Coarse & Fine](media/cover.png)

## What's in it

- One question on the front page: how do you make your coffee? A bed of coffee grinds itself coarser or finer as you answer, from whole beans to espresso.
- The answer is remembered. Product pages, quick add and the basket all start from it, and it travels to the order, so whoever packs the bag reads "Ground for: Pour-over, medium".
- Changed your mind? The grind can be put right in the basket. Two bags that end up the same become one line.
- Once or every month. If the shop has a subscription app, its plans show beside the one-off price, with what they save.
- A calculator for how many bags a month you need, from the cups you drink and how you brew.
- A recipe for each brewer: dose, water, heat, time and steps, worked out for the number of cups.
- Every page a store needs: products, collections with filters by brewer, search, basket, blog, contact, gift card, password and not found.
- The owner changes all of it in the theme editor: the colours, the typeface, the photos, the words, and the seven brewers with their recipes.
- You can still choose a grind and buy without JavaScript. Works by keyboard, from 320 pixels wide, and calmly for people who ask for less motion.

## Seeing it without a store

```
npm install
npm run dev
```

Then open http://localhost:9292. This runs the theme against a small pretend shop in `dev/`, with eight coffees, a basket that works and subscription plans. There is no checkout.

## Putting it on a store

```
npx shopify theme push --unpublished
```

The Shopify command line asks you to sign in, and the theme arrives as a draft that shoppers can't see.

It works with ordinary products. To get everything out of it:

| What | Where | What it does |
| --- | --- | --- |
| Product type `Coffee` | Product | Turns the grind question on. A mug or a filter pack is sold without it. The word can be changed in the theme settings. |
| Tags with brewer names, such as `Pour-over` | Product | "Good for" on the product, and the filters on a collection |
| `coffee.taste`, `coffee.origin`, `coffee.process` | Product metafields, text | The line under the name, and the details |
| `coffee.roast` | Product metafield, whole number 1 to 5 | How dark it is |
| Pages using the `brew`, `roastery` and `contact` templates | Pages | The recipes, the story and the form |

Regular bags need a subscription app, such as Shopify Subscriptions. A theme can show the plans a shop has, but it can't create them.

## Tests

```
npm test
npm run lint
```

The tests open the theme in a browser and shop in it: the grind following you from page to page, the basket, subscription prices, sold-out bags, brewers that were renamed or removed, contrast and labels, the keyboard, and widths from 320 to 1920. They use the Chrome already on your computer. `lint` is Shopify's own Theme Check.

## Good to know

- The roastery is made up, and so are its coffees, farms and prices.
- Tried on a Shopify preview store with the eight coffees: the home, collection, product, search, blog, brewing, story, contact and not-found pages, the basket, changing the grind there, and the way to checkout. No order was paid for.
- Subscription prices have only been tested on the pretend shop in `dev/`, because a real store needs a subscription app for them.
- There is no country or language picker.
- Checked in Chrome, on a desktop and at phone sizes. Not yet in Safari or on a real phone.
- The words are in English. They are in `locales/`, ready to be translated, apart from the ones the owner writes in the editor.

## Credits

The typeface is Gabarito, under the Open Font License.

Photos from Unsplash, by the users battlecreekcoffeeroasters, dagerotip, ericbarbeau, gregoryallen, hcphotos, nadiavalko, richgascho and shaffuscanvas. The bags were drawn onto a photo by mockupbee, and the beans cut from one by mockupgraphics.

`film/` holds the script that recorded the promo from the running theme, frame by frame.
