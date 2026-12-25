# 2. Pornirea pe laptop

Pe laptop rulează aceleași trei piese ca pe server, dar fiecare pornită de tine, cu o comandă:

```mermaid
flowchart LR
  B[Browser :5173] --> V[Vite :5173]
  V -->|/api| API[API Java :5180]
  API --> PG[(Postgres în Docker :5491)]
```

- **Vite** e serverul de dezvoltare al frontend-ului. Dă fișierele aplicației și reîncarcă pagina când salvezi un fișier. Cererile care încep cu `/api` le trimite mai departe la API. Așa, și pe laptop totul pare că vine de pe același domeniu, exact ca în producție, unde face asta Caddy.
- **API-ul** rulează prin **Maven** (`mvn`), programul care descarcă bibliotecile Java, compilează codul și îl pornește.
- **Postgres** rulează într-un container Docker, ca să nu-l instalezi pe Mac.

## Ce îți trebuie

Docker, JDK 25 (pachetul cu care se compilează și se rulează Java), Maven, Node 22 și pnpm.

## Pornirea dintr-o comandă

Din folderul `MacroMate/`:

```bash
./dev.sh
```

Caută: `Tomcat started on port 5180` (API-ul) și `Local: http://localhost:5173/` (Vite). `dev.sh` pornește Postgres și așteaptă să fie gata, apoi pornește API-ul și Vite. `Ctrl+C` le oprește pe toate trei.

## Pornirea pe rând

Dacă vrei fiecare piesă în terminalul ei, pornești întâi baza de date:

```bash
docker compose up -d
```

Caută: `Container macromate-db-1 Healthy` sau `Started`. Postgres ascultă acum pe portul 5491.

Pornești API-ul:

```bash
JAVA_HOME=$(/usr/libexec/java_home -v 25) mvn -f api/pom.xml spring-boot:run -Dspring-boot.run.profiles=dev
```

`JAVA_HOME` îi spune lui Maven ce versiune de Java să folosească. `profiles=dev` alege **profilul** `dev`: Spring citește `application.yml`, apoi și `application-dev.yml`, cu setările pentru laptop.

Caută: `Tomcat started on port 5180`, apoi `Started MacroMateApplication`. La prima pornire, API-ul face singur trei lucruri:
1. creează tabelele, rulând migrările din `api/src/main/resources/db/migration`;
2. creează două conturi de test, din `application-dev.yml`, la `dev-seed`, fiecare cu bucătăria lui. Primul (Florin) primește rolul de admin, al doilea e utilizator obișnuit;
3. adaugă cele 53 de alimente din `seed/foods.json`.

Instalezi pachetele frontend-ului, o singură dată:

```bash
pnpm --dir web install
```

Pornești frontend-ul:

```bash
pnpm --dir web dev
```

Caută: `Local: http://localhost:5173/`. Deschizi adresa și intri cu un cont de test. Email-ul și parola sunt în `api/src/main/resources/application-dev.yml`, la `dev-seed`.

Pe laptop, aplicația merge fără service worker: Vite îl pornește doar în build-ul de producție. Offline-ul pentru date (Dexie, coada) merge însă la fel.

## Alte porturi

Dacă porturile obișnuite sunt ocupate, pornești o a doua copie, cu baza ei. `API_PORT` îi spune lui Vite unde e API-ul; `PORT` și `DB_URL` îi spun API-ului pe ce port ascultă și ce bază folosește. Fiecare comandă în terminalul ei:

```bash
docker run -d --name macromate-dev-db -v macromate-dev-data:/var/lib/postgresql -e POSTGRES_USER=macromate -e POSTGRES_PASSWORD=macromate -e POSTGRES_DB=macromate -p 127.0.0.1:5492:5432 postgres:18
```

```bash
env JAVA_HOME=$(/usr/libexec/java_home -v 25) PORT=5181 PUBLIC_URL=http://localhost:5174 DB_URL=jdbc:postgresql://localhost:5492/macromate mvn -q -f api/pom.xml spring-boot:run -Dspring-boot.run.profiles=dev
```

```bash
env API_PORT=5181 pnpm --dir web dev --port 5174 --strictPort
```

Caută: `Local: http://localhost:5174/`. A doua oară, baza o pornești cu `docker start macromate-dev-db`.

## Cheia DeepSeek pe laptop

Fără cheie, aplicația merge, dar butoanele de AI arată „AI-ul nu e configurat: lipsește cheia DeepSeek pe server.”. Pe laptop, cheia stă în fișierul `api/.env`. Fișierul e trecut în `api/.gitignore`, deci cheia nu ajunge niciodată în git.

Comanda te întreabă cheia; o lipești și apeși Enter. Fișierul se scrie din nou cu fiecare rulare:

```bash
read -rs "KEY?Cheia DeepSeek: " && printf 'DEEPSEEK_API_KEY=%s\n' "$KEY" > api/.env; unset KEY
```

Repornești API-ul. Caută: în aplicație, butoanele de AI nu mai arată mesajul de mai sus.

## Emailurile pe laptop

Pe laptop nu e cheie Resend, așa că API-ul nu trimite emailuri. Le scrie în terminalul în care rulează (`LogEmailSender`). Când ceri „Am uitat parola”, schimbi emailul sau faci un cont nou din `/register`, linkul îl găsești acolo:

```
WARN … c.m.email.LogEmailSender : Email to cont2@macromate.local: Resetează parola MacroMate
```

Caută: rândul `Email to`, apoi linkul `http://localhost:5173/reset-password?…` (la un cont nou, `…/confirm-account?…`) câteva rânduri mai jos.

## Două conturi în același browser

Cookie-ul de login e legat de adresa din bară. `http://localhost:5173` și `http://[::1]:5173` sunt pentru browser două adrese diferite, deci pot avea două cookie-uri. Așa încerci bucătăria comună pe un singur laptop:
1. în `http://localhost:5173` te loghezi ca primul cont de test;
2. în `http://[::1]:5173` te loghezi ca al doilea (`cont2@macromate.local`);
3. din primul, Profil → Bucătăria → Invită; deschizi linkul în al doilea, schimbând adresa în `[::1]`.

Login-ul are o limită: cel mult 10 cereri pe minut de la aceeași adresă. Dacă primești „Prea multe cereri”, aștepți un minut.

## Testele

Testele API-ului pornesc tot API-ul, pe un Postgres temporar, făcut de ele într-un container (**Testcontainers**) și șters la final. Baza ta nu e atinsă. Au nevoie doar de Docker pornit. În locul lui DeepSeek pun un server fals (`FakeDeepSeek`), deci nu costă nimic.

```bash
JAVA_HOME=$(/usr/libexec/java_home -v 25) mvn -f api/pom.xml test -DforkCount=3
```

`forkCount=3` le împarte pe trei procese, ca să termine mai repede.

Caută: `BUILD SUCCESS` și `Failures: 0, Errors: 0`. Numărul de teste crește odată cu aplicația.

Unul din teste, `ApiContractTest`, compară API-ul cu `web/src/api/openapi.json`, fișierul din care ies tipurile TypeScript. Dacă ai schimbat ce trimite API-ul, testul pică până le regenerezi, cu Docker pornit:

```bash
pnpm --dir web gen:api
```

Testele frontend-ului verifică calculele (`web/src/lib/*.test.ts`) și textele în cele două limbi (`web/src/i18n/i18n.test.ts`). Nu au nevoie de nimic pornit.

```bash
pnpm --dir web test
```

Caută: `Test Files  … passed` și `Tests  … passed`, fără `failed`.

## Te uiți direct în baza de date

Te conectezi cu `psql` în containerul cu Postgres:

```bash
docker exec -it macromate-db-1 psql -U macromate
```

Câteva interogări utile:

```sql
\dt
select name, name_en, kcal, protein_g, glycemic_grade from foods order by name limit 10;
select name, version, deleted_at, kitchen_id from recipes order by version desc;
select email, display_name, kitchen_id, archive_kitchen_id from users;
select name, meals from meal_plans;
```

Caută: la a treia, rândurile cu `version` cel mai mare sunt cele modificate cel mai recent. La a patra, conturile din aceeași bucătărie au același `kitchen_id`. La a cincea, coloana `meals` e JSON.

## Te uiți în baza din telefon (Dexie)

În Chrome, deschizi DevTools (`Cmd+Option+I`), apoi **Application → IndexedDB → macromate**. Vezi tabelele din telefon și `outbox`, coada. Dacă oprești API-ul și bifezi ceva în aplicație, rândul apare în `outbox`. Pornești API-ul la loc și, la următoarea sincronizare, `outbox` se golește.

Limba aleasă e la **Application → Local Storage**, cheia `macromate.language`.

## O iei de la zero

Ștergi baza de dezvoltare cu tot cu volumul ei:

```bash
docker compose down -v
```

Comenzile de mai sus o refac. În browser, la **Application → Storage → Clear site data**, ștergi și copia din telefon.
