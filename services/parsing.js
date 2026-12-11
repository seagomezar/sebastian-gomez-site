import React, { memo } from 'react';
import YouTube from 'react-youtube';
import Link from 'next/link';
import Image from 'next/image';
import CodeBlock from '../components/CodeBlock';

const extractNodeText = (node) => {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (typeof node.text === 'string') return node.text;
  if (Array.isArray(node.children)) {
    return node.children.map(extractNodeText).join('');
  }
  return '';
};

const extractFallbackPlainText = (value) => {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value.map(extractFallbackPlainText).join('');
  }
  if (value && typeof value === 'object' && value.props?.children !== undefined) {
    return extractFallbackPlainText(value.props.children);
  }
  return '';
};

const collectWordsText = (node) => {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (typeof node.text === 'string') return node.text;
  if (Array.isArray(node.children)) {
    const hasBlockChild = node.children.some(
      (child) =>
        child &&
        typeof child === 'object' &&
        Array.isArray(child.children) &&
        child.type !== 'link'
    );
    return node.children
      .map(collectWordsText)
      .filter(Boolean)
      .join(hasBlockChild ? ' ' : '');
  }
  return '';
};

export const slugifyHeading = (text, seenCounts) => {
  const base =
    String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section';

  if (!seenCounts) {
    return base;
  }

  const isMap = seenCounts instanceof Map;
  const hasKey = (key) =>
    isMap ? seenCounts.has(key) : Object.prototype.hasOwnProperty.call(seenCounts, key);
  const getVal = (key) => (isMap ? seenCounts.get(key) : seenCounts[key]);
  const setVal = (key, val) => {
    if (isMap) {
      seenCounts.set(key, val);
    } else {
      seenCounts[key] = val;
    }
  };

  if (!hasKey(base)) {
    setVal(base, 1);
    return base;
  }

  let suffix = getVal(base) + 1;
  let candidate = `${base}-${suffix}`;
  while (hasKey(candidate)) {
    suffix += 1;
    candidate = `${base}-${suffix}`;
  }
  setVal(base, suffix);
  setVal(candidate, 1);
  return candidate;
};

export const extractHeadings = (raw) => {
  const nodes = Array.isArray(raw) ? raw : raw?.children;
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return [];
  }

  const seenCounts = new Map();
  const headings = [];

  for (const node of nodes) {
    if (!node || (node.type !== 'heading-two' && node.type !== 'heading-three')) {
      continue;
    }

    const text = extractNodeText(node).trim();
    if (!text) continue;

    const id = slugifyHeading(text, seenCounts);
    headings.push({
      id,
      text,
      level: node.type === 'heading-two' ? 2 : 3,
    });
  }

  return headings;
};

export const estimateReadingTime = (raw) => {
  const root = Array.isArray(raw) ? { children: raw } : raw;
  const combinedText = collectWordsText(root).trim();
  if (!combinedText) {
    return 1;
  }
  const words = combinedText.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
};

const getModifiedText = (index, text, obj) => {
  let modifiedText = text;

  if (obj) {
    if (obj.bold) {
      modifiedText = <strong key={`b-${index}`}>{modifiedText}</strong>;
    }

    if (obj.italic) {
      modifiedText = <em key={`e-${index}`}>{modifiedText}</em>;
    }

    if (obj.underline) {
      modifiedText = <u key={`u-${index}`}>{modifiedText}</u>;
    }

    if (obj.code) {
      modifiedText = (
        <code
          key={`c-${index}`}
          className="bg-gray-100 rounded px-1 py-0.5 font-mono text-sm text-pink-500 break-words [overflow-wrap:anywhere] wrap-anywhere"
        >
          {modifiedText}
        </code>
      );
    }
  }

  return modifiedText;
};

const HeadingTwo = memo(({ index, modifiedText, headingId }) => (
  <h2
    id={headingId}
    key={`h2-${index}`}
    className="text-2xl font-bold mb-4 mt-10 text-gray-800 scroll-mt-24"
  >
    {modifiedText && modifiedText.map((item, i) => (
      <React.Fragment key={`h2-${i}-2`}>{item}</React.Fragment>
    ))}
  </h2>
));

const HeadingThree = memo(({ index, modifiedText, headingId }) => (
  <h3
    id={headingId}
    key={`h3-${index}`}
    className="text-xl font-semibold mb-4 mt-8 text-gray-800 scroll-mt-24"
  >
    {modifiedText && modifiedText.map((item, i) => (
      <React.Fragment key={`h3-${i}-2`}>{item}</React.Fragment>
    ))}
  </h3>
));

const Paragraph = memo(({ index, modifiedText }) => (
  <p key={`p-${index}`} className="mb-4 text-gray-700 leading-relaxed">
    {modifiedText &&
      modifiedText.map((item, i) => (
        <React.Fragment key={`p-${i}-1`}>{item}</React.Fragment>
      ))}
  </p>
));

const HeadingFour = memo(({ index, modifiedText }) => (
  <h4 key={`h4-${index}`} className="text-lg font-semibold mb-4 mt-6 text-gray-800">
    {modifiedText && modifiedText.map((item, i) => (
      <React.Fragment key={`h4-${i}-1`}>{item}</React.Fragment>
    ))}
  </h4>
));

const RichTextImage = memo(({ index, obj }) => (
  <div className="my-8 flex justify-center">
    <Image
      key={index}
      alt={obj.title}
      height={obj.height}
      width={obj.width}
      src={obj.src}
      className="rounded-lg shadow-md max-w-full h-auto"
      sizes="(max-width: 768px) 100vw, 700px"
    />
  </div>
));

const BulletedList = memo(({ index, modifiedText }) => (
  <ul key={`ul-${index}`} className="mb-4 ml-6 list-disc text-gray-700">
    {modifiedText && modifiedText.map((item, i) => (
      <React.Fragment key={`ul-child-${i}`}>{item}</React.Fragment>
    ))}
  </ul>
));

const NumberedList = memo(({ index, modifiedText }) => (
  <ol key={`ol-${index}`} className="mb-4 ml-6 list-decimal text-gray-700">
    {modifiedText && modifiedText.map((item, i) => (
      <React.Fragment key={`ol-child-${i}`}>{item}</React.Fragment>
    ))}
  </ol>
));

const ListItem = memo(({ index, obj }) => {
  // Helper to process children of a list item
  const children = obj.children || [];

  const renderedChildren = children.map((child, i) => {
    // Handle Nested Lists
    if (child.type === 'bulleted-list' || child.type === 'numbered-list') {
      // We must manually process the children of the nested list first
      // just like the main recursive loop does in PostDetail or here.
      const nestedItems = child.children.map((grandChild, j) =>
        getContentFragment(j, grandChild.children, grandChild, 'list-item')
      );
      return getContentFragment(i, nestedItems, child, child.type);
    }

    // Handle text nodes or other inline elements
    // If it has 'text' property, it's a leaf node usually
    if (child.text !== undefined) {
      return getContentFragment(i, child.text, child, 'text');
    }

    // If it's a link or other element with children
    if (child.type === 'link') {
      // Links usually have children text nodes
      const linkText = child.children.map((c, k) => getContentFragment(k, c.text, c, 'text'));
      return getContentFragment(i, linkText, child, 'link');
    }

    // Handle Block Elements (paragraph, etc) inside ListItem
    // We must recurse on their children to provide content
    let childContent = undefined;
    if (child.children) {
      childContent = child.children.map((grandChild, j) => {
        // Recursively handle the children of the block element (e.g. text nodes inside a paragraph)
        // This was the missing step: previously we passed undefined or raw text, causing empty rendering
        if (grandChild.children) {
          const grandChildContent = grandChild.children.map((greatGrandChild, k) =>
            getContentFragment(k, greatGrandChild.text, greatGrandChild, greatGrandChild.type || 'text')
          );
          return getContentFragment(j, grandChildContent, grandChild, grandChild.type || 'text');
        }

        return getContentFragment(j, grandChild.text, grandChild, grandChild.type || 'text')
      });
    }

    // Special handling for list-item-child which is a wrapper
    if (child.type === 'list-item-child') {
      return (
        <React.Fragment key={i}>
          {childContent.map((item, k) => <React.Fragment key={k}>{item}</React.Fragment>)}
        </React.Fragment>
      )
    }

    return getContentFragment(i, childContent, child, child.type);
  });

  return (
    <li key={`li-${index}`} className="mb-1 pl-1">
      {renderedChildren}
    </li>
  );
});

const LinkElement = memo(({ obj }) => (
  <Link
    key={obj.toString()}
    href={obj.href}
    target="_blank"
    rel="noopener noreferrer"
    className="break-words [overflow-wrap:anywhere] wrap-anywhere"
  >
    <span className="cursor-pointer font-semibold text-pink-600 hover:text-pink-700 hover:underline break-words [overflow-wrap:anywhere] wrap-anywhere">
      {obj.children[0]?.text || obj.href}
    </span>
  </Link>
));

const extractCodeText = (obj, fallbackText) => {
  if (Array.isArray(obj?.children)) {
    return obj.children.map((child) => extractNodeText(child)).join('');
  }
  if (typeof fallbackText === 'string') {
    return fallbackText;
  }
  if (Array.isArray(fallbackText)) {
    return fallbackText.map((item) => (typeof item === 'string' ? item : '')).join('');
  }
  return '';
};

const Iframe = memo(({ obj }) => {
  if (!obj.url) return null;
  return (
  <div className="my-8 aspect-w-16 aspect-h-9">
    <YouTube
      videoId={obj.url.replace('https://youtu.be/', '')}
      opts={{
        height: '390',
        width: '640',
        playerVars: {
          autoplay: 0,
        },
      }}
    />
  </div>
  );
});

const renderTableInlineChildren = (nodes = []) =>
  nodes.map((node, i) => {
    if (node.type === 'link') {
      return <LinkElement key={`tbl-link-${i}`} obj={node} />;
    }
    if (node.text !== undefined) {
      return <React.Fragment key={`tbl-txt-${i}`}>{getModifiedText(i, node.text, node)}</React.Fragment>;
    }
    if (Array.isArray(node.children)) {
      return <React.Fragment key={`tbl-inline-${i}`}>{renderTableInlineChildren(node.children)}</React.Fragment>;
    }
    return null;
  });

const renderTableCellContent = (children = []) =>
  children.map((child, i) => {
    if (child.type === 'paragraph') {
      const inline = renderTableInlineChildren(child.children || []);
      return children.length > 1 ? (
        <div key={`tbl-p-${i}`} className={i > 0 ? 'mt-1' : ''}>
          {inline}
        </div>
      ) : (
        <React.Fragment key={`tbl-p-${i}`}>{inline}</React.Fragment>
      );
    }
    if (child.type === 'link') {
      return <LinkElement key={`tbl-clink-${i}`} obj={child} />;
    }
    if (child.text !== undefined) {
      return <React.Fragment key={`tbl-ctxt-${i}`}>{getModifiedText(i, child.text, child)}</React.Fragment>;
    }
    if (Array.isArray(child.children)) {
      return <React.Fragment key={`tbl-cnode-${i}`}>{renderTableInlineChildren(child.children)}</React.Fragment>;
    }
    return null;
  });

const renderTableNode = (node, key) => {
  if (!node) return null;
  const children = node.children || [];
  switch (node.type) {
    case 'table_head':
      return (
        <thead key={`thead-${key}`} className="bg-gray-50 text-gray-800">
          {children.map((row, i) => renderTableNode(row, i))}
        </thead>
      );
    case 'table_body':
      return (
        <tbody key={`tbody-${key}`} className="divide-y divide-gray-200 bg-white">
          {children.map((row, i) => renderTableNode(row, i))}
        </tbody>
      );
    case 'table_foot':
      return (
        <tfoot key={`tfoot-${key}`} className="border-t border-gray-200 bg-gray-50 font-medium">
          {children.map((row, i) => renderTableNode(row, i))}
        </tfoot>
      );
    case 'table_row':
      return (
        <tr key={`tr-${key}`} className="transition-colors hover:bg-gray-50">
          {children.map((cell, i) => renderTableNode(cell, i))}
        </tr>
      );
    case 'table_header_cell':
      return (
        <th
          key={`th-${key}`}
          scope="col"
          colSpan={node.colSpan}
          rowSpan={node.rowSpan}
          className="px-4 py-3 text-left text-sm font-semibold text-gray-800"
        >
          {renderTableCellContent(children)}
        </th>
      );
    case 'table_cell':
      return (
        <td
          key={`td-${key}`}
          colSpan={node.colSpan}
          rowSpan={node.rowSpan}
          className="px-4 py-3 align-top text-sm text-gray-700"
        >
          {renderTableCellContent(children)}
        </td>
      );
    default:
      return null;
  }
};

const RichTextTable = memo(({ obj }) => (
  <div className="my-6 overflow-x-auto rounded-lg border border-gray-200 shadow-sm">
    <table className="min-w-full divide-y divide-gray-200 text-left text-sm text-gray-700">
      {(obj.children || []).map((section, i) => renderTableNode(section, i))}
    </table>
  </div>
));

const BlockQuote = memo(({ index, modifiedText, obj }) => {
  const hasNestedBlocks =
    Array.isArray(obj?.children) &&
    obj.children.some(
      (child) => child && Array.isArray(child.children) && child.type !== 'link'
    );

  let content = null;
  if (hasNestedBlocks) {
    content = obj.children.map((child, i) => {
      if (child.type === 'paragraph') {
        return (
          <p key={`bq-p-${i}`} className="mb-2 last:mb-0">
            {renderTableInlineChildren(child.children || [])}
          </p>
        );
      }
      if (Array.isArray(child.children)) {
        return (
          <React.Fragment key={`bq-c-${i}`}>
            {renderTableInlineChildren(child.children)}
          </React.Fragment>
        );
      }
      return (
        <React.Fragment key={`bq-t-${i}`}>
          {getModifiedText(i, child.text, child)}
        </React.Fragment>
      );
    });
  } else if (Array.isArray(modifiedText)) {
    content = modifiedText.map((item, i) => (
      <React.Fragment key={`bq-${i}-1`}>{item}</React.Fragment>
    ));
  } else if (modifiedText) {
    content = modifiedText;
  } else if (Array.isArray(obj?.children)) {
    content = renderTableInlineChildren(obj.children);
  }

  return (
    <blockquote
      key={`blockquote-${index}`}
      className="my-6 border-l-4 border-pink-600 bg-gray-50 pl-4 pr-4 py-3 italic text-gray-700 rounded-r-lg"
    >
      {content}
    </blockquote>
  );
});

const resolveHeadingId = (obj, text, options) => {
  if (options?.headingId) {
    return options.headingId;
  }
  const headingText = (extractNodeText(obj) || extractFallbackPlainText(text)).trim();
  if (!headingText) {
    return undefined;
  }
  return slugifyHeading(headingText, options?.headingCounts);
};

const getContentFragment = (index, text, obj, type, options = {}) => {
  const modifiedText = getModifiedText(index, text, obj);
  switch (type) {
    case 'heading-two': {
      const headingId = resolveHeadingId(obj, text, options);
      return (
        <HeadingTwo
          key={index}
          index={index}
          modifiedText={modifiedText}
          headingId={headingId}
        />
      );
    }
    case 'heading-three': {
      const headingId = resolveHeadingId(obj, text, options);
      return (
        <HeadingThree
          key={index}
          index={index}
          modifiedText={modifiedText}
          headingId={headingId}
        />
      );
    }
    case 'paragraph':
      return <Paragraph key={index} index={index} modifiedText={modifiedText} />;
    case 'heading-four':
      return <HeadingFour key={index} index={index} modifiedText={modifiedText} />;
    case 'image':
      return <RichTextImage key={index} index={index} obj={obj} />;
    case 'bulleted-list':
      return <BulletedList key={index} index={index} modifiedText={modifiedText} />;
    case 'numbered-list':
      return <NumberedList key={index} index={index} modifiedText={modifiedText} />;
    case 'list-item':
      // modifiedText passed here from PostDetail loop is technically 'children' array if processed there,
      // but in our recursion fix we pass the object.
      // Let's use 'obj' which is the raw node.
      return <ListItem key={index} index={index} obj={obj} />;
    case 'list-item-child':
      return (
        <React.Fragment key={index}>
          {modifiedText && modifiedText.map((item, i) => (
            <React.Fragment key={i}>{item}</React.Fragment>
          ))}
        </React.Fragment>
      );
    case 'link':
      return <LinkElement key={index} obj={obj} />;
    case 'code-block': {
      const codeText = extractCodeText(obj, text);
      const rawLanguage =
        obj?.language ||
        (typeof obj?.className === 'string'
          ? obj.className.replace(/^language-/i, '')
          : undefined);
      return (
        <CodeBlock
          key={index}
          code={codeText}
          language={rawLanguage}
          locale={options?.locale || 'es'}
        />
      );
    }
    case 'iframe':
      return <Iframe key={index} obj={obj} />;
    case 'table':
      return <RichTextTable key={index} obj={obj} />;
    case 'block-quote':
      return <BlockQuote key={index} index={index} modifiedText={modifiedText} obj={obj} />;
    case 'table_head':
    case 'table_body':
    case 'table_foot':
    case 'table_row':
    case 'table_header_cell':
    case 'table_cell':
      return renderTableNode(obj, index);
    case 'text':
      return modifiedText;
    default:
      return modifiedText;
  }
};

export default getContentFragment;