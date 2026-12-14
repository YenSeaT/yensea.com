import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const SITE_URL = "https://yensea.com";
const SITE_TITLE = "Yensea | Strategic Avionics Leadership";
const SITE_DESCRIPTION =
  "Portfolio of Naga Chethan P M — Senior Technical Program Manager, Avionics Architect, and Signing Authority specializing in safety-critical aviation systems (DO-178B/C, DO-254, DO-330).";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  keywords: [
    "Naga Chethan P M",
    "Yensea",
    "Avionics Architect",
    "Technical Program Manager",
    "DO-178B",
    "DO-178C",
    "DO-254",
    "DO-330",
    "ARINC 653",
    "Safety-Critical Systems",
    "Aerospace Engineering",
  ],
  authors: [{ name: "Naga Chethan P M", url: SITE_URL }],
  creator: "Naga Chethan P M",
  alternates: {
    canonical: `${SITE_URL}/`,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: `${SITE_URL}/`,
    siteName: "Yensea",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: "Yensea",
      description: SITE_DESCRIPTION,
      inLanguage: "en",
    },
    {
      "@type": "ProfilePage",
      "@id": `${SITE_URL}/#profilepage`,
      url: `${SITE_URL}/`,
      name: SITE_TITLE,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      mainEntity: { "@id": `${SITE_URL}/#person` },
    },
    {
      "@type": "Person",
      "@id": `${SITE_URL}/#person`,
      name: "Naga Chethan P M",
      alternateName: "Yensea",
      url: `${SITE_URL}/`,
      jobTitle: "Senior Technical Program Manager & Avionics Architect",
      description: SITE_DESCRIPTION,
      sameAs: [
        "https://linkedin.com/in/nagachethan",
        "https://github.com/YenSeaT",
      ],
      knowsAbout: [
        "Avionics Architecture",
        "DO-178B/C",
        "DO-254",
        "DO-330",
        "ARINC 653",
        "Safety-Critical Systems",
        "Technical Program Management",
      ],
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} dark scroll-smooth antialiased`}
    >
      <body className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] font-sans transition-colors duration-300 selection:bg-[var(--accent-soft)]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
