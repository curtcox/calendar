// A small, safe subset of Remind expressions: integers, "strings", variables
// set with SET, parentheses, unary minus, + - * / % and comparisons.
// Anything else (functions, system variables) is reported as unsupported.
export class Unsupported extends Error {}
const TOKEN = /\s*(?:(\d+)|"((?:[^"\\]|\\.)*)"|([A-Za-z_][A-Za-z0-9_]*)|(==|!=|<=|>=|&&|\|\||[-+*/%()<>!]))/y;

export function evaluate(text, variables) {
  const tokens = [];
  TOKEN.lastIndex = 0;
  let index = 0;
  while (index < text.length) {
    if (/^\s*$/.test(text.slice(index))) break;
    TOKEN.lastIndex = index;
    const match = TOKEN.exec(text);
    if (!match) throw new Unsupported(`unsupported expression "${text.trim()}"`);
    index = TOKEN.lastIndex;
    if (match[1] !== undefined) tokens.push({ value: Number(match[1]) });
    else if (match[2] !== undefined) tokens.push({ value: match[2].replace(/\\(.)/g, (_, c) => c === 'n' ? '\n' : c) });
    else if (match[3] !== undefined) tokens.push({ name: match[3] });
    else tokens.push({ op: match[4] });
  }
  let at = 0;
  const peek = () => tokens[at], next = () => tokens[at++];
  const expectOp = op => { if (peek()?.op !== op) throw new Unsupported(`unsupported expression "${text.trim()}"`); at++; };
  const primary = () => {
    const token = next();
    if (!token) throw new Unsupported(`incomplete expression "${text.trim()}"`);
    if ('value' in token) return token.value;
    if (token.name) {
      if (peek()?.op === '(') throw new Unsupported(`function ${token.name}() is not supported`);
      const key = token.name.toLowerCase();
      if (!variables.has(key)) throw new Unsupported(`undefined variable ${token.name}`);
      return variables.get(key);
    }
    if (token.op === '(') { const value = or(); expectOp(')'); return value; }
    if (token.op === '-') { const value = primary(); if (typeof value !== 'number') throw new Unsupported('cannot negate a string'); return -value; }
    if (token.op === '!') return primary() ? 0 : 1;
    throw new Unsupported(`unsupported expression "${text.trim()}"`);
  };
  const binary = (sub, ops, apply) => () => { let left = sub(); while (ops.includes(peek()?.op)) { const op = next().op; left = apply(op, left, sub()); } return left; };
  const truth = value => (value ? 1 : 0);
  const mul = binary(primary, ['*', '/', '%'], (op, a, b) => {
    if (typeof a !== 'number' || typeof b !== 'number') throw new Unsupported(`cannot use ${op} on strings`);
    if (op !== '*' && b === 0) throw new Unsupported('division by zero');
    return op === '*' ? a * b : op === '/' ? Math.trunc(a / b) : a % b;
  });
  const add = binary(mul, ['+', '-'], (op, a, b) => {
    if (op === '+') return typeof a === 'string' || typeof b === 'string' ? `${a}${b}` : a + b;
    if (typeof a !== 'number' || typeof b !== 'number') throw new Unsupported('cannot subtract strings');
    return a - b;
  });
  const compare = binary(add, ['<', '>', '<=', '>=', '==', '!='], (op, a, b) => truth(op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : op === '>=' ? a >= b : op === '==' ? a === b : a !== b));
  const and = binary(compare, ['&&'], (op, a, b) => truth(a && b));
  const or = binary(and, ['||'], (op, a, b) => truth(a || b));
  const value = or();
  if (at < tokens.length) throw new Unsupported(`unsupported expression "${text.trim()}"`);
  return value;
}
