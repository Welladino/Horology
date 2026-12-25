# Publish the Docker images

For the repository owner. Publishes the images that `./horology setup` downloads, so people don't have to build them.

**Status:** no image has been published yet, and the workflow hasn't run on GitHub. Until the first run, `./horology setup` builds the images locally.

| Image | Built from |
| --- | --- |
| `ghcr.io/welladino/horology-document-graph` | `mcp-servers/document-graph/Dockerfile` |
| `ghcr.io/welladino/horology-gateway` | `mcp-servers/mcp-gateway/Dockerfile`, with the example policy |
| `ghcr.io/welladino/horology-migrate` | `ops/local/migrate.Dockerfile` |

Each is built for `linux/amd64` and `linux/arm64`, and tagged `latest`, the release number from `release.json`, and the commit SHA. The `SHA-amd64` and `SHA-arm64` tags are the two halves of each image.

[`publish-images.yml`](../../../.github/workflows/publish-images.yml) builds and checks all six before it pushes any: the image checks, then Trivy for fixable HIGH and CRITICAL vulnerabilities, secrets and forbidden licences. Only the last job can write packages. It uses GitHub's own token, so there is no secret to add.

The gateway Dockerfile copies `policy.cloud.json`, which names one owner's Supabase project. The workflow replaces that file with `policy.example.json` before building, and stops if the built image holds anything else. **Never push a gateway image built by hand from a normal clone.**

## Prerequisites

- The changes are on `main` and CI passes.
- `release.json` has the release number you are publishing.

## Publish a release

The tag must match `release.json`, or the workflow stops. For release 2:

```bash
git switch main
git pull
git tag release-2
git push origin release-2
```

To publish `main` without a tag, open **Actions → Publish images → Run workflow** and choose `main`. On any other branch the same button builds and checks but doesn't publish.

**Expected result:** six build jobs and **Publish to GHCR** are green.

## Make the packages public, first time only

A new GHCR package starts private, and nobody else can download it. For each of the three packages:

1. On GitHub, open the Welladino profile, then **Packages**, and choose the package.
2. Open **Package settings**, then **Change visibility**, and choose **Public**. GitHub doesn't let you make a public package private again.

## Verify

Signed out of GHCR, so you see what other people see:

```bash
docker logout ghcr.io
docker buildx imagetools inspect ghcr.io/welladino/horology-document-graph:latest
docker buildx imagetools inspect ghcr.io/welladino/horology-gateway:latest
docker buildx imagetools inspect ghcr.io/welladino/horology-migrate:latest
```

Each lists `linux/amd64` and `linux/arm64`. `denied` or `unauthorized` means the package is still private.

## Recover

- **A check failed:** nothing was pushed. Fix the cause on `main`, then run again.
- **The push stopped partway:** run the workflow again. It moves the same tags.
- **A bad release went out:** publish a fixed commit, which moves `latest`. People can stay on a good version meanwhile by setting `HOROLOGY_IMAGE_TAG` in `ops/local/.env` to its commit SHA.
