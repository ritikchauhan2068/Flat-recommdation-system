# Gurgaon Real Estate Analytics App (Flask + HTML + CSS for Vercel)

This folder is a standalone, Vercel-ready Flask + HTML + CSS version of the app with all datasets and features preserved.

## Deploy on Vercel

1. Push this repository (or the contents of `flask_app/`) to GitHub.
2. Import the project into Vercel.
3. If pushing the whole repo, set **Root Directory** to `flask_app` in Vercel Project Settings.
4. Leave Build/Output settings at default (`vercel.json` routes all requests to `api/index.py` using `@vercel/python`).
5. Click **Deploy**.

## Run Locally

```bash
cd flask_app
pip install -r requirements.txt
python app.py
```

Open `http://localhost:5000`.
