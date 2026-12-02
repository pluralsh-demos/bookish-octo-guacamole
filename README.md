# 💰 Heist

A beginner-friendly browser card game of **memory and bluffing**. Finish each round with the **lowest total**
of your 4 face-down cards, steal good cards from your rivals, and call **HEIST!** when you think you're lowest.

Play against 1–3 bots (🦊 Foxy Fiona, 🐙 Octo Otto, 🐈‍⬛ Shadow Cat). Everything runs in the browser, with no backend.

## How to play (short version)

| Card | Points |
|---|---|
| Ace | 1 |
| 2–10 | face value |
| Jack / Queen | 11 / 12 |
| Black King ♠♣ | 13 |
| **Red King ♥♦** | **−2** |

- You get 4 face-down cards and see your two leftmost for 5 seconds.
- On your turn, either **draw from the deck** (then swap it into your row or discard it), or **take the top discard**
  and swap it in.
- Discarding a card **drawn from the deck** may trigger its power: 7/8 👁️ Peek at your own card · 9/10 🕵️ Spy on
  an opponent's card · J 🔀 Blind Swap · Q 👑 Seen Swap.
- Call **HEIST!** at the start of your turn. Everyone else gets one last turn and your cards are protected from swaps.
  Lowest total wins the round. If the caller wasn't lowest (or tied), they take a **+10 penalty**.
- Scores add up across rounds. **First to 100 loses**, and the lowest score then wins the match.

The game includes an illustrated rules screen, a values/powers legend, an action log, an Easy mode
(remembers values you've seen), sound effects (with mute), and a phone-friendly layout.

## Run locally

Requires Node.js 24+.

```sh
npm ci
npm run dev        # http://localhost:5173
```

Other scripts:

```sh
npm test           # Vitest unit tests for the game engine and bots
npm run lint       # ESLint
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
npm run format     # Prettier
```

## Project layout

```
src/engine/        Pure game logic, no React
  reducer.ts       (state, action) => state — the only way state changes
  rules.ts         legality checks (isLegal), helpers used by UI + bots
  bots.ts          bot AI; uses only what the bot has legitimately seen (state.seen)
  powers.ts        power registry (7–Q), the extension point for new powers
  log.ts           structured log events → plain English per viewer
  engine.test.ts   Vitest suite
src/ui/            React components (board, rules, results, standings, personas, sound)
nginx/             nginx config for the container
charts/heist/      Helm chart
deploy/plural/     Plural CD GitRepository + ServiceDeployment
```

The engine is deterministic (a seeded PRNG lives in state), and every player action goes through
`reducer` + `isLegal`. Bots use the same actions as humans. The UI decides nothing about the rules.

**Extending.** To add a power such as a future Joker, add a `PowerKind` and entry in `powers.ts`, map the card in
`powerForCard`, then add an action plus legality check (`rules.ts`) and a reducer case. Online multiplayer can reuse
the reducer as-is on a server; the log is already formatted per viewer.

## Docker

The multi-stage build compiles with Node, then serves `dist/` from `nginxinc/nginx-unprivileged` as a non-root
user on **port 8080** (SPA fallback, gzip, immutable caching for hashed assets, no-cache `index.html`, `GET /healthz`).

```sh
docker build -t ghcr.io/pluralsh-demos/bookish-octo-guacamole:dev .
docker run --rm -p 8080:8080 ghcr.io/pluralsh-demos/bookish-octo-guacamole:dev
curl localhost:8080/healthz   # ok
```

### CI / image publishing

`.github/workflows/ci.yml` does the following:

- **Pull requests:** lint, test, build, `helm lint`/`helm template`, and a Docker build without pushing.
- **Push to `main`:** all of the above, then pushes `ghcr.io/pluralsh-demos/bookish-octo-guacamole` tagged
  `latest` and with the short commit SHA, using the built-in `GITHUB_TOKEN` (`packages: write`).

## Helm

```sh
helm lint charts/heist
helm template heist charts/heist

helm upgrade --install heist charts/heist -n heist --create-namespace \
  --set ingress.enabled=true \
  --set ingress.className=nginx \
  --set 'ingress.hosts[0].host=heist.example.com' \
  --set 'ingress.hosts[0].paths[0].path=/' \
  --set image.tag=<short-sha>      # optional: pin a specific build

kubectl -n heist port-forward svc/heist 8080:80   # if no ingress
helm test heist -n heist
```

The chart includes a Deployment (non-root, read-only root filesystem with `emptyDir`s for nginx temp/cache dirs,
all capabilities dropped, `/healthz` probes), a ClusterIP Service (80 → 8080), an optional Ingress, an optional HPA,
and a ServiceAccount. See [`charts/heist/values.yaml`](charts/heist/values.yaml) for every option.

### Private image

GHCR packages may start out **private**. Either make the package public (GitHub → org **Packages** →
`bookish-octo-guacamole` → **Package settings** → **Change visibility**), or create a pull secret and pass it to
the chart:

```sh
kubectl -n heist create secret docker-registry ghcr-pull \
  --docker-server=ghcr.io --docker-username=<github-user> --docker-password=<PAT with read:packages>
helm upgrade --install heist charts/heist -n heist --set 'imagePullSecrets[0].name=ghcr-pull'
```

## Deploying with Plural CD

[`deploy/plural/`](deploy/plural) contains the following:

- `git-repository.yaml`: a `GitRepository` CR pointing Plural at this repo.
- `service-deployment.yaml`: a `ServiceDeployment` CR that deploys `charts/heist` from the `main` branch to a
  target cluster, with Helm value overrides (image, ingress, TLS).

Fill in the placeholders (`<TARGET_CLUSTER>`, `<TARGET_NAMESPACE>`, `<INGRESS_HOST>`), then add both files to the
management repo's `bootstrap/` folder (or `kubectl apply` them to the management cluster). After that, any change
to `charts/heist` on `main` rolls out automatically through Plural. See
[`deploy/plural/README.md`](deploy/plural/README.md) for details.
