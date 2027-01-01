# 7. Calculele

Toate calculele se fac în telefon, în TypeScript, ca să meargă offline. Sunt funcții simple, fără ecrane, în `web/src/lib/`, și fiecare are teste lângă ea (`*.test.ts`).

Exemplele de mai jos folosesc datele reale din testul aplicației: varianta „Omletă cu spanac · 350 kcal” și planul „Plan B”.

## Valorile unei variante

Varianta are gramele pentru toată rețeta și numărul de porții. Alimentele au valorile la 100 g.

| Ingredient | Grame | kcal la 100 g | kcal în rețetă |
|---|---|---|---|
| Ou întreg | 167 | 143 | 143 × 167 / 100 = **238,8** |
| Spanac | 100 | 23 | **23** |
| Ulei de măsline | 10 | 884 | **88,4** |
| **Total** | 277 | | **350,2** |

Cu 1 porție, o porție are 350 kcal. Cu 2 porții, ar avea 175. La fel se calculează proteinele, carbohidrații, grăsimile, fibrele și sodiul.

```ts
export function forGrams(food: Food, grams: number): Nutrients {
  return scale(per100(food), grams / 100)
}
```

Funcția întreagă e `variantTotals` din `nutrition.ts`.

## Varianta la un număr de calorii

Ai o rețetă testată la 350 kcal și vrei una de 400. Pe pagina rețetei apeși **„+ Variantă”** și scrii 400 la **„Calorii pe porție”**. Gramele se calculează singure, deci nu mai încerci cantități până iese.

Toate ingredientele cresc sau scad la fel, ca rețeta să rămână aceeași: 400 / 350,2 = **1,142**.

| Ingredient | La 350 kcal | Calculul | La 400 kcal |
|---|---|---|---|
| Ou întreg | 167 g | 167 × 1,142 = 190,7 | **191 g** |
| Spanac | 100 g | 100 × 1,142 = 114,2 | **114 g** |
| Ulei de măsline | 10 g | 10 × 1,142 = 11,4 | **11 g** |

Gramele se rotunjesc, deci ies 397 kcal, nu exact 400. Le poți ajusta apoi de mână. Un ou nu se rotunjește la bucăți întregi.

Dacă schimbi porțiile după ce ai scris caloriile, gramele se refac, ca o porție să rămână la 400. Dacă încerci mai multe valori la rând, calculul pornește mereu de la gramele de la început, ca rotunjirile să nu se adune.

Funcția e `scaleToKcal` din `nutrition.ts`.

## Notele unei variante

### Proteina și volumul: din totalurile variantei

Proteina: ce parte din calorii vine din proteină (fiecare gram are 4 kcal) și câte grame are o porție. A cere cel puțin 30% din calorii și 15 g pe porție, iar B cel puțin 15% și 8 g. La un aliment, minimul e la 100 g (8 g pentru A, 5 g pentru B). La o rețetă e pe porție, ca apa dintr-un shake să nu strice nota.

Volumul: câte calorii are rețeta la 100 g, ca la un aliment.

| | Cu 10 g ulei | Fără ulei |
|---|---|---|
| kcal | 350,2 | 261,8 |
| grame | 277 | 267 |
| proteine | 24 g | 23,9 g |
| % din calorii din proteină | 96 / 350,2 = 27% → **B** | 95,6 / 261,8 = 37% → **A** |
| kcal la 100 g | 126 → **A** | 98 → **A** |

Uleiul nu adaugă proteină, dar adaugă un sfert din calorii, deci partea proteinei scade sub 30%. Codul e în `proteinGrade` (alimente), `volumeGrade` și `variantGrades` (rețete) din `nutrition.ts`.

### Nota glicemică: media ponderată după carbohidrați

Glicemia urcă din cauza carbohidraților, deci fiecare ingredient contează după carbohidrații pe care îi aduce. A = 1, B = 2, C = 3. Media se rotunjește: sub 1,5 dă A, sub 2,5 dă B, altfel C.

Regula în plus: dacă o porție are sub 5 g de carbohidrați, nota e **A**. Omleta are 4,8 g pe porție, deci are A.

Un exemplu cu carbohidrați: 100 g pâine albă (49 g carbohidrați, C) și 50 g măr (7 g carbohidrați, A). Media e (49 × 3 + 7 × 1) / 56 = 2,75, deci nota **C**. Pâinea domină.

## Alternativele unui ingredient

La butonul de schimbare de lângă spanac, aplicația propune:
- **Ciuperci champignon · 105 g**
- **Dovlecel · 135 g**

Pașii din `alternativesFor`:
1. **Aceeași categorie.** Spanacul e „legume”, deci se caută doar printre legume. Căpșunile sunt „fructe de pădure”, deci roșiile nu au cum să apară.
2. **Fără ce ai exclus tu.**
3. **Întâi ce e în cămară.** Alimentele din cămara bucătăriei tale vin înaintea celorlalte. Între ele, ordinea o dă pasul următor.
4. **Cele mai apropiate ca fel de calorii.** Pentru fiecare aliment, aplicația calculează ce parte din calorii vine din proteine, din carbohidrați și din grăsimi. Spanacul are cam jumătate din calorii din proteine. Ciupercile au tot cam jumătate, deci sunt aproape. La distanță se adună puțin și diferența de calorii la 100 g.
5. **Aceleași calorii.** Gramajul se ajustează: 100 g spanac au 23 kcal; ciupercile au 22 kcal la 100 g, deci 100 × 23 / 22 = 105 g.

## Țintele zilnice

Exemplu: bărbat, 30 de ani, 180 cm, 85 kg, ușor activ, slăbire cu 0,5 kg pe săptămână.

| Pas | Calcul | Rezultat |
|---|---|---|
| Metabolism bazal (Mifflin-St Jeor) | 10 × 85 + 6,25 × 180 − 5 × 30 + 5 | 1830 kcal |
| × activitate (ușor activ) | 1830 × 1,375 | 2516 kcal |
| − ritmul (0,5 kg pe săptămână) | 2516 − 0,5 × 7700 / 7 = 2516 − 550, rotunjit la zeci | **1970 kcal** |
| Proteine (2 g/kg la slăbire) | 85 × 2 | **170 g** |
| Grăsimi (0,8 g/kg) | 85 × 0,8 | **68 g** |
| Carbohidrați (ce rămâne) | (1970 − 170 × 4 − 68 × 9) / 4 | **170 g** |
| Fibre (14 g la 1000 kcal) | 1970 / 1000 × 14 | **28 g** |
| Sodiu (limită fixă, recomandarea OMS: 5 g de sare) | | **2000 mg** |

Un kilogram de grăsime are cam 7.700 kcal, deci 0,5 kg pe săptămână înseamnă 3.850 kcal pe săptămână, adică 550 pe zi. Proteinele și carbohidrații au 4 kcal pe gram, grăsimile 9. Funcțiile sunt `energyPlan` și `computeTargets` din `targets.ts`. După calcul, poți schimba orice număr de mână, în Profil.

Limitele, din aceleași funcții:
- **Ținta nu coboară sub 1.500 kcal la bărbați și 1.200 la femei** (`minimumKcal`). Când limita oprește calculul, Profilul spune cât vei slăbi de fapt, de exemplu „cam 0,63 kg pe săptămână, nu 1”. Dacă cineva consumă mai puțin decât minimul, ținta rămâne la cât consumă.
- **Sub metabolismul bazal apare un avertisment**, dar ținta rămâne cea cerută. Deficitul se măsoară față de cât consumi într-o zi (2516 aici), nu față de metabolismul bazal (1830).
- **Proteinele au cel mult 40% din calorii, iar grăsimile cel mult 35%.** Se calculează pe kilogram, deci la un om greu cu o țintă mică ar depăși singure caloriile zilei și n-ar mai rămâne carbohidrați.

Sub câmpul Proteine scrie câte grame ies pe kilogram și, dacă diferă, cât ar fi la valoarea recomandată: „1,6 g pe kg. La 2 g pe kg: 200 g”. Se vede și pe grame, și pe procente. Funcția e `proteinForWeight` din `targets.ts`.

### Grame sau procente

Deasupra câmpurilor din Profil e un comutator: **Macro în: grame / procente**.

**Procentul din calorii** al unui macro e partea din caloriile zilei care vine din el: gramele înmulțite cu caloriile pe gram, împărțite la caloriile țintă.

| Macro | Grame | Calcul | Din calorii |
|---|---|---|---|
| Proteine | 170 g | 170 × 4 / 2010 | 34% |
| Carbohidrați | 180 g | 180 × 4 / 2010 | 36% |
| Grăsimi | 68 g | 68 × 9 / 2010 | 30% |

- **Pe grame** scrii gramele, iar lângă etichetă apare procentul, de exemplu „34% din calorii”.
- **Pe procente** scrii procentele, iar gramele se calculează invers: calorii × procent / 100 / calorii pe gram. La 40% proteine din 2010 kcal ies 2010 × 40 / 100 / 4 = 201 g, iar lângă etichetă apare „201 g”.
- Dacă schimbi caloriile pe procente, procentele rămân și gramele se recalculează: la 2500 kcal, 40% proteine înseamnă 250 g.
- Dacă cele trei nu adună 100%, sub câmpuri apare cât adună. Gramele sunt numere întregi, deci pot greși totalul cu sub 1%; diferența asta se trece la carbohidrați și nu pornește avertismentul (`macroShares`).

Se salvează tot în grame, deci restul aplicației (inelul din Azi, barele, Progresul) nu se schimbă. Comutatorul e doar o altă cale de a scrie aceleași numere. Alegerea se ține în telefon, în localStorage, la cheia `macromate.macroMode`.

Calculele sunt `shareOfKcal` (grame → procent) și `gramsFromShare` (procent → grame) din `web/src/lib/targets.ts`:

```ts
export function shareOfKcal(grams: number, nutrient: keyof typeof kcalPerGram, kcal: number) {
  if (!(kcal > 0) || !(grams >= 0)) return null
  return Math.round(((grams * kcalPerGram[nutrient]) / kcal) * 100)
}

export function gramsFromShare(percent: number, nutrient: keyof typeof kcalPerGram, kcal: number) {
  if (!(kcal > 0) || !(percent >= 0)) return null
  return Math.round((kcal * percent) / 100 / kcalPerGram[nutrient])
}
```

## Obiectivul: cât mai ai și când ajungi

Cu 85 kg la pornire, 78 kg țintă și 0,5 kg pe săptămână:

| Ce | Calcul | Rezultat |
|---|---|---|
| Drumul întreg | 85 − 78 | 7 kg |
| Cât ai făcut | pornire − media pe 7 zile de azi | 0 kg (0%) |
| Data cu ținta ta de calorii | ținta de 1970 kcal dă (2516 − 1970) × 7 / 7700 = 0,5 kg pe săptămână, deci 7 kg / 0,5 kg = cam 14 săptămâni | peste 99 de zile |
| Ritmul real | diferența dintre media pe 7 zile de acum 4 săptămâni (sau de la pornire) și cea de azi, împărțită la săptămâni | apare după 2 săptămâni de cântăriri |

Greutatea „de azi” e media pe 7 zile, nu ultima cântărire, pentru că de la o zi la alta greutatea sare cu 1–2 kg din apă. De aceea pe Progres pot apărea două cifre: ultima cântărire 96,8 kg și media 96,3 kg. Obiectivul folosește media.

Data se calculează din caloriile salvate (`plannedWeeklyRate` din `targets.ts`), nu din ritmul ales: așa rămâne corectă și când minimul oprește ținta sau când scrii tu alte calorii. Restul codului e în `goalProgress` și `weeklyRate` din `goals.ts`.

## Media pe săptămână

Cardul „Media pe săptămână” din Progres ia săptămânile de luni până duminică, cu oricâte cântăriri au (`weeklyAverages` din `progress.ts`):

| Săptămâna | Cântăriri | Media | Diferența |
|---|---|---|---|
| 14 – 20 dec | 97,4 și 97,0 | 97,2 kg | – |
| 21 – 27 dec | 96,5, 96,9, 96,4 și 96,0 | 96,5 kg | −0,7 kg |
| 28 dec – 3 ian | 96,1 și 96,8 (până acum) | 96,5 kg | 0,0 kg |

Media se rotunjește la o zecimală înainte de scădere, ca diferența să iasă din cifrele pe care le vezi. O săptămână fără cântăriri rămâne goală, iar următoarea se compară cu ultima care are.

Talia și măsurile tale se calculează la fel, cu aceleași funcții: fiecare cântărire sau măsurătoare devine întâi o zi cu o cifră (`weightReadings` și `readingsOf` din `measures.ts`).

## Cât mai ai azi

Fiecare intrare din jurnal **își copiază valorile** în momentul în care o notezi. Ecranul Azi doar adună intrările zilei și le scade din țintă:

```
1970 − 457 (omletă 350 + banană 107) = 1513 kcal rămase
```

Copia contează: dacă mâine schimbi varianta omletei, ce ai notat ieri rămâne cum era. Dacă schimbi cantitatea unei intrări, valorile se recalculează din aliment.

O intrare venită din scanarea farfuriei, pentru un aliment care nu e în bază, n-are aliment din care să se recalculeze. Are doar valorile estimate pentru gramele ei. Dacă îi schimbi gramele pe ecranul de verificare, valorile se scalează: 120 g dintr-o estimare de 200 g cu 300 kcal dau 300 × 120 / 200 = 180 kcal.

## Ce mănânc acum: cât pentru masa asta

Fiecare masă are o parte obișnuită din zi: mic dejun 25%, prânz 35%, cină 30%, gustare 10%. O masă cu un nume ales de tine primește 25%.

Ce a rămas se împarte doar la mesele care urmează. Exemplu: ținta e 2000 kcal, ai mâncat 500 la micul dejun, deci mai ai 1500. Urmează prânzul, cina și gustarea, adică 35 + 30 + 10 = 75.

```
prânz = 1500 × 35 / 75 = 700 kcal
```

La fel și proteinele. O masă primește cel mult de 1,5 ori partea ei obișnuită: o gustare târzie nu trebuie să recupereze toată ziua, deci are cel mult 2000 × 10% × 1,5 = 300 kcal.

Propunerile primesc puncte; cu cât mai puține, cu atât mai sus în listă:

| Ce contează | Puncte |
|---|---|
| cât de departe sunt caloriile | diferența / caloriile dorite |
| proteine lipsă | până la +0,5 |
| ce ai mâncat deja azi | +0,3 |
| ingrediente din cămară | până la −0,2, când le ai pe toate |
| rețetă favorită | −0,1 |

Funcțiile sunt `needFor` și `suggest` din `web/src/lib/suggestions.ts`.

## Ziua completă: unde ajungi în 4 săptămâni

Când apeși „Ziua e completă”, Azi arată greutatea la care ai ajunge dacă fiecare zi ar fi ca asta. Același om ca la ținte: 85 kg, menținere 2516 kcal, iar azi a mâncat 1970 kcal.

| Pas | Calcul | Rezultat |
|---|---|---|
| greutatea de azi | media pe 7 zile a cântăririlor (sau greutatea din profil) | 85 kg |
| menținerea | metabolism bazal × activitate, fără ritm | 2516 kcal |
| diferența pe zi | 1970 − 2516 | −546 kcal |
| în 28 de zile | −546 × 28 / 7700 | −2,0 kg |
| greutatea estimată | 85 − 2,0 | **83,0 kg** |

```ts
export function projectedWeight(weightKg: number, dayKcal: number, maintenance: number, days = 28) {
  return weightKg + ((dayKcal - maintenance) * days) / kcalPerKg
}
```

Funcțiile sunt `maintenanceKcal` și `projectedWeight` din `targets.ts`. Ziua completă se ține în `day_plans.completed_at`.

## Lista de cumpărături

„Plan B × 5 zile”, unde Plan B are la micul dejun 1 porție de omletă și o banană de 120 g:

| Ce | Calcul | Pe listă |
|---|---|---|
| Ou întreg | 167 g pe porție × 1 porție × 5 zile | **835 g ≈ 16 buc** (835 / 55, rotunjit în sus) |
| Spanac | 100 × 1 × 5 | **500 g** |
| Ulei de măsline | 10 × 1 × 5 | **50 g ≈ 5 linguri** |
| Banană (aliment simplu) | 120 × 5 | **600 g ≈ 5 buc** |

Regulile din `shopping.ts`:
- grame pe porție = gramele variantei / porțiile variantei;
- lista se grupează pe rețete, iar alimentele simple au grupul lor, la final. Același aliment din două rețete apare în ambele grupuri, ca să știi pentru ce îl cumperi;
- „≈ buc” apare doar la alimentele care au porții și numără porția principală, rotunjit în sus. La uleiuri, sosuri și dulciuri scrie „linguri”, iar la o porție cu nume, „≈ 3 × cana mare”.

## Căutarea

`search.ts` caută fără diacritice și acceptă o greșeală de tastare:
- „branza” găsește „Brânză de vaci”: diacriticele se scot din ambele texte înainte de comparare;
- „bnana” găsește „Banană”: la cuvintele de minim 4 litere, se acceptă o literă greșită, lipsă sau în plus;
- „piept curcan” găsește doar ce conține ambele cuvinte;
- rezultatele în care un cuvânt **începe** cu ce ai scris apar primele;
- caută în numele în română, în numele în engleză și în marcă, puse împreună de `foodSearchText` din `food-name.ts`. „blueberries” găsește „Afine”, oricare ar fi limba aplicației.

## Testele

```bash
pnpm --dir web test
```

Caută: `Tests  … passed`, fără `failed`.

Fiecare regulă de mai sus are un test cu nume care spune regula. De exemplu: `grades a recipe on its totals, so a little oil still counts`, `puts the foods from the pantry first`, `moves the weight by the daily difference over 4 weeks` sau `searches in both names and the brand`.
