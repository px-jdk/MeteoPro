# MeteoPro

Meteorologický dashboard: porovnání modelů (ECMWF, ICON-D2, ICON-EU, GFS, ARPEGE, AROME) z Open-Meteo a srážkový radar RainViewer.

Čistě statická SPA (React + TanStack Router, Vite). Data se stahují přímo v prohlížeči z veřejných API, žádný backend ani API klíče.

## Lokálně

```powershell
npm install
npm run dev
```

## Nasazení

Push do větve `main` spustí `.github/workflows/deploy.yml`, který aplikaci sestaví a nasadí na GitHub Pages (`https://<uživatel>.github.io/<repo>/`).
V repozitáři musí být v **Settings → Pages → Source** zvolené **GitHub Actions**.

Ruční statický build pro podcestu:

```powershell
$env:BASE_PATH = "/MeteoPro/"; npm run build   # výstup v dist/client
```
