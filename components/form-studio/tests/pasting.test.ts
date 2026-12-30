import { describe, expect, it } from 'vite-plus/test';

import { exportHtml } from '@kit/editor/html';

import { tools } from '../src/model';
import { readLines } from '../src/questionnaire';

const clipboard = (plain: string, html: string) => ({
  getData: (type: string) =>
    ({ 'text/plain': plain, 'text/html': html })[type] ?? '',
});

/** What the author gets, one entry for each block. */
const pasted = (plain: string, html: string) =>
  readLines(clipboard(plain, html), tools()).map((line) => {
    if (line.kind === 'field')
      return (
        '? ' +
        line.field.label +
        ('options' in line.field
          ? ': ' + line.field.options.map((o) => o.label).join(', ')
          : '')
      );

    return line.rich
      ? exportHtml(line.rich)
          .replace(/ target="[^"]*" rel="[^"]*"/g, '')
          .replace(' start="1"', '')
      : (line.kind === 'heading' ? '# ' : '') + line.text;
  });

const LIST = '<ul><li>One<ul><li>Nested</li></ul></li><li>Two</li></ul>';

const WORDS =
  'Some <a href="https://example.com/a">link</a> and <em>italic</em>';

// Shortened copies of what each program puts on the clipboard.
const google = `<meta charset='utf-8'><meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1f"><h2 dir="ltr" style="line-height:1.38;margin-top:18pt;"><span style="font-size:16pt;font-family:Arial,sans-serif;font-weight:400;font-style:normal;text-decoration:none;">Schedule</span></h2><p dir="ltr" style="line-height:1.38;"><span style="font-size:11pt;font-weight:400;font-style:normal;text-decoration:none;">Some </span><a href="https://example.com/a" style="text-decoration:none;"><span style="color:#1155cc;font-weight:400;text-decoration:underline;text-decoration-skip-ink:none;">link</span></a><span style="font-weight:400;"> and </span><span style="font-weight:400;font-style:italic;">italic</span></p><p dir="ltr"><span style="font-weight:700;">Bold</span><span style="font-weight:400;"> end</span></p><ul style="margin-top:0;"><li dir="ltr" aria-level="1" style="list-style-type:disc;"><p dir="ltr" role="presentation"><span style="font-weight:400;">One</span></p></li><ul style="margin-top:0;"><li dir="ltr" aria-level="2"><p dir="ltr" role="presentation"><span>Nested</span></p></li></ul><li dir="ltr" aria-level="1"><p dir="ltr" role="presentation"><span>Two</span></p></li></ul><br><div dir="ltr" style="margin-left:0pt;" align="left"><table style="border:none;"><colgroup><col width="301"><col></colgroup><tbody><tr style="height:0pt"><td style="border-left:solid #000 1pt;"><p dir="ltr"><span style="font-weight:700;">Day</span></p></td><td><p dir="ltr"><span style="font-weight:700;">Talk</span></p></td></tr><tr><td><p dir="ltr"><span>Mon</span></p></td><td><p dir="ltr"><span>React</span></p></td></tr></tbody></table></div></b><br class="Apple-interchange-newline">`;

const word = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta http-equiv=Content-Type content="text/html; charset=utf-8"><style><!--
 /* Font Definitions */ p.MsoNormal {margin:0cm;}
--></style></head>
<body lang=EN-US style='tab-interval:36.0pt'><!--StartFragment-->
<h2>Schedule<o:p></o:p></h2>
<p class=MsoNormal>Some <a href="https://example.com/a">link</a> and
<i>italic</i><o:p></o:p></p>
<p class=MsoNormal><b>Bold</b> end<o:p></o:p></p>
<p class=MsoNormal><o:p>&nbsp;</o:p></p>
<p class=MsoListParagraphCxSpFirst style='text-indent:-18.0pt;mso-list:l0 level1 lfo1'><![if !supportLists]><span style='font-family:Symbol'><span style='mso-list:Ignore'>·<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp; </span></span></span><![endif]>One<o:p></o:p></p>
<p class=MsoListParagraphCxSpMiddle style='margin-left:72.0pt;mso-list:l0 level2 lfo1'><!--[if !supportLists]--><span style='font-family:"Courier New"'><span style='mso-list:Ignore'>o<span>&nbsp;&nbsp; </span></span></span><!--[endif]-->Nested<o:p></o:p></p>
<p class=MsoListParagraphCxSpLast style='mso-list:l0 level1 lfo1'><!--[if !supportLists]--><span style='mso-list:Ignore'>·<span>&nbsp; </span></span><!--[endif]-->Two<o:p></o:p></p>
<table class=MsoTableGrid border=1><tr style='mso-yfti-irow:0'><td width=301 valign=top><p class=MsoNormal><b>Day<o:p></o:p></b></p></td>
<td width=301><p class=MsoNormal><b>Talk<o:p></o:p></b></p></td></tr>
<tr><td><p class=MsoNormal>Mon<o:p></o:p></p></td><td><p class=MsoNormal>React<o:p></o:p></p></td></tr></table>
<!--EndFragment--></body></html>`;

const notion = `<meta charset='utf-8'><!-- notionvc: 5a0c --><h2>Schedule</h2>\n<p>Some <a href="https://example.com/a">link</a> and <em>italic</em></p>\n<p><strong>Bold</strong> end</p>\n<ul>\n<li>One\n<ul>\n<li>Nested</li>\n</ul>\n</li>\n<li>Two</li>\n</ul>\n<table><thead><tr><th>Day</th><th>Talk</th></tr></thead><tbody><tr><td>Mon</td><td>React</td></tr></tbody></table>`;

const chrome = `<meta charset='utf-8'><div class="post" style="color: rgb(0, 0, 0); font-weight: 400; font-style: normal; text-decoration-style: initial;"><section><h2 style="font-weight: 600;">Schedule</h2><p>Some <a href="https://example.com/a">link</a> and <i>italic</i></p><p><b>Bold</b> end</p></section><div><ul><li>One<ul><li>Nested</li></ul></li><li>Two</li></ul></div><table><tbody><tr><th>Day</th><th>Talk</th></tr><tr><td>Mon</td><td>React</td></tr></tbody></table></div>`;

const page = [
  '# Schedule',
  '<p>' + WORDS + '</p>',
  '<p><strong>Bold</strong> end</p>',
  LIST,
  '<p><strong>Day</strong> · <strong>Talk</strong></p>',
  'Mon · React',
];

describe('formatted text from other programs', () => {
  it.each([
    [
      'Google Docs',
      'Schedule\nSome link and italic\nBold end\nOne\nNested\nTwo\n\nDay\nTalk\nMon\nReact',
      google,
    ],
    [
      'Word',
      'Schedule\r\nSome link and italic\r\nBold end\r\n\r\n·\tOne\r\no\tNested\r\n·\tTwo\r\nDay\tTalk\r\nMon\tReact\r\n',
      word,
    ],
    [
      'Notion',
      '## Schedule\n\nSome [link](https://example.com/a) and *italic*\n\n**Bold** end\n\n- One\n    - Nested\n- Two\n\n| Day | Talk |\n| --- | --- |\n| Mon | React |',
      notion,
    ],
    [
      'Chrome',
      'Schedule\nSome link and italic\n\nBold end\n\nOne\nNested\nTwo\nDay\tTalk\nMon\tReact',
      chrome,
    ],
    ['a plain copy with only some of it', 'Day\tTalk\nMon\tReact', chrome],
    ['a plain copy on one line', 'DayTalkMonReact', chrome],
  ])('%s', (_, plain, html) => {
    expect(pasted(plain, html)).toEqual(page);
  });

  it('keeps numbers, quotes, code and lines of one paragraph', () => {
    expect(
      pasted(
        '1.\tFirst\n2.\tSecond',
        `<p class=MsoListParagraph style='mso-list:l1 level1 lfo2'><span style='mso-list:Ignore'>1.<span>&nbsp; </span></span>First</p><p class=MsoListParagraph style='mso-list:l1 level1 lfo2'><span style='mso-list:Ignore'>2.</span>Second</p>`,
      ),
    ).toEqual(['<ol><li>First</li><li>Second</li></ol>']);

    expect(
      pasted(
        'Quote\ncode\nBold\nnext',
        '<blockquote>Quote</blockquote><pre>code</pre><p><b>Bold</b><br>next</p>',
      ),
    ).toEqual([
      '<blockquote>Quote</blockquote>',
      expect.stringContaining('code'),
      '<p><strong>Bold</strong></p>',
      'next',
    ]);
  });

  it('reads questions and formatting from the same text', () => {
    expect(
      pasted(
        'Please read this first.\n1. How did you hear about us? *\n- Friend\n- Search\n2. Your email address *',
        '<p>Please <b>read</b> this first.</p><ol><li>How did you hear about us? *<ul><li>Friend</li><li>Search</li></ul></li><li>Your email address *</li></ol>',
      ),
    ).toEqual([
      '<p>Please <strong>read</strong> this first.</p>',
      '? How did you hear about us?: Friend, Search',
      '? Your email address',
    ]);
  });

  it('keeps the plain text when the formatted one lacks words', () => {
    expect(pasted('One\nTwo three', '<p><b>One</b></p>')).toEqual([
      'One',
      'Two three',
    ]);
  });
});

describe('scales', () => {
  const read = (text: string) =>
    readLines(clipboard(text, ''), tools()).map((line) =>
      line.kind === 'field'
        ? [
            line.field.label,
            line.field.type,
            line.look?.variant,
            line.field.type === 'rating'
              ? line.field.max
              : 'constraints' in line.field && line.field.constraints,
          ]
        : line.text,
    );

  const limits = (min: number, max: number) => ({ min, max, integer: true });

  it.each([
    [
      '4. How likely are you to recommend us? (0-10)',
      ['How likely are you to recommend us?', 'number', 'scale', limits(0, 10)],
    ],
    ['Rate the food (1-5)', ['Rate the food', 'rating', 'scale', 5]],
    ['Was it easy? (1 to 7) *', ['Was it easy?', 'rating', 'scale', 7]],
    [
      'On a scale from 1 to 5, how was it?',
      ['On a scale from 1 to 5, how was it?', 'rating', 'scale', 5],
    ],
    ['How was it?\n1 – 10', ['How was it?', 'rating', 'scale', 10]],
    [
      'How many guests? (1-5)',
      ['How many guests? (1-5)', 'number', undefined, false],
    ],
  ])('%s', (text, expected) => {
    expect(read(text)).toEqual([expected]);
  });

  it('leaves other numbers alone', () => {
    expect(read('Open 10-12\nChapter 1-3 are done.')).toEqual([
      'Open 10-12',
      'Chapter 1-3 are done.',
    ]);
  });
});
