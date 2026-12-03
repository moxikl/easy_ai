# Water, electricity emissions and cost

These estimates use the [text inference energy model](EnergyUsageFromLLM.MD). They combine reference scenarios from different sources. The actual data centre, electricity mix, water source and tariff for a draft are unknown.

| Quantity | Calculation | Scope |
| --- | --- | --- |
| Cooling water (L) | kWh × (0.26 / 0.24) | On-site freshwater consumption. The ratio comes from rounded median Gemini values of 0.26 mL and 0.24 Wh in May 2025. It is an effective rate per total Wh, distinct from WUE per IT kWh. Electricity generation and manufacturing water are excluded. [Google research, sections 3.3 and 4.2](https://arxiv.org/html/2508.15734v1) |
| Electricity emissions (kg CO₂) | kWh × 0.394 | Example using US delivered electricity, including grid losses, based on eGRID 2022. Excludes embodied emissions and other greenhouse gases. [EPA electricity-used calculation](https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator-calculations-and-references) |
| Electricity cost (€) | kWh × 0.15 | Illustrative tariff. Energy procurement contracts and local tariffs vary. |
| API cost, when rates are entered in the extension (€) | (input × input rate + output × output rate) / 1,000,000 | User-supplied prices per million tokens. Provider billing can also account for cached tokens, tools and discounts. |

For 100 input and 500 output tokens the model gives 0.321 Wh. That implies approximately 0.35 mL of cooling water, 0.13 g of electricity-related CO₂ and €0.000048 at the illustrative tariff. Community and local history estimates are recalculated from saved input and output counts. The agent skill also shows a private scenario treating all reported input as uncached. Community totals include only token counts from agent exports.
