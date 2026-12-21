# Current mobile random flow

Random action, dish-type filter sheet, loading/error state, dish result modal, press animation, and public random API request.

Status: **current**
Authority: **current-code**

## Rules and patterns

- This legacy flow does not implement the target recommendation session, exposure, acceptance, rejection, or cooking lifecycle.
- Do not lock the redesign to one visible dish before the cardinality gate passes.
- Preserve complete loading, error, empty, and recovery states in any replacement.
- Apply the design anti-slop creation review before visual handoff.

## Source coverage

- `apps/mobile/App.test.tsx` — 13 indexed sections: createJsonResponse, recordingSession, Mobile MVP flows, records auto-display only on modal show and never includes private dish or filter data, sends public random request with dishType filter when selected, …. Sections: apps/mobile/App.test.tsx (L1–398); createJsonResponse (L20–28); recordingSession (L29–39); Mobile MVP flows (L40–48); records auto-display only on modal show and never includes private dish or filter data (L49–72); sends public random request with dishType filter when selected (L73–114); observes successful registration and creation without exposing the form (L115–139); restores a valid stored session (L140–154)
- `apps/mobile/App.tsx` — 28 indexed sections: PendingDishAction, App, animateRandomPressed, handleRandomPressIn, handleRandomPressOut, …. Sections: apps/mobile/App.tsx (L1–651); PendingDishAction (L16–17); App (L18–78); animateRandomPressed (L79–93); handleRandomPressIn (L94–99); handleRandomPressOut (L100–105); fetchRandomDish (L106–127); fetchDishes (L128–150)
- `apps/mobile/src/components/DishModal.tsx` — 7 indexed sections: DishDetailsBlock, formatDishDate, ConfirmDishActionModal, DishModal, DishModalScreen, …. Sections: apps/mobile/src/components/DishModal.tsx (L1–205); DishDetailsBlock (L6–40); formatDishDate (L41–46); ConfirmDishActionModal (L47–91); DishModal (L92–107); DishModalScreen (L108–140); SelectedDishModalProps (L141–152); SelectedDishModal (L153–205)
- `apps/mobile/src/screens/RandomScreen.tsx` — 2 indexed sections: RandomScreenProps, RandomScreen. Sections: apps/mobile/src/screens/RandomScreen.tsx (L1–91); RandomScreenProps (L5–19); RandomScreen (L20–91)

## Graph relations

- Depends on: [Current mobile shell](RandoMeal--Mobile--Current-Shell), [Current randomizer and history](RandoMeal--Backend--Randomizer-History)
- Related: [Hybrid choice-cardinality evidence gate](RandoMeal--Product--Choice-Cardinality-Gate), [Design system and product quality](RandoMeal--Design--System-and-Quality)
- Supersedes: none
- Superseded by: none

## Retrieval tags

`random screen` · `dish modal` · `recommendation ui` · `filter` · `экран рандома`
