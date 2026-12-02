import katex from "katex";

const MATH_PATTERN = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
const MARKDOWN_PATTERN =
  /(\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|`[^`\n]+`|\*[^*\n]+\*|_[^_\n]+_|\[[^\]\n]+\]\(https?:\/\/[^)\s]+\))/g;

function renderMarkdown(value: string, key: string) {
  return value.split(MARKDOWN_PATTERN).map((part, index) => {
    const partKey = `${key}-${index}`;
    if (!part) return null;
    if (/^\*\*[^*]+\*\*$/.test(part) || /^__[^_]+__$/.test(part)) {
      return <strong key={partKey}>{part.slice(2, -2)}</strong>;
    }
    if (/^~~[^~]+~~$/.test(part)) {
      return <s key={partKey}>{part.slice(2, -2)}</s>;
    }
    if (/^`[^`]+`$/.test(part)) {
      return <code key={partKey}>{part.slice(1, -1)}</code>;
    }
    if (/^\*[^*]+\*$/.test(part) || /^_[^_]+_$/.test(part)) {
      return <em key={partKey}>{part.slice(1, -1)}</em>;
    }
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    if (link) {
      return (
        <a key={partKey} href={link[2]} target="_blank" rel="noreferrer">
          {link[1]}
        </a>
      );
    }
    return <span key={partKey}>{part}</span>;
  });
}

export function RichText({
  text,
  className = "",
  inline = false,
}: {
  text: string;
  className?: string;
  inline?: boolean;
}) {
  const value = String(text || "");
  if (!value) return null;

  const parts = value.split(MATH_PATTERN);
  return (
    <span
      className={`rich-text${inline ? " rich-text-inline" : ""}${className ? ` ${className}` : ""}`}
      dir="auto"
    >
      {parts.map((part, index) => {
        if (
          part.startsWith("$$") &&
          part.endsWith("$$") &&
          part.length > 4
        ) {
          const expression = part.slice(2, -2);
          return (
            <span
              className="math-block"
              key={`math-${index}`}
              dangerouslySetInnerHTML={{
                __html: katex.renderToString(expression, {
                  throwOnError: false,
                  displayMode: true,
                  strict: false,
                  trust: false,
                }),
              }}
            />
          );
        }
        if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
          const expression = part.slice(1, -1);
          return (
            <span
              className="math-inline"
              key={`math-${index}`}
              dangerouslySetInnerHTML={{
                __html: katex.renderToString(expression, {
                  throwOnError: false,
                  displayMode: false,
                  strict: false,
                  trust: false,
                }),
              }}
            />
          );
        }
        return (
          <span key={`text-${index}`}>
            {inline ? part : renderMarkdown(part, `text-${index}`)}
          </span>
        );
      })}
    </span>
  );
}
