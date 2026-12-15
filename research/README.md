# Research: the daily Topic Radar

Open **dashboard.html** after a `/daily` run (rebuilt by `studio/tools/dashboard.py`).

| File | What | Written by |
| --- | --- | --- |
| `niche.json` | the niche, the YouTube search queries that define it, the 7-day window, your own handles (so they're skipped) | Claude on the first /daily |
| `watchlist.json` | inspiration creators per platform, scouted every day | you + the trend-scout |
| `idea_seeds.json` | seeds for the idea bank (objects of the niche, themes, calendar) | Claude on the first /daily |
| `data/<date>/youtube.json`, `tiktok.json`, `instagram.json` | the week's videos with views, likes, hashtags and an **outlier** score | `scout.py watchlist / search / instagram / enrich` |
| `data/<date>/topics.json` | videos clustered into topics: `{id, label, fit 0-10, score 0-100, why, angle, source, format_to_clone, video_ids[]}` | trend-scout |
| `data/<date>/report.md` | the day's top 3 picks and notes | trend-scout |
| `ideas.json`, `ideas.md` | the idea bank: what people search (YouTube + Google autocomplete), ask in comments, and calendar moments | `ideas.py` |
| `hashtags.json` | hashtags ranked by how the posts that used them performed, per platform | `hashtags.py` |

**Outlier** = a video's views ÷ the median views of that creator's last ~30 posts. 1× = their normal, 3×+ = breaking out. It shows *what* works regardless of channel size.

Sources are free: yt-dlp (YouTube, TikTok), a headless browser for Instagram's public reels tab (no login), YouTube/Google autocomplete. These sites change their pages now and then; if one source fails, the scout carries on with the others and says so.
