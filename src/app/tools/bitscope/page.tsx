import type { Metadata } from "next";
import { BitScopeStudio } from "@/components/tools/bitscope/BitScopeStudio";

export const metadata: Metadata = {
  title: "BitScope — Protocol & Bitfield Decoder | Yensea Tools",
  description:
    "100% offline avionics & automotive protocol decoder: ARINC 429, CAN / CAN FD (+ local .dbc), UDS (ISO 14229), custom bitfields, and CRC-8/16/32.",
  alternates: {
    canonical: "https://yensea.com/tools/bitscope/",
  },
};

export default function BitScopePage() {
  return <BitScopeStudio />;
}
