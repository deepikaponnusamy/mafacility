const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  // Tests never depend on the live Google Sheets (the real sheet links are baked into reviews.js).
  await page.route('https://docs.google.com/**', route => route.abort());
  // Never hit the real form endpoint from tests.
  await page.route('https://formspree.io/**', route =>
    route.fulfill({ status: 200, contentType: 'text/html', body: 'ok' })
  );
});

test.describe('page load', () => {
  test('loads with title and no console errors', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/');
    await expect(page).toHaveTitle(/MA Facility Management Services/);
    expect(errors).toEqual([]);
  });

  test('all main sections exist', async ({ page }) => {
    await page.goto('/');
    for (const id of ['home', 'services', 'about', 'training', 'industries', 'contact']) {
      await expect(page.locator('#' + id)).toBeAttached();
    }
  });

  test('local assets and SEO files are served', async ({ request }) => {
    for (const path of ['/styles.css', '/lang.js', '/logo.jpg', '/robots.txt', '/sitemap.xml']) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
    }
  });

  test('no broken images', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('load');
    const broken = await page.$$eval('img', imgs =>
      imgs.filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src)
    );
    expect(broken).toEqual([]);
  });
});

test.describe('SEO', () => {
  test('JSON-LD is valid JSON', async ({ page }) => {
    await page.goto('/');
    const raw = await page.locator('script[type="application/ld+json"]').first().textContent();
    expect(() => JSON.parse(raw)).not.toThrow();
  });
});

test.describe('contact links', () => {
  test('tel, WhatsApp and email links are well-formed', async ({ page }) => {
    await page.goto('/');
    const hrefs = await page.$$eval('a[href]', as => as.map(a => a.getAttribute('href')));
    const tel = hrefs.filter(h => h.startsWith('tel:'));
    const wa = hrefs.filter(h => h.startsWith('https://wa.me/'));
    const mail = hrefs.filter(h => h.startsWith('mailto:'));
    expect(tel.length).toBeGreaterThan(0);
    expect(wa.length).toBeGreaterThan(0);
    expect(mail.length).toBeGreaterThan(0);
    tel.forEach(h => expect(h).toMatch(/^tel:\+91\d{10}$/));
    wa.forEach(h => expect(h).toMatch(/^https:\/\/wa\.me\/91\d{10}/));
  });
});

test.describe('language switch', () => {
  test('toggles English <-> Tamil and persists on reload', async ({ page }) => {
    await page.goto('/');
    const btn = page.locator('.lang-btn').first();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await btn.click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ta');
    await expect(btn).toHaveText('English');
    await expect(page).toHaveTitle(/[\u0B80-\u0BFF]/);

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ta');

    await page.locator('.lang-btn').first().click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle(/MA Facility Management Services/);
  });
});

test.describe('enquiry form', () => {
  test('required fields block an empty submit', async ({ page }) => {
    let submitted = false;
    page.on('request', r => { if (r.url().includes('formspree.io')) submitted = true; });
    await page.goto('/');
    await page.locator('#enquiry button[type="submit"]').click();
    await page.waitForTimeout(300);
    expect(submitted).toBe(false);
  });

  test('has expected fields and service options', async ({ page }) => {
    await page.goto('/');
    for (const name of ['name', 'email', 'phone', 'service', 'message']) {
      await expect(page.locator(`#enquiry [name="${name}"]`)).toBeAttached();
    }
    expect(await page.locator('#enquiry select[name="service"] option').count()).toBeGreaterThanOrEqual(9);
  });

  test('valid enquiry submits to Formspree', async ({ page }) => {
    await page.goto('/');
    await page.fill('#enquiry [name="name"]', 'Test User');
    await page.fill('#enquiry [name="phone"]', '9000000000');
    const [req] = await Promise.all([
      page.waitForRequest(r => r.url().includes('formspree.io')),
      page.locator('#enquiry button[type="submit"]').click(),
    ]);
    expect(req.method()).toBe('POST');
  });
});

test.describe('mobile navigation', () => {
  test('menu button toggles the menu', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mobile only');
    await page.goto('/');
    const menu = page.locator('#menu');
    await page.locator('.menu-btn').click();
    await expect(menu).toHaveClass(/open/);
    await page.locator('.menu-btn').click();
    await expect(menu).not.toHaveClass(/open/);
  });

  test('no horizontal scroll', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mobile only');
    await page.goto('/');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe('clients section', () => {
  test('lists the 10 clients and translates the heading', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#clients h2')).toHaveText('Our Happy Clients');
    await expect(page.locator('#clients .clients li')).toHaveCount(10);
    await page.locator('.lang-btn').first().click();
    await expect(page.locator('#clients h2')).not.toHaveText('Our Happy Clients');
    await expect(page.locator('#clients .clients li')).toHaveCount(10);
  });
});

test.describe('client reviews (Google Sheet)', () => {
  const SHEET = 'https://sheet.test/reviews.csv';
  const csv = [
    'Timestamp,Name,Company or area,Review,Rating,Approved',
    '1/1/2026,Anita,Porur,"Great, reliable team.\nVery professional.",5,yes',
    '1/2/2026,Spammer,Nowhere,Buy cheap stuff,1,no',
    '1/3/2026,Ravi,Guindy,"<img src=x onerror=window.__pwned=1>Nice service",4,YES',
    '1/4/2026,NoReview,Somewhere,,5,yes',
  ].join('\n');

  test('section stays hidden when no sheet is configured', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#reviews')).toBeHidden();
  });

  test('shows only approved reviews, newest first, safely', async ({ page }) => {
    await page.addInitScript(u => { window.__REVIEWS_SHEET_URL = u; window.__REVIEWS_FORM_URL = 'https://forms.test/x'; }, SHEET);
    await page.route(SHEET, r => r.fulfill({ status: 200, contentType: 'text/csv', body: csv }));
    await page.goto('/');
    const cards = page.locator('#reviews .review');
    await expect(cards).toHaveCount(2);
    await expect(cards.first()).toContainText('Nice service');
    await expect(cards.nth(1)).toContainText('Great, reliable team.');
    await expect(cards.nth(1)).toContainText('Anita');
    await expect(page.locator('#reviews')).not.toContainText('Buy cheap stuff');
    expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
    expect(await page.locator('#reviews img').count()).toBe(0);
    await expect(page.locator('#review-btn')).toHaveAttribute('href', 'https://forms.test/x');
  });

  test('stays hidden if the sheet cannot be loaded', async ({ page }) => {
    await page.addInitScript(u => { window.__REVIEWS_SHEET_URL = u; }, SHEET);
    await page.route(SHEET, r => r.fulfill({ status: 500, body: 'oops' }));
    await page.goto('/');
    await page.waitForTimeout(500);
    await expect(page.locator('#reviews')).toBeHidden();
  });
});

test.describe('happy clients list (Google Sheet)', () => {
  const SHEET = 'https://sheet.test/clients.csv';
  const csv = [
    'Timestamp,Client name,Approved',
    '1,Acme Towers,yes',
    '2,Hidden Co,no',
    '3,"<b onmouseover=window.__x=1>Bold Ltd</b>",Yes',
    '4,Acme Towers,yes',
  ].join('\n');

  test('keeps the names from index.html when no sheet is set', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#clients .clients li')).toHaveCount(10);
  });

  test('replaces them with approved sheet names, safely', async ({ page }) => {
    await page.addInitScript(u => { window.__CLIENTS_SHEET_URL = u; }, SHEET);
    await page.route(SHEET, r => r.fulfill({ status: 200, contentType: 'text/csv', body: csv }));
    await page.goto('/');
    const items = page.locator('#clients .clients li');
    await expect(items).toHaveCount(2);
    await expect(items.first()).toHaveText('Acme Towers');
    await expect(page.locator('#clients')).not.toContainText('Hidden Co');
    expect(await page.locator('#clients .clients b').count()).toBe(0);
  });

  test('keeps the names from index.html if the sheet fails', async ({ page }) => {
    await page.addInitScript(u => { window.__CLIENTS_SHEET_URL = u; }, SHEET);
    await page.route(SHEET, r => r.fulfill({ status: 500, body: 'oops' }));
    await page.goto('/');
    await page.waitForTimeout(500);
    await expect(page.locator('#clients .clients li')).toHaveCount(10);
  });
});

test.describe('Approved column is case-insensitive', () => {
  test('yes/Yes/YES show, no/No/NO and blanks stay hidden (clients and reviews)', async ({ page }) => {
    const C = 'https://sheet.test/c.csv', R = 'https://sheet.test/r.csv';
    const clients = ['Timestamp,Client Name,Approved',
      ',Alpha,yes', ',Bravo,Yes', ',Charlie,YES', ',Delta, yes ',
      ',Echo,no', ',Foxtrot,No', ',Golf,NO', ',Hotel,', ',India,maybe'].join('\n');
    const reviews = ['Timestamp,Name,Company or area,Review,Rating,Approved',
      ',A,X,Review A,5,yes', ',B,X,Review B,5,Yes', ',C,X,Review C,5,YES',
      ',D,X,Review D,5,no', ',E,X,Review E,5,No', ',F,X,Review F,5,NO', ',G,X,Review G,5,'].join('\n');
    await page.addInitScript(([c, r]) => { window.__CLIENTS_SHEET_URL = c; window.__REVIEWS_SHEET_URL = r; }, [C, R]);
    await page.route(C, x => x.fulfill({ status: 200, contentType: 'text/csv', body: clients }));
    await page.route(R, x => x.fulfill({ status: 200, contentType: 'text/csv', body: reviews }));
    await page.goto('/');
    await expect(page.locator('#clients .clients li')).toHaveText(['Alpha', 'Bravo', 'Charlie', 'Delta']);
    await expect(page.locator('#reviews .review')).toHaveCount(3);
    await expect(page.locator('#reviews')).not.toContainText('Review D');
  });
});
