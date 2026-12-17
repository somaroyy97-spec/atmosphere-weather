<p align="center">
  <img src="./public/icon-192.png" alt="" width="84" height="84">
</p>

<h1 align="center">Atmosphere Weather</h1>

<p align="center">
  A liquid-glass weather dashboard built with React, TypeScript and Vite.<br>
  Explore the next 24 hours, compare seven days, and replay recent rain radar.
</p>

<p align="center">
  <a href="https://atmosphere-weather-rho.vercel.app"><strong>Open live app</strong></a> · <a href="#preview">Preview</a> · <a href="#run-locally">Run locally</a> · <a href="#how-it-works">How it works</a>
</p>

## Preview

![Desktop dashboard showing current weather, hourly conditions and the weekly outlook for Monterey](./docs/previews/desktop.jpg)

<p align="center">
  <img src="./docs/previews/phone.jpg" width="31%" alt="Phone dashboard with the hourly timeline">
  <img src="./docs/previews/forecast.jpg" width="31%" alt="Daily temperature chart, maximum wind, sunrise and sunset">
  <img src="./docs/previews/night.jpg" width="31%" alt="Kolkata at night in dark mode">
</p>

These are screenshots of the running app. The numbers reflect the moment of capture.

## Try it

- **Change location.** Press `/` or select the search icon. Choose a city or use the device location. Tap the star to save a favourite.
- **Explore a forecast.** Select an hour for details, or a day to compare temperature, rain probability and wind speed.
- **Replay radar.** Open Radar, press Play or scrub the timeline. Adjust the opacity to see the streets below.
- **Set up your dashboard.** Choose Customize to reorder and hide any of ten weather widgets. Settings controls units, clock format and appearance.
- **Preview the motion.** Open Settings → Preview weather effects to switch among sunshine, clouds, rain, thunder, snow, fog and night. The previews leave the live forecast unchanged.
- **Install the PWA.** Open the production site in a supported browser and use Install app or Add to Home Screen. After the first successful visit, the app can reopen with timestamped forecasts when offline. Radar and fresh forecasts require a connection.

## Run locally

Use Node.js 24 and npm. No API key is required for the included personal-use configuration.

```sh
git clone https://github.com/somaroyy97-spec/atmosphere-weather.git
cd atmosphere-weather
npm ci
npm run dev
```

Build before running the tests. The asset checks inspect the production output.

```sh
npm run build
npm test
npm run preview
```

The service worker is registered in the production build. Test installation and offline launch on localhost or HTTPS. The Vercel configuration builds the app, runs the tests, and serves the static files in `dist/`.

## How it works

| Area | Implementation |
| --- | --- |
| Interface | React and TypeScript, CSS Grid, local DM Sans fonts, Lucide icons and WebP illustrations |
| Forecast | Open-Meteo weather codes, city-local dates, hourly charts and seven-day temperature ranges |
| Motion | Weather codes choose the scene. Wind direction and speed change the angle of precipitation. Offscreen effects pause, and reduced motion and data saver preferences are respected. |
| Maps | Leaflet loads on demand. RainViewer supplies radar frames over OpenStreetMap. Blank areas can indicate missing coverage. |
| Offline use | A revisioned service worker caches the app shell. Local storage holds the most recent successful forecasts and user choices. |
| Tests | Node's test runner checks conversions, time formatting, forecast validation, scene selection, accessible motion preferences, icons and offline caching. |

### Project map

| Path | Responsibility |
| --- | --- |
| [src/main.tsx](src/main.tsx) | Navigation, settings, installation and recovery |
| [src/weather.ts](src/weather.ts) | Data types, validation and conversions |
| [src/locations.tsx](src/locations.tsx) | City search, GPS, favourites and data refresh |
| [src/conditions.tsx](src/conditions.tsx) | Dashboard, daily charts and hourly details |
| [src/Atmospherics.tsx](src/Atmospherics.tsx) and [src/scene.ts](src/scene.ts) | Scene selection, precipitation and animation lifecycle |
| [src/widgets.tsx](src/widgets.tsx) | Highlight widgets, graphics and layout editor |
| [src/Radar.tsx](src/Radar.tsx) | Map layers, timestamps and playback |
| [cache.mjs](cache.mjs) | Production service worker generation |
| [tests](tests) | Forecast, offline asset and motion tests |

### Privacy and data sources

The default city is Monterey, California. GPS runs only on request. Coordinates are rounded to two decimal places before weather lookups. City queries go to the geocoding provider. Map services receive tile requests for the area on screen. Settings → Data & privacy lets you clear local choices and readings.

Weather and geocoding are provided by [Open-Meteo](https://open-meteo.com/) and [GeoNames](https://www.geonames.org/). Air quality uses [CAMS via Open-Meteo](https://open-meteo.com/en/docs/air-quality-api) and the US AQI scale. Displayed measurements are rounded and converted to the selected units. Weather data attribution follows [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Radar imagery comes from [RainViewer](https://www.rainviewer.com/api.html). Map data is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Review provider terms, request limits and the [map tile usage policy](https://operations.osmfoundation.org/policies/tiles/) before commercial or high-volume use.

The bundled snapshots are dated fallback data for suggested cities. To refresh them before a build, run `node seed.mjs` on a machine with curl and review the changes.
