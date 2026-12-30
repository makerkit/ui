'use client';
import { Lab } from './lab';
import Minimal from './minimal';
import { Projects } from './projects';
import { Examples } from './shell';
export default function Filters() {
  return (
    <Examples
      examples={{
        Projects: <Projects />,
        Minimal: <Minimal />,
        Scenarios: <Lab />,
      }}
    />
  );
}
