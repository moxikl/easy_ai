"""Illustrative short-context text inference profile. See docs/methodology/water-carbon-and-cost.md."""

PROFILE_ID = "text-inference-2025-v1"
WH_PER_INPUT_TOKEN = (2.4 - 0.3) / 10_000
WH_PER_OUTPUT_TOKEN = 0.3 / 500
COOLING_L_PER_KWH = 0.26 / 0.24  # mL/Wh and L/kWh have the same numeric value.
GRID_KG_CO2_PER_KWH = 0.394
EURO_PER_KWH = 0.15
WH_PER_SEARCH_2009 = 0.3


def resources(inputs: int, outputs: int) -> dict:
    energy = inputs * WH_PER_INPUT_TOKEN + outputs * WH_PER_OUTPUT_TOKEN
    kwh = energy / 1000
    return {
        "energy": energy,
        "water": kwh * COOLING_L_PER_KWH,
        "cost": kwh * EURO_PER_KWH,
        "co2_kg": kwh * GRID_KG_CO2_PER_KWH,
        "searches_2009": energy / WH_PER_SEARCH_2009,
    }
