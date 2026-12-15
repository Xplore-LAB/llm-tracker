// Journals and research communities share the research page's view navigation with the conference timeline.
(() => {
  const sections = new Map([
    ['journal', document.getElementById('conference-journals')],
    ['frontier', document.getElementById('conference-frontier')]
  ].filter(([, section]) => section));

  TYPES.commit = ['承诺到会议', '#6b5b95'];
  const labels = { journal: '📖 期刊投稿', frontier: '🔎 研究视野' };
  for (const view of sections.keys()) VIEWS.push([view, labels[view]]);
  const originalRender = render;
  const originalToolbar = renderToolbar;
  const originalCaveat = renderCaveat;
  const originalSetView = setView;

  renderToolbar = function () {
    if (!sections.has(VIEW)) originalToolbar();
  };
  renderCaveat = function () {
    if (!sections.has(VIEW)) originalCaveat();
  };
  render = function () {
    const supplemental = sections.has(VIEW);
    for (const [view, section] of sections) section.hidden = view !== VIEW;
    for (const id of ['toolbar', 'stats', 'caveat']) {
      document.getElementById(id).style.display = supplemental ? 'none' : '';
    }
    if (supplemental) {
      for (const id of ['board', 'countdown', 'tlwrap', 'watchwrap']) {
        document.getElementById(id).style.display = 'none';
      }
    } else {
      originalRender();
    }
  };
  setView = function (view) {
    originalSetView(view);
    const url = new URL(location.href);
    url.searchParams.set('view', view);
    history.replaceState(null, '', url);
  };

  const initialView = new URLSearchParams(location.search).get('view');
  if (sections.has(initialView)) VIEW = initialView;
  renderViews();
  if (sections.has(VIEW)) render();
})();

// Both layouts use the same filtered and sorted collection.
(() => {
  const section = document.getElementById('conference-journals');
  const grid = section?.querySelector('.journal-grid');
  if (!grid) return;
  const cards = Array.from(grid.children);
  const controls = document.createElement('div');
  controls.className = 'journal-controls';
  controls.innerHTML = `
    <div class="journal-layout" role="group" aria-label="展示形式">
      <button type="button" data-layout="cards" aria-pressed="true">卡片</button>
      <button type="button" data-layout="list" aria-pressed="false">列表</button>
    </div>
    <label>中科院 Top<select id="journal-top"><option value="">全部期刊</option><option value="top">仅看 Top</option></select></label>
    <label>关键词<input id="journal-query" type="search" placeholder="名称、领域或研究方向"></label>
    <label>领域<select id="journal-field"><option value="">全部领域</option></select></label>
    <label>研究方向<select id="journal-topic"><option value="">全部方向</option><option value="agent">Agent</option><option value="llm">LLM</option><option value="industrial">工业控制</option></select></label>
    <label>CCF 等级<select id="journal-ccf"><option value="">全部等级</option><option>A</option><option>B</option><option>C</option><option value="unknown">未入 CCF 目录</option></select></label>
    <label>IF 年份<select id="journal-year"><option value="">全部年份</option></select></label>
    <label>最低 IF<input id="journal-min" type="number" min="0" step="0.1" placeholder="不限"></label>
    <label>最高 IF<input id="journal-max" type="number" min="0" step="0.1" placeholder="不限"></label>
    <label>指标状态<select id="journal-metric"><option value="">全部</option><option value="known">已核验</option><option value="unknown">待核验</option></select></label>
    <label>排序<select id="journal-sort"><option value="default">默认顺序</option><option value="if-desc">IF 从高到低</option><option value="if-asc">IF 从低到高</option><option value="ccf">CCF 等级</option><option value="name">名称 A–Z</option></select></label>
    <button type="button" id="journal-reset">重置筛选</button>`;
  grid.before(controls);
  const status = document.createElement('p');
  status.className = 'journal-results'; status.setAttribute('role', 'status');
  grid.before(status);
  const note = document.createElement('p');
  note.className = 'journal-intro';
  note.textContent = 'IF 为两年 Journal Impact Factor，年份为指标统计年。不同年份分开展示，可用年份筛选统一比较；待核验不代表没有 IF，设置数值区间时仅显示已核验条目。';
  controls.before(note);
  const wrapper = document.createElement('div');
  wrapper.className = 'journal-table-wrap'; wrapper.hidden = true;
  wrapper.innerHTML = '<table class="journal-table"><caption>期刊投稿列表</caption><thead><tr><th scope="col">期刊</th><th scope="col">领域</th><th scope="col">CCF</th><th scope="col">影响因子 / 年份</th><th scope="col">投稿方式</th><th scope="col">投稿指南</th></tr></thead><tbody></tbody></table>';
  grid.after(wrapper);
  const body = wrapper.querySelector('tbody');
  const fields = controls.querySelector('#journal-field');
  for (const field of new Set(cards.map(card => card.dataset.field))) fields.add(new Option(field, field));
  const years = controls.querySelector('#journal-year');
  for (const year of [...new Set(cards.map(card => card.dataset.year).filter(Boolean))].sort().reverse()) years.add(new Option(year, year));
  const rows = new Map(cards.map(card => {
    const row = document.createElement('tr');
    const title = document.createElement('div');
    title.append(card.querySelector('h3').cloneNode(true));
    const top = card.querySelector('.journal-top-badge');
    if (top) title.append(top.cloneNode(true));
    const cells = [title, card.dataset.field, card.dataset.ccf === 'unknown' ? '未入 CCF 目录' : 'CCF-' + card.dataset.ccf, card.querySelector('.journal-impact'), card.querySelector('.journal-mode'), card.querySelector('a[href]')];
    // Use the official submission link, independently of the metric source link.
    cells[5] = Array.from(card.querySelectorAll('a')).find(a => a.textContent.includes('官方投稿'));
    for (const content of cells) {
      const cell = document.createElement('td');
      if (typeof content === 'string') cell.textContent = content;
      else if (content) cell.append(content.cloneNode(true));
      row.append(cell);
    }
    return [card, row];
  }));
  let layout = 'cards';
  const val = id => controls.querySelector('#journal-' + id).value;
  function update() {
    const query = val('query').trim().toLocaleLowerCase();
    const min = val('min'), max = val('max');
    const invalid = min !== '' && max !== '' && Number(min) > Number(max);
    const filtered = cards.filter(card => {
      const d = card.dataset, known = d.if !== '';
      return !invalid && (!query || card.textContent.toLocaleLowerCase().includes(query)) &&
        (!val('topic') || d.topics.split(' ').includes(val('topic'))) && (!val('field') || d.field === val('field')) && (!val('ccf') || d.ccf === val('ccf')) &&
        (!val('top') || d.casTop === 'true') &&
        (!val('year') || d.year === val('year')) &&
        (!val('metric') || known === (val('metric') === 'known')) &&
        (min === '' || (known && Number(d.if) >= Number(min))) &&
        (max === '' || (known && Number(d.if) <= Number(max)));
    });
    const sort = val('sort');
    filtered.sort((a, b) => {
      if (sort.startsWith('if-')) {
        if (a.dataset.if === '') return b.dataset.if === '' ? 0 : 1;
        if (b.dataset.if === '') return -1;
        return (Number(a.dataset.if) - Number(b.dataset.if)) * (sort === 'if-desc' ? -1 : 1);
      }
      if (sort === 'ccf') {
        const rank = v => ({ A: 0, B: 1, C: 2 }[v] ?? 3);
        return rank(a.dataset.ccf) - rank(b.dataset.ccf) || a.dataset.name.localeCompare(b.dataset.name, 'en');
      }
      if (sort === 'name') return a.dataset.name.localeCompare(b.dataset.name, 'en');
      return cards.indexOf(a) - cards.indexOf(b);
    });
    grid.replaceChildren(...filtered);
    body.replaceChildren(...filtered.map(card => rows.get(card)));
    grid.hidden = layout !== 'cards'; wrapper.hidden = layout !== 'list' || !filtered.length;
    status.textContent = invalid ? '最低 IF 不能高于最高 IF，请调整区间。' : `显示 ${filtered.length} / ${cards.length} 本期刊` + (filtered.length ? '' : ' · 暂无匹配结果，请调整或重置筛选');
    for (const button of controls.querySelectorAll('[data-layout]')) button.setAttribute('aria-pressed', String(button.dataset.layout === layout));
  }
  controls.addEventListener('input', update);
  controls.addEventListener('change', update);
  controls.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button?.dataset.layout) { layout = button.dataset.layout; update(); }
    if (button?.id === 'journal-reset') {
      for (const input of controls.querySelectorAll('input,select')) input.value = input.id === 'journal-sort' ? 'default' : '';
      update();
    }
  });
  update();
})();

// Conference layouts share the original field, preparation-stage and search filters.
(() => {
  const timeline = document.getElementById('tlwrap');
  if (!timeline) return;
  try {
    if (!localStorage.getItem('llm-research-conf-group')) GROUP = 'series';
  } catch {
    GROUP = 'series';
  }
  const controls = document.createElement('div');
  controls.id = 'conference-controls';
  controls.className = 'journal-controls conference-controls';
  controls.hidden = true;
  controls.innerHTML = `
    <div class="conference-filter-row">
      <div class="journal-layout" role="group" aria-label="会议查看方式">
        <button type="button" data-conf-group="time" aria-pressed="false">按时间</button>
        <button type="button" data-conf-group="series" aria-pressed="false">按会议</button>
        <button type="button" data-conf-list aria-pressed="false">列表</button>
      </div>
      <input id="conference-query" type="search" aria-label="搜索会议或节点" placeholder="搜索会议或节点">
      <select id="conference-tier" aria-label="CCF 等级"><option value="">全部等级</option></select>
    </div>
    <details id="conference-more">
      <summary>更多筛选</summary>
      <div class="conference-filter-row">
        <label>会议领域<select id="conference-field"></select></label>
        <label>准备阶段<select id="conference-stage"><option value="all">全部阶段</option></select></label>
        <label>节点类型<select id="conference-type"><option value="">全部节点</option></select></label>
        <label>研究方向<select id="conference-topic"><option value="">全部方向</option><option value="agent">Agent</option><option value="llm">LLM</option><option value="industrial">工业控制</option></select></label>
        <label>日期起<input id="conference-start" type="date"></label>
        <label>日期止<input id="conference-end" type="date"></label>
        <label>时间状态<select id="conference-status"><option value="upcoming">当前及未来</option><option value="all">全部（含历史）</option><option value="past">已结束</option></select></label>
        <label>列表排序<select id="conference-sort"><option value="date-asc">日期从近到远</option><option value="date-desc">日期从远到近</option><option value="priority">研究方向优先</option><option value="tier">CCF 等级</option><option value="name">会议名称 A–Z</option></select></label>
      </div>
    </details>
    <a class="conference-archive" href="./conf/">会议志 ↗</a>
    <button type="button" id="conference-reset" hidden>重置筛选</button>`;
  const stats = document.getElementById('stats');
  const caveat = document.getElementById('caveat');
  const notes = document.createElement('details');
  notes.id = 'conference-notes';
  notes.hidden = true;
  notes.innerHTML = '<summary>图例与数据说明</summary><div class="conference-legends"></div><p id="conference-priorities" class="journal-intro"></p>';
  const priorities = notes.querySelector('p');
  const legends = notes.querySelector('.conference-legends');
  document.getElementById('watchwrap').after(notes);
  const toolbar = document.getElementById('toolbar');
  const countdown = document.getElementById('countdown');
  toolbar.after(controls);
  const status = document.createElement('p');
  status.id = 'conference-results'; status.className = 'journal-results';
  status.setAttribute('role', 'status'); status.hidden = true;
  controls.after(status);
  const wrapper = document.createElement('div');
  wrapper.id = 'conference-list'; wrapper.className = 'journal-table-wrap'; wrapper.hidden = true;
  wrapper.innerHTML = '<table class="journal-table"><caption>会议节点列表 · 日期及截止时区以官方说明为准</caption><thead><tr><th scope="col">会议</th><th scope="col">领域 / 等级</th><th scope="col">投稿匹配建议</th><th scope="col">节点</th><th scope="col">日期</th><th scope="col">时区 / 说明</th><th scope="col">来源 / 核验</th></tr></thead><tbody></tbody></table>';
  timeline.after(wrapper);
  const body = wrapper.querySelector('tbody');
  // A submission is actionable only if its own registration is still possible.
  TYPES.revision = ['受邀扩展 / 修订', '#6b5b95'];
  TYPES.wip = ['在研论文', '#6b5b95'];
  TYPES.open = ['投稿开通', '#756954'];
  T2STAGE.commit = T2STAGE.revision = T2STAGE.wip = T2STAGE.open = 'other';
  STAGES.other = ['其他节点', '#756954'];
  const field = controls.querySelector('#conference-field');
  const stage = controls.querySelector('#conference-stage');
  const search = controls.querySelector('#conference-query');
  const reset = controls.querySelector('#conference-reset');
  for (const [key, name] of FIELDS) field.add(new Option(name, key));
  for (const [key, [name]] of Object.entries(STAGES)) stage.add(new Option(name, key));
  const submissions = new Map();
  const rounds = [];
  const deadlines = new Set();
  const dayMs = 86400000;
  const beijingOffset = 8 * 3600000;
  const beijingDay = timestamp => Math.floor((timestamp + beijingOffset) / dayMs);
  let deadlineTimer;
  const expired = event => event.deadlineAt
    ? Date.parse(event.deadlineAt) <= Date.now()
    : dleft(event.d) < 0;
  const originalCompute = computeStages;
  computeStages = function () {
    originalCompute();
    submissions.clear();
    rounds.length = 0;
    deadlines.clear();
    for (const paper of C.events) {
      if (paper.t !== 'sub' || expired(paper)) continue;
      const first = paper.abstractDate
        ? C.events.find(e => e.s === paper.s && e.t === 'abs' && e.d === paper.abstractDate)
        : paper;
      if (!first || expired(first)) continue;
      deadlines.add(first);
      deadlines.add(paper);
      rounds.push({first, paper});
    }
    rounds.sort((a, b) => a.first.d.localeCompare(b.first.d) || a.paper.d.localeCompare(b.paper.d));
    for (const round of rounds) {
      if (!submissions.has(round.paper.s)) submissions.set(round.paper.s, round);
    }
    for (const key of Object.keys(stageMap)) {
      if (submissions.has(key)) stageMap[key] = 'open';
      else if (stageMap[key] === 'open' || rounds.some(r => r.paper.via === key) ||
               !C.events.some(e => e.s === key)) stageMap[key] = 'other';
    }
  };

  const shortlist = document.createElement('section');
  shortlist.id = 'submission-dates';
  shortlist.hidden = true;
  shortlist.innerHTML = `<div class="submission-heading"><h2>近期可投</h2><span>按最早截止日排序，每个系列显示最近一轮</span>
    <button type="button" aria-controls="submission-items" aria-expanded="false"></button></div>
    <ol id="submission-items"></ol>`;
  const foldedShortlist = document.createElement('details');
  foldedShortlist.id = 'conference-shortlist';
  foldedShortlist.hidden = true;
  const shortlistSummary = document.createElement('summary');
  foldedShortlist.append(shortlistSummary);
  status.after(foldedShortlist, shortlist);
  const list = shortlist.querySelector('ol');
  const more = shortlist.querySelector('button');
  const localTime = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  function expand(showAll) {
    more.setAttribute('aria-expanded', String(showAll));
    more.textContent = showAll ? '收起' : `展开全部 ${list.children.length} 个`;
    more.hidden = list.children.length <= 4;
    for (const [index, item] of Array.from(list.children).entries()) {
      item.hidden = !showAll && index >= 4;
    }
  }
  more.addEventListener('click', () => expand(more.getAttribute('aria-expanded') !== 'true'));
  const topConferenceTier = 'CCF-A';
  const conferenceTierLabel = tier => tier === topConferenceTier ? 'Top · CCF-A' : tier;
  function tierBadge(series) {
    const badge = document.createElement('em');
    badge.className = 'conference-grade';
    badge.textContent = conferenceTierLabel(series.tag.tier);
    badge.classList.toggle('conference-top-grade', series.tag.tier === topConferenceTier);
    badge.title = series.classificationNote || C.meta.classification?.edition || series.tag.tier;
    return badge;
  }
  function submissionRounds(events) {
    const visible = new Set(events);
    const seen = new Set();
    return rounds.filter(({first, paper}) => {
      if (seen.has(paper.s) || (!visible.has(first) && !visible.has(paper))) return false;
      seen.add(paper.s);
      return true;
    });
  }
  function submissionDates({first, paper}) {
    if (first === paper) return paper.d + ' 截稿';
    const paperDate = first.d.slice(0, 4) === paper.d.slice(0, 4) ? paper.d.slice(5) : paper.d;
    return first.d + ' 摘要 · ' + paperDate + ' 全文';
  }
  function daysUntilDeadline(event) {
    return event.deadlineAt
      ? beijingDay(Date.parse(event.deadlineAt)) - beijingDay(Date.now())
      : dleft(event.d);
  }
  function submissionCountdown(event) {
    const days = Math.max(0, daysUntilDeadline(event));
    const badge = document.createElement('span');
    badge.className = 'submission-countdown';
    badge.classList.toggle('soon', days <= 7);
    badge.textContent = days === 0 ? '今天截止' : '剩 ' + days + ' 天';
    const label = event.t === 'abs' ? '必交摘要截止' : '全文截止';
    const deadline = event.deadlineAt
      ? '北京时间 ' + localTime.format(new Date(event.deadlineAt))
      : event.d + '（时刻见官网）';
    badge.title = label + ' · ' + deadline;
    return badge;
  }
  function scheduleCountdownRefresh() {
    clearTimeout(deadlineTimer);
    if (VIEW !== 'conf' || !C?.events) return;

    const now = Date.now();
    const nextLocalDay = new Date(now);
    nextLocalDay.setHours(24, 0, 0, 0);
    let nextRefresh = Math.min(nextLocalDay.getTime(), (beijingDay(now) + 1) * dayMs - beijingOffset);
    for (const event of deadlines) {
      const time = Date.parse(event.deadlineAt);
      if (Number.isFinite(time)) nextRefresh = Math.min(nextRefresh, Math.max(time, now));
    }
    deadlineTimer = setTimeout(render, nextRefresh - now + 25);
  }
  function renderSubmissions(entries, grouped) {
    if (grouped && !foldedShortlist.contains(shortlist)) foldedShortlist.append(shortlist);
    if (!grouped && foldedShortlist.contains(shortlist)) foldedShortlist.after(shortlist);
    foldedShortlist.hidden = !grouped || !entries.length;
    shortlistSummary.textContent = '近期可投 · ' + entries.length + ' 个会议';
    shortlist.hidden = !entries.length;
    list.replaceChildren(...entries.map(({first, paper}) => {
      const item = document.createElement('li');
      item.dataset.series = paper.s;
      const link = document.createElement('a');
      link.href = first.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const series = C.series[paper.s];
      link.textContent = series.name + ' ↗';
      link.append(tierBadge(series));
      const dates = document.createElement('strong');
      dates.textContent = submissionDates({first, paper});
      const detail = document.createElement('span');
      detail.textContent = paper.label;
      const time = document.createElement('small');
      time.textContent = first.deadlineAt
        ? (first === paper ? '截止' : '摘要') + ' · 北京时间 ' + localTime.format(new Date(first.deadlineAt))
        : '具体时刻以投稿系统为准';
      time.append(' ', submissionCountdown(first));
      if (daysUntilDeadline(first) <= 3) item.classList.add('urgent');
      item.append(link, dates, detail, time);
      return item;
    }));
    expand(more.getAttribute('aria-expanded') === 'true');
  }
  const expandedConferences = new Set([location.hash.slice(1)].filter(Boolean));
  function foldConferenceGroups(entries, events) {
    const groups = Array.from(timeline.querySelectorAll(':scope > .sgroup'));
    const upcoming = new Map(entries.map((round, index) => ['s-' + round.paper.s, {round, index}]));
    const lastByGroup = new Map();
    for (const event of events) {
      const id = 's-' + event.s;
      const previous = lastByGroup.get(id);
      if (!previous || (event.e || event.d) >= (previous.e || previous.d)) lastByGroup.set(id, event);
    }
    const order = group => upcoming.get(group.id)?.index ?? groups.length;
    groups.sort((a, b) => order(a) - order(b));
    for (const group of groups) {
      const head = group.querySelector('.sg-head');
      const name = head.querySelector('.sg-name');
      const grade = head.querySelector('.stag:not(.focus)');
      const next = head.querySelector('.sg-next');
      const count = group.querySelectorAll('.evrow').length;

      const disclosure = document.createElement('details');
      disclosure.className = 'sgroup conference-disclosure';
      disclosure.id = group.id;
      disclosure.style.cssText = group.style.cssText;
      disclosure.open = expandedConferences.has(disclosure.id);
      const summary = document.createElement('summary');
      const identity = document.createElement('span');
      identity.className = 'conference-identity';
      identity.append(name);
      if (grade) identity.append(grade);

      const keyDate = document.createElement('span');
      keyDate.className = 'conference-key-date';
      const entry = upcoming.get(group.id);
      const last = lastByGroup.get(group.id);
      if (entry) {
        disclosure.classList.add('conference-actionable');
        const flag = document.createElement('span');
        flag.className = 'conference-ready-flag';
        flag.textContent = '可准备投稿';
        identity.append(flag);
        keyDate.textContent = submissionDates(entry.round);
      } else if (last && next?.classList.contains('done')) {
        keyDate.textContent = (last.e || last.d) + ' · ' + (last.label || TYPES[last.t]?.[0] || '已结束');
      } else {
        keyDate.textContent = next?.textContent.replace(/^最近：/, '') || '';
      }
      next?.remove();
      const meta = document.createElement('span');
      meta.className = 'conference-node-count';
      meta.textContent = count + ' 个节点';

      summary.append(identity, keyDate, entry ? submissionCountdown(entry.round.first) : meta);
      const panel = document.createElement('div');
      panel.className = 'conference-disclosure-body';
      panel.append(...group.children);
      disclosure.append(summary, panel);
      group.remove();
      timeline.append(disclosure);
      disclosure.addEventListener('toggle', () => {
        if (!disclosure.isConnected) return;
        if (disclosure.open) expandedConferences.add(disclosure.id);
        else expandedConferences.delete(disclosure.id);
      });
    }
    return groups.length;
  }
  // Keep a still-live AoE deadline on the timeline after local midnight.
  // Tables and filters always use the original official date.
  let renderingTimeline = false;
  const originalVisible = confVisible;
  const originalRender = render;
  const val = id => controls.querySelector('#conference-' + id).value;
  // Some watch entries use a year suffix for the next edition (e.g. emnlp27).
  const watchKey = item => C.series[item.s] ? item.s : item.s.replace(/[0-9]{2}$/, '');
  function updateWatch() {
    const label = document.querySelector('#watchwrap .watch-t span');
    if (!label) return;
    const entries = new Map((C.watch || []).map(item => [item.name, C.series[watchKey(item)]]));
    let visible = 0;
    for (const title of document.querySelectorAll('#watchwrap .wn-name')) {
      title.querySelector('.conference-grade')?.remove();
      const series = entries.get(title.textContent.trim());
      if (series) title.append(tierBadge(series));
      const card = title.closest('.wnote');
      card.hidden = !!val('tier') && series?.tag.tier !== val('tier');
      if (!card.hidden) visible++;
    }
    label.textContent = visible ? '日期待公布、待核验或采用其他评审方式的会议' : '该等级暂无观望会议';
  }
  const invalidDates = () => val('start') && val('end') && val('start') > val('end');
  const tierRank = tier => ({ 'CCF-A': 0, 'CCF-B': 1, 'CCF-C': 2, '未入 CCF 目录': 3 }[tier] ?? 4);
  let layout = 'timeline', initialized = false;
  confVisible = function () {
    const events = originalVisible().filter(event => {
      const series = C.series[event.s];
      if (STAGE === 'open' && !deadlines.has(event)) return false;
      const past = event.deadlineAt ? expired(event) : dleft(event.e || event.d) < 0;
      return !invalidDates() && (!val('topic') || series.priorityTopics?.includes(val('topic'))) && (!val('tier') || series.tag?.tier === val('tier')) &&
        (!val('type') || event.t === val('type')) &&
        (!val('start') || (event.e || event.d) >= val('start')) &&
        (!val('end') || event.d <= val('end')) &&
        (val('status') === 'all' || (val('status') === 'past' ? past : !past));
    });
    if (!renderingTimeline) return events;
    return events.map(event => {
      if (!event.deadlineAt || expired(event) || dleft(event.d) >= 0) return event;
      const local = localTime.format(new Date(event.deadlineAt));
      return {...event, d: fmtToday(), note: `北京时间 ${local} 截止。官网日期 ${event.d}。${event.note}`};
    });
  };
  function cell(row, value) {
    const td = document.createElement('td');
    if (value instanceof Node) td.append(value); else td.textContent = value || '—';
    row.append(td); return td;
  }
  render = function () {
    const conference = VIEW === 'conf';
    const community = VIEW === 'frontier';
    if (C?.events && (conference || community)) {
      computeStages();
      if (conference) {
        renderStats();
        SHOWPAST = val('status') !== 'upcoming';
      }
    }
    notes.hidden = !conference;
    if (conference && !notes.contains(stats)) {
      priorities.after(caveat, stats);
    } else if (!conference && notes.contains(stats)) {
      shortlist.after(stats, caveat);
    }
    renderingTimeline = true;
    try { originalRender(); } finally { renderingTimeline = false; }
    controls.hidden = !conference; status.hidden = !conference;
    wrapper.hidden = !conference || layout !== 'list';
    scheduleCountdownRefresh();
    shortlist.hidden = !conference;
    foldedShortlist.hidden = true;
    if (!C?.events) return;
    if (community) updateFrontier();
    if (!conference) return;
    toolbar.style.display = 'none';
    countdown.style.display = 'none';
    // The controls above take the place of the grouping bar rendered by the timeline.
    timeline.querySelector('.gbar')?.remove();
    const timelineLegends = timeline.querySelectorAll('.legend');
    if (timelineLegends.length) legends.replaceChildren(...timelineLegends);
    for (const badge of timeline.querySelectorAll('.stag')) {
      if (badge.textContent.trim() !== topConferenceTier) continue;
      badge.textContent = conferenceTierLabel(topConferenceTier);
      badge.classList.add('conference-top-grade');
    }
    field.value = F;
    stage.value = STAGE;
    if (search.value !== Q) search.value = Q;
    reset.hidden = !(
      Q || F !== 'all' || STAGE !== 'all' || val('tier') || val('type') || val('topic') ||
      val('start') || val('end') || val('status') !== 'upcoming' || val('sort') !== 'date-asc'
    );
    updateWatch();
    if (!initialized) {
      const directory = C.meta.classification;
      if (directory) {
        const source = document.createElement('a');
        source.href = directory.url;
        source.target = '_blank';
        source.rel = 'noopener noreferrer';
        source.textContent = directory.edition + ' ↗';
        priorities.append(source, ' 本页的会议 Top 指 CCF-A，适用于目录所列会议的主会 Full / Regular Paper。');
        const countdownNote = document.createElement('p');
        countdownNote.className = 'journal-intro';
        countdownNote.textContent = '可准备投稿的倒计时以该轮首次必交日期为准。有截止时刻的按北京时间计算日历天，其余沿用官网日期。';
        priorities.before(countdownNote);
      }
      const tiers = new Set(Object.values(C.series).map(s => s.tag?.tier).filter(Boolean));
      for (const tier of [...tiers].sort((a, b) => tierRank(a) - tierRank(b))) {
        const label = tier === topConferenceTier ? '仅看 Top（CCF-A）' : tier;
        controls.querySelector('#conference-tier').add(new Option(label, tier));
      }
      for (const [key, [name]] of Object.entries(TYPES)) controls.querySelector('#conference-type').add(new Option(name, key));
      initialized = true;
    }
    const events = confVisible();
    const entries = submissionRounds(events);
    const grouped = layout !== 'list' && GROUP === 'series';
    renderSubmissions(entries, grouped);
    const groupCount = grouped ? foldConferenceGroups(entries, events) : 0;
    const fieldNames = Object.fromEntries(FIELDS);
    const sort = val('sort');
    events.sort((a, b) => {
      if (sort === 'priority') {
        const score = s => (s.priorityTopics || []).reduce((sum, topic) => sum + ({agent:4,llm:2,industrial:1}[topic] || 0), 0);
        return score(C.series[b.s]) - score(C.series[a.s]) || a.d.localeCompare(b.d);
      }
      if (sort === 'date-desc') return b.d.localeCompare(a.d);
      if (sort === 'name') return C.series[a.s].name.localeCompare(C.series[b.s].name, 'en') || a.d.localeCompare(b.d);
      if (sort === 'tier') return tierRank(C.series[a.s].tag?.tier) - tierRank(C.series[b.s].tag?.tier) || a.d.localeCompare(b.d);
      return a.d.localeCompare(b.d);
    });
    body.replaceChildren(...events.map(event => {
      const series = C.series[event.s], row = document.createElement('tr');
      cell(row, series.name);
      const area = series.tag.focus || fieldNames[series.field] || series.field;
      if (series.tag.tier === topConferenceTier) {
        const grade = document.createElement('div');
        grade.append(area, tierBadge(series));
        cell(row, grade);
      } else {
        cell(row, [area, series.tag.tier, series.tag.position].filter(Boolean).join(' / '));
      }
      cell(row, series.submissionFit);
      cell(row, event.label || TYPES[event.t]?.[0]);
      cell(row, event.d + (event.e ? ' 至 ' + event.e : ''));
      const local = event.deadlineAt ? '北京时间 ' + localTime.format(new Date(event.deadlineAt)) : '';
      cell(row, [event.note, local].filter(Boolean).join(' · '));
      const source = document.createElement('div');
      if (event.url) {
        const link = document.createElement('a'); link.href = event.url;
        link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = '官方来源 ↗'; source.append(link);
      }
      const checked = document.createElement('div'); checked.textContent = event.checkedAt ? '核验 ' + event.checkedAt : '待核验'; source.append(checked);
      cell(row, source); return row;
    }));
    timeline.style.display = layout === 'list' ? 'none' : '';
    status.textContent = invalidDates() ? '起始日期不能晚于结束日期，请调整区间。' :
      (grouped && events.length ? `显示 ${groupCount} 个会议 · ${events.length} 个日期节点` :
        `显示 ${events.length} / ${C.events.length} 个日期节点`) +
      (events.length ? '' : ' · 暂无匹配结果，请调整或重置筛选');
    for (const button of controls.querySelectorAll('[data-conf-group]')) {
      button.setAttribute('aria-pressed', String(layout !== 'list' && button.dataset.confGroup === GROUP));
    }
    controls.querySelector('[data-conf-list]').setAttribute('aria-pressed', String(layout === 'list'));
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (VIEW === 'conf' || VIEW === 'frontier') && C?.events) render();
  });
  controls.addEventListener('input', event => {
    if (event.target === search) onQ(search.value);
    if (event.target.type === 'date') render();
  });
  controls.addEventListener('change', event => {
    if (event.target === field) F = field.value;
    if (event.target === stage) STAGE = stage.value;
    if (event.target.matches('select')) render();
  });
  controls.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button?.dataset.confGroup) {
      layout = 'timeline';
      setGroup(button.dataset.confGroup);
    } else if (button?.hasAttribute('data-conf-list')) {
      layout = 'list';
      render();
    } else if (button === reset) {
      for (const id of ['tier', 'type', 'topic', 'start', 'end']) controls.querySelector('#conference-' + id).value = '';
      controls.querySelector('#conference-status').value = 'upcoming';
      controls.querySelector('#conference-sort').value = 'date-asc';
      F = 'all'; STAGE = 'all'; Q = '';
      render();
      search.focus();
    }
  });

  // Keep the community directory independent of the timeline filters.
  const frontier = document.getElementById('conference-frontier');
  const cards = Array.from(frontier.querySelectorAll('.frontier-venue'));
  const frontierControls = frontier.querySelector('.journal-controls');
  const frontierValue = id => frontier.querySelector('#frontier-' + id).value;
  function updateFrontier() {
    for (const card of cards) {
      const key = card.dataset.series;
      const entry = submissions.get(key);
      const route = rounds.find(r => r.paper.via === key);
      const last = C.events.filter(e => e.s === key && e.t === 'sub')
        .sort((a, b) => a.d.localeCompare(b.d)).at(-1);
      card.dataset.status = entry ? 'upcoming' : last && !route ? 'closed' : 'unknown';
      const state = card.querySelector('.frontier-state');
      if (entry) {
        const {first, paper} = entry;
        const registration = first === paper ? '' : `摘要 / 注册 ${first.d} · `;
        state.textContent = `${registration}${paper.label} ${paper.d}。${paper.note || ''}`;
      } else if (route) {
        state.textContent = `本周期截止 ${route.paper.d}，投稿入口见 ${C.series[route.paper.s].name}。`;
      } else if (last) {
        state.textContent = expired(last)
          ? `本轮已截稿 · ${last.d}`
          : `摘要已截止 · 已登记的作者仍可在 ${last.d} 前提交全文。`;
      } else {
        const watch = C.watch?.find(item => watchKey(item) === key);
        state.textContent = watch?.item || '本轮截止日待核验';
      }
    }
    const query = frontierValue('query').trim().toLocaleLowerCase();
    let count = 0;
    for (const card of cards) {
      card.hidden = !!((frontierValue('domain') && card.dataset.domain !== frontierValue('domain')) ||
        (frontierValue('status') && card.dataset.status !== frontierValue('status')) ||
        (query && !card.textContent.toLocaleLowerCase().includes(query)));
      if (!card.hidden) count++;
    }
    for (const group of frontier.querySelectorAll('.frontier-domain')) {
      group.hidden = !Array.from(group.querySelectorAll('.frontier-venue')).some(card => !card.hidden);
      if (frontierValue('domain') || frontierValue('status') || query) group.open = !group.hidden;
    }
    frontier.querySelector('#frontier-results').textContent = count ? `显示 ${count} 个社区 · 展开分支查看投稿匹配和来源` : '暂无匹配社区，请调整或重置筛选';
  }
  frontierControls.addEventListener('input', updateFrontier);
  frontierControls.addEventListener('change', updateFrontier);
  frontier.querySelector('#frontier-reset').addEventListener('click', () => {
    for (const input of frontierControls.querySelectorAll('input,select')) input.value = '';
    for (const group of frontier.querySelectorAll('.frontier-domain')) group.open = false;
    updateFrontier();
  });

  // Cached data can finish loading before this script runs.
  if ((VIEW === 'conf' || VIEW === 'frontier') && C?.events && R?.directions) {
    renderToolbar();
    render();
  }
})();
