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

## Client reviews (Google Form + Google Sheet)

Reviews come from a Google Form. They appear on the site only after the owner approves them.

**One-time setup**
1. Create a Google Form with these questions: **Name**, **Company or area**, **Review**, **Rating (1-5)**. Do not ask for phone numbers or emails, because the sheet is published.
2. In the form's *Responses* tab, click **Link to Sheets**.
3. In that sheet, add a column called **Approved** (last column).
4. In the sheet: **File > Share > Publish to web**, choose the responses sheet and the **CSV** format, then copy the link.
5. Open `reviews.js` and paste the links between the quotes at the top:
   - `SHEET_URL` = the published CSV link from step 4
   - `FORM_URL` = the Google Form link (adds a "Share your review" button)
6. Publish the site again (Netlify / GitHub).

**Everyday use**
- **Show a review:** type `yes` in its **Approved** cell. It appears on the site within a few minutes (no redeploy needed).
- **Hide or remove a review:** change **Approved** to `no` (or delete the row).
- The latest 6 approved reviews are shown, newest first. If no review is approved, or the sheet cannot be loaded, the section stays hidden.

## Happy Clients list (second Google Form, same Google Sheet)

The Happy Clients names can also be managed from a Google Form. Both forms save into **one** Google Sheet (one tab per form).

1. Create a second Google Form with one question: **Client name** (short answer).
2. In its *Responses* tab click **Link to Sheets > Select existing spreadsheet** and choose the same sheet used for reviews. It is added as a new tab.
3. In that new tab add a column called **Approved** and type `yes` next to every client that should be shown (enter the existing client names as rows too).
4. **File > Share > Publish to web**, choose the **clients tab**, format **CSV**, copy the link.
5. Paste it into `CLIENTS_SHEET_URL` at the top of `reviews.js`, then publish the site again.

Everyday use: add a name and type `yes` to show it, or set it to `no` / delete the row to remove it. Once the sheet has at least one approved name it replaces the names written in `index.html`. If the sheet is empty or cannot be loaded, the names in `index.html` are shown instead.

**Sliders:** more than 5 clients, or more than 6 reviews, turn into a slider (arrows, gentle autoplay that pauses on hover). Fewer stay as a simple grid.

**Client logos (optional):** add a column called **Logo** to the clients tab and put the logo in that cell:
- a direct image link starting with `https://` (it must open as just the image), or
- a file you added to the project, for example `assets/clients/tata.png` (add the file, then publish the site again).

Only use logos you have permission to show. If a cell is empty, or the image cannot be loaded, the card simply shows the company name.
