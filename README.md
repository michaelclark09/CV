# Michael Clark

QA Engineer based in Sunderland, UK. Manual and automation testing (Cypress, Playwright, Postman), with 4+ years on complex SaaS products.

This repository is my CV, published as a static site with [GitHub Pages](https://pages.github.com/).

**Email:** [michaelclarkwork@live.co.uk](mailto:michaelclarkwork@live.co.uk)

## Preview

Open `index.html` in a browser, or from this folder:

```
python -m http.server 8000
```

Then visit [http://localhost:8000](http://localhost:8000).

## Tests

Playwright tests live in `tests/`. Run them with `npm test`. They test the live site unless `BASE_URL` is set.

Each run also writes `test-status.json`, which the [test status page](https://michaelclark09.github.io/CV/test-status.html) displays. On GitHub, the tests run after every deploy, then the site is published again with the new results. To preview the page locally, run the tests, start the local server above and open [http://localhost:8000/test-status.html](http://localhost:8000/test-status.html).
