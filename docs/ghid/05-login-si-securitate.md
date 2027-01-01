# 5. Login și securitate

Pentru conturi, API-ul folosește două biblioteci din familia Spring:
- **Spring Security** hotărăște ce cereri trec: cine e logat și cine are voie la ce adresă;
- **Spring Session** ține minte cine e logat, în Postgres.

Conturile stau în tabelul `users`, cu parola salvată ca **hash**: un text din care parola nu se poate afla înapoi.

După login, browserul primește un **cookie** cu un număr lung, la întâmplare: numărul **sesiunii**. Îl trimite singur la fiecare cerere, iar API-ul caută în bază a cui e sesiunea.

## Login-ul, pas cu pas

```mermaid
sequenceDiagram
  participant T as Telefonul
  participant A as API
  participant P as Postgres
  T->>A: POST /api/auth/login (email, parola)
  A->>P: caută userul după email
  A->>A: verifică parola cu hash-ul
  A->>P: creează sesiunea și profilul, dacă lipsește
  A-->>T: Set-Cookie mm_session
  T->>T: ține „cine sunt” în Dexie
  T->>A: GET /api/sync?since=0 (cu cookie)
  A-->>T: toate datele
```

1. Telefonul trimite email-ul și parola la `/api/auth/login` (`auth/AuthController.java`).
2. `LoginService` caută userul și compară parola cu hash-ul din tabelul `users`. Dacă emailul nu are cont, face aceeași muncă pe un hash oarecare, ca durata răspunsului să nu spună ce adrese au cont.
3. Dacă parola e bună, `LoginSessions` face o sesiune în tabelul `spring_session`, iar răspunsul pune cookie-ul `mm_session`.
4. Telefonul ține în Dexie cine e logat, apoi face prima sincronizare, de la zero.

Fișierele Java din capitol sunt în `api/src/main/java/com/macromate/`.

Un cont făcut din pagina de login, care nu și-a deschis încă linkul de confirmare, primește 403 cu parola bună și 401 cu parola greșită. Răspunsul de la login spune și dacă ești admin sau cont de probă (`isAdmin`, `isDemo`).

## Cookie-ul și ce face fiecare setare

Răspunsul la login conține:

```
Set-Cookie: mm_session=…; Max-Age=7776000; Expires=…; Path=/; Secure; HttpOnly; SameSite=Lax
```

| Setare | Ce face | De ce |
|---|---|---|
| `HttpOnly` | JavaScript-ul din pagină nu poate citi cookie-ul | Un script străin ajuns cumva în pagină nu poate fura sesiunea |
| `Secure` | Cookie-ul pleacă doar pe HTTPS | Nu poate fi citit de pe o rețea Wi-Fi publică |
| `SameSite=Lax` | Cookie-ul nu pleacă la cererile `POST` venite de pe alt site | Un site străin nu poate face modificări în numele tău |
| `Max-Age` | 90 de zile. Folosirea aplicației le reia de la capăt: API-ul trimite cookie-ul din nou, cel mult o dată pe săptămână (`SessionCookieRenewalFilter`) | Nu te loghezi des de pe telefon |

Setările sunt în `application.yml`, la `server.servlet.session.cookie`. Cât ține sesiunea din bază, tot 90 de zile de la ultima folosire, e la `spring.session.timeout`.

**De ce nu e nevoie de token anti-CSRF.** CSRF e atacul în care un site străin trimite o cerere spre API-ul tău, iar browserul atașează singur cookie-ul. Aici sunt două protecții:
- cu `SameSite=Lax`, cookie-ul nu pleacă la un `POST` venit de pe alt site;
- scrierile cu conținut sunt JSON sau poze JPEG. Un formular de pe alt site nu poate trimite așa ceva fără să întrebe întâi serverul (cererea „preflight” de CORS). API-ul nu răspunde la ea, deci browserul nu trimite cererea.

**De ce sesiunile supraviețuiesc unui deploy.** Stau în Postgres, nu în memoria API-ului. După o repornire, API-ul le găsește acolo, deci nimeni nu e delogat. Tot de aceea se pot încheia de la distanță:
- schimbarea parolei te scoate din cont pe celelalte dispozitive;
- resetarea parolei te scoate de pe toate.

**De ce serverul știe că cererea a venit pe HTTPS.** Caddy primește cererea pe HTTPS și o trimite la API pe HTTP, în rețeaua internă Docker. În header-ul `X-Forwarded-Proto: https` îi spune API-ului cum a venit cererea. Cu `forward-headers-strategy: native` din `application.yml`, Tomcat (serverul web din interiorul API-ului) citește header-ul, iar API-ul pune `Secure` pe cookie.

## Blocarea și parola

- **Parola** (`auth/AccountService.java`) are minim 10 caractere, fără alte reguli. Lungimea apără mai bine decât „o literă mare și o cifră”.
- **Blocarea** (`auth/LoginService.java`): după 5 încercări greșite, contul e blocat 5 minute. Răspunsul e 429, cu mesajul „Prea multe încercări. Încearcă din nou peste 5 minute.”. Blocarea e pe cont: contează parolele greșite pentru același email, de oriunde ar veni.
- **Hash-ul** (`auth/AspNetPasswordEncoder.java`) e în formatul lui .NET, pentru că acolo au fost făcute primele conturi. Așa și-au păstrat parolele.

## Cum se face un cont

Un cont se face în patru feluri:
- **din pagina de login**, cu „Creează unul”: `POST /api/auth/register`. Contul are bucătăria lui și merge doar după ce deschizi linkul primit pe email, în cel mult 2 ore;
- **dintr-un link de invitație** în bucătărie: `POST /api/invites/<token>/register`. Linkul îl face cineva care are deja cont, merge o singură dată și expiră după 7 zile. Contul nou intră direct în bucătăria celui care a invitat;
- **pe server**, cu comanda `create-user` (`commands/ServerCommands.java`). Parola se tastează ascuns și nu rămâne în istoricul terminalului;
- **contul de probă**, cu „Încearcă fără cont”: `POST /api/auth/demo`. Se șterge singur după 24 de ore.

Doar contul din pagina de login cere confirmarea pe email. Celelalte sunt confirmate direct.

## Rolurile

Un **rol** e un nume pus pe un cont, după care serverul decide ce are voie contul. MacroMate are un singur rol, `admin`, ținut în tabelele `roles` și `user_roles`. Un admin modifică baza generală de alimente, vede pagina Administrare și dă roluri. Primul admin se face pe server, cu `set-role`.

Adresele `/api/admin/*` sunt păzite de o singură regulă, în `auth/SecurityConfig.java`. Rolul se citește din bază la fiecare cerere, deci un rol luat nu mai merge imediat. Fără rol, răspunsul e 403. Tot mecanismul e în [capitolul 15](15-conturi-si-roluri.md).

## Contul și emailurile, pe scurt

„Contul tău” din Profil schimbă numele, emailul și parola. „Ai uitat parola?” trimite un link pe email. Regulile de securitate:
- schimbarea parolei și a emailului cer **parola actuală**;
- emailul nou se schimbă doar după ce deschizi linkul trimis pe el;
- linkurile merg 2 ore, o singură dată. În bază stă doar hash-ul lor, deci cine citește tabelul `email_links` nu le poate folosi;
- la „Am uitat parola”, API-ul răspunde **la fel** și pentru un email care nu are cont. Așa nimeni nu poate afla ce adrese au cont, încercându-le una câte una;
- adresa din link vine din setarea `email.public-url` (pe server, variabila `PUBLIC_URL`), nu din headerul `Host` al cererii. Headerul `Host` îl scrie cine trimite cererea; un atacator l-ar putea folosi ca linkul din emailul tău să ducă la site-ul lui, cu tokenul tău în el;
- ștergerea contului cere parola actuală și șterge de tot datele tale de pe server. Ultimul admin nu își poate șterge contul.

Mecanismul complet, cu emailurile prin Resend, e în capitolul despre cont și emailuri.

## Limitarea cererilor

Un **limitator de cereri** (rate limiter) e o piesă prin care trec cererile și care numără câte a trimis fiecare client într-un interval. Peste limită, cererea e refuzată înainte să ajungă la endpoint.

Blocarea de mai sus apără un cont. Limitatorul apără serverul: oprește pe cineva care încearcă multe emailuri, trimite sute de cereri de resetare sau cheltuie tokenii DeepSeek.

MacroMate are două limite, numărate în `common/RateLimitInterceptor.java`:

| Limita | Se numără separat pentru | Cât | Pe ce endpoint-uri |
|---|---|---|---|
| `AUTH` | fiecare adresă IP | 10 cereri pe minut | login, „Am uitat parola”, resetarea parolei, confirmarea emailului, schimbarea parolei și a emailului, toate `/api/invites/*`, contul nou, confirmarea și retrimiterea lui, contul de probă, ștergerea contului, „Raportează o greșeală” |
| `AI` | fiecare cont logat | 30 de cereri la 10 minute | completarea alimentului, rețeta generată, scanarea farfuriei |

Limita e pe toate endpoint-urile din rând împreună: 6 login-uri și 4 resetări în același minut fac 10.

```mermaid
flowchart LR
  T[Telefonul] --> C[Caddy]
  C -->|X-Forwarded-For| F[Tomcat]
  F --> S[Spring Security]
  S --> R[RateLimitInterceptor]
  R -->|sub limită| E[Controllerul]
  R -->|peste limită| X[429 și Retry-After]
```

Ordinea contează:
1. **Tomcat** primește cererea primul. Pe server, ea vine de la Caddy, nu direct de la telefon. Caddy scrie adresa IP a telefonului în headerul `X-Forwarded-For`, iar Tomcat o pune ca adresă a cererii. Fără asta, toate cererile ar părea că vin de la Caddy și ar împărți aceeași limită. Un `X-Forwarded-For` trimis de telefon nu trece: Caddy îl înlocuiește cu adresa reală.
2. **Spring Security** citește cookie-ul și află cine ești. Dacă adresa cere login și nu ești logat, răspunde 401 și cererea se oprește aici.
3. **`RateLimitInterceptor`** numără și decide. Un **interceptor** e cod pe care Spring îl rulează înaintea metodei din controller. Aici știe deja contul, pentru limita `AI`.

Endpoint-ul își alege limita printr-o **adnotare**, adică o etichetă pusă pe metodă:

```java
@RateLimited
@PostMapping("/login")
MeResponse login(@RequestBody LoginRequest body, HttpServletRequest request, HttpServletResponse response) {
```

`@RateLimited` înseamnă limita `AUTH`; la AI scrie `@RateLimited(Limit.AI)`. Interceptorul vede eticheta și numără:

```java
var wait = switch (limited.value()) {
    case AUTH -> auth.tryAcquire(request.getRemoteAddr());
    case AI -> ai.tryAcquire(request.getUserPrincipal().getName());
};
wait.ifPresent(RateLimitInterceptor::refuse);
```

- **Cheia** după care se numără separat e ce primește `tryAcquire`: adresa IP sau id-ul contului.
- **Fereastra fixă** (`FixedWindowLimiter`) e un contor care pornește la prima cerere a unei chei. Fiecare cerere îl crește cu 1. Când ajunge la limită, următoarele cereri din același interval sunt refuzate. După ce trece intervalul, contorul o ia de la capăt.

**Peste limită**, API-ul răspunde:

```
HTTP/1.1 429 Too Many Requests
Retry-After: 42
{ "status": 429, "detail": "Prea multe cereri. Încearcă din nou peste 1 min." }
```

`Retry-After` spune în câte secunde se reia fereastra. Mesajul vine din `messages.properties` sau `messages_en.properties`, după limba cererii. Testul `tooManyLoginsFromOneAddressAreRefused` trimite 10 login-uri de la aceeași adresă, verifică 429, `Retry-After` și mesajul la următorul, apoi verifică faptul că altă adresă IP trece în continuare.

**Limitele se pot schimba** fără cod. Sunt în `application.yml`, la `rate-limits`, iar pe server le poți da prin variabile de mediu:

| Setare | Variabilă pe server | Implicit |
|---|---|---|
| `auth-per-minute` | `RATELIMITS_AUTHPERMINUTE` | 10 |
| `ai-per-ten-minutes` | `RATELIMITS_AIPERTENMINUTES` | 30 |
| `demo-max-active` (conturi de probă în același timp) | `RATELIMITS_DEMOMAXACTIVE` | 200 |

Spring leagă singur variabila de setare: litere mari, `_` în loc de punct, fără cratime. Pe server le adaugi în `deploy/compose.prod.yaml`, la `api` → `environment`. Telefoanele din aceeași rețea Wi-Fi ies pe internet cu aceeași adresă IP, deci împart limita `AUTH`. Pentru câteva conturi, 10 pe minut ajung.

## Limita zilnică la AI

Limitatorul de mai sus numără în memorie, pe ferestre scurte. Cu înregistrarea publică, cineva și-ar putea face multe conturi și ar cheltui tokenii DeepSeek câte 30 la 10 minute pe fiecare. De aceea AI-ul are și o limită pe zi, numărată în Postgres, în tabelul `ai_usage`:

| Cine | Cereri pe zi (ziua UTC) | Variabilă pe server |
|---|---|---|
| un utilizator | 20 | `RATELIMITS_AIPERUSERPERDAY` |
| un cont de probă | 5 | `RATELIMITS_AIPERDEMOPERDAY` |
| toată aplicația | 300 | `RATELIMITS_AITOTALPERDAY` |
| un admin | fără limită | — |

Numără `ai/AiQuota.java`, chiar înainte de cererea spre DeepSeek. O cerere greșită, de exemplu cu poza lipsă, nu se scade din limită. Peste limită, răspunsul e 429: „Ai folosit cele 20 cereri AI de azi. Mâine poți din nou.” sau „AI-ul a ajuns la limita de azi pentru toată aplicația. Încearcă mâine.”. Detaliile sunt în [capitolul 15](15-conturi-si-roluri.md).

## Cine vede ce

| Date | Cine le vede | Unde e regula |
|---|---|---|
| alimentele din baza generală | toate conturile; le modifică doar adminii | `FoodTable` |
| alimentele unei bucătării | membrii bucătăriei; le modifică doar editorii | `FoodTable` |
| rețete, variante, planuri, liste, cămară | membrii bucătăriei; le modifică doar editorii | `KitchenTable` |
| jurnal, planul zilei, greutate, măsurători, profil | doar proprietarul | `PersonalTable` |
| lista de conturi (numele, pentru „adăugat de”) | membrii bucătăriei tale | `findByKitchenId`, în `pull` din `SyncService` |
| pozele | doar cine e logat | `SecurityConfig`: `anyRequest().authenticated()` |
| pagina Administrare: conturile, rapoartele, cererea de alimente | doar adminii | `SecurityConfig`: `/api/admin/**` |

Clasele `…Table` sunt în `sync/tables/`. Fiecare are `visibleRows`, pentru citire, și `isOwnedBy`, pentru scriere. Cele ale bucătăriei au și `isReadOnly`: un cititor vede, dar nu modifică ([capitolul 10](10-bucataria.md)).

`anyRequest().authenticated()` înseamnă că orice adresă cere login, în afară de cele trecute explicit ca publice (login, contul nou, invitația). Un endpoint nou e deci închis din start.

Testele verifică regulile:
- `personalRowsStayWithTheirOwner`: jurnalul tău nu ajunge la altcineva, iar o încercare de a-ți modifica o intrare primește `not-owner`;
- `recipesStayInsideTheirKitchen`: o rețetă nu ajunge la un cont din altă bucătărie;
- `aReaderSeesTheKitchenButChangesOnlyTheirOwnThings`: modificările unui cititor primesc `read-only`;
- `aFoodWrittenByAUserStaysInTheirKitchen`: un aliment al unei bucătării rămâne la ea;
- `theGeneralBaseIsChangedOnlyByAdmins`: un aliment din baza generală îl modifică doar un admin;
- `onlyAdminsGetIn` și `theLastAdminKeepsTheRole`: `/api/admin/*` răspunde 403 unui cont fără rol, iar ultimul admin își păstrează rolul.

## Ce verifică serverul la fiecare scriere

Telefonul verifică datele când le scrii, dar serverul nu se bazează pe asta. Orice cerere poate fi trimisă și de mână, cu `curl`. De aceea API-ul face trei lucruri:
1. **Validează fiecare rând** (`validate`, din clasa fiecărui tabel): nume obligatoriu, categorie din listă, valori în limite, cel mult 5 mese într-un plan.
2. **Ignoră câmpurile pe care le scrie doar el**: autorul, proprietarul, `version`, datele.
3. **Limitează mărimea cererilor**:
   - cel mult 2.000 de modificări într-o cerere;
   - poze doar JPEG, sub 8 MB;
   - poza de etichetă sau de farfurie trimisă la AI, sub 6 MB;
   - cererea pentru rețetă, sub 500 de caractere.

## Cheia DeepSeek

Cheia stă doar pe server: în `deploy/.env` în producție, în `api/.env` pe laptop. Telefonul nu o vede niciodată. Când vrei o notă de la AI, telefonul cere `/api/ai/...`, iar API-ul cheamă DeepSeek cu cheia lui. Dacă cheia ar fi în telefon, oricine deschide DevTools ar putea s-o copieze și s-o folosească pe banii tăi.

## Logat fără internet

Telefonul ține în Dexie cine e logat (`meta.me`). La deschidere, aplicația te lasă în ea fără să întrebe serverul, apoi verifică sesiunea în fundal (`verifySession` din `web/src/db/session.ts`):
- dacă serverul răspunde 401 (sesiune expirată), te trimite la login;
- dacă serverul nu răspunde deloc, rămâi în aplicație și lucrezi offline.

La „Ieși din cont”, aplicația încearcă întâi să trimită coada. Dacă ești offline și ai modificări netrimise, te oprește, pentru că altfel s-ar pierde.
