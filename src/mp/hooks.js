// Brightwater: mp/hooks.js
// Where the rest of the game calls into multiplayer, without importing it: mp/client.js fills these in.
export const MPH = {
  on: false, // in a multiplayer room with a city of our own
  act: null, // (action, value, element) for buttons whose data-a starts with "mp"
  input: null, // (key, element) for fields whose data-i starts with "mpi"
  refresh: null, // the panel is open: draw it again
  frame: null, // every frame: (dt)
  autosave: null, // replaces the single-player autosave while playing online
  leave: null, // the player went back to the title screen
  speed: null // (wanted speed) -> the speed allowed, or null for no limit
};
