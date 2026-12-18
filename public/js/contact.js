const form = document.getElementById('contact-form');
const statusEl = document.getElementById('form-status');

async function requestTimingToken() {
  const response = await fetch('/contact/timing', { cache: 'no-store' });
  if (!response.ok) {
    throw new Error('Unable to initialize the contact form timing check.');
  }

  const result = await response.json();
  if (typeof result.token !== 'string' || !result.token) {
    throw new Error('Unable to initialize the contact form timing check.');
  }

  return result.token;
}

function initializeTimingToken() {
  return requestTimingToken().then(
    (token) => ({ token }),
    (error) => ({ error }),
  );
}

let timingTokenResult = initializeTimingToken();

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  statusEl.textContent = '';
  statusEl.className = 'form-status';

  try {
    const timingResult = await timingTokenResult;
    if (!timingResult.token) {
      throw new Error('We could not securely initialize the contact form. Please reload the page and try again.');
    }

    const data = Object.fromEntries(new FormData(form));
    data.website = form.querySelector('input[name="website"]').value;
    data.timingToken = timingResult.token;

    const response = await fetch('/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = await response.json();

    if (!result.ok) {
      throw new Error(result.error || 'Something went wrong.');
    }

    form.reset();
    statusEl.textContent = "Thanks, we'll be in touch within one business day.";
    statusEl.classList.add('form-status--success');
  } catch (error) {
    statusEl.textContent = error.message || 'Something went wrong. Please email hello@calicomedia.co instead.';
    statusEl.classList.add('form-status--error');
  } finally {
    button.disabled = false;
  }
});
