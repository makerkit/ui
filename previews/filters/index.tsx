'use client';
import { Customers } from './customers';
import { Lab } from './lab';
import Minimal from './minimal';
import { Projects } from './projects';
import { Sales } from './sales';
import { Examples } from './shell';
export default function Filters() {
  return (
    <Examples
      examples={{
        Deals: <Sales />,
        Customers: <Customers />,
        Projects: <Projects />,
        Minimal: <Minimal />,
        Scenarios: <Lab />,
        '1,000 deals': <Sales large />,
      }}
    />
  );
}
