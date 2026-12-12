export const TYPEWRITER_ROLES = [
  "an Architect.",
  "a Builder.",
  "a Signing Authority.",
  "Naga Chethan.",
];

export const METRICS = [
  { value: "400k+", label: "Eng. Hours Tracked" },
  { value: "100+", label: "Engineers Led" },
  { value: "8 SOI", label: "Audits (4 Contrib · 3 Pres · 1 Lead)" },
  { value: "DAL A–D", label: "& TQL-5 Tool Qualification" },
];

export interface Milestone {
  year: string;
  level: string;
  progress: number;
  title: string;
  org?: string;
  description: string;
  lessonLabel: string;
  lesson: string;
  skills: string[];
  achievements: string[];
  highlight?: boolean;
}

export const TIMELINE_MILESTONES: Milestone[] = [
  {
    year: "2014",
    level: "LVL 01 · IGNITION",
    progress: 20,
    title: "The Product Innovator",
    description:
      "It started with soldering irons and PIC16 chips. Building 16-channel home automation systems and commercial POS Android apps from scratch.",
    lessonLabel: "The Lesson",
    lesson: '"How to connect code to the physical world."',
    skills: ["PIC16 Microcontrollers", "Embedded C", "Android / Java", "PCB & Hardware"],
    achievements: ["16-Ch Home Automation", "Commercial POS App"],
  },
  {
    year: "2016",
    level: "LVL 02 · SAFETY CRITICAL",
    progress: 40,
    title: "The Safety Specialist",
    org: "Collins Aerospace",
    description:
      "Transitioned to Avionics. Cleared SOI #3 Audits for the IHDC Fire Protection System.",
    lessonLabel: "The Lesson",
    lesson: '"Working code isn\'t enough; it must be safe."',
    skills: ["DO-178B/C", "SOI #3 Audits", "Verification & Traceability"],
    achievements: ["IHDC Fire Protection Certified", "100% Audit Pass"],
  },
  {
    year: "2018",
    level: "LVL 03 · SCALE & TOOLING",
    progress: 60,
    title: "The Automation Architect",
    org: "Collins Aerospace",
    description:
      "Architected LabVIEW wrappers for the Boeing 777X, reducing manual testing by 65%.",
    lessonLabel: "The Lesson",
    lesson: '"Scale comes from building tools, not just running tests."',
    skills: ["LabVIEW Architecture", "Test Automation", "Boeing 777X Systems"],
    achievements: ["-65% Manual Testing Effort", "Reusable Wrapper Framework"],
  },
  {
    year: "2021",
    level: "LVL 04 · SYSTEMS & PMO",
    progress: 80,
    title: "The Solo Architect & PMO",
    org: "Airbus",
    description:
      "Built the BITE Partition (DAL D) from zero while simultaneously building the PMO infrastructure to track 120 engineers.",
    lessonLabel: "The Lesson",
    lesson: '"I can architect the product AND the business."',
    skills: ["ARINC 653 (A653)", "DAL D Architecture", "Google Apps Script PMO"],
    achievements: ["BITE Partition from Zero", "120-Engineer PMO Ecosystem"],
  },
  {
    year: "NOW",
    level: "LVL 05 · COMMAND",
    progress: 100,
    title: "The Signing Authority",
    org: "Airbus Group India",
    description:
      "Integration Lead for Flight Warning Systems. Secured 10,000-hour budgets for M3 Maturity. Delivering TQL-5 Tools in 2 months.",
    lessonLabel: "The Status",
    lesson: '"Defining the strategy and signing off on safety."',
    skills: ["Signing Authority (DAL A–D)", "Multi-Core CBD", "TQL-5 Tooling", "GenAI Agents"],
    achievements: ["8 SOI Audits (100% Pass)", "10,000-Hr Budget Secured", "TQL-5 Tool in 2 Months"],
    highlight: true,
  },
];

export interface ChronicleSection {
  heading: string;
  body: string;
  bullets?: { label: string; text: string }[];
}

export interface Chronicle {
  id: string;
  badge: string;
  title: string;
  summary: string;
  modalTitle: string;
  icon: "search" | "layers" | "cpu";
  sections: ChronicleSection[];
}

export const CHRONICLES: Chronicle[] = [
  {
    id: "probe-scade",
    badge: "Tooling Innovation",
    title: "PROBE & SCADE NG",
    summary:
      "How I reduced document search time from 5 days to 4 hours for 120 engineers.",
    modalTitle: "The Search Engine for Engineering (PROBE)",
    icon: "search",
    sections: [
      {
        heading: 'The Problem: The "Spider Web"',
        body: "Component-Based Development (CBD) created a massive complexity issue. We had 40 components, each with 30+ documents and 5,000+ tests. Navigating trace dependencies took engineers 3 to 5 days.",
      },
      {
        heading: "The Solution: PROBE",
        body: 'I architected PROBE (Project Repository Observation and Browsing Engine). It uses a "Building Blocks" architecture to index Word/PDF specifications into HTML.',
        bullets: [
          { label: "Impact", text: "Search time reduced to 4 hours." },
          { label: "Scale", text: '"The Google" for 120 engineers.' },
          { label: "Compliance", text: "Fully DO-178 compliant." },
        ],
      },
      {
        heading: "Bonus: SCADE NG Checker",
        body: "In late 2025, I delivered a TQL-5 Qualified Tool in just 2 months. It performs 40 checks on 5,000 auto-generated files, verifying the integrity of the SCADE-to-C pipeline.",
      },
    ],
  },
  {
    id: "pmo-ecosystem",
    badge: "Operational Strategy",
    title: "The PMO Ecosystem",
    summary:
      "Managing 400,000 engineering hours with Google Sheets and zero code changes.",
    modalTitle: "The Chaos Tamer (PMO Infrastructure)",
    icon: "layers",
    sections: [
      {
        heading: "The Problem: Operational Fog",
        body: 'Managing 120 engineers across 6 teams led to chaos. Customer confirmations were delayed, and "Planned vs. Actual" data was non-existent.',
      },
      {
        heading: "The Solution: The Ecosystem",
        body: "I built a 3-Tier Infrastructure using Google Apps Script:",
        bullets: [
          { label: "Executive Dashboard", text: "Budgets & Strategy." },
          { label: "Team Trackers", text: "Task decomposition." },
          { label: "Effort Logger", text: "Daily logs from 200+ engineers." },
        ],
      },
      {
        heading: "The Result",
        body: 'The system tracked 400,000+ hours and survived 90% staff turnover without a single line of code change. It is now the "Source of Truth" for department productivity.',
      },
    ],
  },
  {
    id: "genai-automation",
    badge: "Digital Transformation",
    title: "GenAI & Automation",
    summary:
      "Solving a 6-year backlog by automating tests on real target hardware.",
    modalTitle: "Solving the 6-Year Bottleneck",
    icon: "cpu",
    sections: [
      {
        heading: "The Problem: Manual Regression",
        body: "Testing on Real Target Hardware was stuck in manual execution for 6 years due to complex technical bottlenecks. It was slow and error-prone.",
      },
      {
        heading: "The Solution: 100% Automation & AI",
        body: "I resolved 6 critical technical blockers to achieve 100% Automated Testing on the CBD environment. Furthermore, I pioneered the use of GenAI (Gemini/Ollama) agents to assist in debugging logs, reducing root-cause analysis time by 30%.",
      },
    ],
  },
];

export const EXPERTISE = [
  {
    title: "Regulatory Authority",
    description:
      "Experienced across DAL A, B, C, and D systems with TQL-5 tool qualifications. 8 EASA/FAA SOI Audits (4 as Contributor, 3 as Presenter, 1 as Integration Lead) with a 100% pass record.",
  },
  {
    title: "Technical Architecture",
    description:
      "Deep expertise in A653 Partitioning, PowerPC, Multi-Core CBD, and TQL-5 Tool Qualification.",
  },
  {
    title: "Operational Strategy",
    description:
      "Architect of the PMO Ecosystem tracking 400k+ hours. Specialist in budget security and resource scaling.",
  },
];

export const CONTACT = {
  heading: "Ready to Engineer the Future?",
  subtitle:
    "Open for Director of Engineering, Principal Architect, and Strategic Advisory roles.",
  email: "naga.chetu28@gmail.com",
  linkedin: "https://linkedin.com/in/nagachethan",
  github: "https://github.com/YenSeaT",
  resumeUrl: "/Naga_Chethan_Resume.pdf",
  detailedResumeUrl: "/Naga_Chethan_Resume_Detailed.pdf",
};
