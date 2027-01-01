# MacroMate — specificație v1

PWA pentru Florin și prietena lui. Se instalează pe telefon, merge offline și folosește camera.
Fiecare are contul lui. Baza generală de alimente e comună tuturor și o îngrijește un admin; alimentele adăugate de voi, cămara, rețetele, planurile și listele sunt comune în bucătărie. Oricine își poate face cont din pagina de login sau poate încerca aplicația cu un cont de probă. Interfața e în română și în engleză.

---

## 1. Ce face aplicația, pe scurt

```mermaid
flowchart LR
  AL[Aliment] --> V[Variantă rețetă]
  R[Rețetă main] --> V
  V --> M[Masă]
  AL --> M
  M --> P[Meal plan pe o zi]
  P --> L[Listă de cumpărături]
  P --> J[Jurnalul zilei]
  AL --> J
  T[Ținte kcal și macro] --> RE[Cât mai ai azi]
  J --> RE
```

- **Aliment**: valori la 100 g și trei note A–C: glicemic (de la DeepSeek), proteină și volum (calculate din valori).
- **Rețetă**: numele, poza, etichetele și modul de preparare. Ingredientele cu grame sunt în variantele ei.
- **Variantă**: aceeași rețetă, cu gramele și ingredientele ei (ex. „600 kcal”, „High protein”, „Low carb”). Valorile se arată pe o porție.
- **Masă**: variante de rețete și alimente simple. Ex.: „Breakfast” = omletă, 1 porție + 1 banană.
- **Meal plan**: o zi cu 1–5 mese, fiecare cu eticheta ei.
- **Masă salvată**: o masă făcută o dată, pusă apoi în orice plan sau în jurnal. Se copiază acolo, deci o schimbare nu atinge planurile vechi.
- **Listă de cumpărături**: unul sau mai multe planuri, fiecare cu numărul lui de zile.
- **Jurnalul zilei**: ce ai mâncat azi. Ecranul principal arată cât mai ai până la țintă.
- **Progres**: media, ziua cea mai mare și cea mai mică, zilele în țintă, macro, de unde vin carbohidrații, apoi greutatea, talia și măsurile tale, pe 7 / 30 / 90 de zile, plus media lor pe săptămână.

---

## 2. Stack

| Ce | Alegerea | Cine a ales |
|---|---|---|
| Frontend | React + TypeScript + Vite | Florin |
| Pagini | TanStack Router (aplicație doar în browser, fără TanStack Start) | Florin |
| Date în telefon | Dexie (bibliotecă peste IndexedDB, baza de date din browser): toate datele stau în telefon, iar modificările făcute offline stau într-o coadă | schimbat la construcție |
| Cereri care merg doar online | TanStack Query (login, cod de bare, DeepSeek) | Florin |
| UI | shadcn/ui (pe Tailwind) | Florin |
| PWA | vite-plugin-pwa (instalare pe telefon, merge offline) | propus |
| Scanner | bibliotecă zxing (citește coduri de bare și QR, merge și pe iPhone) | propus |
| API | Java 25, Spring Boot 4.1 (întâi a fost în .NET 10) | Florin |
| Bază de date | PostgreSQL | Florin |
| Acces la bază din cod | Hibernate (JPA); tabelele le face Flyway, din fișiere SQL | propus |
| Login | Spring Security, cu cookie; sesiunile stau în Postgres (Spring Session) | propus |
| Tipurile din frontend | generate automat din descrierea OpenAPI a API-ului (openapi-typescript) | propus |
| Server | un VPS (Contabo Cloud VPS 4, UE), cu Docker Compose: API + Postgres + Caddy, în spatele unui Caddy comun mai multor aplicații | Florin (VPS), propus (restul) |
| HTTPS și frontend | Caddy: pune singur certificatul HTTPS, servește fișierele frontend-ului și trimite `/api` la API. Totul pe același domeniu, deci fără CORS | propus |
| Poze | pe discul VPS-ului, servite de API (doar celor logați) | propus |
| Copii de rezervă | backup-ul automat al VPS-ului (o copie pe zi) + `pg_dump` zilnic; Mac-ul ia zilnic de pe server baza și pozele noi | propus |
| Produse după cod de bare | Open Food Facts (bază publică, gratuită) | propus |
| AI | DeepSeek API, modelul `deepseek-flash` (primește și imagini), apelat din API | Florin |

**Costuri**: VPS-ul costă cam 8 €/lună, plus backup-ul automat (încă 2 €/lună).
Pentru HTTPS îți trebuie un domeniu (ex. `macromate.ro`), cam 10 €/an. Fără HTTPS, browserul nu dă voie la cameră.
DeepSeek se plătește din tokenii pe care îi ai deja.
Cheia DeepSeek stă doar pe server, nu ajunge niciodată în telefon.

**Căutarea de alimente** se face în telefon, ca să meargă și offline:
- un X în câmp golește căutarea, la Alimente, la Rețete și în fereastra „Adaugă”;
- „branza” găsește „brânză” (diacriticele se ignoră);
- „bnana” găsește „banana” (se acceptă o greșeală de tastare).

**Schimbat la construcție (2026-10-04)**:
- Dexie în loc de TanStack Query pentru date. Motivul: căutarea, alternativele și lista de cumpărături au nevoie de toate datele în telefon. TanStack Query ține doar răspunsuri primite deja de la server, deci o căutare nouă făcută offline nu ar găsi nimic.
- Căutarea se face în TypeScript, nu cu `unaccent` și `pg_trgm` în Postgres, pentru că trebuie să meargă offline.

---

## 3. Conturi

- Un cont se face:
  - din pagina de login, cu „Creează unul”: contul are bucătăria lui și merge după ce deschizi linkul primit pe email (valabil 2 ore). Până atunci, login-ul răspunde „Contul nu e confirmat încă.”;
  - din linkul de invitație în bucătărie: confirmat direct;
  - cu comanda `create-user` pe server: confirmat direct;
  - cu „Încearcă fără cont”: un cont de probă cu date de exemplu, șters automat după 24 de ore. Nu poate schimba emailul sau parola și are 5 cereri AI pe zi.
- Login cu email și parolă. Sesiunea ține mult, ca să nu te loghezi des de pe telefon. Numele, emailul (cu link de confirmare pe adresa nouă) și parola se schimbă din Profil; parola uitată se resetează dintr-un link pe email.
- **Ștergerea contului**, din Profil, cu parola: se șterg de tot jurnalul, greutățile, măsurătorile, profilul și restul datelor personale. Dacă ești singur în bucătărie, se șterge și bucătăria, cu tot ce are; altfel rămâne la ceilalți.
- **Roluri**: un cont e utilizator sau **admin**. Adminul modifică baza generală, pune în ea alimentele adăugate de mai multe bucătării, rezolvă rapoartele și dă roluri, din pagina Administrare. Primul admin se face pe server, cu `set-role`. Ultimul admin nu-și poate pierde rolul.
- **Comune tuturor conturilor**: baza generală de alimente. O modifică doar adminii; ceilalți pot raporta o greșeală.
- **Comune în bucătărie**: alimentele adăugate de membri, cămara, rețetele, variantele, meal plan-urile și listele de cumpărături ([bucataria.md](bucataria.md)).
- **Ale fiecăruia**: țintele, jurnalul, greutatea, măsurătorile, excluderile și ce îi place.
- Tot ce se adaugă are câmpul **„adăugat de”**.
- **AI-ul are o limită pe zi**: 20 de cereri pentru un utilizator, 5 pentru un cont de probă, 300 pentru toată aplicația; adminii nu au limită.

---

## 4. Modelul de date

```mermaid
erDiagram
  users ||--|| user_profiles : are
  users ||--o{ journal_entries : are
  users ||--o{ day_plans : are
  users ||--o{ weight_entries : are
  users ||--o{ measurements : are
  recipes ||--o{ recipe_variants : are
  foods }o--o{ recipes : "în ingredient_food_ids"
  foods }o--o{ recipe_variants : "în ingredients (jsonb)"
  recipe_variants }o--o{ meal_plans : "în meals (jsonb)"
  recipe_variants }o--o{ saved_meals : "în items (jsonb)"
  meal_plans }o--o{ shopping_lists : "în plans (jsonb)"
```

Reguli pentru toate tabelele sincronizate:
- `id` e de tip `uuid` și e generat în telefon, deci un rând se poate crea și fără internet.
- `created_at`, `updated_at` sunt `timestamptz`.
- `version` e un număr care crește la fiecare scriere. Telefonul cere „tot ce are `version` mai mare decât ultimul văzut”.
- Ștergerea doar marchează rândul (`deleted_at`). Așa află și celălalt telefon că a dispărut.
- Sincronizarea are două endpoint-uri: `GET /api/sync?since=` dă ce s-a schimbat, `POST /api/sync` primește ce s-a modificat offline.

| Tabel | Al cui e | Ce ține |
|---|---|---|
| `foods` | baza generală (`kitchen_id` gol) sau bucătăria | nume, marcă, descriere, cod de bare, țara de unde a fost luat (`country`, gol la fructe, legume și ouă fără marcă), categorie, dacă valorile sunt pentru produsul gătit (`cooked`), valori la 100 g, porțiile (`jsonb`: nume în română și engleză, grame), notele, motivul notelor, câmpurile estimate (`text[]`), sursa (Open Food Facts, etichetă sau manual), poza, bucătăria |
| `recipes` | bucătăria | nume, preparare, timp, dificultate, poză, alimentele din toate variantele (`uuid[]`, fără cantități; se actualizează când salvezi sau ștergi o variantă), ce condiment stă pe ce ingredient (`seasonings`, `jsonb`), etichetele (`tags`, `text[]`), dieta (`diet`: `auto` sau ce a ales cineva), pozele pașilor (`step_photos`, `jsonb`: rândul pasului + poza), linkul de clip (`video_url`) |
| `recipe_variants` | bucătăria | rețeta, nume, porții, ingredientele cu grame (`jsonb`; un condiment ține și ingredientul pe care stă, `forFoodId`) |
| `meal_plans` | bucătăria | nume, mesele (`jsonb`: etichetă + elemente, fiecare element e rețetă cu porții sau aliment cu grame) |
| `recipe_tags` | bucătăria | etichetele bucătăriei: numele. Rețeta ține numele, nu id-ul |
| `saved_meals` | bucătăria | nume, elementele (`jsonb`, ca într-o masă din plan) |
| `shopping_lists` | bucătăria | nume, planurile cu zile (`jsonb`), ce s-a bifat (`text[]`) |
| `day_plans` | al fiecăruia | ziua și planul ales pentru ea |
| `journal_entries` | al fiecăruia | ziua, masa, ce s-a mâncat, cantitatea și valorile copiate în momentul notării |
| `user_profiles` | al fiecăruia | datele din calculator, țintele, obiectivul, excluderile, „îmi place” |
| `weight_entries` | al fiecăruia | ziua și greutatea; o cântărire pe zi |
| `measurements` | al fiecăruia | talia și măsurile făcute de el, ex. „Solduri”: ziua, numele măsurii (`waist` la talie), unitatea (cm, kg sau %) și valoarea; una pe zi la fiecare măsură |
| `users`, `roles`, `user_*` | — | tabelele de login, cu forma din ASP.NET Core Identity; `user_roles` ține cine e admin; `users` are și `is_demo`, `demo_expires_at` |
| `food_reports` | — | greșelile raportate la alimentele din baza generală, cu `resolved_at` |
| `ai_usage` | — | câte cereri AI a făcut fiecare cont într-o zi UTC |

**De ce unele liste stau în `jsonb` sau în coloane-listă și nu în tabele separate**: o variantă fără ingredientele ei nu are sens, iar serverul nu caută niciodată „toate variantele care conțin oul X”. Așa că varianta se scrie și se sincronizează dintr-o bucată. Conflictul se rezolvă pe tot rândul: câștigă ultima salvare.

**De ce jurnalul copiază valorile**: dacă mâine schimbi varianta „Omletă 350 kcal”, ce ai mâncat ieri rămâne cum l-ai notat.

---

## 5. Ecrane

Bara de jos are cinci taburi: **Azi · Planuri · Rețete · Alimente · Cumpărături**. Profilul se deschide din colțul de sus. Pe ecrane de cel puțin 1024 px, bara de jos devine un meniu în stânga, cu **Progres** în plus, iar paginile se întind pe două coloane; alimentele apar ca tabel cu coloane sortabile.

1. **Azi** — jurnalul, în stilul MyFitnessPal, dar cu mai puține atingeri
   - Sus: ținta, cât ai mâncat și cât mai ai, pentru kcal, proteine, carbohidrați, grăsimi, fibre și sodiu.
   - Jurnalul e grupat pe mesele planului zilei, cu etichetele lor.
   - **O atingere** pe o masă din plan o trece în jurnal cu tot ce are. Poți și să bifezi doar un element din ea.
   - **„Adaugă”** la o masă deschide o căutare cu tab-urile Recente, Cămara, Toate, Rețete și Mese. Butonul de scanare e chiar acolo.
   - **„Ce mănânc acum?”** propune rețete și mese salvate care încap în ce mai ai azi, pentru masa de acum. Contează caloriile, proteinele, cămara și favoritele.
   - **Cantitatea** se schimbă cu butoane de + și − (sau în porții, unde alimentul le are: „cana mare”, „pumn”), fără tastatură.
   - **„Copiază de ieri”** pe o masă sau pe toată ziua (meniul ⋯ din antet; butonul apare și când ziua e goală).
   - **Scanarea** din antet deschide camera pentru masa de acum (după oră). Un cod necunoscut deschide „Aliment nou” cu codul deja căutat.
   - Cercul cu calorii și cardul de sub el duc la **Progres**.
   - Fără reclame. Baza generală o îngrijește adminul; ce adaugi tu rămâne în bucătăria ta.
2. **Alimente**
   - Listă cu căutare (după numele în română sau în engleză) și filtre: categorie, notă glicemică, de proteină și de volum, cămara, bucătăria mea (ce nu e în baza generală), generice (fără marcă), țara (alimentele fără țară rămân mereu; filtrul apare de la două țări în sus). La „Toate”, alimentele bucătăriei au fundal verde și eticheta „bucătăria mea”.
   - Un aliment fără poză are în listă iconița categoriei lui.
   - Fișa alimentului arată valorile (la 100 g, pe o bucată sau la orice gramaj), notele, motivul notelor și de unde e: „✓ Verificat” (din baza generală, unde adaugă doar adminul; cât timp are valori estimate de AI scrie „Din baza generală, cu valori estimate”) sau „Din bucătăria ta · adăugat de …”, plus „înregistrat în România”, dacă are țară. Un aliment din baza generală nu se poate edita decât de admin; ceilalți au „Raportează o greșeală”.
   - Un aliment nou se adaugă scanând codul, cu o poză la etichetă sau manual (§6).
3. **Rețete**
   - Listă cu poză, timp, dificultate și note. Pe card sunt steluța de favorite (pentru toți), editarea și ștergerea (pentru editori); pe telefon, ultimele două sunt sub ⋯. Căutarea și „Doar favorite” stau în adresă, deci se păstrează la întoarcere.
   - Filtre în listă: masa, dieta și celelalte etichete. Se combină și apar doar cele folosite de vreo rețetă. Stau și ele în adresă.
   - Etichete pe rețetă: masa (mic dejun, prânz, cină, gustare), aceeași pentru toți și tradusă, și „Altele”, lista bucătăriei, netradusă. O bucătărie nouă începe doar cu „desert”.
   - „Editează”, lângă „Altele”: adaugi, redenumești (se schimbă în toate rețetele) sau ștergi o etichetă (întreabă întâi și spune de pe câte rețete dispare). Un nume care există deja e refuzat.
   - „Sugerează” cere de la DeepSeek etichetele potrivite, doar din mese și din lista bucătăriei.
   - Dieta (vegetariană, ovo-lacto, lacto, ovo, vegană, pescetariană, carnivoră) se află din ingrediente (§7). Câmpul arată ce a găsit, chiar în timp ce adaugi ingredientele („Automat: vegetariană”), iar la „Automat: niciuna” spune și de ce. O poți alege și tu.
   - Modul de preparare are un pas pe rând, numerotat singur: Enter începe pasul următor, iar ștergerea unui pas renumerotează restul. Se salvează fără numere. Un pas rămas gol arată ca un câmp de completat și nu se salvează.
   - Fiecare pas poate avea o poză. Rețeta poate avea un link de clip. Cele de pe YouTube, Google Drive, TikTok și Instagram se văd direct în rețetă; celelalte se deschid în pagina lor. Pe Drive, fișierul trebuie să fie „Oricine are linkul”.
   - Când gătești, atingi un pas și se taie. Bifele stau doar pe telefonul tău, până a doua zi. „Ia de la capăt” le scoate pe toate.
   - Pagina rețetei: sus poza mică, lângă ea timpul, etichetele și butoanele „Adaugă la favorite” și „Exclude pentru mine” (pe telefon, butoanele sunt sub poză). Dedesubt, ingredientele, iar în dreapta clipul și prepararea. Pe telefon, toate vin una sub alta. Poza nu se mărește.
   - Condimentele, uleiurile și sosurile stau sub ingredientul pe care se pun: „+ condiment sau sos”, la fiecare ingredient, în rețetă și în variantă. Același condiment poate sta sub mai multe. Dacă scoți ingredientul, pleacă și ele.
   - Când adaugi ingrediente sau condimente, fereastra rămâne deschisă până apeși „Gata”. Cele puse au o bifă; dacă alegi din nou unul, îi schimbi gramele. După fiecare alegere, textul căutat e selectat, ca să-l scrii direct pe următorul.
   - Rețeta nouă: pui ingredientele direct cu grame, ca primă variantă: îi scrii numele, porțiile și, dacă vrei, caloriile pe porție. Fără nume, se numește după calorii („595 kcal”). „Editează” deschide același formular și e singurul loc unde se schimbă rețeta și variantele. O alegi din butoane, o schimbi sau o ștergi. Variante în plus adaugi cu „+ Variantă”, la rețeta nouă sau de pe pagina rețetei, nu din „Editează”. „Salvează” le salvează pe toate odată; până atunci nu se schimbă nimic.
   - Pe pagina rețetei e un singur card „Ingrediente”. Variantele sunt butoane deasupra listei, de la cea mai mică la cea mai mare; cea aleasă arată gramele, caloriile și notele ei și stă în adresă. „+ Variantă” deschide „Editează”, cu încă o variantă la fel ca cea aleasă.
   - Condimentele uscate (sare, piper, boia, cacao) se văd în fracțiuni de linguriță, cu gramele lângă: „½ linguriță · 1 g”. + și − trec prin ⅛, ¼, ⅓, ½, ¾, 1, apoi din jumătate în jumătate; un condiment nou pornește de la ¼. Se salvează tot în grame, din care se calculează sodiul. Regula e simplă: ce pui pe cântar e în grame, ce presari e în lingurițe. Un condiment apare așa dacă are porția „lingurita”, cu greutatea ei (sare 6 g, piper 2,3 g); fără ea, rămâne în grame.
   - Uleiul și sosurile au grame, în fiecare loc; pornesc de la o porție mică și se schimbă din 1 în 1 gram; celelalte alimente, din 10 în 10, și în planuri. Orice număr se poate scrie direct. La fiecare ingredient e butonul „schimbă”, cu 2 alternative; condimentele de sub el rămân.
   - Varianta nouă pornește de la cea aleasă: scrii caloriile pe porție și gramele se calculează singure, cu aceleași proporții. Dacă nu-i dai un nume, îl ia după calorii și se schimbă odată cu ele.
   - „Ajustează”, sub numele variantei, aduce gramele la ce spune numele. Un număr („Varianta 600kcal”) se calculează în aplicație, iar butonul apare doar dacă ești pe lângă cu mai mult de 1%. O temă („High protein”, „Low carb”) merge la DeepSeek, care mută grame între ingrediente: fiecare rămâne, între o cincime și de 3 ori cât era. Aplicația aduce apoi caloriile la numărul din nume sau, dacă nu e, la cele de dinainte. Vezi gramele și valorile înainte și după, apoi alegi „Aplică” sau „Renunță”.
   - Butonul **„Generează rețetă”** (§8).
4. **Planuri**
   - Lista de meal plan-uri, cu buton de duplicare.
   - Editorul: 1–5 mese cu etichete. În fiecare masă pui variante și alimente. Totalul pe zi apare lângă ținta ta.
   - **Mese salvate**: le faci aici sau le salvezi din meniul ⋯ al unei mese, din plan sau din Azi.
5. **Cumpărături**
   - Alegi planurile și câte zile, ex. „A × 5 zile” + „B × 5 zile”.
   - Lista e grupată pe rețete, iar alimentele simple au grupul lor. Fiecare produs are bifă. Ce bifezi intră și în cămară. Merge offline, în magazin.
6. **Progres**
   - Perioada: 7, 30 sau 90 de zile. Zilele fără nimic notat nu intră în medii.
   - Calorii: media, ziua cea mai mare și cea mai mică, zilele în țintă (±10%), o bară pe zi față de țintă.
   - Macro: media pe zi față de țintă și în câte zile ai atins proteina.
   - Carbohidrații: ce parte vine din alimente A, B și C, și ce alimente C au adus cei mai mulți.
   - Obiectivul, sus: de unde ai pornit, unde ești, cât mai ai, data estimată după ținta de calorii salvată și după ritmul tău real (media pe 7 zile, pe ultimele 2–4 săptămâni).
   - Obiectivul se măsoară după media pe 7 zile, iar cardul o spune și arată lângă ea ultima cântărire. Fără cântăriri în ultimele 7 zile, se ia ultima cântărire.
   - Greutatea: cântăririle (cu ziua săptămânii) și media pe 7 zile, pe un grafic. Apeși oriunde pe grafic și sus apar cea mai apropiată cântărire și media din ziua aceea. Pe 7 zile, fiecare punct are cifra lui; pe 30 și 90, doar cea mai mare și cea mai mică.
   - Media pe săptămână: ultimele 8 săptămâni, de luni până duminică, din câte cântăriri sunt, cu diferența față de săptămâna de dinainte (dacă o săptămână n-are cântăriri, față de ultima care are).
   - **Talia și măsurile tale**: din lista de sus a cardului alegi Greutate, Talie sau o măsură făcută de tine. Graficul, media pe 7 zile, ultimele valori și media pe săptămână se schimbă după ce alegi.
   - „Măsură nouă” din aceeași listă cere numele (ex. „Solduri”), unitatea (cm, kg sau %) și prima valoare. Numele nu poate fi al uneia pe care o ai deja. Pe a ta o poți edita (nume și unitate; cifrele rămân) sau șterge cu tot ce ai notat la ea. O măsură există cât timp are măcar o valoare.
   - Obiectivul și țintele de calorii folosesc doar greutatea.
   - Când media pe 7 zile se depărtează cu cel puțin 1 kg de greutatea din profil, poți recalcula țintele cu un buton.
   - Zilele notate la rând și ultimele 30 de zile.
7. **Profil**
   - Calculatorul și țintele (modificabile), cu obiectivul: greutatea țintă și ritmul.
   - Excluderi și „îmi place”.
   - Contul (nume, email, parolă, ștergerea contului), bucătăria, limba și ieșirea din cont.
   - Pentru admini, linkul spre **Administrare**: taburile Cerere (alimentele adăugate în bucătării, grupate după cod de bare sau nume: cele din cel puțin 3 bucătării, cu „Pune în bază” și „Seamănă cu: …” când baza are ceva apropiat), Rapoarte și Utilizatori (rolurile).

Peste tot unde apare o listă de rețete sau alimente, ce ai exclus nu apare.

---

## 6. Adăugarea unui aliment

```mermaid
flowchart TD
  S[Scanezi codul] --> OFF{E în Open Food Facts?}
  OFF -->|da| PRE[Valori precompletate]
  OFF -->|nu| FOTO[Poză la etichetă]
  FOTO --> PRE
  MAN[Scrii manual] --> PRE
  PRE --> AI[DeepSeek completează ce lipsește și dă notele]
  AI --> VER[Verifici și salvezi]
```

- Ce citește DeepSeek din poza etichetei e exact. Ce completează doar după nume e marcat „estimat”, în formular și pe pagina alimentului. Marcajul rămâne după salvare, și în baza generală, până schimbi valoarea sau apeși „Le-am verificat”.
- Țara vine completată după ce scrii numele, din fusul orar al telefonului; se poate schimba. Fructele, legumele și ouăle fără marcă și fără cod de bare rămân fără țară.
- „Cod de bare” se scrie sau se scanează în formular, la adăugare și la editare. O cifră greșită sau lipsă oprește salvarea; un cod aflat deja la alt aliment dă doar un avertisment.
- Din lista de alimente se poate edita și șterge direct: creion și coș la capătul rândului pe calculator, trei puncte pe telefon. Apar doar la alimentele pe care utilizatorul are voie să le modifice. Căutarea și filtrele listei stau în adresă, deci se păstrează la întoarcere.
- Poza alimentului se mărește cu mouse-ul pe ea sau, pe telefon, când ții degetul pe ea 0,3 secunde: în listă, pe pagina alimentului și în formular.
- Numele alimentului are doar prima literă mare și nu are diacritice; marca rămâne cum e scrisă. În câmpurile cu zecimale, punctul devine virgulă (în engleză, virgula devine punct).
- „Valorile sunt pentru produsul: negătit / gătit” apare la carne, pește, cereale și paste, leguminoase, cu „negătit” ales. Starea se vede lângă nume sau în fața valorilor, nu se scrie în nume.
- „Există deja?” apare sub nume când un aliment existent seamănă cu cel scris: „Da, e acesta” îl deschide pe cel existent, „Nu, e altul” continuă.
- La fiecare aliment, DeepSeek întoarce: valorile care lipsesc, categoria, `glycemic_grade` și un motiv de o propoziție.
- „Sare” (g) și „Sodiu” (mg) sunt legate: completezi ce scrie pe etichetă, cealaltă se calculează (1 g de sare = 400 mg de sodiu). Peste 100, sarea e luată ca mg. Se salvează doar sodiul.
- Formularul oprește valorile pe care serverul le-ar refuza (peste 900 kcal, 100 g sau 40.000 mg de sodiu). Dacă serverul refuză totuși un aliment, un mesaj spune care și rămâne pe ecran până îl închizi.
- „Porții”: oricâte (cel mult 20), cu nume scris liber și grame. Fără nume, porția e o bucată. Prima e cea principală. La salvarea în baza generală, DeepSeek le traduce numele.
- „Sugerează”, lângă „Categorie”, cere de la DeepSeek doar categoria, după nume, marcă și descriere.
- La salvarea în baza generală, dacă numele e scris într-o singură limbă, DeepSeek îl traduce în cealaltă. Dacă nu răspunde, alimentul se salvează cu numele scris.
- Fără internet, alimentul se salvează cu ce ai completat tu. Notele vin când revine internetul.
- Alimentul nou intră în bucătăria ta. Un admin are bifa „Adaugă în baza generală”, bifată de la început, iar pe alimentele din bucătăria lui butonul „Pune în baza generală”.

**Criteriile date AI-ului**, ca notele să fie la fel de la un aliment la altul:
- **Glicemic**, pentru cine are rezistență la insulină. Se judecă după **încărcătura glicemică** a unei porții obișnuite: indicele glicemic × gramele de carbohidrați din porție / 100.
  - **A**: 10 sau mai puțin.
  - **B**: 11–19.
  - **C**: 20 sau mai mult.
  - Excepții: laptele, iaurtul, chefirul, budincile proteice și proteina din zer primesc cel puțin B, pentru că urcă insulina mai mult decât arată indicele glicemic. Brânzeturile, inclusiv cottage, nu sunt o excepție: contează doar încărcătura glicemică. Zahărul, mierea și siropurile primesc C indiferent de porție; alte dulciuri și sosurile cu zahăr adăugat primesc cel puțin B.

**Notele calculate din valori**, fără AI, deci ies mereu la fel și apar și offline:
- **Proteină**, pentru dietele high protein. Contează partea din calorii care vine din proteină (proteine × 4 / kcal), plus un minim de grame, ca legumele să nu iasă A doar pentru că au foarte puține calorii.
  - **A**: cel puțin 30% din calorii și cel puțin 8 g la 100 g (pui, ton, albuș, iaurt grecesc, whey, ou).
  - **B**: cel puțin 15% din calorii și cel puțin 5 g la 100 g (linte, năut, brânzeturi).
  - **C**: restul (pâine, orez, nuci, dulciuri, legume).
- **Volum**: câte calorii are la 100 g. Puține calorii înseamnă porții mari care satură.
  - **A**: până la 150 kcal (legume, fructe, carne slabă, lactate degresate).
  - **B**: 151–400 kcal.
  - **C**: peste 400 kcal (nuci, uleiuri, dulciuri).
  - Cerealele și pastele sunt în bază negătite, deci ies B, deși fierte ar avea volum A.

**Categorii** (listă fixă, AI-ul alege una dintre ele): legume, legume cu amidon, fructe, fructe de pădure, carne albă, carne roșie, mezeluri, pește și fructe de mare, ouă, lactate, brânzeturi, cereale și paste, pâine și panificație, leguminoase, nuci și semințe, uleiuri și grăsimi, sosuri și condimente, dulciuri și îndulcitori (miere, zahăr), băuturi, mâncare gata făcută (feluri cumpărate, ca shaorma; nu intră în rețetele făcute de AI).

---

## 7. Calcule

**Valorile unei variante**
- Se adună valorile fiecărui ingredient: `grams / 100 × valoarea la 100 g`.
- Valorile pe o porție = totalul împărțit la `servings`.
- Varianta la un număr de calorii: gramele fiecărui ingredient × (kcal dorite / kcal pe porție), rotunjite la 1 g; condimentele în lingurițe, la cea mai apropiată fracțiune.

**Notele unei variante**
- Nota glicemică = media notelor ingredientelor (A=1, B=2, C=3), ponderată după carbohidrații pe care îi aduce fiecare ingredient, apoi rotunjită. Dacă rețeta aproape nu are carbohidrați, nota e A.
- Nota de proteină se calculează pe o porție, nu la 100 g. Altfel, apa dintr-un shake sau dintr-o supă ar strica nota. **A**: cel puțin 30% din calorii și cel puțin 15 g pe porție. **B**: cel puțin 15% din calorii și cel puțin 8 g pe porție. **C**: restul. Ex.: 25 g de whey cu 300 g de apă = 18 g de proteine, deci A.
- Nota de volum se calculează din totalurile variantei, cu aceleași praguri ca la un aliment. Uleiul nu aduce proteină, dar aduce calorii, deci coboară amândouă notele.

**Alternativele unui ingredient**
- Se caută în aceeași categorie, fără alimentele excluse de tine.
- Se aleg cele 2 alimente cu valorile cele mai apropiate (kcal, proteine, carbohidrați, grăsimi la 100 g).
- Gramajul se ajustează ca alternativa să aducă aceleași calorii.
- Se calculează în telefon, deci merge offline.

**Țintele din calculator** (valorile pornesc de aici, apoi le modifici cum vrei)
- Metabolism bazal, formula Mifflin-St Jeor: `10 × kg + 6,25 × cm − 5 × vârstă`, plus 5 la bărbați și minus 161 la femei.
- Înmulțit cu nivelul de activitate: sedentar 1,2 · ușor 1,375 · moderat 1,55 · foarte activ 1,725.
- Obiectiv: greutatea țintă și ritmul pe săptămână (slăbire 0,25 / 0,5 / 0,75 / 1 kg, masă 0,25 / 0,5 kg). 1 kg are cam 7.700 kcal, deci ritmul se scade (sau se adaugă) zilnic: 0,5 kg pe săptămână = 550 kcal pe zi. La menținere nu se schimbă nimic.
- Ținta nu coboară sub 1.500 kcal la bărbați și 1.200 la femei; calculatorul spune atunci ritmul care rămâne. Sub metabolismul bazal apare un avertisment.
- Proteine 2 g/kg la slăbire, altfel 1,6 g/kg, cel mult 40% din calorii; sub câmp apare cât înseamnă în g pe kg. Grăsimi 0,8 g/kg, cel mult 35%. Carbohidrații sunt caloriile rămase.
- Fibre 14 g la fiecare 1000 kcal. Sodiu maxim 2000 mg, recomandarea OMS (5 g de sare).
- Dacă proteinele, carbohidrații și grăsimile nu adună 100% din calorii, apare un avertisment.

**Lista de cumpărături**
- Cantitate = gramele pe porție × porțiile din masă × zilele.
- Grupată pe rețete. Același aliment din două rețete apare în ambele grupuri.
- Unde alimentul are porții, apare și câte din cea principală: „≈ N buc” sau „≈ N × cana mare”.

---

**Dieta unei rețete** (din categoriile ingredientelor, ale rețetei și ale tuturor variantelor ei)
- Vegană: doar plante.
- Lacto-vegetariană: și lactate, brânzeturi sau unt. Ovo-vegetariană: și ouă. Ovo-lacto vegetariană: și ouă, și lactate.
- Pescetariană: are pește, fără carne.
- Carnivoră: are carne, iar restul vine tot de la animale. Carne și plante la un loc: nicio dietă.
- Un dulce (ciocolată, biscuiți) poate avea lapte și ouă, dar nu se știe din categorie. O rețetă cu dulciuri e deci doar „vegetariană”, dacă nu are și ouă, și lactate. Excepție, după nume: zahărul, siropul de arțar sau de agave și îndulcitorii sunt plante; mierea nu e vegană, dar nu schimbă restul (whey + miere = lacto-vegetariană). Untul și untura se recunosc după nume, pentru că stau în aceeași categorie cu uleiurile.
- O mâncare gata făcută sau un aliment necunoscut: fără dietă. Un sos cu carne nu se vede din categorie, deci acolo alegi tu dieta.
- Filtrul arată tot ce poate mânca cineva cu dieta aleasă. „Vegetariană” și „ovo-lacto”: toate rețetele fără carne și pește. „Lacto” și „ovo”: și pe cele vegane. „Pescetariană”: și pe toate cele vegetariene.

## 8. Generează rețetă

Scrii ce vrei, ex. „am poftă de un desert cu mere”. Poți adăuga o limită, ex. „sub 300 kcal”.

DeepSeek primește:
- cererea ta;
- alimentele din baza generală și din bucătăria ta, fără cele excluse de tine;
- ce îți place;
- limita ta sau, dacă nu ai dat una, cât mai ai azi din kcal și macro.

DeepSeek întoarce o rețetă completă: nume, ingrediente din bază cu gramaje, pași, timp, dificultate, porții și etichete.
Dacă îi trebuie un ingredient care nu e în bază, îl marchează „lipsește” și îl adaugi tu.

Vezi rețeta cu valorile calculate de aplicație (nu cele spuse de AI), o modifici dacă vrei și o salvezi ca rețetă nouă, cu prima variantă.
Fără internet, butonul nu e disponibil.

---

## 9. Stadiul

Construit pe 2026-10-04, toți cei 7 pași:
1. **Fundația**: proiectul, login-ul, baza de date, aplicația instalabilă pe telefon, offline.
2. **Alimente**: adăugare manuală, scanare, poză la etichetă, notele de la DeepSeek.
3. **Rețete**: main, variante, calculul valorilor și al notelor, alternativele.
4. **Meal plans**.
5. **Profil și Azi**: calculatorul, țintele, jurnalul, cât mai ai.
6. **Cumpărături**.
7. **Excluderi** și **Generează rețetă**.

Adăugat tot pe 2026-10-04, după primul test: versiunea de desktop, notele A–C (glicemic de la DeepSeek, proteină și volum calculate din valori), ecranul Progres cu greutatea, scanarea din Azi, copierea zilei de ieri, valorile pe porție și obiectivele (greutate țintă și ritm, cu progresul și data estimată în Progres).

Adăugat apoi, tot pe 2026-10-04:
- **Bucătăria comună** ([bucataria.md](bucataria.md)): cămara în locul favoritelor; invitație prin link (`/invite/<token>`, o dată, 7 zile), cu cont nou sau cu „Aduci și ce ai tu?” (Da = aduci tot, Nu = arhivă); plecarea cu o copie a tot; arhiva adusă înapoi din Profil; proprietarul (`kitchens.owner_id`), singurul care scoate membri și care alege cine e editor și cine e cititor, iar la plecarea lui rolul trece la un membru rămas. Alimentele din baza generală rămân ale tuturor conturilor; cele adăugate de membri sunt ale bucătăriei (vezi mai jos).
- **Română și engleză**: aplicația (react-i18next, limba din browser, comutator în Profil și pe login), mesajele API-ului (`Accept-Language`, `messages.properties`), numele alimentelor și motivul notei glicemice în ambele limbi (`foods.name_en`, `foods.grades_reason_en`), răspunsurile DeepSeek în limba cererii.
- **Contul tău**, în Profil: nume, email cu link de confirmare pe adresa nouă, parolă cu parola actuală. „Am uitat parola” cu link pe email, valabil 2 ore. Emailurile pleacă prin Resend.
- **Limitarea cererilor**: 10 pe minut de la o adresă IP la login, cont și invitații; 30 la 10 minute pe cont la AI (fără verificarea stării AI-ului); peste limită, 429 cu `Retry-After` și mesajul „Încearcă din nou peste N min.”.
- **Scanarea farfuriei**: poză → DeepSeek recunoaște alimentele din bază și gramele (în starea din bază: orez uscat, carne crudă) și estimează ce nu e în bază → verifici → intră în jurnal; cele estimate fără `foodId`, marcate „estimat”.
- **Azi**: pe toată lățimea pe desktop, banda de sus (inel, 5 bare, Progres), mesele în grilă, cu macro-urile fiecăreia; fără plan, ziua pornește goală și „Adaugă o masă” cere numele mesei; „Copiază dintr-o zi…” (toată ziua sau o masă); „Ziua e completă”, cu greutatea estimată peste 4 săptămâni.
- **Meniul din stânga**: numele utilizatorului, cu un cerc cu inițiala, în locul lui „Profil”. Sub el, numărul versiunii; pe telefon, versiunea e în Profil.
- **Rețetele generate**: pașii fără numere duble.
- **Țintele în Profil**: procentul din calorii lângă proteine, carbohidrați și grăsimi, plus comutatorul „Macro în: grame / procente” (se salvează tot în grame).
- **Conturi și roluri** ([ghid/15-conturi-si-roluri.md](ghid/15-conturi-si-roluri.md)):
  - contul nou din pagina de login (`/register`), cu email de confirmare prin Resend (link `/confirm-account`, 2 ore), retrimiterea emailului și 403 la login până la confirmare; conturile vechi, cele din invitație și cele din `create-user` sunt confirmate direct;
  - rolul `admin` (tabelul `user_roles`), dat din pagina Administrare sau cu `set-role` pe server; pe laptop, primul cont de test e admin;
  - `foods.kitchen_id`: alimentele adăugate de utilizatori rămân în bucătăria lor; baza generală o modifică doar adminii; la plecarea din bucătărie, alimentele ei se copiază și tot ce arăta spre ele arată spre copii; AI-ul vede doar baza generală și bucătăria ta; lista de conturi din sincronizare are doar membrii bucătăriei;
  - pagina Administrare: Cerere („Pune în bază” deschide formularul cu valorile, iar la salvare face o copie în baza generală; arată cele din cel puțin 3 bucătării, restul cu „Arată toate”), Rapoarte, Utilizatori;
  - „Raportează o greșeală” la alimentele din baza generală;
  - țara de unde a fost luat un produs (`foods.country`), cu filtru în listă; „Există deja?” la adăugare și „Seamănă cu” în Cerere, ca să nu apară duplicate;
  - limita zilnică la AI: 20 pe utilizator, 5 pe cont de probă, 300 pe toată aplicația, fără limită pentru admini;
  - ștergerea contului din Profil;
  - contul de probă: „Încearcă fără cont”, cu date de exemplu, șters automat după 24 de ore, cel mult 200 în același timp.

Ce mai e de făcut:
- **Deploy-ul pe Contabo**: după confirmarea plății și primirea IP-ului, îl faci tu, după `docs/ghid/09-deploy.md`, cu DNS-ul în Namecheap și domeniul verificat în Resend.
- **Primul admin pe server**: după primul deploy cu rolurile, rulezi `set-role --email adresa-ta --role admin` (`docs/ghid/09-deploy.md`, pasul 9). Până atunci, nimeni nu poate modifica baza generală.
- **Partajarea în afara bucătăriei** (rețetă sau plan trimis ca link, „Salvează la mine”): nu e construită.
- **Netestat cu o poză reală**: scanarea a fost verificată cu farfurii desenate (inclusiv ramura „estimat”, cu o pizza); o poză adevărată încă nu.
