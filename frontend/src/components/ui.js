export function setLoading(button, loadingText = 'Saving...') {
  if (!button) return () => {};
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = loadingText;
  return () => {
    button.disabled = false;
    button.textContent = originalText;
  };
}

export function setStatus(selector, message, isError = false) {
  const node = document.querySelector(selector);
  if (!node) return;
  node.textContent = message;
  node.classList.toggle('error', isError);
}

export function markInvalid(field, invalid) {
  field?.classList.toggle('field-error', invalid);
}

export function validatePositiveAmount(field) {
  const invalid = !field?.value || Number(field.value) <= 0;
  markInvalid(field, invalid);
  return !invalid;
}

export function validateRequired(form, names) {
  let valid = true;
  for (const name of names) {
    const field = form.elements[name];
    const invalid = !field?.value?.trim();
    markInvalid(field, invalid);
    if (invalid) valid = false;
  }
  return valid;
}
