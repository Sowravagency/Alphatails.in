/**
 * CODE-ONLY FESTIVAL THEME CONTROLLER
 * Edit this file on GitHub to turn decorations ON/OFF or switch festivals.
 * (Not editable from the Admin Panel.)
 */
export const FESTIVAL_CONFIG = {
  enabled: false,         // Set false to turn OFF all decorations
  theme: 'christmas',    // 'christmas' | 'newyear' | 'diwali' | 'holi'
  showGreetingBar: false, // Top festive greeting banner
  showSnowfall: false,    // Lightweight GPU-animated falling particles
  showOrnaments: false,   // Santa hats, reindeer & jingle bells
};

export const FESTIVAL_MESSAGES = {
  christmas: 'Merry Christmas from AlphaTails! Warm paws, cozy baths & holiday cheer.',
  newyear: 'Happy New Year from AlphaTails! Wishing your pets a healthy, joyful year ahead.',
  diwali: 'Happy Diwali from AlphaTails! Keep pets calm, cozy & safe this festive season.',
  holi: 'Happy Holi from AlphaTails! Use gentle pet-safe shampoos after the celebrations.',
};
