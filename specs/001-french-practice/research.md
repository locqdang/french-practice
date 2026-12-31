# Research decisions

- Use Vue 3 and TypeScript as requested, with [Vue TypeScript guidance](https://vuejs.org/guide/typescript/overview.html) and [Vite](https://vite.dev/guide/). [`express.static`](https://expressjs.com/en/starter/static-files.html) serves the compiled assets only. Backend runs erasable TypeScript on [Node 24](https://nodejs.org/dist/latest-v24.x/docs/api/typescript.html), with separate static type checking.
- MongoDB driver over an ORM: explicit projections and guarded single-document updates are enough. [Node driver update methods](https://www.mongodb.com/docs/drivers/node/current/crud/update/modify/).
- Node crypto scrypt over plaintext environment authentication or external accounts. [Node crypto documentation](https://nodejs.org/api/crypto.html). Production uses a provisioned hash, not a plaintext password in runtime configuration.
- Playwright desktop plus touch emulation for local verification, with separate physical phone deployment smoke. [Playwright emulation](https://playwright.dev/docs/emulation).
