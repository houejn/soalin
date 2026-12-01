import katex from "katex";

const MATH_PATTERN = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;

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
        return <span key={`text-${index}`}>{part}</span>;
      })}
    </span>
  );
}
