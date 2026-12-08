import React from 'react';
import { Button } from '@cuelark/ui/button';
import { Tool } from '@cuelark/ui/tool';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@cuelark/ui/collapsible';
import coreA from '../previews/core-a';
import coreD from '../previews/core-d';
import type { Theme, Variant } from '../catalog';

function ButtonAdapter({ icon, iconRight, size, variant, children, ...props }: React.ComponentProps<typeof Button> & {icon?:React.ReactNode; iconRight?:React.ReactNode}) {
  return <Button {...props} aria-label={props['aria-label'] ?? (typeof children === 'string' ? children : undefined)} variant={variant} size={children == null ? 'icon' : size === 'sm' ? 'xs' : size === 'lg' ? 'md' : 'sm'} ping={false}>{icon}{children}{iconRight}</Button>;
}
function Call({ name, status, args, error, result, duration, defaultOpen, onRetry }: {name:string;status: 'running'|'error'|'success';args?:unknown;result?:unknown;error?:string;duration?:number;defaultOpen?:boolean;onRetry?:()=>void}) {
  return <div className="grid gap-2"><Tool name={name} status={status} input={args} output={error ?? result} duration={duration === undefined ? undefined : duration / 1000} defaultOpen={defaultOpen}/>{status==='error' && onRetry && <Button variant="outline" size="sm" onClick={onRetry}>Retry</Button>}</div>;
}
function Group({children,defaultOpen}: {children:React.ReactNode;defaultOpen?:boolean}) {
  return <Collapsible defaultOpen={defaultOpen ?? true}><CollapsibleTrigger asChild><Button variant="outline" size="sm">Used {React.Children.count(children)} tools</Button></CollapsibleTrigger><CollapsibleContent><div className="grid gap-2 pt-2">{children}</div></CollapsibleContent></Collapsible>;
}
const ButtonFixture = coreA.button;
const ToolFixture = coreD['tool-call-card'];
export default {
  button: ({theme}: {theme:Theme;variant:Variant}) => <ButtonFixture theme={theme} ui={{Button:ButtonAdapter}}/>,
  'tool-call-card': ({theme}: {theme:Theme;variant:Variant}) => <ToolFixture theme={theme} ui={{ToolCallCard:Call,ToolCallGroup:Group}}/>,
};
