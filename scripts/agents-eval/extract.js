function auiExtract(stageSel, lookSel, maxNodes) {
  // Pure DOM observation (no source access). Coordinates are CSS px relative to the stage's top-left corner.
  // Runs identically on affectui.com ('.stage', '.stage__look') and on our harness ('[data-aui-stage]', '[data-aui-look]').
  const stage = document.querySelector(stageSel);
  const look = document.querySelector(lookSel);
  if (!stage || !look) return JSON.stringify({ error: 'stage not found' });
  const S = stage.getBoundingClientRect();
  const r = (v) => Math.round(v * 10) / 10;
  const cls = (el) => (typeof el.className === 'string' ? el.className : el.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.');
  const nodes = []; const anchors = [];
  const walk = (el, depth) => {
    if (nodes.length >= (maxNodes || 450)) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const b = el.getBoundingClientRect();
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).filter(Boolean).join(' ');
    const n = { d: depth, t: el.tagName.toLowerCase(), c: cls(el), x: r(b.x - S.x), y: r(b.y - S.y), w: r(b.width), h: r(b.height) };
    if (own) n.text = own.slice(0, 90);
    const role = el.getAttribute('role'); const al = el.getAttribute('aria-label');
    if (role) n.role = role; if (al) n.al = al.slice(0, 90);
    const s = {};
    const pick = (k, v, skip) => { if (v && !skip.includes(v)) s[k] = v; };
    pick('bg', cs.backgroundColor, ['rgba(0, 0, 0, 0)']);
    if (cs.backgroundImage !== 'none') s.bgi = cs.backgroundImage.slice(0, 180);
    if (own) { s.color = cs.color; s.font = `${cs.fontSize}/${cs.lineHeight}/${cs.fontWeight}`; if (cs.letterSpacing !== 'normal') s.ls = cs.letterSpacing; if (!/Inter/i.test(cs.fontFamily)) s.ff = cs.fontFamily.slice(0, 40); if (cs.textTransform !== 'none') s.tt = cs.textTransform; }
    pick('br', cs.borderRadius, ['0px']);
    for (const side of ['Top', 'Right', 'Bottom', 'Left']) if (cs[`border${side}Width`] !== '0px' && cs[`border${side}Style`] !== 'none') s[`b${side[0]}`] = `${cs[`border${side}Width`]} ${cs[`border${side}Style`]} ${cs[`border${side}Color`]}`;
    pick('sh', cs.boxShadow, ['none']);
    pick('op', cs.opacity, ['1']);
    pick('tf', cs.transform, ['none']);
    pick('fl', cs.filter, ['none']);
    pick('bf', cs.backdropFilter, ['none']);
    pick('pad', cs.padding, ['0px']);
    if (cs.display.includes('flex') || cs.display.includes('grid')) { s.lay = `${cs.display} ${cs.flexDirection} gap:${cs.gap} ai:${cs.alignItems} jc:${cs.justifyContent}`; if (cs.display.includes('grid')) s.cols = cs.gridTemplateColumns.slice(0, 80); }
    if (cs.position !== 'static') s.pos = cs.position;
    if (cs.overflow !== 'visible') s.ov = cs.overflow;
    if (cs.transitionDuration !== '0s') s.tr = `${cs.transitionProperty} ${cs.transitionDuration} ${cs.transitionTimingFunction} ${cs.transitionDelay}`.slice(0, 160);
    if (cs.animationName !== 'none') s.an = `${cs.animationName} ${cs.animationDuration} ${cs.animationTimingFunction} ${cs.animationDelay} ${cs.animationIterationCount}`;
    if (el instanceof SVGElement) { pick('stroke', cs.stroke, ['none']); pick('sw', cs.strokeWidth, ['1px']); pick('fill', cs.fill, ['rgb(0, 0, 0)']); if (cs.strokeDasharray !== 'none') s.dash = cs.strokeDasharray; if (el.tagName === 'path') n.dl = (el.getAttribute('d') || '').length; }
    if (Object.keys(s).length) n.s = s;
    nodes.push(n);
    if (own || (al && !el.children.length)) anchors.push({ text: own || `[${al}]`, x: n.x, y: n.y, w: n.w, h: n.h, color: cs.color, font: `${cs.fontSize}/${cs.fontWeight}` });
    for (const ch of el.children) walk(ch, depth + 1);
  };
  walk(look, 0);
  const anims = document.getAnimations().filter((a) => a.effect && a.effect.target && look.contains(a.effect.target)).slice(0, 60).map((a) => {
    const t = a.effect.getTiming();
    let kf = []; try { kf = a.effect.getKeyframes().slice(0, 5).map((k) => { const o = { ...k }; delete o.computedOffset; delete o.composite; return o; }); } catch (e) {}
    return { kind: a.constructor.name, name: a.animationName || a.transitionProperty || a.id || '', target: cls(a.effect.target) || a.effect.target.tagName, dur: t.duration, delay: t.delay, easing: t.easing, it: t.iterations, state: a.playState, kf };
  });
  return JSON.stringify({ stage: { w: r(S.width), h: r(S.height), bg: getComputedStyle(stage).backgroundColor }, count: nodes.length, anchors, anims, nodes });
}
