# 6. Alimente, scanare și AI

Un aliment nou intră în aplicație pe unul din trei drumuri: scanezi codul de bare, faci o poză la etichetă sau îl scrii de mână. Toate trei ajung în același formular, unde verifici ce s-a completat și salvezi. Alimentul intră în **bucătăria ta**, unde îl văd doar membrii ei. În cămară nu intră singur. Un admin are în plus bifa **„Adaugă în baza generală”**, bifată de la început: așa alimentul îl văd toate conturile. Cine modifică ce aliment e explicat în [capitolul 15](15-conturi-si-roluri.md).

```mermaid
flowchart TD
  S[Scanezi codul] --> L{E deja în telefon?}
  L -->|da| F[Deschide fișa lui]
  L -->|nu| OFF[API: Open Food Facts]
  OFF -->|găsit| AI[API: DeepSeek completează]
  OFF -->|negăsit| FORM[Formularul]
  P[Poză la etichetă] --> AI
  M[Scrii manual] --> FORM
  AI --> FORM
  FORM --> SAVE[saveRow, ca orice modificare]
```

Codul pentru ecran e în `web/src/routes/_app/foods/new.tsx`.

## Scannerul

Browserele au o funcție pentru coduri de bare, `BarcodeDetector`, dar Safari de pe iPhone nu o are. Așa că aplicația folosește **zxing**, o bibliotecă de citit coduri, compilată în WebAssembly (`.wasm`): cod rapid care rulează în browser.

- Fișierul `.wasm` e servit de aplicația ta, nu de pe un site extern. Așa, scannerul merge și offline și nu trimite nimic în afară.
- Formatele citite: EAN-13 și EAN-8 (codurile de pe produsele din România), UPC și QR.
- Camera pornește cu `getUserMedia`. Browserul cere permisiunea o dată și merge doar pe HTTPS sau pe `localhost`.

Codul e în `web/src/components/app/scanner.tsx`. La fiecare 120 ms, scannerul ia o imagine din video și caută un cod în ea. Când găsește unul, telefonul vibrează scurt și oprește camera.

## Codul de bare în formular

Câmpul **„Cod de bare”** e sub marcă, și când adaugi, și când editezi un aliment. Îl scrii de mână sau apeși butonul de lângă el și îl scanezi. E opțional, dar cu el scanarea găsește produsul data viitoare.

- **Cifră greșită**: ultima cifră a codului se calculează din celelalte. Dacă nu se potrivește, sau dacă lipsesc cifre, formularul îți spune și nu salvează codul. De exemplu, 5941884005192 e bun, iar 5941884005193 nu.
- **Cod folosit deja**: dacă alt aliment are același cod, apare „Codul e deja la „Mix fructe tropicale”.”. E doar un avertisment, poți salva.
- Un cod mai vechi, deja salvat, nu te oprește când schimbi altceva la aliment.

Regulile sunt în `web/src/lib/barcode.ts`.

## Open Food Facts

Open Food Facts e o bază publică și gratuită de produse, completată de oameni din toată lumea. Telefonul nu o întreabă direct, ci prin API:

```
GET /api/barcode/5941234567890
```

`foods/OpenFoodFacts.java` cere de la `world.openfoodfacts.org` doar câmpurile de care e nevoie și le transformă:
- **calorii**: ia `energy-kcal_100g`; dacă lipsește, împarte kilojoulii la 4,184;
- **sodiu**: Open Food Facts îl dă în grame, aplicația îl vrea în miligrame (×1000). Dacă lipsește, îl calculează din sare: sarea are 40% sodiu, deci 1 g de sare înseamnă 400 mg de sodiu;
- **numele**: întâi numele în română, dacă există.

Produsele românești lipsesc des. Atunci formularul se deschide doar cu codul completat, iar tu faci o poză la etichetă sau scrii valorile. La fel se întâmplă când Open Food Facts nu răspunde: API-ul spune asta (502), nu că produsul nu există.

## Cum se scriu numele și cifrele

- **Numele** are doar prima literă mare și nu are diacritice: „BRÂNZĂ de Vaci” devine „Branza de vaci” când ieși din câmp. Nu trebuie să te gândești cum îl scrii. Regula se aplică și numelor venite din Open Food Facts sau de la AI, ca toate alimentele să arate la fel. Marca rămâne cum o scrii. Regula e `formatFoodName`, din `web/src/lib/food-name.ts`.
- **Cifrele** au virgulă, ca în restul aplicației: dacă scrii punct, devine virgulă pe loc. Literele nu intră. În engleză e invers: virgula devine punct. La fel merg toate câmpurile cu zecimale, și la grame, și în Profil (`decimalText`, din `web/src/lib/decimal.ts`).

## Țara

Valorile de pe etichetă țin de țara în care se vinde produsul. Câmpul **„Țara de unde l-ai luat”** ține minte asta, ca cineva din altă țară să știe de unde sunt valorile. Pe pagina alimentului scrie „înregistrat în România”, iar lista de alimente se poate filtra după țară.

- Țara vine completată după ce scrii numele; marca nu e obligatorie. Telefonul o află din **fusul lui orar**: `Europe/Bucharest` înseamnă România, `Europe/Athens` înseamnă Grecia. Nu cere permisiune și merge offline. Dacă l-ai luat din altă parte, o schimbi.
- Fructele, legumele și ouăle fără marcă sunt la fel peste tot, deci rămân fără țară: când alegi categoria, câmpul se golește, iar sub el scrie de ce. Filtrul le arată mereu. Cu marcă sau cod de bare, de exemplu fasole verde Carrefour, primesc țara.
- Filtrul apare când lista are alimente din cel puțin două țări. Cu una singură n-ar avea ce ascunde.

Lista țărilor și ghicitul sunt în `web/src/lib/countries.ts`. Serverul primește doar coduri din standardul ISO (`FoodTable.java`); pentru altceva răspunde `invalid-country`.

## Descrierea

Câmpul **„Descriere”** spune ce conține alimentul. E opțional și e la toate alimentele, dar ajută cel mai mult la mâncarea gata făcută: „pui, cartofi, varză, sos de usturoi”.

- **Pentru oameni**: apare pe pagina alimentului, așa cum ai scris-o. Nu se traduce.
- **Pentru AI**: „Completează cu AI” estimează valorile și din ce scrie aici. O shaorma „fără sos” iese cu mai puține calorii decât una „cu maioneză”.
- O scrii **înainte** de „Completează cu AI”: AI-ul completează doar valorile goale. Dacă o schimbi după, golești valorile și apeși din nou.
- Încap 500 de caractere. Pe server e `foods.description`.

## Sare sau sodiu

- **Ce e**: două câmpuri legate, „Sare” în grame și „Sodiu” în miligrame. Scrii ce găsești pe etichetă, iar cealaltă se calculează: 0,8 g de sare înseamnă 320 mg de sodiu.
- **Ce câștigi**: etichetele din Europa scriu sarea, iar limita zilei e la sodiu. Dacă ai pune sarea în locul sodiului, valoarea ar ieși de 2,5 ori prea mare.
- **Sarea în mg**: 100 g de produs nu pot avea peste 100 g de sare, deci un număr mai mare e luat ca miligrame. Scrii 1900, apare 1,9 g.
- **Valori imposibile**: formularul nu salvează peste 900 kcal, 100 g de macronutrienți sau 40.000 mg de sodiu la 100 g și îți spune care valoare e prea mare. Sunt aceleași limite ca pe server.
- În baza de date se salvează doar sodiul. Calculul e în `web/src/lib/salt.ts`.

## Porții

Un aliment poate avea mai multe **porții**, cu numele scrise de tine: „pumn”, „lingura”, „cana mica”, „cana mare”. La mese alegi porția, fără să cântărești. De exemplu, la ou: „mic · 45 g”, „mare · 65 g”; 2 ouă mari înseamnă 130 g.

- **Adăugarea**: scrii numele și gramele, apoi apeși „Adaugă”. Fără nume, porția e o bucată (la uleiuri, sosuri și dulciuri, o lingură). Dacă scrii iar același nume, se schimbă gramele. Încap 20 de porții, cu nume de cel mult 40 de caractere.
- **Porția principală** e prima, cea verde. Cu ea se completează gramele când adaugi alimentul la o masă, iar lista de cumpărături numără în ea. Apeși pe alta ca s-o schimbi.
- **Pe pagina alimentului**, fiecare porție e un buton care arată valorile ei.
- **În altă limbă**: la salvarea în baza generală, AI-ul traduce numele, toate într-o cerere: „pumn” devine „handful”. Poți scrie numele în oricare din cele două limbi, indiferent de limba aplicației: AI-ul o recunoaște și pune fiecare nume la locul lui. Dacă nu reușește, aplicația te anunță și încearcă din nou la următoarea salvare.
- În jurnal se salvează doar gramele. Dacă schimbi o porție mai târziu, ce ai notat rămâne la fel.

Pe server e `foods.portions`, iar în aplicație regulile sunt în `web/src/lib/portions.ts`.

## Poza produsului

Poza e opțională. Pe pagina alimentului și în formular, lângă nume, apare într-un pătrat mic, la fel de mare la orice poză (cel mult 160 px). Poza se vede întreagă, pe fundal alb, oricât de lată sau de înaltă e.

- **Mărirea**: cu mouse-ul pe poză, apare mare lângă ea. Pe telefon ții degetul pe poză o clipă (0,3 secunde), iar când îl ridici se închide. O atingere scurtă deschide alimentul, ca înainte. Merge în lista de alimente, pe pagina alimentului și în formular. Codul e în `web/src/hooks/use-photo-zoom.ts`.
- **Micșorarea**: înainte de trimitere, telefonul aduce poza la cel mult 1280 px pe latura mare și o face JPEG cu calitate 80%. O poză de 4 MB ajunge la câteva sute de KB. Fundalul transparent devine alb. Codul e în `web/src/lib/photos.ts`.
- **Stocarea**: fișierul stă pe server, în `/data/photos`, iar în baza de date rămâne doar id-ul lui (`foods.photo_id`). O vede doar cine e logat.
- **Offline**: poza stă și în telefon. Dacă n-ai internet când o adaugi, pleacă la server când revine.

## Mâncare gata făcută

O shaorma cumpărată e, teoretic, o rețetă, dar nu știi ce și cât au pus în ea. Categoria **„mâncare gata făcută”** e pentru astfel de feluri: shaorma, pizza, o ciorbă la pachet. O adaugi ca pe orice aliment, cu valorile la 100 g, și apoi notezi doar câte grame ai mâncat.

- Valorile sunt o estimare, dacă localul nu le scrie: fiecare face altfel shaorma. La „Marcă” poți scrie localul, iar la „Descriere” ce conține.
- La „Porții” poți pune cât cântărește una, de exemplu 400 g, sau „mica” și „mare”. Atunci o adaugi fără să cântărești.
- Nu apare „negătit / gătit”, pentru că e mereu gata de mâncat.
- „Generează” din Rețete nu o folosește ca ingredient.
- Ce gătești tu rămâne la **Rețete**, unde caloriile se calculează exact, din ingrediente.

## Negătit sau gătit

100 g de orez negătit au 365 kcal, iar 100 g de orez fiert cam 130. Câmpul **„Valorile sunt pentru produsul”** spune la care din ele se referă cifrele, ca să știi ce cântărești.

- Apare doar la carne albă, carne roșie, pește și fructe de mare, cereale și paste, leguminoase. La restul (fructe, legume, lactate…) nu apare, ca să nu ai ce alege degeaba.
- **„negătit”** e ales de la început. Alegi **„gătit”** la conserve sau la ce cumperi deja gătit, de exemplu năut la conservă sau pui la rotisor.
- Aplicația arată singură starea, tradusă: „Orez alb · negătit” în rețete, planuri, cumpărături și „Azi”, sau în fața valorilor, în listele de pe telefon. Nu o scrii în nume.
- „Orez” gătit și „Orez” negătit sunt două alimente diferite, și la „deja în baza generală”.

Pe server e `foods.cooked` (adevărat sau fals). Categoriile la care contează și textul sunt în `web/src/lib/food-state.ts`.

## „Există deja?”

Scanarea recunoaște un produs doar dacă alimentul are codul de bare salvat. Dacă nu îl are, același iaurt s-ar adăuga a doua oară. De aceea formularul compară ce scrii cu alimentele pe care le ai deja și arată cel mult trei care seamănă:

- **„Da, e acesta”** deschide alimentul existent. Dacă ai scanat un cod, iar alimentul nu are unul și ai voie să-l modifici, codul se salvează la el: data viitoare scanarea îl găsește.
- **„Nu, e altul”** ascunde propunerea și continui.

`similarFoods`, din `web/src/lib/similar-foods.ts`, numără cuvintele comune din nume și marcă, fără diacritice și cu o literă greșită acceptată. „Olympus iaurt grecesc 10%” seamănă cu „Iaurt grecesc · Olympus”. Nu seamănă două mărci diferite și nici două procente diferite: 2% și 10% sunt alimente diferite.

## Editezi și ștergi din listă

În lista de alimente nu mai trebuie să deschizi alimentul ca să-l editezi sau să-l ștergi:

- **pe calculator**, la capătul rândului sunt un creion și un coș de gunoi;
- **pe telefon**, la capătul rândului sunt trei puncte, cu „Editează” și „Șterge”.

Butoanele apar doar la alimentele pe care ai voie să le modifici: un utilizator obișnuit le vede la cele din bucătăria lui, un admin și la cele din baza generală (`useCanEditFoods`, din `web/src/hooks/use-data.ts`). Ștergerea cere confirmare.

După salvare revii de unde ai plecat. Lista își păstrează căutarea și filtrele, pentru că stau în adresă: `/foods?scope=all&category=sweets`.

**La rețete e la fel**: pe fiecare card, peste poză, sunt steluța de favorite, creionul și coșul (pe telefon, steluța și trei puncte). Steluța o au toți, pentru că favoritele sunt ale fiecăruia. Editarea și ștergerea le au doar editorii bucătăriei. Ștergerea ia și variantele rețetei (`deleteRecipe`, din `web/src/db/mutations.ts`).

## Etichetele rețetelor

- **Ce sunt**: cuvinte puse pe o rețetă, ca „cină” sau „rapid”.
- **Ce câștigi**: găsești repede ce cauți. „cină” + „rapid” arată doar cinele rapide.

Sunt două feluri:

- **Mesele** (mic dejun, prânz, cină, gustare) sunt aceleași pentru toți. Se salvează ca un cod (`dinner`), iar aplicația le traduce. Dacă scrii tu „cina”, se pune tot codul (`tagFrom`, din `web/src/lib/recipe-tags.ts`).
- **Celelalte** sunt lista bucătăriei, în tabelul `recipe_tags`. O văd toți membrii, iar alte bucătării au lista lor. Nu se traduc. O bucătărie nouă începe doar cu „desert” (`addStartingTag`, din `auth/AccountService.java`).

Cu „Editează” adaugi, redenumești sau ștergi una. Rețeta ține numele etichetei, nu id-ul ei, așa că telefonul schimbă și rețetele care o au (`web/src/db/recipe-tags.ts`). Exemplu: redenumești „la pachet” în „pentru birou” și toate rețetele cu „la pachet” au acum „pentru birou”. Merge și fără internet.

**Dieta** (vegetariană, ovo-lacto, lacto, ovo, vegană, pescetariană, carnivoră) nu e o etichetă pusă de mână: aplicația o află din categoriile ingredientelor, la rețetă și la toate variantele ei (`dietOf`, în același fișier). Dacă adaugi pui, „vegetariană” dispare singură. Când nu poate fi sigură, de exemplu la o mâncare gata făcută, nu scrie nimic. Un sos cu carne nu se vede din categorie, așa că poți alege tu dieta în formular.

## Condimentele, sub ingredientul lor

- **Ce sunt**: condimentele, uleiurile și sosurile puse sub ingredientul pe care merg.
- **Ce câștigi**: vezi dintr-o privire ce se pune pe ce. Sub curcan stau uleiul și sarea, sub orez doar sarea.

Gramele și legătura „sarea merge pe curcan” (`forFoodId`) sunt în variantă, pe fiecare ingredient. Rețeta ține doar un rezumat al variantelor: toate alimentele în `ingredient_food_ids` și legăturile în `seasonings`. Așa lista de rețete caută excluderile fără să deschidă variantele. Telefonul reface rezumatul când salvezi sau ștergi o variantă (`web/src/db/recipes.ts`). Dacă sarea stă în două locuri, are grame în fiecare, iar caloriile, sodiul și lista de cumpărături le adună.

Dacă schimbi curcanul cu pui, condimentele rămân pe pui. Dacă îl scoți, pleacă și ele. Regulile sunt în `web/src/lib/recipe-ingredients.ts`.

### Lingurițe pentru ce presari

Nimeni nu cântărește 1 g de piper, deci condimentele uscate se văd în lingurițe: „½ linguriță · 1 g”. Uleiul și sosurile rămân în grame, pentru că la ele contează caloriile.

Aplicația știe că un condiment merge în lingurițe dacă are porția „lingurita”, cu greutatea ei. O linguriță de sare are 6 g, una de piper 2,3 g. În bază se salvează tot gramele. Regulile sunt în `web/src/lib/teaspoons.ts`.

## Pașii unei rețete

- **Ce sunt**: un rând pentru fiecare pas, numerotat singur, cu o poză dacă vrei. Rețeta poate avea și un link de clip.
- **Ce câștigi**: când gătești, atingi pasul făcut și se taie, ca pe o listă, deci știi mereu unde ai rămas.

Textul pașilor stă în `instructions`, un pas pe rând, iar pozele în `step_photos`, cu numărul rândului. La salvare, pozele se leagă din nou de rândurile lor (`stepsToSave`, din `web/src/lib/recipe-steps.ts`).

Bifele nu pleacă la server: stau pe telefon, în `localStorage`, doar pentru ziua de azi (`web/src/lib/cooking.ts`). Dacă gătiți amândoi, fiecare are bifele lui.

Clipul e un link. Dacă e de pe YouTube, Google Drive, TikTok sau Instagram, se vede direct în rețetă, într-un **iframe**: o fereastră în care rulează pagina altui site. De acolo vine și riscul, așa că sunt patru limite:

- **Adresa o construiește aplicația** (`playerOf`, din `web/src/lib/video.ts`). Din linkul tău ia doar codul clipului și îl pune într-o adresă știută. Un link de pe alt site rămâne buton.
- **`sandbox`**: playerul poate rula și poate deschide site-ul lui într-un tab nou, dar nu poate duce aplicația pe altă pagină și nu poate descărca fișiere.
- **`Content-Security-Policy`**, în `deploy/Caddyfile`: browserul blochează orice alt site într-un iframe, chiar dacă am greși noi în cod. Tot de acolo, niciun alt site nu poate afișa MacroMate în el.
- **Serverul acceptă numai adrese `http` și `https`**, deci nu ceva ca `javascript:`.

Playerul nu are acces la contul tău sau la datele din aplicație, pentru că browserul ține separat site-urile diferite. YouTube, Google, TikTok și Instagram află însă că te-ai uitat la clip, ca atunci când intri pe site-ul lor.

## DeepSeek

**DeepSeek** e serviciul de AI. Aplicația folosește modelul `deepseek-flash`, adică DeepSeek-V4.1-Flash: primește text și imagini. Modelul e setat în `application.yml`, fișierul de setări al API-ului, la `deepseek.model`. Codul care îl cheamă e `ai/DeepSeek.java`. Căile către fișierele Java din capitolul ăsta pornesc din `api/src/main/java/com/macromate/`.

DeepSeek face opt lucruri în aplicație:

| Ce | Endpoint | Cât durează, cam |
|---|---|---|
| completează un aliment după nume | `POST /api/ai/foods/enrich` | 3–15 s |
| citește eticheta dintr-o poză | același, cu poza | 3–15 s |
| traduce numele unui aliment din baza generală | `POST /api/ai/foods/translate-name` | câteva secunde |
| traduce numele porțiilor lui | `POST /api/ai/foods/translate-portions` | câteva secunde |
| sugerează categoria unui aliment | `POST /api/ai/foods/suggest-category` | câteva secunde |
| sugerează etichetele unei rețete | `POST /api/ai/recipes/suggest-tags` | câteva secunde |
| ajustează gramele unei variante după numele ei | `POST /api/ai/recipes/adjust-grams` | câteva secunde |
| generează o rețetă dintr-o poftă | `POST /api/ai/recipes/generate` | 10–20 s |
| recunoaște mâncarea dintr-o poză | `POST /api/ai/meals/scan` | 10–20 s |

Toate sunt apelate cu `response_format: json_object`, deci răspunsul e sigur JSON valid.

**Cheia** stă doar pe server: în `deploy/.env` în producție, în `api/.env` pe laptop. Niciunul nu e în git. Pe laptop o pui cu:

```bash
read -rs "KEY?Cheia DeepSeek: " && echo "DEEPSEEK_API_KEY=$KEY" >> api/.env; unset KEY
```

Comanda nu afișează nimic. Repornești API-ul și cauți în aplicație: nu mai apare „Cheia DeepSeek nu e setată pe server.”. Testele nu cheamă DeepSeek: au un server fals, `FakeDeepSeek`.

## DeepSeek completează alimentul

DeepSeek primește ce se știe deja și întoarce JSON. Cererea pleacă din telefon la API, iar API-ul cheamă DeepSeek, ca cheia să rămână pe server:

```
POST /api/ai/foods/enrich
{ "name": "Iaurt grecesc", "nameEn": null, "brand": "Olympus", "description": null, "values": { "kcal": 73, "proteinG": 10, "carbsG": null, ... }, "labelImageDataUrl": null }
```

Instrucțiunile pentru AI sunt în `ai/AiPrompts.java`, la `FOOD_ENRICH`. Pe scurt, îi cer:
1. să citească valorile de pe etichetă, dacă e o poză;
2. să completeze valorile lipsă, ținând cont de descriere, dacă e scrisă;
3. să aleagă o categorie din lista fixă;
4. să dea nota glicemică A, B sau C, după încărcătura glicemică a unei porții obișnuite (criteriile sunt în specificație);
5. să scrie motivul notei glicemice într-o propoziție, în română (`reason`) și în engleză (`reasonEn`);
6. să dea numele în română (`name`) și în engleză (`nameEn`). Un nume pe care l-ai scris tu rămâne; AI-ul îl traduce pentru celălalt.

Numele și motivul ajung în coloanele `name`, `name_en`, `grades_reason` și `grades_reason_en`. Aplicația arată varianta limbii de acum, cu `foodName` și `foodReason` din `web/src/lib/food-name.ts`. Căutarea merge pe ambele nume: „blueberries” găsește „Afine”. Formularul are un singur câmp, „Nume în [română]”; din listă alegi limba în care scrii ([capitolul 13](13-romana-si-engleza.md)).

**Traducerea numelui la salvare.** Când adminul salvează un aliment în baza generală cu numele într-o singură limbă, aplicația cere numele și în cealaltă, apoi salvează. Așa, cine folosește aplicația în altă limbă nu vede un nume netradus. Consumă puțin:
- trimite doar numele și o instrucțiune de două rânduri (`FOOD_NAME`), nu toată cererea de mai sus;
- oprește „gândirea” modelului (`thinking: disabled`, în `askSimple` din `ai/DeepSeek.java`), care ar consuma mai mult decât răspunsul;
- nu cere nimic dacă ambele nume sunt scrise sau dacă alimentul e doar al bucătăriei tale.

Dacă DeepSeek nu răspunde în 15 secunde sau nu e internet, alimentul se salvează cu numele scris, iar aplicația îți spune să-l traduci tu. Codul e în `ai/FoodNameTranslator.java` și în `translateDraft` din `web/src/lib/food-draft.ts`. După fiecare răspuns de la DeepSeek, API-ul scrie în log câți tokeni a consumat: „DeepSeek used … tokens”.

**„Sugerează”, lângă „Categorie”.** Când nu știi unde intră un aliment, scrii numele și apeși butonul. AI-ul alege o categorie din listă, iar tu o poți schimba. De exemplu, brânza topită intră la „brânzeturi”. „Completează cu AI” alege și el categoria dacă e goală, dar completează și valorile; „Sugerează” schimbă doar categoria.
- Ține cont de nume, de marcă și de descriere.
- Consumă puțin, ca traducerea: o instrucțiune scurtă (`FOOD_CATEGORY`), fără „gândire”.
- Fără nume, fără internet sau fără cheia DeepSeek, butonul e oprit.

**„Sugerează”, lângă „Etichete”.** Merge la fel, la rețete: AI-ul primește numele, ingredientele și timpul și alege doar din mese și din etichetele bucătăriei tale (`ai/RecipeTagger.java`). Ce inventează se aruncă. Le adaugă la ce ai pus deja, nu șterge nimic. Rețetele făcute cu „Generează” vin direct cu etichete.
- Dacă AI-ul răspunde cu ceva din afara listei, aplicația îți spune să alegi tu. Codul e în `ai/FoodCategorizer.java`.

Notele de proteină și de volum nu vin de la AI: le calculează aplicația din valori, în `proteinGrade` și `volumeGrade` din `web/src/lib/nutrition.ts`.

**Regula după care API-ul combină răspunsul** (`enrich` din `ai/FoodEnricher.java`):
- o valoare pe care ai dat-o tu sau Open Food Facts **rămâne**. AI-ul nu o poate schimba;
- o valoare citită de pe etichetă e **exactă**;
- o valoare completată de AI fără etichetă e **„estimat”**: apare în formular cu un chenar portocaliu și e marcată pe pagina alimentului, și după salvare. Marcajul dispare când schimbi valoarea sau când apeși **„Le-am verificat”**, sub valori. Până atunci, un aliment din baza generală nu apare ca „Verificat”;
- tot ce vine de la AI e adus în limite: calorii 0–900, macro 0–100 g, nota glicemică A/B/C (altceva devine B). O categorie care nu e în listă rămâne goală, ca s-o alegi tu.

## Poza la etichetă

1. Telefonul micșorează poza la 1600 px pe latura mare și o face JPEG. Așa o poză de 4 MB ajunge la câteva sute de KB.
2. Poza pleacă la API ca text (`data:image/jpeg;base64,...`).
3. API-ul o pune lângă întrebare, în cererea spre DeepSeek.

Sarea de pe etichetă devine sodiu, cu aceeași regulă: 1 g de sare înseamnă 400 mg de sodiu.

## Rețeta generată

```mermaid
sequenceDiagram
  participant T as Telefonul
  participant A as API
  participant P as Postgres
  participant D as DeepSeek
  T->>A: „desert cu mere”, cât mai ai azi
  A->>P: alimentele tale, cămara, profilul
  A->>A: scoate ce ai exclus
  A->>D: cererea + lista numerotată de alimente
  D-->>A: rețeta, cu alimente după număr
  A->>A: verifică numerele, le face id-uri
  A-->>T: ciorna rețetei
  T->>T: calculează valorile și notele
```

Câteva alegeri, cu motivul lor:
- **Alimentele sunt trimise numerotate (0, 1, 2…), nu cu id-ul lor.** Un număr scurt e mai greu de greșit pentru AI decât un id de 36 de caractere. API-ul verifică fiecare număr și îl transformă înapoi în id. Numerele care nu există se aruncă.
- **Doar alimentele pe care le vezi.** API-ul trimite alimentele din baza generală și din bucătăria ta. Alimentele altor bucătării nu ajung la DeepSeek.
- **Excluderile se aplică pe server.** Alimentele și categoriile excluse nici nu ajung la DeepSeek, așa că nu are cum să le folosească. La fel și „mâncare gata făcută”: o shaorma nu e un ingredient.
- **Cămara are întâietate.** În listă, alimentele din cămara bucătăriei tale au semnul `pantry`, iar cele care îți plac semnul `liked`. Promptul cere să le folosească întâi pe cele din cămară, apoi pe cele care îți plac.
- **Valorile le calculează aplicația, nu AI-ul.** Ciorna arată calorii calculate din alimentele din bază, cu aceleași formule ca peste tot în aplicație.
- **Ce lipsește din bază vine separat** („Lipsesc din bază”). Nu intră în calcul până nu adaugi alimentul.
- **Pașii vin fără numere.** Promptul cere câte un pas pe rând, fără numere. DeepSeek mai pune uneori „1.”, așa că `recipeSteps` din `web/src/lib/recipe-steps.ts` scoate numerele și liniuțele de la începutul rândurilor. Altfel, pe ecran ar apărea „1. 1. Spală merele”.
- **Limba.** Numele, pașii și ce lipsește vin în limba aplicației.

## Scanarea farfuriei

Faci o poză la mâncare, iar aplicația propune ce să notezi în jurnal. Butonul e camera din antetul ecranului Azi. Codul e în `web/src/components/app/meal-scan.tsx` și în `scan` din `ai/MealScanner.java`.

```mermaid
sequenceDiagram
  participant T as Telefonul
  participant A as API
  participant P as Postgres
  participant D as DeepSeek
  T->>A: POST /api/ai/meals/scan, poza
  A->>P: baza generală + bucătăria ta
  A->>D: poza + lista numerotată
  D-->>A: alimente găsite și estimate
  A->>A: verifică numerele, limitează valorile
  A-->>T: foods, estimated, note
  T->>T: ecranul de verificare
  T->>T: Adaugă la masă
```

1. Telefonul micșorează poza la 1280 px și o trimite ca text, ca la etichetă.
2. API-ul trimite la DeepSeek poza și lista alimentelor din baza generală și din bucătăria ta: număr, nume în română, nume în engleză, categorie, valori la 100 g. Alimentele gătite au semnul `[cooked]`.
3. DeepSeek întoarce, pentru fiecare lucru din farfurie:
   - dacă e în listă: numărul lui și gramele;
   - dacă nu e: numele, gramele și valorile estimate pentru porția aceea, nu la 100 g;
   - plus o notă despre ce nu se vede în poză: uleiul, untul, zahărul.
4. API-ul transformă numerele în id-uri, aruncă numerele care nu există și aduce valorile în limite (de exemplu 1–3000 g).
5. Telefonul arată ecranul de verificare: fiecare aliment cu gramele lui, pe care le schimbi cu + și −, sau îl scoți. Alegi masa și apeși **„Adaugă la masă”**.

### Gramele în starea din bază

Valorile din bază sunt pentru alimentul cum îl cumperi: orezul, pastele, ovăzul și lintea sunt **uscate**, carnea și peștele sunt **crude**, în afară de cele marcate „gătit”. În farfurie le vezi gătite. Orezul fiert cântărește cam de 2,5–3 ori cât cel uscat, iar carnea gătită cu 25–30% mai puțin decât cea crudă.

Așa că DeepSeek întoarce două numere:
- `grams`: cantitatea în starea din bază, din care se calculează valorile;
- `servedGrams`: cât se vede în farfurie, gătit. Ecranul îl arată ca „în farfurie ≈ 150 g gătit”.

Exemplu, cu orezul alb din bază (365 kcal la 100 g, uscat) și 150 g de orez fiert în farfurie:

| Cum sunt socotite cele 150 g | Grame în calcul | kcal |
|---|---|---|
| greșit, ca orez uscat | 150 | 365 × 150 / 100 = **548** |
| corect, cam 55 g de orez uscat | 55 | 365 × 55 / 100 = **201** |

La legume, fructe, pâine, brânză și iaurt, cele două numere sunt egale.

### Ce intră în jurnal

- Un aliment găsit în bază intră cu `foodId` și grame, ca orice aliment notat. Valorile vin din bază, nu de la AI.
- Un aliment **estimat** intră **fără `foodId`**, cu valorile estimate salvate direct în intrarea din jurnal (`logEstimatedItem` din `web/src/lib/journal.ts`). În jurnal apare cu eticheta „estimat”.
- Baza de alimente nu se umple cu ghiceli: estimatele rămân doar în jurnalul tău.

## Limita la AI

Fiecare cont are cel mult **30 de cereri la 10 minute** spre `/api/ai/*`. Limita e numărată pe cont, în memoria API-ului. O pune o **adnotare**, adică o etichetă scrisă deasupra metodei: `@RateLimited(Limit.AI)`, pe cele patru metode din `ai/AiController.java`. Înainte de fiecare metodă rulează `common/RateLimitInterceptor.java`, care o citește și numără. Peste limită, API-ul răspunde 429 cu „Prea multe cereri. Încearcă din nou peste N min.” și headerul `Retry-After`; N sunt minutele până se golește fereastra de 10 minute, calculate din același `Retry-After`. Așa, un cont scăpat sau un script nu poate cheltui tokenii DeepSeek. Limita se schimbă în `application.yml`, la `rate-limits.ai-per-ten-minutes`. Verificarea „e AI-ul pregătit?” (`GET /api/ai/status`), pe care aplicația o face din câteva în câteva minute, nu intră în limită: metoda ei nu are adnotarea.

Pe lângă ea e o **limită pe zi**, numărată în Postgres, în tabelul `ai_usage`, de `ai/AiQuota.java`:
- un utilizator: 20 de cereri pe zi (`ai-per-user-per-day`);
- un cont de probă: 5 (`ai-per-demo-per-day`);
- toată aplicația: 300 (`ai-total-per-day`);
- un admin: fără limită.

Contează completarea alimentului, traducerea numelui și a porțiilor, sugestia de categorie și de etichete, rețeta generată și scanarea farfuriei. Ziua e ziua UTC. Cererea se numără chiar înainte de apelul la DeepSeek. Una respinsă de verificările noastre, de exemplu cu o poză prea mare, nu se numără. Una la care DeepSeek dă eroare se numără. Detaliile sunt în [capitolul 15](15-conturi-si-roluri.md).

## Când AI-ul nu merge

| Situație | Ce vezi | Codul HTTP |
|---|---|---|
| nu e cheie pe server | „AI-ul nu e configurat: lipsește cheia DeepSeek pe server.” | 503 |
| DeepSeek răspunde cu eroare sau cu JSON greșit | mesajul de eroare; formularul rămâne cum era | 502 |
| prea multe cereri spre AI | „Prea multe cereri. Încearcă din nou peste N min.” (N până la 10) | 429 |
| ai folosit cererile tale de azi | „Ai folosit cele 20 cereri AI de azi. Mâine poți din nou.” (5 la un cont de probă) | 429 |
| toată aplicația a folosit cererile de azi | „AI-ul a ajuns la limita de azi pentru toată aplicația. Încearcă mâine.” | 429 |
| ești offline | butoanele de AI sunt dezactivate | — |

Alimentul se poate salva și fără note. Le calculezi mai târziu: Editează → „Completează cu AI”.
