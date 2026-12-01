/**
 * Seed: 10 clearly fictional students (no real people, no photos).
 * Seed users have example.com emails and no OAuth accounts, so they can't sign in.
 * Idempotent: re-running updates the same rows.
 *
 * Allowed to import Prisma directly (outside src/lib/db) because it never ships.
 */
import { PrismaClient } from "@prisma/client";
import { buildSearchText, toPublicProfile } from "../src/lib/privacy/public-profile";

const prisma = new PrismaClient();

type Seed = {
  slug: string;
  fullName: string;
  headline: string;
  school: string;
  grade: number;
  location: string;
  bio: string;
  skills: string[];
  subjects: string[];
  links: { label: string; url: string }[];
  researcher?: string; // programme name
  hidden?: string[];
  projects: { title: string; description: string; url?: string; tags: string[] }[];
  research: { title: string; summary: string; mentor?: string; year?: number }[];
};

const STUDENTS: Seed[] = [
  {
    slug: "aarav-fictus",
    fullName: "Aarav Fictus",
    headline: "Grade 11 student modelling urban heat islands with satellite data",
    school: "Northbrook Public School",
    grade: 11,
    location: "Pune, India",
    bio: "Aarav studies how city surfaces trap heat. He combines open satellite imagery with ground sensors built at school.",
    skills: ["Python", "Data Analysis", "QGIS", "Arduino"],
    subjects: ["Climate Science", "Geography"],
    links: [{ label: "GitHub", url: "https://github.com/example-aarav" }],
    researcher: "Climate Research Fellowship 2026",
    projects: [
      {
        title: "HeatMap Pune",
        description: "Mapped land-surface temperature across 40 wards from Landsat imagery.",
        tags: ["Climate", "GIS"],
      },
      {
        title: "Rooftop sensor kit",
        description: "Low-cost Arduino temperature loggers placed on five school rooftops.",
        tags: ["Hardware", "Climate"],
      },
    ],
    research: [
      {
        title: "Carbon emissions study of school commutes",
        summary:
          "Estimated the carbon emissions of 600 students' daily commutes and modelled the effect of a bus programme.",
        mentor: "Dr. R. Placeholder",
        year: 2026,
      },
    ],
  },
  {
    slug: "meera-samplewala",
    fullName: "Meera Samplewala",
    headline: "Builds small machine-learning tools for reading handwritten notes",
    school: "Lakeside International School",
    grade: 12,
    location: "Bengaluru, India",
    bio: "Meera trains compact vision models and cares about making them run on cheap phones.",
    skills: ["Python", "PyTorch", "Machine Learning", "TypeScript"],
    subjects: ["Computer Science", "Mathematics"],
    links: [
      { label: "GitHub", url: "https://github.com/example-meera" },
      { label: "Portfolio", url: "https://example.com/meera" },
    ],
    researcher: "AI Research Programme 2026",
    projects: [
      {
        title: "ScribbleRead",
        description: "On-device handwriting recognition for class notes, 4 MB model.",
        tags: ["ML", "Mobile"],
      },
    ],
    research: [
      {
        title: "Distilling OCR models for low-end devices",
        summary: "Compared three distillation methods for handwriting OCR under a 5 MB budget.",
        mentor: "Prof. A. Example",
        year: 2026,
      },
    ],
  },
  {
    slug: "kabir-demo",
    fullName: "Kabir Demo",
    headline: "Grade 10 student researching antibiotic resistance in pond bacteria",
    school: "Riverside Academy",
    grade: 10,
    location: "Delhi, India",
    bio: "Kabir runs culture experiments in the school lab and documents them openly.",
    skills: ["Lab Techniques", "Data Analysis", "R"],
    subjects: ["Biology", "Chemistry"],
    links: [],
    researcher: "Life Sciences Research Track 2025",
    projects: [
      {
        title: "Pond Watch",
        description: "Monthly water sampling of three local ponds with shared data.",
        tags: ["Biology", "Fieldwork"],
      },
    ],
    research: [
      {
        title: "Antibiotic resistance in urban pond bacteria",
        summary: "Measured resistance rates of bacteria isolated from three ponds against two common antibiotics.",
        mentor: "Dr. S. Fictional",
        year: 2025,
      },
    ],
  },
  {
    slug: "ishita-mockford",
    fullName: "Ishita Mockford",
    headline: "Designs line-following robots and teaches robotics to juniors",
    school: "Hillview School",
    grade: 9,
    location: "Chennai, India",
    bio: "Ishita leads her school's robotics club and runs weekend workshops.",
    skills: ["C++", "Arduino", "CAD", "3D Printing"],
    subjects: ["Robotics", "Physics"],
    links: [{ label: "YouTube", url: "https://www.youtube.com/@example-ishita" }],
    projects: [
      {
        title: "Line-follower v3",
        description: "PID-tuned robot that won the district robotics meet.",
        tags: ["Robotics", "Hardware"],
      },
      {
        title: "Robotics 101 workshop",
        description: "Six-week course for grade 6 students, materials shared openly.",
        tags: ["Teaching"],
      },
    ],
    research: [],
  },
  {
    slug: "rohan-placeholder",
    fullName: "Rohan Placeholder",
    headline: "Studies how pocket money shapes saving habits of teenagers",
    school: "Greenfield High",
    grade: 12,
    location: "Mumbai, India",
    bio: "Rohan surveys classmates and builds simple economic models in spreadsheets.",
    skills: ["Excel", "Statistics", "Public Speaking"],
    subjects: ["Economics", "Mathematics"],
    links: [{ label: "LinkedIn", url: "https://www.linkedin.com/in/example-rohan" }],
    projects: [
      {
        title: "Teen Savings Survey",
        description: "Survey of 300 students on allowances and saving.",
        tags: ["Economics", "Survey"],
      },
    ],
    research: [
      {
        title: "Allowance size and saving behaviour",
        summary: "Regression on survey data linking allowance size to monthly savings.",
        year: 2025,
      },
    ],
  },
  {
    slug: "zara-examplesson",
    fullName: "Zara Examplesson",
    headline: "Digitising local oral histories from her grandparents' village",
    school: "St. Example's Convent",
    grade: 8,
    location: "Jaipur, India",
    bio: "Zara records interviews and transcribes them into an open archive.",
    skills: ["Writing", "Audio Editing", "Research"],
    subjects: ["History", "Literature"],
    links: [],
    projects: [
      {
        title: "Village Voices",
        description: "Archive of 25 recorded interviews with transcripts.",
        tags: ["History", "Archive"],
      },
    ],
    research: [],
  },
  {
    slug: "dev-testani",
    fullName: "Dev Testani",
    headline: "Writes web apps that help classmates plan study schedules",
    school: "Northbrook Public School",
    grade: 10,
    location: "Pune, India",
    bio: "Dev likes turning school problems into small, useful websites.",
    skills: ["JavaScript", "React", "Node.js", "Figma"],
    subjects: ["Computer Science"],
    links: [{ label: "GitHub", url: "https://github.com/example-dev" }],
    hidden: ["school"],
    projects: [
      {
        title: "StudyGrid",
        description: "Timetable planner used by 120 students at his school.",
        url: "https://example.com/studygrid",
        tags: ["Web", "Productivity"],
      },
    ],
    research: [],
  },
  {
    slug: "ananya-sample",
    fullName: "Ananya Sample",
    headline: "Investigating microplastics in coastal sand samples",
    school: "Seaside Senior Secondary",
    grade: 11,
    location: "Kochi, India",
    bio: "Ananya collects sand samples on weekends and counts microplastic particles under a microscope.",
    skills: ["Microscopy", "Data Analysis", "Python"],
    subjects: ["Environmental Science", "Chemistry"],
    links: [],
    projects: [
      {
        title: "Shoreline Sampler",
        description: "Sampling protocol and dataset across six beaches.",
        tags: ["Climate", "Fieldwork"],
      },
    ],
    research: [
      {
        title: "Microplastic density along the Kerala coast",
        summary: "Counted particles per kg of sand at six beaches over four months.",
        year: 2026,
      },
    ],
  },
  {
    slug: "vihaan-dummy",
    fullName: "Vihaan Dummy",
    headline: "Explores number theory puzzles and writes proofs for fun",
    school: "Riverside Academy",
    grade: 9,
    location: "Hyderabad, India",
    bio: "Vihaan publishes short write-ups of olympiad-style problems.",
    skills: ["LaTeX", "Problem Solving", "Python"],
    subjects: ["Mathematics"],
    links: [{ label: "Blog", url: "https://example.com/vihaan" }],
    hidden: ["grade"],
    projects: [
      {
        title: "Prime Gaps Notebook",
        description: "Visual exploration of gaps between primes below one million.",
        tags: ["Math", "Visualisation"],
      },
    ],
    research: [],
  },
  {
    slug: "sara-fakeheim",
    fullName: "Sara Fakeheim",
    headline: "Uses drones and image analysis to count trees in her town",
    school: "Hillview School",
    grade: 12,
    location: "Dehradun, India",
    bio: "Sara maps tree cover to help her municipality plan new plantations.",
    skills: ["Python", "Computer Vision", "QGIS"],
    subjects: ["Environmental Science", "Computer Science"],
    links: [{ label: "GitHub", url: "https://github.com/example-sara" }],
    projects: [
      {
        title: "CanopyCount",
        description: "Tree counting from drone images with a small segmentation model.",
        tags: ["ML", "Climate"],
      },
    ],
    research: [
      {
        title: "Urban canopy change 2020-2026",
        summary: "Measured tree-cover change across 12 neighbourhoods from aerial imagery.",
        year: 2026,
      },
    ],
  },
];

async function main() {
  for (const s of STUDENTS) {
    const email = `${s.slug}@example.com`;
    const user = await prisma.user.upsert({
      where: { email },
      create: { email, name: s.fullName },
      update: { name: s.fullName },
    });

    const data = {
      slug: s.slug,
      status: "PUBLISHED" as const,
      directoryConsent: true,
      consentUpdatedAt: new Date(),
      isBuildemicsResearcher: !!s.researcher,
      researcherSince: s.researcher ? new Date() : null,
      programmeName: s.researcher ?? null,
      fullName: s.fullName,
      headline: s.headline,
      school: s.school,
      grade: s.grade,
      location: s.location,
      bio: s.bio,
      skills: s.skills,
      subjects: s.subjects,
      links: s.links,
      hiddenFields: s.hidden ?? [],
      publishedAt: new Date(),
    };
    const profile = await prisma.profile.upsert({
      where: { userId: user.id },
      create: { ...data, userId: user.id },
      update: data,
    });

    await prisma.project.deleteMany({ where: { profileId: profile.id } });
    await prisma.researchItem.deleteMany({ where: { profileId: profile.id } });
    await prisma.project.createMany({
      data: s.projects.map((p, i) => ({
        profileId: profile.id,
        title: p.title,
        description: p.description,
        url: p.url ?? null,
        tags: p.tags,
        order: i,
      })),
    });
    await prisma.researchItem.createMany({
      data: s.research.map((r, i) => ({
        profileId: profile.id,
        title: r.title,
        summary: r.summary,
        mentor: r.mentor ?? null,
        year: r.year ?? null,
        order: i,
      })),
    });

    const full = await prisma.profile.findUniqueOrThrow({
      where: { id: profile.id },
      include: { projects: { orderBy: { order: "asc" } }, research: { orderBy: { order: "asc" } } },
    });
    await prisma.profile.update({
      where: { id: profile.id },
      data: { searchText: buildSearchText(toPublicProfile(full)) },
    });
  }
  console.log(
    `Seeded ${STUDENTS.length} fictional students. Run "npm run embeddings:backfill" to enable semantic search on them.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
