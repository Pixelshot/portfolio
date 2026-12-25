---
name: clean-code
description: Clean up or write React and Tailwind CSS code the way react.dev and tailwindcss.com teach it, with no repeated code and no long or complex functions, and without changing how the page looks or works. Use this skill whenever someone asks to clean up, tidy, refactor, simplify, split up or remove duplicates from a codebase, a component, a hook or a stylesheet, or asks for best practices in React or Tailwind. Use it too before adding a new component, hook or CSS file to this project, even if nobody says "clean".
---

# Clean code for React and Tailwind

Three rules:

1. **No repeated code.** Turn it into a component, a helper function or a design token.
2. **No long or complex functions.** Split them into smaller ones with clear names.
3. **The official docs decide.** For React that is react.dev, for Tailwind tailwindcss.com. When a habit, a blog or existing code disagrees with them, follow the docs.

A cleanup changes the code, never the page. If the page looks or behaves differently afterwards, that is a bug, unless the user asked for the change.

## What to read first

- `references/react.md` before touching components, hooks or Effects.
- `references/tailwind.md` before touching class names, themes or CSS files.
- The project's own `CLAUDE.md`. It holds the traps and checks of this codebase, and they win over general advice.

The references are a summary with links. For anything they do not cover, open the official page rather than answer from memory. Both libraries change, and old advice looks convincing.

## Steps

### 1. Save the "before"

You cannot prove that nothing changed without something to compare with. Keep a copy of the old version running next to the new one:

```bash
git worktree add --detach <temp folder> HEAD   # then install, build and start it on another port
```

### 2. Look for the problems with tools

```bash
npx eslint src                                     # long and complex functions, broken React rules
npx jscpd src --min-tokens 45 --min-lines 4        # repeated code
npx knip                                           # files, exports and packages nobody uses
```

The limits live in `eslint.config.mjs`: 30 lines and a complexity of 8 per function, without blank lines and comments. Add them if the project has none:

```js
rules: {
  "max-lines-per-function": ["error", { max: 30, skipBlankLines: true, skipComments: true }],
  complexity: ["error", 8],
}
```

The tools only find exact copies. Read the code for the other kind as well: the same idea written twice in different words, the same color or size typed in several places, the same steps in two files.

### 3. Clean one part at a time

Finish one part, check it, then start the next. A small change that breaks something is easy to find.

**Repeated code.** Pick the smallest thing that removes it:

| What repeats | Turn it into |
| --- | --- |
| Markup with its classes | A component with props |
| The same element in one place, many times | A list and `map` |
| State together with an Effect | A custom hook |
| Any other logic | A plain helper function |
| A color, size, font or shadow | A token in `@theme` |

Two pieces belong together when they would always change together. If they only look alike today, leave them apart. One shared function with a flag for every caller is harder to read than two short ones. React's docs say the same about hooks: some duplication is fine.

**Long functions.** Split where the job changes, not where the line count runs out. Each piece should have a name that says what it does without "and". Good places to cut:

- Setting up, running and cleaning up.
- Working out a value and putting it on screen.
- Each branch of a long `if` or `switch`.
- A fixed block of data, which can live outside the function.

If a piece needs six arguments to work, the cut is in the wrong place. Do not squeeze lines together or nest conditions to get under the limit. The limit is there to point at trouble, not to be beaten.

**Comments.** Keep the ones that explain why, and move them along with the code. They are often the only record of a bug somebody already fixed once.

### 4. Ask before deleting

Unused files, packages and pictures are the user's. List what the tools found, check that nothing loads it by name, and ask. Dead code that this cleanup created itself can go without asking.

### 5. Prove that nothing changed

```bash
npx tsc --noEmit && npx eslint src && npm run build
node .claude/skills/clean-code/scripts/compare-pages.mjs <old address> <new address>
```

The script opens both versions at many screen sizes and compares the place, size, font and color of every text, picture, icon and link. It needs Playwright. Run it with `--reduced` too, with `--ignore` for things that differ on purpose, like a clock, and with `--no-canvas` if the page draws in 3D. It scrolls, but it does not click. Test links, menus, forms and the keyboard by hand, and compare screenshots of anything drawn on a canvas.

Look into every difference until you can say where it comes from. "Probably harmless" is how a cleanup breaks a page.

For logic without a page, such as a calculation, import the old and the new file in a small script and give both the same few thousand inputs.

### 6. Report

Say what was cleaned, what the checks showed with numbers, what is left, and what the user has to decide. Say so if something could not be tested.
