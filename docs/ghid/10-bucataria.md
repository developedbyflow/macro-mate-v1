# 10. Bucătăria comună

**Bucătăria** e grupul de conturi care împart aceleași lucruri: alimentele adăugate de ei, cămara, rețetele, planurile și listele de cumpărături. Fiecare cont e într-o singură bucătărie la un moment dat. Un cont nou are bucătăria lui, goală.

Datele aplicației stau acum pe trei niveluri:

```mermaid
flowchart TD
  G[Baza generală de alimente] -->|Adaugă în cămară| C
  subgraph B[Bucătăria: a membrilor]
    A[Alimentele bucătăriei]
    C[Cămara]
    R[Rețete și variante]
    P[Planuri]
    L[Liste de cumpărături]
  end
  F[Tu: jurnal, greutate, ținte] --> B
  E[Ea: jurnal, greutate, ținte] --> B
```

| Nivel | Ce e în el | Cine îl vede |
|---|---|---|
| baza generală | alimentele de start, cele adăugate de admini și cele puse în bază din pagina Administrare | toate conturile; le modifică doar adminii |
| bucătăria | alimentele adăugate de membri, cămara, rețetele, variantele, planurile, listele | membrii bucătăriei |
| personal | jurnalul, planul zilei, greutatea, măsurătorile, profilul (ținte, excluderi, „îmi place”) | doar contul tău |

Specificația, scrisă înainte de cod, e în `docs/bucataria.md`.

## Tabelele

Pe server, clasele sunt în `api/src/main/java/com/macromate/data/`: `Kitchen.java`, `KitchenInvite.java`, `PantryItem.java` și `User.java`. Căile către fișierele Java din capitolul ăsta pornesc din `api/src/main/java/com/macromate/`.

| Tabel sau coloană | Ce ține |
|---|---|
| `kitchens` | `id`, `owner_id` (proprietarul), `created_at` |
| `users.kitchen_id` | bucătăria în care e contul acum |
| `users.can_edit_kitchen` | `false` pentru un cititor (explicat mai jos) |
| `users.archive_kitchen_id` | arhiva contului, dacă are una (explicată mai jos) |
| `kitchen_invites` | `token`, bucătăria, cine a invitat, `expires_at` (după 7 zile), `used_at` |
| `pantry_items` | cămara: un rând pentru fiecare aliment din cămara unei bucătării |
| `kitchen_id` pe `recipes`, `recipe_variants`, `recipe_tags`, `meal_plans`, `saved_meals`, `shopping_lists` | a cărei bucătării e rândul |
| `foods.kitchen_id` | gol: alimentul e în baza generală; altfel, bucătăria alimentului |

În Java, tabelele de bucătărie moștenesc o clasă comună:

```java
@MappedSuperclass
public abstract class KitchenEntity extends SharedEntity {
    private UUID kitchenId;
}

@Entity
@Table(name = "pantry_items")
public class PantryItem extends KitchenEntity {
    private UUID foodId;
}
```

`@Entity` leagă o clasă de un tabel: un obiect e un rând. `@MappedSuperclass` înseamnă că `KitchenEntity` nu are tabelul ei; coloanele ei intră în tabelele claselor care o moștenesc.

## Serverul filtrează după bucătărie

La sincronizare, telefonul cere `GET /api/sync?since=…`. În `sync/SyncService.java`, API-ul află întâi cine ești și în ce bucătărie (`actor`), apoi cere fiecărui tabel rândurile schimbate pe care le poți vedea:

```java
var actor = actor(userId);
var foods = tables.foods().changedSince(since, actor);
var recipes = tables.recipes().changedSince(since, actor);
var pantry = tables.pantryItems().changedSince(since, actor);
```

Fiecare fel de tabel are condiția lui, `visibleRows()`, care intră în interogare:

```java
// FoodTable
return "(e.kitchenId is null or e.kitchenId = :kitchenId)";
// KitchenTable: rețete, variante, planuri, liste, cămară
return "e.kitchenId = :kitchenId";
```

Alimentele vin din baza generală și din bucătăria ta. Rețetele și cămara vin doar din bucătăria ta. Lista de conturi din răspuns, din care aplicația scrie „adăugat de …”, are doar membrii bucătăriei tale.

La scriere, clasele din `sync/tables/` au câte o regulă pe fel de tabel, în `isOwnedBy`:

| Tabelul | Poți modifica un rând dacă… |
|---|---|
| alimente (`FoodTable`) | e în bucătăria ta și ești editor; dacă e în baza generală, doar dacă ești admin |
| rețete, variante, planuri, liste, cămară (`KitchenTable`) | rândul e în bucătăria ta și ești editor |
| jurnal, planul zilei, greutate, măsurători, profil (`PersonalTable`) | rândul e al tău |

Altfel, rândul e respins cu `not-owner`, iar dacă ești cititor, cu `read-only`. Un rând nou de bucătărie primește automat bucătăria ta: ce trimite telefonul în `kitchenId` se ignoră. La alimente, la fel, cu o excepție: un admin poate lăsa `kitchenId` gol, ca alimentul să intre în baza generală. Rolul de admin și regula completă sunt în [capitolul 15](15-conturi-si-roluri.md).

## Cămara

**Cămara** e lista de alimente pe care bucătăria le are de obicei acasă. A înlocuit favoritele.

- Pe un aliment: **„Adaugă în cămară”** / **„Scoate din cămară”** (iconița de frigider).
- Un aliment nou, scanat sau scris de tine, **nu** intră singur în cămară: cămara arată ce ai în casă, nu ce ai scris în aplicație.
- Ce bifezi pe lista de cumpărături intră și în cămară. Dacă ai bifat din greșeală și debifezi pe aceeași pagină, iese la loc. „Debifează tot” nu scoate nimic din cămară, ca să poți refolosi lista (`pantryChange` din `lib/shopping.ts`).
- La „Adaugă” sunt patru taburi: Recente, Cămara, Toate, Rețete.
- Pagina Alimente are trei butoane: **Cămara** (ce ai în casă; e cea implicită, dacă nu e goală), **Bucătăria mea** (alimentele care nu sunt în baza generală) și **Toate**. La „Toate” și în fereastra „Adaugă”, alimentele bucătăriei tale au fundal verde și eticheta „bucătăria mea”, ca să le deosebești de cele din baza generală cu același nume.
- Alternativele unui ingredient vin întâi din cămară, apoi după apropierea valorilor.
- DeepSeek primește lista de alimente cu un semn „pantry” la cele din cămară și le folosește întâi.

### Id-ul unui rând din cămară

Un rând din cămară are id-ul calculat din bucătărie și aliment. Telefonul și serverul îl calculează la fel.

```ts
export async function pantryItemId(kitchenId: string, foodId: string) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${kitchenId}:${foodId}`)))
  const hex = Array.from(hash.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
```

Același lucru în Java, în `data/PantryIds.java`:

```java
public static UUID of(UUID kitchenId, UUID foodId) {
    var hash = MessageDigest.getInstance("SHA-256").digest((kitchenId + ":" + foodId).getBytes(StandardCharsets.UTF_8));
    var first16 = ByteBuffer.wrap(hash);
    return new UUID(first16.getLong(), first16.getLong());
}
```

**SHA-256** e o funcție care face din orice text un număr lung, mereu același pentru același text. Din el se iau primii 16 octeți, cât are un id `uuid`.

De ce: tu și ea adăugați offline „Ou întreg” în cămară, fiecare pe telefonul lui. Amândouă telefoanele calculează același id, deci în Postgres ajunge un singur rând. Cu id-uri aleatoare, ar ieși două rânduri pentru același aliment.

Serverul primește un rând nou în cămară doar dacă id-ul lui e exact cel calculat (`canCreate` din `PantryItemTable`). Un aliment scos din cămară și pus la loc readuce același rând: rândul șters primește iar `deleted_at = null`.

## Invitația

```mermaid
sequenceDiagram
  participant F as Telefonul tău
  participant A as API
  participant P as Postgres
  participant E as Telefonul ei
  F->>A: POST /api/kitchen/invites
  A->>P: token nou, expiră în 7 zile
  A-->>F: tokenul
  F->>E: linkul /invite/token
  E->>A: GET /api/invites/token
  A-->>E: numele membrilor
  E->>A: register sau accept
  A->>P: contul ei intră în bucătărie
  A->>P: token folosit
```

1. În Profil → **Bucătăria** alegi la **„Invită ca”** editor sau cititor, apoi apeși **„Invită în bucătărie”**. Rolul se ține pe invitație (`kitchen_invites.can_edit`). API-ul face un **token**: 24 de octeți aleatori, scriși ca text sigur pentru adrese (`Base64.getUrlEncoder()`).
2. Aplicația face linkul `https://…/invite/<token>`. **Trimite** deschide meniul de partajare al telefonului sau copiază linkul.
3. Ea deschide linkul. Pagina `web/src/routes/invite.$token.tsx` cere `GET /api/invites/<token>` și arată „Te invită: Florin.”.
4. Mai departe sunt două drumuri:
   - **nu are cont**: completează numele, emailul și parola → `POST /api/invites/<token>/register`. Contul se creează direct în bucătăria ta, fără bucătărie proprie;
   - **e logată**: alege „Aduci și ce ai tu?” → `POST /api/invites/<token>/accept`, cu `{ "bringMine": true }` sau `false`. Un cititor nu e întrebat: ce avea trece mereu în arhiva lui.
5. Tokenul primește `used_at`. Al doilea click pe același link primește 410, „Invitația nu mai e valabilă. Cere un link nou.”.

Dacă are cont, dar nu e logată, pagina are un link spre login. Login-ul primește `?invite=<token>` și o trimite înapoi la invitație.

## „Aduci și ce ai tu?”

`accept` din `kitchens/InviteService.java` face totul într-o singură scriere de sincronizare (`SyncWriter.write`): cu lacăt și cu un singur `version` nou, ca toate rândurile mutate să ajungă la telefoane împreună.

| Alegerea | Ce se întâmplă cu ce avea ea |
|---|---|
| **Da, aduc tot** | alimentele, rețetele, variantele, planurile, mesele salvate și listele ei primesc `kitchen_id` = bucătăria ta. Cămara ei se adaugă la a ta; un aliment din ambele cămări rămâne o dată, la fel o etichetă pe care o aveați amândoi |
| **Nu** | bucătăria ei veche devine **arhiva** ei (`archive_kitchen_id`), neatinsă, cu alimentele ei cu tot. Dacă avea deja o arhivă, lucrurile se adaugă în ea |

Înainte de mutare, API-ul verifică două lucruri:
- dacă e deja în bucătăria ta → 409, „Ești deja în bucătăria asta.”;
- dacă bucătăria ei are și alți membri → 409: întâi iese de acolo, apoi intră în a ta. Așa nu mută lucrurile altcuiva.

## Telefonul după schimbarea bucătăriei

Telefonul ei avea în Dexie rețetele bucătăriei vechi. Trebuie să le șteargă și să le ia pe ale voastre.

```ts
const knownKitchen = await getMeta('kitchenId')
if (knownKitchen && knownKitchen !== response.kitchenId && since > 0) {
  await resetKitchenData(response.kitchenId)
  await applyPull(await api.pull(0))
  return
}
```

1. Răspunsul de la `GET /api/sync` conține `kitchenId`.
2. `pull` din `web/src/db/sync.ts` îl compară cu cel ținut în Dexie.
3. Dacă diferă, `resetKitchenData` golește din telefon tabelele de bucătărie și alimentele, apoi pune cursorul la 0. Alimentele se golesc și ele, pentru că unele erau ale bucătăriei vechi.
4. Telefonul cere tot de la zero, `since=0`, și primește bucătăria nouă și baza generală.

Jurnalul, greutatea și profilul nu se ating: sunt personale.

`joinKitchen` din `web/src/db/kitchen.ts` trimite întâi coada, apoi cere intrarea, apoi sincronizează iar. Așa nimic din coadă nu rămâne în urmă.

## Plecarea

Din Profil, **„Ieși din bucătărie”** apare doar când sunteți cel puțin doi. `leave` din `kitchens/KitchenService.java`:
1. îți face o bucătărie nouă, cu tine ca proprietar;
2. copiază în ea tot ce e acum în bucătăria comună: alimentele bucătăriei, rețete, variante, planuri, liste, cămară. Copiile primesc **id-uri noi**, ca să nu se amestece cu originalele;
3. în copii, legăturile arată spre copii: o rețetă și o variantă arată spre alimentele copiate, un plan spre variantele și alimentele copiate, o listă spre planurile copiate, cămara spre alimentele copiate;
4. în jurnalul tău și în planurile tale de zi, alimentele, variantele și planurile se schimbă pe copii. La fel listele din profilul tău: alimentele care îți plac, rețetele favorite, alimentele și rețetele excluse. Așa „ce am mâncat ieri” arată în continuare alimentul și rețeta, din bucătăria ta nouă;
5. contul tău trece în bucătăria nouă.

Alimentele din baza generală nu se copiază: le vede oricum toată lumea.

Bucătăria comună rămâne la ceilalți, neschimbată. De acum, nimic nu se mai sincronizează între cele două.

Dacă ai o arhivă, după plecare apare **„Aduci înapoi și ce aveai înainte?”**. Cine a făcut invitația nu are arhivă, deci primește doar copia.

## Proprietarul

**Proprietarul** e contul care a creat bucătăria (`kitchens.owner_id`). Profilul arată „proprietar” lângă numele lui.

- Doar proprietarul vede **„Scoate”** lângă ceilalți membri. Un membru scos pățește la fel ca la o plecare: primește o bucătărie a lui, cu o copie.
- Dacă altcineva cere `POST /api/kitchen/members/{id}/remove`, API-ul răspunde 403, „Doar proprietarul bucătăriei poate scoate membri.”.
- Nimeni nu se poate scoate pe sine (400); pentru asta e „Ieși”.
- Dacă proprietarul pleacă sau își șterge contul, rolul trece la unul dintre membrii rămași.

```java
memberOf(ownerId, memberId, "OnlyOwnerCanRemove");
deleteUnusedInvitesOf(memberId);
return leave(memberId, stamp);
```

`memberOf` verifică întâi că ești proprietarul și că persoana e în bucătăria ta. Altfel aruncă `ApiException`, care oprește metoda, anulează tot ce s-a scris în tranzacția ei și devine răspunsul 403, cu textul cheii `OnlyOwnerCanRemove`. `deleteUnusedInvitesOf` șterge linkurile de invitație nefolosite ale celui scos: altfel ar putea reveni cu unul făcut de el.

## Editor și cititor

Fiecare membru are un rol. Îl alege cine invită, când face linkul, iar proprietarul îl poate schimba oricând din Profil, lângă numele membrului:

| Rolul | Ce poate |
|---|---|
| **editor** | vede și modifică tot ce e în bucătărie, și poate invita |
| **cititor** | vede tot, dar nu modifică nimic din bucătărie: nici cămara, nici bifele de pe lista de cumpărături. Nu poate invita și nu-și poate aduce arhiva aici |

Cititorul își folosește mai departe lucrurile personale: jurnalul, planul zilei, greutatea, țintele, favoritele și excluderile. Proprietarul e mereu editor. Când pleacă, bucătăria trece la un editor, dacă e vreunul; altfel, la un cititor, care devine editor.

Rolul e `users.can_edit_kitchen` și se schimbă cu `PUT /api/kitchen/members/{id}/role`. Regula o aplică serverul, la fiecare rând primit, în `KitchenTable`:

```java
@Override
protected boolean isReadOnly(E entity, SyncActor actor) {
    return !actor.canEditKitchen();
}
```

Telefonul află rolul la fiecare sincronizare, din câmpul `canEditKitchen`, și ascunde butoanele de modificare (`useCanEditKitchen` din `web/src/hooks/use-data.ts`).

Dacă cineva devine cititor cât are modificări netrimise, serverul le refuză cu `read-only`. Telefonul ia din nou bucătăria de pe server și îi spune că ultimele modificări nu s-au salvat (`pushOutbox` din `web/src/db/sync.ts`).

Cine devine cititor își pierde linkurile de invitație nefolosite. La plecare, primește o copie în bucătăria lui, unde e proprietar.

## Arhiva

**Arhiva** e o bucătărie fără membri, care ține ce aveai înainte să spui „Nu”. Profilul arată ce e în ea, de exemplu „3 alimente, 2 rețete, 5 alimente în cămară”, și butonul **„Adu tot înapoi”**.

`restoreArchive` mută tot din arhivă în bucătăria în care ești acum, odată, și golește `archive_kitchen_id`. Un cititor nu are butonul: întâi iese din bucătărie. Alimentele care sunt deja în cămară nu se dublează.

## Unde e codul

| Ce | Fișier |
|---|---|
| tabelele | `data/Kitchen.java`, `KitchenInvite.java`, `PantryItem.java`, `User.java` |
| plecarea, scoaterea, proprietarul, rolurile, arhiva | `kitchens/KitchenService.java` |
| invitația și intrarea | `kitchens/InviteService.java` |
| mutarea și copierea conținutului unei bucătării | `kitchens/KitchenContents.java` |
| endpoint-urile `/api/kitchen/*` și `/api/invites/*` | `kitchens/KitchenController.java`, `InviteController.java` |
| regulile de scriere pe bucătărie | `sync/tables/KitchenTable.java`, `FoodTable.java`, `PantryItemTable.java` |
| secțiunea din Profil | `web/src/components/app/kitchen-section.tsx` |
| pagina de invitație | `web/src/routes/invite.$token.tsx` |
| intrarea și plecarea din telefon | `web/src/db/kitchen.ts`, resetarea în `web/src/db/sync.ts` |
| cămara în telefon | `web/src/lib/pantry.ts` |
| testele | `api/src/test/java/com/macromate/kitchens/KitchenTest.java` |

Testele au nume care spun regula, de exemplu `joiningWithNoArchivesYourThingsAndLeavingOffersThemBack`, `onlyTheOwnerCanRemoveAMember`, `aReaderSeesTheKitchenButChangesOnlyTheirOwnThings` și `oneLinkLetsInOnlyOneOfSeveralPeopleAtOnce`. Copierea la plecare o verifică `theOneWhoLeavesGetsCopiesThatPointAtEachOther`.
