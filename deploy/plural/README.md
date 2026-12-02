# Plural CD deployment

| File | What it is |
|---|---|
| `git-repository.yaml` | `GitRepository` registering this repo with Plural CD |
| `service-deployment.yaml` | `ServiceDeployment` that deploys `charts/heist` from `main` to a target cluster, with Helm value overrides |

Both follow the conventions of the Plural management repo: CRs live in the `infra` namespace of the
management cluster and reference a `Cluster` CR by handle.

## Before applying

Fill in the placeholders in `service-deployment.yaml` (search for `PLACEHOLDER`):

- `<TARGET_CLUSTER>`: Plural cluster handle, e.g. `ekslab-dev` or `ekslab-prod`
- `<TARGET_NAMESPACE>`: namespace for the game, e.g. `heist`
- `<INGRESS_HOST>`: public hostname. The ingress uses class `nginx` and the `letsencrypt-prod` ClusterIssuer;
  adjust if the target cluster differs.

## Applying

Either way works:

1. **GitOps (recommended):** copy both files into the infra repo's `bootstrap/` folder (e.g.
   `bootstrap/apps/heist.yaml`). The root bootstrap service picks them up.
2. **Directly:** `kubectl apply -f deploy/plural/` against the management cluster.

Plural then clones `charts/heist` at `main`, renders it with Helm and syncs it to the target cluster. A new
commit on `main` that changes the chart triggers a redeploy. New images under the `latest` tag are pulled on
the next pod restart because `pullPolicy: Always`. Pin `image.tag` to a short SHA for fully reproducible rollouts.

## Private image

If the GHCR package is private, either make it public (GitHub → org **Packages** → `bookish-octo-guacamole` →
**Package settings** → **Change visibility** → Public), or create a pull secret in the target namespace and
uncomment `imagePullSecrets` in `service-deployment.yaml`:

```sh
kubectl -n <TARGET_NAMESPACE> create secret docker-registry ghcr-pull \
  --docker-server=ghcr.io --docker-username=<github-user> --docker-password=<PAT with read:packages>
```
