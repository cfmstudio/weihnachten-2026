// The 18 screens, in order.

import { soundOn, hey, xmasSmall, notEnough, ott, apart, ai, santaIntro, gameIntro, tripIdea, madrid, final } from './story.js';
import { street, tired } from './street.js';
import { flight } from './flight.js';
import { hotel } from './hotel.js';
import { dates } from './dates.js';
import { voucher } from './voucher.js';

export const SCREENS = [
  soundOn,    // 1  Sound on
  hey,        // 2  Hey Sophie
  xmasSmall,  // 3  Merry Christmas (tiny)
  notEnough,  // 4  Not enough
  ott,        // 5  Over the top
  apart,      // 6  Apart
  ai,         // 7  AI to the rescue
  santaIntro, // 8  Santa appears
  gameIntro,  // 9  Game intro
  street,     // 10 Gift street (game)
  tired,      // 11 Santa exhausted
  tripIdea,   // 12 Trip idea
  flight,     // 13 Flight (game)
  madrid,     // 14 Madrid
  hotel,      // 15 Hotel
  dates,      // 16 Date picker
  voucher,    // 17 Voucher
  final,      // 18 Final
];
