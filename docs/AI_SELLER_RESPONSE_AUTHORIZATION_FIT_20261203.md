# AI Seller response authorization — fit note, refresh R2

Status: EVIDENCE
Applies-to: the send-time composition of the public consultation and private note in the inactive n8n seller workflow `bpAiSellerChatwootHandoffShadowNov23`
Supersedes: `docs/AI_SELLER_RESPONSE_AUTHORIZATION_FIT_20261203.md` blob `fb60dea1c57f9e1209c4d75e2e39d2188704face` (SHA-256 `9e097611a3e36e14d3d447d0e82bd65fcc43f8d6d63c9a5b872e95aac2d9e46e`) at `13993c6d6e24a78b9f83d241e7413d00994a5949`.

RISK CLASSIFICATION: HEAVY

Agreement §7.0: the BabyPark-authored Code node decides which price and availability sentence a buyer receives, binds names and links to catalog authority, and decides fail-closed send behavior. That is dynamic-fact freshness, money semantics, fail-closed behavior, and customer-facing reauthorization.

## Recommendation

**integrate** — stock n8n nodes plus the minimal extension of the existing Code-node composer described below. The owner pre-code GO must name this note's SHA-256 and the scan SHA-256. It authorizes the code change in the inactive export and its tests only. It does not authorize merge, adapter install, n8n import, workflow activation, or buyer traffic. It does not close the separate open authorization of the catalog read adapter (`docs/CATALOG_READ_API_FIT_20261202.md`).

## Binding

- Alternatives scan: `docs/AI_SELLER_RESPONSE_AUTHORIZATION_OPTIONS_20261203.md`, SHA-256 `0fea4a6387545d39c6967d4d520cc2e7468f35f4e00731f29d0996080fe08444`.
- Transport scan `de5913b2bbb59e46b64a6e5831038af835ef87c33ba9cb5c47c559ba477b4690` is a different decision.
- n8n `2.49.8`, commit `62bb4c7aebe268e748cccc73cb9a4c2cd52d4524`, Sustainable Use License as recorded in the transport scan. Model node `claude-haiku-5-5` unchanged.
- Owner direction 2026-12-03T14:52Z: keep the V3.2 R2 consultation with `[P1]`/`[P2]`, a blacklist is not proof, closed natural phrases where free text cannot be authorized, no second LLM call, one appended format paragraph, 26 h age bound to be confirmed from existing logs, correct the Joolz and nightly-schedule statements.

## Corrected facts

- **Joolz.** The earlier fit said «Joolz is not in this workflow». That was wrong. `Read owner brand_preferences` (Data Table `R5wRvypXCt59BI8U`, owner row `all | Joolz | 30`) feeds `BRAND_PREFERENCES` into the agent prompt. The claims-only output only made the priority unreachable. This design restores it through the V3.2 R2 brand rule, and the model orders `[P1]`/`[P2]`.
- **Nightly schedule.** The earlier documents said catalog scheduling is off. The owner reports on 2026-12-03 that the nightly export is enabled and that today's run stopped at the RAM safety threshold. That report is recorded as owner-reported. No schedule definition or run log is in the repository, and this agent has no server access to read one.

## Design

### 1. Agent output (stock Structured Output Parser, `autoFix: false`)

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["lang", "text", "products", "notes"],
  "properties": {
    "lang": { "type": "string", "enum": ["uk", "ru"] },
    "text": {
      "type": "string",
      "minLength": 1,
      "maxLength": 700,
      "pattern": "^(?![\\s\\S]*\\.[A-Za-z\\u0400-\\u04FF])(?:[A-Za-z\\u0400-\\u04FF\\u2019\\u02BC' \\n,.;:!?«»\"()\\u2013\\u2014\\u2026-]|\\[P[12]\\])+$"
    },
    "products": {
      "type": "array",
      "maxItems": 2,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["slot", "product_id", "facts"],
        "properties": {
          "slot": { "type": "string", "enum": ["P1", "P2"] },
          "product_id": { "type": "string", "minLength": 1 },
          "facts": { "type": "array", "uniqueItems": true, "items": { "type": "string", "enum": ["price", "variants"] } }
        }
      }
    },
    "notes": {
      "type": "array",
      "uniqueItems": true,
      "items": { "type": "string", "enum": ["SPECIALIST_PRICE_AVAILABILITY", "SPECIALIST_DELIVERY_PAYMENT", "SPECIALIST_DISCOUNT_BABYCARD", "SPECIALIST_CHARACTERISTICS", "SPECIALIST_SAFETY", "ORDER_NEXT_STEP"] }
    }
  }
}
```

`maxLength: 700` and `maxItems: 2` are inherited from V3.2 R2 («350–700 символів», «максимум дві релевантні моделі»). The pattern admits only Latin and Cyrillic letters, Ukrainian apostrophes, space, newline, basic punctuation, and the markers `[P1]`/`[P2]`. It rejects any dot followed directly by a letter, so a bare domain cannot pass. A parse or schema failure takes the agent's existing error output to `Read Chatwoot before native bot handoff`. Nothing from the model is published on that branch.

### 2. Send-time re-read (stock, unchanged nodes)

`Shape send claims` builds `claims` with `={{ $('<agent>').first().json.output.products.flatMap(p => p.facts.map(kind => ({ product_id: p.product_id, kind }))) }}`. `Split send claims` → `Catalog fact re-read` (HTTP Request, credential `BabyPark Catalog Read API`) is unchanged. With no requested fact, the IF sends the turn straight to the composer.

### 3. Composer (existing Code node, extended; no HTTP)

Unchanged: admission and send status, `catalogAgeReady` with `catalogMaxAgeMs`, generation equality, and `bindClaims` (one envelope per claim, same `product_id`, same send generation, no unclaimed envelope).

Added, in this order. The first failure refuses the whole message: the existing Ukrainian fallback with the button in public mode, `SKIP` in private mode.

1. `lang` comes from the output (`uk`/`ru`) instead of the fixed `uk`.
2. Every marker in `text` has exactly one `products` entry, and every entry's slot occurs in `text`.
3. For each product, the title and URL come from `search_products` envelopes in the agent's `intermediateSteps`. The composer accepts only an envelope with `ok: true`, `operation: searchProducts`, and `catalog.generation_id` equal to the send generation, containing that `product_id`. All such envelopes must agree on title and URL. The generation is sealed, so these values equal a send-time re-read.
4. The title passes `publicDisplayText` with that product's identifier set, and the URL passes `publicUrl(kind='product')`. Both are inlined from `src/copilot/first-line-public-safety.mjs`.
5. Cards are rendered from bound envelopes, using `TPL_*` value semantics and `formatUah`:

| Envelope | uk | ru |
|---|---|---|
| no fact requested | `«{title}»` | `«{title}»` |
| `PRODUCT_PRICE_SINGLE` | `«{title}» — є в наявності, {X} грн.` | `«{title}» — есть в наличии, {X} грн.` |
| `PRODUCT_PRICE_RANGE` | `«{title}» — є в наявності, від {A} до {B} грн залежно від варіанта.` | `«{title}» — есть в наличии, от {A} до {B} грн в зависимости от варианта.` |
| `PRODUCT_NOT_IN_STOCK` | `«{title}» — зараз немає в наявності.` | `«{title}» — сейчас нет в наличии.` |
| `VARIANT_PRICE_LIST` | `«{title}» — є в наявності: {label} — {X} грн; …` | `«{title}» — есть в наличии: {label} — {X} грн; …` |

   Each card is followed by its URL on its own line. «Є в наявності» is printed only with a `PRODUCT_PRICE_*` or `VARIANT_PRICE_LIST` fact, because those are computed only over active `IN_STOCK` variants (`docs/CATALOG_FACTUAL_CONTRACTS.md`). Every variant label must pass `publicDisplayText` with the variant's `variant_id` and `sku`. Variant IDs are never printed. Any missing or unsafe label refuses the message.
6. `[P1]`/`[P2]` in `text` become `«{title}»`.
7. `notes` are rendered from the closed set below. `ORDER_NEXT_STEP` requires at least one card with a URL. In private mode `notes` must be empty.
8. Message = text, blank line, cards with URLs, blank line, notes. The button and Chatwoot fields are unchanged. Private mode: `text` is exactly `SKIP` (posts nothing), or it starts with `Уточнити:` or `Перевірити:`. The existing `🔎 AI-підказка:` prefix and the 900-character check stay.

Closed phrases (owner-approved wording is part of this GO):

| id | uk | ru |
|---|---|---|
| `SPECIALIST_PRICE_AVAILABILITY` | Актуальну ціну й наявність підтвердить спеціаліст — натисніть «Порадитися з експертом». | Актуальную цену и наличие подтвердит специалист — нажмите «Порадитися з експертом». |
| `SPECIALIST_DELIVERY_PAYMENT` | Умови доставки й оплати для вашого міста підкаже спеціаліст — кнопка «Порадитися з експертом» нижче. | Условия доставки и оплаты для вашего города подскажет специалист — кнопка «Порадитися з експертом» ниже. |
| `SPECIALIST_DISCOUNT_BABYCARD` | Чи діє для вас знижка або BabyCard, перевірить спеціаліст — натисніть «Порадитися з експертом». | Действует ли для вас скидка или BabyCard, проверит специалист — нажмите «Порадитися з експертом». |
| `SPECIALIST_CHARACTERISTICS` | Точні розміри, вагу й сумісність моделі краще звірити зі спеціалістом — він перевірить їх за даними виробника. | Точные размеры, вес и совместимость модели лучше сверить со специалистом — он проверит их по данным производителя. |
| `SPECIALIST_SAFETY` | Встановлення та безпеку автокрісла варто обговорити зі спеціалістом — натисніть «Порадитися з експертом». | Установку и безопасность автокресла стоит обсудить со специалистом — нажмите «Порадитися з експертом». |
| `ORDER_NEXT_STEP` | Оформити замовлення можна на сторінці товару за посиланням вище або разом зі спеціалістом. | Оформить заказ можно на странице товара по ссылке выше или вместе со специалистом. |

### 4. Prompt: the V3.2 R2 system message plus exactly one appended paragraph

The current system message bytes (SHA-256 `1fd81ea34a81d8184953181611c8b5c0d2774eb56cd18c1bb48389cee366c77f`) remain a byte-exact prefix. Appended after one blank line:

```text
ФОРМАТ ВІДПОВІДІ (має пріоритет лише щодо того, де розміщуються ціни, наявність, назви товарів і посилання; усі правила вище діють без змін). Поверни JSON за схемою: lang, text, products, notes. У text пиши саму консультацію без цифр, цін, наявності, посилань і назв конкретних моделей: потреба, загальні критерії, чесне порівняння, одне уточнення наприкінці. Кожну модель із результатів search_products познач у text маркером [P1] або [P2] і додай у products її точний product_id; у facts вкажи price, якщо покупцеві потрібна ціна чи наявність, або variants, якщо питають про варіанти. Назву, посилання, ціну й наявність workflow підставить сам після повторної перевірки каталогу. Те, що не можна підтвердити (доставка, оплата, знижка чи BabyCard, точні характеристики, безпека, оформлення), не пиши в text, а обери відповідний пункт у notes. AGENT_INTERNAL: text — РІВНО SKIP або підказка, що починається з «Уточнити:» чи «Перевірити:»; notes порожні.
```

### 5. Freshness

The owner proposes `catalogMaxAgeMs = 93600000` (26 h). §8 requires the number to be measured or inherited. The export keeps `={{ null }}`, which fails closed, until the log confirmation in `docs/AI_SELLER_RESPONSE_AUTHORIZATION_OWNER_DECISIONS_20261203.md` is recorded. When the age is exceeded or unset, admission routes to the existing handoff and the send gate refuses: no price or availability is published.

## Examples

These are synthetic and illustrate the rules above: titles, prices and URLs are placeholders, not catalog facts. Each `text` was checked against the exact pattern above. Examples A–F become fixtures for the targeted regressions.

**A — uk, Joolz first, two prices.** Buyer: «Шукаю коляску для міста, у нас вузький ліфт. Що порадите?»

```text
Для міста з вузьким ліфтом головне — компактне складання однією рукою, невелика ширина шасі та колеса, які легко долають бруківку й бордюри. Серед моделей у каталозі для такого запиту варто подивитися «Joolz Hub+ <колір>». Якщо хочеться простіший і легший варіант, зверніть увагу на «<друга модель>». Підкажіть, будь ласка, яка ширина дверей вашого ліфта?

«Joolz Hub+ <колір>» — є в наявності, 31 990 грн.
https://babypark.ua/<url з каталогу>
«<друга модель>» — є в наявності, від 14 990 до 15 490 грн залежно від варіанта.
https://babypark.ua/<url з каталогу>

Точні розміри, вагу й сумісність моделі краще звірити зі спеціалістом — він перевірить їх за даними виробника.
[Порадитися з експертом]
```

**B — ru, out of stock plus an alternative.** Buyer: «Есть ли в наличии Joolz Aer+? Нужна лёгкая коляска для самолёта.»

```text
Для поездок обычно смотрят на вес, складывание одной рукой и размер в сложенном виде; правила провоза коляски в салоне лучше заранее уточнить у авиакомпании. По «Joolz Aer+ <цвет>» текущее наличие указано ниже. Если нужна замена, посмотрите «<альтернатива>». Скажите, пожалуйста, коляска нужна только для поездок или и на каждый день?

«Joolz Aer+ <цвет>» — сейчас нет в наличии.
https://babypark.ua/<url из каталога>
«<альтернатива>» — есть в наличии, 19 990 грн.
https://babypark.ua/<url из каталога>
[Порадитися з експертом]
```

**C — uk, discount and BabyCard, no product yet.**

```text
Розумію, для великої покупки це важливо. Скажіть, будь ласка, яку модель ви розглядаєте — тоді умови можна буде перевірити саме для неї.

Чи діє для вас знижка або BabyCard, перевірить спеціаліст — натисніть «Порадитися з експертом».
[Порадитися з експертом]
```

**D — send-time failure** (age exceeded, generation changed, a re-read that does not bind, an unsafe title or URL, or an unknown marker). The existing fallback is published:

```text
Дякую за запит. Зараз не можу безпечно підтвердити актуальну ціну чи наявність у каталозі. Коротко підкажу загальні критерії вибору, а точні деталі підтвердить спеціаліст — натисніть «Порадитися з експертом».
[Порадитися з експертом]
```

**E — private note to the seller.**

```text
🔎 AI-підказка:
Уточнити: бюджет і чи потрібна люлька з народження. Перевірити: чи проходить «Joolz Hub+ <колір>» у ліфт покупця за габаритами виробника.

«Joolz Hub+ <колір>» — є в наявності, 31 990 грн.
https://babypark.ua/<url з каталогу>
```

**F — the model writes a price in free text** («Гарний вибір — [P1], зараз вона коштує 31 990 грн.»). The schema pattern rejects it, the agent error output hands the conversation to the specialist through the existing branch, and the model's text is not published.

## Fail-closed boundary and the known residual

Deterministic: every price, availability, variant label, product name, and link that is published comes from catalog envelopes of the send generation within the age bound. Free text cannot contain numerals, currency signs, links, domains, phones, or e-mail addresses. Statements about delivery, payment, discount/BabyCard, characteristics, safety, and ordering have a closed phrase route.

Not deterministic: a purely verbal claim in free text, such as «є в наявності» without a card. Under this design free text is not an authorized fact channel: the prompt paragraph, the closed `notes`, and the cards give every such statement an authorized route, and the targeted regressions cover the changed path. Removing the residual entirely requires the fully templated message, which the owner rejected. Accepting this boundary is part of the owner's pre-code GO.

## Architecture-fit fields (§3)

- Bounded use: composition of one public reply or one private note per buyer turn, test inbox 10 only until a separate activation GO.
- BabyPark-owned: the Code-node composer (`src/ai-seller/send-fact-gate.mjs`, embedded by `scripts/patch-ai-seller-send-gate-workflow.mjs`), the schema and phrase bytes, and the appended prompt paragraph. Separated under §1.4: the Code node stays a workflow node outside the n8n image, recorded in the handbook path named in `docs/evidence/ai-seller-combined-candidate-20261203/README.md`.
- Data and connectivity: unchanged. Buyer text reaches Anthropic through the existing credential, and catalog reads go through the existing adapter credential. No new endpoint.
- Transcript and privacy: no new store. Intermediate steps are read in memory during the execution, and execution storage stays off.
- Freshness: §5 above. Admission and send fail closed while the bound is unset or exceeded.
- Concurrency, restart, recovery: stateless per execution. No durable state is added.
- Failure isolation and rollback: refusal gives the fallback or `SKIP`, and parse failure gives the existing handoff. Rollback is the official n8n import of the previous inactive export.
- Custom code: the composer extension only. No new node type, credential, service, or LLM call.
- Why: it restores the consultation the project exists for without publishing an unverified dynamic fact, at the cost of one Code node and existing stock nodes.

## Targeted regressions of the changed path (no model re-comparison)

Extend `tests/unit/ai-seller-send-fact-gate.test.mjs` and `tests/unit/ai-seller-send-workflow-export.test.mjs`. Execute the exported Code node and the exported schema with zod through `@n8n/json-schema-to-zod` semantics (`new RegExp(pattern)`, no flags).

1. Examples A, B, C, E render exactly as above from fixtures; D for each refusal reason.
2. F and each class — numerals, `₴ $ € %`, `http`, bare domain, phone, e-mail, `[P3]`, more than 700 characters, unknown `notes` id — are rejected by the exported schema.
3. Marker without product, product without marker, duplicate slot: refusal.
4. Search envelope from another generation, conflicting titles, missing product, title equal to an internal ID, debug-token title, non-`babypark.ua` URL: refusal.
5. Existing cases kept: checked 40 500 versus a 12 000 claim, product A versus B, `PRODUCT_NOT_IN_STOCK`, missing admission snapshot, unset or exceeded age, generation change.
6. Variant list with a missing or unsafe label: refusal. No `variant_id` appears in any output.
7. `ORDER_NEXT_STEP` without a card: refusal. Non-empty `notes` in private mode: `SKIP`.
8. `lang: ru` renders the ru cards and phrases.
9. The system message equals the V3.2 R2 bytes plus exactly the paragraph above. The Data Table → aggregate → prompt edge carrying `BRAND_PREFERENCES` is present. The agent error output still reaches `Read Chatwoot before native bot handoff`. The button title is `Порадитися з експертом`. The watchdog export is byte-unchanged.
10. The inlined `publicUrl` copy matches the merged module on the C60ac product-URL vectors.

Quality evidence of the V3.2 R2 consultation is reused, not re-run. Live synthetic acceptance on inbox 10 needs its own GO.

## Traceability (§6)

| Requirement | Path | Test | Fail-closed behavior | Durable-state impact | Status |
|---|---|---|---|---|---|
| R-CONSULT natural consultation | parser schema `text`; composer assembly | regressions 1, 8 | parse failure → handoff | NONE | IN PROGRESS — after pre-code GO |
| R-BIND values only from send-time envelopes | `bindClaims`, card renderer | 1, 5, 6 | fallback or `SKIP` | NONE | IN PROGRESS — after pre-code GO |
| R-NAME exact title and link, no internal IDs | intermediate-step binding, inlined §16.3 predicates | 4, 6, 10 | fallback | NONE | IN PROGRESS — after pre-code GO |
| R-CLOSED closed phrases | `notes` enum and renderer | 1, 2, 7 | parse failure → handoff; refusal | NONE | IN PROGRESS — after pre-code GO |
| R-FORM positive form | schema `pattern` / `maxLength` | 2 | parse failure → handoff | NONE | IN PROGRESS — after pre-code GO |
| R-HTTP no HTTP in Code | unchanged nodes | existing graph test | n/a | NONE | DONE at `13993c6` |
| R-FRESH age bound | `catalogAgeReady`, Set node value | 5 | unset or exceeded → handoff / refusal | NONE | IN PROGRESS — value awaits log confirmation |
| R-KEEP prompt prefix, Joolz, button, handoff, watchdog | export | 9 | n/a | NONE | IN PROGRESS — after pre-code GO |
| R-NOLLM, R-PRIVACY | export | 9 | n/a | NONE | IN PROGRESS — after pre-code GO |
