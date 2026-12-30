'use client';
import { useState } from 'react';

import {
  PropertyList,
  PropertyGroup,
  Property,
  EditableProperty,
} from '@kit/properties';

export default function Customer() {
  const [name, rename] = useState('Northstar');
  const [active, change] = useState(false);

  return (
    <PropertyGroup title="Customer" collapsible>
      <PropertyList density="compact" labelWidth="38%">
        <Property label="Website">northstar.example</Property>
        <EditableProperty
          label="Name"
          type="text"
          value={name}
          required
          onSave={rename}
        />
        <EditableProperty
          label="Active"
          type="boolean"
          value={active}
          onSave={change}
        />
      </PropertyList>
    </PropertyGroup>
  );
}
