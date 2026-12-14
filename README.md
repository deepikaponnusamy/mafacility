# MA Facility Management Services

Responsive, bilingual (English / Tamil) website for a Chennai-based facility management company offering security, housekeeping and support services.

**Live site:** https://deepikaponnusamy.github.io/mafacility/

## Features

- Responsive layout for desktop and mobile, with a mobile menu
- English / Tamil language switcher (choice is remembered between visits)
- Click-to-call, WhatsApp, email and Google Maps links
- Enquiry form (sent through Formspree)
- SEO: meta tags, Open Graph / Twitter cards, JSON-LD structured data, `sitemap.xml`, `robots.txt`

## Tech stack

HTML, CSS and vanilla JavaScript. No build step. Hosted on GitHub Pages.

## Project structure

```
index.html            Main page
styles.css            Styles
lang.js               English / Tamil translations and switcher
assets/, logo.jpg     Images
robots.txt            Crawler rules
sitemap.xml           Sitemap
tests/site.spec.js    Playwright regression tests
playwright.config.js  Test configuration
```

## Run locally

Open `index.html` in a browser, or serve the folder:

```bash
npx http-server . -p 4173
```

## Regression tests

Automated tests (Playwright) run on desktop and mobile viewports. They cover page load, assets, structured data, contact links, the language switch, the enquiry form (Formspree is mocked, nothing is sent) and mobile navigation.

```bash
npm install
npx playwright install chromium
npm test
```

## Deployment

Pushing to `main` redeploys the site through GitHub Pages. Changes are made on a branch and merged through a pull request.
