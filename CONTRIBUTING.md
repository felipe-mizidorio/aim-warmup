# Contributing

## Branches

| Branch         | Purpose                                                                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `main`         | What is live. Published to https://felipe-mizidorio.github.io/aim-warmup/. Only receives pull requests from `develop`.                      |
| `develop`      | Integration branch. Every feature and fix goes here first. Published to https://felipe-mizidorio.github.io/aim-warmup/develop/ for testing. |
| `type/summary` | Short-lived work branches, created from `develop`, e.g. `feat/crouch-peek`, `fix/muted-sound`.                                              |

1. Create a branch from `develop`.
2. Open a pull request into `develop` and **squash** it once the checks pass.
3. To release, open a pull request from `develop` into `main` and use a **merge commit**, not a squash, so both branches keep the same history.

## Language

Code, comments, tests, commits, branches and pull requests are in English. The text players see in the game, and the README, are in Portuguese.

## Commits

Commits follow [Conventional Commits](https://www.conventionalcommits.org/): `type: description`, in the imperative, e.g. `feat: add crouch peek drill`.

Types: `feat`, `fix`, `refactor`, `perf`, `style`, `test`, `docs`, `build`, `ci`, `chore`, `revert`.

When a pull request is squashed, its title becomes the commit message, so the title follows the same format.

## Quality gates

These checks run on every pull request:

| Check               | What it covers                                              | Run it locally     |
| ------------------- | ----------------------------------------------------------- | ------------------ |
| Lint and unit tests | ESLint, Prettier and the unit tests                         | `npm run check`    |
| Browser tests       | Plays every mode in Chromium and fails on any console error | `npm run test:e2e` |
| PR policy           | Title format, and that only `develop` is merged into `main` | (GitHub only)      |

Setup (Node.js 22 or later):

```bash
npm install
npx playwright install chromium   # only for the browser tests
```

`npm run format` fixes the formatting. The game itself has no build step: Node.js is only needed for these tools.

## Publishing

`.github/workflows/deploy.yml` publishes both branches on every push to either of them: `main` at the root of the site and `develop` under `/develop/`. The test version saves its settings and history separately (see `js/storage.js`).

## Saved data

Settings and history live in each player's browser (`localStorage`). When renaming a stored key or value, keep reading the old one (see `levelKey` in `js/difficulty.js`), or players lose their progress.
