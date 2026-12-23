// The setup page's Copy prompt button: copies the text of the element its data-copy names.
// The only script on the site's reading pages; without it the prompt can still be selected and copied by hand.
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-copy]')
  if (!button) return
  const text = document.getElementById(button.dataset.copy)?.textContent.trim()
  if (!text) return
  const label = button.textContent
  try { await navigator.clipboard.writeText(text); button.textContent = 'Copied' }
  catch { button.textContent = 'Select the text to copy' }
  setTimeout(() => { button.textContent = label }, 2000)
})
