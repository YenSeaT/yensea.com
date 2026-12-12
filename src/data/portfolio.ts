export const TYPEWRITER_ROLES = [
  "an Architect.",
  "a Builder.",
  "a Signing Authority.",
  "Naga Chethan.",
];

export const METRICS = [
  { value: "400k+", label: "Eng. Hours Tracked", type: "hours" as const },
  { value: "₹1.5–3 Cr+", label: "Business Value · 30% Efficiency", type: "value" as const },
  { value: "8 SOI", label: "Audits", type: "soi" as const },
  { value: "DAL A–D", label: "& 4× TQL-5 Toolchains (2026)", type: "dal" as const },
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
      "Transitioned to Avionics. Cleared SOI #3 Audits for the IHDC Fire Protection System and multi-customer flight deck platforms.",
    lessonLabel: "The Lesson",
    lesson: '"Working code isn\'t enough; it must be safe."',
    skills: ["DO-178B/C", "SOI #3 & #4 Audits", "Requirements Traceability"],
    achievements: ["5 FAA Audits (100% Pass)", "IHDC & COMAC Support"],
  },
  {
    year: "2018",
    level: "LVL 03 · SCALE & TOOLING",
    progress: 60,
    title: "The Automation Architect",
    org: "Collins Aerospace",
    description:
      "Architected LabVIEW/TestStand HIL wrappers for Boeing 777x & 737 DLODS/FODS (DAL A/B), cutting manual testing by 65% and defect escapes by 95%.",
    lessonLabel: "The Lesson",
    lesson: '"Scale comes from building tools, not just running tests."',
    skills: ["LabVIEW / TestStand", "HIL Simulation", "Boeing 777x / 737 (DAL A/B)"],
    achievements: ["-65% Manual Testing", "-95% Defect Escapes · $30k+/yr Saved"],
  },
  {
    year: "2020",
    level: "LVL 04 · SYSTEMS & PMO",
    progress: 80,
    title: "The Solo Architect & PMO",
    org: "Airbus Group India (Jan 2020)",
    description:
      "Built the BITE Partition (DAL D) from zero while simultaneously architecting the PMO & Looker Studio analytics ecosystem across 150+ teams (2,300+ engineers).",
    lessonLabel: "The Lesson",
    lesson: '"I can architect the product AND the business."',
    skills: ["ARINC 653 (A653)", "DAL D Architecture", "Google Apps Script & Looker Studio"],
    achievements: ["Spot Award (150+ Teams)", "2,000+ Eng. Hours Saved"],
  },
  {
    year: "NOW",
    level: "LVL 05 · COMMAND",
    progress: 100,
    title: "The Signing Authority",
    org: "Airbus Group India",
    description:
      "Senior Integration Lead & Technical Advisor for Flight Warning Systems (FWC SA NG). Delivered 2 zero-defect builds, 30% effort reduction, and leading 4 toolchains towards TQL-5 qualification in 2026 (2 incremental + 2 newly developed).",
    lessonLabel: "The Status",
    lesson: '"Defining the strategy and signing off on safety."',
    skills: ["Signing Authority (DAL A–D)", "ARINC 429 / 709 / 661", "4× TQL-5 Toolchains (2026)", "GenAI Agents"],
    achievements: ["Project of the Year (2024)", "8 SOI Audits (7/8 Green · 1 Amber)", "4 TQL-5 Toolchains (2 New · 2 Incr.)"],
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
        heading: "DO-330 Toolchain (2026): 4× TQL-5 Qualifications",
        body: "Leading 4 toolchains towards DO-330 TQL-5 qualification in 2026—2 incremental toolchain upgrades and 2 newly developed toolchains (including SCADE NG Checker performing 40 checks across 5,000 auto-generated files).",
      },
    ],
  },
  {
    id: "pmo-ecosystem",
    badge: "Operational Strategy",
    title: "The PMO & Analytics Ecosystem",
    summary:
      "Managing 400k+ engineering hours and consolidating 150+ teams (2,300+ engineers) in 2 weeks.",
    modalTitle: "The Chaos Tamer (PMO & Enterprise Analytics)",
    icon: "layers",
    sections: [
      {
        heading: "The Problem: Operational Fog",
        body: 'Managing 80–120+ engineers across cross-functional teams led to delayed customer confirmations, fragmented spreadsheets, and 3–4 hour Finance analysis turnarounds.',
      },
      {
        heading: "The Solution: 3-Tier PMO + Looker Studio",
        body: "Built a 3-Tier Infrastructure in Google Apps Script plus an Enterprise Analytics Dashboard (Apps Script + Looker Studio) in 2 weeks:",
        bullets: [
          { label: "Executive Dashboard", text: "Budgets, ₹80+ lakhs annual value & strategy." },
          { label: "Enterprise Scale", text: "Consolidated 150+ teams (2,300+ engineers) from hours to minutes." },
          { label: "Zero Code Maintenance", text: "Survived 90% staff turnover tracking 400k+ hours." },
        ],
      },
      {
        heading: "Recognition",
        body: "Earned the Airbus Spot Award (Nov 2024) for innovation, execution speed, and strategic business impact.",
      },
    ],
  },
  {
    id: "genai-automation",
    badge: "Digital Transformation",
    title: "GenAI & Automation",
    summary:
      "Solving a 6-year backlog, cutting manual testing by 65%, and pioneering GenAI debugging.",
    modalTitle: "Solving the 6-Year Bottleneck",
    icon: "cpu",
    sections: [
      {
        heading: "The Problem: Manual Regression",
        body: "Testing on Real Target Hardware was stuck in manual execution for 6 years due to complex technical bottlenecks. It was slow, costly, and error-prone.",
      },
      {
        heading: "The Solution: 100% Automation & AI",
        body: "Resolved 6 critical technical blockers to achieve 100% Automated Testing on the CBD environment, reduced partition integration cycle time by 25% (2,000+ hours saved), and integrated GenAI (Gemini/Ollama) agents to cut debugging cycle time by 30% and boost forecast accuracy by 40%.",
      },
    ],
  },
];

export const AVIONICS_SYSTEMS = [
  {
    system: "Flight Warning System (FWS)",
    dal: "DAL C",
    specialization: "Integrated monitoring, alerting, pilot interfaces",
    programs: "Airbus FWC SA NG (Lead Architect, ongoing)",
  },
  {
    system: "Fire Detection (DLODS / FODS)",
    dal: "DAL A/B",
    specialization: "Hardware-software integration, Display Logic",
    programs: "Boeing 737 / 777x (SOI 3/4 Certification Lead)",
  },
  {
    system: "Integrated Displays (IHDC)",
    dal: "DAL B",
    specialization: "Hardware controller, display logic, multi-customer HIL",
    programs: "IHDC Multi-Customer & COMAC Platforms",
  },
  {
    system: "Built-In Test (BITE)",
    dal: "DAL D",
    specialization: "Self-diagnostics, A653 partition integration",
    programs: "FWS BITE & Multi-Platform Implementations",
  },
];

export const AWARDS = [
  {
    title: "Project of the Year",
    org: "Airbus · 2024",
    detail: "FWS program delivery excellence, 2 zero-defect builds, 100% on-time delivery & digital transformation.",
  },
  {
    title: "Spot Award — Enterprise Analytics",
    org: "Airbus · Nov 2024",
    detail: "Built Google Apps Script + Looker Studio dashboard for 150+ teams (2,300+ engineers) in 2 weeks.",
  },
  {
    title: "Best Performer (4 Consecutive Years)",
    org: "Collins Aerospace · 2015–2019",
    detail: "Sustained technical excellence, leadership impact, and multi-program execution.",
  },
  {
    title: "Partner Award",
    org: "Collins Aerospace · 2018",
    detail: "Automated test equipment development exported from India and deployed at Collins North Carolina.",
  },
  {
    title: "Spot Award — Test Automation",
    org: "Collins Aerospace",
    detail: "Semi-automated test execution eliminating human error and saving $30,000+ annually.",
  },
];

export const EDUCATION = [
  {
    degree: "M.Tech in Embedded Systems",
    school: "BITS Pilani (2017–2020)",
    focus: "Safety-Critical Systems & Real-Time OS",
  },
  {
    degree: "B.E. in Electronics & Communication",
    school: "Visvesvaraya Technological University (2010–2014)",
    focus: "GPA: 75.85%",
  },
];

export const CERTIFICATIONS = [
  "DO-178B/C (DAL A–D)",
  "DO-254 Hardware Assurance",
  "DO-330 (4× TQL-5 in 2026)",
  "EASA / FAA SOI Audits",
  "ARINC 653 RTOS",
  "ARINC 429 / 709 / 661",
  "LabVIEW & TestStand Adv.",
  "Robot Framework · DOORS",
];

export const EXPERTISE = [
  {
    title: "Regulatory Authority",
    description:
      "Experienced across DAL A, B, C, and D systems—leading 4 toolchains towards DO-330 TQL-5 qualification in 2026 (2 incremental, 2 newly developed). 8 EASA/FAA SOI Audits (4 Contributor, 3 Presenter, 1 Integration Lead) with 7/8 Green & 1 Amber.",
  },
  {
    title: "Technical Architecture",
    description:
      "Deep expertise in A653 RTOS partitioning, ARINC 429/709/661, PowerPC, Multi-Core CBD, HIL simulation, and zero-defect embedded avionics integration.",
  },
  {
    title: "Operational Strategy & ROI",
    description:
      "Delivered ₹1.5–3 Cr+ cumulative business value, 30% engineering effort reduction, Looker Studio analytics across 150+ teams (2,300+ engineers), and mentored 20+ engineers.",
  },
];

export const CONTACT = {
  heading: "Ready to Engineer the Future?",
  subtitle:
    "Open for Senior/Principal TPM, VP Engineering, Principal Architect, and Strategic Advisory roles · Bangalore, India (1-month notice).",
  email: "naga.chetu28@gmail.com",
  linkedin: "https://linkedin.com/in/nagachethan",
  github: "https://github.com/YenSeaT",
  resumeUrl: "/Naga_Chethan_Resume.pdf",
  detailedResumeUrl: "/Naga_Chethan_Resume_Detailed.pdf",
};
