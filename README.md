# Faculty Admin Panel

> Note: This frontend was written with AI.

## Proxy

`proxy.conf.json` forwards `/api/*` from `http://localhost:4200` to `http://localhost:5057`:

```json
{
  "/api": {
    "target": "http://localhost:5057",
    "secure": false,
    "changeOrigin": true,
    "pathRewrite": {
      "^/api": ""
    }
  }
}
```

## Commands

```bash
# Install dependencies
npm install

# Start Angular dev server with /api proxy on http://localhost:4200
npm start

# Production build
npm run build

# Unit tests
npm test
```
