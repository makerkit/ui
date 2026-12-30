'use client';
import { Gallery } from './gallery';
import { DealsTable } from './table';
export const pipeline = { Table: DealsTable };
export default function Preview() {
  return <Gallery {...pipeline} />;
}
