/*
  Forty-six original rock songs (classic and 2000s styles), written for this game: no real song is copied.

  Each song is a short recipe: tempo, key, feel, its main riff, chord progressions
  and form. Composer.compose() turns a recipe into a full arrangement in beats:
  the lead line (what the player plays), bass, rhythm guitar and drums.
  The same recipe always gives the same song (seeded random numbers).

  Riff tokens: "offset:beats", offsets in semitones from the key root;
  "0+7:.5" is a power chord, "R:.5" a rest.
  Form letters: I intro, V verse, C chorus, B bridge, S solo, O outro.
*/
const SONGS = [
  {id: 'neon', title: 'Neon Highway', band: 'The Copper Saints', bpm: 132, key: 'E', scale: 'minor', feel: 'drive',
   riff: '0+7:.5 0+7:.5 R:.5 0+7:.5 3+10:.5 R:.5 5+12:1 0+7:.5 0+7:.5 R:.5 0+7:.5 10+17:.5 R:.5 8+15:1',
   verse: [0, 10, 8, 10], chorus: [0, 3, 10, 5], bridge: [8, 10, 0, 0], form: 'I V C V C S B C C O'},
  {id: 'valley', title: 'Thunder in the Valley', band: 'Iron Orchard', bpm: 112, key: 'A', scale: 'minor', feel: 'half',
   riff: '0:1 12:.5 10:.5 7:1 5:.5 3:.5 0:.5 3:.5 5:.5 3:.5 0:2',
   verse: [0, 8, 10, 0], chorus: [5, 0, 8, 10], bridge: [3, 10, 5, 7], form: 'I V C V C B S C O'},
  {id: 'freight', title: 'Midnight Freight', band: 'Rust & Velvet', bpm: 150, key: 'E', scale: 'blues', feel: 'shuffle',
   riff: '0:.5 0:.5 4:.5 0:.5 7:.5 0:.5 9:.5 7:.5 0:.5 0:.5 4:.5 0:.5 10:.5 9:.5 7:.5 4:.5',
   form: 'I V C S C V C O'},
  {id: 'static', title: 'Rebel Static', band: 'The Loose Wires', bpm: 160, key: 'D', scale: 'minor', feel: 'drive',
   riff: '0:.25 0:.25 0:.5 3:.5 0:.25 0:.25 0:.5 5:.5 6:.25 5:.25 3:.5',
   verse: [0, 0, 3, 5], chorus: [8, 10, 0, 7], bridge: [5, 3, 8, 7], form: 'I V V C S C B C C O'},
  {id: 'daylight', title: 'Burning Daylight', band: 'Stone Harbor', bpm: 120, key: 'G', scale: 'mixo', feel: 'straight',
   riff: '0+7:1.5 5+12:.5 R:.5 3+10:1 R:.5 0+7:1.5 10+17:.5 R:.5 8+15:1 7+14:.5',
   verse: [0, 10, 5, 0], chorus: [5, 0, 10, 0], bridge: [3, 5, 10, 10], form: 'I V C V C B C O'},
  {id: 'wildfire', title: 'Wildfire Radio', band: 'Black Pine', bpm: 140, key: 'A', scale: 'minor', feel: 'drive',
   riff: '12:.5 10:.5 7:.5 10:.5 12:.5 15:.5 12:1 7:.5 5:.5 3:.5 5:.5 7:.5 3:.5 0:1',
   verse: [0, 3, 10, 5], chorus: [8, 10, 0, 0], bridge: [5, 7, 8, 10], form: 'I V C V C S C C O'},
  {id: 'gravel', title: 'Gravel Road Blues', band: 'Hollow Kings', bpm: 92, key: 'E', scale: 'blues', feel: 'shuffle',
   riff: '0:.5 3:.5 4:.5 7:1 R:.5 10:.5 7:.5 9:.5 7:.5 4:.5 3:.5 0:2',
   form: 'I V C S C O'},
  {id: 'prairie', title: 'Electric Prairie', band: 'The Dust Riders', bpm: 126, key: 'D', scale: 'mixo', feel: 'straight',
   riff: '0:.5 7:.5 12:.5 7:.5 10:.5 7:.5 5:.5 4:.5 0:.5 7:.5 12:.5 14:.5 16:1 14:.5 12:.5',
   verse: [0, 10, 5, 0], chorus: [5, 10, 0, 0], bridge: [9, 7, 5, 10], form: 'I V C V C S B C O'},
  {id: 'horizon', title: 'Steel Horizon', band: 'Marrow Street', bpm: 104, key: 'B', scale: 'minor', feel: 'half',
   riff: '0+7:2 R:.5 5+12:.5 3+10:1 8+15:1.5 7+14:.5 5+12:1 0+7:1',
   verse: [0, 8, 3, 10], chorus: [8, 3, 10, 0], bridge: [5, 5, 7, 7], form: 'I V C V C B S C O'},
  {id: 'arena', title: 'Ghost of the Arena', band: 'Velvet Riot', bpm: 176, key: 'E', scale: 'minor', feel: 'gallop',
   riff: '0:.5 0:.25 0:.25 0:.5 0:.25 0:.25 3:.5 3:.25 3:.25 5:.5 6:.5',
   verse: [0, 0, 8, 10], chorus: [0, 8, 10, 7], bridge: [3, 5, 8, 10], form: 'I V C V C S S B C C O'},
  {id: 'comet', title: 'Last Call Comet', band: 'The Amp Saints', bpm: 138, key: 'C#', scale: 'minor', feel: 'drive',
   riff: '0:.5 R:.5 0:.5 3:.5 5:.5 R:.5 7:.5 5:.5 10:.5 R:.5 10:.5 12:.5 7:1 5:1',
   verse: [0, 8, 5, 7], chorus: [8, 3, 10, 0], bridge: [5, 8, 10, 10], form: 'I V C V C B S C C O'},
  {id: 'foundations', title: 'Shake the Foundations', band: 'Granite Fever', bpm: 100, key: 'G', scale: 'minor', feel: 'half',
   riff: '0+7:.5 R:.5 0+7:.5 R:.25 0+7:.25 R:.5 3+10:.5 5+12:1',
   verse: [0, 0, 10, 8], chorus: [3, 10, 5, 0], bridge: [8, 10, 3, 7], form: 'I V C V C S B C O'},
  {id: 'satellite', title: 'Satellite Sweetheart', band: 'Cherry Voltage', bpm: 124, key: 'A', scale: 'major', feel: 'straight',
   riff: '12:.5 11:.5 9:.5 7:.5 9:1 4:1 5:.5 7:.5 9:.5 11:.5 12:2',
   verse: [0, 7, 9, 5], chorus: [5, 0, 7, 9], bridge: [2, 5, 7, 7], form: 'I V C V C S C C O'},
  {id: 'boogie', title: 'Brick Wall Boogie', band: 'The Back Alley', bpm: 160, key: 'A', scale: 'blues', feel: 'shuffle',
   riff: '0+7:.5 0+9:.5 0+7:.5 0+9:.5 0+7:.5 0+10:.5 0+7:.5 0+9:.5',
   form: 'I V C S V C S C O'},
  {id: 'desert', title: 'Desert Engine', band: 'Sundown Syndicate', bpm: 96, key: 'D', scale: 'minor', feel: 'half',
   riff: '0:1 1:.5 0:.5 R:.5 7:.5 6:.5 5:.5 3:1 1:1 0:2',
   verse: [0, 1, 0, 10], chorus: [1, 0, 8, 10], bridge: [3, 5, 7, 8], form: 'I V C V C S B C O'},
  {id: 'overdrive', title: 'Overdrive Heart', band: 'Red Mesa', bpm: 146, key: 'E', scale: 'minor', feel: 'drive',
   riff: '0:.5 7:.5 5:.5 7:.5 10:.5 7:.5 5:.5 3:.5 0:.5 7:.5 5:.5 7:.5 12:1 10:1',
   verse: [0, 10, 8, 7], chorus: [3, 10, 8, 7], bridge: [5, 8, 3, 10], form: 'I V C V C S C B C O'},
  {id: 'lightning', title: 'Lightning Road', band: 'Crimson Ferry', bpm: 170, key: 'A', scale: 'minor', feel: 'drive',
   riff: '0:.25 3:.25 5:.25 7:.25 10:.5 7:.5 12:.5 10:.5 7:.5 5:.5',
   verse: [0, 5, 0, 10], chorus: [8, 10, 3, 5], bridge: [0, 3, 5, 7], form: 'I V C V C S S B C C O'},
  {id: 'smokestack', title: 'Smokestack Serenade', band: 'The Furnace', bpm: 84, key: 'G', scale: 'blues', feel: 'shuffle',
   riff: '7:1.5 10:.5 12:1 10:.5 7:.5 5:.5 3:.5 0:3',
   form: 'I V S C O'},
  {id: 'riot', title: 'Riot on Main Street', band: 'Loud Lucy', bpm: 156, key: 'B', scale: 'minor', feel: 'drive',
   riff: '0+7:.5 0+7:.5 2+9:.5 3+10:.5 R:.5 3+10:.5 2+9:.5 0+7:.5',
   verse: [0, 3, 5, 3], chorus: [8, 5, 10, 0], bridge: [3, 10, 8, 7], form: 'I V C V C B S C C O'},
  {id: 'loud', title: 'Long Live the Loud', band: 'Thunder Choir', bpm: 118, key: 'E', scale: 'minor', feel: 'straight',
   riff: '0+7:1 10+17:1 8+15:1 10+17:.5 0+7:.5 0+7:1 3+10:1 5+12:2',
   verse: [0, 8, 3, 10], chorus: [5, 8, 10, 0], bridge: [3, 10, 5, 7], form: 'I V C V C S B C C O'},
  {id: 'ironclad', title: 'Ironclad Hearts', band: 'Brass Lantern', bpm: 128, key: 'E', scale: 'minor', feel: 'drive',
   riff: '0:.5 0:.5 12:.5 0:.5 10:.5 0:.5 7:.5 5:.5',
   verse: [0, 8, 10, 0], chorus: [8, 10, 3, 5], bridge: [5, 3, 8, 10], form: 'I V C V C S B C C O'},
  {id: 'jukebox', title: 'Jukebox Hurricane', band: 'The Slick Fenders', bpm: 168, key: 'A', scale: 'blues', feel: 'shuffle',
   riff: '0:.5 4:.5 7:.5 9:.5 10:.5 9:.5 7:.5 4:.5',
   form: 'I V C S V C S C O'},
  {id: 'canyon', title: 'Canyon Echo', band: 'Wild Mercury', bpm: 108, key: 'D', scale: 'minor', feel: 'half',
   riff: '0:1.5 3:.5 5:1 7:1 10:1.5 7:.5 5:2',
   verse: [0, 10, 8, 7], chorus: [3, 10, 0, 0], bridge: [8, 5, 10, 7], form: 'I V C V C B S C O'},
  {id: 'velvet', title: 'Velvet Thunderbolt', band: 'Glass Coyote', bpm: 136, key: 'G', scale: 'mixo', feel: 'straight',
   riff: '0+7:1 0+7:.5 10+17:.5 R:.5 5+12:1.5 0+7:1 2+9:1 5+12:2',
   verse: [0, 10, 5, 5], chorus: [5, 0, 10, 0], bridge: [2, 5, 7, 10], form: 'I V C V C S B C C O'},
  {id: 'motorway', title: 'Motorway Ghost', band: 'Diesel Saints', bpm: 152, key: 'E', scale: 'minor', feel: 'drive',
   riff: '0:.25 0:.25 3:.5 0:.25 0:.25 5:.5 0:.25 0:.25 6:.5 5:.5 3:.5',
   verse: [0, 0, 8, 10], chorus: [3, 5, 8, 10], bridge: [0, 3, 5, 7], form: 'I V C V C S S B C C O'},
  {id: 'lullaby', title: 'Thunderstorm Lullaby', band: 'Paper Comets', bpm: 90, key: 'A', scale: 'minor', feel: 'half',
   riff: '12:1 10:.5 7:.5 5:1 3:1 0:2 3:1 5:1',
   verse: [0, 8, 3, 10], chorus: [5, 8, 10, 0], bridge: [3, 10, 5, 7], form: 'I V C V C B S C O'},
  {id: 'ruby', title: 'Ruby Ricochet', band: 'The Neon Pilots', bpm: 144, key: 'C#', scale: 'minor', feel: 'drive',
   riff: '0:.5 3:.5 0:.5 5:.5 0:.5 6:.5 5:.5 3:.5',
   verse: [0, 8, 10, 0], chorus: [8, 10, 0, 7], bridge: [5, 3, 10, 7], form: 'I V C V C S B C O'},
  {id: 'cavalry', title: 'Midnight Cavalry', band: 'Steel Comet', bpm: 184, key: 'E', scale: 'minor', feel: 'gallop',
   riff: '0:.5 0:.25 0:.25 7:.5 0:.25 0:.25 5:.5 0:.25 0:.25 3:.5 2:.5',
   verse: [0, 8, 10, 0], chorus: [0, 10, 8, 7], bridge: [5, 7, 8, 10], form: 'I V C V C S S B C C O'},
  {id: 'porch', title: 'Front Porch Thunder', band: 'Hollis & the Hounds', bpm: 100, key: 'E', scale: 'blues', feel: 'shuffle',
   riff: '0:1 3:.5 4:.5 7:1 9:.5 7:.5 10:1 9:.5 7:.5 4:.5 3:.5 0:1',
   form: 'I V C S C O'},
  {id: 'orbit', title: 'Orbit Avenue', band: 'Starling Riot', bpm: 130, key: 'A', scale: 'major', feel: 'straight',
   riff: '0:.5 4:.5 7:.5 9:.5 11:1 9:1 7:.5 9:.5 7:.5 4:.5 2:2',
   verse: [0, 5, 9, 7], chorus: [5, 7, 0, 9], bridge: [2, 9, 5, 7], form: 'I V C V C S C C O'},
  {id: 'blackout', title: 'Blackout Boulevard', band: 'Iron Saint', bpm: 112, key: 'B', scale: 'minor', feel: 'half',
   riff: '0+7:1.5 0+7:.5 3+10:1 5+12:1 6+13:.5 5+12:.5 3+10:1 0+7:2',
   verse: [0, 8, 10, 5], chorus: [8, 3, 10, 0], bridge: [5, 7, 8, 10], form: 'I V C V C B S C O'},
  {id: 'highwire', title: 'High Wire Act', band: 'The Voltage Sisters', bpm: 158, key: 'D', scale: 'minor', feel: 'drive',
   riff: '0:.5 7:.5 10:.5 7:.5 12:.5 7:.5 10:.5 7:.5',
   verse: [0, 3, 10, 8], chorus: [8, 10, 3, 5], bridge: [5, 8, 10, 0], form: 'I V C V C S B C C O'},
  {id: 'dustdevil', title: 'Dust Devil Dance', band: 'Mesa Kings', bpm: 122, key: 'G', scale: 'minor', feel: 'straight',
   riff: '0:.5 0:.5 3:1 5:.5 3:.5 0:1 10:.5 0:.5 3:.5 5:.5 6:.5 5:.5 3:1',
   verse: [0, 5, 0, 10], chorus: [3, 10, 5, 7], bridge: [8, 10, 0, 0], form: 'I V C V C S B C O'},
  {id: 'harbor', title: 'Harbor Lights Rebellion', band: 'Copperline', bpm: 140, key: 'E', scale: 'mixo', feel: 'drive',
   riff: '0:.5 2:.5 4:.5 7:.5 9:1 7:.5 4:.5 2:.5 0:.5 10:.5 9:.5 7:2',
   verse: [0, 10, 5, 0], chorus: [5, 0, 10, 10], bridge: [9, 7, 5, 10], form: 'I V C V C S C B C O'},
  {id: 'gearbox', title: 'Gearbox Grind', band: 'Rust Engine', bpm: 96, key: 'A', scale: 'minor', feel: 'half',
   riff: '0+7:.5 0+7:.5 R:.5 1+8:.5 0+7:1 R:.5 10+17:.5',
   verse: [0, 1, 0, 8], chorus: [8, 10, 1, 0], bridge: [3, 5, 8, 10], form: 'I V C V C S B C O'},
  {id: 'moonlit', title: 'Moonlit Shuffle', band: 'The Late Arrivals', bpm: 120, key: 'C', scale: 'blues', feel: 'shuffle',
   riff: '0:.5 3:.5 5:.5 6:.5 7:1 10:.5 12:.5 10:.5 7:.5 6:.5 5:.5 3:.5 0:1.5',
   form: 'I V C S V C O'},
  {id: 'flare', title: 'Solar Flare Freeway', band: 'Bright Static', bpm: 176, key: 'E', scale: 'minor', feel: 'drive',
   riff: '0:.25 3:.25 5:.25 7:.25 5:.25 3:.25 0:.5 10:.5 7:.5 5:1',
   verse: [0, 10, 8, 7], chorus: [8, 10, 0, 3], bridge: [5, 8, 10, 7], form: 'I V C V C S S B C C O'},
  {id: 'rafters', title: 'Raise the Rafters', band: 'Granite Crown', bpm: 110, key: 'D', scale: 'major', feel: 'straight',
   riff: '0+7:1 5+12:1 7+14:1.5 5+12:.5 0+7:1 9+16:1 7+14:2',
   verse: [0, 7, 9, 5], chorus: [5, 7, 0, 0], bridge: [9, 5, 7, 7], form: 'I V C V C B S C C O'},
  {id: 'serpent', title: 'Serpent Spiral', band: 'Obsidian Choir', bpm: 164, key: 'F#', scale: 'minor', feel: 'gallop',
   riff: '0:.5 1:.25 0:.25 3:.5 1:.25 0:.25 5:.5 3:.25 1:.25 0:1',
   verse: [0, 1, 0, 8], chorus: [8, 10, 1, 0], bridge: [3, 5, 7, 8], form: 'I V C V C S S B C C O'},
  {id: 'encore', title: 'One More Encore', band: 'The Last Chord', bpm: 126, key: 'A', scale: 'minor', feel: 'straight',
   riff: '0+7:1 3+10:.5 5+12:.5 R:.5 7+14:1 5+12:.5 3+10:1 0+7:1 10+17:1 0+7:1',
   verse: [0, 8, 10, 5], chorus: [5, 8, 10, 0], bridge: [3, 10, 8, 7], form: 'I V C V C S B C C O'},
  // 2000s styles: pop-punk, post-grunge, garage, alt-rock, alt-metal
  {id: 'skyline', title: 'Skyline Signal', band: 'Paper Satellites', bpm: 184, key: 'D', scale: 'major', feel: 'drive',
   riff: '0+7:.5 0+7:.5 0+7:.5 0+7:.5 7+14:.5 7+14:.5 9+16:.5 5+12:.5',
   verse: [0, 7, 9, 5], chorus: [5, 0, 7, 9], bridge: [9, 7, 5, 0], form: 'I V C V C S B V C C O'},
  {id: 'wreckage', title: 'Weekend Wreckage', band: 'The Late Bloomers', bpm: 176, key: 'E', scale: 'major', feel: 'drive',
   riff: '0+7:1 4+11:.5 7+14:.5 R:.5 9+16:.5 7+14:1 5+12:1 4+11:1 2+9:2',
   verse: [0, 9, 5, 7], chorus: [5, 7, 9, 0], bridge: [2, 5, 7, 7], form: 'I V C V C S B V C C O'},
  {id: 'hollow', title: 'Hollow Satellite', band: 'Grey Season', bpm: 96, key: 'D', scale: 'minor', feel: 'half',
   riff: '0+7:1 0+7:.5 3+10:.5 5+12:1 3+10:1 0+7:1.5 10+17:.5 8+15:2',
   verse: [0, 10, 8, 3], chorus: [3, 10, 0, 8], bridge: [5, 8, 10, 10], form: 'I V C V C B S C C O'},
  {id: 'garage', title: 'Garage Sale Riot', band: 'The Velcros', bpm: 150, key: 'A', scale: 'minor', feel: 'straight',
   riff: '0:.5 0:.5 12:.5 10:.5 7:.5 5:.5 3:1 0:.5 0:.5 3:.5 5:.5 6:.5 5:.5 3:1',
   verse: [0, 0, 5, 7], chorus: [3, 5, 8, 7], bridge: [10, 8, 5, 7], form: 'I V C V C S C C O'},
  {id: 'neonheart', title: 'Neon Heartache', band: 'Midnight Arcade', bpm: 140, key: 'C#', scale: 'minor', feel: 'straight',
   riff: '7:.5 7:.5 5:.5 3:.5 5:1 0:1 3:.5 3:.5 5:.5 7:.5 10:1 7:1',
   verse: [0, 8, 3, 10], chorus: [8, 3, 10, 5], bridge: [5, 8, 10, 0], form: 'I V C V C B S C C O'},
  {id: 'concrete', title: 'Concrete Lullaby', band: 'Fault Line Radio', bpm: 104, key: 'E', scale: 'minor', feel: 'half',
   riff: '0:.5 0:.5 0:.5 1:.5 0:.5 0:.5 3:.5 1:.5 0:.5 0:.5 0:.5 6:.5 5:1 3:1',
   verse: [0, 1, 0, 8], chorus: [8, 10, 3, 1], bridge: [5, 6, 8, 10], form: 'I V C V C B S C C O'}
];

const Composer = (() => {
  const KEYS = {C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11};
  const SCALES = {minor: [0, 3, 5, 7, 10], blues: [0, 3, 5, 6, 7, 10], major: [0, 2, 4, 7, 9], mixo: [0, 2, 4, 5, 7, 9, 10]};
  const BLUES = [0, 0, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7];                  // 12-bar blues, one chord per bar
  const HOOK = [[2, 2], [1, 1, 2], [3, 1], [1.5, 1.5, 1], [1, 1, 1, 1], [2, 1, 1], [.5, .5, 1, 2], [1, .5, .5, 2]];
  const SOLO = [[.5, .5, .5, .5, .5, .5, .5, .5], [1, .5, .5, 1, 1], [.25, .25, .25, .25, .5, .5, 1, 1],
                [.75, .25, .5, .5, .25, .25, .25, .25, 1], [.25, .25, .25, .25, .25, .25, .25, .25, .5, .5, .5, .5],
                Array(16).fill(.25)];
  const STABS = [[1.5, 1.5, 1], [2, 1, 1], [1, 1, 1, 1], [3, 1], [.5, 1, .5, 2]];
  const FILLS = [
    [[3, 'snare'], [3.25, 'snare'], [3.5, 'tom1'], [3.75, 'tom3']],
    [[2, 'snare'], [2.25, 'snare'], [2.5, 'snare'], [2.75, 'snare'], [3, 'tom1'], [3.25, 'tom1'], [3.5, 'tom2'], [3.75, 'tom3']],
    [[2, 'tom1'], [2.5, 'tom2'], [3, 'tom3'], [3.25, 'tom3'], [3.5, 'snare'], [3.75, 'snare']]
  ];

  // small seeded generator (mulberry32) so every song is the same each time
  const rng = seed => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  const parseRiff = s => s.split(' ').map(tok => {
    const [n, d] = tok.split(':');
    return {d: +d, n: n === 'R' ? null : n.split('+').map(Number)};
  });

  function compose(song) {
    const r = rng(hash(song.id));
    const pick = a => a[Math.floor(r() * a.length)];
    const key = KEYS[song.key];
    const root = 60 + key > 66 ? 48 + key : 60 + key;        // lead tonic, G3..F#4
    const bassRoot = 28 + (key - 4 + 12) % 12;               // E1..D#2
    const scale = SCALES[song.scale];
    const blues = song.feel === 'shuffle';
    const riff = parseRiff(song.riff);
    const riffLen = riff.reduce((a, x) => a + x.d, 0);
    console.assert(riffLen % 4 === 0, 'riff must fill whole bars', song.id);

    const sections = [];
    let total = 0;
    for (const type of song.form.split(' ')) {
      const bars = 'IO'.includes(type) ? 4 : blues && 'VCS'.includes(type) ? 12 : 8;
      sections.push({type, start: total, bars});
      total += bars * 4;
    }

    const lead = [], bass = [], rhythm = [], drums = [];
    const inScale = m => scale.includes(((m - root) % 12 + 12) % 12);
    const pool = (a, b) => { const o = []; for (let m = a; m <= b; m++) if (inScale(m)) o.push(m); return o; };
    const MAIN = pool(root - 5, root + 17), HIGH = pool(root + 3, root + 24);
    const norm = c => (c > 5 ? c - 12 : c);
    const nearest = (list, p) => list.reduce((a, b) => (Math.abs(b - p) < Math.abs(a - p) ? b : a));
    // root or fifth of the chord nearest to p, kept inside the list's range (may sit outside the scale)
    const chordTone = (list, c, p) => {
      const tones = [];
      for (let m = list[0]; m <= list[list.length - 1]; m++) if ([0, 7].includes(((m - root - c) % 12 + 12) % 12)) tones.push(m);
      return nearest(tones, p);
    };
    let dir = 1;
    const step = (list, p, jump) => {
      if (r() < .3) dir = -dir;
      let i = list.indexOf(nearest(list, p)) + dir * (r() < jump ? 2 : 1);
      if (i < 0 || i >= list.length) { dir = -dir; i = Math.max(0, Math.min(list.length - 1, i)); }
      return list[i];
    };
    const chordAt = (sec, bar) => {
      if (blues && 'VCS'.includes(sec.type)) return BLUES[bar % 12];
      if ('IO'.includes(sec.type)) return 0;
      const prog = sec.type === 'C' ? song.chorus : sec.type === 'B' ? song.bridge : song.verse;
      return prog[Math.floor(bar / (sec.type === 'C' || sec.type === 'S' ? 1 : 2)) % prog.length];
    };
    const L = (t, d, n) => lead.push({t, d, n});

    // A bar of melody over one chord: chord tones on strong beats, scale steps between
    const melodyBar = (b0, c, rhythmPat, list, prev, jump) => {
      let t = 0, p = prev;
      for (const d of rhythmPat) {
        p = t % 2 === 0 ? chordTone(list, c, p) : step(list, p, jump);
        L(b0 + t, d * .95, [p]);
        t += d;
      }
      return p;
    };

    // Riff repeated over a section, moved to each chord's root
    const placeRiff = (sec, bars, moveWithChords) => {
      for (let w = 0; w < bars * 4; w += riffLen) {
        const c = moveWithChords ? norm(chordAt(sec, Math.floor(w / 4))) : 0;
        let t = w;
        for (const it of riff) {
          if (t >= bars * 4) break;
          if (it.n) L(sec.start + t, Math.min(it.d, bars * 4 - t) * .95, it.n.map(o => root + o + c));
          t += it.d;
        }
      }
    };

    // The chorus hook: four bars composed once, so every chorus sings the same
    const chorusSec = sections.find(s => s.type === 'C');
    const hook = [];
    {
      let p = root + 7;
      for (let b = 0; b < 4; b++) {
        const start = lead.length;
        p = melodyBar(0, chorusSec ? chordAt(chorusSec, b) : 0, b === 3 ? [1, 1, 2] : pick(HOOK), MAIN, p, .25);
        hook.push(lead.splice(start));
      }
      hook[0][0].n = [hook[0][0].n[0], hook[0][0].n[0] + 7];     // open the hook with a power chord
    }
    const stab = pick(STABS);

    for (const sec of sections) {
      const s0 = sec.start;
      if (sec.type === 'I') placeRiff(sec, sec.bars, false);
      if (sec.type === 'V') placeRiff(sec, sec.bars, true);
      if (sec.type === 'O') {
        placeRiff(sec, sec.bars - 1, false);
        L(s0 + (sec.bars - 1) * 4, 3.8, [root, root + 7, root + 12]);
      }
      if (sec.type === 'C') {
        for (let b = 0; b < sec.bars; b++) {
          const shift = norm(chordAt(sec, b)) - norm(chordAt(chorusSec, b % 4));
          if (b === sec.bars - 1) {                           // last bar: hold the tonic
            L(s0 + b * 4, 3.6, [chordTone(MAIN, chordAt(sec, b), root + 7)]);
            continue;
          }
          for (const e of hook[b % 4]) L(s0 + b * 4 + e.t, e.d, e.n.map(m => m + shift));
        }
      }
      if (sec.type === 'S') {
        let p = root + 12;
        for (let b = 0; b < sec.bars; b++) {
          const pat = b % 4 === 3 ? pick([[1, 1, 2], [.5, .5, 1, 2]]) : pick(SOLO.slice(0, 2 + Math.min(4, b)));
          p = melodyBar(s0 + b * 4, chordAt(sec, b), pat, HIGH, p, .35);
        }
      }
      if (sec.type === 'B') {
        for (let b = 0; b < sec.bars; b++) {
          const c = root + norm(chordAt(sec, b));
          let t = 0;
          for (const d of stab) { L(s0 + b * 4 + t, d * .9, [c, c + 7, c + 12]); t += d; }
        }
      }

      // ---------- Band: bass, rhythm guitar, drums, bar by bar ----------
      for (let b = 0; b < sec.bars; b++) {
        const b0 = s0 + b * 4, c = chordAt(sec, b), big = 'CSO'.includes(sec.type) || sec.type === 'B';
        const last = b === sec.bars - 1, endSong = sec === sections[sections.length - 1] && last;
        let R = bassRoot + c;
        if (R > 40) R -= 12;
        const G = R + 12, chord = [G, G + 7, G + 12];
        const B = (t, d, m, v = .8) => bass.push({t: b0 + t, d, m, v});
        const H = (t, d, n, v) => rhythm.push({t: b0 + t, d, n, v});
        const D = (t, p, v) => drums.push({t: b0 + t, p, v: v * (.9 + r() * .1)});

        if (endSong) {                                        // final hit, let it ring
          B(0, 3.8, R); H(0, 3.8, chord, .85); D(0, 'crash', 1); D(0, 'kick', 1);
          continue;
        }
        if (song.feel === 'drive') {
          for (let e = 0; e < 8; e++) B(e / 2, .45, e === 7 && b % 2 ? R + 12 : R, e % 2 ? .7 : .85);
          if (big) { H(0, 1.9, chord, .8); H(2, 1.9, chord, .75); } else for (let e = 0; e < 8; e++) H(e / 2, .3, chord, .5);
        } else if (song.feel === 'straight') {
          for (let q = 0; q < 4; q++) B(q, .9, R);
          B(3.5, .45, R + 12, .7);
          if (big) H(0, 3.8, chord, .75); else for (let q = 0; q < 4; q++) H(q, .8, chord, .6);
        } else if (song.feel === 'half') {
          B(0, 1.9, R); B(2, 1.4, R); B(3.5, .45, R + 7, .7);
          H(0, 3.8, chord, .75);
        } else if (song.feel === 'shuffle') {
          [0, 4, 7, 9, 10, 9, 7, 4].forEach((o, e) => B(e / 2, .45, R + o, e % 2 ? .65 : .8));
          for (let e = 0; e < 8; e++) H(e / 2, .4, [G, G + (e % 4 < 2 ? 7 : 9)], .55);
        } else {                                              // gallop
          for (let q = 0; q < 4; q++) {
            B(q, .45, R); B(q + .5, .2, R, .7); B(q + .75, .2, R, .7);
            H(q, .45, chord, .55); H(q + .5, .2, chord, .45); H(q + .75, .2, chord, .45);
          }
        }

        // drums: timekeeping, kick and snare, a crash on each new section, a fill before the next
        const cym = big ? 'ride' : 'hhc';
        const fill = last ? pick(FILLS) : null, fillAt = fill ? fill[0][0] : 4;
        if (b === 0 && sec.type !== 'I') D(0, 'crash', .9);
        if (song.feel === 'shuffle') for (let q = 0; q < fillAt; q++) { D(q, cym, .6); D(q + 2 / 3, cym, .4); }
        else if (song.feel === 'gallop') for (let q = 0; q < fillAt; q++) D(q, cym, .6);
        else for (let e = 0; e < fillAt * 2; e++) D(e / 2, cym, e % 2 ? .4 : .6);
        const kicks = song.feel === 'gallop' ? [0, .5, .75, 1, 1.5, 1.75, 2, 2.5, 2.75, 3, 3.5, 3.75]
          : song.feel === 'drive' ? [0, 2, 2.5] : song.feel === 'half' ? [0, 2.5] : [0, 2];
        const snares = song.feel === 'half' ? [2] : [1, 3];
        kicks.filter(t => t < fillAt).forEach(t => D(t, 'kick', .95));
        snares.filter(t => t < fillAt).forEach(t => D(t, 'snare', .9));
        if (fill) fill.forEach(([t, p]) => D(t, p, .85));
      }
    }

    // Shuffle: push every off-beat eighth late, onto the triplet
    if (blues) for (const e of [...lead, ...bass, ...rhythm]) if (e.t % 1 === .5) e.t += 1 / 6;
    const byT = (a, b) => a.t - b.t;
    [lead, bass, rhythm, drums].forEach(a => a.sort(byT));
    return {bpm: song.bpm, beats: total, sections, lead, bass, rhythm, drums, root};
  }

  return {compose};
})();
