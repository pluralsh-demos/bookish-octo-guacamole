# Agent notes: Heist

- Game rules live ONLY in `src/engine/` (pure reducer + `isLegal`). UI and bots must dispatch engine actions; never
  mutate state elsewhere. Bots may only read `state.seen[bot]` + public info.
- Verify changes with `npm run lint && npm test && npm run build`; chart with `helm lint charts/heist --strict`.
- Image: `ghcr.io/pluralsh-demos/bookish-octo-guacamole` (CI pushes `latest` + short SHA on `main`).
- Plural CD manifests: `deploy/plural/` (GitRepository + ServiceDeployment, applied to the mgmt cluster `infra` ns).
- Docker Hub pulls may be blocked in sandboxed dev environments; CI builds the image on every PR.
