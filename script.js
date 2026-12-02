/* Ovelo landing page. Small on purpose: no libraries. */
(function () {
  var root = document.documentElement;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Main button: label and link come from the <html> tag in index.html.
  //    With no link set, the buttons stay dimmed and cannot be clicked.
  var label = root.getAttribute('data-cta-label');
  var href = root.getAttribute('data-cta-href');
  document.querySelectorAll('[data-cta]').forEach(function (a) {
    if (label) a.textContent = label;
    if (!href) { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); return; }
    a.setAttribute('href', href);
    a.removeAttribute('aria-disabled');
    if (/^https?:/i.test(href)) a.setAttribute('rel', 'noopener');
  });

  // 2. Hairline under the nav once the page scrolls.
  var nav = document.querySelector('.nav');
  function onScroll() { nav.classList.toggle('is-stuck', window.scrollY > 8); }
  onScroll();
  window.addEventListener('scroll', onScroll, {passive: true});

  // 3. The app picture plays a short story (under 30 seconds), then rests on a state you can click.
  var mock = document.querySelector('.mock');
  if (mock) setUpDemo(mock);

  // 4. Fade sections in as they enter the screen.
  var items = document.querySelectorAll('.reveal');
  if (calm || !('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('in'); });
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, {rootMargin: '0px 0px -8% 0px', threshold: 0.08});
  items.forEach(function (el) { io.observe(el); });

  /* ------------------------------------------------------------------
     The demo. Everything here is made-up sample content; nothing is sent
     anywhere. One timeline (play) schedules every step by its second;
     the three chips at the end replay one answer each (ask).
     Reduced motion: no timeline, the finished picture, answers appear at once.
     ------------------------------------------------------------------ */
  function setUpDemo(mock) {
    var body = mock.querySelector('.mock-body');
    var linesBox = mock.querySelector('.m-lines');
    var lines = Array.prototype.slice.call(mock.querySelectorAll('.m-line'));
    var flagged = mock.querySelector('.m-line.is-flag');
    var clock = mock.querySelector('.m-meta-live b');
    var when = mock.querySelector('.mock-when-t');
    var thread = mock.querySelector('.m-thread');
    var input = mock.querySelector('.m-input');
    var typed = mock.querySelector('.m-input-t');
    var recBtn = mock.querySelector('.m-rec');
    var cursor = mock.querySelector('.m-cursor');
    var idle = typed.getAttribute('data-idle');
    var timers = [];
    var ticker = null;
    var pointer = false;   // the fake pointer is used on wide screens only

    var EMPTY = '<p class="m-empty t">Ask anything about this class. Answers point to the lecture they came from.</p>';
    var IN_CLASS = 'Tuesday, 9:02 AM \u00b7 In class';
    var LATER = 'Sunday, 11:48 PM \u00b7 Midterm on Tuesday';
    var QUIZ = [
      {q: 'If concert ticket prices go up, what happens to demand?',
       o: ['People buy fewer tickets', 'People buy more tickets', 'Nothing changes'], right: 0, pick: 0},
      {q: 'What is equilibrium?',
       o: ['The highest price a seller can charge', 'The price where supply meets demand', 'The price a store pays for its stock'], right: 1, pick: 0,
       why: 'The price where supply meets demand.', jump: '18:47'},
      {q: 'Which topics did your professor flag for the midterm?',
       o: ['Supply, demand, and equilibrium', 'Taxes and tariffs', 'Inflation and interest rates'], right: 0, pick: 0}
    ];
    var ASKS = {
      catchup: {q: 'Catch me up.', html:
        '<ul class="m-ul">' +
        '<li class="t" style="--d:.3s">Price up, people buy less (demand). Price up, companies sell more (supply). <span class="cite">Oct 6</span></li>' +
        '<li class="t" style="--d:1s">Elasticity: how much buyers react when a price changes. <span class="cite">Oct 13</span></li>' +
        '<li class="t" style="--d:1.7s">A price ceiling, like rent control, caps the price and can cause shortages. <span class="cite">Oct 20</span></li>' +
        '</ul>'},
      midterm: {q: 'What’s actually on the midterm?', html:
        '<div class="m-a">' + words('Supply, demand, and equilibrium. Your professor said so on Oct 6 at 11:31.', 0.3) +
        '<button class="cite t" type="button" data-jump="11:31" style="--d:1.2s">Oct 6 · 11:31</button></div>' +
        '<div class="m-next t" style="--d:2.4s"><span class="m-next-k">Study it</span>' +
        '<button class="chip" type="button" data-quiz>Practice test</button><span class="chip">Flashcards</span><span class="chip">Cheat sheet</span></div>'},
      grade: {q: 'What do I need on the midterm to keep an A-?', html:
        '<div class="m-a"><p class="m-big t" style="--d:.3s">82%</p>' +
        '<p class="t" style="--d:.6s">The midterm is 30% of your grade.</p>' +
        '<p class="m-small t" style="--d:1s">Uses the weights in your syllabus.</p>' +
        '<span class="cite t" style="--d:1.3s">Syllabus · Econ 101</span></div>'}
    };

    // A sentence whose words fade in one after another, starting `from` seconds in.
    function words(text, from) {
      return '<p>' + text.split(' ').map(function (w, i) {
        return '<span class="t w" style="--d:' + (from + i * 0.05).toFixed(2) + 's">' + w + '</span>';
      }).join(' ') + '</p>';
    }
    function bubble(q) { return '<div class="m-q t">' + q + '</div>'; }

    // Run fn at `sec` seconds. Reduced motion runs it straight away, in the order written.
    function at(sec, fn) { if (calm) fn(); else timers.push(setTimeout(fn, sec * 1000)); }
    function stop() {
      timers.forEach(clearTimeout); timers = [];
      if (ticker) { clearInterval(ticker); ticker = null; }
    }

    // The pointer: move onto an element (fx, fy: where on it, 0 to 1), and press it.
    function point(el, fx, fy) {
      if (!pointer || !el) return;
      var b = body.getBoundingClientRect(), r = el.getBoundingClientRect();
      cursor.classList.add('on');
      cursor.style.transform = 'translate(' + (r.left - b.left + r.width * fx) + 'px,' + (r.top - b.top + r.height * fy) + 'px)';
    }
    function press(el) {
      if (!pointer || !el) return;
      cursor.classList.remove('tap'); void cursor.offsetWidth; cursor.classList.add('tap');
      el.classList.add('pressed');
      setTimeout(function () { el.classList.remove('pressed'); }, 160);
    }

    // Bring one transcript line into view and light it up. This is what a citation does.
    function jump(time, byUser) {
      var line = mock.querySelector('.m-line[data-t="' + time + '"]');
      if (!line) return;
      if (linesBox.scrollHeight > linesBox.clientHeight + 1) {
        linesBox.scrollTop = line.offsetTop - (linesBox.clientHeight - line.offsetHeight) / 2;
      }
      line.classList.remove('is-linked'); void line.offsetWidth; line.classList.add('is-linked');
      setTimeout(function () { line.classList.remove('is-linked'); }, 2000);
      if (byUser) {
        var r = line.getBoundingClientRect();
        if (r.top < 70 || r.bottom > window.innerHeight) line.scrollIntoView({block: 'center', behavior: calm ? 'auto' : 'smooth'});
      }
    }

    // Type a question into the box starting at `t`, send it, show the answer. Returns the second it was sent.
    function typeAsk(t, key, perChar) {
      var a = ASKS[key];
      at(t, function () { point(input, 0.3, 0.55); });
      at(t + 0.6, function () { press(input); input.classList.add('is-typing'); typed.textContent = ''; });
      a.q.split('').forEach(function (ch, i) {
        at(t + 0.7 + i * perChar, function () { typed.textContent = a.q.slice(0, i + 1); });
      });
      var sent = t + 0.7 + a.q.length * perChar + 0.3;
      at(sent, function () {
        input.classList.remove('is-typing'); typed.textContent = idle;
        thread.classList.remove('out');
        thread.innerHTML = bubble(a.q) + a.html;
      });
      return sent;
    }

    // The practice test plays itself: three questions, one wrong, then the score.
    function quiz(t) {
      var score = 0;
      function show(i) {
        var q = QUIZ[i];
        thread.innerHTML = '<div class="quiz t"><div class="quiz-h"><span>Practice test</span><b>' + (i + 1) + ' of 3</b></div>' +
          '<p class="quiz-q">' + q.q + '</p>' +
          q.o.map(function (o) { return '<span class="opt">' + o + '</span>'; }).join('') +
          '<div class="quiz-f"></div></div>';
      }
      function answer(i) {
        var q = QUIZ[i], opts = thread.querySelectorAll('.opt');
        press(opts[q.pick]);
        opts[q.right].classList.add('is-right');
        if (q.pick === q.right) { score++; return; }
        opts[q.pick].classList.add('is-wrong');
        thread.querySelector('.quiz-f').innerHTML = '<p class="t">' + q.why +
          ' <button class="jump" type="button" data-jump="' + q.jump + '">Your professor covered this at ' + q.jump + ' →</button></p>';
      }
      at(t, function () { thread.classList.remove('out'); show(0); });
      at(t + 0.5, function () { point(thread.querySelectorAll('.opt')[0], 0.5, 0.6); });
      at(t + 1.1, function () { answer(0); });
      at(t + 1.8, function () { show(1); });
      at(t + 2.3, function () { point(thread.querySelectorAll('.opt')[0], 0.5, 0.6); });
      at(t + 2.9, function () { answer(1); });
      at(t + 3.5, function () { point(thread.querySelector('.jump'), 0.5, 0.6); });
      at(t + 4.1, function () { press(thread.querySelector('.jump')); jump('18:47'); });
      at(t + 4.9, function () { show(2); });
      at(t + 5.3, function () { point(thread.querySelectorAll('.opt')[0], 0.5, 0.6); });
      at(t + 5.9, function () { answer(2); });
      at(t + 6.2, function () {
        thread.querySelector('.quiz-h b').textContent = 'Done';
        thread.querySelector('.quiz-f').innerHTML = '<p class="quiz-s t">Score <b>' + score + ' of 3</b></p>';
      });
      return t + 6.2;
    }

    // Change the line that says when the scene takes place.
    function setWhen(text) {
      when.classList.add('swap');
      setTimeout(function () { when.textContent = text; when.classList.remove('swap'); }, calm ? 0 : 300);
    }

    // The resting picture: whole transcript, the midterm answer, the three chips.
    function rest() {
      stop();
      mock.classList.remove('is-playing', 'is-rec');
      lines.forEach(function (l) { l.classList.add('on'); });
      flagged.classList.add('lit');
      cursor.classList.remove('on');
      when.classList.remove('swap'); when.textContent = LATER;
      input.classList.remove('is-typing'); typed.textContent = idle;
      linesBox.scrollTop = 0;
    }

    // One chip: type its question, show its answer.
    function ask(key) {
      rest();
      pointer = false;
      thread.classList.remove('out');
      typeAsk(-0.6, key, 0.022);
    }

    // The whole story, by the second.
    function play() {
      stop();
      pointer = !calm && recBtn.offsetParent !== null;
      mock.classList.remove('is-playing'); void mock.offsetWidth;   // restarts the progress line
      mock.classList.add('is-playing', 'is-rec');
      cursor.classList.remove('on');
      when.classList.remove('swap'); when.textContent = IN_CLASS;
      input.classList.remove('is-typing'); typed.textContent = idle;
      thread.classList.remove('out'); thread.innerHTML = EMPTY;
      linesBox.scrollTop = 0;
      // The pointer waits, unseen, in the middle of the picture so its first move is a short one.
      cursor.style.transition = 'none';
      cursor.style.transform = 'translate(' + body.clientWidth * 0.55 + 'px,' + body.clientHeight * 0.6 + 'px)';
      void cursor.offsetWidth;
      cursor.style.transition = '';

      // 0-4  Tuesday, in class. Recording is already on; the lecture is written out as it is said.
      var arrive = [0, 0.43, 1.19, 1.93, 2.69, 3.26];   // matches each line's own timestamp on a clock that runs to 33:00
      lines.forEach(function (l, i) { l.classList.toggle('on', i === 0); l.classList.remove('is-linked'); });
      flagged.classList.remove('lit');
      var began = Date.now();
      clock.textContent = '00:02';
      ticker = setInterval(function () {
        var secs = Math.min(1980, Math.round((Date.now() - began) / 3400 * 1980));
        clock.textContent = ('0' + Math.floor(secs / 60)).slice(-2) + ':' + ('0' + secs % 60).slice(-2);
      }, 70);
      lines.forEach(function (l, i) {
        if (i) at(arrive[i], function () {
          l.classList.add('on');
          var over = l.offsetTop + l.offsetHeight + 14 - linesBox.clientHeight;
          if (over > linesBox.scrollTop) linesBox.scrollTop = over;
        });
      });
      at(1.6, function () { flagged.classList.add('lit', 'is-linked'); });
      at(3.4, function () { clearInterval(ticker); ticker = null; flagged.classList.remove('is-linked'); });
      // The transcript is left where a finished lecture would be: scrolled on past its first line.
      at(3.6, function () { linesBox.scrollTop = lines[1].offsetTop - 10; });

      // 4-5  The lecture ends: Stop. Then it is Sunday night, two days before the midterm.
      at(3.3, function () { point(recBtn, 0.6, 0.55); });
      at(3.95, function () { press(recBtn); mock.classList.remove('is-rec'); });
      at(4.6, function () { setWhen(LATER); });

      // 5-11  Catch me up.
      typeAsk(5.3, 'catchup', 0.045);

      // 12-17  What is on the midterm, and the proof: the citation opens the exact line.
      typeAsk(11.6, 'midterm', 0.028);
      at(14.7, function () { point(thread.querySelector('.cite'), 0.5, 0.6); });
      at(15.4, function () { press(thread.querySelector('.cite')); jump('11:31'); });

      // 17-23.5  Practice test.
      at(16.6, function () { point(thread.querySelector('[data-quiz]'), 0.5, 0.6); });
      at(17.2, function () { press(thread.querySelector('[data-quiz]')); });
      quiz(17.3);

      // 23.5-27  The grade question.
      typeAsk(23.4, 'grade', 0.018);
      at(25.3, function () { cursor.classList.remove('on'); });

      // 27  Rest: the last answer stays, the three questions appear under the box.
      at(27.4, function () { mock.classList.remove('is-playing'); });
    }

    // Clicks: Replay, the three chips, any citation, the practice test button.
    mock.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('button') : null;
      if (!el || !mock.contains(el)) return;
      if (el.classList.contains('mock-replay')) { if (calm) rest(); else play(); return; }
      if (mock.classList.contains('is-playing')) return;   // the story is running; let it
      if (el.hasAttribute('data-ask')) ask(el.getAttribute('data-ask'));
      else if (el.hasAttribute('data-jump')) jump(el.getAttribute('data-jump'), true);
      else if (el.hasAttribute('data-quiz')) { rest(); pointer = false; quiz(0); }
    });

    mock.classList.add('demo');
    rest();
    if (calm) return;
    if (!('IntersectionObserver' in window)) { play(); return; }
    var seen = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { seen.disconnect(); play(); }
    }, {threshold: 0.15});
    seen.observe(mock);
  }
})();
