# Sophie's Christmas gift

A phone-first story site (Instagram Stories style, retro 8/16-bit look) that gives Sophie her Madrid trip.
Static files only: no build step, no backend.

## Filling it in

Everything Sophie sees comes from **`content.json`**. Edit, save, reload.

- An empty text `""` shows its key on screen in pink, e.g. `[HEY_1]`, so you can see what's missing.
- Lines play one per tap. Add `HEY_4`, `OTT_2`, `APART_3` … to add lines, or delete a key to drop a line.
- `\n` makes a line break. Emojis work.
- Gifts, cities and quiz are lists that mirror the tables in the spec. While empty they show as
  `[GIFT_1_ASK]`, `[CITY_2_ASK]`, `[QUIZ_3_OPTION_2]` and so on.
- `rightOption` is the number of the right quiz answer (1 = first). 3 or 4 options each.
- Which song plays on which screen, the volume, the record-stop on screen 4 and the delay after the fanfare all live in `audio.screens`. Missing MP3s play chiptune placeholders. `audio.finalLapSpeed` sets the final-lap speed-up.

Keys added beyond the spec's table (all shown as placeholders until filled):

| Key | Where |
|---|---|
| `CAL_WEEKDAYS` | Calendar header: 7 short weekday names, Monday first, separated by spaces |
| `CAL_MONTH_02`, `CAL_MONTH_03` | Calendar month headings |
| `MAP_CPH`, `MAP_PARIS`, `MAP_AMS`, `MAP_MAD` | City labels on the flight map (each appears when Santa arrives) |
| `VOUCHER_SAVE_HINT`, `BTN_DOWNLOAD` | Only shown if the share sheet fails |

See what is still missing:

```bash
node tools/check-content.mjs
```

## Assets

| File | Notes |
|---|---|
| (built in) | Chill start, until the record scratch (screens 2–4): Silent Night on a soft flute with harp, made in code. To use an MP3 instead, set `audio.songs.intro` to its path |
| `assets/audio/party.mp3` | From the explosion until Santa appears (screens 5–7): All I Want For Christmas Is You, from 0:57. Change `"start": 57` in `audio.songs.party` to move it |
| (built in) | Game music (screens 8–13, kicks in when Santa lands): the chiptune, speeds up on the final gift and last leg. Set `audio.songs.game` to an MP3 path to replace it |
| `assets/audio/celebrate.mp3` | From the Madrid reveal to the end (screens 14–18): Do They Know It's Christmas, from 1:10. Change `"start": 70` in `audio.songs.celebrate` to move it |
| `assets/items/charger.png`, `gift2.png` | Apple charger (EU plug) with cable, and necklace product photos. Gift 3 (to-do list) is drawn in code. Shown with a light pixel filter |
| `assets/madrid/*.jpg` | Seven Madrid photos, listed in `hotel.photos`: NUMA Madrid Luna (numastays.com), La Cabra Madrid (lacabra.com), and three from Wikimedia Commons by Javier Perez Montes, CC BY-SA 4.0: Embarcadero del Retiro, Rastro Plaza de Cascorro, Templo de Debod; plus Reina Sofía (Fred Romero, CC BY 2.0) and the Círculo de Bellas Artes rooftop (RaquelCBA, CC BY-SA 4.0), both Wikimedia Commons |
| `assets/voucher/background.jpg` | Optional. Set `voucher.background` to `"generated"` to keep the built-in pixel background |

Sound effects are synthesised in code (chiptune), so there are no SFX files.
Fonts: Press Start 2P (headings) and Pixelify Sans (text), loaded from Google Fonts; both cover ä, ö, ü, ß.

## Voucher layout

`content.json → voucher`: positions and sizes are in pixels on the 1080 × 1920 image.
`{DATES}` in `VOUCHER_BODY` becomes e.g. `12.02.–21.02.2027`.

## Testing

```bash
python3 tools/serve.py
```

Opens on http://127.0.0.1:8642. For the iPhone on the same Wi-Fi: `python3 tools/serve.py 8642 0.0.0.0`, then open `http://<your-mac-ip>:8642`.
The share sheet only works over HTTPS, so test sending on the deployed site.

Debug links:

- `?screen=N` jumps to screen N (after the start tap); add `&step=K` for line K (0 = first) and `&go` to skip the start tap (no sound until you tap)
- `?reset` clears saved progress
- On localhost a plain reload always starts from the beginning; add `?resume` to test resuming. The deployed site always resumes
- In the browser console: `__app.goTo(n)`

## Weather data

`data/madrid-climate.json` holds Madrid's daily climate averages for 1995–2024 (Open-Meteo historical API).
It is fetched once at build time, never from Sophie's phone. To refresh it: `node tools/build-weather.mjs`.

## Deploying

Netlify: drag this folder onto https://app.netlify.com/drop, then in *Site configuration → Change site name* pick
something hard to guess (e.g. `xmas-c6d04daa7b`). Vercel works too (`vercel.json` is included).

Privacy: `robots.txt` blocks everything, every page sends `noindex`, and `_headers` / `vercel.json` add the same as HTTP headers.

## Before the 24th

- Real iPhone, Safari, with the ringer switch on and off
- Open the link from WhatsApp, the way Sophie will
- Send the voucher to yourself through the share sheet

Progress is saved per phone, so your own test runs don't affect where Sophie starts.

To-do list photo (`assets/items/todo.png`): "List-372766" from Wikimedia Commons, CC0 (Pixabay).
