# Contributing

Use a Node.js version from the CI matrix. From the repository root, run:

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm build
corepack pnpm test
npm run test:pack
```

For a bug report, include the package version, Node.js version, a minimal invocation of `defaults`, and the expected and actual results.
