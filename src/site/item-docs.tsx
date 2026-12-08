import React from 'react';
import Markdown from 'react-markdown';
import gfm from 'remark-gfm';
import guides from './item-guides.json';

const headingNames: Record<string,string> = {Props:'API reference', Keyboard:'Keyboard interactions', Responsive:'Responsive behavior'};

export function ItemDocs({name}: {name:string}) {
  const source = (guides as Record<string,string>)[name];
  if (!source) return null;
  return <div className="site-doc-guide"><Markdown remarkPlugins={[gfm]} skipHtml components={{
    h3: ({children}) => <h2>{typeof children === 'string' ? (headingNames[children] ?? children) : children}</h2>,
    table: ({children}) => <div className="site-doc-table"><table>{children}</table></div>,
  }}>{source}</Markdown></div>;
}
