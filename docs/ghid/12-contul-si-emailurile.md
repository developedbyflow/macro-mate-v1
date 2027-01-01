# 12. Contul și emailurile

În Profil, secțiunea **„Contul tău”** face patru lucruri:
- schimbă **numele**: direct;
- schimbă **emailul**: cu parola actuală și un link de confirmare trimis pe adresa nouă;
- schimbă **parola**: cu parola actuală;
- **șterge contul**: cu parola actuală.

Pe pagina de login sunt:
- **„Ai uitat parola?”**: trimite pe email un link cu care îți faci o parolă nouă;
- **„Nu ai cont? Creează unul”**: contul nou, activat dintr-un link trimis pe email;
- **„Încearcă fără cont”**: un cont de probă, care se șterge singur după 24 de ore.

Codul e în folderul `accounts/` al API-ului și în `web/src/components/app/account-section.tsx`. Căile către fișierele Java din capitolul ăsta pornesc din `api/src/main/java/com/macromate/`. Toate cer internet: merg direct la API, nu prin coadă.

Contul nou, contul de probă și ștergerea contului sunt explicate pe larg în [capitolul 15, Conturi, roluri și contul de probă](15-conturi-si-roluri.md). Aici sunt pe scurt, la partea lor de email.

## Tokenurile din linkuri

Fiecare link din email conține un **token**: 32 de octeți aleatori, scriși ca text sigur pentru adrese. Cine îl are dovedește că poate citi emailul acela. `accounts/EmailLinks.java` îi face și îi verifică, cu un rând pe link în tabelul `email_links`:

| Coloana | Ce ține |
|---|---|
| `token_hash` | hash-ul SHA-256 al tokenului, nu tokenul |
| `user_id` | al cui e linkul |
| `purpose` | pentru ce e: `CONFIRM_ACCOUNT`, `RESET_PASSWORD` sau `CHANGE_EMAIL` |
| `new_email` | adresa nouă, doar la schimbarea emailului |
| `expires_at` | până când merge: 2 ore de la trimitere |

- În bază stă doar hash-ul, deci cine citește tabelul nu poate folosi linkurile.
- Un link merge **o singură dată**. Verificarea și ștergerea lui sunt un singur SQL, ca două cereri în același timp să nu-l folosească amândouă:

```sql
delete from email_links
where token_hash = ? and user_id = ? and purpose = ? and expires_at > now()
returning new_email
```

- Fiecare link merge doar pentru treaba lui: cu unul de confirmare nu poți schimba parola.
- După schimbarea parolei sau a emailului, toate linkurile trimise înainte pentru contul acela se șterg.

## „Am uitat parola”

```mermaid
sequenceDiagram
  participant T as Telefonul
  participant A as API
  participant R as Resend
  participant M as Emailul tău
  T->>A: POST /api/auth/forgot-password
  A->>A: caută contul după email
  A->>A: token de resetare, 2 ore
  A->>R: emailul cu linkul
  A-->>T: 204, același răspuns mereu
  R->>M: Resetează parola MacroMate
  M->>T: deschizi /reset-password
  T->>A: POST /api/auth/reset-password
  A-->>T: 204, parola e schimbată
```

1. Pe `/forgot-password` scrii emailul. Telefonul trimite `POST /api/auth/forgot-password`.
2. API-ul caută contul.
   - Dacă nu există, răspunde 204 și nu trimite nimic.
   - Dacă există, face tokenul, face linkul și trimite emailul. Răspunde tot 204.
3. Aplicația arată la fel în ambele cazuri: „Dacă există un cont cu adresa-ta@exemplu.com, ți-am trimis un link. Verifică și folderul de spam.”
4. Deschizi linkul din email. Pagina `/reset-password` îți cere parola nouă de două ori.
5. Telefonul trimite `POST /api/auth/reset-password` cu emailul, tokenul și parola. API-ul (`resetPassword` din `accounts/AccountSettings.java`) schimbă parola și scoate blocarea contului, dacă era blocat după încercări greșite. Apoi scoate contul de pe toate dispozitivele: poate altcineva știa parola veche.
6. Te loghezi cu parola nouă.

Dacă parola nouă e prea scurtă, linkul rămâne bun și mai încerci o dată.

**De ce același răspuns pentru un email necunoscut.** Dacă API-ul ar răspunde „nu există cont”, oricine ar putea afla ce adrese au cont, încercând adrese una câte una. Asta se numește **enumerarea conturilor**. Testul `anUnknownEmailGetsTheSameAnswerAndNoMail` verifică asta.

## Schimbarea emailului

1. În „Contul tău” → Email → **Schimbă**, scrii adresa nouă și parola actuală.
2. `POST /api/auth/me/email`. API-ul verifică:
   - parola actuală. După 5 greșeli, contul se blochează 5 minute, ca la login;
   - că adresa nouă arată ca un email, e alta decât cea de acum și nu e a altui cont.
3. API-ul trimite pe **adresa nouă** un link spre `/confirm-email?userId=…&email=…&token=…`. Răspunde 202: cererea e primită, dar schimbarea nu e făcută încă.
4. Aplicația arată „Ți-am trimis un link pe … Adresa se schimbă după ce îl deschizi.”
5. Deschizi linkul. Pagina `/confirm-email` trimite `POST /api/auth/confirm-email`. API-ul (`confirmEmail` din `AccountSettings.java`) schimbă adresa. Cu ea te loghezi de acum.

Linkul merge pe adresa nouă ca să dovedești că o ai. Până nu-l deschizi, contul rămâne pe adresa veche. Testul `aNewEmailTakesEffectOnlyAfterTheLinkIsOpened` verifică asta.

## Contul nou și emailul de confirmare

1. Pe `/register` scrii numele, emailul și parola. Telefonul trimite `POST /api/auth/register`.
2. API-ul face contul cu `email_confirmed = false`, cu bucătăria lui, și răspunde 202.
3. Trimite pe adresa ta „Confirmă-ți contul MacroMate”, cu un link spre `/confirm-account?userId=…&token=…`, valabil 2 ore.
4. Deschizi linkul. Pagina trimite `POST /api/auth/confirm-account`. API-ul confirmă contul și te loghează.

Până deschizi linkul, login-ul cu parola bună răspunde 403: „Contul nu e confirmat încă. Deschide linkul din emailul de confirmare.” Cu parola greșită răspunde 401, ca la orice cont.

Dacă emailul nu a ajuns, **„Retrimite emailul”** cere `POST /api/auth/resend-confirmation`. Răspunsul e mereu 204, ca la „Am uitat parola”: nu spune dacă adresa are cont.

Conturile făcute din invitație, cu `create-user` sau ca cont de probă sunt confirmate direct.

## Schimbarea parolei

`POST /api/auth/me/password` cu parola actuală și cea nouă. `changePassword` din `AccountSettings.java` verifică parola actuală. Dacă e greșită, răspunde 400, „Parola actuală nu e corectă.”. Parola nouă are minim 10 caractere.

După schimbare, rămâi logat pe telefonul pe care ai schimbat-o. Pe celelalte dispozitive ești scos din cont (`endOthers` din `auth/LoginSessions.java`).

## Ștergerea contului

Profil → Contul tău → **„Șterge contul”**, cu parola actuală → `POST /api/auth/me/delete`. API-ul șterge de tot jurnalul, planurile de zi, greutățile, măsurătorile, profilul, rapoartele, numărătoarea cererilor AI și invitațiile tale. Dacă erai singur în bucătărie, o șterge și pe ea, cu alimentele, rețetele, planurile, listele și cămara ei. Dacă mai sunt membri, bucătăria rămâne la ei. La sfârșit șterge contul.

Parola greșită: 400, „Parola actuală nu e corectă.”. Dacă ești singurul admin: 409, „Ești singurul admin. Dă întâi rolul de admin altcuiva.”.

## Contul de probă

Contul de probă nu are email adevărat (`demo-…@demo.invalid`) și nici o parolă pe care s-o știi. De aceea:
- „Contul tău” nu arată Emailul și Parola, ci „Ești într-un cont de probă: emailul și parola nu se pot schimba.”;
- `POST /api/auth/me/email` și `POST /api/auth/me/password` răspund 403, „Contul de probă nu poate schimba emailul sau parola. Fă-ți un cont al tău.”;
- „Șterge contul” nu cere parola.

## Cine trimite emailul

API-ul nu știe direct de Resend. Cere o interfață, `EmailSender`, adică lista de metode pe care trebuie s-o aibă orice trimițător de email:

```java
public interface EmailSender {
    void send(EmailMessage message);
}
```

Sunt două clase care o au, în `email/`:

| Clasa | Ce face | Când e folosită |
|---|---|---|
| `LogEmailSender` | scrie emailul în consola API-ului, cu `Email to …` | nu e cheie Resend: pe laptop, de obicei |
| `ResendEmailSender` | trimite `POST https://api.resend.com/emails`, cu cheia în header | `RESEND_API_KEY` e setată |

Alegerea se face o dată, la pornire, în `email/EmailConfig.java`. `@Bean` îi spune lui Spring să țină obiectul întors și să-l dea oricui cere un `EmailSender`:

```java
@Bean
EmailSender emailSender(EmailProperties properties) {
    return StringUtils.hasText(properties.resendApiKey())
            ? new ResendEmailSender(HttpClients.answeringWithin(Duration.ofSeconds(10)), properties)
            : new LogEmailSender();
}
```

Pe laptop, linkul de resetare îl găsești în terminalul în care rulează API-ul:

```
2026-12-23T19:49:21.058+02:00  WARN 59245 --- [macromate-api] ... com.macromate.email.LogEmailSender : Email to cont2@macromate.local: Resetează parola MacroMate
Salut, Cont 2!
...
http://localhost:5173/reset-password?email=...&token=...
```

Caută: rândul `Email to` și, câteva rânduri mai jos, linkul.

Textele emailurilor sunt în `messages.properties` (română) și `messages_en.properties` (engleză), din `api/src/main/resources/`, la `ResetPasswordText`, `ChangeEmailText` și `ConfirmAccountText`. Emailul vine în limba în care era aplicația când l-ai cerut.

## Adresa din link: `PUBLIC_URL`

Linkul din email are nevoie de adresa aplicației, de exemplu `https://macromate.exemplu.com`. `link` din `accounts/AccountEmails.java` o ia mereu din setarea `email.public-url`:

```java
var origin = StringUtils.trimTrailingCharacter(properties.publicUrl(), '/');
return UriComponentsBuilder.fromUriString(origin + path).encode().buildAndExpand(values).toUriString();
```

- Pe laptop e `http://localhost:5173`, din `application-dev.yml`.
- Pe server vine din variabila `PUBLIC_URL`. `compose.prod.yaml` o pune ca `https://${DOMAIN}`.

**De ce nu din headerul `Host`.** Headerul `Host` îl scrie cine trimite cererea. Un atacator ar putea cere „Am uitat parola” pentru adresa ta cu `Host: site-ul-lui.com`. Emailul tău ar conține atunci un link spre site-ul lui, cu tokenul tău în el. Dacă îl deschizi, el primește tokenul și îți schimbă parola. Cu o adresă fixă, linkul arată mereu spre aplicația ta.

Fără `PUBLIC_URL`, tot ce trimite un link răspunde 503, „Trimiterea de emailuri nu e configurată pe server.”: „Am uitat parola”, schimbarea emailului, retrimiterea confirmării și contul nou. Contul nou nici nu se face: fără link, nimeni nu l-ar putea activa.

## Limita de cereri

Metodele contului au adnotarea `@RateLimited`, adică o etichetă citită înainte să ruleze metoda: cel mult 10 cereri pe minut de la aceeași adresă IP, pe toate împreună (login, „Am uitat parola”, resetarea, confirmarea emailului, schimbarea parolei și a emailului, invitațiile, contul nou, confirmarea și retrimiterea lui, contul de probă, ștergerea contului). A unsprezecea primește 429, „Prea multe cereri. Încearcă din nou peste 1 min.”. Așa nimeni nu poate încerca parole sau trimite sute de emailuri de resetare în buclă.

## Setările

| Setare | În `application.yml` | Pe server, în `.env` |
|---|---|---|
| cine apare ca expeditor | `email.from` | `EMAIL_FROM` |
| cheia Resend | `email.resend-api-key` | `RESEND_API_KEY` |
| adresa din linkuri | `email.public-url` | se face din `DOMAIN` |
| cât merge un link | `LIFETIME` în `EmailLinks.java` | — |

## Unde e codul

| Ce | Fișier |
|---|---|
| numele, parola, emailul contului | `accounts/AccountController.java`, `AccountSettings.java` |
| contul nou și confirmarea lui | `accounts/SignupController.java`, `SignupService.java` |
| ștergerea contului | `accounts/AccountDeletion.java` |
| contul de probă | `accounts/DemoAccounts.java`, `DemoData.java` |
| linkurile din emailuri | `accounts/EmailLinks.java`, `AccountEmails.java` |
| trimiterea emailurilor | `email/` |
| textele emailurilor și ale erorilor | `api/src/main/resources/messages.properties`, `messages_en.properties` |
| „Contul tău” din Profil | `web/src/components/app/account-section.tsx` |
| paginile din linkuri | `web/src/routes/forgot-password.tsx`, `reset-password.tsx`, `confirm-email.tsx`, `confirm-account.tsx` |
| pagina de cont nou | `web/src/routes/register.tsx` |
| testele | `api/src/test/java/com/macromate/accounts/` |
