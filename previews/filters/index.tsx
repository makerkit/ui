"use client";
import { Examples } from "./shell";
import { Sales } from "./sales";
import { Customers } from "./customers";
import { Projects } from "./projects";
import { Lab } from "./lab";
import Minimal from "./minimal";
export default function Filters() {
  return (
    <Examples
      examples={{
        Deals: <Sales />,
        Customers: <Customers />,
        Projects: <Projects />,
        Minimal: <Minimal />,
        Scenarios: <Lab />,
        "1,000 deals": <Sales large />,
      }}
    />
  );
}
