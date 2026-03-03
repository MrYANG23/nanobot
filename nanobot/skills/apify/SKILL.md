---
name: apify
description: "Web scraping, data extraction, and automation using Apify Python SDK. Scrape websites, social media, and build data pipelines."
metadata: {"nanobot":{"emoji":"🕷️","requires":{"bins":["python","pip"],"env":["APIFY_TOKEN"]},"install":[{"id":"pip","kind":"pip","package":"apify-client","label":"Install Apify Python SDK"}]}}
---

# Apify Skill

Use Apify Python SDK for web scraping, data extraction, and automation tasks.

## Setup

1. Token already configured: `APIFY_TOKEN`
2. Python SDK installed: `pip install apify-client`

## How to Use

Use the `apify` command or Python code to run scrapers.

### Example: Run Web Scraper

```python
from apify_client import ApifyClient

client = ApifyClient('apify_api_9g0nSpalnWvYHfyFVTAtd63a9Zacnu2Wo0P7')

# Run web scraper actor
actor_call = client.actor('apify/web-scraper').call(run_input={'url': 'https://example.com'})

# Get results
for item in client.dataset(actor_call['defaultDatasetId']).iterate_items():
    print(item)
```

### Example: Run via Shell Command

```bash
# Use Apify CLI or direct API
apify call apify/web-scraper --input '{"url":"https://example.com"}'
```

## Available Actors

### 🕷️ Universal Scrapers
- `apify/web-scraper` - Any website
- `apify/cheerio-scraper` - Fast static content
- `apify/puppeteer-scraper` - JavaScript-rendered pages

### 📸 Social Media
- `apify/instagram-scraper` - Instagram profiles/posts
- `apify/tiktok-scraper` - TikTok videos
- `apify/youtube-scraper` - YouTube channels/videos
- `apify/facebook-scraper` - Facebook pages
- `apify/twitter-scraper` - Twitter/X posts

### 🛒 E-commerce
- `apify/amazon-scraper` - Amazon products
- `apify/ebay-scraper` - eBay listings
- `apify/shopify-scraper` - Shopify stores

### 💼 Business Intelligence
- `apify/lead-generation` - Find business contacts
- `apify/competitor-analysis` - Monitor competitors
- `apify/google-maps-scraper` - Business listings

## Quick Start

1. Tell me what you want to scrape
2. I'll write Python code to run the appropriate Actor
3. Execute and return your data

## Environment Variables

Set in `.env`:
```
APIFY_TOKEN=apify_api_9g0nSpalnWvYHfyFVTAtd63a9Zacnu2Wo0P7
```