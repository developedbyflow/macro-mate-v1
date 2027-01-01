# 1. Harta aplicației

MacroMate are trei piese care rulează în locuri diferite:
- **aplicația din telefon**: React, plus o bază de date a browserului;
- **API-ul**: un program Java (Spring Boot) pe server;
- **Postgres**: baza de date comună, tot pe server.

Pe lângă ele, API-ul vorbește cu trei servicii din afară: Open Food Facts (produse după cod de bare), DeepSeek (AI-ul) și Resend (emailurile pentru parolă, schimbarea adresei și confirmarea unui cont nou).

```mermaid
flowchart LR
  subgraph Telefon
    UI[Ecranele React]
    DX[(Dexie)]
    SW[Service worker]
  end
  subgraph VPS
    CA[Caddy]
    API[API Java]
    PG[(Postgres)]
    FS[Poze pe disc]
  end
  SW -.->|fișierele aplicației| UI
  UI <--> DX
  DX <-->|sincronizare| CA
  CA --> API
  API --> PG
  API --> FS
  API --> OFF[Open Food Facts]
  API --> DS[DeepSeek]
  API --> RS[Resend]
```

| Piesa | Ce e | Unde e codul |
|---|---|---|
| Ecranele React | Paginile pe care le vezi: Azi, Planuri, Rețete, Alimente, Cumpărături, Progres, Profil, plus Administrare pentru admini | `web/src/routes/` |
| Dexie | O bibliotecă peste IndexedDB, adică peste baza de date pe care o are fiecare browser. Ține în telefon o copie a datelor tale și coada de modificări netrimise. | `web/src/db/` |
| Service worker | Un script pe care browserul îl ține instalat după prima vizită. Dă fișierele aplicației din cache, deci aplicația se deschide și fără internet. | generat din `web/vite.config.ts` |
| Caddy | Serverul web din fața API-ului. Dă fișierele aplicației și trimite tot ce începe cu `/api` la API. În fața lui, un al doilea Caddy, comun aplicațiilor de pe server, ține certificatul HTTPS. | `deploy/Caddyfile`, `deploy/proxy/` |
| API Java | Primește modificările, le verifică și le scrie în Postgres. Tot el vorbește cu DeepSeek, cu Open Food Facts și cu Resend. | `api/src/main/java/com/macromate/` |
| Postgres | Baza de date comună a tuturor conturilor | tabelele: `data/` din codul API-ului și `api/src/main/resources/db/migration/` |

## Al cui e fiecare lucru

Datele stau pe trei niveluri:

| Nivel | Ce e în el | Cine îl vede |
|---|---|---|
| baza generală | alimentele de start și cele puse de admini | toate conturile; le modifică doar adminii |
| **bucătăria** | alimentele adăugate de membri, cămara, rețetele, planurile, listele de cumpărături | membrii bucătăriei |
| personal | jurnalul, planul zilei, greutatea, măsurătorile, profilul | doar tu |

**Bucătăria** e grupul de conturi care împart alimentele adăugate de ei, cămara, rețetele, planurile și listele. Tu și prietena ta sunteți în aceeași bucătărie: intră în ea cu un link de invitație din Profil. Totul e explicat în capitolul despre bucătărie.

Un cont poate avea rolul de **admin**: modifică baza generală și vede pagina Administrare. Rolurile, contul nou și contul de probă sunt în [capitolul 15](15-conturi-si-roluri.md).

## Regula de bază: ecranele citesc doar din telefon

Niciun ecran nu cere date de la API când îl deschizi. Fiecare ecran citește din Dexie, care e în telefon.

Asta e o alegere făcută ca aplicația să meargă offline. Dacă ecranele ar cere datele de la server, fără internet ar fi goale.

```mermaid
flowchart LR
  E[Ecran] -->|citește| DX[(Dexie)]
  E -->|salvează| DX
  DX -->|coada| S[sync.ts]
  S -->|trimite și primește| API[API]
  S -->|pune ce a primit| DX
```

- **Citirea**: ecranul folosește `useLiveQuery` din Dexie. Când un tabel din telefon se schimbă, Dexie redesenează singur ecranul.
- **Scrierea**: ecranul cheamă `saveRow`. Funcția scrie rândul în telefon și pune o copie în coadă (`outbox`).
- **Sincronizarea**: `web/src/db/sync.ts` trimite coada la API și aduce ce s-a schimbat pe server. Rulează în fundal: la deschiderea aplicației, când revii în ea, când revine internetul, la fiecare minut și la scurt timp după fiecare salvare.

Câteva lucruri merg direct la API și au nevoie de internet:
- login-ul, contul nou, contul de probă și „Contul tău” (nume, email, parolă, „Am uitat parola”, ștergerea contului);
- pagina Administrare și „Raportează o greșeală”;
- secțiunea Bucătăria din Profil și pagina de invitație;
- căutarea după codul de bare;
- DeepSeek: completarea unui aliment, rețeta generată, scanarea farfuriei.

## Două limbi

Aplicația merge în română și în engleză. Textele stau în `web/src/i18n/ro/` și `web/src/i18n/en/`. Limba vine din browser și se schimbă din Profil sau de pe login. Telefonul trimite limba la API în headerul `Accept-Language`, iar API-ul răspunde în ea, cu mesajele din `messages.properties` și `messages_en.properties`.

## Folderele

```
MacroMate/
├── api/
│   ├── pom.xml                     bibliotecile folosite; îl citește Maven, programul care construiește API-ul
│   ├── Dockerfile                  imaginea API-ului pentru server
│   └── src/
│       ├── main/java/com/macromate/
│       │   ├── MacroMateApplication.java   pornirea
│       │   ├── auth/               login, sesiuni, parole, rolul de admin, cine are voie la ce adresă
│       │   ├── accounts/           contul nou și confirmarea lui, contul (nume, email, parolă),
│       │   │                       ștergerea contului, contul de probă și ștergerea lui automată
│       │   ├── admin/              pagina Administrare: cererea de alimente, rapoartele, rolurile
│       │   ├── kitchens/           bucătăria: invitații, intrare, plecare, arhivă
│       │   ├── sync/               sincronizarea: citire, scriere, validare
│       │   ├── foods/              căutarea după cod de bare (Open Food Facts), alimentele de start
│       │   ├── ai/                 DeepSeek: alimente, rețete generate, scanarea farfuriei, limita zilnică
│       │   ├── photos/             urcarea și descărcarea pozelor
│       │   ├── email/              trimiterea emailurilor (Resend sau consola)
│       │   ├── commands/           comenzile create-user, set-role și seed-foods
│       │   ├── data/               tabelele, ca clase Java
│       │   ├── common/             erorile, limbile, limitarea numărului de cereri
│       │   └── dev/                conturile de test, doar pe laptop
│       ├── main/resources/
│       │   ├── application.yml     setările; application-dev.yml, cele pentru laptop
│       │   ├── messages.properties mesajele API-ului în română; messages_en.properties, în engleză
│       │   ├── db/migration/       migrările: fișiere SQL
│       │   └── seed/foods.json     cele 53 de alimente de start, cu nume în engleză
│       └── test/                   testele API-ului, pe un Postgres real
├── web/
│   └── src/
│       ├── routes/                 un fișier pe ecran (TanStack Router), plus invite, register, confirm-account,
│       │                           forgot/reset-password, confirm-email și _app/admin
│       ├── components/app/         bucăți refolosite: alegerea alimentelor, scannerul, bucătăria, contul, scanarea farfuriei
│       ├── components/ui/          componentele shadcn
│       ├── db/                     Dexie, coada, sincronizarea, sesiunea, bucătăria
│       ├── i18n/                   textele în română și engleză
│       ├── lib/                    calculele (valori, note, ținte, cumpărături, căutare, formatare)
│       ├── hooks/                  citiri din Dexie gata de folosit în ecrane
│       └── api/                    clientul HTTP și tipurile generate din API
├── deploy/                         Docker Compose, Caddy, backup
├── dev.sh                          pornește Postgres, API-ul și aplicația dintr-o comandă
└── docs/                           specificația și ghidul ăsta
```

## Unde schimbi ce

Fișierele Java sunt în `api/src/main/java/com/macromate/`.

| Vrei să… | Atingi |
|---|---|
| adaugi un câmp la aliment | pașii din [capitolul 4](04-baza-de-date.md) |
| schimbi criteriile notelor sau ce cere AI-ul | `ai/AiPrompts.java` |
| adaugi o categorie | `data/FoodCategories.java` și `web/src/lib/categories.ts` |
| schimbi formula țintelor | `web/src/lib/targets.ts` și testul de lângă |
| schimbi cum se aleg alternativele | `alternativesFor` din `web/src/lib/nutrition.ts` |
| schimbi un text din aplicație | aceeași cheie în `web/src/i18n/ro/` și în `web/src/i18n/en/` |
| schimbi un mesaj al API-ului sau textul unui email | aceeași cheie în `messages.properties` și `messages_en.properties`, din `api/src/main/resources/` |
| schimbi limitele de cereri | `rate-limits` din `application.yml`; pe server, variabilele din [capitolul 5](05-login-si-securitate.md) |
| schimbi cine poate modifica un aliment | `sync/tables/FoodTable.java` și `useCanEditFood` din `web/src/hooks/use-data.ts` |
| schimbi ce face pagina Administrare | `admin/AdminController.java` și clasele de lângă și `web/src/routes/_app/admin.tsx` |
| schimbi datele contului de probă | `accounts/DemoData.java` |
| schimbi regulile bucătăriei | `kitchens/KitchenService.java` |
| schimbi culorile | variabilele din `web/src/index.css` |
| adaugi un ecran | un fișier nou în `web/src/routes/`; router-ul îl găsește singur |
| adaugi alimente de start | `api/src/main/resources/seed/foods.json` |
