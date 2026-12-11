import { useEffect, useRef, useState } from 'react';
import Prism from 'prismjs';
import 'prismjs/components/prism-clike';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-markup';
import 'prismjs/components/prism-css';
import 'prismjs/components/prism-go';
import 'prismjs/components/prism-yaml';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-sql';
import 'prismjs/components/prism-java';
import * as ga from '../lib/analytics';

const LANGUAGE_ALIASES = {
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  py: 'python',
  python3: 'python',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  console: 'bash',
  yml: 'yaml',
  golang: 'go',
  xml: 'html',
  svg: 'html',
  markup: 'html',
  plaintext: 'text',
  plain: 'text',
  txt: 'text',
  none: 'text',
};

const LANGUAGE_LABELS = {
  go: 'Go',
  yaml: 'YAML',
  json: 'JSON',
  bash: 'Bash',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  jsx: 'JSX',
  css: 'CSS',
  html: 'HTML',
  python: 'Python',
  sql: 'SQL',
  java: 'Java',
  text: 'Code',
};

const PRISM_GRAMMAR_MAP = {
  html: 'markup',
};

export function normalizeLanguage(rawLang) {
  if (typeof rawLang !== 'string') return null;
  const cleaned = rawLang.trim().toLowerCase().replace(/^language-/, '');
  if (!cleaned) return null;
  return LANGUAGE_ALIASES[cleaned] || cleaned;
}

export function detectCodeLanguage(code, explicitLanguage) {
  const normalizedExplicit = normalizeLanguage(explicitLanguage);
  if (normalizedExplicit) {
    return normalizedExplicit;
  }

  if (typeof code !== 'string' || !code.trim()) {
    return 'text';
  }

  const trimmed = code.trim();

  // 1. JSON: valid JSON object or array
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') {
        return 'json';
      }
    } catch {
      // Not valid JSON; continue heuristics
    }
  }

  // 2. Go (Golang)
  if (
    /^\s*package\s+[a-z_]\w*/m.test(trimmed) ||
    /\bfunc\s+(?:\([^)]+\)\s*)?[A-Za-z_]\w*\s*\(/.test(trimmed) ||
    /\bfmt\.(?:Print|Println|Printf|Sprintf|Errorf)\s*\(/.test(trimmed) ||
    /\btype\s+[A-Za-z_]\w*\s+struct\s*\{/.test(trimmed)
  ) {
    return 'go';
  }

  // 3. Java / Spring Boot
  if (
    /\bpublic\s+(?:class|interface|enum|static\s+void\s+main)\b/.test(trimmed) ||
    /@(?:RestController|Controller|Service|SpringBootApplication|GetMapping|PostMapping|RequestMapping|Override)\b/.test(
      trimmed
    ) ||
    /\bSystem\.out\.print(?:ln)?\s*\(/.test(trimmed)
  ) {
    return 'java';
  }

  // 4. Python
  if (
    /^\s*(?:async\s+)?def\s+[a-zA-Z_]\w*\s*\(/m.test(trimmed) ||
    /^\s*from\s+[\w.]+\s+import\s+/m.test(trimmed) ||
    /^\s*import\s+[\w.]+(?:\s+as\s+\w+)?\s*$/m.test(trimmed) ||
    /\bprint\s*\(/.test(trimmed) ||
    /\bif\s+__name__\s*==\s*['"]__main__['"]/.test(trimmed)
  ) {
    return 'python';
  }

  // 5. SQL
  if (
    /^\s*(?:SELECT\b[\s\S]*\bFROM|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|CREATE\s+(?:OR\s+REPLACE\s+)?TABLE|ALTER\s+TABLE|DROP\s+TABLE)\b/i.test(
      trimmed
    )
  ) {
    return 'sql';
  }

  // 6. JSX vs TypeScript vs HTML vs JavaScript
  const hasJsxMarkers =
    /\bclassName\s*=/.test(trimmed) ||
    /(?:return\s*\(?|=>\s*\(?)\s*<[A-Za-z]/.test(trimmed) ||
    (/from\s+['"]react['"]/.test(trimmed) && /<[A-Za-z][^>]*>/.test(trimmed));

  const hasTsMarkers =
    /\binterface\s+[A-Z]\w*\s*(?:extends\s+[\w<>,\s]+)?\{/.test(trimmed) ||
    /\btype\s+[A-Z]\w*\s*=/.test(trimmed) ||
    /:\s*(?:string|number|boolean|void|unknown|never|Promise<|Record<|Array<)/.test(trimmed) ||
    /\bas\s+(?:const|string|number|boolean)\b/.test(trimmed);

  if (hasTsMarkers) {
    return 'typescript';
  }

  if (hasJsxMarkers) {
    return 'jsx';
  }

  if (
    /^\s*<!DOCTYPE\s+html/i.test(trimmed) ||
    /^\s*<(?:html|head|body|div|section|article|main|header|footer|nav|form|button|script|style|meta|link|ul|ol|table|h[1-6]|p)\b[^>]*>/i.test(
      trimmed
    )
  ) {
    return 'html';
  }

  if (
    /\bconsole\.(?:log|error|warn|info|debug)\s*\(/.test(trimmed) ||
    /\b(?:const|let|var)\s+[\w{[\s,]+\s*=/.test(trimmed) ||
    /\b(?:async\s+)?function\s+\w*\s*\(/.test(trimmed) ||
    /=>/.test(trimmed) ||
    /\bexport\s+(?:default|const|function|async|class)\b/.test(trimmed) ||
    /\bimport\s+[\s\S]+?\s+from\s+['"]/.test(trimmed) ||
    /\bmodule\.exports\b/.test(trimmed)
  ) {
    return 'javascript';
  }

  // 7. CSS
  if (
    /^\s*(?:@media|@keyframes|@layer|:root|[.#]?[a-zA-Z][\w-]*\s*\{)/m.test(trimmed) &&
    /(?:display|color|background(?:-color)?|margin|padding|font-size|transition|animation|flex|grid|transform|position)\s*:/i.test(
      trimmed
    )
  ) {
    return 'css';
  }

  // 8. Bash / Shell
  if (
    /^\s*#!\/(?:usr\/bin\/env\s+)?(?:bin\/)?(?:ba|z)?sh\b/m.test(trimmed) ||
    /^\s*\$\s+\S+/m.test(trimmed) ||
    /^\s*(?:npm|npx|yarn|pnpm|kubectl|docker|docker-compose|git|curl|go\s+(?:run|build|mod|test|get)|pip3?|python3?|uv|adk|cd|mkdir|chmod|export|sudo|brew|apt(?:-get)?)\s+/m.test(
      trimmed
    )
  ) {
    return 'bash';
  }

  // 9. YAML
  const yamlKeyLines = trimmed
    .split(/\r?\n/)
    .filter((line) => /^\s*(?:-\s+)?[a-zA-Z_][\w.-]*\s*:(?:\s+\S.*|\s*)$/.test(line));
  if (
    /^\s*(?:apiVersion|kind|metadata|spec|services|version)\s*:/m.test(trimmed) ||
    (yamlKeyLines.length >= 2 && !/[;{}]/.test(trimmed))
  ) {
    return 'yaml';
  }

  return 'text';
}

export function getLanguageLabel(lang) {
  if (!lang) return 'Code';
  return LANGUAGE_LABELS[lang] || lang.toUpperCase();
}

function CodeBlock({ code = '', language, locale = 'es' }) {
  const codeText = typeof code === 'string' ? code : String(code ?? '');
  const detectedLang = detectCodeLanguage(codeText, language);
  const displayLabel = getLanguageLabel(detectedLang);
  const prismGrammarKey = PRISM_GRAMMAR_MAP[detectedLang] || detectedLang;

  const [copied, setCopied] = useState(false);
  const codeRef = useRef(null);
  const resetTimerRef = useRef(null);

  useEffect(() => {
    const el = codeRef.current;
    if (!el || detectedLang === 'text') return;

    if (Prism.languages && Prism.languages[prismGrammarKey]) {
      // Ensure original text is restored before Prism tokenizes on code/lang updates
      el.textContent = codeText;
      Prism.highlightElement(el);
    }
  }, [codeText, detectedLang, prismGrammarKey]);

  useEffect(
    () => () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
    },
    []
  );

  const isEn = locale === 'en';
  const copyLabel = isEn ? 'Copy' : 'Copiar';
  const copiedLabel = isEn ? 'Copied!' : '¡Copiado!';
  const copyAriaLabel = copied
    ? isEn
      ? 'Code copied to clipboard'
      : 'Código copiado al portapapeles'
    : isEn
      ? `Copy ${displayLabel} code`
      : `Copiar código ${displayLabel}`;

  const handleCopy = async () => {
    if (!codeText) return;
    let didCopy = false;

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(codeText);
        didCopy = true;
      } else if (typeof document !== 'undefined') {
        const textarea = document.createElement('textarea');
        textarea.value = codeText;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        didCopy = document.execCommand('copy');
        document.body.removeChild(textarea);
      }
    } catch {
      didCopy = false;
    }

    if (didCopy) {
      setCopied(true);
      ga.event({
        action: 'code_copy',
        category: 'engagement',
        label: detectedLang,
      });
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
      resetTimerRef.current = setTimeout(() => {
        setCopied(false);
      }, 2000);
    }
  };

  return (
    <div className="my-6 rounded-lg overflow-hidden shadow-lg bg-gray-900 border border-gray-800">
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <span className="text-xs font-mono font-semibold tracking-wider text-gray-300 uppercase">
          {displayLabel}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copyAriaLabel}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-pink-500 ${
            copied
              ? 'bg-emerald-600 text-white'
              : 'bg-gray-700 text-gray-200 hover:bg-gray-600 hover:text-white'
          }`}
        >
          {copied ? (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-3.5 w-3.5"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
          )}
          <span aria-live="polite">{copied ? copiedLabel : copyLabel}</span>
        </button>
      </div>
      <pre
        suppressHydrationWarning
        className="!m-0 !rounded-none p-4 bg-gray-900 overflow-x-auto text-sm leading-relaxed text-gray-100"
      >
        <code
          ref={codeRef}
          suppressHydrationWarning
          className={`language-${detectedLang}`}
        >
          {codeText}
        </code>
      </pre>
    </div>
  );
}

export default CodeBlock;
