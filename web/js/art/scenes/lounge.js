// PLACEHOLDER: replaced by the real art module (see docs/CONTRACTS.md).
export default {
  id: 'lounge',
  name: { en: 'Tokyo Lounge', sv: 'Tokyo-lounge' },
  palette: { bg: '#22303a', accent: '#e94b3c', ink: '#ffffff', panel: '#f6efe0' },
  musicStyle: 'lounge',
  drawBack(ctx, w, h, o) {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5a7d9a'); g.addColorStop(1, '#2c3e50');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#6b4f3a'; ctx.fillRect(0, h * 0.88, w, h * 0.12);
  },
  drawAnim(ctx, w, h, t, o) {},
  drawFront(ctx, w, h, t, o) {},
};
