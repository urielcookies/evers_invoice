# EversInvoice

A simple invoice maker that runs in your browser and creates professional PDF invoices. Built with Astro.

## 🚀 Project Structure

```text
/
├── src
│   ├── layouts
│   │   └── Layout.astro
│   └── pages
│       └── index.astro
├── astro.config.mjs
└── package.json
```

To learn more about the folder structure of an Astro project, refer to [our guide on project structure](https://docs.astro.build/en/basics/project-structure/).

## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `npm install`             | Installs dependencies                            |
| `npm run dev`             | Starts local dev server at `localhost:4321`      |
| `npm run build`           | Build your production site to `./dist/`          |
| `npm run preview`         | Preview your build locally, before deploying     |
| `npm run astro ...`       | Run CLI commands like `astro add`, `astro check` |
| `npm run astro -- --help` | Get help using the Astro CLI                     |

## 📱 Install & offline (PWA)

The app is installable (Settings ⚙ → Install app) and works offline. `@vite-pwa/astro` (configured in `astro.config.mjs`) generates `manifest.webmanifest` and a service worker (`sw.js`) that caches the built app. It's only active in production builds (`npm run build && npm run preview`), not `npm run dev`.

- **Updates:** a new deploy is picked up the next time the app is opened online; the page reloads itself once (the invoice draft is saved first).
- **Emergency off-switch:** if the service worker ever misbehaves, add `selfDestroying: true` to `AstroPWAIntegration({ ... })` and deploy. Each device removes the service worker on its next visit and the site becomes a plain website again.

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).
