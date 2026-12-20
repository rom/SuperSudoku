// Registry of the character art modules (see docs/CONTRACTS.md).
import kitsune from './chars/kitsune.js';
import nekomaru from './chars/nekomaru.js';
import tanuki from './chars/tanuki.js';
import obaachan from './chars/obaachan.js';
import kai from './chars/kai.js';
import tsuru from './chars/tsuru.js';
import oni from './chars/oni.js';
import kappa from './chars/kappa.js';
import tengu from './chars/tengu.js';
import ryujin from './chars/ryujin.js';

export const CHARACTERS = Object.fromEntries(
  [kitsune, nekomaru, tanuki, obaachan, kai, tsuru, oni, kappa, tengu, ryujin].map((c) => [c.id, c]));
/** Hosts, one per scene, in scene order. */
export const REGULAR = ['kitsune', 'nekomaru', 'tanuki', 'obaachan', 'kai', 'tsuru'];
/** Bosses of levels 10, 20, 30 and 40. */
export const BOSSES = ['oni', 'kappa', 'tengu', 'ryujin'];
