const form = document.querySelector('form');
const amount = document.getElementById('amount');
const button = form.querySelector('button');
const status = document.querySelector('p[role=status]');
const receipt = document.getElementById('receipt');
const transferId = document.getElementById('transfer-id');
let pending;
async function refresh() {
  const response = await fetch('/api/accounts');
  if (!response.ok) throw new Error('Balances unavailable');
  for (const { id, cents } of await response.json()) {
    document.getElementById(id).textContent = '€' + (cents / 100).toFixed(2);
  }
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  button.disabled = true;
  receipt.hidden = true;
  const euro = amount.value.trim();
  if (!pending || pending.euro !== euro) pending = { requestId: crypto.randomUUID(), euro };
  try {
    const response = await fetch('/api/transfers', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pending)
    });
    if (response.ok) {
      const { id } = await response.json();
      await refresh();
      pending = undefined;
      form.reset();
      status.textContent = 'Transfer complete.';
      transferId.textContent = String(id);
      receipt.hidden = false;
    } else {
      const { code } = await response.json();
      status.textContent = code === 'INSUFFICIENT_FUNDS' ? 'Not enough funds.' : 'Transfer not confirmed.';
    }
  } catch {
    status.textContent = 'Could not confirm transfer. Retry with the same amount.';
  } finally { button.disabled = false; }
});
refresh().then(() => { button.disabled = false; }).catch(() => { status.textContent = 'Balances unavailable. Reload to try again.'; });
