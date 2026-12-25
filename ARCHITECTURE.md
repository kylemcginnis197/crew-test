# Architecture

- `src/` is the whole app. `bin/build.js` copies it to `dist/` and stamps the commit.
- GitHub Pages serves the `gh-pages` branch. `staging/` and `production/` there are the two live versions, and each deploy is one commit.
- `bin/release.js` writes that branch, and only from GitHub Actions: the branch takes only commits with a `published-by-actions` check, which personal logins can't create. The publish and rollback jobs run a pinned commit of `bin/`, so code merged to `staging` can't publish to production. After changing `bin/release.js` or `bin/live.js`, commit it, then pin that commit in both workflows. `bin/rollback.js` starts the rollback workflow, which runs from the default branch. Rollback restores `production/` from an earlier deploy commit, so nothing is rebuilt. It skips versions that were rolled back before.
- `bin/live.js` waits until an address serves the version `gh-pages` holds.
- Branch rules are GitHub rulesets with no bypass. The `ci` check counts only when GitHub Actions reports it.
