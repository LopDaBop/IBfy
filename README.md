# IBfy

IB Diploma revision as a music app. Every subject is a folder, every syllabus subtopic is a playlist,
every playlist is a set of podcast-style episodes whose transcripts scroll as synced lyrics, and every
playlist comes with an attached question bank (easy → exam-hard, with worked explanations).

* **Main subjects:** Math AA HL, Physics HL, Chemistry HL (all other IB subjects are empty folders for now).
* **Listen anywhere:** episodes with an audio file play the audio; episodes with only a transcript are read
  aloud by the browser with two host voices, line by line, synced to the lyrics view.
* **Practice:** per-playlist question banks, a big per-subject "More" bank, practice sessions that put
  questions you missed first, and a past-papers archive per subject where you add your own links.
* **Bring your own:** import NotebookLM transcripts, SRT/VTT/LRC files, audio and question banks from the app.

## Run it

```powershell
npm install
npm run dev
```

Open http://localhost:5173.

## Add content

See [CONTENT_GUIDE.md](CONTENT_GUIDE.md). Drop files into `src/content/<subject>/...` and run
`npm run validate` to check them (it also checks every LaTeX expression).

## Build

```powershell
npm run build
```

The `dist/` folder is a static site (hash routing), so it can be hosted anywhere.

IBfy is an independent study tool and is not affiliated with the International Baccalaureate Organization.
All questions and transcripts in this repository are original.
