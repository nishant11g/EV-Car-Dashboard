# Ishmin EV cockpit templates

Five cockpit designs for a 1280 × 480 (7.9") non-touch display, each with dark and light mode.
All of them show the same information. An outside controller (steering buttons, rotary knob or the vehicle ECU) drives them through your app.

| # | Template   | File               | Template id (`switchTo`) |
|---|------------|--------------------|--------------------------|
| 1 | Lime Pulse | `1-lime-pulse.html`| `Main`                   |
| 2 | Horizon    | `2-horizon.html`   | `Horizon`                |
| 3 | Glass      | `3-glass.html`     | `Glass`                  |
| 4 | Sprint     | `4-sprint.html`    | `Sprint`                 |
| 5 | Rangoli    | `5-rangoli.html`   | `Rangoli`                |

## What's in this zip

```
webview/          <- copy this folder into your Android app (the templates)
  1-lime-pulse.html … 5-rangoli.html   one template per file
  cockpit-all.html  all five in one page, switch with Cockpit.setTemplate('Sprint')
  cockpit-runtime.js  draws the screen and handles Cockpit.set(...)
  fonts/            fonts bundled for offline use (SIL Open Font License, see fonts/LICENSES.txt)
android/CockpitView.kt   ready-made Kotlin WebView wrapper
png/standard, png/nav-split, png/nav-full   preview images, 1280×480, dark and light
design-source/    the original design files (for re-editing in the design canvas)
```

Everything works **offline**: no internet, no CDN, no external libraries.

## Add to your Android app (about 5 minutes)

1. Copy the `webview` folder to `app/src/main/assets/cockpit/`.
2. Copy `android/CockpitView.kt` into your source folder and change the `package` line to match your package.
3. Show it:

```kotlin
val cockpit = CockpitView(this)
setContentView(cockpit)

// Option A: one template
cockpit.load(CockpitView.Template.LIME_PULSE)

// Option B: all five, so the driver can change theme instantly
cockpit.loadAll(start = CockpitView.Template.GLASS)
cockpit.switchTo(CockpitView.Template.SPRINT)

// Send live vehicle data whenever it changes (only the keys that changed)
cockpit.update(mapOf("gear" to "D", "speed" to 48, "battery" to 70))
cockpit.update(mapOf("indicator" to "Left"))
cockpit.update(mapOf("dark" to false))          // dark / light switch
cockpit.update(mapOf("console" to "Energy"))    // centre console page from the controller
cockpit.update(mapOf("layout" to "Nav full"))   // navigation: "Standard" | "Nav split" | "Nav full"
```

The screen scales automatically to any display size and keeps the 1280 × 480 shape (black bars fill any space left over).

## Values you can send

| Key         | Type / values                              | What it controls                                   |
|-------------|--------------------------------------------|----------------------------------------------------|
| `dark`      | `true` / `false`                           | Dark or light theme                                |
| `console`   | `"Battery"`, `"Energy"`, `"Media"`         | Centre console page (set by the outside controller)|
| `gear`      | `"P"`, `"N"`, `"D"`, `"R"`                 | Gear display; P also lights the parking-brake lamp |
| `speed`     | 0 – 120                                    | Speed in km/h                                      |
| `battery`   | 0 – 100                                    | State of charge %; below 20 turns red and lights the low-charge lamp |
| `belt`      | `true` = fastened                          | Seatbelt warning lamp                              |
| `indicator` | `"Off"`, `"Left"`, `"Right"`, `"Hazard"`   | Turn indicators                                    |
| `highBeam`  | `true` / `false`                           | High-beam lamp (blue)                              |
| `layout`    | `"Standard"`, `"Nav split"`, `"Nav full"` | Standard cockpit; map in the centre with SoC on the left and SoH on the right; or full-screen map with a numbers-and-symbols bottom bar |
| `bulbCheck` | `true` / `false`                           | Lights every tell-tale at once (start-up check). **Set `false` in production.** |

From JavaScript directly (any WebView or browser): `Cockpit.set({gear:'D', speed:48})`, `Cockpit.get()`,
or `window.postMessage({cockpit:{speed:48}}, '*')`.

## Values that are still sample figures

These are fixed in the templates for now and should be wired to real CAN/BMS data before production:
time (4:30 PM), outside temperature (20°C), SoH (96%), pack temperature (31°C), Avg Wh/km (92), Trip (42.6 km), ODO (1,248 km), motor temperature gauge, and the Energy/Media pages.
Range is estimated as battery % × 1.41 km, voltage as 320 + battery × 0.5 V, and kWh left assumes a 14 kWh pack.
Tell us which signals you have and these can be turned into live values like `speed`.

## Indicators blinking

The templates draw an indicator as on or off. To blink it, toggle `indicator` from the app on the vehicle's flasher timing
(e.g. every 400 ms between `"Left"` and `"Off"`), so the lamp stays in sync with the real flasher and its tick sound.

## Navigation layouts and Google Maps

The map in the `Nav split` and `Nav full` layouts is a drawn placeholder showing where the map, turn card, speed limit and ETA go.
To show live Google Maps, place your Android `MapView` (Google Maps SDK for Android or Navigation SDK) behind the WebView
in the map area, and make that area of the template transparent. The map area is:

| Layout     | Map area on the 1280 × 480 screen                       |
|------------|----------------------------------------------------------|
| Nav split  | centre card, between the left and right cards, below the top bar (406 px tall) |
| Nav full   | full width below the top bar, 312 px tall, above the bottom bar |

The turn instruction, distance, speed limit and ETA shown on the map are sample values; feed them from the navigation SDK.
Google Maps needs its own API key and must show Google's logo and attribution on the map.
