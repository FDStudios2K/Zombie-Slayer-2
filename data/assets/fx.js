// Dateien des GFX-Bereichs (nur hier austauschen). tiles = Spalten/Zeilen des Atlas.
export const FX_ASSETS = {
  noise:   { url: './assets/tex/fx_noise.png',    wrap: true, mip: true },  // R,G fbm · B blaues Rauschen · A große Flecken (Pfützen)
  cookie:  { url: './assets/tex/fx_cookie.jpg',   srgb: true },             // Lampenmuster
  decals:  { url: './assets/tex/fx_decals.webp',  mip: true, tiles: 4 },    // RGB Farbe/Detail · A Dicke
  sprites: { url: './assets/tex/fx_sprites.webp', mip: true, tiles: 4 },
  smoke:   { url: './assets/tex/fx_smoke.webp',   mip: true, tiles: 4 },    // G Licht oben · B Licht links · A Dichte
  explo:   { url: './assets/tex/fx_explo.webp',   tiles: 8 },               // dazu R Temperatur
  flame:   { url: './assets/tex/fx_flame.webp',   tiles: 8 },
  screen:  { url: './assets/tex/fx_screen.webp' },                          // Blut am Bildrand
};
export default FX_ASSETS;
