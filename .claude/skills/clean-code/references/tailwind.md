# Tailwind CSS v4, from tailwindcss.com

Each rule links to the page it comes from. Check the version in `package.json` first, as v3 is set up differently.

## Repeated classes

From [Managing duplication](https://tailwindcss.com/docs/styling-with-utility-classes#managing-duplication), in this order:

1. **A loop**, when the same element repeats in one list. The classes are then written once.
2. **Edit the copies together**, when they sit next to each other in one file.
3. **A component**, when several files share it.
4. **A small CSS class**, when a component would be too much for one simple element. Put it in `@layer components`.

Do not move classes into CSS with `@apply` only to make the markup shorter. The docs keep `@apply` mainly for changing the styles of code from somebody else. [Functions and directives](https://tailwindcss.com/docs/functions-and-directives)

## Class names

- **Write whole class names.** Tailwind reads the files as plain text, so `bg-${color}-500` creates nothing. Map a prop to full names instead. [Detecting classes](https://tailwindcss.com/docs/detecting-classes-in-source-files)
- **Never put two classes for the same property on one element.** The order in the CSS decides, not the order in the markup. Give the component a prop. [Styling with utility classes](https://tailwindcss.com/docs/styling-with-utility-classes#managing-style-conflicts)
- **Values from data go in `style`**, or in a CSS variable set there. [Styling with utility classes](https://tailwindcss.com/docs/styling-with-utility-classes)
- **Start with the smallest screen.** Classes without a prefix count for every size, and `md:` means "from there up". [Responsive design](https://tailwindcss.com/docs/responsive-design)

## Design tokens

- **A value used in several places belongs in `@theme`**, where it also creates classes. `--color-ink` gives `text-ink`, and `--text-title` gives `text-title`. [Theme variables](https://tailwindcss.com/docs/theme)
- A text size can carry its own line height, letter spacing and weight: `--text-title--line-height`.
- Use `:root` for variables that should not create classes.
- Use `@theme inline` for a token that points at another variable, such as a font from `next/font`.
- **A value used once** can stay in the markup as `w-[62ch]`.

## Custom CSS

Plain CSS is allowed, and right for keyframes, scroll timelines, layered gradients and `::before` layers. [Adding custom styles](https://tailwindcss.com/docs/adding-custom-styles)

- **Put it in a layer.** `@layer base` for plain elements, `@layer components` for classes. CSS outside a layer beats every utility, whatever the selector.
- **One Tailwind build.** Import other CSS files into the main one. Do not import them from components, and do not mix in Sass or CSS modules. [Compatibility](https://tailwindcss.com/docs/compatibility)
- **Use `@utility`** for a class that should work with `hover:` and `md:`.
- **Use `@custom-variant`** for a screen or state of your own, and `@variant` to use one inside CSS.

```css
@custom-variant dark (&:where(.dark, .dark *));

/* A rule with a comma in it needs the long form. */
@custom-variant stacked {
  @media (max-width: 900px), (max-aspect-ratio: 9/10) { @slot; }
}
```

## Traps met in this project

- Your own variants come after the built-in ones. `phone:flex` therefore beats `motion-reduce:hidden` on the same element, and what should be hidden comes back. Say when to show it instead: `hidden motion-safe:grid motion-safe:phone:flex`.
- Tailwind also reads Markdown files, this one included. `@import "tailwindcss" source("..")` keeps it to the code.
- The build shortens fixed colors a little. Moving one into a variable can change a see-through layer by one shade in 255, which is fine.
