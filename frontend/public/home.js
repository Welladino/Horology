// The landing page's movement: one tick every 1.6 seconds, the status list that follows the scrolling, and the search (runbook: docs/runbook/setup/landing_page.md).
// It only changes text, transforms, classes and data attributes; home.css decides how each state looks. The page is complete without it.
(() => {
  const all = s => [...document.querySelectorAll(s)], one = s => document.querySelector(s)
  const JOBS = [['ready', 'Ready'], ['active', 'Researching'], ['waiting', 'Awaiting decision'], ['done', 'Completed']]
  const TALKS = [
    ['Run the Ready items', 'Two were ready. Both have started.', ['active', '#58 Compare booking tools'], ['active', '#43 Improve the onboarding']],
    ['What finished today?', 'One report, and it needs you.', ['done', 'Booking tool comparison'], ['waiting', 'Decision 7 is waiting on you']],
    ['Have we looked at pricing before?', 'Yes, twice. I will start from these.', ['known', 'Pricing plan, accepted'], ['known', 'Competitor pricing, last week']]]
  const gears = all('[data-gear]'), hands = all('[data-hand]'), keys = all('.keys b'), lines = all('[data-line]')
  const tile = one('.t-job'), row = one('[data-live]')
  let t = 0

  function tick() {
    if (document.hidden) return
    t++
    gears.forEach(g => { g.style.transform = `rotate(${t * 36}deg)` })
    hands.forEach(h => { h.style.transform = `rotate(${30 + t * 30}deg)` })
    if (t % 2) return
    const step = t / 2
    const [job, name] = JOBS[(step + 1) % JOBS.length]
    tile.dataset.job = row.dataset.job = job
    row.querySelector('em').textContent = name
    keys.forEach((k, i) => k.classList.toggle('on', i === step % keys.length))
    if (step % 2) return
    const turn = (step / 2) % 3, [say, reply, ...rest] = TALKS[turn]
    one('[data-say]').textContent = say
    one('[data-reply]').textContent = reply
    lines.forEach((l, i) => { [l.dataset.line, l.textContent] = rest[i] })
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)')
  let clock
  const start = () => { clearInterval(clock); if (!still.matches) clock = setInterval(tick, 1600) }
  still.addEventListener('change', start)
  start()

  // Follow the work: the status list lights up the step in the middle of the window, and its line fills as the page scrolls.
  const steps = all('.step'), stages = one('.stages'), marks = all('.stages a')
  function follow() {
    const middle = innerHeight / 2, boxes = steps.map(s => s.getBoundingClientRect())
    let n = boxes.findIndex(b => b.bottom > middle)
    if (n < 0) n = steps.length - 1
    const part = Math.min(1, Math.max(0, (middle - boxes[n].top) / boxes[n].height))
    stages.style.setProperty('--p', ((n + part) / steps.length).toFixed(3))
    marks.forEach((m, i) => m.classList.toggle('now', i === n))
  }
  let due = false
  const soon = () => {
    if (due) return
    due = true
    requestAnimationFrame(() => { due = false; follow() })
  }
  addEventListener('scroll', soon, {passive: true})
  addEventListener('resize', soon)
  follow()
  if (still.matches) return

  // Saved work: every 4.5 seconds the search asks something else, and the card that answers it lifts.
  const saved = one('[data-saved]'), fan = one('.fan'), cards = all('.cd'), ask = one('[data-ask]'), caret = one('.caret')
  const wait = ms => new Promise(done => setTimeout(done, ms))
  let at = 0, turn = 0, timer = 0, hovering = false
  async function search(text) {
    const mine = ++turn // a newer question stops this one
    caret.classList.add('keying')
    while (ask.textContent) {
      ask.textContent = ask.textContent.slice(0, -1)
      await wait(18)
      if (mine !== turn) return
    }
    for (let n = 1; n <= text.length; n++) {
      ask.textContent = text.slice(0, n)
      await wait(40)
      if (mine !== turn) return
    }
    caret.classList.remove('keying')
  }
  function next() {
    if (document.hidden || hovering) return
    cards[at].classList.remove('now')
    at = (at + 1) % cards.length
    cards[at].classList.add('now')
    search(cards[at].dataset.q)
  }
  saved.classList.add('moves')
  fan.addEventListener('pointerenter', e => { hovering = e.pointerType === 'mouse' })
  fan.addEventListener('pointerleave', () => { hovering = false })
  new IntersectionObserver(seen => {
    clearInterval(timer)
    if (seen.at(-1).isIntersecting) timer = setInterval(next, 4500)
  }, {threshold: .2}).observe(saved)
})()
