# 05 · Assortment reconciliation

`Памятка_ассортимент_с_фото (1).pdf` pp. 1–3 explicitly describes a cumulative model. The printed and extracted counts are 40, 55, and 63 positions. Workbook `E кластеры Много лосося!A2:C71` uses exclusive row labels of 40 low, 17 base, 8 high and 3 `по АП`. Applying the guide's cumulative rule to those workbook labels is a comparison. It yields 40, 57, and 65 before the address-program rows. This count difference does not establish a current store policy.

| Scope | Workbook listed at tier | Workbook cumulative | Guide cumulative | Scope differences |
|---|---:|---:|---:|---|
| Низкий кластер | 40 | 40 | 40 | Workbook includes two low Шаверма identities. Guide instead names Ролл Дракон and Ролл Филадельфия, both corroborated by the pick list. |
| Базовый кластер | 17 | 57 | 55 | Workbook includes four Шаверма identities across low and base. Guide still includes the two additional rolls. Both sources list Mexican whole and slice and both specialty Шаурма variants in the applicable base scope. |
| Высокий кластер | 8 | 65 | 63 | Same four-versus-two difference. Both contain the listed fried items. Keep the two purchased sauce/condiment identities in the comparison. |
| по АП | 3 | Excluded from cumulative comparison | None listed | Workbook `A58:C60` lists К-пицца PLUs `78038429`, `78038430`, `78038431`. The sandwich manual lists four separate sales PLUs on p. 1 and 21 store SAPs on p. 2. |

The guide does not print product identifiers. Referenced SKU associations are scoped to this comparison and use exact normalized names or reviewed title variants, independent printed identifiers, comparable weights and explicit product form where available. `cluster-membership.json` retains each source row, match status and locator. The 21 sandwich-program store SAPs have 20 code overlaps in the workbook. `2572` is present in the manual only. The manual's launch date is indicative and current eligibility is unknown. Hidden `Лист3!A1:C399` contains store code, store name and display-cabinet observations, with no explicit tier or program column. It provides no basis for assigning general clusters or К-пицца eligibility. [Workbook extraction](02_EXCEL_EXTRACTION.md), [cluster membership](../../data/staging/reconciled/cluster-membership.json), [coverage matrix](../../data/staging/reconciled/coverage-matrix.json).
