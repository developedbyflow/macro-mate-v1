# 15. Conturi, roluri și contul de probă

Până acum, un cont se făcea doar cu `create-user` pe server sau dintr-o invitație. Acum aplicația are:
- **contul nou din pagina de login**, cu un email de confirmare;
- **rolul de admin**, care modifică baza generală de alimente;
- **alimentele bucătăriei**: ce adaugă un utilizator rămâne în bucătăria lui;
- pagina **Administrare**, cu cererea de alimente, rapoartele și rolurile;
- **„Fă-l vizibil tuturor”** la alimentele adăugate de tine;
- **„Raportează o greșeală”** la alimentele din baza generală;
- o **limită zilnică la AI**, pe cont și pe toată aplicația;
- **ștergerea contului**, din Profil;
- **contul de probă**: „Încearcă fără cont”.

Codul e în `accounts/`, `admin/` și `ai/AiQuota.java`. Căile către fișierele Java din capitolul ăsta pornesc din `api/src/main/java/com/macromate/`.

## Contul nou

Pe login e un link nou: **„Nu ai cont? Creează unul”**. Duce la `/register`, unde scrii numele, emailul și o parolă de minim 10 caractere.

```mermaid
sequenceDiagram
  participant T as Telefonul
  participant A as API
  participant R as Resend
  participant M as Emailul tău
  T->>A: POST /api/auth/register
  A->>A: cont neconfirmat + bucătărie nouă
  A->>A: token de confirmare, 2 ore
  A->>R: emailul cu linkul
  A-->>T: 202
  R->>M: Confirmă-ți contul MacroMate
  M->>T: deschizi /confirm-account
  T->>A: POST /api/auth/confirm-account
  A->>A: verifică tokenul, confirmă contul
  A-->>T: cookie, ești logat
```

1. Telefonul trimite `POST /api/auth/register` cu numele, emailul și parola.
2. API-ul verifică numele (1–60 de caractere), emailul și faptul că adresa nu are deja cont.
3. Face contul cu `email_confirmed = false` și o **bucătărie nouă**, a lui. Răspunde 202: contul există, dar nu merge încă.
4. Trimite pe adresa ta un link spre `/confirm-account?userId=…&token=…`. Linkul merge **2 ore**, ca toate linkurile din emailuri.
5. Deschizi linkul. Pagina trimite singură `POST /api/auth/confirm-account`. API-ul (`confirm` din `accounts/SignupService.java`) confirmă contul și te loghează, iar pagina te duce în aplicație.

Linkul merge **o singură dată**. Deschis a doua oară, sau cu un token greșit, răspunsul e 400, „Linkul nu mai e valabil. Cere altul.”, și nu te loghează. Contul rămâne confirmat, deci intri cu parola.

Tokenul îl face `EmailLinks`, la fel ca pe cel de la „Am uitat parola”. Cum funcționează e în [capitolul 12](12-contul-si-emailurile.md).

| Răspuns la `register` | Când |
|---|---|
| 202 | contul e făcut, emailul a plecat |
| 400 | numele, emailul sau parola nu trec. Ex.: „Scrie un nume de cel mult 60 de caractere.” |
| 409 | adresa are deja cont: „Există deja un cont cu adresa asta.” |
| 503 | fără `PUBLIC_URL` pe server: „Trimiterea de emailuri nu e configurată pe server.” Contul nu se face |

La 409, API-ul spune că adresa are deja cont. „Am uitat parola” nu spune asta niciodată.

### Login-ul unui cont neconfirmat

În `auth/LoginService.java`, înainte de verificarea obișnuită:

```java
if (!user.isEmailConfirmed()) {
    return passwords.matches(request.password(), user.getPasswordHash())
            ? new Result.EmailNotConfirmed()
            : new Result.WrongCredentials();
}
```

`auth/AuthController.java` face din rezultat răspunsul:

- Parola bună: 403, „Contul nu e confirmat încă. Deschide linkul din emailul de confirmare.” Sub mesaj apare butonul **„Retrimite emailul de confirmare”**.
- Parola greșită: 401, „Email sau parolă greșită.”, ca la orice cont.

Așa, cine nu știe parola nu află dacă un cont e confirmat sau nu.

### Retrimiterea emailului

`POST /api/auth/resend-confirmation` cu emailul. Răspunde mereu 204, la fel pentru orice adresă. Trimite emailul doar dacă adresa are un cont neconfirmat. Butonul e pe pagina de după înregistrare și pe login, după un 403.

### Ce conturi sunt confirmate direct

| Cum se face contul | Confirmat |
|---|---|
| din pagina de login (`/register`) | după link |
| din invitația în bucătărie | direct |
| cu `create-user` pe server | direct |
| conturile de test de pe laptop (`DevSeed`) | direct |
| contul de probă | direct |

Toate trec prin `auth/AccountService.java`, care face contul confirmat. Doar `signUp` din `SignupService.java` îl marchează apoi neconfirmat, până deschizi linkul.

## Rolurile: user și admin

Un **rol** e un nume pus pe un cont, după care serverul decide ce are voie contul să facă.

MacroMate are un singur rol, `admin`. Un cont fără rol e un utilizator obișnuit: „user” nu e un rând în bază, e lipsa rolului.

Rolurile stau în două tabele:

| Tabel | Ce ține |
|---|---|
| `roles` | rolurile: un rând, `admin` |
| `user_roles` | perechi cont–rol: cine e admin |

Rândul `admin` din `roles` îl face o migrare, `V3__admin_role.sql`:

```sql
INSERT INTO roles (id, name, normalized_name)
VALUES (gen_random_uuid(), 'admin', 'ADMIN')
ON CONFLICT (normalized_name) DO NOTHING;
```

Rolul îl dă și îl ia `auth/AdminRole.java`, oricine îl cere: pagina Administrare, comanda de pe server sau pornirea pe laptop.

### Ce face un admin în plus

- modifică și șterge alimentele din **baza generală**;
- adaugă alimente noi direct în baza generală;
- deschide pagina **Administrare** (`/admin`), din meniul din stânga sau din Profil;
- dă și ia rolul de admin altor conturi;
- nu are limită zilnică la AI.

Un admin **nu** vede rețetele, planurile sau jurnalul altor conturi. Nici nu modifică alimentele altor bucătării.

### Cum află telefonul rolul

Răspunsul de la login și de la `GET /api/auth/me` (`MeResponse`) are acum trei câmpuri noi: `isAdmin`, `isDemo`, `demoExpiresAt`. Telefonul îl ține în Dexie, ca până acum. Ecranele ascund butoanele pe care contul nu le poate folosi.

Serverul nu se bazează pe ce ascunde telefonul. O singură regulă din `auth/SecurityConfig.java` păzește tot ce e sub `/api/admin`:

```java
.requestMatchers("/api/admin/**").access((login, _) -> new AuthorizationDecision(isAdmin(login.get(), users)))
```

**Spring Security**, partea din Spring care decide cine are voie unde, o aplică înainte ca cererea să ajungă la endpoint. Dacă nu ești admin, răspunde 403 și endpoint-ul nu mai rulează. Rolul se citește din bază la fiecare cerere, deci un rol luat nu mai merge imediat.

### Cum dai rolul

**Primul admin**, pe server. După primul deploy cu versiunea asta, nimeni nu e admin. Îți dai rolul contului tău:

```bash
cd /opt/macromate/deploy && docker compose -f compose.prod.yaml exec api java -jar app.jar set-role --email adresa-ta@exemplu.com --role admin
```

Caută: `Contul adresa-ta@exemplu.com are acum rolul admin.` Răspunsul vine în câteva secunde. Dacă scrie `Nu există contul …`, adresa e greșită.

Comanda e programul API-ului, cu `set-role` ca prim argument, la fel ca `create-user` și `seed-foods` (`commands/ServerCommands.java`). Reîncarci aplicația: la deschidere, ea cere `GET /api/auth/me`, primește `isAdmin: true` și arată „Administrare”.

Ca să iei rolul cuiva, de pe server:

```bash
cd /opt/macromate/deploy && docker compose -f compose.prod.yaml exec api java -jar app.jar set-role --email adresa@exemplu.com --role user
```

Caută: `Contul adresa@exemplu.com are acum rolul user.`

Vezi cine e admin, direct în Postgres:

```bash
cd /opt/macromate/deploy && docker compose -f compose.prod.yaml exec db psql -U macromate macromate -c "select u.email from users u join user_roles ur on ur.user_id = u.id join roles r on r.id = ur.role_id where r.name = 'admin';"
```

Caută: adresa ta în coloana `email`, apoi `(1 row)`.

**Din aplicație**, după ce ești admin: Administrare → **Utilizatori**. Lângă fiecare cont e o bifă **Admin**. Lista nu arată conturile de probă, iar lângă un cont care nu și-a deschis încă linkul scrie „neconfirmat”.

**Ultimul admin rămâne admin.** Dacă ești singurul admin și îți scoți bifa, API-ul răspunde 409: „Ești singurul admin. Dă întâi rolul de admin altcuiva.” Aceeași regulă (`requireAnother` din `AdminRole.java`) oprește ștergerea contului și comanda `set-role --role user` de pe server. Doi admini care își iau rolul unul altuia în același moment sunt puși pe rând, deci unul rămâne admin.

**Pe laptop**, primul cont de test din `application-dev.yml` (Florin) primește rolul la fiecare pornire, din `dev/DevSeed.java`. Al doilea cont (`cont2@macromate.local`) e utilizator obișnuit, deci pe același laptop încerci ambele feluri de cont.

## Alimentele: baza generală și alimentele bucătăriei

Coloana `kitchen_id` din tabelul `foods` spune al cui e un aliment:

| `kitchen_id` | Ce e alimentul | Cine îl vede | Cine îl modifică și îl șterge |
|---|---|---|---|
| gol (`null`) | din **baza generală** | toate conturile | doar adminii |
| id-ul unei bucătării | al **bucătăriei** | doar membrii ei | doar membrii ei |

Cele 53 de alimente de start sunt în baza generală.

```mermaid
flowchart TD
  F[Modifici un aliment] --> K{kitchen_id gol?}
  K -->|da: baza generală| AD{Ești admin?}
  AD -->|da| OK[Se salvează]
  AD -->|nu| NO[Respins: not-owner]
  K -->|nu: al unei bucătării| SAME{E bucătăria ta?}
  SAME -->|da| OK
  SAME -->|nu| NO
```

Regula e în `sync/tables/FoodTable.java`:

```java
protected boolean isOwnedBy(Food food, SyncActor actor) {
    return food.getKitchenId() == null ? actor.isAdmin() : food.getKitchenId().equals(actor.kitchenId());
}

protected void setOwner(Food food, FoodRow row, SyncActor actor) {
    food.setCreatedBy(actor.userId());
    food.setKitchenId(actor.isAdmin() && row.kitchenId() == null ? null : actor.kitchenId());
}
```

- `isOwnedBy` decide cine poate modifica un aliment care există deja.
- `setOwner` rulează la un aliment nou. Un utilizator obișnuit primește mereu bucătăria lui, orice ar trimite telefonul. Doar un admin poate lăsa `kitchen_id` gol.
- La o modificare, `kitchen_id` rămâne cel din bază: `copy` din `FoodTable` nu îl atinge. Un aliment nu trece din bucătărie în baza generală prin editare.

### Un aliment nou

- **Utilizator**: alimentul intră în bucătăria ta. În listă are eticheta „bucătăria ta”, iar pe fișă scrie „Din bucătăria ta · adăugat de …”.
- **Admin**: pe pagina „Aliment nou” e bifa **„Adaugă în baza generală”**, bifată de la început. Debifată, alimentul rămâne în bucătăria adminului.

În telefon, `saveRow` din `web/src/db/mutations.ts` pune `kitchenId` pe aliment: gol pentru baza generală, altfel bucătăria ținută în Dexie.

### Un aliment din baza generală, pentru un utilizator

Sub valori scrie **„✓ Verificat”**: în baza generală adaugă doar adminul, deci el garantează valorile.

Fișa nu are creionul de editare și nici butonul de ștergere. În locul lor scrie „Alimentele din baza generală le modifică doar adminul.” și e butonul **„Raportează o greșeală”**.

### Ce primește telefonul

La sincronizare, citirea ia baza generală plus alimentele bucătăriei tale. Condiția e tot în `FoodTable.java`:

```java
protected String visibleRows() {
    return "(e.kitchenId is null or e.kitchenId = :kitchenId)";
}
```

Lista de conturi din răspuns are doar membrii bucătăriei tale. Din ea, aplicația scrie „adăugat de Florin”.

**AI-ul** primește aceeași listă: la rețeta generată și la scanarea farfuriei, API-ul trimite la DeepSeek doar alimentele din baza generală și din bucătăria ta.

### Plecarea și intrarea în bucătărie

Alimentele bucătăriei se mută și se copiază la fel ca rețetele:
- **la plecare**, alimentele bucătăriei comune se copiază în bucătăria ta nouă, cu id-uri noi. Rețetele, variantele, planurile, cămara, jurnalul și listele din profilul tău arată apoi spre copii;
- **la intrare** cu „Da, aduc tot”, alimentele bucătăriei tale intră în bucătăria comună. Cu „Nu”, rămân în arhivă;
- arhiva arată și câte alimente are, de exemplu „3 alimente”.

Detaliile sunt în [capitolul 10](10-bucataria.md).

## Pagina Administrare

Pagina `/admin` are trei taburi și cere internet. Un cont fără rol care deschide adresa vede doar „Eroare 403”.

### Cerere

Tabul arată ce alimente adaugă utilizatorii în bucătăriile lor, ca să știi ce merită pus în baza generală. `GET /api/admin/food-demand`:

1. Ia toate alimentele din bucătării, fără bucătăriile conturilor de probă.
2. Le grupează: după **codul de bare**, dacă au; altfel după **nume**, scris cu litere mici și fără diacritice. „Brânză de vaci” și „branza de vaci” ajung în același grup.
3. Pentru fiecare grup numără **în câte bucătării** apare.
4. Pune semnul **„deja în bază”** dacă un aliment din baza generală are același cod de bare sau același nume.
5. Pune eticheta **„cerut de un utilizator”** dacă cineva din grup a apăsat „Fă-l vizibil tuturor”.
6. Ordinea: întâi cele care nu sunt în bază, apoi cele cerute, apoi după numărul de bucătării. Trimite cel mult 100 de rânduri.

Din ele, tabul arată la început doar ce merită verificat: alimentele **cerute** și cele din **cel puțin 3 bucătării** (`needsAnswer` din `web/src/lib/base-foods.ts`). Așa, „Ciorba mamei”, pe care o are o singură bucătărie, nu te încurcă. **„Arată toate”** le afișează și pe celelalte.

Numele se aduc la aceeași formă cu `normalize`, din `admin/FoodDemands.java`:

```java
var letters = ACCENTS.matcher(Normalizer.normalize(name.toLowerCase(Locale.ROOT), Normalizer.Form.NFD)).replaceAll("");
return SPACES.matcher(letters).replaceAll(" ").strip();
```

`Normalizer.normalize(…, NFD)` desparte fiecare literă de semnul ei: „â” devine „a” plus „^”. `ACCENTS` găsește semnele, care se șterg. `SPACES` face din mai multe spații unul singur.

**„Pune în bază”** deschide formularul completat cu valorile alimentului (`GET /api/admin/food-demand/{foodId}`), pe pagina `/admin/foods/{foodId}`. Valorile ghicite de AI au marcajul „estimat”. Le compari cu eticheta, corectezi ce e greșit și salvezi. Abia atunci intră în baza generală o **copie**, cu id nou și cu tine ca autor, marcată „✓ Verificat”.

Alimentele din bucătării rămân neatinse: cine le avea vede de acum și copia din baza generală. Dacă alimentul a fost șters sau e deja în bază, API-ul răspunde 404. Dacă îi schimbi numele și nu are cod de bare, rămâne în listă, pentru că numele nu se mai potrivesc.

**„Seamănă cu: …”** apare când baza generală are un aliment cu nume apropiat, dar fără același cod de bare. Apeși „Pune în bază” și compari valorile. Dacă e același aliment, alegi **„Da, e acesta”**: codul de bare se salvează la cel din bază, iar cererea devine „deja în bază”. Regula după care se compară e în [capitolul 6](06-alimente-scanare-ai.md).

**„Respinge”** apare la cele cerute (`POST /api/admin/food-demand/{foodId}/reject`). Alimentul nu mai e „cerut de un utilizator”, iar cine l-a adăugat îl păstrează în bucătăria lui.

### Rapoarte

Greșelile trimise de utilizatori, cele mai vechi primele. Fiecare are numele alimentului, mesajul, cine l-a trimis și data. **„Deschide alimentul”** duce la fișă, unde îl corectezi. **„Rezolvat”** pune `resolved_at` și scoate raportul din listă.

### Utilizatori

Lista conturilor, fără conturile de probă, cu bifa **Admin**. Regulile sunt mai sus, la roluri.

## „Fă-l vizibil tuturor”

Pe un aliment din bucătăria lui, un utilizator apasă **„Fă-l vizibil tuturor”**, iar adminul îl vede în tabul **Cerere**, chiar dacă nu îl mai are nimeni. Alimentul e deja scris, deci nu completează nimic.

- Telefonul trimite întâi ce are nesincronizat, apoi `POST /api/foods/{foodId}/proposal`. Cere internet.
- Îl poate cere doar cineva care modifică bucătăria. Un cititor primește 403, iar pentru alimentul altei bucătării răspunsul e 404.
- Răspunsul stă în coloana `foods.proposal`: gol, `proposed` sau `rejected`. O schimbă doar serverul: ce trimite telefonul la sincronizare nu contează.
- Pe pagina alimentului scrie apoi unde s-a ajuns: se verifică, rămâne doar în bucătăria ta sau e vizibil tuturor. După un refuz, butonul nu mai apare.
- Butonul nu apare în contul de probă și nici la admini, care pun alimentele direct în bază.

## „Raportează o greșeală”

Pe un aliment din baza generală, un utilizator apasă **„Raportează o greșeală”** și scrie ce e greșit, de exemplu „Pe eticheta mea, proteina e 10 g la 100 g, nu 3 g.”.

- Telefonul trimite `POST /api/foods/{foodId}/reports`. Cere internet.
- Mesajul are între 3 și 500 de caractere. Altfel: 400, „Scrie ce e greșit, între 3 și 500 de caractere.”
- Se poate raporta doar un aliment din baza generală. La alimentele bucătăriei tale nu e nevoie: le corectezi singur.
- Endpoint-ul e sub aceeași limită ca login-ul: 10 cereri pe minut de la o adresă IP.
- Raportul ajunge în tabelul `food_reports` și în tabul **Rapoarte**.

## Limita zilnică la AI

Pe lângă limita de 30 de cereri la 10 minute pe cont, AI-ul are o limită pe zi. Ea apără tokenii DeepSeek de conturi noi făcute în serie.

| Cine | Limita pe zi |
|---|---|
| un utilizator | 20 de cereri |
| un cont de probă | 5 cereri |
| toată aplicația | 300 de cereri |
| un admin | fără limită |

Contează cele patru endpoint-uri care cheamă DeepSeek: completarea alimentului, traducerea numelui, rețeta generată și scanarea farfuriei. Verificarea „e AI-ul pregătit?” nu contează.

**Ziua** e ziua UTC. În România, contorul pornește de la zero la 3 noaptea vara și la 2 noaptea iarna.

Numărătoarea stă în tabelul `ai_usage`: un rând pe cont și pe zi, cu `count`. `ai/AiQuota.java` o crește și o verifică. O cheamă `ask` din `ai/DeepSeek.java`, singurul drum spre AI, deci nicio întrebare nu pleacă nenumărată:

```mermaid
flowchart TD
  R[Cerere spre AI] --> A{Ești admin?}
  A -->|da| E
  A -->|nu| C[Crește numărul de azi]
  C --> U{Ai trecut de limita ta?}
  U -->|da| X1[429: limita ta]
  U -->|nu| T{Aplicația a trecut de 300?}
  T -->|da| X2[429: limita aplicației]
  T -->|nu| E[Întrebarea pleacă la DeepSeek]
```

Creșterea e un singur SQL, ca două cereri în același timp să nu piardă una:

```sql
insert into ai_usage (user_id, day, count) values (:userId, :today, 1)
on conflict (user_id, day) do update set count = ai_usage.count + 1
returning count
```

`on conflict` înseamnă: dacă rândul pentru ziua asta există deja, crește-l; altfel, fă-l. `returning count` întoarce numărul nou.

Întâi crește, apoi verifică: așa, mai multe cereri trimise deodată nu pot trece împreună de limită. Un refuz anulează tranzacția, deci și creșterea.

Câteva lucruri care decurg din cod:
- o cerere respinsă de verificările noastre, de exemplu una fără text sau cu o poză prea mare, nu se numără. Una la care DeepSeek dă eroare se numără;
- o cerere oprită de limita de 30 la 10 minute nu se numără: e oprită mai devreme;
- cererile adminilor nu se numără deloc, deci nu intră nici în totalul de 300.

Mesajele:
- limita ta: 429, „Ai folosit cele 20 cereri AI de azi. Mâine poți din nou.” (5 la un cont de probă);
- limita aplicației: 429, „AI-ul a ajuns la limita de azi pentru toată aplicația. Încearcă mâine.”

Vezi cât s-a folosit azi, pe server:

```bash
cd /opt/macromate/deploy && docker compose -f compose.prod.yaml exec db psql -U macromate macromate -c "select u.email, a.count from ai_usage a join users u on u.id = a.user_id where a.day = (now() at time zone 'utc')::date order by a.count desc;"
```

Caută: câte cereri are fiecare cont azi. `(now() at time zone 'utc')::date` e ziua UTC, aceeași ca în `AiQuota`.

## Ștergerea contului

Profil → Contul tău → **„Șterge contul”**. Scrii parola, confirmi „Șterge definitiv”. Telefonul trimite `POST /api/auth/me/delete`. Contul de probă nu cere parola.

`delete` din `accounts/AccountDeletion.java` face totul într-o tranzacție: ori se șterge tot, ori nimic.

1. Șterge datele tale: jurnalul, planurile de zi, greutățile, profilul, rapoartele trimise, rândurile din `ai_usage`, invitațiile făcute de tine.
2. Bucătăria:
   - dacă ești **singur** în ea, o șterge cu tot: alimentele ei, rețetele, variantele, planurile, listele, cămara, invitațiile;
   - dacă mai sunt membri, bucătăria rămâne la ei. Dacă erai proprietarul, rolul trece la alt membru.
3. Dacă ai o arhivă, o șterge.
4. Șterge contul, cu rolurile lui, apoi îl scoate de pe toate dispozitivele.

Telefonul golește apoi Dexie și te duce la login.

Rândurile se șterg de tot, nu doar se marchează cu `deleted_at`. E ștergerea cerută de GDPR: datele tale nu mai rămân pe server. Excepție: copiile de rezervă. Cele din `deploy/backups` le mai au până se rotesc, după 14 zile; cele luate pe laptop, până le ștergi.

| Răspuns | Când |
|---|---|
| 204 | contul e șters |
| 400 | parola e greșită: „Parola actuală nu e corectă.” |
| 409 | ești singurul admin: „Ești singurul admin. Dă întâi rolul de admin altcuiva.” |

## Contul de probă

Pe login, sub formular, e butonul **„Încearcă fără cont”**. Cine vrea să vadă aplicația intră fără email și fără parolă.

`POST /api/auth/demo`:
1. Verifică câte conturi de probă există. La 200 răspunde 503: „Conturile de probă sunt ocupate acum. Încearcă mai târziu.”
2. Face un cont `demo-<32 de caractere>@demo.invalid`, cu numele „Vizitator”, o parolă aleatoare pe care n-o știe nimeni, `is_demo = true` și `demo_expires_at` = peste 24 de ore. Contul are bucătăria lui.
3. Pune date de exemplu (`accounts/DemoData.java`), din alimentele de start:
   - profilul, cu ținta de 1800 kcal și 150 g proteine;
   - trei rețete: omletă cu spanac, pui cu orez și broccoli, ovăz cu afine și nuci;
   - planul „Zi obișnuită”, cu patru mese;
   - ultimele 7 zile cu planul ales și jurnalul completat. Azi are doar micul dejun;
   - opt cântăriri, la 3 zile una, de la 78 kg în jos;
   - alimentele folosite, în cămară.
4. Te loghează, ca la un cont obișnuit.

Dacă alimentele de start lipsesc din bază, contul pornește doar cu profilul și cântăririle.

`.invalid` e un domeniu rezervat, care nu există pe internet. Așa nicio adresă de probă nu e a cuiva.

**Ce vede contul de probă:** sus, o bandă: „Cont de probă. Se șterge pe …, cu tot ce ai pus în el.”, cu butonul **„Fă-ți cont”**. Butonul te deloghează și te duce la `/register`. Datele de probă nu trec în contul nou.

**Ce nu poate:**
- să schimbe emailul sau parola: 403, „Contul de probă nu poate schimba emailul sau parola. Fă-ți un cont al tău.”;
- să primească rolul de admin. Nici nu apare în lista Utilizatori;
- să folosească AI-ul mai mult de 5 ori pe zi.

Alimentele adăugate de conturile de probă nu intră în tabul Cerere.

### Ștergerea automată

`deleteExpired` din `accounts/DemoAccounts.java` are adnotarea `@Scheduled(fixedDelay = 30, timeUnit = TimeUnit.MINUTES)`: Spring o cheamă singur, la pornire și apoi la fiecare 30 de minute, alături de cereri. Ea șterge conturile de probă expirate, cu același `delete` ca la ștergerea din Profil. Un cont de probă dispare deci între 24 de ore și 24 de ore și jumătate după ce a fost făcut.

```bash
cd /opt/macromate/deploy && docker compose -f compose.prod.yaml logs api | grep -i "expired demo account"
```

Caută: `Deleted the expired demo account …`, câte un rând de cont șters. `Deleting the expired demo account … failed` înseamnă o eroare: în logul întreg, rândurile de sub el spun care.

Vezi câte conturi de probă sunt acum:

```bash
cd /opt/macromate/deploy && docker compose -f compose.prod.yaml exec db psql -U macromate macromate -c "select count(*) from users where is_demo;"
```

Caută: numărul din coloana `count`. Peste 200 nu urcă.

## Setările

Toate sunt în `api/src/main/resources/application.yml`, la `rate-limits`. Le schimbi acolo, apoi faci un deploy.

| Setare | Implicit | Ce e |
|---|---|---|
| `ai-per-user-per-day` | 20 | cereri AI pe zi pentru un utilizator |
| `ai-per-demo-per-day` | 5 | cereri AI pe zi pentru un cont de probă |
| `ai-total-per-day` | 300 | cereri AI pe zi pentru toată aplicația |
| `demo-max-active` | 200 | câte conturi de probă pot exista în același timp |
| `ai-per-ten-minutes` | 30 | cereri AI de pe un cont, la 10 minute |
| `auth-per-minute` | 10 | cereri pe minut de la o adresă IP, la login și cont |

Cât merge contul de probă (24 de ore) e în cod: `LIFETIME` din `DemoAccounts.java`.

## Unde e codul

| Ce | Fișier |
|---|---|
| contul nou, confirmarea, retrimiterea | `accounts/SignupController.java`, `SignupService.java` |
| contul de probă și ștergerea lui automată | `accounts/DemoAccounts.java` |
| datele de exemplu ale contului de probă | `accounts/DemoData.java` |
| ștergerea unui cont și a datelor lui | `accounts/AccountDeletion.java` |
| login-ul unui cont neconfirmat | `auth/LoginService.java`, `AuthController.java` |
| rolul `admin` | `auth/AdminRole.java` |
| cine intră la `/api/admin/*` | `auth/SecurityConfig.java` |
| comanda `set-role` | `commands/ServerCommands.java` |
| endpoint-urile `/api/admin/*` | `admin/AdminController.java` |
| raportarea unei greșeli | `admin/FoodReportController.java`, `FoodReports.java` |
| limita zilnică la AI | `ai/AiQuota.java` |
| cine modifică un aliment | `sync/tables/FoodTable.java` |
| textele mesajelor și ale emailului | `api/src/main/resources/messages.properties`, `messages_en.properties` |
| pagina de cont nou | `web/src/routes/register.tsx` |
| pagina din linkul de confirmare | `web/src/routes/confirm-account.tsx` |
| pagina Administrare | `web/src/routes/_app/admin.tsx` |
| verificarea unui aliment înainte să intre în bază | `web/src/routes/_app/admin_.foods.$foodId.tsx` |
| butonul „Încearcă fără cont” | `web/src/routes/login.tsx` |
| banda contului de probă | `DemoBanner` din `web/src/routes/_app.tsx` |
| „Șterge contul” | `web/src/components/app/account-section.tsx` |
| „Raportează o greșeală”, fișa fără editare | `web/src/routes/_app/foods/$foodId/index.tsx` |
| cine poate edita, în telefon | `useCanEditFood` din `web/src/hooks/use-data.ts` |
| testele | `accounts/`, `admin/` și `commands/` din `api/src/test/java/com/macromate/` |

Testele au nume care spun regula, de exemplu `aNewAccountWorksOnlyAfterTheEmailedLinkIsOpened`, `theGeneralBaseIsChangedOnlyByAdmins`, `theLastAdminKeepsTheRole` și `aDemoAccountHas5RequestsADay`.
