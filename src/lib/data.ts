import { Github, Linkedin, Mail } from "lucide-react";

export const portfolioData = {
    personal: {
        name: "The Cyber Economist.",
        headline: ["With Economic Logic,", "And Unyielding Defence...", "Let’s Meet Our Pilot on the Way to the Moon."],
        bio: "Computers have always been my passion. Economics taught me to weigh every trade-off and computer science taught me to build the answer.\nI pursued both and earned first class honors in computer science.",
        email: "pixelshot8@gmail.com",
        socials: [
            { name: "GitHub", url: "https://github.com/Pixelshot", icon: Github },
            { name: "LinkedIn", url: "https://my.linkedin.com/in/ahazri", icon: Linkedin },
            { name: "Email", url: "mailto:pixelshot8@gmail.com", icon: Mail },
        ],
    },
    skills: [
        "Java", "C++", "Python",
        "Git", "HTML5", "CSS3", "Bootstrap", "Tailwind CSS",
        "Ruby", "Rails", "JavaScript", "TypeScript", "React",
        "Babel", "Remix", "Node.js", "Express", "MongoDB",
        "PostgreSQL", "Prisma", "Supabase", "Vercel", "WordPress"
    ],
    // The flight to the Moon stops once for each entry in `featured` (your own work), then once for each in `projects`
    // (contributions). Add an entry and the scroll length, the ship's path and the menu follow. Put its screenshots in
    // public/journey/shots. One is enough, and two to four work best. See CLAUDE.md.
    featured: [
        {
            title: "LeapZone",
            stage: "In Development",
            description: "Runs a pickleball club from one mobile app.\nComing soon to iOS, with Android to follow.",
            tags: ["Mobile App", "Sports", "Club Management"],
            link: "https://leapzone.app/",
            linkLabel: "Visit Website",
            galleryImages: ["/journey/shots/leapzone-start.webp", "/journey/shots/leapzone-coach.webp"],
        },
        {
            title: "Cikgu Poket",
            stage: "In Development",
            description: "An AI tutor parents and children use together.\nFor Year 3 math in Malaysia. By invitation only.",
            tags: ["Education", "Math", "Family Learning"],
            link: "https://cikgu-poket.vercel.app/en",
            linkLabel: "Visit Website",
            galleryImages: ["/journey/shots/poket-start.webp", "/journey/shots/poket-app.webp"],
        },
        {
            title: "AI Trip Planner",
            description: "A travel assistant built from several AI agents.\nRecommends trips with TF-IDF and an Ollama LLM.",
            tags: ["Next.js", "TypeScript", "Tailwind CSS", "Ollama", "RAG", "TF-IDF", "AI Agents"],
            link: "https://www.g1-ai-trip-planner.dev/",
            linkLabel: "View Project",
            galleryImages: [
                "/journey/shots/trip-chat.webp",
                "/journey/shots/trip-form.webp",
                "/journey/shots/trip-agents.webp",
                "/journey/shots/trip-results.webp",
            ],
        },
        {
            title: "Flighty MY",
            description: "A React Native app that tracks flights in real time.\nIt has dark mode and a clean, native feel.",
            tags: ["React Native", "Expo", "TypeScript", "NativeWind", "Mobile"],
            link: "https://github.com/Pixelshot/flighty-my",
            linkLabel: "View Project",
            galleryImages: ["/journey/shots/flighty-light.webp", "/journey/shots/flighty-dark.webp", "/journey/shots/flighty-repo.webp"],
        },
    ],
    projects: [
        {
            title: "synthwave-vscode",
            description: "A retro-futurist VS Code theme with over 100k installs.\nNeon dreams for your IDE.",
            tags: ["Open Source", "CSS", "JavaScript", "Extension", "VS Code Theme"],
            link: "https://github.com/robb0wen/synthwave-vscode",
            linkLabel: "View Extension",
            galleryImages: [
                "/journey/shots/synthwave-banner.webp",
                "/journey/shots/synthwave-code.webp"
            ],
            galleryLayout: "stacked"
        },
        {
            title: "withastro/docs",
            description: "Contributed to the official Astro documentation.\nOptimized build times and improved accessibility.",
            tags: ["Open Source", "Markdown", "Astro", "CSS"],
            link: "https://docs.astro.build/en/getting-started/",
            linkLabel: "View Documentation",
            galleryImages: [
                "/journey/shots/astro-repo.webp",
                "/journey/shots/astro-site.webp"
            ],
            galleryLayout: "side-by-side"
        },

    ],
    experience: [
        {
            title: "Cybersecurity Collaborator",
            company: "RPMY",
            period: "2025 - Present",
            description: "Worked on threat analysis, security assessments and defensive tooling.\nShared knowledge on network security and secure system design.",
        },
        {
            title: "B.Sc. Computer Science (Hons)",
            company: "INTI International University",
            period: "2023 - 2026",
            description: "Software Engineering major.\nGraduated with First Class Honors (CGPA 3.88).",
        },
        {
            title: "Freelance Web Developer",
            company: "Self-Employed",
            period: "2017 - Present",
            description: "Built corporate websites for clients including Prudential Insurance Malaysia.\nRan each project from requirements to launch.",
        },
        {
            title: "Head of Operations",
            company: "HY Connections Sdn. Bhd. (Parent of Equinox8)",
            period: "2016 - Present",
            description: "Led operational strategy and improved internal processes.\nOversaw execution across teams.",
        },
        {
            title: "MaGIC Scholar",
            company: "MaGIC / Next Academy, Cyberjaya",
            period: "Oct 2015 - Dec 2015",
            description: "Earned a government-backed scholarship to a full-stack coding bootcamp.\nPassed two technical assessments and a final project to graduate.",
        },
        {
            title: "Head of Client Services",
            company: "Equinox8",
            period: "2012 - 2014",
            description: "Managed an online marketplace with over 10,000 products, before Lazada and Shopee.\nRan client services and logistics with suppliers and Pos Malaysia.",
        },
        {
            title: "Bachelor of Arts (Economics)",
            company: "University of Queensland, Australia",
            period: "2007 - 2009",
            description: "Economics Major.",
        },
        {
            title: "Foundation Studies (Economics)",
            company: "International Education Services, Queensland, Australia",
            period: "Feb - Dec 2006",
            description: "Pre-university program in economics.",
        },
    ],
};
