# Working on this site

The portfolio is one scroll-driven flight: launch, climb (background), crossing (projects), Moon landing (contact).
Next.js App Router, TypeScript, Tailwind and plain three.js. Every push to `main` goes live through Vercel.
Other branches get a preview, so show the owner a preview before merging.

## Adding a project

The projects section is built to grow. No layout or animation work is needed.

1. Put the screenshots in `public/journey/shots` as `.webp`, about 1600 px wide, with no empty border around them.
2. Add an entry in `src/lib/data.ts`: `featured` for the owner's own work, `projects` for contributions.
   It needs `title`, `description`, `tags`, `link`, `linkLabel` and `galleryImages`. Use `\n` to split the description
   into two short statements.
3. Run the checks below and look at the new stop on a phone size and a desktop size.

These follow from the list by themselves: page length, the ship's path, asteroids, menu, Moon approach, and the time
each screenshot gets. It has been tried with seven projects, and with one to six screenshots in a project.

## Pace

`src/components/journey/pace.ts` sets how much scrolling everything takes.

- `SHOT` is the scroll each screenshot gets, in frames of the crossing. One frame is four screens, so 0.3 is 1.2 screens.
  Raise it to slow the screenshots down. Each one gets the same amount however many there are.
- `TURN` is the length of the change between two screenshots. The `jr-turn` keyframes in `journey.css` depend on it
  being a third of `SHOT`.
- `--frame` for `space` in `journey.css` sets the flying between projects.

## Where things are

All in `src/components/journey`.

| File | Holds |
| --- | --- |
| `chapters.ts` | The order of the story and the list of projects |
| `chapters/` | The words and pictures, one file per chapter |
| `pace.ts` | Scroll position to flight clock and back |
| `course.ts` | The ship's path and the asteroids in the crossing |
| `flight.ts` | Camera, rocket, sky and planets at each moment |
| `scene/` | The 3D models and shaders |
| `quality.ts` | Lowers the sharpness on devices that cannot keep up |

The flight clock counts frames. `flight.ts` is written for four projects, and `planClock` maps the real clock onto it.
So change `flight.ts` numbers as if there were four projects, whatever the real count is.

## Easy to break

- Never call `pow()` with a negative base in a shader. Apple devices return NaN, which shows as black squares.
- Resize the renderer before painting, never after. The other way round flashes one black frame.
- Clouds, smoke and dust need `markSolid` on whatever they touch, or they are cut off in straight lines.
- The words must never cover the ship. Each project leaves a lane clear for it: see `laneOf`.
- Browsers without CSS scroll timelines use the same keyframes through `--fp`. Set `data-jr-fallback` on `<html>` before
  the page loads to test that path.
- With reduced motion the frames become a plain page over still views. Keep it working.

## Look and wording

- Realistic 3D, not cartoonish. Every frame fills the screen, and no seam shows between chapters.
- One look only: there is no light or dark theme.
- Plain words, short sentences and American spelling. No dashes as punctuation and no semicolons.

## Checks

```bash
npx tsc --noEmit
npx eslint src/components/journey src/app src/lib src/hooks
npm run build
```
Then scroll the whole page at a phone, tablet and desktop size, and once with reduced motion on.
