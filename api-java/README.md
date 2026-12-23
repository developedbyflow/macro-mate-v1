# API-ul MacroMate în Java

Înlocuiește, bucată cu bucată, API-ul .NET din `../api`. Folosește aceeași bază Postgres și răspunde la fel, deci aplicația din `../web` nu se schimbă.

Java 25, Spring Boot 4.1, Maven, Hibernate, Flyway.

## Ce e gata

| Zonă | Endpoint-uri | Stare |
|---|---|---|
| Stare | `GET /api/health` | gata |
| Login | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | gata |
| Sincronizare | `GET /api/sync`, `POST /api/sync` | gata |
| Bucătărie | `/api/kitchen`: membri, plecare, scoaterea unui membru, arhivă | gata |
| Invitații | `/api/invites`: linkul, intrarea cu un cont existent, cont nou din link | gata |
| Cont nou | `/api/auth/register`, `confirm-account`, `resend-confirmation` | gata |
| Contul meu | `/api/auth/me/name`, `me/password`, `me/email`, `me/delete`, parolă uitată | gata |
| Cont de probă | `POST /api/auth/demo`: date de exemplu, șters singur după 24 de ore | gata |
| Poze | `/api/photos/{id}`: trimitere și citire | gata |
| Cod de bare | `GET /api/barcode/{code}`: valorile produsului, din Open Food Facts | gata |
| AI | `/api/ai`: completarea unui aliment, rețetă după poftă, poza unei mese | gata |
| Admin | `/api/admin`: rolurile, alimentele cerute de bucătării, rapoartele | gata |
| Rapoarte | `POST /api/foods/{id}/reports`: cineva spune că o valoare din bază e greșită | gata |

Până e gata tot, API-ul de folosit zilnic rămâne cel .NET.

## Pornire

Ascultă pe același port ca API-ul .NET (5180), deci oprește-l întâi pe acela. Ai nevoie de Postgres-ul din `../compose.yaml`, pornit. Din folderul `api-java`:

```bash
JAVA_HOME=$(/usr/libexec/java_home -v 25) mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

La prima pornire adaugă în bază tabelele lui (`flyway_schema_history`, `spring_session`, `spring_session_attributes`, `email_links`). Pe cele existente nu le schimbă, iar API-ul .NET merge în continuare.

Te loghezi din nou o dată, pentru că sesiunile .NET nu se pot citi din Java. Parolele rămân aceleași.

## Comenzi

Se dau din terminalul serverului, înainte să existe un admin care să le facă din aplicație. Sunt cele din .NET:

| Comandă | Ce face |
|---|---|
| `create-user --email a@b.ro --name Ana` | face un cont confirmat; parola o cere, fără s-o afișeze |
| `set-role --email a@b.ro --role admin` | dă rolul de admin; cu `user` îl ia |
| `seed-foods --as a@b.ro` | adaugă alimentele de start care lipsesc |

```bash
java -jar target/macromate-api-0.0.1-SNAPSHOT.jar set-role --email a@b.ro --role admin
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

Se țin ca fișiere, nu în bază. Pe laptop, în același folder ca API-ul .NET (`api/MacroMate.Api/storage`); pe server, în `/data`. Alt folder se alege cu `STORAGE_PATH`.

## Teste

Cu Docker pornit; testele își fac singure un Postgres temporar. `forkCount=3` le rulează pe trei procese, ca să termine mai repede:

```bash
JAVA_HOME=$(/usr/libexec/java_home -v 25) mvn test -DforkCount=3
```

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
- **Scrierile se fac pe rând** (`SyncWriter`), cu același lacăt în Postgres ca în .NET, deci cele două API-uri pot scrie simultan în aceeași bază.
- **Cine pleacă din bucătărie primește copii cu id-uri noi**, legate între ele (`KitchenContents.copy`). Spre deosebire de .NET, și rețetele favorite și excluse trec pe copii.
- **Linkurile din emailuri** merg o singură dată, 2 ore. În `email_links` stă doar hash-ul lor, deci cine citește tabelul nu le poate folosi.
- **Schimbarea parolei** te scoate din cont pe celelalte dispozitive, iar resetarea, pe toate. În .NET rămâneau conectate.
- **O cerere AI greșită** (poză lipsă, text gol) nu se scade din limita zilei. În .NET se scădea.
- **Când Open Food Facts nu răspunde**, API-ul spune asta (502). În .NET răspundea că produsul nu există.
- **Parolele** rămân în formatul .NET cât timp există ambele API-uri.
