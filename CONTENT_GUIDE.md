# IBfy content guide

All study content lives in `src/content/`. The app picks up new files automatically
(no code changes needed). Run `npm run validate` after editing to catch mistakes.

```
src/content/
  catalog.yaml                     every IB subject (the 3 main ones + empty placeholders)
  <subject-id>/
    subject.yaml                   subject name, colour, topics (the "folders")
    playlists/<playlist-id>.yaml   one playlist = one subtopic: tracks + attached question bank
    transcripts/<track-id>.txt     the transcript ("lyrics") for one track
    audio/<track-id>.mp3           optional real audio for a track (see below)
    more/<anything>.yaml           extra questions for the subject's "More" bank
    past-papers.yaml               past paper list (links you add yourself)
```

## Playlists

```yaml
id: aa-binomial            # globally unique, prefix with subject (aa-, phy-, chem-)
title: Binomial Theorem
topic: aa-t1               # a topic id from subject.yaml
order: 9                   # position inside the topic
syllabus: "SL 1.9 · AHL 1.10"
level: SL                  # SL or AHL (AHL = HL-only content)
description: >-
  One or two sentences, like a Spotify playlist description.
tracks:
  - id: aa-binomial-01     # globally unique; transcript file is transcripts/aa-binomial-01.txt
    title: "Pascal's Triangle Is a Pyramid of Choices"
    description: "What (a+b)^n really means and why the coefficients are counting problems."
    style: podcast         # podcast | lecture | story
questions:
  - id: aa-binomial-q1
    difficulty: easy       # easy | medium | hard
    paper: 1               # 1 | 2 | 3
    calculator: false
    marks: 4
    question: |
      Find the coefficient of $x^3$ in the expansion of $(2x-1)^5$.
    answer: |
      $-80$
    explanation: |
      The general term is $\binom{5}{r}(2x)^{5-r}(-1)^r$ ...
    hint: |                # optional
      Write down the general term first.
```

* Text fields are **Markdown with LaTeX**: inline `$...$`, display `$$...$$`.
* Always use YAML block scalars (`|`) for `question`, `answer`, `explanation`, `hint`.
  Inside a block scalar backslashes are literal, so `\frac{1}{2}` just works.
  Never put LaTeX inside double-quoted YAML strings.
* Quote any single-line value that contains a colon, `#`, or starts with a special character.
* Multi-part questions: put the parts in the markdown as `**(a)** ...` lines, with matching parts in the answer and explanation.
* Tracks with no transcript file show as "Coming soon" (greyed out), like unavailable songs.

## Transcripts (the "lyrics")

Any of these formats work, the app detects which one it is:

| Format | What it looks like | Timing |
|---|---|---|
| Two-host podcast (NotebookLM style) | `ALEX: So what is a logarithm?` / `SAM: Think of it as...` | Estimated from word count |
| Plain text / lecture | Paragraphs of text | Estimated from word count |
| LRC | `[01:23.45] line of text` | Exact |
| SRT / WebVTT | numbered cues with `00:01:02,500 --> 00:01:05,000` | Exact |

Speaker lines are `NAME:` at the start of a line (1–3 words). Blank lines separate paragraphs.
Write maths the way you would *say* it ("x squared over two"), because without an audio file
the app reads the transcript aloud with the browser's voice, one lyric line at a time.

### Audio

Put an mp3/m4a/ogg/wav at `src/content/<subject>/audio/<track-id>.mp3` (or set `audio:` on the
track to any URL). With LRC/SRT/VTT the lyrics sync exactly; with plain text the lines are spread
across the audio by length. Without audio the app uses text-to-speech, so every transcript is playable.

You can also import transcripts, audio and question banks from inside the app (Import page);
those are saved in your browser only.

## More bank

`more/<name>.yaml`:

```yaml
questions:
  - id: aa-more-001
    topic: aa-t5           # topic id, used for filtering
    syllabus: "5.16"
    difficulty: hard
    paper: 2
    calculator: true
    marks: 7
    question: |
      ...
    answer: |
      ...
    explanation: |
      ...
```

## Past papers

`past-papers.yaml` lists sessions newest first. Leave `url` empty to show an "Add link" slot
that you fill in from the app (saved in your browser), or put the URL straight in the file.

```yaml
papers:
  - year: 2024
    session: May
    timezone: TZ1
    paper: Paper 1
    url: ""
    markscheme: ""
```
