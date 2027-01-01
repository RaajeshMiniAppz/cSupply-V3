# cSupply V3 — GitHub Actions deployment setup

This repository contains the isolated V3.13 source. It does **not** contain or migrate old cSupply data.

## 1. Create a dedicated private GitHub repository

Suggested name: `cSupply-V3`. Keep it PRIVATE. Do not upload secrets, Firebase Admin service-account keys, cPanel passwords, or SSH private keys into commits.

Push this extracted folder as the repository root. Example:

```powershell
git init
git add .
git commit -m "Initial V3 source and guarded deployment workflow"
git branch -M main
git remote add origin https://github.com/<YOUR_ACCOUNT>/cSupply-V3.git
git push -u origin main
```

## 2. Configure your cPanel hosting account

Ask the hosting provider whether SSH access is enabled on your cPanel plan and which hostname/port/user it uses.
Configure a **restricted SSH key** for deployment and verify its **server host key fingerprint out of band**.
Verify the true document root in cPanel → Domains / File Manager. Do **not** assume the path from earlier conversations.
The remote deployment path must be the full absolute path ending exactly in `/v3`. The script refuses to deploy without an existing `index.html` there.

## 3. GitHub → Settings → Secrets and variables → Actions

Set these **repository or environment secrets** (ideally environment-only):

- `V3_SSH_HOST` — SSH endpoint for hosting
- `V3_SSH_PORT` — SSH port (often 22, but confirm with host)
- `V3_SSH_USER` — restricted SSH/cPanel user
- `V3_SSH_PRIVATE_KEY` — private half of dedicated deployment key
- `V3_SSH_KNOWN_HOSTS` — verified known_hosts entry, **not blindly gathered with ssh-keyscan**
- `V3_REMOTE_DIR` — actual full document-root path `/.../v3`

GitHub → Settings → Environments → create `csupply-v3` with required reviewers before enabling release, to gate deployment.

## 4. Run

Normal `main` commits/PRs run test and build only.

To release: Actions → **cSupply V3 - Validate and Deploy** → Run workflow → type `DEPLOY-V3`.
Approve the protected environment when requested. The remote script archives the previous live V3 directory with a release-specific name, then atomically replaces `/v3/`. It does not remove old backups.

## 5. Failure recovery

On failure or unexpected regression, SSH into the server, identify the latest `v3.backup-<runId>-<attempt>` adjacent to `/v3`, move the current `/v3` into a quarantine name and move the chosen backup into `/v3`. Verify URL, documents and login afterward. NEVER rename the site root, V1, or V2.5.

## Important limitations

- This is **frontend deployment only**, not a Firebase Auth, claims, RTDB-rules or Functions deployment.
- V3.13 onboarding profile writes require verified V3 RTDB rules before live use.
- The workflow's smoke check tests public page availability, **not** authenticated workflows or mobile usability.
- If your hosting plan does not permit SSH command execution, this guarded deployment workflow will **not** run. A separately reviewed SFTP-only workflow is then needed. Do not loosen path protection as a workaround.
- Current V3 source lacks a package-lock.json; CI installs from package.json. Generate and commit a lockfile using `npm install`, then CI will automatically prefer `npm ci` for reproducibility.
