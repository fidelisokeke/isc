# Web Crawler API

A REST API that crawls websites and pulls out useful data  titles, links, images, scripts, and more. Built with NestJS, BullMQ, and Redis. Supports two crawling modes: a fast lightweight mode for simple pages, and a full headless Chrome mode for JavaScript-heavy sites.

---

## What it does

You send it a URL. It crawls the page in the background and gives you back structured data. You can check the status of any job at any time, and cancel it if you change your mind.

It's async  meaning you submit a job and get a job ID back immediately. The crawling happens behind the scenes. This means you're never sitting there waiting for a slow website to respond.

---

## How to run the app

Follow these steps in order:

**Step 1 — Install dependencies**
```bash
npm install
```

**Step 2 — Create your `.env` file**

The repo doesn't include one because it can contain secrets. Create a file called `.env` in the project root with this content:

```env
PORT=3002
REDIS_HOST=localhost
REDIS_PORT=6379
PROXY_LIST=
MAX_CONCURRENT=2
MIN_TIME_MS=1000
```

Leave `PROXY_LIST` empty for now. See the [Adding proxies](#adding-proxies) section if you need it.

**Step 3 — Start Redis**

Make sure [Docker Desktop](https://www.docker.com/products/docker-desktop/) is installed and running, then:

```bash
docker compose up -d
```

Verify it started:
```bash
docker ps
# you should see crawler-redis in the list with status "Up"
```

**Step 4 — Start the app**

```bash
npm run start:dev
```

You'll see:
```
Application is running on: http://localhost:3002
Swagger docs available at: http://localhost:3002/api
```

Keep this terminal open — it shows live logs as jobs are picked up and processed.

---

## Testing it

The easiest way to test is through the **Swagger UI**. Rather than writing curl commands every time you want to test an endpoint, Swagger gives you a visual interface in the browser where you can fill in fields and click Execute. It was deliberately added to the project for this reason.

Open your browser and go to:

```
http://localhost:3002/api
```

You'll see all three endpoints listed. Here's how to use each one:

---

### Submit a crawl job — `POST /crawl`

1. Click **POST /crawl** to expand it
2. Click **"Try it out"**
3. Edit the request body with the URL and mode you want:

```json
{
  "url": "https://example.com",
  "mode": "simple"
}
```

4. Click **Execute**
5. You'll get back a job ID:

```json
{
  "jobId": "1"
}
```

Hold onto that job ID — you'll use it to check the result.

---

### Check the result — `GET /status/{id}`

1. Click **GET /status/{id}**
2. Click **"Try it out"**
3. Type your job ID in the `id` field
4. Click **Execute**

You'll get back the full result when it's done:

```json
{
  "jobId": "1",
  "url": "https://example.com",
  "status": "completed",
  "result": {
    "url": "https://example.com",
    "title": "Example Domain",
    "metaDescription": "",
    "favicon": "https://example.com/favicon.ico",
    "scripts": [],
    "stylesheets": [],
    "images": [],
    "crawledAt": "2026-07-06T18:05:19.680Z",
    "crawledWith": "axios",
    "proxy": "none",
    "userAgent": "Mozilla/5.0 ..."
  },
  "error": null,
  "createdAt": "2026-07-06T18:05:13.548Z",
  "processedAt": "2026-07-06T18:05:13.553Z",
  "finishedAt": "2026-07-06T18:05:19.866Z"
}
```

The `status` field will be one of: `waiting`, `active`, `completed`, or `failed`.

---

### Cancel a job — `DELETE /cancel/{id}`

If you submitted a job and want to stop it before it runs:

1. Click **DELETE /cancel/{id}**
2. Click **"Try it out"**
3. Enter the job ID
4. Click **Execute**

Note: you can only cancel jobs that are still waiting in the queue. If the job is already being processed, it's too late to cancel.

---

## Testing with curl

If you prefer the terminal over Swagger, here's how to test all three endpoints:

**Step 1 — Submit a crawl job:**
```bash
curl -X POST http://localhost:3002/crawl \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com", "mode": "simple"}'
```

You'll get back:
```json
{ "jobId": "1" }
```

**Step 2 — Use that job ID to check the result:**
```bash
curl http://localhost:3002/status/1
```

You'll get back the full crawl result:
```json
{
  "jobId": "1",
  "url": "https://example.com",
  "status": "completed",
  "result": {
    "url": "https://example.com",
    "title": "Example Domain",
    "crawledWith": "axios",
    "proxy": "none"
  },
  "error": null,
  "createdAt": "2026-07-06T18:05:13.548Z",
  "finishedAt": "2026-07-06T18:05:19.866Z"
}
```

**Step 3 — To cancel a job that hasn't run yet:**
```bash
curl -X DELETE http://localhost:3002/cancel/1
```

To use `browser` mode instead, just change the `mode` field in Step 1:
```bash
curl -X POST http://localhost:3002/crawl \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com", "mode": "browser"}'
```

---

## The two crawling modes

This is the main thing to understand about how the crawler works.

### `simple` mode

Uses **Axios** (HTTP request library) and **Cheerio** (HTML parser) — .

- Downloads the raw HTML the server sends back
- Does **not** run JavaScript
- Fast — usually completes in under 2 seconds
- Good for: static websites, blogs, news sites, documentation pages

```json
{
  "url": "https://example.com",
  "mode": "simple"
}
```

### `browser` mode

Uses **Puppeteer**, which launches a real headless Chrome browser behind the scenes.

- Opens the page exactly like a normal browser would
- Runs all JavaScript, waits for dynamic content to load
- Rotates through realistic user agents (Chrome, Firefox, Safari, Edge) to avoid bot detection
- Slower — typically 5–10 seconds depending on the site
- Good for: React/Vue/Angular apps, anything that loads content via JavaScript

```json
{
  "url": "https://example.com",
  "mode": "browser"
}
```

### How to choose

Ask yourself: if you right-clicked the page and hit **"View Page Source"**, would the content you want already be there? If yes, `simple` is fine. If the page looks mostly empty in View Source, you need `browser`.

A real example from testing this app — crawling `https://google.com`:

| | simple | browser |
|---|---|---|
| Scripts found | 0 | 8 |
| Time taken | ~1.4 seconds | ~6 seconds |

Google builds its page entirely with JavaScript, so `simple` mode misses almost everything.

---

## What the result fields mean

| Field | What it is |
|---|---|
| `title` | The page's `<title>` tag |
| `metaDescription` | The `<meta name="description">` tag — often used for SEO previews |
| `favicon` | The site's icon (the little image in browser tabs) |
| `scripts` | All external JavaScript files the page loads |
| `stylesheets` | All CSS files |
| `images` | All `<img>` tags found on the page |
| `crawledAt` | Timestamp of when the crawl finished |
| `crawledWith` | Either `"axios"` or `"puppeteer"` — which engine ran |
| `proxy` | Which proxy was used, or `"none"` if running on your real IP |
| `userAgent` | The browser identity string that was sent with the request |
| `createdAt` | When the job entered the queue |
| `processedAt` | When the worker started processing it |
| `finishedAt` | When it fully completed |

---

## Adding proxies

By default the crawler uses your real IP address. If you're crawling sites that block bots, or you want to rotate IPs, you can add proxies.

Open the `.env` file in the project root and fill in `PROXY_LIST`:

```env
PROXY_LIST=http://user:pass@proxy1.com:8080,http://user:pass@proxy2.com:8080
```

Multiple proxies are comma-separated. The crawler automatically rotates through them — job 1 uses proxy 1, job 2 uses proxy 2, and so on. When it runs out it starts from the beginning again.

You can also tune how aggressively the browser crawler runs:

```env
# How many Puppeteer browsers can run at the same time
MAX_CONCURRENT=2

# Minimum milliseconds between each new request
MIN_TIME_MS=1000
```

These prevent you from hammering a proxy provider or getting rate-limited by a target site.

Restart the app after any `.env` change for it to take effect.

---

## Running the tests

```bash
# Run all tests once
npm test

# Run tests and watch for file changes
npm run test:watch

# Run tests and show coverage report
npm run test:coverage
```

---

## Project structure

```
src/
├── crawler/
│   ├── crawler.controller.ts       # The three API endpoints (POST, GET, DELETE)
│   ├── crawler.service.ts          # Queue management and job status logic
│   ├── crawler.processor.ts        # Worker that picks up jobs from the queue
│   ├── puppeteer-crawler.service.ts # Headless Chrome crawling logic
│   └── dto/
│       └── crawl-request.dto.ts    # Defines what POST /crawl accepts
├── proxy/
│   └── proxy.service.ts            # Proxy rotation and user agent rotation
├── queue/
│   └── queue.module.ts             # BullMQ queue setup
├── app.module.ts                   # Root module, wires everything together
└── main.ts                         # App entry point, starts the server
```

---

## Environment variables

All configuration lives in the `.env` file:

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `3002` | Port the API listens on |
| `REDIS_HOST` | `localhost` | Where Redis is running |
| `REDIS_PORT` | `6379` | Redis port |
| `PROXY_LIST` | _(empty)_ | Comma-separated proxy URLs |
| `MAX_CONCURRENT` | `2` | Max parallel Puppeteer browsers |
| `MIN_TIME_MS` | `1000` | Min delay between browser requests (ms) |
