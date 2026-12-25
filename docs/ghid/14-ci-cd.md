# 14. CI/CD: teste la fiecare push, deploy la fiecare versiune

**CI/CD** e un program care rulează singur la fiecare push pe GitHub:
- **CI** (continuous integration): rulează testele, lint-ul și build-ul pe un calculator al GitHub-ului. Dacă ceva pică, ai un X roșu la commit.
- **CD** (continuous deployment): când faci o versiune nouă și testele trec, pune codul pe server.

Programul ăsta e **GitHub Actions**. Pașii lui sunt scriși în `.github/workflows/ci-cd.yml`. Un fișier de felul ăsta se numește **workflow**, iar fiecare bloc din el se numește **job**.

```mermaid
flowchart LR
  P["versiune nouă: tag v1.1.0"] --> A[job api: mvn test]
  P --> W[job web: lint, test, build]
  A --> D{amândouă verzi?}
  W --> D
  D -->|nu| X[X roșu, nimic pe server]
  D -->|da| S[job deploy: ssh pe server]
  S --> SH[deploy.sh: git checkout + compose up]
  SH --> H[verifică /api/health]
```

## Versiunile

Lucrezi pe laptop, unde vezi modificările imediat. Pe server ajunge doar o **versiune**: un pachet de modificări cu un număr, de exemplu `1.1.0`.

- **Unde o vezi:** pe ecran mare, în stânga jos, sub numele tău; pe telefon, în Profil, la „Aplicația”. Pe laptop scrie `v1.1.0 · local`, ca să nu o confunzi cu aplicația live.
- **Ce îți dă:** știi exact ce rulează pe telefon și poți reveni la o versiune veche.

Cum crește numărul:

| Ce ai schimbat | Exemplu |
|---|---|
| ceva nou în aplicație | `1.0.0` → `1.1.0` |
| doar reparații | `1.1.0` → `1.1.1` |

Un **tag** e un nume pus pe un commit. Tag-ul `v1.1.0` înseamnă „acesta e codul versiunii 1.1.0”.

### Faci o versiune nouă

1. Schimbi `version` în `web/package.json`. De aici își ia aplicația numărul.
2. Faci commit și push pe `main`. Rulează testele; pe server nu se schimbă nimic.
3. Faci versiunea pe GitHub, cu lista noutăților. Comanda pune și tag-ul, iar tag-ul pornește deploy-ul:

   ```bash
   gh release create v1.1.0 --repo developedbyflow/macro-mate-v1 --target main --title v1.1.0 --notes "Ce e nou"
   ```

   Caută: linkul versiunii, apoi în **Actions** o rulare pornită de `v1.1.0`.

Dacă tag-ul și numărul din `web/package.json` nu sunt la fel, rularea se oprește cu `The tag is …` și pe server nu ajunge nimic.

## Ce rulează la fiecare push

| Job | Ce face | Când |
|---|---|---|
| `api` | instalează Java 25 și rulează `mvn test`; testele își pornesc singure câte un Postgres 18 | la orice push pe `main`, la orice versiune și la orice pull request spre `main` |
| `web` | `pnpm install`, `pnpm lint`, `pnpm test`, `pnpm build` (cu `tsc -b`) | la fel |
| `deploy` | intră pe server cu SSH și rulează `deploy/deploy.sh` | doar la o versiune (tag `v…`), doar dacă `api` și `web` au trecut |

`api` și `web` rulează în paralel. `deploy` le așteaptă pe amândouă (`needs: [api, web]`).

La un **pull request** rulează doar testele: vezi dacă ramura strică ceva înainte s-o unești în `main`.

## Ce face `deploy.sh` pe server

```bash
git fetch --quiet --tags origin main
git checkout --quiet --detach "$target"
docker compose -f compose.prod.yaml up -d --build --remove-orphans
```

1. Aduce de pe GitHub commit-urile noi.
2. Trece exact pe commit-ul care a trecut testele. GitHub îi trimite id-ul lui, cele 40 de caractere din `git log`. Două versiuni făcute una după alta se instalează în ordine.
3. Reconstruiește imaginile și reface containerele care s-au schimbat. Migrările bazei (Flyway) rulează singure la pornirea API-ului.
4. Întreabă API-ul `/api/health`, din containerul `web`, din 2 în 2 secunde, cel mult 5 minute. Dacă răspunde, șterge imaginile vechi și iese cu succes. Dacă nu, afișează ultimele 50 de rânduri din logurile API-ului și iese cu eroare, iar job-ul din GitHub devine roșu.

După `deploy.sh`, GitHub mai verifică o dată `https://macromate.developedbyflow.com/api/health`, de pe internet.

Cât durează: 2–4 minute pentru teste, apoi 1–3 minute pentru build pe server. Aplicația e oprită cât pornește containerul nou, cam un minut.

## Cheia de deploy: poate face un singur lucru

GitHub intră pe server cu o cheie SSH separată, făcută doar pentru el. Pe server, cheia e scrisă în `~/.ssh/authorized_keys` așa:

```
command="/opt/macromate/deploy/deploy.sh",restrict ssh-ed25519 AAAA… github-actions-deploy
```

- `command="…"`: oricine intră cu cheia asta rulează doar `deploy.sh`, orice ar cere. Ce cere ajunge în `deploy.sh` ca `SSH_ORIGINAL_COMMAND`.
- `restrict`: fără terminal, fără redirecționări de porturi.
- `deploy.sh` acceptă doar un id de commit de 40 de caractere (`0-9a-f`). Orice altceva e refuzat cu `Expected a full commit id`.

Dacă cineva fură cheia din GitHub, tot ce poate face e să pună pe server un commit care există deja în repo.

Cheia ta personală (`~/.ssh/id_ed25519`) rămâne neatinsă: cu ea intri tu, cu terminal, ca până acum.

## Setările din GitHub

| Nume | Fel | Ce e |
|---|---|---|
| `DEPLOY_SSH_KEY` | secret | partea privată a cheii de deploy |
| `DEPLOY_KNOWN_HOSTS` | secret | amprenta serverului, ca GitHub să știe că vorbește cu serverul tău și nu cu altul |
| `DEPLOY_HOST` | variabilă | IP-ul serverului |

Un **secret** nu se mai poate citi după ce l-ai salvat, nici de tine; GitHub îl ascunde și din loguri. O **variabilă** se vede.

Cât timp `DEPLOY_HOST` nu e setată, job-ul `deploy` e sărit (`skipped`), iar testele rulează în continuare.

## Configurarea, o singură dată

Toate comenzile sunt pe **laptop**, în afară de cea marcată „pe server”. `IP_SERVER` e adresa IPv4 a serverului tău.

1. Faci cheia de deploy, fără parolă (GitHub n-are cine s-o tasteze):

   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/macromate_deploy -N "" -C "github-actions-deploy"
   ```

   Caută: `Your identification has been saved in …/macromate_deploy`.

2. Pui partea publică pe server, cu `command=` și `restrict`:

   ```bash
   ssh ubuntu@IP_SERVER "echo 'command=\"/opt/macromate/deploy/deploy.sh\",restrict $(cat ~/.ssh/macromate_deploy.pub)' >> ~/.ssh/authorized_keys && tail -1 ~/.ssh/authorized_keys"
   ```

   Caută: un rând care începe cu `command="/opt/macromate/deploy/deploy.sh",restrict ssh-ed25519` și se termină cu `github-actions-deploy`.

3. Pe server, aduci commit-ul care conține `deploy.sh`:

   ```bash
   cd /opt/macromate && git pull
   ```

   Caută: `deploy/deploy.sh` în lista de fișiere noi.

4. Încerci cheia de pe laptop, ca GitHub:

   ```bash
   ssh -i ~/.ssh/macromate_deploy -o IdentitiesOnly=yes ubuntu@IP_SERVER
   ```

   Caută: `Deploying …`, mesajele lui compose, apoi `Deployed …`. Conexiunea se închide singură.

5. Te loghezi în GitHub CLI, dacă n-ai făcut-o:

   ```bash
   gh auth login
   ```

   Alegi `GitHub.com`, `HTTPS`, apoi `Login with a web browser`.

6. Pui cele trei setări:

   ```bash
   gh secret set DEPLOY_SSH_KEY --repo developedbyflow/macro-mate-v1 < ~/.ssh/macromate_deploy
   ```

   ```bash
   ssh-keyscan -t ed25519 IP_SERVER | gh secret set DEPLOY_KNOWN_HOSTS --repo developedbyflow/macro-mate-v1
   ```

   ```bash
   gh variable set DEPLOY_HOST --repo developedbyflow/macro-mate-v1 --body IP_SERVER
   ```

   Caută: `✓ Set Actions secret …` și `✓ Created variable DEPLOY_HOST`.

7. Ștergi de pe laptop partea privată a cheii de deploy. Acum e în GitHub, iar pe laptop nu-ți mai trebuie:

   ```bash
   rm ~/.ssh/macromate_deploy
   ```

8. Pornești workflow-ul de mână, prima dată, cu o versiune care există:

   ```bash
   gh workflow run ci-cd.yml --ref v1.0.0 --repo developedbyflow/macro-mate-v1 && sleep 5 && gh run watch --repo developedbyflow/macro-mate-v1
   ```

   Caută: `✓ API tests`, `✓ Web lint, tests and build`, `✓ Deploy to production`.

## Unde te uiți

- Pe GitHub, tab-ul **Actions**: fiecare rulare, cu pașii și logurile lor.
- La fiecare commit, lângă mesaj: o bifă verde sau un X roșu.
- Pe pagina repo-ului, în dreapta, **Deployments → production**: ce commit e acum pe server.
- În terminal: `gh run list --repo developedbyflow/macro-mate-v1`.

## Când ceva nu merge

| Simptom | Te uiți la | Ce faci |
|---|---|---|
| X roșu la `API tests` sau `Web lint, tests and build` | logul job-ului, în Actions | repari testul pe laptop, rulezi testele din [README](../../README.md), dai push din nou. Dacă a picat la o versiune, faci alta, cu numărul următor. Pe server nu s-a schimbat nimic |
| `Permission denied (publickey)` la deploy | rândul din `authorized_keys` de pe server, secretul `DEPLOY_SSH_KEY` | repeți pașii 1, 2 și 6 cu o cheie nouă |
| `Host key verification failed` | secretul `DEPLOY_KNOWN_HOSTS` | apare după o reinstalare a serverului: rulezi iar comanda cu `ssh-keyscan` din pasul 6 |
| `The API did not answer /api/health` | ultimele rânduri din logul job-ului (sunt logurile API-ului) | des: o migrare care pică. Repari și faci o versiune nouă; sau revii la cea veche, mai jos |
| `deploy` apare `skipped` | ce a pornit rularea și variabila `DEPLOY_HOST` | la un push pe `main` e normal, pornește doar la o versiune. Altfel: `gh variable list --repo developedbyflow/macro-mate-v1` |

## Revii la o versiune veche

De pe laptop, cu numărul versiunii bune (merge de la `v1.0.0` încolo):

```bash
gh workflow run ci-cd.yml --ref v1.0.0 --repo developedbyflow/macro-mate-v1
```

Caută: în **Actions**, o rulare nouă pe `v1.0.0`, apoi numărul vechi în aplicație.

Sau direct pe server, cu id-ul complet al commit-ului bun (îl iei din `git log` sau din GitHub):

```bash
/opt/macromate/deploy/deploy.sh ID_COMMIT_COMPLET
```

Fără argument, `deploy.sh` pune ultima versiune. O migrare deja rulată nu se anulează la revenire; codul vechi trebuie să meargă cu baza nouă.
