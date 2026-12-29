# Local review, downloads and domain handoff

## Connect the existing clone from macOS

The original working folder has a second morffxx folder containing Git. Work from the clone below going forward. Do not run git init. Check your existing SSH identity first. Verify any first-use fingerprint with [GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints). A successful GitHub greeting can still exit with status 1.

```sh
cd "$HOME/Developer/morffxx/morffxx"
git status -sb
git remote -v
ssh -T git@github.com
git ls-remote origin HEAD refs/heads/main
```

If DNS fails, restore connectivity before changing keys. Only if authentication fails and you need a new key, use a passphrase and add the copied **public** key in GitHub settings. Never upload the private key.

```sh
mkdir -p "$HOME/.ssh"
key="$HOME/.ssh/morffxx_github"
if [ ! -e "$key" ] && [ ! -e "$key.pub" ]; then
  ssh-keygen -t ed25519 -C morffxx-github -f "$key"
fi
ssh-add --apple-use-keychain "$key"
pbcopy < "$key.pub"
open https://github.com/settings/ssh/new
```

After adding that new key, select it for this terminal session only if needed.

```sh
export GIT_SSH_COMMAND="ssh -o IdentitiesOnly=yes -i $HOME/.ssh/morffxx_github"
ssh -o IdentitiesOnly=yes -i "$HOME/.ssh/morffxx_github" -T git@github.com
```

Confirm the account and repository visibility. Review all commits and files, including sample rights. If origin/main advanced, stop and integrate its changes on the review branch before pushing. Never force.

```sh
cd "$HOME/Developer/morffxx/morffxx"
git fetch origin && git log --graph --oneline --all -20
git diff --check origin/main...HEAD
git diff --stat origin/main...HEAD
git diff origin/main...HEAD
```

With Node 24, Rust stable with rustfmt and Clippy, FFmpeg with libx264 and ffprobe installed, run this in the fresh clone. npm ci replaces installed dependencies in the current directory. Use only after dependency review.

```sh
cd "$HOME/Developer/morffxx/morffxx"
npm ci && node scripts/version.mjs v0.1.0 && npm run check
npm run start
```

Open http://127.0.0.1:3000 and /cli, check both editors, save, reopen, preview and export. Record 100 credits and 80 used in a test browser profile. Verify the warning persists after reload. Stop the server with Ctrl-C. Browser automation requires playwright-core and Chrome separately.

Only after review, push the review branch and open a pull request. No tag or release is needed.

```sh
(
  set -eu
  cd "$HOME/Developer/morffxx/morffxx"
  test "$(git remote get-url --push origin)" = git@github.com:MORFFXX/morffxx.git
  test "$(git branch --show-current)" = review/studio-0.1.0
  test -z "$(git status --porcelain)"
  git fetch origin
  git merge-base --is-ancestor origin/main HEAD
  git diff --check origin/main...HEAD
  git push -u origin review/studio-0.1.0
  open https://github.com/MORFFXX/morffxx/compare/main...review/studio-0.1.0
)
```

## Static site staging on Hostinger

Use morffxx.com for the showcase and reviewed downloads. Reserve morffxx.online for Studio. Keep that origin offline until the framework upgrade, live acceptance and service controls pass. Never expose the local API. For a hosted editor, separate the browser UI from authenticated render workers with explicit upload consent, quotas, cancellation, isolation and deletion policies.

Preview the two-file static site in a browser first. Check both phone and desktop sizes and the sample download. The site has no analytics, login or upload handler.

```sh
cd "$HOME/Developer/morffxx/morffxx"
SITE=$(node scripts/site.mjs) && open "$SITE/index.html"
```

In CloudPanel verify the VPS address, SSH port, site user, static site type, domain, exact document root and backup. Verify the SSH host key through the VPS console. The following macOS zsh block prompts for the connection and stages only two files in a new private folder under the site user's home. Confirm that home is outside the web root. It does not activate the website.

```sh
(
  set -eu
  cd "$HOME/Developer/morffxx/morffxx"
  read "HOST?Site user and host (user@host): "
  read "PORT?SSH port (usually 22): "
  SITE=$(node scripts/site.mjs)
  STAGE=$(ssh -p "$PORT" "$HOST" 'umask 077; mktemp -d "$HOME/morffxx-stage.XXXXXXXX"')
  echo "$STAGE"
  scp -P "$PORT" "$SITE/index.html" "$SITE/gravity-well.mp4" "$HOST:$STAGE/"
  (cd "$SITE" && shasum -a 256 index.html gravity-well.mp4) |
    ssh -p "$PORT" "$HOST" "cd '$STAGE' && sha256sum -c -"
)
```

After release approval, have the site owner switch the verified document root to a reviewed copy with appropriate static file permissions. Retain the prior root for rollback. Verify authoritative A and any AAAA records against the actual VPS, valid certificates for each enabled hostname, HTTPS redirects, video MIME type, range requests and absence of directory listings. Avoid wildcard routing to Studio. Test after activation.

```sh
dig +short A morffxx.com
dig +short AAAA morffxx.com
curl -fIL https://morffxx.com/
curl -fsS -D - -r 0-63 https://morffxx.com/gravity-well.mp4 -o /dev/null
```

## Downloads and upgrade offer

Start with a reviewed source release and CLI setup. The tag workflow drafts notes only. Before installer links, build each supported platform on its own runner, verify codec redistribution, sign binaries and notarize macOS builds, test clean install, offline rendering and uninstall, and attach verified packages, checksums, licenses and release notes to the approved release. Link exact versioned assets from the static page. No signed packages exist here.

Keep local rendering, full resolution, repeatable seeds and portable files open. Sell convenience through optional hosted batches, team queues, versioned preset libraries and opt-in AI matching. Pilot with three downloadable projects showing paired keyframes for AI creators, a repeatable CLI render for developers and a beat-timed transition for motion artists. Measure first successful export and voluntary upgrade interest before setting prices.

A paid wallet needs authenticated server records per account, idempotent credit grants and job reservations, provider usage reconciliation, failure refunds, a price preview and an explicit spending cap. Distinguish provider tokens from purchased credits. Warn at 20% and 5%, block unfunded paid jobs and keep offline rendering available. Never trust browser storage for entitlements.

## Funding model for validation

The static page proposes USD 3,000 for six months at $500 per month. This assumes a small capped beta, not unlimited rendering. Obtain quotes and benchmark cost per analysis, CPU/GPU minute, retained GB and delivered GB before accepting money. Keep sponsorship funds separate from prepaid balances. At one cent of provider usage per credit, a 1,000-credit pack would cost $10.50 before tax. The $0.50 fee is gross revenue. Model processing fees, refunds and support before deciding whether small packs are viable.

Plan one authenticated quote and reservation flow for Studio and scripts. Return the model, version, estimated provider usage, maximum credits, balance and quote expiry. Require an explicit limit and idempotency key to start. Store approved masks as versioned, consented project assets. Make custom node inputs declarative and bounded. Do not upload images by default. No billing endpoint or AI node ships with the estimate.
