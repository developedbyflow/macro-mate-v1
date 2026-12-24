# MacroMate

PWA de nutriție: alimente cu note pentru glicemie, proteină și volum, rețete cu variante, meal plan-uri pe o zi, jurnal de calorii, listă de cumpărături și generare de rețete cu AI. Merge pe telefon, offline, cu camera.

- Ce face și de ce: [docs/spec.md](docs/spec.md)
- Cum funcționează pe dinăuntru, pas cu pas: [docs/ghid/](docs/ghid/README.md)

## Ce e în proiect

| Folder | Ce e |
|---|---|
| `api/` | API-ul: Java 25, Spring Boot 4.1, Hibernate, PostgreSQL. Detalii în [api/README.md](api/README.md). |
| `web/` | Aplicația din telefon: React + TypeScript + Vite, TanStack Router, Dexie, shadcn/ui, PWA. |
| `deploy/` | Ce rulează pe VPS: Docker Compose, Caddy, scriptul de backup. |
| `docs/` | Specificația și ghidul. |
| `compose.yaml` | Postgres pentru dezvoltare, pe portul 5491. |

## Pornire locală

Ai nevoie de Docker, JDK 25, Maven, Node 22 și pnpm.

Totul dintr-o comandă: Postgres, API-ul și aplicația, pe `http://localhost:5173`. `Ctrl+C` le oprește pe toate trei:

```bash
./dev.sh
```

Sau pe rând, fiecare în terminalul lui. Pornești Postgres:

```bash
docker compose up -d
```

Pornești API-ul pe `http://localhost:5180`. La prima pornire creează tabelele, două conturi de test și 53 de alimente:

```bash
JAVA_HOME=$(/usr/libexec/java_home -v 25) mvn -f api/pom.xml spring-boot:run -Dspring-boot.run.profiles=dev
```

Instalezi pachetele frontend-ului, o singură dată:

```bash
pnpm --dir web install
```

Pornești aplicația pe `http://localhost:5173`. Cererile spre `/api` merg la API:

```bash
pnpm --dir web dev
```

Conturile de test și parola lor sunt în `api/src/main/resources/application-dev.yml`, la `dev-seed`.

## Cheia DeepSeek

Fără cheie, aplicația merge, dar butoanele de AI arată „cheia nu e setată”. Pe laptop, cheia stă în `api/.env`, un fișier care nu ajunge în git. Comanda te întreabă cheia; o lipești și apeși Enter, apoi repornești API-ul:

```bash
read -rs "KEY?Cheia DeepSeek: " && echo "DEEPSEEK_API_KEY=$KEY" > api/.env && chmod 600 api/.env; unset KEY
```

Pe server, cheia stă în `deploy/.env`.

## Teste

API-ul, cu Docker pornit (testele își fac singure un Postgres temporar):

```bash
JAVA_HOME=$(/usr/libexec/java_home -v 25) mvn -f api/pom.xml test -DforkCount=3
```

Calculele din frontend:

```bash
pnpm --dir web test
```

## Tipurile TypeScript din API

După ce schimbi o clasă pe care o primește sau o trimite API-ul, regenerezi tipurile din `web/src/api/schema.d.ts`. Dacă uiți, pică testul `ApiContractTest`:

```bash
pnpm --dir web gen:api
```

## Deploy

Pas cu pas, în [docs/ghid/09-deploy.md](docs/ghid/09-deploy.md).
