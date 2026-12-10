// Ace syntax modes for the four calendar formats, built from Ace's own text mode.
// A rule's caseInsensitive or unicode flag applies to its whole state.
// Token names follow the TextMate scopes Ace themes color: comment, keyword,
// constant.numeric (dates and times), variable (tags), string, markup.heading…
const DATE = String.raw`\d{4}-\d\d-\d\d`, TIME = String.raw`\d{1,2}:\d\d(?::\d\d)?(?:\s*[ap]m)?`;
const IMAGE = { token: 'markup.underline', regex: String.raw`!\[[^\]\n]*\]\([^)\s]+\)` };
const LINK = { token: 'markup.underline', regex: String.raw`\[[^\]\n]*\]\([^)\s]+\)|https?:\/\/[^\s)]+` };

export const RULES = {
  markwhen: {
    start: [
      { token: 'comment', regex: String.raw`^\s*\/\/.*$` },
      { token: 'comment', regex: String.raw`\/\*`, next: 'blockComment' },
      { token: 'keyword', regex: '^---\\s*$', next: 'header' },
      { token: 'markup.heading', regex: String.raw`^\s*#+\s.*$` },
      { token: 'keyword', regex: String.raw`^\s*(?:group|section|endGroup|endSection|end)\b.*$`, caseInsensitive: true },
      { token: 'constant.numeric', regex: String.raw`${DATE}(?:[ T]${TIME})?|\b\d{4}-\d\d\b|\b(?:now)\b|\b${TIME}|\b\d{1,2}\s*[ap]m\b`, caseInsensitive: true },
      { token: 'keyword', regex: String.raw`\b(?:every|for|x\d+|times|days?|weeks?|months?|years?|hours?|minutes?|weekdays?|by|before|after)\b` },
      IMAGE, LINK,
      { token: 'variable', regex: String.raw`#[\p{L}\p{N}_-]+`, unicode: true },
      { token: 'support.function', regex: String.raw`@[\p{L}\p{N}_-]+` },
      { token: 'constant.language', regex: String.raw`\d+%|\[[ xX]\]` },
      { token: 'variable.parameter', regex: String.raw`^\s+[\w-]+:(?=\s)` },
      { defaultToken: 'text' },
    ],
    blockComment: [{ token: 'comment', regex: String.raw`\*\/`, next: 'start' }, { defaultToken: 'comment' }],
    header: [
      { token: 'keyword', regex: '^---\\s*$', next: 'start' },
      { token: 'variable', regex: String.raw`^\s*[#)]?[\w.-]+(?=:)` },
      { token: 'string', regex: String.raw`"(?:[^"\\]|\\.)*"` },
      { defaultToken: 'string' },
    ],
  },
  remind: {
    start: [
      { token: 'comment', regex: String.raw`^\s*[#;].*$` },
      { token: ['keyword', 'text'], regex: String.raw`\b(MSG|MSF|CAL|PS|PSFILE|RUN|SATISFY)(\s)`, caseInsensitive: true, next: 'body' },
      { token: ['keyword', 'text', 'keyword'], regex: String.raw`\b(SPECIAL)(\s+)(\w+)`, caseInsensitive: true, next: 'special' },
      { token: 'keyword', regex: String.raw`\b(?:REM|OMIT|AT|DURATION|UNTIL|THROUGH|FROM|SCANFROM|SKIP|BEFORE|AFTER|TAG|INFO|SET|UNSET|IF|IFTRIG|ELSE|ENDIF|PUSH-OMIT-CONTEXT|POP-OMIT-CONTEXT|CLEAR-OMIT-CONTEXT|INCLUDE|FSET|ONCE|PRIORITY|WARN|SCHED|ADDOMIT|NOQUEUE|BANNER|ERRMSG|EXIT|FLUSH|PRESERVE|DUMPVARS|BEGIN|END)\b`, caseInsensitive: true },
      { token: 'constant.language', regex: String.raw`\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b`, caseInsensitive: true },
      { token: 'constant.numeric', regex: String.raw`${DATE}(?:@\d{1,2}:\d\d)?|\b\d{1,2}:\d\d\b|(?:--?|\+\+?|\*)\d+\b|\b\d+\b` },
      { token: 'string', regex: String.raw`"(?:[^"\\]|\\.)*"` },
      { token: 'support.function', regex: String.raw`\[[^\]\n]*\]` },
      { token: 'variable', regex: String.raw`\$\w+` },
      { defaultToken: 'text' },
    ],
    special: [
      { token: 'markup.underline', regex: String.raw`https?:\/\/\S+` },
      { token: 'constant.numeric', regex: String.raw`\b\d+\b` },
      { token: 'text', regex: '$', next: 'start' },
      { defaultToken: 'string' },
    ],
    body: [
      { token: 'constant.character.escape', regex: String.raw`%(?:"|[a-zA-Z0-9_!@#%:?*]|$)` },
      { token: 'support.function', regex: String.raw`\[[^\]\n]*\]` },
      { token: 'text', regex: String.raw`\\$`, next: 'body' },
      { token: 'string', regex: '$', next: 'start' },
      { defaultToken: 'string' },
    ],
  },
  calendartxt: {
    start: [
      { token: ['constant.numeric', 'text', 'keyword', 'text', 'constant.language'], regex: String.raw`^(${DATE})(\s+)(w\d\d)(\s+)?((?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b)?` },
      { token: 'markup.heading', regex: String.raw`^(?:\d{4}-\d\d|\d{2,4})(?=[ \t]{2}).*$` },
      // A bare hour counts as a time where an event starts: after the day or a full stop.
      { token: 'constant.numeric', regex: String.raw`\b\d{1,2}(?::?\d\d)?-\d{1,2}(?::?\d\d)?Z?\b|\b\d{1,2}:\d\dZ?\b|(?<=(?:[.;]\s+|\s\s))\d{1,2}(?::?\d\d)?Z?(?=\s|$)` },
      IMAGE, LINK,
      { token: 'variable', regex: String.raw`\+[\p{L}\p{N}_-]+`, unicode: true },
      { token: 'punctuation.operator', regex: String.raw`\.(?=\s|$)|;` },
      { defaultToken: 'text' },
    ],
  },
  ical: {
    start: [
      { token: ['keyword', 'punctuation.operator', 'markup.heading'], regex: '^(BEGIN|END)(:)(.*)$', caseInsensitive: true },
      { token: ['variable', 'variable.parameter', 'punctuation.operator'], regex: String.raw`^([A-Za-z0-9-]+)((?:;[^:]*)?)(:)`, next: 'value' },
      { token: 'string', regex: String.raw`^[ \t].*$` },
      { defaultToken: 'invalid' },
    ],
    value: [
      { token: 'constant.numeric', regex: String.raw`\b\d{8}(?:T\d{6}Z?)?\b` },
      { token: 'constant.character.escape', regex: String.raw`\\[\;,nN]` },
      { token: 'text', regex: '$', next: 'start' },
      { defaultToken: 'string' },
    ],
  },
};

// Ace modes for each format, plus plain text for unknown ones.
export function createModes(ace) {
  const { Mode: TextMode } = ace.require('ace/mode/text');
  const { TextHighlightRules } = ace.require('ace/mode/text_highlight_rules');
  const modes = {};
  for (const [id, rules] of Object.entries(RULES)) {
    function HighlightRules() { this.$rules = structuredClone(rules); this.normalizeRules(); }
    HighlightRules.prototype = Object.create(TextHighlightRules.prototype);
    function Mode() { TextMode.call(this); this.HighlightRules = HighlightRules; }
    Mode.prototype = Object.create(TextMode.prototype);
    Mode.prototype.$id = `calendars/${id}`;
    Mode.prototype.lineCommentStart = id === 'remind' ? '#' : id === 'markwhen' ? '//' : undefined;
    modes[id] = new Mode();
  }
  modes.text = new TextMode();
  return modes;
}
