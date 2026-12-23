# API-ul MacroMate în Java

Serverul aplicației din `../web`: conturile, sincronizarea, bucătăria, pozele și AI-ul. A înlocuit un API .NET cu aceeași bază și aceleași adrese; de acolo vin câteva formate explicate la final.

Java 25, Spring Boot 4.1, Maven, Hibernate, Flyway.

## Ce face

| Zonă | Endpoint-uri |
|---|---|
| Stare | `GET /api/health` |
| Login | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Sincronizare | `GET /api/sync`, `POST /api/sync` |
| Bucătărie | `/api/kitchen`: membri, plecare, scoaterea unui membru, arhivă |
| Invitații | `/api/invites`: linkul, intrarea cu un cont existent, cont nou din link |
| Cont nou | `/api/auth/register`, `confirm-account`, `resend-confirmation` |
| Contul meu | `/api/auth/me/name`, `me/password`, `me/email`, `me/delete`, parolă uitată |
| Cont de probă | `POST /api/auth/demo`: date de exemplu, șters singur după 24 de ore |
| Poze | `/api/photos/{id}`: trimitere și citire |
| Cod de bare | `GET /api/barcode/{code}`: valorile produsului, din Open Food Facts |
| AI | `/api/ai`: completarea unui aliment, rețetă după poftă, poza unei mese |
| Admin | `/api/admin`: rolurile, alimentele cerute de bucătării, rapoartele |
| Rapoarte | `POST /api/foods/{id}/reports`: cineva spune că o valoare din bază e greșită |

## Pornire

`../dev.sh` îl pornește împreună cu baza și aplicația. Singur, pe portul 5180, cu Postgres-ul din `../compose.yaml` pornit, din folderul `api`:

```bash
JAVA_HOME=$(/usr/libexec/java_home -v 25) mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

Pe o bază goală face toate tabelele. Pe una făcută de API-ul .NET adaugă doar ce-i lipsește (`flyway_schema_history`, `spring_session`, `spring_session_attributes`, `email_links`), iar tu te loghezi o dată din nou, cu aceeași parolă.

Cheile tale stau în `api/.env`, care nu ajunge în git. Se citește doar pe laptop, în profilul `dev`.

## Comenzi

Se dau din terminalul serverului, înainte să existe un admin care să le facă din aplicație. Pe server, forma completă e în [ghidul de deploy](../docs/ghid/09-deploy.md):

| Comandă | Ce face |
|---|---|
| `create-user --email a@b.ro --name Ana` | face un cont confirmat; parola o cere, fără s-o afișeze |
| `set-role --email a@b.ro --role admin` | dă rolul de admin; cu `user` îl ia |
| `seed-foods --as a@b.ro` | adaugă alimentele de start care lipsesc |

```bash
docker compose -f compose.prod.yaml exec api java -jar app.jar set-role --email a@b.ro --role admin
```

## Emailuri

Pe laptop nu se trimite nimic: emailul, cu tot cu link, apare în logul API-ului. Pe server se trimit prin Resend, cu trei variabile:

| Variabilă | Ce e |
|---|---|
| `RESEND_API_KEY` | cheia Resend; fără ea, emailurile ajung doar în log |
| `EMAIL_FROM` | expeditorul |
| `PUBLIC_URL` | adresa aplicației, pentru linkuri; fără ea, înregistrarea e refuzată |

## AI

Merge prin DeepSeek și are nevoie de cheia lui în `DEEPSEEK_API_KEY`. Fără cheie, aplicația merge, dar fără AI.

Fiecare cerere costă, deci există limite pe zi: 20 de cont, 5 de cont de probă, 300 în total. Se schimbă în `application.yml`, la `rate-limits`. Adminii nu au limită pe zi.

## Poze

Se țin ca fișiere, nu în bază. Pe laptop, în `api/storage`; pe server, în `/data`. Alt folder se alege cu `STORAGE_PATH`.

## Teste

Cu Docker pornit; testele își fac singure un Postgres temporar. `forkCount=3` le rulează pe trei procese, ca să termine mai repede:

```bash
JAVA_HOME=$(/usr/libexec/java_home -v 25) mvn test -DforkCount=3
```

## Tipurile din aplicație

`ApiContractTest` descrie toate clasele pe care le primește și le trimite API-ul în `web/src/api/openapi.json`; de acolo ies tipurile TypeScript. După ce schimbi o astfel de clasă:

```bash
pnpm --dir ../web gen:api
```

Dacă uiți, testul pică. Un câmp care poate fi `null` are `@Nullable`; altfel, aplicația crede că e mereu acolo.

## Unde găsești ce știi din .NET

| În C# | În Java | Fișier |
|---|---|---|
| `Program.cs` | clasa cu `@SpringBootApplication` și `application.yml` | `MacroMateApplication.java` |
| `app.MapPost("/login", …)` | `@RestController` cu `@PostMapping` | `auth/AuthController.java` |
| dependency injection din parametri | constructorul clasei; Lombok îl scrie, din `@RequiredArgsConstructor` | peste tot |
| `DbContext`, `DbSet<Food>` | `EntityManager` și clase cu `@Entity` | `data/` |
| migrări EF Core | fișiere SQL rulate de Flyway | `resources/db/migration/` |
| ASP.NET Core Identity | Spring Security și Spring Session, cu sesiunile în bază | `auth/` |
| `Messages.resx` | `messages.properties` și `messages_en.properties` | `resources/` |
| `Results.Problem(...)` | `throw new ApiException(...)`; anulează și tranzacția | `common/ApiException.java` |
| `BackgroundService` cu `PeriodicTimer` | `@Scheduled` | `accounts/DemoAccounts.java` |
| endpoint filter | o clasă apelată direct, aici din `DeepSeek.ask` | `ai/AiQuota.java` |
| filtrul `AdminOnly` pe un grup | o regulă pe adresă: tot ce e sub `/api/admin` | `auth/SecurityConfig.java` |
| `HttpClient` | `RestClient` | `foods/OpenFoodFacts.java` |
| `KitchenService` | trei clase: regulile bucătăriei, invitațiile, mutarea și copierea conținutului | `kitchens/` |
| `SyncTable<T>` | `SyncTable<E, R>`: rândul din bază și rândul din JSON sunt clase diferite | `sync/tables/` |

## Bine de știut

- **Cheile din `jsonb` au literă mare** (`"Grams"`), așa cum le-a scris .NET, deși JSON-ul API-ului are literă mică. De aceea există clasele `Stored…`.
- **Scrierile se fac pe rând** (`SyncWriter`), cu un lacăt în Postgres. Așa, un telefon nu poate sări peste o modificare care se salvează chiar atunci.
- **Cine pleacă din bucătărie primește copii cu id-uri noi**, legate între ele (`KitchenContents.copy`). Spre deosebire de .NET, și rețetele favorite și excluse trec pe copii.
- **Linkurile din emailuri** merg o singură dată, 2 ore. În `email_links` stă doar hash-ul lor, deci cine citește tabelul nu le poate folosi.
- **Contul de probă** rămâne logat și după ce închizi browserul; cookie-ul lui e la fel ca al celorlalți.
- **Schimbarea parolei** te scoate din cont pe celelalte dispozitive, iar resetarea, pe toate. În .NET rămâneau conectate.
- **O cerere AI greșită** (poză lipsă, text gol) nu se scade din limita zilei. În .NET se scădea.
- **Când Open Food Facts nu răspunde**, API-ul spune asta (502). În .NET răspundea că produsul nu există.
- **Parolele** sunt în formatul ASP.NET Identity (`AspNetPasswordEncoder`), ca să meargă conturile făcute înainte.
