import { useEffect, useRef } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

export default function Formula({ source }: { source: string }) {
  const target = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = target.current;
    if (!node) return;
    try {
      // Bound macro expansion and prohibit URLs, HTML and other trusted-only commands.
      if (source.length > 2048) throw new Error('Formula exceeds the rendering limit');
      katex.render(source, node, {
        displayMode: true,
        trust: false,
        strict: 'error',
        maxExpand: 250,
        maxSize: 10,
        throwOnError: true,
      });
    } catch {
      node.textContent = source;
    }
  }, [source]);
  return <div ref={target} className="kh-equation" />;
}
