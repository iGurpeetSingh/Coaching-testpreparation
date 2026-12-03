# ALIENS COMPANY — Coaching Cloud

A unified React + Vite frontend foundation for three connected workspaces:

- **AdmitCRM** — admissions and enquiry management
- **TutorDesk** — teachers, lessons and student management
- **DoubtDesk** — student learning and AI tutoring

## Run locally

```bash
npm install
npm run dev
```

Create a production build:

```bash
npm run build
npm run preview
```

## Current implementation scope

This repository currently contains the responsive frontend foundation, shared navigation, workspace landing screens, feature routes, empty states and the lavender design system.

The database provider, authentication provider, institute records, owner UID, AI provider, messaging provider, storage and payment integrations are intentionally not configured yet. No production records or fabricated dashboard statistics are included. Actions that require persistence or external services display a setup notice and do not pretend to save or send data.

## Deployment

The project is configured for Vercel with Vite output in `dist` and SPA route rewrites.

## Design tokens

The core light palette follows the supplied Python repository's lavender theme:

- Background: `#fbf9ff`
- Panels: `#ffffff`
- Soft panel: `#f8f5fd`
- Borders: `#e9e2f2`
- Text: `#342d43`
- Muted text: `#91899f`
- Accent: `#8964c6`
- Accent dark: `#7050aa`
