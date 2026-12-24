# 13. Română și engleză

Aplicația merge în română și în engleză. Pentru asta, niciun text nu mai e scris direct în cod: textele stau în fișiere separate, câte unul pe limbă, iar codul cere textul după o **cheie**, de exemplu `profile.kitchen.invite`. Mecanismul se numește **i18n** (internaționalizare; „18” sunt literele dintre „i” și „n”).

Limba atinge patru locuri:
1. textele din aplicație (React);
2. numerele și datele;
3. mesajele de la API;
4. ce scrie DeepSeek și numele alimentelor.

```mermaid
sequenceDiagram
  participant B as Browserul
  participant W as Aplicația
  participant A as API
  participant D as DeepSeek
  B->>W: limba din localStorage sau din browser
  W->>W: textele din i18n/ro sau i18n/en
  W->>A: cerere cu Accept-Language: en
  A->>A: LocaleResolver alege en
  A->>A: mesajul din messages_en.properties
  A->>D: scrie în English
  A-->>W: răspuns în engleză
```

## 1. Textele din aplicație

Aplicația folosește **react-i18next**: biblioteca `i18next`, care ține textele și alege limba, plus legătura ei cu React.

Textele sunt în `web/src/i18n/ro/*.ts` și `web/src/i18n/en/*.ts`, câte un fișier pe zonă: `today.ts`, `foods.ts`, `profile.ts`, `auth.ts` și altele. Un fragment din `ro/profile.ts`:

```ts
kitchen: {
  title: 'Bucătăria',
  invite: 'Invită în bucătărie',
  linkNote: 'Linkul merge o singură dată, până pe {{date}}.',
}
```

În componentă, textul se cere cu `t` și cheia lui:

```tsx
const { t } = useTranslation()
<h2>{t('profile.kitchen.title')}</h2>
<p>{t('profile.kitchen.linkNote', { date: longDate(invite.expiresAt.slice(0, 10)) })}</p>
```

`{{date}}` e o **variabilă**: `t` o înlocuiește cu valoarea dată.

**Cheile sunt tipate.** `web/src/i18n/i18next.d.ts` îi spune lui TypeScript că textele au forma obiectului `ro`. O cheie scrisă greșit, de exemplu `t('profile.kitchen.titel')`, e eroare la compilare, nu text lipsă în aplicație.

### Pluralele

Româna are trei forme de plural, engleza două. i18next alege forma după numărul din `count`, cu regulile de plural ale browserului (`Intl.PluralRules`):

| Cheia | `count` | Textul |
|---|---|---|
| `recipes_one` | 1 | 1 rețetă |
| `recipes_few` | 0 și 2–19 | 5 rețete |
| `recipes_other` | 20–100 | 20 de rețete |

Regula se repetă la fiecare sută: 101 rețete, 120 de rețete.

În engleză sunt doar `recipes_one` (1 recipe) și `recipes_other` (5 recipes). Codul cere `t('profile.kitchen.archive.recipes', { count: 5 })`, fără sufix.

### Testul textelor

`web/src/i18n/i18n.test.ts` verifică trei lucruri:
1. româna și engleza au aceleași chei;
2. același text folosește aceleași variabile în ambele limbi;
3. fiecare plural are formele limbii lui: `one`, `few`, `other` în română; `one`, `other` în engleză.

```bash
pnpm --dir web test i18n
```

Caută: `Tests  3 passed (3)`.

## Cum se alege limba

Configurarea e în `web/src/i18n/index.ts`:

```ts
detection: { order: ['localStorage', 'navigator'], lookupLocalStorage: 'macromate.language', caches: ['localStorage'] },
fallbackLng: 'en',
```

1. Dacă ai ales o limbă, ea stă în `localStorage`, la cheia `macromate.language`. Se ia de acolo.
2. Altfel, se ia limba browserului (`navigator.language`): `ro-RO` dă română, `en-US` dă engleză.
3. Orice altă limbă (germană, franceză) dă engleză.

Limba se schimbă din **Profil** și de pe **pagina de login**, cu `LanguageSwitch`. Alegerea se scrie în `localStorage` și se păstrează la următoarea deschidere, și offline.

## 2. Numerele și datele

Numerele și datele le formatează browserul, cu `Intl`, după limbă: `ro-RO` sau `en-GB`.

| | Română | Engleză |
|---|---|---|
| un număr cu zecimală | 83,5 kg | 83.5 kg |
| o mie | 1.970 kcal | 1,970 kcal |
| o dată | 4 octombrie 2026 | 4 October 2026 |

Funcțiile sunt în `web/src/lib/format.ts` (`kcal`, `grams`, `kg`) și `web/src/lib/dates.ts` (`formatDay`, `longDate`). Ecranele nu formatează singure numerele.

## Numele meselor

Mesele din jurnal au eticheta salvată ca text (`mealLabel`), în limba în care le-ai notat: „Mic dejun”. Dacă schimbi pe engleză, ziua de ieri are „Mic dejun”, iar azi apare „Breakfast”. Fără o regulă, ar ieși două mese diferite.

`web/src/lib/meals.ts` recunoaște mesele implicite în ambele limbi:

```ts
export function mealKey(label: string): MealKey | null {
  return mealKeys.find((key) => ro.meals[key] === label || en.meals[key] === label) ?? null
}
```

- „Mic dejun” și „Breakfast” dau amândouă cheia `breakfast`;
- `mealLabel` arată masa în limba de acum;
- `sameMeal` le pune în același card;
- o masă cu nume ales de tine („După sală”) rămâne cum ai scris-o.

## Numele alimentelor și motivul notei

Alimentele au două nume și două motive ale notei glicemice:

| Coloană în `foods` | Ce ține |
|---|---|
| `name` | numele în română |
| `name_en` | numele în engleză |
| `grades_reason` | motivul notei glicemice, în română |
| `grades_reason_en` | același motiv, în engleză |

În aplicație, `web/src/lib/food-name.ts` alege ce se arată:

```ts
export function foodName(food: Named | null | undefined) {
  if (!food) return undefined
  return currentLanguage() === 'en' && food.nameEn ? food.nameEn : food.name
}
```

- În engleză se arată `nameEn`, dacă există; altfel numele în română. La fel `foodReason`, cu motivul.
- Căutarea merge pe ambele nume: `foodSearchText` pune numele, numele în engleză și marca într-un singur text. „blueberries” găsește „Afine” și în română.
- Formularul de aliment are un singur câmp, **„Nume în [română]”**. Limba aplicației e aleasă de la început; din listă treci pe alta și scrii numele și în ea. Limbile fără nume au semnul „netradus”. Așa, o limbă în plus înseamnă o opțiune în plus în listă, nu încă un câmp (`NameInput` din `food-form.tsx`).
- În baza generală, dacă scrii numele într-o singură limbă, AI-ul îl traduce la salvare pentru cealaltă ([capitolul 6](06-alimente-scanare-ai.md)). În bucătăria ta rămâne cum l-ai scris, până îl traduci tu sau „Completează cu AI”.
- DeepSeek întoarce mereu `name` și `nameEn`, `reason` și `reasonEn`. Dacă ai scris tu un nume, îl păstrează și îl traduce pentru celălalt.
- `seed/foods.json`, din resursele API-ului, are `nameEn` și `reasonEn` la toate cele 53 de alimente de start.

### Dacă schimbi alimente direct în bază

O migrare care schimbă rânduri sincronizate, de exemplu un nume în engleză, trebuie să le dea și un `version` nou:

```sql
UPDATE foods
SET name_en = 'Tomatoes', version = nextval('sync_version'), updated_at = now()
WHERE name = 'Roșii' AND kitchen_id IS NULL;
```

Telefoanele cer doar rândurile cu `version` mai mare decât cursorul lor. Fără un `version` nou, schimbarea n-ar ajunge niciodată la ele.

## 3. Mesajele de la API

Telefonul trimite limba la fiecare cerere, în headerul **`Accept-Language`**: headerul HTTP prin care clientul spune în ce limbă vrea răspunsul. În `web/src/api/client.ts`:

```ts
headers: {
  'Accept-Language': currentLanguage(),
  ...
}
```

Pe server, Spring are un mecanism de traduceri inclus. Are trei piese:
1. **`LocaleResolver`**, din `common/WebConfig.java`: citește `Accept-Language` și alege limba cererii. Știe doar `ro` și `en`; orice altceva, sau niciun header, dă `ro`.
   ```java
   @Bean
   LocaleResolver localeResolver() {
       var resolver = new AcceptHeaderLocaleResolver();
       resolver.setSupportedLocales(List.of(ROMANIAN, Locale.ENGLISH));
       resolver.setDefaultLocale(ROMANIAN);
       return resolver;
   }
   ```
   `@Bean` îi spune lui Spring: cheamă metoda la pornire, ține obiectul și dă-l oricui are nevoie de el.
2. **Fișierele `.properties`**: fișiere text cu perechi cheie–text, din `api/src/main/resources/`. `messages.properties` are textele în română, `messages_en.properties` în engleză.
   ```properties
   InvalidCredentials=Email sau parolă greșită.
   PasswordTooShort=Parola trebuie să aibă cel puțin {0} caractere.
   ```
   `{0}` e locul primei valori date de cod.
3. **`MessageSource`**: obiectul din Spring care întoarce textul cheii în limba cerută.

Codul aruncă o eroare cu cheia textului:

```java
throw new ApiException(HttpStatus.UNAUTHORIZED, "InvalidCredentials");
```

`common/ApiExceptionHandler.java` o prinde, caută textul în limba cererii și îl pune în răspuns. Pentru texte care nu sunt erori, de exemplu un email, codul cheamă `messages.get("ResetPasswordSubject")`, din `common/Messages.java`.

Cu `Accept-Language: en`, răspunsul e „Wrong email or password.”. Fără header, e „Email sau parolă greșită.”.

**Apostroful.** În fișierele `.properties`, un apostrof simplu are alt rol, deci se scrie dublat (`isn''t`) sau tipografic (`isn’t`). Cu unul simplu, textul iese fără apostrof, iar `{0}` de după el nu se mai înlocuiește.

**Testele.** `aWrongLoginAnswersInTheLanguageOfTheRequest` din `LoginTest.java` trimite aceeași cerere în mai multe limbi și verifică textul. `everyMessageHasAnEnglishText` din `MessagesTest.java` verifică faptul că cele două fișiere au aceleași chei.

## 4. DeepSeek

API-ul alege limba pentru DeepSeek din limba cererii (`inTheirLanguage` din `ai/AiPrompts.java`): `en` dă „English”, orice altceva „Romanian”. Promptul cere:
- **rețeta generată**: numele, pașii și ce lipsește din bază, în limba cererii;
- **scanarea farfuriei**: numele alimentelor estimate și nota, în limba cererii;
- **alimentul completat**: mereu ambele nume și ambele motive, ca alimentul să meargă în ambele limbi.

## Adaugi un text nou

1. Pui cheia în `web/src/i18n/ro/<zonă>.ts`, cu textul în română.
2. Pui aceeași cheie în `web/src/i18n/en/<zonă>.ts`, cu textul în engleză.
3. În componentă: `t('zonă.cheie')`.
4. Rulezi `pnpm --dir web test`. Caută: `Tests  … passed` și niciun `failed`. Testul textelor prinde o cheie lipsă în engleză.

Pentru un mesaj de la API:
1. Adaugi `CheiaTa=…` în `messages.properties` și în `messages_en.properties`.
2. În cod: `throw new ApiException(HttpStatus.BAD_REQUEST, "CheiaTa")`.
3. Rulezi testele, cu Docker pornit:
   ```bash
   JAVA_HOME=$(/usr/libexec/java_home -v 25) mvn -f api/pom.xml test -DforkCount=3
   ```
   Caută: `BUILD SUCCESS`.

## Unde e codul

| Ce | Fișier |
|---|---|
| pornirea i18next și alegerea limbii | `web/src/i18n/index.ts` |
| textele | `web/src/i18n/ro/*.ts`, `web/src/i18n/en/*.ts` |
| cheile tipate | `web/src/i18n/i18next.d.ts` |
| testul textelor | `web/src/i18n/i18n.test.ts` |
| comutatorul de limbă | `web/src/components/app/language-switch.tsx` |
| numere și date | `web/src/lib/format.ts`, `web/src/lib/dates.ts` |
| mesele în ambele limbi | `web/src/lib/meals.ts` |
| numele și motivul alimentelor | `web/src/lib/food-name.ts` |
| headerul `Accept-Language` | `web/src/api/client.ts` |
| limba pe server | `localeResolver` din `api/src/main/java/com/macromate/common/WebConfig.java` |
| mesajele API-ului | `api/src/main/resources/messages.properties`, `messages_en.properties` |
| cum devine o cheie răspuns | `api/src/main/java/com/macromate/common/ApiException.java`, `ApiExceptionHandler.java` |
