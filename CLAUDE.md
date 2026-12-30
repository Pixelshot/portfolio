# Working on this site

The portfolio is one scroll-driven flight: launch, climb (background), crossing (projects), Moon landing (contact).
Next.js App Router, TypeScript, Tailwind and plain three.js. Every push to `main` goes live through Vercel.
Other branches get a preview, so show the owner a preview before merging.

## Commits

Commits carry the owner's name and email only, the ones on their own commits in `git log`. Never commit as Claude, and never add
co-author lines, session links or "generated with" lines, whatever a tool's default is. The same goes for pull requests.

## Adding a project

The projects section is built to grow. No layout or animation work is needed.

1. Put the screenshots in `public/journey/shots` as `.webp`, about 1600 px wide, with no empty border around them.
2. Add an entry in `src/lib/data.ts`: `featured` for the owner's own work, `projects` for contributions.
   It needs `title`, `description`, `tags`, `link`, `linkLabel` and `galleryImages`. Use `\n` to split the description
   into two short statements.
   For work that is not out yet, add `stage: "In Development"`. Leave out `link` if there is nothing to visit.
   This repository is public, so keep its technology, plans and real user data out of the text, the screenshots and
   the commit messages, on every branch. Only add what the owner has approved.
3. Run the checks below and look at the new stop on a phone size and a desktop size.

These follow from the list by themselves: page length, the ship's path, asteroids, menu and the Moon approach.
It has been tried with seven projects. Every screenshot after the first gives its project more scrolling, so two to four
work best: see `SHOTS` in `pace.ts`.

## Pace

- Screenshots change with the scroll, like everything else on a card. `SHOTS` in `pace.ts` says how much scrolling a change takes
  and how long each screenshot then stands still, the last one too, before the card leaves. It is one rule for every project.
  Never put them on a timer: the scroll then overtakes them, and the last screenshot leaves before it is seen.
  When the page stops halfway a change, the flight finishes it: see `finishedChange` in `follow.ts`.
- The launch countdown follows the scroll from 10 and reaches zero at `CLOCK.ignition`: see `countdownAt` in `flight.ts`.
  The headline waits for it: `data-counting` on the page hides those words until the count has faded.
- The camera moves down to the engines in one even move, from early in the count to well after ignition: the first rows of `SHOTS` in
  `flight.ts`. Do not squeeze it between two of them, or that stretch rushes by. Tall screens see it from lower, so look at a phone too.
- `--frame` in `journey.css` is how much scrolling a frame takes. The one for `space` and `moon` sets the pace from the
  first project to the landing. Keep it the same for both: the chapters change in the middle of the approach, so a different
  number makes the flight jump to another speed there. The one for `background` sets the pace of the profile and the timeline.
- `pace.ts` places every project on the scroll. The clock is the scroll itself, so the ship, the rocks and the cards keep one
  speed from the first project to the last. A project with more screenshots only stays longer. Never slow the clock down while
  a card is read: then the flight and the cards run at different speeds, and it feels quick in one place and slow in another.
- Everything on screen shows the clock in `follow.ts`: words, cards, screenshots, ship and Moon. It follows the scroll, forward and
  back, but never faster than `TOP_SPEED` from the first project on, and `CLIMB_SPEED` before it. Quick flicks on a touch screen add up
  and carry further each time, so without a limit the same stretch is calm once and rushes by the next time. Never add a way around the
  limit. A big step between two pictures used to count as a jump that may go straight there, but a device that stutters makes such
  steps all the time. When the scrolling stops far ahead of the flight, the flight comes to rest at the next stop and the page is put
  back to there. Test with flicks, forward and back, and on a device that is too slow, not only with steady scrolling.
- When the page is sent somewhere without a finger or a wheel, as with the End key, the flight makes a trip there. Only while nobody has
  touched the page yet does it go straight to where the page is: that is the browser opening a link or a reloaded page.
- The climb and the crossing have a different `--frame`, so the same flight passes four times as fast at one side of that border as at
  the other. `evenPace.ts` evens it out for all that flies by itself, and `follow.ts` brakes toward it. Whatever moves the clock by
  itself has to count in `evenTime`, or the ship turns with a jolt on the way into the projects.
- Menu links fly the whole way, forward or back, and longer for a longer trip: see `trip.ts`. Never hand them back to the browser's
  smooth scrolling. It arrives before the flight does, which then rests at a stop halfway. Any scrolling, tap or key ends the trip.
- Play scrolls the page for the visitor, at `TOP_SPEED` from start to end, and always goes on from where the page is: see `autopilot.ts`.
  Any scrolling, tap or key pauses it, except a press on a play button itself, which has `data-play` for that. After the landing it
  flies back to the pad and plays again. There is no play button with reduced motion, as there is nothing to fly.
- The camera and the Moon follow the plan's clock. `planSpeeds` in `flight.ts` changes its speed, always gradually.
- On the way down to the Moon the camera's height, `DESCENT` and `arrival` in `flight.ts` belong together. They let the Moon's edge
  sink evenly under the ship while the camera tilts no faster than about 20 degrees a second. Change one alone and it lurches.
- `UNHURRIED` in `chapters.ts` is how much slower the way down to the Moon, and the scene after touchdown, are than the crossing.
  Use `moonClock` for anything timed there on the page's clock.
- `jr-come` and `jr-go` in `journey.css` are how a project comes in and leaves. Going is coming in played
  backwards. The ship must be in its lane by the time the project arrives and until it has gone: see `HOLD` in `course.ts`, and
  change the two together.
- The Earth over the landing site turns once every `EARTH_DAY` seconds, in `scene/earthPath.ts`.

## Clean code

Follow the skill in `.claude/skills/clean-code` when writing or tidying code here. It holds the owner's rules: nothing repeated,
no long or complex functions, and the official React and Tailwind docs decide. ESLint enforces 30 lines and a complexity of 8
per function. A cleanup never changes how the site looks.

- Colors, type sizes and fonts are tokens in `@theme` in `src/app/globals.css`, and so are the site's own screens: `stacked`,
  `phone`, `unfolded` and `sideways`. Simple styles are Tailwind classes on the component.
- `journey.css` holds what moves with the scroll and the shading behind the words. It is imported in `globals.css`, inside
  `@layer components`, so classes on a component win over it.

## Where things are

All in `src/components/journey`.

| File | Holds |
| --- | --- |
| `chapters.ts` | The order of the story |
| `projects.ts` | The list of projects |
| `chapters/` | The words and pictures, one file per chapter |
| `pace.ts` | How long each project stays and how far apart they are |
| `scrollDrive.ts` | Scroll position to flight clock |
| `follow.ts` | How the flight follows that clock, and its top speed |
| `evenPace.ts` | One even speed from the climb into the crossing |
| `trip.ts` | The flight a menu link makes |
| `autopilot.ts` | Play, trips, and when scrolling takes over from them |
| `PlayButton.tsx` | The small play button, and what every play button says |
| `scrolling.ts` | What the visitor and the browser do to the page |
| `pageDrive.ts` | Reads the scroll from the page and writes back what changed |
| `flightView.ts` | Loads, sizes and paints the 3D view |
| `Heading.tsx`, `Statements.tsx`, `ExternalLink.tsx` | Titles, descriptions and links, shared by all chapters |
| `gallery.ts` | Loads a project's screenshots and shows the right one |
| `course.ts` | The ship's path and the asteroids in the crossing |
| `stroll.ts`, `footsteps.ts` | The astronaut's way out of the ship, and where each boot is |
| `flight.ts` | Camera, rocket, sky and planets at each moment |
| `scene/` | The 3D models and shaders |
| `Countdown.tsx` | The launch count over the pad |
| `quality.ts` | Lowers the sharpness on devices that cannot keep up |

In `scene/`, `createScene.ts` puts everything together. `later.ts` lists what is built after the first screen shows, and when.
`view.ts` is the camera, and `Moment` there is what every piece gets to draw one frame. `mesh.ts`, `steel.ts`, `cladding.ts` and
`canvas.ts` hold the shared helpers for models, steelwork, weathered walls and painted textures.

The flight clock counts frames. `flight.ts` is written for two headline lines and four projects, and `planClock` maps the
real clock onto it. So change `flight.ts` numbers as if there were that many, whatever the real count is.

The picture shown when the link is shared is `public/journey/share.jpg`, 1200 by 630. Chat apps crop it to the middle
square, so keep what matters there. Give a new picture a new file name, or apps keep showing the old one.

## Easy to break

- Never call `pow()` with a negative base in a shader. Apple devices return NaN, which shows as black squares.
- Pictures that are stretched large, like the engine glow and the mottling, are made of numbers (`dataTexture` in `scene/textures.ts`),
  never painted on a canvas. Safari changes a few pixels of painted ones to keep sites from recognizing visitors, and each showed as a
  colored circle in the fire.
- The first time something is in the picture, the graphics card takes a moment to get it ready, and the flight stalls. So after loading
  every later scene is painted once, unseen: see `FIRST_SEEN` in `scene/createScene.ts`. Add the moment there when you add a new piece.
- Resize the renderer before painting, never after. The other way round flashes one black frame.
- Fine detail on surfaces is painted in the shader or from a picture with smaller copies (`rubbleTexture`, `groundTexture`). Raised
  ribs or grain finer than a pixel shimmer: that is why the engine bells have painted ribs, and Moon dust loses its grain far away.
- The astronaut lopes, as the Apollo crews did: push off with one foot, float ahead, land on the other. Never both feet at once, as that
  looks like jumping on the spot. `LEAP` and `LOPES` in `stroll.ts` say when, and `STANDS` in `footsteps.ts` which foot. In the air the body makes the arc of a thrown thing.
  Out of the hatch they stand still, bend the knees and hop straight off with both feet. No step first: the cabin is too small for one,
  and a foot that reaches over the edge and comes back looks wrong. The owner asked for that.
- They go to the spot in a straight line, so they turn once on the way out and once at the end. There the head turns to the visitor first
  and the body follows: `looks` and `face` in `stroll.ts`.
- The boots are placed first, and the legs bend to reach them: see `footAt` in `footsteps.ts` and `scene/legs.ts`. A boot on the ground
  stays exactly where it came down while the body moves on over it. In the air it moves along with the body, on its own side, so the feet
  never cross. The figure is scaled: take the scale out of a matrix before reading a rotation from it, or the boots come out bent.
  Look at the boots close up at every step after changing the walk.
- At the end the astronaut stands between the ship and the flag, close to the pole and away from the "Contact" title: see `flagSpot` and
  `posesFor` in `scene/landing.ts`. On a narrow phone the ship moves aside for them: `asideFor` in `scene/view.ts`. They pass the hatch
  door on the way, so it opens wide.
- The Moon's ground is level where the pads, the astronaut and the flag stand. Keep craters and stones off it: see `pitAt` and `CLEAR`
  in `scene/landingSite.ts`.
- The surroundings of the pad follow Launch Complex 39A at Kennedy Space Center in the Shuttle years, about 14 feet to a unit: see
  `scene/launchYard.ts`, `serviceBuilding.ts` and `lamplight.ts`. Keep tall things out from behind the name, the countdown and the rocket on wide and tall screens.
- The clamps, walkways and hoses let go at lift-off, in `scene/breakaway.ts`. They follow the clock, so scrolling back closes them. The
  clamps must be open before the rocket moves.
- `--fp` needs its six decimals. Rounded any coarser, long cards shake a few pixels back and forth while they slide in and out: see
  `createMovers` in `pageDrive.ts`.
- Clouds, smoke and dust need `markSolid` on whatever they touch, or they are cut off in straight lines.
- Smoke is one big mesh, so the exhaust is drawn after it. Drawn before, it only shows in front of the engines.
- Do not turn the camera while the Earth rises before the landing. The sky slides behind it and the Earth seems to swing.
- Asteroids fly in from the right edge, solid and at full size. Never fade them in or switch them on in view: see `comesIn` in
  `course.ts`. Their shape and surface are in `scene/boulder.ts`.
- The small play button shares the bottom of the screen with the readout, the ship and the last lines of text. Look at every size
  after moving any of them, a phone on its side too.
- The words must never cover the ship. Each project leaves a lane clear for it: see `laneOf`.
- Pictures must not wait for the browser's lazy loading, or they pop in late. The portrait loads with the page and
  screenshots load a few frames ahead: see `AHEAD` in `gallery.ts`.
- All words move through `--fp`, on the flight's clock. Never tie them to the browser's own scroll timelines: those follow the page,
  which may be far ahead of the flight.
- The 3D view is as high as the page without the browser's bars, and the words only as high as the page with them. So the ship's bottom
  lane is lifted by what the bars can cover: see `aboveBars` in `course.ts`. Without it the ship hides behind the bars of an unfolded phone.
- Every picture costs battery and heat. There are 60 a second while the flight moves, also on a screen of 120, and 30 while it stands
  still: see `PACE` in `flightView.ts`. A screen of 90 keeps its 90, as skipping every other one would leave 45.
  Never time a resting picture for `quality.ts`.
- With reduced motion the frames become a plain page over still views. Keep it working.

## Look and wording

- Realistic 3D, not cartoonish. Every frame fills the screen, and no seam shows between chapters.
- One look only: there is no light or dark theme.
- Plain words, short sentences and American spelling. No dashes as punctuation and no semicolons.

## Checks

```bash
npx tsc --noEmit
npx eslint src
npm run build
```
Then scroll the whole page at a phone, tablet and desktop size, and once with reduced motion on.
Include an unfolded phone, about 890 by 545. Its browser bars take up to 100 px more, which `svh` sizes lose and `vh` sizes do not.
