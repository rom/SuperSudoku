// Integration with the arcade launcher (https://github.com/rom/arcadelauncher).
//
// The launcher frames the game and injects its bridge script, which handles
// holding Esc to leave, key remapping, boss mode and score detection. The
// game itself only needs to:
//  * show "Exit to arcade" in its menus when framed, and post
//    {source:'arcade-bridge', type:'exit'} to the parent when chosen;
//  * stop its music before leaving and pause when hidden.

export const framed = (() => { try { return window.parent !== window; } catch { return true; } })();

function parentOrigin() {
  try {
    if (location.ancestorOrigins && location.ancestorOrigins.length) return location.ancestorOrigins[0];
  } catch { /* not supported */ }
  try {
    if (document.referrer) return new URL(document.referrer).origin;
  } catch { /* bad referrer */ }
  return '*'; // the message carries nothing secret
}

/** Asks the launcher to take over again. */
export function exitToArcade(reason = 'menu') {
  window.parent.postMessage({ source: 'arcade-bridge', type: 'exit', game: 'supersudoku', reason }, parentOrigin());
}
