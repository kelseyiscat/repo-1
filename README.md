# S&P 500 Trend Tracker

A super simple React app for tracking the S&P 500 trend.

It stays lightweight by:
- using Vite + React only
- avoiding chart libraries
- drawing the trend line with plain SVG
- falling back to sample data if live data is unavailable

## What it shows

- latest close
- day move
- selected-range gain/loss
- selected-range high and low
- quick range filters: 1M, 3M, 6M, 1Y, All

## Data source

The app uses the public `SPY` ETF history endpoint from Pocket Portfolio as a simple proxy for the S&P 500:

`https://www.pocketportfolio.app/api/tickers/SPY/json`

If that request fails in the browser, the app automatically shows small built-in sample data instead.

## Run it locally

```bash
npm install
npm run dev
```

Then open the local Vite URL in your browser.

## Build

```bash
npm run build
```
