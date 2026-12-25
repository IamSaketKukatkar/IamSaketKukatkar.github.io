# iamsaketkukatkar.github.io

My portfolio site: experience, projects, skills and contact. Live at **https://iamsaketkukatkar.github.io**.

It is a plain static site (HTML, CSS, a small amount of JavaScript and one WebGL background scene) served by GitHub Pages. There is no build step and no framework, so what is in this repository is exactly what visitors get.

## Files

| File | What it is |
|---|---|
| `index.html` | The whole page: hero, about, experience, projects, skills, contact |
| `assets/site.css` | All styles |
| `assets/site.js` | Mobile menu, scroll reveal, active nav link |
| `assets/scene.js` | The background: a small robot, built in code from plain shapes, that watches the pointer with its head and eyes. As the page scrolls it breaks into a cloud of glowing particles that re-forms into a shape for each section and each project, beside the text it belongs to. Has a pause button, and stays still for visitors who ask for reduced motion |
| `assets/vendor/` | three.js 0.170.0 (MIT licence, included), served from this site so no outside script is loaded |
| `assets/Saket_Kukatkar_Resume.pdf` | Résumé behind the "Resume" buttons |
| `assets/og.png` | Preview image shown when the link is shared |
| `404.html`, `assets/404.css` | Page shown for a wrong address |
| `favicon.svg`, `robots.txt`, `sitemap.xml` | Tab icon and search engine files |
| `scripts/check_site.py` | Checks the safety and correctness rules below |
| `.github/workflows/check.yml` | Runs every check on each change and once a week |

## Safety and correctness

- **Content Security Policy** on every page: scripts and styles may only come from this site (plus Google Fonts for the font files). No inline code, no plugins, and the page cannot make network requests.
- **No inline code anywhere.** No `<script>` blocks, `style=""` attributes or `onclick=""` handlers, so the policy above can be strict without breaking anything.
- **Links that open a new tab** use `rel="noopener noreferrer"`, so the other site cannot control this tab or see where the visitor came from.
- **Stale files are not possible.** The CSS and JS links carry a short hash of the file (`site.css?v=…`). Change the file and the hash must change, or the check fails.
- **The résumé PDF** is kept out of search results with `robots.txt`.

## Checks (run on every push, pull request and weekly)

1. `html-validate`: the HTML is valid and accessible (button types, no duplicate attributes, encoded characters).
2. `scripts/check_site.py`: the rules in the section above, plus every local file the pages point to exists.
3. `lychee`: every link on the site still works. The weekly run catches links that break later.

Run them locally:

```bash
npx html-validate index.html 404.html
python3 scripts/check_site.py
```

## Updating

Edit `index.html` or the files in `assets/`. If you change `site.css` or `site.js`, update the `?v=` value in `index.html` to the first 10 characters of the file's SHA-256 hash (`shasum -a 256 assets/site.css`). The check tells you the expected value if it is wrong.
