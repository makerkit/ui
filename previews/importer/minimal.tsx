'use client';
import { useState } from 'react';

import { FileDropzone } from '@kit/importer';
export default function Minimal() {
  const [files, change] = useState<File[]>([]);
  return <FileDropzone files={files} onChange={change} />;
}
