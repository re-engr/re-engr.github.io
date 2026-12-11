(function () {
  'use strict';
  // Enhance articles before the home-page-only search setup.
  document.querySelectorAll('.article-page .entry img').forEach(function (image) {
    if (image.closest('a, button') || !image.getAttribute('src')) return;
    var link = document.createElement('a');
    link.className = 'article-image-original';
    link.href = image.getAttribute('src');
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.title = 'Открыть изображение в оригинальном размере';
    link.setAttribute('aria-label', 'Открыть изображение в оригинальном размере' +
      (image.alt && image.alt !== '_config.yml' ? ': ' + image.alt : ''));
    image.parentNode.insertBefore(link, image);
    link.appendChild(image);
  });
  document.querySelectorAll('.article-page .entry table:not(.no-border)').forEach(function (table) {
    if (table.closest('.highlight, .article-table-scroll')) return;
    var wrapper = document.createElement('div');
    wrapper.className = 'article-table-scroll';
    wrapper.tabIndex = 0;
    wrapper.setAttribute('role', 'region');
    wrapper.setAttribute('aria-label', 'Таблица с горизонтальной прокруткой');
    table.parentNode.insertBefore(wrapper, table);
    wrapper.appendChild(table);
  });

  // Long articles: an optional outline without changing the original text.
  var entry = document.querySelector('.article-page .entry');
  if (entry) {
    var headings = Array.from(entry.querySelectorAll('h2, h3, h4')).filter(function (h) {
      return h.textContent.trim() && !h.closest('blockquote, pre, table');
    });
    // Keep only the first two relative heading levels in the navigation.
    var outlineBase = Math.min.apply(null, headings.map(function (h) { return Number(h.tagName.slice(1)); }));
    headings = headings.filter(function (h) { return Number(h.tagName.slice(1)) <= outlineBase + 1; });
    // Author-written contents and in-text anchor links do not replace the
    // persistent navigation. Keep them intact and build the outline separately.
    if (headings.length >= 3 && entry.textContent.length >= 2000) {
      var outline = document.createElement('details');
      outline.className = 'article-outline';
      outline.open = window.matchMedia('(min-width: 1500px)').matches;
      var summary = document.createElement('summary');
      summary.textContent = 'В этой статье';
      outline.appendChild(summary);
      var list = document.createElement('ul');
      var minLevel = Math.min.apply(null, headings.map(function (h) { return Number(h.tagName.slice(1)); }));
      var links = [];
      headings.forEach(function (heading, i) {
        if (!heading.id) {
          var id = 'journal-heading-' + (i + 1);
          while (document.getElementById(id)) id += '-';
          heading.id = id;
        }
        var item = document.createElement('li');
        item.className = 'outline-level-' + Math.min(2, Number(heading.tagName.slice(1)) - minLevel);
        var link = document.createElement('a');
        link.href = '#' + encodeURIComponent(heading.id);
        link.textContent = heading.textContent.trim();
        item.appendChild(link);
        list.appendChild(item);
        links.push(link);
      });
      outline.appendChild(list);
      entry.parentNode.insertBefore(outline, entry);
      var updateOutline = function () {
        var active = -1;
        headings.forEach(function (heading, i) { if (heading.getBoundingClientRect().top <= 100) active = i; });
        links.forEach(function (link, i) {
          if (i === active) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      };
      window.addEventListener('scroll', updateOutline, {passive: true});
      window.addEventListener('resize', updateOutline);
      updateOutline();
    }
  }
  // A quiet return-to-top control, visible only after scrolling.
  var topButton = document.createElement('button');
  topButton.type = 'button';
  topButton.className = 'journal-to-top';
  topButton.textContent = '↑';
  topButton.title = 'Наверх';
  topButton.setAttribute('aria-label', 'Наверх');
  topButton.hidden = true;
  document.body.appendChild(topButton);
  function updateTop() { topButton.hidden = window.scrollY < 650; }
  window.addEventListener('scroll', updateTop, {passive: true});
  topButton.addEventListener('click', function () {
    window.scrollTo({top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  });
  updateTop();
  var search = document.getElementById('journal-search');
  var filters = document.getElementById('topic-filters');
  var form = document.getElementById('journal-search-wrap');
  if (!search || !filters) return;
  var cards = Array.from(document.querySelectorAll('.journal-card'));
  var topicOrder = ['ZigBee и умный дом', 'Промэлектроника', 'Автоэлектроника'];
  var topics = Array.from(new Set(cards.map(function (card) { return card.dataset.topic; }))).sort(function (a, b) {
    var ai = topicOrder.indexOf(a);
    var bi = topicOrder.indexOf(b);
    if (ai !== -1 || bi !== -1) return (ai === -1 ? topicOrder.length : ai) - (bi === -1 ? topicOrder.length : bi);
    return a.localeCompare(b, 'ru');
  });
  function addCount(button, name, count) {
    button.textContent = '';
    var label = document.createElement('span');
    label.textContent = name;
    var number = document.createElement('span');
    number.className = 'topic-count';
    number.textContent = String(count);
    button.appendChild(label);
    button.appendChild(number);
  }
  addCount(filters.querySelector('button'), 'Все записи', cards.length);
  topics.forEach(function (name) {
    var button = document.createElement('button');
    button.type = 'button';
    button.dataset.topic = name;
    button.setAttribute('aria-pressed', 'false');
    addCount(button, name, cards.filter(function (card) { return card.dataset.topic === name; }).length);
    filters.appendChild(button);
  });
  var buttons = Array.from(filters.querySelectorAll('button'));
  var topic = '';
  var page = 1;
  var pageSize = 10;
  var pager = document.getElementById('journal-pagination');
  var normalize = function (s) { return s.toLocaleLowerCase('ru').replace(/ё/g, 'е').trim(); };
  var index = cards.map(function (card) { return normalize(card.dataset.search + ' ' + card.dataset.topic); });
  var stateKey = 're-engr-journal:' + window.location.pathname;
  var params = new URLSearchParams(window.location.search);
  var saved = null;
  try { saved = JSON.parse(sessionStorage.getItem(stateKey) || 'null'); } catch (e) {}
  function saveState() {
    try { sessionStorage.setItem(stateKey, JSON.stringify({topic: topic, query: search.value, page: page, y: window.scrollY})); } catch (e) {}
  }
  function setTopic(value) {
    topic = topics.indexOf(value) !== -1 ? value : '';
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.topic === topic)); });
  }
  var visibleText = cards.map(function (card) {
    return Array.from(card.querySelectorAll('h2 a, .journal-card-body > p')).map(function (el) {
      return {el: el, text: el.textContent};
    });
  });
  function highlight(item, words) {
    var text = item.text;
    var folded = text.toLocaleLowerCase('ru').replace(/ё/g, 'е');
    var matches = [];
    words.forEach(function (word) {
      var start = 0;
      while ((start = folded.indexOf(word, start)) !== -1) {
        matches.push([start, start + word.length]);
        start += word.length;
      }
    });
    matches.sort(function (a, b) { return a[0] - b[0]; });
    var merged = [];
    matches.forEach(function (match) {
      var last = merged[merged.length - 1];
      if (last && match[0] <= last[1]) last[1] = Math.max(last[1], match[1]);
      else merged.push(match.slice());
    });
    item.el.textContent = '';
    var offset = 0;
    merged.forEach(function (match) {
      item.el.appendChild(document.createTextNode(text.slice(offset, match[0])));
      var mark = document.createElement('mark');
      mark.textContent = text.slice(match[0], match[1]);
      item.el.appendChild(mark);
      offset = match[1];
    });
    item.el.appendChild(document.createTextNode(text.slice(offset)));
  }
  function renderPager(totalPages) {
    pager.textContent = '';
    pager.hidden = totalPages <= 1;
    if (pager.hidden) return;
    function addButton(label, target, disabled, current, description) {
      var button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.disabled = disabled;
      if (description) button.setAttribute('aria-label', description);
      if (current) button.setAttribute('aria-current', 'page');
      button.addEventListener('click', function () {
        page = target;
        filter();
        document.getElementById('journal-title').scrollIntoView({block: 'start', behavior: 'auto'});
        saveState();
        var active = pager.querySelector('[aria-current="page"]');
        if (active) active.focus({preventScroll: true});
      });
      pager.appendChild(button);
    }
    addButton('←', page - 1, page === 1, false, 'Предыдущая страница');
    for (var n = 1; n <= totalPages; n++) {
      if (n === 1 || n === totalPages || Math.abs(n - page) <= 2) {
        addButton(String(n), n, false, n === page, 'Страница ' + n);
      } else if (n === page - 3 || n === page + 3) {
        var dots = document.createElement('span');
        dots.textContent = '…';
        pager.appendChild(dots);
      }
    }
    addButton('→', page + 1, page === totalPages, false, 'Следующая страница');
  }
  function filter() {
    var words = normalize(search.value).split(/\s+/).filter(Boolean);
    var matches = cards.map(function (card, i) {
      return (!topic || card.dataset.topic === topic) && words.every(function (word) { return index[i].includes(word); });
    });
    var count = matches.filter(Boolean).length;
    var totalPages = Math.max(1, Math.ceil(count / pageSize));
    page = Math.max(1, Math.min(totalPages, page));
    var first = (page - 1) * pageSize;
    var last = Math.min(first + pageSize, count);
    var position = 0;
    cards.forEach(function (card, i) {
      var show = matches[i] && position >= first && position < last;
      if (matches[i]) position++;
      card.hidden = !show;
      visibleText[i].forEach(function (item) { highlight(item, show ? words : []); });
    });
    var status = (!topic && !words.length) ? cards.length + ' публикаций' : 'Найдено: ' + count + ' из ' + cards.length;
    if (totalPages > 1) status += ' · Показано ' + (first + 1) + '–' + last;
    document.getElementById('journal-count').textContent = status;
    document.getElementById('journal-empty').hidden = count !== 0;
    renderPager(totalPages);
  }
  buttons.forEach(function (button) {
    button.addEventListener('click', function () {
      setTopic(button.dataset.topic);
      page = 1;
      filter();
      saveState();
    });
  });
  search.addEventListener('input', function () { page = 1; filter(); saveState(); });
  if (form) form.addEventListener('submit', function (event) { event.preventDefault(); page = 1; filter(); saveState(); });
  filters.hidden = false;
  var navigation = window.performance && performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
  var restore = !params.has('q') && (params.has('return') || (navigation && navigation.type === 'back_forward'));
  if (restore && saved) {
    setTopic(saved.topic);
    search.value = saved.query || '';
    page = Math.max(1, Math.floor(Number(saved.page) || 1));
  } else if (params.has('q')) {
    search.value = params.get('q');
  }
  filter();
  if (restore && saved) {
    requestAnimationFrame(function () { window.scrollTo(0, Number(saved.y) || 0); });
  }
  if (params.has('return')) {
    params.delete('return');
    history.replaceState(history.state, '', window.location.pathname + (params.toString() ? '?' + params.toString() : '') + window.location.hash);
  }
  document.addEventListener('click', function (event) {
    if (event.target.closest('.journal-card a')) saveState();
  });
  window.addEventListener('pagehide', saveState);
})();
