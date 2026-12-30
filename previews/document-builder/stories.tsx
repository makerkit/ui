import Commercial from './commercial';
import Example from './index';
import Notice from './notice';
export default [
  {
    name: 'Client proposal',
    render: Example,
    prompt:
      'Use DocumentBuilder from @kit/document-builder. Keep the draft in app state. Save against the captured version, reauthorize changes on the server and freeze a copy of the draft and approved values before publishing. Reject unknown merge fields before sending. Render the snapshot with DocumentPreview.',
  },
  {
    name: 'Commercial proposal',
    render: Commercial,
    prompt:
      'Use DocumentBuilder from @kit/document-builder with typed pricing and signature blocks. Lock approved terms and validate the draft on the server. Resolve client and deadline fields before rendering the immutable proposal.',
  },
  {
    name: 'Spanish notice',
    render: Notice,
    prompt:
      'Use DocumentBuilder from @kit/document-builder with a Spanish translator and reference block. Preserve unknown blocks while their definitions are unavailable. Add an inspector action to append a closing line.',
  },
];
