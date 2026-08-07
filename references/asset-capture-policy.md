# Asset Capture Policy

Formal Assets are local, inspectable representations of the Work, not proof that a webpage was opened. Use `capture-plan.json` as an array of explicit capture jobs, then run `npm run capture:sources -- --issue <path>`.

## Allowed formal capture jobs

### Original image download

```json
{
  "id": "work-detail-01",
  "kind": "image-download",
  "file": "work-detail-01.jpg",
  "imageUrl": "https://publisher.example/media/detail.jpg",
  "sourcePage": "https://publisher.example/project"
}
```

The downloader rejects HTML, error pages, and non-image responses after decoding the file locally.

### Visible image crop

```json
{
  "id": "work-detail-02",
  "kind": "image-element",
  "file": "work-detail-02.png",
  "url": "https://studio.example/project",
  "selector": "figure.project-image img",
  "sourcePage": "https://studio.example/project"
}
```

The selector must resolve to a loaded `img`, `picture img`, `svg`, or `canvas`. The saved file is the selected visual element only, never the surrounding page.

### Direct video frame

```json
{
  "id": "film-frame-01",
  "kind": "video-frame",
  "file": "film-frame-01.png",
  "videoUrl": "https://publisher.example/trailer.mp4",
  "sourcePage": "https://publisher.example/film",
  "frameTimeSeconds": 18.5
}
```

The capture opens the media in a minimal local video surface, seeks to the stated timestamp, and saves only the decoded frame. It does not screenshot a hosting page, iframe, or player controls. If the video cannot be loaded and seeked, use an official still or do not make it a formal Asset.

## Source-page evidence

Use `kind: "page-evidence"` only for a source-page record. It writes to `evidence-pages/`, is listed as `page-evidence` in `capture-artifacts.json`, and is prohibited from `asset-manifest.json`.

Every successful capture records its local file, capture kind, source media URL, source page, and timestamp where applicable. Copy this data into the final manifest; `check:assets` verifies it against `capture-artifacts.json`.
