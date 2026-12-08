// Activity table: how much game time each activity costs.
//
// TO ADD A NEW ACTIVITY: add one entry here. Nothing else needs to change; the
// time system never hardcodes durations. A minigame then calls
//   const session = systems.activities.start('washing');   // when it begins
//   systems.activities.complete(session);                  // when the player finishes
//   // or systems.activities.cancel(session) if they quit.
//
//   id:              unique key
//   name:            text shown in the UI
//   durationMinutes: in-game minutes added to the clock on completion
//
// These numbers are example values and can be tuned freely.
export const ACTIVITIES = {
  cooking:  { id: 'cooking',  name: 'Cooking',  durationMinutes: 30 },
  cleaning: { id: 'cleaning', name: 'Cleaning', durationMinutes: 60 },
  working:  { id: 'working',  name: 'Working',  durationMinutes: 240 },
};
