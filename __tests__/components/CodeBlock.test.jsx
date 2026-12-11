import { render, screen, fireEvent, act } from '@testing-library/react';
import Prism from 'prismjs';
import CodeBlock, { detectCodeLanguage } from '../../components/CodeBlock';
import * as ga from '../../lib/analytics';

jest.mock('../../lib/analytics', () => ({
  event: jest.fn(),
}));

describe('CodeBlock language detection & Prism registration', () => {
  it('registers Prism grammars for Go, YAML, Bash, JSON, TypeScript, JSX, Python, SQL, and Java', () => {
    const requiredGrammars = [
      'go',
      'yaml',
      'bash',
      'json',
      'typescript',
      'jsx',
      'python',
      'sql',
      'java',
    ];
    for (const grammar of requiredGrammars) {
      expect(Prism.languages[grammar]).toBeDefined();
    }
  });

  it('auto-detects Go, YAML, JSON, Bash, TypeScript, JSX, Python, SQL, Java, CSS, HTML, and JavaScript', () => {
    expect(
      detectCodeLanguage('package main\nimport "fmt"\nfunc main() { fmt.Println("Hi") }')
    ).toBe('go');
    expect(
      detectCodeLanguage('apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: web')
    ).toBe('yaml');
    expect(detectCodeLanguage('{"manifest_version": 3, "name": "Demo"}')).toBe('json');
    expect(detectCodeLanguage('npm install next react')).toBe('bash');
    expect(detectCodeLanguage('$ kubectl get pods -n prod')).toBe('bash');
    expect(
      detectCodeLanguage('interface User {\n  id: string;\n  age: number;\n}')
    ).toBe('typescript');
    expect(
      detectCodeLanguage('export default function App() {\n  return <div className="p-4">Hi</div>;\n}')
    ).toBe('jsx');
    expect(detectCodeLanguage('def greet(name):\n    print(name)')).toBe('python');
    expect(detectCodeLanguage('SELECT id, title FROM posts WHERE published = true;')).toBe('sql');
    expect(
      detectCodeLanguage('@RestController\npublic class ProductController {\n  System.out.println("ok");\n}')
    ).toBe('java');
    expect(detectCodeLanguage('.card {\n  display: flex;\n  padding: 16px;\n}')).toBe('css');
    expect(detectCodeLanguage('<!DOCTYPE html>\n<html><body><h1>Hi</h1></body></html>')).toBe('html');
    expect(detectCodeLanguage('const total = items.map((x) => x * 2);')).toBe('javascript');
    expect(detectCodeLanguage('plain notes without code syntax')).toBe('text');
  });

  it('respects explicit language overrides and normalizes common aliases', () => {
    expect(detectCodeLanguage('anything', 'golang')).toBe('go');
    expect(detectCodeLanguage('anything', 'language-yml')).toBe('yaml');
    expect(detectCodeLanguage('anything', 'sh')).toBe('bash');
    expect(detectCodeLanguage('anything', 'py')).toBe('python');
    expect(detectCodeLanguage('anything', 'ts')).toBe('typescript');
  });
});

describe('CodeBlock component rendering & copy interaction', () => {
  const originalClipboard = navigator.clipboard;

  beforeEach(() => {
    jest.useFakeTimers();
    ga.event.mockClear();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: jest.fn().mockResolvedValue(undefined),
      },
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: originalClipboard,
    });
  });

  it('renders detected language badge, code content, and copies code in Spanish with GA4 event', async () => {
    const goCode = 'package main\n\nfunc main() {\n\tfmt.Println("Hola Go")\n}';
    const { container } = render(<CodeBlock code={goCode} locale="es" />);

    expect(screen.getByText('Go')).toBeInTheDocument();
    const codeEl = container.querySelector('code.language-go');
    expect(codeEl).toBeInTheDocument();
    expect(codeEl).toHaveTextContent('package main');

    const copyButton = screen.getByRole('button', { name: /copiar código go/i });
    expect(copyButton).toHaveTextContent('Copiar');

    await act(async () => {
      fireEvent.click(copyButton);
    });

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(goCode);
    expect(screen.getByText('¡Copiado!')).toBeInTheDocument();
    expect(ga.event).toHaveBeenCalledWith({
      action: 'code_copy',
      category: 'engagement',
      label: 'go',
    });

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(screen.getByText('Copiar')).toBeInTheDocument();
  });

  it('renders English copy labels when locale is en', async () => {
    const yamlCode = 'version: "3.9"\nservices:\n  api:\n    image: node:20';
    render(<CodeBlock code={yamlCode} locale="en" />);

    expect(screen.getByText('YAML')).toBeInTheDocument();
    const copyButton = screen.getByRole('button', { name: /copy yaml code/i });
    expect(copyButton).toHaveTextContent('Copy');

    await act(async () => {
      fireEvent.click(copyButton);
    });

    expect(screen.getByText('Copied!')).toBeInTheDocument();
    expect(ga.event).toHaveBeenCalledWith({
      action: 'code_copy',
      category: 'engagement',
      label: 'yaml',
    });
  });
});
