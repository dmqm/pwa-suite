import fs from 'node:fs';
import path from 'node:path';

// 将原独立应用的全局 CSS 转换为岁时记模块作用域样式：
// :root / html / body → .module-<name>，其它选择器统一加前缀，动画名也加前缀防止串扰。
function scopeCss(source, scope, keyframeNames) {
  const root = `.module-${scope}`;
  const clean = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import[^\r\n]*;?[\r\n]*/g, '');

  const findTopLevel = (text, start, targets) => {
    let quote = null;
    let paren = 0;
    for (let index = start; index < text.length; index += 1) {
      const char = text[index];
      if (quote) {
        if (char === '\\') index += 1;
        else if (char === quote) quote = null;
        continue;
      }
      if (char === '"' || char === "'") {
        quote = char;
        continue;
      }
      if (char === '(') paren += 1;
      else if (char === ')') paren = Math.max(0, paren - 1);
      if (paren === 0 && targets.includes(char)) return index;
    }
    return -1;
  };

  const findBlockEnd = (text, openBrace) => {
    let depth = 0;
    let quote = null;
    for (let index = openBrace; index < text.length; index += 1) {
      const char = text[index];
      if (quote) {
        if (char === '\\') index += 1;
        else if (char === quote) quote = null;
        continue;
      }
      if (char === '"' || char === "'") quote = char;
      else if (char === '{') depth += 1;
      else if (char === '}') {
        depth -= 1;
        if (depth === 0) return index;
      }
    }
    return text.length;
  };

  const transformSelector = (selector) => {
    const value = selector.trim();
    if (!value) return null;
    if (value === '*') return null;
    if (value === ':root' || value === 'html' || value === 'body') return { selector: root, root: true };
    if (value.startsWith(':root')) return root + value.slice(5);
    if (value.startsWith('[data-theme')) return root + value;
    if (/^(html|body)(?=[\s:.[>+~])/.test(value)) {
      return root + value.replace(/^(html|body)/, '');
    }
    return `${root} ${value}`;
  };

  const cleanRootDeclarations = (declarations) =>
    declarations
      .split(';')
      .filter((declaration) => {
        const property = declaration.split(':')[0]?.trim().toLowerCase();
        return !['height', 'min-height', 'width', 'overflow', 'overflow-x', 'overflow-y', 'max-height'].includes(
          property ?? '',
        );
      })
      .join(';');

  const transformDeclarations = (declarations) => {
    let result = declarations;
    for (const name of keyframeNames) {
      const pattern = new RegExp(`(animation(?:-name)?\\s*:[^;}]*?)\\b${name}\\b`, 'g');
      result = result.replace(pattern, `$1${scope}-${name}`);
    }
    return result;
  };

  const transformList = (text) => {
    let result = '';
    let pos = 0;
    while (pos < text.length) {
      while (pos < text.length && /[\s;]/.test(text[pos])) pos += 1;
      if (pos >= text.length) break;
      const start = pos;
      const brace = findTopLevel(text, start, ['{', ';']);
      if (brace === -1) break;
      const prelude = text.slice(start, brace).trim();
      if (text[brace] === ';') {
        pos = brace + 1;
        continue;
      }
      const end = findBlockEnd(text, brace);
      const body = text.slice(brace + 1, end);
      pos = end + 1;

      if (prelude.startsWith('@')) {
        const lower = prelude.toLowerCase();
        if (lower.startsWith('@media') || lower.startsWith('@supports') || lower.startsWith('@layer') || lower.startsWith('@container')) {
          result += `${prelude}{${transformList(body)}}`;
        } else if (lower.startsWith('@keyframes') || lower.startsWith('@-webkit-keyframes')) {
          const match = /^(@(?:-webkit-)?keyframes)\s+([\w-]+)/.exec(prelude);
          const name = match?.[2] ?? '';
          result += `${match?.[1] ?? '@keyframes'} ${scope}-${name}{${body}}`;
        } else {
          result += `${prelude}{${body}}`;
        }
        continue;
      }

      const selectors = prelude
        .split(',')
        .map((part) => transformSelector(part))
        .filter(Boolean);
      if (selectors.length === 0) continue;
      const uniqueSelectors = [...new Set(selectors.map((item) => (typeof item === 'string' ? item : item.selector)))];
      let declarations = transformDeclarations(body);
      const onlyRootSelectors = selectors.every((item) => typeof item === 'object' && item.root);
      if (onlyRootSelectors) declarations = cleanRootDeclarations(declarations);
      result += `${uniqueSelectors.join(',')}{${declarations}}`;
    }
    return result;
  };

  return `${transformList(clean)}\n`;
}

const modulesRoot = path.resolve(process.argv[2] ?? 'src/modules');
for (const scope of ['diary', 'things', 'video', 'health', 'habit']) {
  const dir = path.join(modulesRoot, scope);
  const sourcePath = path.join(dir, 'source.css');
  if (!fs.existsSync(sourcePath)) continue;
  const source = fs.readFileSync(sourcePath, 'utf8');
  const keyframes = [...source.matchAll(/@keyframes\s+([\w-]+)/g)].map((match) => match[1]);
  const result = scopeCss(source, scope, keyframes);
  fs.writeFileSync(path.join(dir, 'index.css'), result);
  fs.unlinkSync(sourcePath);
  console.log(`${scope}: ${result.length} bytes`);
}
