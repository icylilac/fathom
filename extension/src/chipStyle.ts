/** The chip's styles, in Fathom's night-desk colours, scoped by the shadow root. */
export const CHIP_CSS = `
:host { all: initial; }
.chip {
  position: fixed; right: 16px; bottom: 16px; z-index: 2147483647;
  width: max-content; max-width: min(360px, calc(100vw - 32px));
  background: rgba(18, 10, 22, 0.96); color: #fff;
  border: 1px solid rgba(203, 191, 211, 0.22); border-radius: 10px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.45);
  font: 13px/1.45 Inter, system-ui, -apple-system, 'Segoe UI', sans-serif;
}
.top { display: flex; align-items: center; }
button { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; }
.head { flex: 1; text-align: left; padding: 9px 4px 9px 12px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.head.up { color: #5eead4; }
.head.down { color: #ff8fa3; }
.close { padding: 6px 10px; color: #cbbfd3; font-size: 16px; line-height: 1; }
button:focus-visible, a:focus-visible { outline: 2px solid #a995c4; outline-offset: 2px; border-radius: 6px; }
.body { padding: 0 12px 10px; border-top: 1px solid rgba(203, 191, 211, 0.14); }
p { margin: 8px 0 0; }
.line { font-family: 'JetBrains Mono', ui-monospace, Consolas, monospace; font-size: 12px; }
.muted, .foot { color: #cbbfd3; }
.foot { font-size: 11px; }
.open { display: inline-block; margin-top: 10px; color: #120a16; background: #5eead4; padding: 6px 12px; border-radius: 8px; font-weight: 600; text-decoration: none; }
@media (prefers-reduced-motion: no-preference) { .chip { transition: width 0.15s ease; } }
`;
