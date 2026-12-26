"use client";
import { Examples } from "./shell";
import { Projects } from "./projects";
import { Lab } from "./lab";
import Minimal from "./minimal";
export default function Filters() {
  return (
    <Examples examples={{ Projects: <Projects />, Minimal: <Minimal />, Scenarios: <Lab /> }} />
  );
}
