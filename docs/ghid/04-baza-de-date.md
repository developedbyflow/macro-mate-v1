# 4. Baza de date

Baza e **PostgreSQL**. Codul lucrează cu ea prin **Hibernate**, un ORM: biblioteca Java care traduce între obiecte din cod și rânduri din tabele. Tabelele le creezi tu, în fișiere SQL, iar **Flyway** le rulează la pornirea API-ului.

## De la clasa Java la tabel

În TypeScript, un aliment din aplicație arată așa (tipul e generat din API, în `web/src/api/schema.d.ts`):

```ts
type Food = {
  id: string
  name: string
  nameEn: null | string
  category: string
  kcal: number
  glycemicGrade: null | string
}
```

Același lucru în Java, în `api/src/main/java/com/macromate/data/Food.java`:

```java
@Getter
@Setter
@Entity
@Table(name = "foods")
public class Food extends SharedEntity {
    private String name;
    private String nameEn;
    private String category;
    private double kcal;
    private String glycemicGrade;
    // …
}
```

- **`@Entity`** îi spune lui Hibernate că un obiect `Food` e un rând, iar `@Table` spune în ce tabel.
- **`@Getter`** și **`@Setter`** sunt din Lombok, o bibliotecă ce scrie la compilare metodele `getName()`, `setName()` și restul.
- **`double`** nu poate fi gol. **`Double`**, cu literă mare, și `String` pot fi `null`.

Tabelul e făcut de o **migrare**: un fișier SQL din `api/src/main/resources/db/migration/`:

```sql
CREATE TABLE foods (
    id uuid NOT NULL,
    name character varying(200) NOT NULL,
    category character varying(40) NOT NULL,
    kcal double precision NOT NULL,
    glycemic_grade character varying(1),
    name_en character varying(200),
    ...
);
```

Numele trec din `camelCase` în `snake_case` (`glycemicGrade` → `glycemic_grade`), cu regula din `data/ColumnNames.java`. Așa se scriu de obicei numele în Postgres.

La pornire, Hibernate compară clasele cu tabelele (`ddl-auto: validate` din `application.yml`). Dacă o coloană lipsește, API-ul nu pornește și spune care.

**Telefonul nu primește clasa `Food`**, ci `FoodRow`, din `sync/rows/`. E un **record**: o clasă Java scurtă, doar cu date. Din el se generează tipul TypeScript, iar `@Nullable` devine `null | …`.

## Migrările

Numele unui fișier dă ordinea: `V2__login_sessions.sql` rulează după `V1__…`. Flyway ține în tabelul `flyway_schema_history` ce a rulat deja, deci fiecare fișier rulează o singură dată.

- **Un fișier care a rulat nu se mai modifică.** Flyway îi ține minte conținutul și oprește pornirea dacă s-a schimbat. O schimbare nouă înseamnă un fișier nou.
- **`V1__schema_from_dotnet.sql`** are tabelele de la început, făcute de vechiul API .NET. O bază care le are deja e doar notată ca fiind la V1 (`baseline-on-migrate`), apoi primește fișierele de la V2 încolo.

## Clasele de bază

Fiecare tabel sincronizat moștenește una din trei clase. Au `@MappedSuperclass`, adică dau coloanele lor tabelelor care le moștenesc, fără să fie ele însele tabele:

```mermaid
classDiagram
  SyncEntity <|-- SharedEntity
  SyncEntity <|-- PersonalEntity
  SharedEntity <|-- Food
  SharedEntity <|-- KitchenEntity
  KitchenEntity <|-- Recipe
  KitchenEntity <|-- MealPlan
  KitchenEntity <|-- SavedMeal
  KitchenEntity <|-- PantryItem
  PersonalEntity <|-- JournalEntry
  PersonalEntity <|-- DayPlan
  PersonalEntity <|-- UserProfile
  class SyncEntity {
    id
    createdAt
    updatedAt
    deletedAt
    version
  }
  class SharedEntity {
    createdBy
  }
  class KitchenEntity {
    kitchenId
  }
  class PersonalEntity {
    userId
  }
```

- **`SharedEntity`** are `createdBy`, adică „adăugat de”. `Food` o moștenește direct și are în plus `kitchenId`, care poate fi gol: gol înseamnă baza generală, pe care o văd toate conturile; altfel, alimentul e al unei bucătării.
- **`KitchenEntity`** adaugă `kitchenId`: a cărei bucătării e rândul. Rețetele, variantele, planurile, mesele salvate, listele și cămara o moștenesc. Le văd doar membrii bucătăriei.
- **`PersonalEntity`** e pentru datele fiecăruia. `userId` spune al cui e rândul. Serverul nu dă rândul altcuiva.

## Tabelele

| Tabel | Al cui e | Ce ține |
|---|---|---|
| `foods` | baza generală sau o bucătărie | numele în română și în engleză (`name_en`), valori la 100 g, note, motivul notei glicemice în română și în engleză (`grades_reason_en`), categorie, descriere (`description`: ce conține), cod de bare, țara de unde a fost luat (`country`: două litere, ca `RO`; gol la fructe, legume și ouă fără marcă), dacă valorile sunt pentru produsul gătit (`cooked`), porțiile (`portions`, `jsonb`: nume în română și engleză și grame; prima e cea principală), bucătăria (`kitchen_id`: gol pentru baza generală) |
| `recipes` | bucătăria | rețeta principală: nume, preparare, timp, dificultate, alimentele din variantele ei, fără cantități, ce condiment stă pe ce ingredient (`seasonings`), etichetele, dieta, pozele pașilor și linkul de clip |
| `recipe_variants` | bucătăria | o variantă: porții și ingrediente cu grame |
| `meal_plans` | bucătăria | o zi: mesele și ce e în fiecare |
| `recipe_tags` | bucătăria | etichetele pe care bucătăria le poate pune pe rețete; rețeta ține numele lor |
| `saved_meals` | bucătăria | o masă făcută o dată: numele și ce e în ea |
| `shopping_lists` | bucătăria | planurile cu zile, ce s-a bifat |
| `pantry_items` | bucătăria | cămara: câte un rând pentru fiecare aliment din ea |
| `kitchens` | — | bucătăriile: id și proprietarul (`owner_id`) |
| `kitchen_invites` | — | invitațiile: token, bucătăria, data de expirare, când a fost folosită, dacă intri ca editor sau cititor (`can_edit`) |
| `day_plans` | al fiecăruia | ce plan ai ales pentru o zi și dacă ziua e completă (`completed_at`) |
| `journal_entries` | al fiecăruia | ce ai mâncat, cu valorile copiate în momentul notării |
| `weight_entries` | al fiecăruia | cântăririle, una pe zi |
| `measurements` | al fiecăruia | talia și măsurile făcute de el, ex. „Solduri”: ziua, numele măsurii (`waist` la talie), unitatea (cm, kg sau %) și valoarea; una pe zi la fiecare măsură |
| `user_profiles` | al fiecăruia | ținte, obiectiv, rețete favorite, excluderi, „îmi place” |
| `users` | — | conturile: numele, emailul, hash-ul parolei, blocarea, bucătăria contului (`kitchen_id`), dacă o poate modifica (`can_edit_kitchen`), arhiva lui (`archive_kitchen_id`), dacă e cont de probă (`is_demo`) și când se șterge (`demo_expires_at`) |
| `roles`, `user_roles` | — | rolurile: un rând `admin` în `roles`, iar în `user_roles` cine îl are |
| `spring_session`, `spring_session_attributes` | — | cine e logat, pe fiecare dispozitiv (Spring Session) |
| `email_links` | — | linkurile trimise pe email, care n-au fost folosite: hash-ul tokenului, contul, scopul, data de expirare |
| `food_reports` | — | greșelile raportate la alimentele din baza generală: alimentul, cine a raportat, mesajul (cel mult 500 de caractere), `resolved_at` când adminul apasă „Rezolvat” |
| `ai_usage` | — | câte cereri AI a făcut un cont într-o zi UTC: cheia e perechea (`user_id`, `day`), plus `count` |

Tabelele cu „—” nu se sincronizează cu telefoanele: le citește și le scrie doar API-ul. Coloanele din `users`, `roles` și `user_roles` sunt cele din pachetul de conturi al lui .NET, de unde vin și `user_claims`, `user_logins`, `user_tokens` și `role_claims`, nefolosite.

## De ce unele liste nu au tabel separat

Ingredientele unei variante nu au tabelul lor. Stau în coloana `ingredients`, de tip `jsonb`, adică JSON salvat de Postgres într-un format pe care îl poate citi repede:

```
select name, ingredients from recipe_variants;

  name    |                     ingredients
----------+------------------------------------------------------
 350 kcal | [{"Grams": 167, "FoodId": "2608…"}, {"Grams": 100, "FoodId": "8c1e…"}]
```

Cheile din JSON au literă mare, pentru că așa le-a scris vechiul API .NET, iar rândurile vechi sunt încă în bază.

În Java, coloana e o listă obișnuită, în `data/RecipeVariant.java`. `@JdbcTypeCode` spune că se salvează ca JSON:

```java
@JdbcTypeCode(SqlTypes.JSON)
private List<StoredIngredient> ingredients = new ArrayList<>();
```

`StoredIngredient` e un record care leagă fiecare câmp de cheia lui din bază:

```java
public record StoredIngredient(
        @JsonProperty("FoodId") UUID foodId,
        @JsonProperty("Grams") double grams,
        @JsonProperty("ForFoodId") @Nullable UUID forFoodId
) {}
```

**Criteriul**, cu două întrebări:
1. Copilul are sens fără părinte? Un ingredient cu 167 g nu are sens fără varianta lui.
2. Serverul caută vreodată înăuntrul listei? Nu: serverul nu întreabă „ce variante au ou”. Calculele se fac în telefon.

Dacă ambele răspunsuri sunt „nu”, lista stă în părinte. Câștigul: varianta se scrie, se sincronizează și se rezolvă la conflict dintr-o bucată.

Dacă la oricare răspunsul ar fi „da”, lista ar primi tabel separat, cu cheie străină spre părinte. Asta e regula de manual, pe care o vezi în majoritatea proiectelor.

Listele de id-uri simple, de exemplu ingredientele din rețeta principală, sunt coloane `uuid[]`, adică vectori de id-uri. Postgres le are ca tip propriu, iar Hibernate le citește ca `List<UUID>`, cu `@JdbcTypeCode(SqlTypes.ARRAY)`.

## Secvența `sync_version`

Secvența e un contor din Postgres care dă numere mereu crescătoare: `nextval('sync_version')` întoarce 41, apoi 42, apoi 43. Fiecare scriere ia un număr din ea și îl pune în coloana `version` a rândurilor scrise. Pe ea se bazează sincronizarea: fiecare telefon ține minte cel mai mare `version` primit și cere doar rândurile cu un număr mai mare.

Fiecare tabel sincronizat are un index pe `version`, pentru că telefonul cere mereu `where version > ...`.

## Migrări care schimbă și date

O migrare poate scrie și date. `V3__admin_role.sql` adaugă rolul `admin`:

```sql
INSERT INTO roles (id, name, normalized_name)
VALUES (gen_random_uuid(), 'admin', 'ADMIN')
ON CONFLICT (normalized_name) DO NOTHING;
```

`ON CONFLICT … DO NOTHING` înseamnă: dacă rolul există deja, nu face nimic.

**Dacă migrarea schimbă rânduri dintr-un tabel sincronizat, le dă și un `version` nou.** Telefoanele cer doar `where version > cursor`. Fără `version` nou, rândurile schimbate n-ar mai ajunge niciodată la ele. De exemplu, dacă ai muta un aliment în altă categorie:

```sql
UPDATE foods
SET category = 'berries', version = nextval('sync_version'), updated_at = now()
WHERE name = 'Afine' AND kitchen_id IS NULL;
```

## Adaugi un câmp, pas cu pas

Exemplu: vrei să ții la aliment și zahărul (`sugarG`).

1. Adaugi câmpul în `data/Food.java`: `private Double sugarG;`. E `Double`, nu `double`, pentru că alimentele existente nu-l au.
2. Scrii migrarea, cu următorul număr liber, de exemplu `db/migration/V16__food_sugar.sql`:
   ```sql
   ALTER TABLE foods ADD COLUMN sugar_g double precision;
   ```
3. Îl adaugi în ce primește și trimite telefonul: `@Nullable Double sugarG` în `sync/rows/FoodRow.java`, apoi în `copy` și `toRow` din `sync/tables/FoodTable.java`. `copy` duce valoarea de la telefon în bază, `toRow`, din bază la telefon.
4. Dacă are limite, adaugi regula în `validate`, tot în `FoodTable.java`.
5. Regenerezi tipurile TypeScript, din `MacroMate/`, cu Docker pornit:
   ```bash
   pnpm --dir web gen:api
   ```
6. Pui câmpul în formular: `web/src/lib/food-draft.ts` și `web/src/components/app/food-form.tsx`.

La următoarea pornire, API-ul rulează singur migrarea, și pe laptop, și pe server.
