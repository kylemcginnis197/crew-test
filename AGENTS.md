# crew-test

A one-page word counter, used to test the pipeline: branch rules, CI, deploys and rollback. This repo is public: commit no private data, client names or internal links.

## Commands

- `bin/setup`: run once in each worktree. It copies `.env` from the main worktree, picks a free port and installs packages. Needs Node 24.15 or newer.
- `npm run dev`: builds, then serves the app on this worktree's port.
- `npm test`: runs every test.
- `npm run test:mutation`: mutates the lines of `src/` this branch changed since `origin/staging`. It fails when under 80% of the mutants are caught.
- `npm run rollback`: puts the last good production version back and waits until it is live. It starts the rollback workflow on GitHub, so it needs `gh` signed in with Contents write.

## Shipping

- Branch from `staging` and open the PR to `staging`. CI must pass.
- To ship, open a PR from `staging` to `main`. It also needs the `kyle-approved` status on its newest commit.
- A merge deploys by itself: [staging](https://kylemcginnis197.github.io/crew-test/staging/), [production](https://kylemcginnis197.github.io/crew-test/production/). `version.txt` at each address holds its commit.
- After a rollback, `main` still holds the bad code. Fix it there before the next ship.
