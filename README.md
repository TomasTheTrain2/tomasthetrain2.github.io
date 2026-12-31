# Tomás Rodriguez — Portfolio

Live at **https://tomasthetrain2.github.io**

A plain HTML/CSS/JavaScript site with no frameworks and no build step. GitHub Pages serves it as is.
All the words, pictures and arrangements live in small **content files** in `content/`.
You add and arrange work by editing those files, or by using the local admin tool.
You never need to touch the HTML or JavaScript.

---

## Contents

1. [How the site is organised](#1-how-the-site-is-organised)
2. [Preview the site on your computer](#2-preview-the-site-on-your-computer)
3. [The admin tool](#3-the-admin-tool)
4. [Photos and artwork (Visual Art)](#4-photos-and-artwork-visual-art)
   - [Add a photograph](#add-a-photograph)
   - [Remove or hide a photograph](#remove-or-hide-a-photograph)
   - [Reorder photographs](#reorder-photographs)
   - [Replace a photograph](#replace-a-photograph)
   - [Change image sizes and layouts](#change-image-sizes-and-layouts)
   - [Create a new gallery or collection](#create-a-new-gallery-or-collection)
   - [Every option for an image](#every-option-for-an-image)
5. [Animation & VFX projects and films](#5-animation--vfx-projects-and-films)
   - [Add an animation or VFX project](#add-an-animation-or-vfx-project)
   - [Add a film](#add-a-film)
   - [Embed a Vimeo or YouTube video](#embed-a-vimeo-or-youtube-video)
   - [Project pages: shots, breakdowns, before/after, credits](#project-pages-shots-breakdowns-beforeafter-credits)
   - [Update your demo reel](#update-your-demo-reel)
   - [Change which projects are on the homepage](#change-which-projects-are-on-the-homepage)
6. [Research](#6-research)
7. [Writing](#7-writing)
8. [About page and résumé](#8-about-page-and-résumé)
9. [Publish your changes](#9-publish-your-changes)
10. [Troubleshooting](#10-troubleshooting)

---

## 1. How the site is organised

```
.
├── index.html            3D & VFX (the homepage)
├── animation-2d.html     2D Animation
├── films.html            Films
├── research.html         Research
├── about.html            About
├── project.html          One page for any film or animation project
│                         (project.html?id=rot shows ROT, etc.)
├── visual-art.html       Visual Art — archived: no longer in the main nav,
│                         but the page, assets and content file still work
├── writing.html          Writing — archived, same as above
│
├── content/              ← EVERYTHING YOU EDIT LIVES HERE
│   ├── site.json         your name, email, résumé file, social links
│   ├── animation.json    homepage: demo reel + which projects to feature
│   ├── animation-2d.json 2D Animation page: which projects + visual development
│   ├── projects.json     every film / animation / VFX project (one list)
│   ├── films.json        which projects appear on the Films page, in order
│   ├── visual-art.json   collections, galleries and layouts (archived page)
│   ├── research.json     papers and technical work
│   ├── writing.json      writing pieces (archived page)
│   ├── about.json        bio, photo, education, tools
│   └── media.json        made automatically (image sizes) — don't edit
│
├── assets/               ← ALL MEDIA FILES
│   ├── animation/<project>/    stills, breakdowns, sculpts for a project
│   ├── films/<film>/           posters and production stills
│   ├── visual-art/<collection>/photography, painting, drawing, …
│   ├── research/<paper>/       paper PDFs and figures
│   ├── writing/                writing PDFs
│   ├── about/                  your portrait
│   ├── resume/resume.pdf       your résumé
│   └── resized/                web-sized copies (made automatically)
│
├── css/style.css         all styling (colours are the variables at the top)
├── js/main.js            reads content/ and builds each page
├── tools/prepare-images.js   makes the web-sized copies of images
└── admin/                local admin tool (never runs on the live site)
```

**About the JSON files.** JSON is a simple text format. The rules that trip people up:

- Text goes in `"double quotes"`.
- Items in a list or object are separated by commas, **but there's no comma after the last one**.
- `[ ]` is a list and `{ }` is a group of settings.

The admin tool's **Edit content files** tab checks your JSON before saving, so a typo can never break the live site.

**Paths.** Inside a collection or project, you can usually write just a file name, like `"zion.jpg"`.
It's looked up in that collection's or project's `folder`.
A full path starting with `assets/` always works too.

---

## 2. Preview the site on your computer

You need [Node.js](https://nodejs.org) (you already have it). In Terminal:

```
cd ~/art-portfolio
node admin/server.js
```

Then open **http://localhost:3000**. That's the website exactly as visitors will see it.
**http://localhost:3000/admin/** is the admin tool.
Press `Ctrl+C` in Terminal to stop.

> Opening `index.html` by double-clicking won't work. Browsers block pages opened that way from reading the `content/` files.
> Always preview through the server, or with `python3 -m http.server` run from the project folder.

---

## 3. The admin tool

`node admin/server.js` → **http://localhost:3000/admin/**

| Tab | What it does |
| --- | --- |
| **Arrange Visual Art** | A visual editor for every collection. You can:<br>• drag order with the ← → buttons<br>• move images between rows (↑ ↓), or put one on its own row (⤓)<br>• set width %, crop and focus point<br>• hide or remove images, and add titles and captions<br>• switch a section between Rows / Masonry / Grid / Stack<br>• upload new images straight into the collection<br>• add images that are already in the folder but not yet shown<br>Press **Save** and the preview underneath updates. |
| **Add files** | Puts any file (project stills, PDFs, a portrait) into the right `assets/` folder, makes web-sized copies of images, and tells you the path to use. There's a tick-box for replacing your résumé. |
| **Edit content files** | Edit any `content/*.json` file directly. It's checked before saving. |
| **Publish** | Shows what changed, then commits and pushes it to GitHub (see [§9](#9-publish-your-changes)). |

Removing an image in the admin only takes it out of the gallery. **The file itself is never deleted.**

---

## 4. Photos and artwork (Visual Art)

Everything on the Visual Art page comes from `content/visual-art.json`. Here's a shortened example:

```json
{
  "defaultCollection": "drawing",
  "collections": [
    {
      "id": "photography",
      "title": "Photography",
      "folder": "assets/visual-art/photography/",
      "description": "",
      "sections": [
        {
          "layout": "masonry",
          "columns": 3,
          "images": [
            { "file": "000037220021.jpeg", "title": "Zion Valley at Sunrise" },
            { "file": "000037220030.jpeg", "title": "Bryce Canyon" }
          ]
        }
      ]
    }
  ]
}
```

- **collections** are the tabs across the top of the Visual Art page, in this order.
  Each tab has its own link, for example `visual-art.html#photography`.
- **sections** are blocks inside a collection. Each one can have its own layout, heading and description.
  Use them to group photos into series ("Utah, 2025", "Film photography"…).
- **defaultCollection** is the tab that opens first.

### Add a photograph

1. Copy the photo into the collection's folder, for example `assets/visual-art/photography/`.
2. Add its file name to a section in `content/visual-art.json`. In the simplest case it's just the file name in quotes:

   ```json
   "images": [
     "my-new-photo.jpg",
     { "file": "000037220021.jpeg", "title": "Zion Valley at Sunrise" }
   ]
   ```

3. Optional, but recommended: run `node tools/prepare-images.js` to make the fast-loading web copies.
   **Publish** does this for you automatically, so you can skip it if you're about to publish.

Or do all of it in the admin tool: **Arrange Visual Art** → **Upload images to this collection** → **Save**.

### Remove or hide a photograph

- **Hide it, but keep it in the file for later:** add `"hidden": true`.

  ```json
  { "file": "000037240035.jpeg", "hidden": true }
  ```

- **Remove it from the page:** delete its line from the section. The file can stay in the folder.

> Three photos that had been removed from the old site are already in the Photography collection with `"hidden": true`: `000037240035.jpeg`, `photos-from-bryce00086413.jpg` and `photos-from-redwoods00086412.jpg`.
> Delete `"hidden": true` to bring one back.

### Reorder photographs

The order in the file is the order on the page, read left to right and then top to bottom. Move lines up or down, or use the ← → buttons in the admin tool.

### Replace a photograph

Save the new picture over the old file **with exactly the same file name**, then publish.
The web-sized copies are remade automatically, because the tool notices the picture has changed.

### Change image sizes and layouts

Every section has a **layout**:

| Layout | Looks like | Good for |
| --- | --- | --- |
| `"masonry"` | Columns of images at their natural proportions, no cropping. This is the default and matches the original site. Add `"columns": 2/3/4`. | Large sets with mixed portrait and landscape images |
| `"rows"` | You decide exactly what goes on each row | Curated, intentional arrangements |
| `"grid"` | Even tiles, optionally all cropped to one shape (`"aspect": "1:1"`). Images can `"span": 2` columns. | Series, contact-sheet looks |
| `"stack"` | One image under another, centred. `"maxWidth": 900` limits the width. | Large single images, sequences |

#### Rows: the curated layout

Each row is a list inside `"rows"`. **Without widths, images in a row share the same height and keep their full, uncropped proportions.**

```json
{
  "layout": "rows",
  "rows": [
    ["zion-sunrise.jpg"],

    ["bryce-1.jpg", "bryce-2.jpg"],

    [
      { "file": "dunes.jpg", "width": 65 },
      { "file": "hot-chocolate.jpg", "width": 35 }
    ],

    ["a.jpg", "b.jpg", "c.jpg"]
  ]
}
```

That makes, from top to bottom:

1. One full-width photograph. Very tall images are automatically kept within the screen height.
2. Two photographs side by side, sized so they line up at the same height.
3. Two photographs at exactly 65% and 35% of the width. They keep their own heights unless you crop them (see below).
4. Three photographs side by side.

Extra options for a whole row: use `{ "items": [...], ... }` instead of a plain list.

```json
{ "items": ["a.jpg", "b.jpg"], "align": "center", "width": 70, "mobile": "keep" }
```

- `"align"`: `"top"` (default), `"center"` or `"bottom"`. This matters when explicit widths give images different heights.
- `"width"`: makes the whole row narrower (a percentage of the page) and centres it.
- `"mobile": "keep"`: keeps the row side by side on phones. Normally rows stack into one column on phones.

**Making a 65/35 pair the same height:** crop one or both, for example:

```json
[
  { "file": "dunes.jpg", "width": 65, "crop": "3:2" },
  { "file": "portrait.jpg", "width": 35, "crop": "3:4", "position": "center top" }
]
```

#### Featuring an image

- In **rows**: give it a row of its own.
- In **masonry**: add `"size": "full"` and it breaks out as a full-width image between the columns.
- In **grid**: add `"span": 2` (or 3).

#### Phones and tablets

Rows collapse to one image per line on phones. Masonry drops to 2 columns, and grids to 1 or 2 columns. You don't need to do anything for this.

### Create a new gallery or collection

**A new section inside a collection** (for example a photo series): add another object to `"sections"`:

```json
{
  "title": "Utah, 2025",
  "description": "Shot on 35mm film.",
  "layout": "rows",
  "rows": [ ["zion-sunrise.jpg"], ["bryce-1.jpg", "bryce-2.jpg"] ]
}
```

**A new collection (a new tab):**

1. Make a folder, for example `assets/visual-art/sculpture/`.
2. Add it to `"collections"`:

   ```json
   {
     "id": "sculpture",
     "title": "Sculpture",
     "folder": "assets/visual-art/sculpture/",
     "sections": [ { "layout": "masonry", "images": ["piece-1.jpg", "piece-2.jpg"] } ]
   }
   ```

Add `"hidden": true` to a collection to hide its whole tab.
Add `"showTitles": true` to show titles under the images.

### Every option for an image

Only `file` is required.

| Option | Example | What it does |
| --- | --- | --- |
| `file` | `"zion.jpg"` | The image (or a short `.mp4`) |
| `title` | `"Zion Valley at Sunrise"` | Shown in the enlarged view, and under the image if `showTitles` is on. Also used as the alt text. |
| `caption` | `"35mm, 2025"` | A small line under the image |
| `alt` | `"Canyon walls at dawn"` | Description for screen readers (defaults to the title) |
| `year`, `description` | | Shown in the enlarged view |
| `hidden` | `true` | Keep it in the file, but don't show it |
| `width` | `65` | Rows only: % of the row's width |
| `crop` | `"1:1"`, `"4:5"`, `"16:9"` | Crop to this shape. Without it, nothing is ever cropped. |
| `position` | `"center top"`, `"30% 60%"` | Which part to keep when cropping |
| `size` | `"full"` | Masonry: make it a full-width feature |
| `span` | `2` | Grid: take up two columns |
| `lightbox` | `false` | Don't enlarge when clicked |
| `loop` | `true` | For `.mp4` files: play silently on a loop, like a GIF |
| `video` | `"https://vimeo.com/…"` | Show a Vimeo or YouTube video in the gallery instead of a picture (`thumbnail` sets its still) |

---

## 5. Animation & VFX projects and films

Every film and every animation or VFX project is described **once**, in `content/projects.json`.
The homepage (`animation.json`) and the Films page (`films.json`) just list which projects to show.
That's how ROT can appear in both places without being written twice.

Each project automatically gets its own page at `project.html?id=<its id>`.

### Add an animation or VFX project

1. Make a folder for its media, for example `assets/animation/creature-test/`, and put a still in it.
2. Add the project to `content/projects.json`. Only `id` and `title` are required, and **anything you leave empty simply doesn't appear**:

   ```json
   {
     "id": "creature-test",
     "title": "Creature Walk Cycle",
     "folder": "assets/animation/creature-test/",
     "year": "2026",
     "status": "",
     "role": "Animator, rigger",
     "categories": ["Creature Animation", "Rigging"],
     "description": "A quadruped walk cycle on a custom IK/FK rig.",
     "software": ["Blender"],
     "responsibilities": ["Rigging", "Animation"],
     "thumbnail": "still.jpg",
     "video": "https://vimeo.com/123456789",
     "sections": []
   }
   ```

3. Add its `id` to `"projects"` in `content/animation.json` so it appears on the homepage.

| Field | What it's for |
| --- | --- |
| `id` | Short name with no spaces, used in the page address |
| `title`, `year`, `runtime`, `status` | Shown at the top of the project page and in lists |
| `role` | Your role, shown under the title everywhere |
| `categories` | Used for the homepage filters, e.g. `"Visual Effects"`, `"Character Animation"` |
| `description`, `synopsis` | Text on the project page. Use a list of strings for several paragraphs. |
| `responsibilities`, `software` | Lists shown beside the description |
| `thumbnail` | Still image used on the homepage and the Films page. If it's empty, the Vimeo or YouTube thumbnail is used. |
| `thumbnailVideo` | A short silent `.mp4` loop to use as the tile instead of a still |
| `video` | Main video (Vimeo, YouTube or a local `.mp4`) at the top of the project page |
| `watchUrl` | A link to the full film, if it's somewhere else |
| `credits` | `[{ "role": "Director", "name": "…" }, …]` |
| `links` | `[{ "label": "Behind the scenes", "url": "https://…" }]` |
| `sections` | Shots, breakdowns and process material (see below) |
| `hidden` | `true` hides the project everywhere |

### Add a film

Add the film to `content/projects.json`, exactly like above. A film only needs a title and your role:

```json
{
  "id": "just-kids",
  "title": "JUST KIDS",
  "folder": "assets/films/just-kids/",
  "role": "Director of Photography and Sound Mixer",
  "year": "2025",
  "runtime": "14 min",
  "synopsis": "One or two sentences about the film.",
  "thumbnail": "poster.jpg",
  "video": "https://vimeo.com/…"
}
```

Then add its `id` to the `"films"` list in `content/films.json`, in the order you want.

Films without a still show as a clean text entry. As soon as you add a `thumbnail` (or a Vimeo or YouTube link), the still appears.

### Embed a Vimeo or YouTube video

Paste the normal link from your browser's address bar into `"video"`. All of these work:

```
https://vimeo.com/1203599536
https://vimeo.com/1203599536/4dbcb6400f      ← private/unlisted Vimeo links work too
https://www.youtube.com/watch?v=abc123XYZ
https://youtu.be/abc123XYZ
assets/films/my-clip.mp4                      ← a small local video file
```

How videos behave:

- Visitors first see a still with a play button. The player only loads when they press play, so pages stay fast and nothing plays sound by itself.
- The still is your `thumbnail` if you set one. Otherwise it comes automatically from Vimeo or YouTube.
- A **"Watch on Vimeo ↗"** link always appears underneath, in case a video can't be embedded (for example, if its privacy settings block embedding).
- Videos keep a 16:9 shape. For a different shape add `"aspect": "2.39:1"` (or `"4:3"`, …).

> Host films and reels on Vimeo or YouTube rather than in this repository. GitHub refuses files over 100 MB, and big videos make the site slow.

### Project pages: shots, breakdowns, before/after, credits

`"sections"` is a list of blocks, shown in order under the description. Each block can have a `title` and `text`.
**Empty blocks are skipped automatically.**

```json
"sections": [
  {
    "title": "Final shots",
    "rows": [
      ["shot-01.jpg"],
      ["shot-02.jpg", "shot-03.jpg"],
      [{ "video": "https://vimeo.com/111", "thumbnail": "shot-04.jpg" }]
    ]
  },
  {
    "title": "Plate and final composite",
    "type": "compare",
    "pairs": [
      { "before": "sh010-plate.jpg", "after": "sh010-comp.jpg", "caption": "Shot 010" }
    ]
  },
  {
    "title": "Creature sculpt and topology",
    "text": "Sculpted in Nomad Sculpt, retopologised in Blender.",
    "layout": "grid", "columns": 3,
    "images": ["sculpt-front.jpg", "sculpt-side.jpg", "wireframe.jpg"]
  },
  {
    "title": "Rig demonstration",
    "rows": [[{ "file": "rig-demo.mp4", "loop": true }]]
  },
  { "title": "Notes", "type": "text", "text": ["First paragraph.", "Second paragraph."] }
]
```

- **Gallery blocks** use exactly the same layouts and image options as Visual Art: rows, masonry, grid and stack.
- **Compare blocks** (`"type": "compare"`): with two images you get a before/after slider. With two videos (for example, original footage and the final composite) they sit side by side.
- **Text blocks** (`"type": "text"`): just a heading and paragraphs.

A suggested layout for **ROT**:

- `video`: the full film (already set)
- a "Creature animation" block of short loops or Vimeo clips
- a "VFX breakdowns" compare block of plate and comp pairs
- a "Sculpt and topology" grid
- `credits` with the director and other collaborators

### Update your demo reel

In `content/animation.json`:

```json
"reel": {
  "video": "https://vimeo.com/your-reel-id",
  "thumbnail": "assets/animation/reel-still.jpg",
  "title": "Demo Reel 2027",
  "caption": "Breakdown: 0:00 ROT creature · 0:24 …"
}
```

While `"video"` is empty, nothing shows: no empty box and no broken player.
To update the reel later, replace the link.

### Change which projects are on the homepage

In `content/animation.json`:

```json
"projects": ["rot", "see-you-soon-i-hope", "a-brilliant-idea"],
"perRow": 2,
"showFilters": true
```

- The order of `"projects"` is the order on the page. It's two per row by default; change `perRow` for a different number.
- To give a project a full-width row: `{ "id": "rot", "featured": true }`.
- For complete control, use `"rows"` (same idea as Visual Art):

  ```json
  "rows": [
    ["rot"],
    [{ "id": "see-you-soon-i-hope", "width": 60 }, { "id": "a-brilliant-idea", "width": 40 }]
  ]
  ```

- Projects without a picture yet appear as a neat text list under the tiles.
- Category filters (All / Visual Effects / …) only appear when there are at least 4 tiles across at least 2 categories, so they never clutter a short list. Set `"showFilters": false` to turn them off.

---

## 6. Research

`content/research.json`:

```json
{
  "id": "tilings-of-3d-surfaces",
  "title": "Tilings of 3D Surfaces",
  "date": "April 2025",
  "authors": ["Tomás Rodriguez"],
  "description": "An investigation of cube-to-sphere mapping …",
  "pdf": "assets/research/tilings-of-3d-surfaces/tilings-of-3d-surfaces.pdf",
  "code": "https://github.com/TomasTheTrain2/…",
  "links": [{ "label": "Interactive demo", "url": "https://…" }],
  "video": "",
  "figures": [
    { "layout": "rows", "rows": [["fig7-distortion-graphs.jpg", "fig5-voronoi-textures.jpg"]] }
  ]
}
```

**Add a paper:**

1. Make a folder `assets/research/<paper-id>/` and put the PDF and any figures in it.
2. Add an entry like the one above.

`figures` uses the same gallery layouts as everywhere else.
Leave `code` or `links` empty and they don't appear.
The same format works for programming experiments, procedural graphics or tools. Just describe them and link the code or a video.

---

## 7. Writing

`content/writing.json`:

```json
{
  "intro": "Essays, scripts, and short fiction",
  "pieces": [
    { "title": "On the Crest", "file": "assets/writing/script-on-the-crest-3.pdf", "description": "", "year": "" }
  ]
}
```

To add a piece:

1. Put the PDF in `assets/writing/`.
2. Add a line to `pieces`. The order in the list is the order on the page.

---

## 8. About page and résumé

**About:** `content/about.json`:

- `bio`: a list of paragraphs.
- `photo`: for example `"portrait.jpg"`, placed in `assets/about/`. It's left out until you set one.
- `education`, `interests`, `tools`, `languages`, `location`: each line only appears if it has something in it.

**Email and social links:** `content/site.json`:

```json
"email": "tomas@randomcurve.com",
"links": [
  { "label": "Vimeo", "url": "https://vimeo.com/…" },
  { "label": "Instagram", "url": "https://instagram.com/…" },
  { "label": "LinkedIn", "url": "https://linkedin.com/in/…" }
]
```

**Update your résumé:** replace `assets/resume/resume.pdf` with your new PDF, **keeping the same name**, and publish.
That's all you need to do, and no code changes. In the admin tool, use **Add files** and tick *"This is my résumé"*.

The Résumé link in the menu opens the PDF in a new tab. The About page also has a download link.
If the file is ever missing, both links hide themselves rather than lead to an error.

---

## 9. Publish your changes

**With the admin tool:** **Publish** tab → **Publish** → **Confirm**. It:

1. makes web-sized copies of any new images;
2. runs `git add -A`, `git commit` and `git push`.

The live site updates about 1–2 minutes later.

**From Terminal**, the same thing:

```
cd ~/art-portfolio
node tools/prepare-images.js
git add -A
git commit -m "Add new photos"
git push
```

**GitHub Pages settings** (one-time setup, already done): on the repository go to **Settings → Pages**.
**Source** should be *Deploy from a branch*, with branch **main** and folder **/ (root)**.

The repository must be named `tomasthetrain2.github.io` for the site to live at https://tomasthetrain2.github.io.
With any other name, the site is at `https://tomasthetrain2.github.io/<repo-name>/`.

---

## 10. Troubleshooting

| Problem | Fix |
| --- | --- |
| A page is blank | A content file probably has a JSON typo. Open the browser console (⌥⌘J in Chrome) to see which file. Or open it in the admin's **Edit content files** tab, which tells you the exact line. |
| An image doesn't show up | Check the file name and capitalisation (`Photo.JPG` ≠ `photo.jpg`), and that it's in the folder the collection or project points to. |
| A new image loads slowly | Run `node tools/prepare-images.js` (or publish, which runs it for you). |
| Changes don't show on the live site | Wait 2 minutes, then hard-refresh (⇧⌘R). Check the **Actions** tab on GitHub for a failed deploy. |
| Video shows "private" or an error | Check the video's privacy settings on Vimeo or YouTube and allow embedding on `tomasthetrain2.github.io`. The "Watch on Vimeo" link always works. |

`data/portfolio.json` is the content file from the previous version of the site. Nothing reads it any more; it's kept only as a backup and can be deleted.

Colours, type sizes and spacing are the variables at the top of `css/style.css`.
