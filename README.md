# Resin & Silicone Calculator

Mobile-friendly web app for calculating Part A / Part B quantities from a Bambu Studio model volume (mm³).

## Files

| File | Purpose |
|------|---------|
| `index.html` | Single page, loads CSS + JS |
| `style.css` | Dark theme, mobile-first layout |
| `app.js` | All logic, localStorage persistence |
| `.nojekyll` | Prevents GitHub Pages Jekyll processing |

## Deploy to GitHub Pages

1. Create a new GitHub repo (e.g. `resin-calculator`).
2. Push the **contents** of this folder to the repo root:
   ```bash
   cd resin-calculator
   git init
   git add .
   git commit -m "Resin calculator web app"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/resin-calculator.git
   git push -u origin main
   ```
3. In the repo: **Settings → Pages → Source → Deploy from a branch → `main` / `/ (root)`**.
4. After ~1 min your site is live at:
   **`https://YOUR_USERNAME.github.io/resin-calculator/``**

## Add to Android home screen

1. Open the URL in Chrome.
2. Tap **⋮ → Add to Home screen**.
3. The calculator launches as a full-screen app with no browser chrome.

## Data

Profiles are stored in `localStorage` — they stay on your phone, no server needed.
Use **Export** to back up to a JSON file, **Import** to restore.

## Materials included

- **AQUARES Epoxy** — 100 : 50 by weight
- **EXTREM Silicone** — 1 : 1 by weight, with cylindrical mould geometry

Add more materials by editing `DEFAULT_PROFILES` in `app.js` or by importing a JSON file.
