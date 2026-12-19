// Merge observed wallet checkpoints and transactions without writing synthetic entries.
function walletGaps(records, checkpoints, date) {
  const events = [...records, ...checkpoints].filter(e => e.day <= date);
  events.sort((a,b) => a.at - b.at || Number(!!b.checkpoint) - Number(!!a.checkpoint));
  const gaps = [];
  let previous;
  for (const event of events) {
    if (previous && event.day === date && event.before !== previous.after) {
      const delta = event.before - previous.after;
      const bankChanged = Number.isSafeInteger(previous.bank) &&
        Number.isSafeInteger(event.bank) && previous.bank !== event.bank;
      gaps.push({delta, overnight: previous.day !== date, bankChanged});
    }
    previous = event;
  }
  return gaps;
}

function walletEstimate(records, checkpoints, date) {
  const gaps = walletGaps(records, checkpoints, date);
  if (gaps.some(gap => gap.bankChanged)) return 0;
  return gaps.reduce((sum, gap) => sum + gap.delta, 0);
}

function showPreview(date, device, type, totals) {
  const panel = $('preview');
  panel.hidden = true;
  if (device !== 'all' || type !== 'all') return;
  const gaps = walletGaps(entries, samples, date);
  if (!gaps.length) return;
  const delta = gaps.reduce((sum, gap) => sum + gap.delta, 0);
  const overnight = gaps.some(gap => gap.overnight);
  const bankChanged = gaps.some(gap => gap.bankChanged);
  const net = totals.earned - totals.spent;
  const lines = ['Maka izmaiņas ārpus žurnāla  ' + signed(delta)];
  if (bankChanged) {
    lines.push('Mainījies arī krājkonts. Iespējams pārskaitījums.');
  } else {
    lines.push('Dienas bilance ar šīm izmaiņām  ≈ ' + signed(net + delta));
  }
  if (overnight) lines.push('Daļa izmaiņu var būt no iepriekšējās dienas.');
  panel.textContent = lines.join('\n');
  panel.hidden = false;
}
