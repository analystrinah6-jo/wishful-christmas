# Wishful Christmas — Every Wish Has a Place

A responsive Christmas wonderland with a genuine Three.js 3D living room, animated tree lights, fireplace, snowfall, wishes, room customization, and invitation links.

## Run locally

Because this project uses JavaScript modules, run it through a local web server (not by double-clicking `index.html`).

### Option 1: VS Code Live Server
1. Open this folder in VS Code.
2. Install the **Live Server** extension.
3. Right-click `index.html` and choose **Open with Live Server**.

### Option 2: Python
From this folder, run:

```bash
python -m http.server 8000
```

Open `http://localhost:8000`.

## Features that work immediately
- Interactive 3D Christmas living room (drag to orbit, scroll to zoom).
- Tree with ornaments, glowing star, animated lights and gifts.
- Animated fireplace and falling snow outside the window.
- Create multiple named trees.
- Add wishes with a name, message and decoration.
- Customize room name and tree colour theme.
- Local persistence using browser localStorage.
- Shareable room URL format using `?room=ROOM_ID`.
- Responsive layout and original synthesized bell-like music toggle.

## Enable cross-device shared wishes (Supabase)

Without a backend, browser storage is local to one browser/device. The share link opens the room ID, but guests on another device cannot see or save the same wishes until cloud storage is configured.

1. Create a project at https://supabase.com.
2. Open the SQL Editor and run `supabase-setup.sql`.
3. In `app.js`, set `SUPABASE_URL` and `SUPABASE_ANON_KEY` to your project's Project URL and anon/public key.
4. Deploy the website. Do not put a service-role key in browser code.
5. For a production release, add authentication or anti-spam controls and tighten the public database policies.

## Deploy to GitHub Pages
1. Create a GitHub repository and upload the contents of this folder.
2. In the repository, open **Settings → Pages**.
3. Choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
4. Wait for the Pages URL to appear.
5. If you configure Supabase, add your deployed site URL to the allowed redirect/origin settings if needed.

## Project structure

```text
wishful-christmas/
├── index.html
├── styles.css
├── app.js
├── supabase-setup.sql
└── README.md
```

## Notes
- Three.js and OrbitControls are loaded from jsDelivr, so an internet connection is needed.
- The room is built from original procedural 3D geometry; no external 3D asset files are required.
- The background sound is synthesized in-browser and starts only after a visitor presses the music button.
- The local demo is ready to explore; cloud sharing requires the optional Supabase setup above.
