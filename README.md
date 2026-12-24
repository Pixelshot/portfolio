# The Cyber Economist Portfolio

A modern, responsive personal portfolio website designed to showcase professional experience, open-source contributions, and technical projects. Built with performance and aesthetics in mind, it tells its story as one flight: scrolling launches a rocket, climbs through the atmosphere, weaves past asteroids to each project and lands on the Moon.

![Hero Section](public/screenshots/hero.png)

## Tech Stack

This project is built using the following technologies:

-   **Framework**: [Next.js 16](https://nextjs.org/) (App Router)
-   **Language**: [TypeScript](https://www.typescriptlang.org/)
-   **Styling**: [Tailwind CSS](https://tailwindcss.com/)
-   **3D scene**: [Three.js](https://threejs.org/), driven by CSS scroll timelines with a JavaScript fallback
-   **Icons**: [Lucide React](https://lucide.dev/)

The page lives in `src/components/journey`: `flight.ts` and `course.ts` hold the flight plan, `chapters/` the content, `scene/` the 3D models. The Earth, cloud and Moon maps in `public/journey` are NASA imagery, taken from the `three-globe` and `globe.gl` packages.

To add a project, or to work on the flight itself, start with [CLAUDE.md](CLAUDE.md).

## Gallery

### Projects Section
![Projects Section](public/screenshots/projects.png)

### Experience Section
![Experience Section](public/screenshots/experience.png)

### Footer Section
![Footer Section](public/screenshots/footer.png)

## Getting Started

1.  Install dependencies:
    ```bash
    npm install
    # or
    yarn install
    ```

2.  Run the development server:
    ```bash
    npm run dev
    # or
    yarn dev
    ```

3.  Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Inspired by these beautiful websites

-   [Deutsche & Japaner](https://deutscheundjapaner.com/?ref=siteinspire)
-   [Groth Studio](https://www.groth.studio/?ref=siteinspire)
-   [JetBrains Mono](https://www.jetbrains.com/lp/mono/)
