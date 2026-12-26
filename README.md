# Anique Bio Solutions website

Static site built with Astro, Three.js and GSAP. 42 pages. No server or database needed.

    npm install
    npm run dev        # http://localhost:4321 while editing
    npm run build      # writes the finished site to dist/
    npm run preview    # serves dist/ at http://localhost:4321

Upload the contents of `dist/` to any web host.

## Where to change things

| What | File |
| --- | --- |
| Phone, email, address, WhatsApp, states | `src/data/site.js` |
| Products, categories, pond problems | `src/data/products.js` |
| CAA registration numbers | `src/data/caa.js` |
| Homepage | `src/pages/index.astro` |
| 3D packs, pond and shrimp | `src/scripts/gl/` |

WhatsApp links stay hidden until `whatsapp` in `src/data/site.js` has a number.

The contact form opens the visitor's email app with the message filled in. Nothing is stored or sent by the site itself.
